import { Icon, type IconName } from './icons.tsx';
import type { View } from './state.ts';

export const Clock = ({ h24, onH24 }: { h24: boolean; onH24: (on: boolean) => void }) => (
  <div className="switch" role="group" aria-label="Clock">
    <button type="button" aria-pressed={!h24} onClick={() => onH24(false)}>12h</button>
    <button type="button" aria-pressed={h24} onClick={() => onH24(true)}>24h</button>
  </div>
);

const VIEWS: [View, IconName, string][] = [['month', 'day', 'Month'], ['week', 'grid', 'Week'], ['column', 'columns', 'Columns']];
export const Views = ({ view, onView }: { view: View; onView: (v: View) => void }) => (
  <div className="switch views" role="group" aria-label="View">
    {VIEWS.map(([v, icon, name]) => <button key={v} type="button" title={name} aria-label={name} aria-pressed={v === view} onClick={() => onView(v)}><Icon name={icon} /></button>)}
  </div>
);
