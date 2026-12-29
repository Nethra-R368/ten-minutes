import type { Day, Host } from './time.ts';

export const HOST: Host & { name: string; title: string; about: string } = {
  name: 'Asha K.', title: 'Ask a senior', about: 'Ten minutes with someone who did your course last year. Bring one question and leave with one answer.',
  zone: 'Asia/Kolkata', minutes: 10, noticeMinutes: 60, daysAhead: 60,
  // Sunday first; minutes after midnight on the host's own clock
  week: [[[840, 1290]], [[840, 1290]], [[840, 1290]], [[840, 1290]], [[840, 1290]], [[1070, 1290]], [[840, 1290]]],
};

export interface Details { name: string; email: string; notes: string; guests: string[] }
export interface Booking extends Details { at: number; zone: string }
export const EMPTY: Details = { name: '', email: '', notes: '', guests: [] };

const MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** One sentence for each field that needs something, in the order of the form. */
export function problems(d: Details): Record<string, string> {
  const out: Record<string, string> = {};
  if (!d.name.trim()) out.name = 'Tell Asha who is coming';
  if (!d.email.trim()) out.email = 'The invitation needs an address';
  else if (!MAIL.test(d.email.trim())) out.email = 'This address is missing something, like the part after @';
  d.guests.forEach((g, i) => { if (g.trim() && !MAIL.test(g.trim())) out[`guest${i}`] = 'This address is missing something'; });
  return out;
}

const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, '');
const safe = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
/** A calendar file that every calendar can open. */
export const calendarFile = (b: Booking, minutes: number, title: string, now: number) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Ten Minutes//Study//EN', 'BEGIN:VEVENT', `UID:${b.at}@ten-minutes`, `DTSTAMP:${stamp(now)}`, `DTSTART:${stamp(b.at)}`, `DTEND:${stamp(b.at + minutes * 60_000)}`, `SUMMARY:${safe(title)}`, ...(b.notes.trim() ? [`DESCRIPTION:${safe(b.notes.trim())}`] : []), 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');

/** Saved bookings are checked on the way in: a broken one is left out, the others stay. */
export function readBookings(text: string | null): Booking[] {
  try {
    const list: unknown = JSON.parse(text ?? '[]');
    return Array.isArray(list) ? list.filter((b): b is Booking => !!b && Number.isFinite(b.at) && typeof b.name === 'string' && typeof b.email === 'string' && typeof b.zone === 'string' && typeof b.notes === 'string' && Array.isArray(b.guests)) : [];
  } catch { return []; }
}
export type { Day };
