import { useEffect, useMemo, useRef, useState } from 'react';
import { addMonths, cells, monthOf, times, wall, type Day } from '../model/time.ts';
import { EMPTY, HOST, type Booking, type Details } from '../model/booking.ts';
import { Calendar } from './Calendar.tsx';
import { Done } from './Done.tsx';
import { Form } from './Form.tsx';
import { Info } from './Info.tsx';
import { Times } from './Times.tsx';
import { useBookings, useDraft, useNarrow, useNow, usePlace, usePreferences } from './state.ts';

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
  const narrow = useNarrow();
  const typed = useRef(false);

  const today = wall(now, zone).day;
  const last = monthOf(wall(now + HOST.daysAhead * 86_400_000, zone).day);
  const asked = place.month ?? (place.day ? monthOf(place.day) : monthOf(today));
  const month = asked < monthOf(today) ? monthOf(today) : asked > last ? last : asked;
  const grid = useMemo(() => cells(month, today), [month, today]);
  const days = useMemo(() => grid.filter((c) => c.show).map((c) => c.day), [grid]);
  // the time that is being moved counts as free again
  const taken = useMemo(() => new Set(bookings.map((b) => b.at).filter((at) => at !== place.move)), [bookings, place.move]);
  const free = useFree(days, zone, now, taken);
  const day = place.day && days.includes(place.day) ? place.day : free ? days.find((d) => free.get(d)!.length) ?? null : null;

  const booked = place.done !== null ? bookings.find((b) => b.at === place.done) : undefined;
  const slotFree = place.slot !== null && times(wall(place.slot, zone).day, zone, HOST, now, taken).includes(place.slot);
  const step = booked ? 'done' : slotFree ? 'form' : 'pick';

  // A shared or old link may point at a time that is gone.
  useEffect(() => {
    if (place.slot !== null && !slotFree && !booked) { setNotice('That time is gone. These are still free.'); go({ slot: null, day: wall(place.slot, zone).day, month: null }); }
  }, [place.slot, slotFree, booked, zone, go]);

  const card = useRef<HTMLDivElement>(null);
  const before = useRef(step);
  useEffect(() => { // after a step the keyboard goes on where the eyes are
    if (before.current === step) return;
    before.current = step;
    (step === 'pick' ? card.current?.querySelector<HTMLElement>('.slot') : step === 'done' ? card.current?.querySelector<HTMLElement>('h1') : null)?.focus({ preventScroll: true });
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

  return (
    <div className="page">
      <main className="card" data-step={step} ref={card}>
        {step === 'done'
          ? <Done booking={booked!} zone={zone} h24={h24} now={now} onMove={() => pickAgain(booked!)} onCancel={() => { change((l) => l.filter((b) => b !== booked && b.at !== booked!.at)); setNotice('Your call is cancelled. The time is free again.'); go({ done: null }); }} />
          : <>
            <Info zone={zone} h24={h24} now={now} slot={step === 'form' ? place.slot : null} moving={place.move} onZone={setZone} />
            {(step === 'pick' || narrow) && <>
              <Calendar grid={grid} month={month} today={today} day={day} free={free} first={monthOf(today)} last={last}
                onDay={(d) => { setNotice(''); go({ day: d, month }); }}
                onMonth={(n) => { setNotice(''); go({ month: addMonths(month, n), day: null }); }} />
              <Times day={day} list={day && free ? free.get(day) ?? [] : null} loading={!free} zone={zone} h24={h24} notice={notice} onH24={setH24} onPick={(at, byKey) => { typed.current = byKey; setNotice(''); go({ slot: at, day, month }, 'push'); }}
                next={day && free ? days.find((d) => d > day && free.get(d)!.length) ?? null : null} onDay={(d) => go({ day: d, month })} />
            </>}
            {step === 'form' && <Form key={place.slot} at={place.slot!} typed={typed.current} zone={zone} h24={h24} sheet={narrow} moving={place.move !== null} draft={draft} onDraft={setDraft} onConfirm={confirm} onBack={() => { if (history.state === null && history.length > 1) history.back(); else go({ slot: null }); }} />}
          </>}
      </main>
      <footer className="foot"><strong>Ten Minutes</strong><span>Practice build. Nothing you type leaves this browser.</span></footer>
    </div>
  );
}
