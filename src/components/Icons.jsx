// One outline icon set, 1.5px stroke, currentColor. Decorative: hidden from AT.
const Svg = ({ children, size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {children}
  </svg>
);

export const BoardIcon = p => <Svg {...p}><path d="M4 6h16M4 12h16M4 18h16" /><path d="M8 4v16" /></Svg>;
export const TeamIcon = p => <Svg {...p}><path d="M12 3l9 9-9 9-9-9z" /><circle cx="12" cy="12" r="1.5" /></Svg>;
export const StarIcon = ({ filled, ...p }) => (
  <Svg {...p}><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" fill={filled ? 'currentColor' : 'none'} /></Svg>
);
export const SettingsIcon = p => <Svg {...p}><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></Svg>;
export const SearchIcon = p => <Svg size={14} {...p}><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4-4" /></Svg>;
export const CloseIcon = p => <Svg size={14} {...p}><path d="M6 6l12 12M18 6L6 18" /></Svg>;
export const ExternalIcon = p => <Svg size={12} {...p}><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></Svg>;

// The Diamond Ranks mark: an infield diamond with bases.
export const Mark = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
    <path d="M16 3.5L28.5 16 16 28.5 3.5 16z" fill="none" stroke="var(--accent)" strokeWidth="1.75" strokeLinejoin="round" />
    <rect x="14" y="2" width="4" height="4" transform="rotate(45 16 4)" fill="var(--text)" />
    <rect x="2" y="14" width="4" height="4" transform="rotate(45 4 16)" fill="var(--text)" />
    <rect x="26" y="14" width="4" height="4" transform="rotate(45 28 16)" fill="var(--text)" />
    <path d="M16 30l-2.2-2.2v-2h4.4v2z" fill="var(--text)" />
  </svg>
);
