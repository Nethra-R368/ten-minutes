import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { gmt, offset, zoneName, zoneWords } from '../model/time.ts';
import { Icon } from './icons.tsx';

const nice = (z: string) => z.replaceAll('_', ' ');
const ALL = Intl.supportedValuesOf('timeZone').map(zoneName);

export function ZonePicker({ zone, now, onZone }: { zone: string; now: number; onZone: (z: string) => void }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [at, setAt] = useState(0);
  const root = useRef<HTMLSpanElement>(null); const trigger = useRef<HTMLButtonElement>(null); const list = useRef<HTMLUListElement>(null);

  const zones = useMemo(() => {
    if (!open) return [];
    const words = text.toLowerCase().split(/[\s/_]+/).filter(Boolean);
    return [...new Set([zone, 'UTC', ...ALL])].map((z) => ({ z, label: gmt(now, z), o: offset(now, z) }))
      .filter(({ z, label }) => words.every((w) => `${zoneWords(z)} ${label}`.toLowerCase().includes(w)))
      .sort((a, b) => a.o - b.o || a.z.localeCompare(b.z));
  }, [open, text, zone, now]);

  const show = () => { setText(''); setOpen(true); };
  const close = (back: boolean) => { setOpen(false); if (back) trigger.current?.focus(); };
  // the current zone is in the middle of the list when it opens; after typing, the first hit is chosen
  useEffect(() => { if (open) setAt(text ? 0 : Math.max(0, zones.findIndex((x) => x.z === zone))); }, [open, text]); // eslint-disable-line
  useEffect(() => { list.current?.children[at]?.scrollIntoView({ block: text ? 'nearest' : 'center' }); }, [at, open]); // eslint-disable-line
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) close(false); };
    addEventListener('pointerdown', away); return () => removeEventListener('pointerdown', away);
  }, [open]);

  const pick = (z: string) => { onZone(z); close(true); };
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setAt((i) => Math.min(zones.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1)))); }
    else if (e.key === 'Enter') { e.preventDefault(); if (zones[at]) pick(zones[at].z); }
    else if (e.key === 'Escape') { e.preventDefault(); close(true); }
    else if (e.key === 'Tab') close(false);
  };
  return (
    <span className="zone" ref={root}>
      <button type="button" className="zone-now" ref={trigger} aria-haspopup="listbox" aria-expanded={open} aria-label={`Time zone: ${nice(zone)}`} onClick={() => open ? close(true) : show()}><Icon name="globe" />{nice(zone)}<Icon name="updown" size={14} /></button>
      {open && <span className="zone-pop">
        <span className="zone-find"><Icon name="search" /><input autoFocus role="combobox" aria-label="Search time zones" aria-expanded="true" aria-controls={id} aria-activedescendant={zones[at] ? `${id}-${at}` : undefined} placeholder="Time zone" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={keys} /></span>
        <ul id={id} role="listbox" aria-label="Time zones" ref={list}>
          {zones.map(({ z, label }, i) => <li key={z} id={`${id}-${i}`} role="option" aria-selected={z === zone} data-at={i === at} onPointerMove={() => i !== at && setAt(i)} onClick={() => pick(z)}><span>{nice(z)}</span><small>{label}</small></li>)}
          {!zones.length && <li className="zone-none">No zone is called “{text}”</li>}
        </ul>
      </span>}
    </span>
  );
}
