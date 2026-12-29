// Runs the built page (dist) in Chrome, the way a visitor uses it. The clock stands at Tuesday, 29 December 2026, 5:44 pm in Chennai.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { chromium, type Browser, type BrowserContextOptions, type Page } from 'playwright-core';

const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
let server: Server; let browser: Browser; let base = '';
before(async () => {
  server = createServer((q, r) => { const path = new URL(q.url!, 'http://x').pathname; const f = join('dist', path === '/' ? 'index.html' : path); if (!existsSync(f)) { r.writeHead(404).end(); return; } r.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'text/plain' }).end(readFileSync(f)); });
  await new Promise<void>((ok) => server.listen(0, ok)); base = `http://localhost:${(server.address() as { port: number }).port}/?now=2026-12-29T12:14:00Z`;
  browser = await chromium.launch({ channel: 'chrome' });
});
after(async () => { await browser.close(); server.close(); });

const errors: string[] = [];
async function open(extra = '', options: BrowserContextOptions = {}): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'Asia/Kolkata', reducedMotion: 'reduce', ...options });
  const page = await context.newPage(); page.setDefaultTimeout(5000);
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(base + extra); return page;
}
const slot = (p: Page, text: string) => p.locator('.slot', { hasText: text }).first();
const slots = (p: Page) => p.locator('.slot').allTextContents();
const focused = (p: Page) => p.evaluate(() => { const e = document.activeElement as HTMLElement; return e.dataset.day ?? (e.getAttribute('aria-label') || e.textContent || e.tagName); });
const fill = async (p: Page, name = 'Ravi', mail = 'ravi@example.com') => { await p.getByLabel('Your name').fill(name); await p.getByLabel('Email address').fill(mail); };

