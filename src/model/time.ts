// Days are 'YYYY-MM-DD' texts, moments are milliseconds. A day only means something together with a time zone.
export type Day = string;
const DAY = 86_400_000;
const pad = (n: number) => String(n).padStart(2, '0');

export const dayNumber = (d: Day) => Date.parse(d + 'T00:00:00Z') / DAY;
export const fromNumber = (n: number): Day => new Date(n * DAY).toISOString().slice(0, 10);
export const addDays = (d: Day, n: number): Day => fromNumber(dayNumber(d) + n);
export const weekday = (d: Day) => (dayNumber(d) + 4) % 7; // 1 January 1970 was a Thursday; 0 is Sunday
export const monthOf = (d: Day) => d.slice(0, 7);
export const addMonths = (m: string, n: number) => { const [y, k] = m.split('-').map(Number); const t = y * 12 + k - 1 + n; return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}`; };
export const isDay = (s: string | null): s is Day => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z')) && fromNumber(dayNumber(s)) === s;

const clocks = new Map<string, Intl.DateTimeFormat>();
const clock = (zone: string) => {
  let f = clocks.get(zone);
  if (!f) clocks.set(zone, f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }));
  return f;
};
export const isZone = (zone: string | null): zone is string => { try { return !!zone && !!clock(zone); } catch { return false; } };

// Browsers still answer with names that were given up years ago. People look for the name on their own clock.
const RENAMED: Record<string, string> = {
  'Asia/Calcutta': 'Asia/Kolkata', 'Asia/Katmandu': 'Asia/Kathmandu', 'Asia/Rangoon': 'Asia/Yangon', 'Asia/Saigon': 'Asia/Ho_Chi_Minh', 'Europe/Kiev': 'Europe/Kyiv',
  'Atlantic/Faeroe': 'Atlantic/Faroe', 'Pacific/Enderbury': 'Pacific/Kanton', 'Pacific/Ponape': 'Pacific/Pohnpei', 'Pacific/Truk': 'Pacific/Chuuk', 'Africa/Asmera': 'Africa/Asmara',
  'America/Godthab': 'America/Nuuk', 'America/Buenos_Aires': 'America/Argentina/Buenos_Aires', 'America/Catamarca': 'America/Argentina/Catamarca', 'America/Cordoba': 'America/Argentina/Cordoba', 'America/Jujuy': 'America/Argentina/Jujuy', 'America/Mendoza': 'America/Argentina/Mendoza',
  'America/Indianapolis': 'America/Indiana/Indianapolis', 'America/Louisville': 'America/Kentucky/Louisville', 'America/Coral_Harbour': 'America/Atikokan',
};
export const zoneName = (zone: string) => RENAMED[zone] ?? zone;
const OLD = new Map(Object.entries(RENAMED).map(([old, now]) => [now, old]));
/** Extra words that should find a zone: its old name, and big cities that have no zone of their own. */
const CITIES: Record<string, string> = { 'Asia/Kolkata': 'India IST Chennai Mumbai Delhi Bengaluru Bangalore Hyderabad', 'America/New_York': 'USA Eastern EST EDT Boston Washington Miami', 'America/Los_Angeles': 'USA Pacific PST PDT San Francisco Seattle', 'America/Chicago': 'USA Central Texas Houston Dallas', 'Europe/London': 'UK GMT BST England Scotland', 'Europe/Berlin': 'Germany Munich Hamburg', 'Asia/Dubai': 'UAE Abu Dhabi', 'Asia/Shanghai': 'China Beijing', 'Australia/Sydney': 'Canberra' };
export const zoneWords = (zone: string) => `${zone.replaceAll('_', ' ')} ${(OLD.get(zone) ?? '').replaceAll('_', ' ')} ${CITIES[zone] ?? ''}`;

function readOffset(ms: number, zone: string) {
  const p: Record<string, number> = {};
  for (const { type, value } of clock(zone).formatToParts(ms)) p[type] = +value;
  return Math.round(Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) / 60_000) - Math.floor(ms / 60_000);
}
// Asking Intl is slow (a month of times needs thousands of answers). A UTC day that starts and ends with the
// same offset has it all day long, so two answers are enough, and the next day already knows one of them.
const edges = new Map<string, number>();
const edge = (day: number, zone: string) => {
  const key = zone + day; let o = edges.get(key);
  if (o === undefined) edges.set(key, o = readOffset(day * DAY, zone));
  return o;
};
/** Minutes that the zone is ahead of UTC at this moment. */
export function offset(ms: number, zone: string) {
  const day = Math.floor(ms / DAY); const a = edge(day, zone);
  return a === edge(day + 1, zone) ? a : readOffset(ms, zone);
}
/** What a clock on the wall in that zone shows at this moment. */
export function wall(ms: number, zone: string): { day: Day; minutes: number } {
  const t = Math.floor(ms / 60_000) + offset(ms, zone);
  return { day: fromNumber(Math.floor(t / 1440)), minutes: ((t % 1440) + 1440) % 1440 };
}
/** The moment when a clock in that zone shows this day and time: the first one if it comes twice, null if the clocks jump over it. */
export function moment(day: Day, minutes: number, zone: string): number | null {
  const guess = dayNumber(day) * DAY + minutes * 60_000;
  const found = [guess - DAY, guess + DAY].map((near) => guess - offset(near, zone) * 60_000).filter((at) => { const w = wall(at, zone); return w.day === day && w.minutes === minutes; });
  return found.length ? Math.min(...found) : null;
}
/** Some zones change their clocks at midnight, so a day can start at 1:00. */
export function dayStart(day: Day, zone: string): number {
  for (let m = 0; m < 180; m += 15) { const at = moment(day, m, zone); if (at !== null) return at; }
  return dayNumber(day) * DAY;
}

export interface Host { zone: string; minutes: number; noticeMinutes: number; daysAhead: number; week: [from: number, to: number][][] }

/** Free times on one day of the visitor. The host may be on another date by then, so three host days are looked at. */
export function times(day: Day, zone: string, host: Host, now: number, taken: ReadonlySet<number>): number[] {
  const from = Math.max(dayStart(day, zone), now + host.noticeMinutes * 60_000);
  const before = Math.min(dayStart(addDays(day, 1), zone), now + host.daysAhead * DAY);
  const out: number[] = [];
  if (from < before) for (let d = -1; d <= 1; d++) {
    const hostDay = addDays(day, d);
    for (const [open, close] of host.week[weekday(hostDay)]) for (let m = open; m + host.minutes <= close; m += host.minutes) {
      const at = moment(hostDay, m, host.zone);
      if (at !== null && at >= from && at < before && !taken.has(at)) out.push(at);
    }
  }
  return out.sort((a, b) => a - b);
}

export interface Cell { day: Day; show: boolean; label: string }
/** The days to draw. Late in a month the past weeks make room for the next days, so there is always something to pick. */
export function cells(month: string, today: Day, roll = true): Cell[] {
  const first = `${month}-01`;
  const length = dayNumber(`${addMonths(month, 1)}-01`) - dayNumber(first);
  const left = length - (dayNumber(today) - dayNumber(first));
  const rolling = roll && monthOf(today) === month && left <= 7;
  const from = rolling ? addDays(today, -21) : first;
  const start = addDays(from, -weekday(from));
  const count = rolling ? 35 : Math.ceil((weekday(first) + length) / 7) * 7;
  return Array.from({ length: count }, (_, i) => {
    const day = addDays(start, i);
    return { day, show: rolling ? day >= from : monthOf(day) === month, label: day.endsWith('-01') && monthOf(day) !== month ? MONTHS[+day.slice(5, 7) - 1].slice(0, 3) : '' };
  });
}

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const ordinal = (n: number) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
export const clockText = (minutes: number, h24: boolean) => { const h = Math.floor(minutes / 60); const m = pad(minutes % 60); return h24 ? `${pad(h)}:${m}` : `${h % 12 || 12}:${m}${h < 12 ? 'am' : 'pm'}`; };
export const longDay = (d: Day) => `${WEEKDAYS[weekday(d)]}, ${MONTHS[+d.slice(5, 7) - 1]} ${+d.slice(8)}, ${d.slice(0, 4)}`;
export const gmt = (ms: number, zone: string) => { const o = offset(ms, zone); const a = Math.abs(o); return `GMT${o < 0 ? '-' : '+'}${Math.floor(a / 60)}${a % 60 ? ':' + pad(a % 60) : ''}`; };
/** The texts of a day's times. When clocks go back an hour comes twice, so those times also say which one they are. */
export function slotTexts(list: number[], zone: string, h24: boolean): string[] {
  const plain = list.map((at) => clockText(wall(at, zone).minutes, h24));
  return plain.map((t, i) => plain.indexOf(t) !== plain.lastIndexOf(t) ? `${t} (${gmt(list[i], zone)})` : t);
}
