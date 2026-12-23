import React from 'react';

const PATHS = {
  topology: ['M7 6h10', 'M6 8l5 9', 'M18 8l-5 9'],
  tree: ['M12 4v6', 'M6 14v-2h12v2', 'M6 14v6', 'M12 14v6', 'M18 14v6'],
  tasks: ['M9 6h11', 'M9 12h11', 'M9 18h11', 'M4 6l1.5 1.5L7.5 5', 'M4 12l1.5 1.5L7.5 11', 'M4 18l1.5 1.5L7.5 17'],
  timeline: ['M3 5v14', 'M7 9h10', 'M10 13h8', 'M7 17h5'],
  tools: ['M14.5 6.5a4 4 0 0 0-5.2 5.2L4 17v3h3l5.3-5.3a4 4 0 0 0 5.2-5.2l-2.4 2.4-2-2 2.4-2.4z'],
  files: ['M6 3h8l4 4v14H6z', 'M14 3v4h4'],
  messages: ['M4 5h16v11H9l-5 4z', 'M8 9h8', 'M8 12h5'],
  alert: ['M12 3l10 18H2z', 'M12 9v5', 'M12 17h.01'],
  info: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M12 11v5', 'M12 8h.01'],
  refresh: ['M20 11a8 8 0 1 0-2.3 6.3', 'M20 4v7h-7'],
  search: ['M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z', 'M20 20l-4-4'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  check: ['M5 12l5 5L20 7'],
  x: ['M6 6l12 12', 'M18 6L6 18'],
  clock: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M12 7v5l3 2'],
  play: ['M7 5l12 7-12 7z'],
  pause: ['M8 5v14', 'M16 5v14'],
  circle: ['M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z'],
  dot: ['M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z'],
  spinner: ['M12 3a9 9 0 1 0 9 9'],
  question: ['M9 9a3 3 0 1 1 5 2c-1 .8-2 1.3-2 2.5', 'M12 17h.01'],
  ban: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M6 6l12 12'],
  chevronDown: ['M6 9l6 6 6-6'],
  chevronRight: ['M9 6l6 6-6 6'],
  panelLeft: ['M4 5h16v14H4z', 'M9 5v14'],
  panelRight: ['M4 5h16v14H4z', 'M15 5v14'],
  shield: ['M12 3l8 3v6c0 5-3.5 7.5-8 9-4.5-1.5-8-4-8-9V6z', 'M9 12l2 2 4-4'],
  folder: ['M3 6h6l2 2h10v11H3z'],
  link: ['M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1', 'M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1'],
  cpu: ['M6 6h12v12H6z', 'M9 2v4', 'M15 2v4', 'M9 18v4', 'M15 18v4', 'M2 9h4', 'M2 15h4', 'M18 9h4', 'M18 15h4', 'M10 10h4v4h-4z'],
  layers: ['M12 4l9 5-9 5-9-5z', 'M3 14l9 5 9-5'],
  terminal: ['M4 5h16v14H4z', 'M7 10l3 2-3 2', 'M12 15h5'],
  arrowRight: ['M5 12h14', 'M13 6l6 6-6 6'],
  arrowLeft: ['M19 12H5', 'M11 6l-6 6 6 6'],
  copy: ['M9 9h11v11H9z', 'M5 15H4V4h11v1'],
  spinner2: ['M12 3a9 9 0 1 1-9 9'],
  eye: ['M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z', 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'],
  diff: ['M6 4v12', 'M4 6h4', 'M18 8v12', 'M16 18h4', 'M6 20h6', 'M15 6h3'],
  box: ['M4 7l8-4 8 4v10l-8 4-8-4z', 'M4 7l8 4 8-4', 'M12 11v10'],
  chart: ['M4 20V11', 'M10 20V5', 'M16 20v-6', 'M3 20h18'],
  flag: ['M5 21V4', 'M5 4h13l-3 4 3 4H5'],
  hand: ['M8 12V5.5a1.5 1.5 0 0 1 3 0V11', 'M11 11V4.5a1.5 1.5 0 0 1 3 0V11', 'M14 11V6.5a1.5 1.5 0 0 1 3 0V13', 'M17 13v-2a1.5 1.5 0 0 1 3 0v5a6 6 0 0 1-6 6h-1.5a5 5 0 0 1-4.2-2.3L5 15.2a1.6 1.6 0 0 1 2.6-1.8L8 14'],
};

export function Icon({ name, size = 16, className = '', strokeWidth = 1.8 }) {
  const paths = PATHS[name] || PATHS.circle;
  return (
    <svg
      className={'tv-icon' + (className ? ' ' + className : '')}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {paths.map((d, i) => <path key={i} d={d} />)}
    </svg>
  );
}

export function BrandMark({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect x="2" y="2" width="28" height="28" rx="8" fill="var(--tv-brand-soft, rgba(37,99,235,.10))" stroke="var(--tv-brand, #2563eb)" strokeWidth="1.4" />
      <circle cx="16" cy="9" r="2.6" fill="var(--tv-brand, #2563eb)" />
      <circle cx="9" cy="22" r="2.6" fill="var(--tv-brand, #2563eb)" />
      <circle cx="23" cy="22" r="2.6" fill="var(--tv-brand, #2563eb)" />
      <path d="M16 11.6L9.8 19.8M16 11.6l6.2 8.2M11.6 22h8.8" stroke="var(--tv-brand, #2563eb)" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
