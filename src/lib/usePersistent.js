import { useEffect, useState } from 'react';

// useState that reads and writes localStorage. Storage can be missing or
// blocked (private windows), so every access is guarded.
const same = v => v;
export function usePersistent(key, initial, { revive = same, serialize = same } = {}) {
  const [value, setValue] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? initial : revive(JSON.parse(raw));
    } catch { return initial; }
  });
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(serialize(value))); } catch { /* storage unavailable */ }
  }, [key, value, serialize]);
  return [value, setValue];
}

// Current hash route: '', 'team', 'sleepers', 'settings'.
export function useHashRoute() {
  const read = () => window.location.hash.replace(/^#\/?/, '');
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => setRoute(read());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}
