# Ten Minutes, a practice build

**Live: https://nethra-r368.github.io/ten-minutes/** · [week view](https://nethra-r368.github.io/ten-minutes/?view=week) · [columns](https://nethra-r368.github.io/ten-minutes/?view=column) · [loading state](https://nethra-r368.github.io/ten-minutes/?wait=4000&month=2027-01)

One screen I had never studied, rebuilt from screenshots against the clock. It is the dry run for the 72-hour finale of
[Clone Hackathon](https://hax.baby/clone), planned as task H-6 on my [Hour 72 board](https://nethra-r368.github.io/hour72/).

> **What this is.** The reference is the public booking page of [Cal.com](https://cal.com), used as a visitor on 29 December 2026:
> looking, clicking, taking screenshots. No source, styles, page structure or network calls were read, and nothing was booked.
> This is not connected to Cal.com. It has its own name, icons, code and texts, the host is made up, and nothing is sent anywhere.

![A month, a day and its times](docs/month.webp)

| ![A week with the free time under the pointer](docs/week.webp) | ![The details on a phone, dark](docs/phone.webp) |
|---|---|

## The clock

| Minute | What stood |
|---|---|
| 0 to 9 | screenshots of the reference, sizes and colours read off the pixels |
| 13 | first version: month, times, time zones, details, confirmation |
| 20 | laid over the reference: all 32 measured texts, icons and boxes of the month view stand within 1 px of their place, on a phone 22 of 23 |
| 21 | the first 13 tests in a real browser pass |
| 28 | week view, column view, details as a dialog |
| 32 | 15 tests without and 17 with a browser pass, one of them an accessibility check of seven states, light and dark |
| 37 | pushed. GitHub runs the same tests on its own computer, and one of them fails |
| 41 | the fault is found, proven by a test that fails every time, and fixed |
| 50 | second round of measuring. It finds what the first one had hidden, up to 8 px, see 2 below |

These are the minutes of the AI that wrote the code (see below), not mine.

## How close

Each state was laid over the reference at the same size, time and time zone, with the same texts. Then every text, icon and box
was measured: how far does it stand from its place?

| State | Measured | Within 1 px | Largest distance |
|---|---|---|---|
| Month, 1440 px | 32 | 32 | 1 px |
| Details | 16 | 16 | 1 px |
| Week | 10 | 9 | 2 px. The lines of all days and hours are on the same pixel |
| Columns | 23 | 19 | 1 px, but for four day names: here they stand in the middle of their column, there up to 7 px beside it |
| Details over the page | 14 | 14 | 1 px |
| Phone, 390 px | 23 | 22 | 2 px |
| Details on a phone | 14 | 14 | 1 px |

Colours were read off the pixels. The dark theme was compared with difference pictures only. The reference pictures are not in this
repository, because they show somebody else's page.

## Where it goes on purpose another way

| On the reference | Here |
|---|---|
| At 1024 px the card is wider than the window and cuts the times | everything fits, down to 320 px |
| In the week view the present time covers the hour next to it | the hour steps aside |
| The hours of the week view are pale grey, about 2.5 : 1 | small texts have at least 4.5 : 1 |

And what a picture cannot show:

* The browser still calls Kolkata "Calcutta" and Kyiv "Kiev". People see and find the name they know, also as "chennai".
* The day of the visitor is not the day of the host. Every free time appears on exactly one day, also when clocks change (tested in five zones).
* An hour that comes twice in autumn is told apart: `1:30am (GMT-4)` and `1:30am (GMT-5)`.
* Two tabs want the same time: the second one is told, and stays on that day.
* Back, reload and shared links work at every step. A link to a time that is gone says so and shows the others.
* Everything works with the keyboard, and the focus goes where the eyes are.

## What went wrong, and what I change for the finale

1. The cursor went to the first wrong field one screen frame after the errors appeared, so quick fingers would have lost a letter. On my
   laptop the test always passed, on GitHub's faster computer it did not. **In the finale the tests run there from the first push, not at the end.**
2. My first measure flattered me. 99.7 % of all pixels were the same, but an empty page would have reached 98.8 %. Measuring distances instead
   showed day names, tags and lines up to 8 px off. **In the finale PARITY.md gets distances, not percentages.**
3. It took five visits to the reference, because I had forgotten states: hover, loading, movement, the second page. **In the finale one script photographs every state before the first line of code.**
4. Two of those pictures were useless because the page was not ready to be clicked. **Wait for a visible change, never for a number of seconds.**
5. One class name was used for two things, and the top bar pulsed like a loading bar. No test saw it, a look at the picture did. **Look at every state after every new view.**
6. "Back" left the page for anybody who came by a shared link. **Every address is opened cold once.**
7. Copying pale grey also copies a fault. **Large things follow the reference, small text follows the contrast rule.**

Not done: calendar overlay and other extras of the reference. The heading of the details window has a typeface of its own there, here it is Inter. The confirmation screen is my own design, because seeing theirs
would have meant booking somebody's time. Not yet tested on a real phone or with a screen reader.

## Run it

Node 22.18 or newer.

```bash
git clone https://github.com/Nethra-R368/ten-minutes
cd ten-minutes
npm ci
npm run dev            # http://localhost:5173
npm test               # time zones, free times, form rules, calendar file
npm run build
npm run test:browser   # 17 workflows in a real Chrome, needs Chrome installed
```

`src/model` holds the time and booking rules without a browser, `src/ui` draws them, `src/ui/state.ts` keeps the address bar,
the saved bookings and other tabs in step. React and React DOM are the only packages that reach the visitor.

## AI

Built with **Claude Code** (Anthropic). It studied the reference, planned and wrote the code, the tests and this text. I set the goal and
answer for what is published here.

## Licence

Code: [MIT](LICENSE). Font: Inter, [SIL Open Font License](src/css/inter-LICENSE.txt).
