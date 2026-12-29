import { useEffect, useMemo, useRef, useState } from 'react';
import { addDays, addMonths, cells, isDay, monthOf, times, wall, type Day } from '../model/time.ts';
import { EMPTY, HOST, type Booking, type Details } from '../model/booking.ts';
import { Bar, Columns, Week } from './Board.tsx';
import { Calendar } from './Calendar.tsx';
import { Done } from './Done.tsx';
import { Form } from './Form.tsx';
import { Info } from './Info.tsx';
import { Times } from './Times.tsx';
import { Clock, Views } from './Switch.tsx';
import { stepBack, useBookings, useDraft, useMedia, useNow, usePlace, usePreferences } from './state.ts';

/** Free times for every day on show. `?wait=1500` answers late, to see and test the loading state. */
function useFree(days: Day[], zone: string, now: number, taken: ReadonlySet<number>) {
  const free = useMemo(() => new Map(days.map((d) => [d, times(d, zone, HOST, now, taken)])), [days, zone, now, taken]);
  const wait = Number(new URLSearchParams(location.search).get('wait')) || 0;
  const [ready, setReady] = useState<unknown>(wait ? null : days);
  useEffect(() => { if (!wait) return; const t = setTimeout(() => setReady(days), wait); return () => clearTimeout(t); }, [days, wait]);
  return !wait || ready === days ? free : null;
}

