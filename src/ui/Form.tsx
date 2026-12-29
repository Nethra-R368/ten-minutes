import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { clockText, longDay, wall } from '../model/time.ts';
import { HOST, problems, type Details } from '../model/booking.ts';
import { Icon } from './icons.tsx';

interface Props { at: number; typed: boolean; zone: string; h24: boolean; sheet: boolean; moving: boolean; draft: Details; onDraft: (d: Details) => void; onConfirm: (d: Details) => void; onBack: () => void }

function Field({ label, error, need, children }: { label: string; error?: string; need?: boolean; children: (a: { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string; 'aria-required'?: true }) => ReactNode }) {
  const id = useId();
  return <div className="field"><label htmlFor={id}>{label}{need && <b aria-hidden="true"> *</b>}</label>
    {children({ id, ...(need && { 'aria-required': true }), ...(error && { 'aria-invalid': true, 'aria-describedby': id + 'e' }) })}
    {error && <p className="error" id={id + 'e'}>{error}</p>}</div>;
}

export function Form({ at, typed, zone, h24, sheet, moving, draft, onDraft, onConfirm, onBack }: Props) {
  const form = useRef<HTMLFormElement>(null);
  const [tries, setTries] = useState(0);
  const wrong = tries ? problems(draft) : {};
  const set = (d: Partial<Details>) => onDraft({ ...draft, ...d });
  // whoever came by keyboard, and everybody on a phone, goes on in the first field
  useEffect(() => { (typed || sheet ? form.current?.querySelector('input') : form.current)?.focus({ preventScroll: true }); }, []); // eslint-disable-line

  const send = (e: FormEvent) => {
    e.preventDefault(); setTries((n) => n + 1);
    if (!Object.keys(problems(draft)).length) onConfirm(draft);
  };
  // the errors and the cursor arrive together, so nothing typed in between is lost
  useLayoutEffect(() => { if (tries) form.current?.querySelector<HTMLElement>('[aria-invalid]')?.focus(); }, [tries]);
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); onBack(); }
    if (e.key !== 'Tab' || !sheet) return; // the sheet covers the page, so Tab stays inside it
    const all = [...form.current!.querySelectorAll<HTMLElement>('input, textarea, button')]; const [a, z] = [all[0], all.at(-1)!];
    if (e.shiftKey ? document.activeElement === a : document.activeElement === z) { e.preventDefault(); (e.shiftKey ? z : a).focus(); }
  };
  const body = (
    <form className="form" ref={form} tabIndex={-1} noValidate onSubmit={send} onKeyDown={keys} aria-label="Your details">
      <div className="fields">
        {sheet && <><h2>Confirm your details</h2><p className="chips"><span><Icon name="day" size={14} />{longDay(wall(at, zone).day)}, {clockText(wall(at, zone).minutes, h24).replace(/([ap]m)/, ' $1')}</span><span><Icon name="clock" size={14} />{HOST.minutes} min</span></p></>}
        <Field label="Your name" need error={wrong.name}>{(a) => <input {...a} autoComplete="name" value={draft.name} onChange={(e) => set({ name: e.target.value })} />}</Field>
        <Field label="Email address" need error={wrong.email}>{(a) => <input {...a} type="email" autoComplete="email" inputMode="email" value={draft.email} onChange={(e) => set({ email: e.target.value })} />}</Field>
        <Field label="Additional notes">{(a) => <textarea {...a} rows={3} placeholder="Please share anything that will help prepare for our meeting." value={draft.notes} onChange={(e) => set({ notes: e.target.value })} />}</Field>
        {draft.guests.map((g, i) => (
          <Field key={i} label={`Guest ${i + 1}`} error={wrong[`guest${i}`]}>{(a) => <span className="guest"><input {...a} type="email" autoFocus={!g} placeholder="Email" value={g} onChange={(e) => set({ guests: draft.guests.map((x, k) => k === i ? e.target.value : x) })} /><button type="button" aria-label={`Remove guest ${i + 1}`} onClick={() => set({ guests: draft.guests.filter((_, k) => k !== i) })}><Icon name="cross" /></button></span>}</Field>
        ))}
        {draft.guests.length < 5 && <button type="button" className="add" onClick={() => set({ guests: [...draft.guests, ''] })}><Icon name="guest" />{draft.guests.length ? 'Add another' : 'Add guests'}</button>}
        <p className="small">This is a practice build: the booking is kept in this browser only. Nobody gets a mail, and Asha is made up.</p>
      </div>
      <div className="actions"><button type="button" className="plain" onClick={onBack}>Back</button><button type="submit" className="main">{moving ? 'Move the call' : 'Confirm'}</button></div>
    </form>
  );
  return sheet ? <div className="shade" onPointerDown={(e) => { if (e.target === e.currentTarget) onBack(); }}><div className="dialog" role="dialog" aria-modal="true" aria-label="Confirm your details">{body}</div></div> : body;
}
