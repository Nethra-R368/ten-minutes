import { clockText, longDay, wall } from '../model/time.ts';
import { HOST } from '../model/booking.ts';
import { Icon } from './icons.tsx';
import { ZonePicker } from './ZonePicker.tsx';

export const span = (at: number, zone: string, h24: boolean) => {
  const a = wall(at, zone).minutes; const b = wall(at + HOST.minutes * 60_000, zone).minutes;
  const [from, to] = [clockText(a, h24), clockText(b, h24)];
  if (h24) return `${from} – ${to}`;
  // "2:10 – 2:20 pm", and "11:55 am – 12:05 pm" when the halves differ
  return from.slice(-2) === to.slice(-2) ? `${from.slice(0, -2)} – ${to.slice(0, -2)} ${to.slice(-2)}` : `${from.slice(0, -2)} ${from.slice(-2)} – ${to.slice(0, -2)} ${to.slice(-2)}`;
};

export function Info({ zone, h24, now, slot, moving, onZone }: { zone: string; h24: boolean; now: number; slot: number | null; moving: number | null; onZone: (z: string) => void }) {
  return (
    <section className="info" aria-label="About this call">
      <span className="avatar" aria-hidden="true">{HOST.name.split(' ').map((w) => w[0]).join('').slice(0, 2)}</span>
      <p className="host">{HOST.name}</p>
      <h1>{HOST.title}</h1>
      <p className="about">{HOST.about}</p>
      <ul className="facts">
        {moving !== null && <li className="was"><Icon name="day" /><span>Moving from<br /><s>{longDay(wall(moving, zone).day)}, {span(moving, zone, h24)}</s></span></li>}
        {slot !== null && <li><Icon name="day" /><span>{longDay(wall(slot, zone).day)}<br />{span(slot, zone, h24)}</span></li>}
        <li><Icon name="clock" /><span>{HOST.minutes} min</span></li>
        <li><Icon name="link" /><span>Video call</span></li>
        <li>{slot === null ? <ZonePicker zone={zone} now={now} onZone={onZone} /> : <><Icon name="globe" /><span>{zone.replaceAll('_', ' ')}</span></>}</li>
      </ul>
      <p className="label">Practice build. Nothing you type leaves this browser.</p>
    </section>
  );
}