export function App() {
  const now = useNow();
  const [place, go] = usePlace();
  const { zone, h24, setZone, setH24 } = usePreferences();
  const { bookings, fresh, change } = useBookings();
  const [draft, setDraft] = useDraft();
  const [notice, setNotice] = useState('');
  const narrow = useMedia('(max-width: 767px)');
  const wide = useMedia('(min-width: 1024px)');
  const view = wide ? place.view : 'month'; // week and columns need the room
  const typed = useRef(false);

  const today = wall(now, zone).day;
  const lastDay = wall(now + HOST.daysAhead * 86_400_000, zone).day;
  const last = monthOf(lastDay);
  const asked = place.month ?? (place.day ? monthOf(place.day) : monthOf(today));
  const month = asked < monthOf(today) ? monthOf(today) : asked > last ? last : asked;
  const grid = useMemo(() => cells(month, today, view === 'month'), [month, today, view]);
  const days = useMemo(() => grid.filter((c) => c.show).map((c) => c.day), [grid]);
  // the time that is being moved counts as free again
  const taken = useMemo(() => new Set(bookings.map((b) => b.at).filter((at) => at !== place.move)), [bookings, place.move]);
  const fits = isDay(place.day) && (view === 'month' ? days.includes(place.day) : place.day >= today && place.day <= lastDay);
  // week and columns start at the chosen day and may reach into the next month
  const length = view === 'week' ? 7 : view === 'column' ? 6 : 0;
  const wanted = useMemo(() => [...new Set([...days, ...Array.from({ length: length ? days.length + length : 0 }, (_, i) => addDays(fits ? place.day! : days[0], i))])], [days, length, fits, place.day]);
  const free = useFree(wanted, zone, now, taken);
  const day = fits ? place.day : free ? days.find((d) => free.get(d)!.length) ?? null : null;
  const start = day ?? (monthOf(today) === month ? today : days[0]);
  const board = Array.from({ length }, (_, i) => addDays(start, i));

  const booked = place.done !== null ? bookings.find((b) => b.at === place.done) : undefined;
  const slotFree = place.slot !== null && times(wall(place.slot, zone).day, zone, HOST, now, taken).includes(place.slot);
  const step = booked ? 'done' : slotFree ? 'form' : 'pick';

  // A shared or old link may point at a time that is gone.
  useEffect(() => {
    if (place.slot !== null && !slotFree && !booked) { setNotice('That time is gone. These are still free.'); go({ slot: null, day: wall(place.slot, zone).day, month: null }); }
  }, [place.slot, slotFree, booked, zone, go]);

  const card = useRef<HTMLDivElement>(null);
  const before = useRef(step);
  const left = useRef<number | null>(null); // the time that was open last
  if (step === 'form') left.current = place.slot;
  useEffect(() => { // after a step the keyboard goes on where the eyes are
    if (before.current === step) return;
    before.current = step;
    (step === 'pick' ? card.current?.querySelector<HTMLElement>(`[data-at="${left.current}"]`) ?? card.current?.querySelector<HTMLElement>('.slot, .cell[tabindex="0"]') : step === 'done' ? card.current?.querySelector<HTMLElement>('h1') : null)?.focus({ preventScroll: true });
  }, [step]);

  const confirm = (details: Details) => {
    const at = place.slot!;
    if (fresh().some((b) => b.at === at && at !== place.move)) { setNotice('Somebody took that time a moment ago. These are still free.'); go({ slot: null }); return; }
    const clean = { ...details, name: details.name.trim(), email: details.email.trim(), guests: details.guests.map((g) => g.trim()).filter(Boolean) };
    change((list) => [...list.filter((b) => b.at !== place.move), { ...clean, at, zone }]);
    setDraft(EMPTY); setNotice('');
    go({ slot: null, move: null, done: at, day: null, month: null });
  };
  const pickAgain = (b: Booking) => { setDraft({ name: b.name, email: b.email, notes: b.notes, guests: b.guests }); go({ done: null, move: b.at, day: wall(b.at, zone).day, month: null }, 'push'); };

  const views = wide && step !== 'done' && <Views view={view} onView={(v) => { setNotice(''); go({ view: v, day }); }} />;
  const pick = (d: Day | null, at: number, byKey: boolean) => { typed.current = byKey; setNotice(''); go({ slot: at, day: d, month: view === 'month' ? month : null }, 'push'); };
  const info = <Info zone={zone} h24={h24} now={now} slot={step === 'form' ? place.slot : null} moving={place.move} onZone={setZone} />;
  const calendar = <Calendar grid={grid} month={month} today={today} day={day} free={free} first={monthOf(today)} last={last}
    onDay={(d) => { setNotice(''); go({ day: d, month }); }} onMonth={(n) => { setNotice(''); go({ month: addMonths(month, n), day: null }); }} />;
  const form = (sheet: boolean) => step === 'form' && <Form key={place.slot} at={place.slot!} typed={typed.current} zone={zone} h24={h24} sheet={sheet} moving={place.move !== null} draft={draft} onDraft={setDraft} onConfirm={confirm} onBack={() => stepBack(() => go({ slot: null }))} />;

  if (view !== 'month' && step !== 'done') return (
    <div className="board" data-view={view} ref={card}>
      <aside className="side">{info}{calendar}<p className="label">Practice build. Nothing you type leaves this browser.</p></aside>
      <main>
        <Bar days={board} today={today} last={lastDay} onStart={(d) => { setNotice(''); go({ day: d, month: null }); }}><p className="notice" role="status">{notice}</p><Clock h24={h24} onH24={setH24} />{views}</Bar>
        {view === 'week' ? <Week days={board} today={today} free={free} zone={zone} h24={h24} now={now} onPick={(at, k) => pick(start, at, k)} /> : <Columns days={board} today={today} free={free} zone={zone} h24={h24} now={now} onPick={(at, k) => pick(start, at, k)} />}
      </main>
      {form(true)}
    </div>
  );

  return (
    <div className="page">
      {views && <header>{views}</header>}
      <main className="card" data-step={step} ref={card}>
        {step === 'done'
          ? <Done booking={booked!} zone={zone} h24={h24} now={now} onMove={() => pickAgain(booked!)} onCancel={() => { change((l) => l.filter((b) => b !== booked && b.at !== booked!.at)); setNotice('Your call is cancelled. The time is free again.'); go({ done: null }); }} />
          : <>
            {info}
            {(step === 'pick' || narrow) && <>
              {calendar}
              <Times day={day} list={day && free ? free.get(day) ?? [] : null} loading={!free} zone={zone} h24={h24} notice={notice} onH24={setH24} onPick={(at, k) => pick(day, at, k)}
                next={day && free ? days.find((d) => d > day && free.get(d)!.length) ?? null : null} onDay={(d) => go({ day: d, month })} />
            </>}
            {form(narrow)}
          </>}
      </main>
      <footer className="foot"><strong>Ten Minutes</strong><span>Practice build. Nothing you type leaves this browser.</span></footer>
    </div>
  );
}
