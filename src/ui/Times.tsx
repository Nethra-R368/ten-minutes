import { useEffect, useRef, type KeyboardEvent } from 'react';
import { WEEKDAYS, clockText, longDay, ordinal, wall, weekday, type Day } from '../model/time.ts';

interface Props { day: Day | null; list: number[] | null; loading: boolean; zone: string; h24: boolean; notice: string; next: Day | null; onH24: (on: boolean) => void; onPick: (at: number, typed: boolean) => void; onDay: (d: Day) => void }

export function Times({ day, list, loading, zone, h24, notice, next, onH24, onPick, onDay }: Props) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollTo({ top: 0 }); }, [day]);
  const keys = (e: KeyboardEvent<HTMLElement>) => {
    const way = { ArrowDown: 1, ArrowUp: -1 }[e.key]; const here = e.target as HTMLElement;
    if (!way || !here.matches('.slot')) return;
    e.preventDefault(); ((way > 0 ? here.nextElementSibling : here.previousElementSibling) as HTMLElement | null)?.focus();
  };
  return (
    <section className="times" aria-label="Choose a time">
      <header>
        <h2>{day && <>{WEEKDAYS[weekday(day)].slice(0, 3)} <span>{ordinal(+day.slice(8))}</span></>}</h2>
        <div className="switch" role="group" aria-label="Clock">
          <button type="button" aria-pressed={!h24} onClick={() => onH24(false)}>12h</button>
          <button type="button" aria-pressed={h24} onClick={() => onH24(true)}>24h</button>
        </div>
      </header>
      <p className="notice" role="status">{notice}</p>
      <div className="list" ref={box} key={day ?? 'none'} aria-busy={loading} onKeyDown={keys}>
        {loading ? Array.from({ length: 5 }, (_, i) => <i key={i} className="bar" />)
          : list?.length ? list.map((at) => { const t = clockText(wall(at, zone).minutes, h24); return <button key={at} type="button" className="slot" aria-label={`${t}, ${longDay(day!)}`} onClick={(e) => onPick(at, e.detail === 0)}>{t}</button>; })
          : day && <p className="none">No free times on this day.{next && <button type="button" onClick={() => onDay(next)}>Next free day: {longDay(next).replace(/, \d{4}$/, '')}</button>}</p>}
      </div>
    </section>
  );
}