test('book a time, reload, and nobody else can take it', async () => {
  const p = await open();
  await p.locator('[data-day="2027-01-06"]').click(); await slot(p, '2:10pm').click(); await fill(p);
  await p.getByRole('button', { name: 'Confirm' }).click();
  await p.getByText('You are booked').waitFor(); assert.match(await p.locator('dl').innerText(), /Wednesday, January 6, 2027\s+2:10 – 2:20 pm/);
  await p.reload(); await p.getByText('You are booked').waitFor();
  await p.goto(base + '&date=2027-01-06'); await slot(p, '2:00pm').waitFor(); assert.ok(!(await slots(p)).includes('2:10pm'));
});
test('the whole way with the keyboard', async () => {
  const p = await open(); await p.locator('.slot').first().waitFor();
  await p.locator('.day[tabindex="0"]').focus(); assert.equal(await focused(p), '2026-12-29');
  await p.keyboard.press('ArrowDown'); assert.equal(await focused(p), '2027-01-05');
  await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); assert.equal(await p.locator('.times h2').innerText(), 'Wed 6th');
  await slot(p, '2:00pm').focus(); await p.keyboard.press('ArrowDown'); assert.match(await focused(p), /^2:10pm/); await p.keyboard.press('Enter');
  await p.keyboard.type('Ravi'); await p.keyboard.press('Tab'); await p.keyboard.type('ravi@example.com'); await p.keyboard.press('Enter');
  await p.getByText('You are booked').waitFor(); assert.equal(await focused(p), 'You are booked');
});
test('arrow keys walk into the next month and back', async () => {
  const p = await open('&month=2027-01&date=2027-01-31'); await p.locator('[data-day="2027-01-31"]').focus();
  await p.keyboard.press('ArrowRight'); await p.getByText('February 2027').waitFor(); assert.equal(await focused(p), '2027-02-01');
  await p.keyboard.press('ArrowLeft'); await p.getByText('January 2027').waitFor(); assert.equal(await focused(p), '2027-01-31');
});
test('the form says what is wrong and goes there', async () => {
  const p = await open(); await p.locator('.slot').first().click(); await p.getByRole('button', { name: 'Confirm' }).waitFor();
  // in the same moment, not one frame later: whoever types on at once must not lose a letter
  assert.equal(await p.evaluate(async () => { document.querySelector<HTMLElement>('.form .main')!.click(); await null; await null; return document.activeElement!.getAttribute('autocomplete'); }), 'name');
  assert.equal(await p.locator('.error').count(), 2);
  await fill(p, 'Ravi', 'ravi@'); await p.getByRole('button', { name: 'Confirm' }).click();
  assert.deepEqual(await p.locator('.error').allTextContents(), ['This address is missing something, like the part after @']);
  assert.equal(await p.evaluate(() => document.activeElement!.getAttribute('autocomplete')), 'email');
});
test('back keeps the day and the text, forward returns to the form', async () => {
  const p = await open(); await p.locator('[data-day="2027-01-06"]').click(); await slot(p, '2:10pm').click(); await fill(p);
  await p.goBack(); await slot(p, '2:10pm').waitFor(); assert.equal(await p.locator('.times h2').innerText(), 'Wed 6th');
  await p.goForward(); assert.equal(await p.getByLabel('Your name').inputValue(), 'Ravi');
  await p.getByRole('button', { name: 'Back' }).click(); await slot(p, '3:00pm').click(); assert.equal(await p.getByLabel('Email address').inputValue(), 'ravi@example.com');
  assert.match(await p.locator('.info').innerText(), /3:00 – 3:10 pm/);
});
test('two tabs want the same time: the second one is told', async () => {
  const p = await open(); const q = await p.context().newPage(); await q.goto(base);
  for (const x of [p, q]) { await x.locator('[data-day="2027-01-06"]').click(); await slot(x, '2:10pm').click(); await fill(x); }
  await p.getByRole('button', { name: 'Confirm' }).click(); await p.getByText('You are booked').waitFor();
  await q.locator('.notice', { hasText: 'gone' }).or(q.locator('.notice', { hasText: 'took that time' })).waitFor();
  assert.ok(!(await slots(q)).includes('2:10pm')); assert.equal(await q.locator('.times h2').innerText(), 'Wed 6th');
});
test('move keeps the details and frees the old time; cancel asks once', async () => {
  const p = await open(); await p.locator('[data-day="2027-01-06"]').click(); await slot(p, '2:10pm').click(); await fill(p); await p.getByRole('button', { name: 'Confirm' }).click();
  await p.getByRole('button', { name: 'Move' }).click(); assert.match(await p.locator('.was').innerText(), /January 6, 2027, 2:10 – 2:20 pm/);
  await p.locator('[data-day="2027-01-07"]').click(); await slot(p, '4:00pm').click(); assert.equal(await p.getByLabel('Your name').inputValue(), 'Ravi');
  await p.getByRole('button', { name: 'Move the call' }).click(); await p.getByText('January 7, 2027').waitFor();
  assert.equal(await p.evaluate(() => JSON.parse(localStorage['ten-minutes.bookings']).length), 1);
  await p.getByRole('button', { name: 'Cancel' }).click(); await p.getByRole('button', { name: 'Yes, cancel it' }).click();
  await p.locator('.notice', { hasText: 'cancelled' }).waitFor(); assert.equal(await p.evaluate(() => localStorage['ten-minutes.bookings']), '[]');
});
test('another time zone moves the times and even the day', async () => {
  const p = await open('&date=2027-01-06'); await slot(p, '2:00pm').waitFor();
  await p.getByRole('button', { name: /Time zone/ }).click(); await p.keyboard.type('new york'); await p.keyboard.press('Enter');
  assert.equal(await p.locator('.zone-now').innerText(), 'America/New York'); assert.equal((await slots(p))[0], '3:30am');
  await p.getByRole('button', { name: /Time zone/ }).click(); await p.keyboard.type('chennai'); assert.match(await p.locator('[role=option]').first().innerText(), /Asia\/Kolkata/);
  await p.keyboard.press('Escape'); assert.match(await focused(p), /Time zone/);
  await p.reload(); assert.equal(await p.locator('.zone-now').innerText(), 'America/New York');
});
test('old, broken and foreign links end somewhere useful', async () => {
  const p = await open('&slot=2026-12-01T08:30Z'); await p.locator('.notice', { hasText: 'gone' }).waitFor(); assert.ok((await slots(p)).length > 5);
  for (const bad of ['&date=2026-02-31&month=abc&slot=zzz', '&month=1999-01', '&month=2199-01', '&done=2027-01-06T08:40Z']) { await p.goto(base + bad); await p.locator('.slot').first().waitFor(); }
  await p.evaluate(() => { localStorage['ten-minutes.bookings'] = '{broken'; localStorage['ten-minutes.zone'] = 'Mars/Base'; }); await p.goto(base); await p.locator('.slot').first().waitFor();
});
test('while the times are on their way, their places are held', async () => {
  const p = await open('&wait=600&month=2027-01'); assert.equal(await p.locator('.ghost').count(), 31); assert.equal(await p.locator('.hold').count(), 5);
  const before = await p.locator('.card').boundingBox(); await p.locator('.slot').first().waitFor(); assert.deepEqual(await p.locator('.card').boundingBox(), before);
});
test('the calendar file has the right time', async () => {
  const p = await open('&date=2027-01-06'); await slot(p, '2:10pm').click(); await fill(p); await p.getByRole('button', { name: 'Confirm' }).click();
  const [d] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Add to calendar' }).click()]);
  assert.match(readFileSync(await d.path(), 'utf8'), /DTSTART:20270106T084000Z/); assert.equal(d.suggestedFilename(), 'ten-minutes.ics');
});
test('phone: a sheet that keeps the focus, closes with Escape, and nothing scrolls sideways', async () => {
  const p = await open('', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await p.locator('.slot').first().tap(); assert.equal(await p.evaluate(() => document.activeElement!.getAttribute('autocomplete')), 'name');
  await p.keyboard.press('Shift+Tab'); assert.equal(await focused(p), 'Confirm'); await p.keyboard.press('Tab'); assert.equal(await p.evaluate(() => document.activeElement!.getAttribute('autocomplete')), 'name');
  await p.keyboard.press('Escape'); await p.locator('.shade').waitFor({ state: 'detached' });
  for (const width of [390, 360, 320]) { await p.setViewportSize({ width, height: 700 }); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width} px`); }
});
test('a shared link to a time: Back shows the other times and does not leave the page', async () => {
  const p = await open('&date=2027-01-06&slot=2027-01-06T08:40Z'); await p.getByLabel('Your name').waitFor();
  await p.getByRole('button', { name: 'Back' }).click(); await slot(p, '2:10pm').waitFor(); assert.match(await focused(p), /^2:10pm/);
});
test('week view: a time is one click or a few keys away, and the clock never covers an hour', async () => {
  const p = await open('&view=week', { viewport: { width: 1440, height: 900 } }); await p.locator('.cell').first().waitFor();
  const gap = () => p.evaluate(() => { const y = (e: Element) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; }; const now = y(document.querySelector('.now time')!); return Math.min(...[...document.querySelectorAll('.hours span')].map((e) => Math.abs(y(e) - now))); });
  assert.equal(await p.locator('.now time').innerText(), '5:44pm'); assert.ok(await gap() > 13);
  const q = await p.context().newPage(); await q.goto(base.replace('12:14', '12:35') + '&view=week'); await q.locator('.now').waitFor(); assert.ok(!(await q.locator('.hours').innerText()).includes('6:00pm')); await q.close();
  await p.locator('.cell[tabindex="0"]').focus(); assert.match(await focused(p), /^6:50pm, Tuesday/);
  await p.keyboard.press('ArrowRight'); assert.match(await focused(p), /^6:50pm, Wednesday/); await p.keyboard.press('Home'); assert.match(await focused(p), /^2:00pm, Wednesday/); await p.keyboard.press('ArrowDown');
  await p.keyboard.press('Enter'); await p.getByRole('dialog').waitFor(); assert.match(await p.getByRole('dialog').innerText(), /Wednesday, December 30, 2026, 2:10 pm/);
  await p.keyboard.press('Escape'); assert.match(await focused(p), /^2:10pm, Wednesday/);
  await p.locator('.cell[aria-label^="3:00pm, Thursday"]').click(); await fill(p); await p.getByRole('button', { name: 'Confirm' }).click(); await p.getByText('December 31, 2026').waitFor();
});
test('column view: steps through the days, stops at both ends, and remembers the view', async () => {
  const p = await open('&view=column', { viewport: { width: 1440, height: 900 } }); await p.locator('.slot').first().waitFor();
  const title = () => p.locator('.bar h2').innerText(); assert.equal(await title(), 'Dec 29, 2026 – Jan 3, 2027'); assert.ok(await p.getByLabel('Earlier days').isDisabled());
  await p.getByLabel('Later days').click(); assert.equal(await title(), 'Jan 4 – 9, 2027'); await p.reload(); assert.equal(await title(), 'Jan 4 – 9, 2027');
  await p.getByRole('button', { name: 'Today' }).click(); assert.equal(await title(), 'Dec 29, 2026 – Jan 3, 2027');
  for (let i = 0; i < 20 && await p.getByLabel('Later days').isEnabled(); i++) await p.getByLabel('Later days').click();
  assert.equal(await title(), 'Feb 27 – Mar 4, 2027'); assert.ok(await p.locator('.slot').count() > 0, 'the last page still has a time'); await p.locator('[data-day="2027-02-10"]').click(); assert.equal(await title(), 'Feb 10 – 15, 2027');
  await p.setViewportSize({ width: 800, height: 900 }); await p.locator('.times .slot').first().waitFor(); assert.equal(await p.locator('.board').count(), 0);
});
test('nothing that an accessibility checker can find, in seven states, light and dark', async () => {
  const axe = readFileSync('node_modules/axe-core/axe.min.js', 'utf8');
  const check = async (p: Page, what: string) => {
    await p.evaluate(axe); const found = await p.evaluate(async () => (await (window as any).axe.run()).violations.map((v: any) => `${v.id}: ${v.nodes.slice(0, 2).map((n: any) => n.html.slice(0, 90) + ' ' + (n.any[0]?.message ?? '')).join(' | ')}`));
    assert.deepEqual(found, [], what);
  };
  for (const colorScheme of ['light', 'dark'] as const) {
    const p = await open('', { colorScheme, viewport: { width: 1440, height: 900 } }); await p.locator('.slot').first().waitFor(); await check(p, `month ${colorScheme}`);
    await p.getByRole('button', { name: /Time zone/ }).click(); await check(p, `zones ${colorScheme}`); await p.keyboard.press('Escape');
    await p.locator('.slot').first().click(); await p.getByRole('button', { name: 'Confirm' }).click(); await check(p, `errors ${colorScheme}`);
    await fill(p); await p.getByRole('button', { name: 'Confirm' }).click(); await p.getByText('You are booked').waitFor(); await check(p, `booked ${colorScheme}`);
    for (const view of ['week', 'column']) { await p.goto(`${base}&view=${view}`); await p.locator('.cell, .slot').first().waitFor(); await check(p, `${view} ${colorScheme}`); }
    await p.locator('.slot').first().click(); await p.getByRole('dialog').waitFor(); await check(p, `dialog ${colorScheme}`);
  }
});
test('no errors were printed on the way', () => assert.deepEqual(errors, []));
