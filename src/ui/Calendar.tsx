import { useEffect, useRef, type KeyboardEvent } from 'react';
import { MONTHS, WEEKDAYS, addDays, longDay, weekday, type Cell, type Day } from '../model/time.ts';
import { Icon } from './icons.tsx';

interface Props { grid: Cell[]; month: string; today: Day; day: Day | null; free: Map<Day, number[]> | null; first: string; last: string; onDay: (d: Day) => void; onMonth: (n: 1 | -1) => void }

export function Calendar({ grid, month, today, day, free, first, last, onDay, onMonth }: Props) {
  const body = useRef<HTMLDivElement>(null);
  const jump = useRef<Day | null>(null); // where the keyboard lands after a month change
  const open = (d: Day) => !!free?.get(d)?.length;
  const stop = day && grid.some((c) => c.show && c.day === day) ? day : grid.find((c) => c.show && open(c.day))?.day;

  const focus = (d: Day) => body.current?.querySelector<HTMLElement>(`[data-day="${d}"]`)?.focus();
  useEffect(() => { if (!jump.current || !free) return; const d = jump.current; jump.current = null; const near = grid.filter((c) => c.show && open(c.day)).sort((a, b) => Math.abs(Date.parse(a.day) - Date.parse(d)) - Math.abs(Date.parse(b.day) - Date.parse(d)))[0]; if (near) focus(near.day); });

  const keys = (e: KeyboardEvent, from: Day) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -weekday(from), End: 6 - weekday(from), PageUp: -28, PageDown: 28 }[e.key];
    if (step === undefined || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const to = addDays(from, step); const page = e.key.startsWith('Page');
    if (!page && grid.some((c) => c.show && c.day === to)) { focus(to); return; }
    const way = to > from ? 1 : -1;
    if (way === 1 ? month < last : month > first) { jump.current = to; onMonth(way); }
  };

  const [year, number] = month.split('-');
  return (
    <section className="cal" aria-label="Choose a day">
      <header>
        <h2 aria-live="polite">{MONTHS[+number - 1]} <span>{year}</span></h2>
        <button type="button" className="step" aria-label="Previous month" disabled={month <= first} onClick={() => onMonth(-1)}><Icon name="left" /></button>
        <button type="button" className="step" aria-label="Next month" disabled={month >= last} onClick={() => onMonth(1)}><Icon name="right" /></button>
      </header>
      <div className="weekdays" aria-hidden="true">{WEEKDAYS.map((w) => <span key={w}>{w.slice(0, 3)}</span>)}</div>
      <div className="days" ref={body} role="group" aria-label={`Days in ${MONTHS[+number - 1]} ${year}`} aria-busy={!free}>
        {grid.map((c) => {
          if (!c.show) return <span key={c.day} />;
          if (!free) return <span key={c.day} className={c.day < today ? 'past' : 'ghost'}>{c.day < today ? +c.day.slice(8) : null}</span>;
          const n = free.get(c.day)?.length ?? 0;
          return (
            <button key={c.day} type="button" className="day" data-day={c.day} data-open={n > 0} aria-pressed={c.day === day} aria-disabled={!n} aria-current={c.day === today ? 'date' : undefined}
              tabIndex={c.day === stop ? 0 : -1} aria-label={`${longDay(c.day)}, ${n ? `${n} free times` : 'no free times'}`} onClick={() => n && onDay(c.day)} onKeyDown={(e) => keys(e, c.day)}>
              {c.label && <small>{c.label}</small>}{+c.day.slice(8)}
            </button>
          );
        })}
      </div>
      {free && !grid.some((c) => c.show && open(c.day)) && <p className="none">No free times in {MONTHS[+number - 1]}. {month < last ? <button type="button" onClick={() => onMonth(1)}>Look at {MONTHS[+number % 12]}</button> : null}</p>}
    </section>
  );
}
