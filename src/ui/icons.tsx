// Drawn for this project on a 24 grid with 2 px lines.
const PATHS = {
  clock: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z M12 6.500V12l3.500 2',
  link: 'M15 3h6v6 M21 3 10.500 13.500 M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6',
  globe: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z M2 12h20 M12 2c2.700 2.800 4 6.200 4 10s-1.300 7.200-4 10c-2.700-2.800-4-6.200-4-10s1.300-7.200 4-10Z',
  day: 'M8 2.500v4 M16 2.500v4 M5 4.500h14a2 2 0 0 1 2 2V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6.500a2 2 0 0 1 2-2Z M3 10h18',
  grid: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z M3 9h18 M3 15h18 M9 3v18 M15 3v18',
  columns: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z M9 3v18 M15 3v18',
  updown: 'm7.500 15 4.500 4.500 4.500-4.500 M7.500 9 12 4.500 16.500 9',
  left: 'm15 6-6 6 6 6', right: 'm9 6 6 6-6 6', check: 'm5 12.500 4.500 4.500L19 7.500', cross: 'M6 6l12 12 M18 6 6 18',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z M20 20l-4-4',
  guest: 'M9 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z M2.500 20.500V19a4 4 0 0 1 4-4h5a4 4 0 0 1 4 4v1.500 M19 8v6 M16 11h6',
} as const;
export type IconName = keyof typeof PATHS;
export const Icon = ({ name, size = 16 }: { name: IconName; size?: number }) => (
  <svg className="icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[name]} /></svg>
);
