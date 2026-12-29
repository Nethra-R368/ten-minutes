import { useState } from 'react';
import { longDay, wall } from '../model/time.ts';
import { HOST, calendarFile, type Booking } from '../model/booking.ts';
import { Icon } from './icons.tsx';
import { span } from './Info.tsx';

export function Done({ booking: b, zone, h24, now, onMove, onCancel }: { booking: Booking; zone: string; h24: boolean; now: number; onMove: () => void; onCancel: () => void }) {
  const [sure, setSure] = useState(false);
  const file = () => {
    const url = URL.createObjectURL(new Blob([calendarFile(b, HOST.minutes, `${HOST.title} with ${HOST.name}`, now)], { type: 'text/calendar' }));
    Object.assign(document.createElement('a'), { href: url, download: 'ten-minutes.ics' }).click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <section className="done" aria-label="Your booking">
      <span className="tick"><Icon name="check" size={24} /></span>
      <h1 tabIndex={-1}>You are booked</h1>
      <p>Ten minutes with {HOST.name.split(' ')[0]}. Bring one question.</p>
      <dl>
        <dt>When</dt><dd>{longDay(wall(b.at, zone).day)}<br />{span(b.at, zone, h24)} <small>({zone.replaceAll('_', ' ')})</small></dd>
        <dt>Who</dt><dd>{b.name}<br /><small>{b.email}</small>{b.guests.map((g) => <span key={g}><br /><small>{g}</small></span>)}</dd>
        {b.notes && <><dt>Notes</dt><dd className="notes">{b.notes}</dd></>}
      </dl>
      <div className="after">
        <button type="button" className="main" onClick={file}>Add to calendar</button>
        <button type="button" className="line" onClick={onMove}>Move</button>
        {sure ? <button type="button" className="line danger" autoFocus onBlur={() => setSure(false)} onClick={onCancel}>Yes, cancel it</button> : <button type="button" className="line" onClick={() => setSure(true)}>Cancel</button>}
      </div>
    </section>
  );
}
