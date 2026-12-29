import { useEffect, useRef, type KeyboardEvent } from 'react';
import { WEEKDAYS, longDay, ordinal, slotTexts, weekday, type Day } from '../model/time.ts';

import { Clock } from './Switch.tsx';

interface Props { day: Day | null; list: number[] | null; loading: boolean; zone: string; h24: boolean; notice: string; next: Day | null; onH24: (on: boolean) => void; onPick: (at: number, typed: boolean) => void; onDay: (d: Day) => void }

export function Times({ day, list, loading, zone, h24, notice, next, onH24, onPick, onDay }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const texts = slotTexts(list ?? [], zone, h24);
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
        <Clock h24={h24} onH24={onH24} />
      </header>
      <p className="notice" role="status">{notice}</p>
      <div className="list" ref={box} key={day ?? 'none'} aria-busy={loading} onKeyDown={keys}>
        {loading ? Array.from({ length: 5 }, (_, i) => <i key={i} className="hold" />)
          : list?.length ? list.map((at, i) => <button key={at} type="button" className="slot" data-at={at} aria-label={`${texts[i]}, ${longDay(day!)}`} onClick={(e) => onPick(at, e.detail === 0)}>{texts[i]}</button>)
          : day && <p className="none">No free times on this day.{next && <button type="button" onClick={() => onDay(next)}>Next free day: {longDay(next).replace(/, \d{4}$/, '')}</button>}</p>}
      </div>
    </section>
  );
}
