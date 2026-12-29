import { useCallback, useEffect, useRef, useState } from 'react';
import { isDay, isZone, zoneName, type Day } from '../model/time.ts';
import { EMPTY, readBookings, type Booking, type Details } from '../model/booking.ts';

const KEY = { bookings: 'ten-minutes.bookings', draft: 'ten-minutes.draft', zone: 'ten-minutes.zone', h24: 'ten-minutes.h24' };
// Private windows and full disks throw. The page keeps working, it only forgets.
const load = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const save = (k: string, v: string) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };

export type View = 'month' | 'week' | 'column';
export interface Place { view: View; month: string | null; day: Day | null; slot: number | null; done: number | null; move: number | null }

function readPlace(): Place {
  const q = new URLSearchParams(location.search);
  const ms = (k: string) => { const n = Date.parse(q.get(k) ?? ''); return Number.isNaN(n) ? null : n; };
  const day = q.get('date'); const month = q.get('month'); const view = q.get('view');
  return { view: view === 'week' || view === 'column' ? view : 'month', day: isDay(day) ? day : null, month: isDay(`${month}-01`) ? month : null, slot: ms('slot'), done: ms('done'), move: ms('move') };
}
const writePlace = (p: Place) => {
  const q = new URLSearchParams();
  if (p.view !== 'month') q.set('view', p.view);
  if (p.month) q.set('month', p.month);
  if (p.day) q.set('date', p.day);
  for (const k of ['slot', 'done', 'move'] as const) if (p[k] !== null) q.set(k, new Date(p[k]).toISOString().slice(0, 16) + 'Z');
  const wait = new URLSearchParams(location.search).get('wait'); if (wait) q.set('wait', wait);
  return `${location.pathname}?${q}`;
};

/** Where the visitor is lives in the address, so back, reload and a shared link all work. */
export function usePlace() {
  const [place, set] = useState(readPlace);
  const latest = useRef(place); latest.current = place;
  useEffect(() => { const back = () => set(readPlace()); addEventListener('popstate', back); return () => removeEventListener('popstate', back); }, []);
  const go = useCallback((change: Partial<Place>, how: 'push' | 'replace' = 'replace') => {
    const next = { ...latest.current, ...change }; latest.current = next;
    // an entry of our own remembers that the page before it was this page too, so Back never leaves by surprise
    if (how === 'push') history.pushState({ own: true }, '', writePlace(next)); else history.replaceState(history.state, '', writePlace(next));
    set(next);
  }, []);
  return [place, go] as const;
}

/** One step back, and never out of the page: whoever came by a link to a time has nothing of ours behind them. */
export const stepBack = (otherwise: () => void) => { if (history.state?.own) history.back(); else otherwise(); };

/** The current time, refreshed often enough that a time which has passed is never offered for long. */
export function useNow() {
  const fixed = Date.parse(new URLSearchParams(location.search).get('now') ?? '');
  const read = () => Number.isNaN(fixed) ? Date.now() : fixed;
  const [now, set] = useState(read);
  useEffect(() => { const tick = () => set(read()); const t = setInterval(tick, 20_000); addEventListener('focus', tick); return () => { clearInterval(t); removeEventListener('focus', tick); }; }, []);
  return now;
}

export function usePreferences() {
  const [zone, setZone] = useState(() => { const z = load(KEY.zone); return zoneName(isZone(z) ? z : Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'); });
  const [h24, setH24] = useState(() => load(KEY.h24) === 'yes');
  return { zone, h24, setZone: (z: string) => { save(KEY.zone, z); setZone(z); }, setH24: (on: boolean) => { save(KEY.h24, on ? 'yes' : 'no'); setH24(on); } };
}

export function useBookings() {
  const [bookings, set] = useState(() => readBookings(load(KEY.bookings)));
  // another tab may book the time that is open here
  useEffect(() => { const heard = (e: StorageEvent) => { if (e.key === KEY.bookings || e.key === null) set(readBookings(load(KEY.bookings))); }; addEventListener('storage', heard); return () => removeEventListener('storage', heard); }, []);
  const change = (f: (list: Booking[]) => Booking[]) => { const next = f(readBookings(load(KEY.bookings))); const kept = save(KEY.bookings, JSON.stringify(next)); set(next); return kept; };
  return { bookings, fresh: () => readBookings(load(KEY.bookings)), change };
}

export function useDraft() {
  const [draft, set] = useState<Details>(() => { try { const d = JSON.parse(sessionStorage.getItem(KEY.draft) ?? 'null'); return d && Array.isArray(d.guests) ? { ...EMPTY, ...d } : EMPTY; } catch { return EMPTY; } });
  const change = (d: Details) => { set(d); try { sessionStorage.setItem(KEY.draft, JSON.stringify(d)); } catch { /* only forgotten */ } };
  return [draft, change] as const;
}

export function useMedia(query: string) {
  const [narrow, set] = useState(() => matchMedia(query).matches);
  useEffect(() => { const m = matchMedia(query); const f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return narrow;
}
