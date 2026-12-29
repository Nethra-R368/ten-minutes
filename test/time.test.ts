import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addMonths, cells, clockText, dayStart, gmt, isDay, moment, ordinal, slotTexts, times, wall, weekday, zoneName, zoneWords } from '../src/model/time.ts';
import { HOST, calendarFile, problems, readBookings } from '../src/model/booking.ts';

const at = (s: string) => Date.parse(s);
const now = at('2026-12-29T12:00:00Z'); // Tuesday, 5:30 pm for the host
const free = (day: string, zone: string, taken: number[] = [], t = now) => times(day, zone, HOST, t, new Set(taken));

test('days and months', () => {
  assert.equal(weekday('2026-12-29'), 2); assert.equal(weekday('2027-01-01'), 5);
  assert.equal(addMonths('2026-12', 1), '2027-01'); assert.equal(addMonths('2027-01', -1), '2026-12');
  assert.deepEqual(['2026-02-29', '2028-02-29', '2026-1-1', null].map(isDay), [false, true, false, false]);
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 31].map(ordinal).join(' '), '1st 2nd 3rd 4th 11th 12th 13th 21st 22nd 23rd 31st');
});
test('clock texts at the edges of the day', () => {
  assert.deepEqual([0, 720, 779, 1439].map((m) => clockText(m, false)), ['12:00am', '12:00pm', '12:59pm', '11:59pm']);
  assert.deepEqual([0, 545].map((m) => clockText(m, true)), ['00:00', '09:05']);
});
test('today only offers what is at least an hour away', () => {
  const t = free('2026-12-29', 'Asia/Kolkata');
  assert.equal(clockText(wall(t[0], 'Asia/Kolkata').minutes, false), '6:30pm');
  assert.equal(clockText(wall(t.at(-1)!, 'Asia/Kolkata').minutes, false), '9:20pm');
});
test('the same times land on another date far away', () => {
  // 2 to 9:30 pm in Chennai is 9:30 pm of the day before to 5 am in Honolulu
  const honolulu = free('2027-01-05', 'Pacific/Honolulu');
  const texts = honolulu.map((t) => clockText(wall(t, 'Pacific/Honolulu').minutes, true));
  assert.equal(texts[0], '00:00'); assert.ok(texts.includes('05:50')); assert.ok(texts.includes('22:30'));
  assert.ok(honolulu.every((t) => wall(t, 'Pacific/Honolulu').day === '2027-01-05'));
});
test('every time is offered on exactly one day, in every zone', () => {
  for (const zone of ['Asia/Kolkata', 'America/New_York', 'Pacific/Kiritimati', 'Pacific/Pago_Pago', 'Asia/Kathmandu']) {
    const all = Array.from({ length: 10 }, (_, i) => free(`2027-01-${String(i + 3).padStart(2, '0')}`, zone)).flat();
    assert.equal(new Set(all).size, all.length, zone);
  }
});
test('clocks that jump: a time that does not exist is not offered, one that comes twice is offered once', () => {
  assert.equal(moment('2027-03-14', 150, 'America/New_York'), null);
  assert.equal(moment('2027-03-14', 210, 'America/New_York'), at('2027-03-14T07:30:00Z'));
  const twice = moment('2027-11-07', 90, 'America/New_York')!; assert.deepEqual(wall(twice, 'America/New_York'), { day: '2027-11-07', minutes: 90 });
  const host = { ...HOST, zone: 'America/New_York', week: HOST.week.map(() => [[60, 240] as [number, number]]) };
  const spring = times('2027-03-14', 'America/New_York', host, at('2027-03-13T00:00:00Z'), new Set()).map((t) => wall(t, 'America/New_York').minutes);
  assert.ok(!spring.some((m) => m >= 120 && m < 180)); assert.equal(spring.length, 12);
});
test('a day that starts at one o\'clock, and one that starts twice', () => {
  // Cairo moves its clocks at midnight in April; Havana goes back from 1:00 to 0:00 in November
  assert.deepEqual(wall(dayStart('2027-04-30', 'Africa/Cairo'), 'Africa/Cairo'), { day: '2027-04-30', minutes: 60 });
  assert.equal(new Date(dayStart('2027-11-07', 'America/Havana')).toISOString(), '2027-11-07T04:00:00.000Z');
});
test('a whole month is fast enough to compute while a finger is still down', () => {
  const t = performance.now(); for (const c of cells('2027-02', '2026-12-29')) free(c.day, 'America/Bogota');
  assert.ok(performance.now() - t < 150, `took ${Math.round(performance.now() - t)} ms`);
});
test('the hour that comes twice is told apart', () => {
  const [a, b] = [at('2027-11-07T05:30:00Z'), at('2027-11-07T06:30:00Z')];
  assert.deepEqual(slotTexts([a, b, b + 3_600_000], 'America/New_York', false), ['1:30am (GMT-4)', '1:30am (GMT-5)', '2:30am']);
});
test('zones with odd offsets', () => { assert.equal(gmt(now, 'Asia/Kathmandu'), 'GMT+5:45'); assert.equal(gmt(now, 'America/St_Johns'), 'GMT-3:30'); assert.equal(gmt(now, 'UTC'), 'GMT+0'); });
test('zones carry the name people know, and are found by the old one too', () => {
  assert.equal(zoneName('Asia/Calcutta'), 'Asia/Kolkata'); assert.equal(zoneName('Europe/Paris'), 'Europe/Paris');
  assert.match(zoneWords('Asia/Kolkata'), /Calcutta/); assert.match(zoneWords('Asia/Kolkata'), /Chennai/);
  assert.equal(gmt(now, 'Asia/Kolkata'), gmt(now, 'Asia/Calcutta'));
});
test('a booked time disappears', () => { const [first] = free('2027-01-05', 'Asia/Kolkata'); assert.ok(!free('2027-01-05', 'Asia/Kolkata', [first]).includes(first)); });
test('late in the month the next days move up', () => {
  const c = cells('2026-12', '2026-12-29'); const shown = c.filter((x) => x.show);
  assert.equal(c.length, 35); assert.equal(shown[0].day, '2026-12-08'); assert.equal(shown.at(-1)!.day, '2027-01-09');
  assert.equal(c.find((x) => x.label)!.label, 'Jan');
  assert.deepEqual([cells('2027-01', '2026-12-29').length, cells('2026-02', '2025-12-29').length, cells('2026-12', '2026-12-10').length], [42, 28, 35]);
});
test('the form says what is missing', () => {
  assert.deepEqual(Object.keys(problems({ name: ' ', email: '', notes: '', guests: ['x'] })), ['name', 'email', 'guest0']);
  assert.deepEqual(problems({ name: 'Ravi', email: 'ravi@example.com', notes: '', guests: [''] }), {});
});
test('calendar file and damaged storage', () => {
  const b = { at: at('2027-01-05T08:30:00Z'), zone: 'UTC', name: 'R', email: 'r@example.com', notes: 'a, b;\nc', guests: [] };
  const f = calendarFile(b, 10, 'Ask a senior', now); assert.match(f, /DTSTART:20270105T083000Z\r\nDTEND:20270105T084000Z/); assert.match(f, /DESCRIPTION:a\\, b\\;\\nc/);
  assert.equal(readBookings('{oops').length, 0); assert.equal(readBookings(JSON.stringify([b, { at: 'x' }, null])).length, 1);
});
