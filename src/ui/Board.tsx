import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { MONTHS, WEEKDAYS, addDays, clockText, longDay, ordinal, slotTexts, wall, weekday, type Day } from '../model/time.ts';
import { HOST } from '../model/booking.ts';
import { Icon } from './icons.tsx';

const short = (d: Day) => `${MONTHS[+d.slice(5, 7) - 1].slice(0, 3)} ${+d.slice(8)}`;

/** The line on top of the week and column views: which days, one step back, one step on. */
export function Bar({ days, today, last, onStart, children }: { days: Day[]; today: Day; last: Day; onStart: (d: Day) => void; children: ReactNode }) {
  const [a, z] = [days[0], days.at(-1)!]; const [year, end] = [a.slice(0, 4), z.slice(0, 4)];
  const back = addDays(a, -days.length); const on = addDays(a, days.length);
  return (
    <header className="bar">
      <h2 aria-live="polite">{short(a)}{year !== end && <span>, {year}</span>} – {a.slice(0, 7) === z.slice(0, 7) ? +z.slice(8) : short(z)}<span>, {end}</span></h2>
      <button type="button" className="step" aria-label="Earlier days" disabled={a <= today} onClick={() => onStart(back < today ? today : back)}><Icon name="left" /></button>
      <button type="button" className="step" aria-label="Later days" disabled={on > last} onClick={() => onStart(on)}><Icon name="right" /></button>
      {a > today && <button type="button" className="line today" onClick={() => onStart(today)}>Today</button>}
      {children}
    </header>
  );
}

interface Props { days: Day[]; today: Day; free: Map<Day, number[]> | null; zone: string; h24: boolean; now: number; onPick: (at: number, typed: boolean) => void }

/** Arrow keys: up and down inside a day, left and right to the nearest time of the next day that has any. */
function move(e: KeyboardEvent<HTMLElement>) {
  const here = (e.target as HTMLElement).closest<HTMLElement>('[data-at]'); if (!here || e.altKey || e.ctrlKey || e.metaKey) return;
  const all = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-at]')]; const mine = all.filter((x) => x.dataset.on === here.dataset.on); const k = mine.indexOf(here);
  let to: HTMLElement | undefined;
  if (e.key === 'ArrowDown') to = mine[k + 1]; else if (e.key === 'ArrowUp') to = mine[k - 1]; else if (e.key === 'Home') to = mine[0]; else if (e.key === 'End') to = mine.at(-1);
  else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    const others = [...new Set(all.map((x) => x.dataset.on!))]; const day = others[others.indexOf(here.dataset.on!) + (e.key === 'ArrowRight' ? 1 : -1)]; const want = +here.dataset.minutes!;
    to = all.filter((x) => x.dataset.on === day).sort((a, b) => Math.abs(+a.dataset.minutes! - want) - Math.abs(+b.dataset.minutes! - want))[0];
  } else return;
  e.preventDefault(); if (to) { here.tabIndex = -1; to.tabIndex = 0; to.focus(); }
}

const Head = ({ day, today, first }: { day: Day; today: Day; first?: Day }) => (
  <h3 data-today={day === today}><abbr title={longDay(day)}>{WEEKDAYS[weekday(day)].slice(0, 3)}</abbr> <b>{ordinal(+day.slice(8))}</b>{first && day.slice(0, 7) !== first.slice(0, 7) && `, ${MONTHS[+day.slice(5, 7) - 1].slice(0, 3)}`}</h3>
);

export function Columns({ days, today, free, zone, h24, onPick }: Props) {
  const first = free && days.find((d) => free.get(d)?.length);
  return (
    <section className="cols" aria-label="Choose a time" aria-busy={!free} onKeyDown={move}>
      {days.map((d) => { const list = free?.get(d) ?? []; const texts = slotTexts(list, zone, h24); return (
        <div className="col" key={d}>
          <Head day={d} today={today} first={days[0]} />
          {!free ? Array.from({ length: 5 }, (_, i) => <i key={i} className="hold tall" />) : list.map((at, i) => <button key={at} type="button" className="slot" data-at={at} data-on={d} data-minutes={wall(at, zone).minutes} tabIndex={d === first && !i ? 0 : -1} aria-label={`${texts[i]}, ${longDay(d)}`} onClick={(e) => onPick(at, e.detail === 0)}>{texts[i]}</button>)}
          {free && !list.length && <p className="none">No free times</p>}
        </div>); })}
    </section>
  );
}

const HOUR = 58; // px, also in app.css as --hour
export function Week({ days, today, free, zone, h24, now, onPick }: Props) {
  const box = useRef<HTMLElement>(null);
  const first = free && days.find((d) => free.get(d)?.length);
  const clock = wall(now, zone).minutes; const live = days.includes(today);
  // open with the first free time a good three hours below the top edge
  const top = free ? Math.min(...days.flatMap((d) => (free.get(d) ?? []).map((at) => wall(at, zone).minutes)), 24 * 60) : null;
  useEffect(() => { if (top !== null) box.current?.scrollTo({ top: ((top === 1440 ? 14 * 60 : top) / 60 - 3.5) * HOUR }); }, [days[0], zone, top === null]); // eslint-disable-line
  return (
    <section className="week" ref={box} aria-label="Choose a time" aria-busy={!free} onKeyDown={move}>
      <div className="week-head"><span />{days.map((d) => <Head key={d} day={d} today={today} />)}</div>
      <div className="week-body">
        <div className="hours" aria-hidden="true">{Array.from({ length: 24 }, (_, i) => i + 1).filter((h) => !live || Math.abs(h * 60 - clock) > 13).map((h) => <span key={h} style={{ top: h * HOUR }}>{clockText(h % 24 * 60, h24)}</span>)}</div>
        {days.map((d) => { const list = free?.get(d) ?? []; const texts = slotTexts(list, zone, h24); return (
          <div className="week-day" key={d} data-loading={!free}>
            {list.map((at, i) => { const { minutes } = wall(at, zone); return <button key={at} type="button" className="cell" data-at={at} data-on={d} data-minutes={minutes} tabIndex={d === first && !i ? 0 : -1} style={{ top: minutes / 60 * HOUR, height: HOST.minutes / 60 * HOUR + .5 }} aria-label={`${texts[i]}, ${longDay(d)}`} onClick={(e) => onPick(at, e.detail === 0)}><span>{texts[i]}</span></button>; })}
          </div>); })}
        <div className="rules" aria-hidden="true" />
        {live && <div className="now" style={{ top: clock / 60 * HOUR }}><time>{clockText(clock, h24)}</time></div>}
      </div>
    </section>
  );
}
