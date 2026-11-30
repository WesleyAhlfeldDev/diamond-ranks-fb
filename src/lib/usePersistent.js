import { useCallback, useEffect, useState } from 'react';

// useState that reads and writes localStorage. Storage can be missing or
// blocked (private windows), so every access is guarded. When `key` changes
// (a different draft type), the value is re-read from the new key.
const same = v => v;
function read(key, initial, revive) {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? initial : revive(JSON.parse(raw));
  } catch { return initial; }
}

export function usePersistent(key, initial, { revive = same, serialize = same } = {}) {
  const [state, setState] = useState(() => ({ key, value: read(key, initial, revive) }));
  let current = state;
  if (state.key !== key) {
    current = { key, value: read(key, initial, revive) };
    setState(current); // adjusting state to a changed key, during render
  }
  useEffect(() => {
    try { localStorage.setItem(current.key, JSON.stringify(serialize(current.value))); } catch { /* storage unavailable */ }
  }, [current.key, current.value, serialize]);
  const set = useCallback(update => setState(s => ({ key: s.key, value: typeof update === 'function' ? update(s.value) : update })), []);
  return [current.value, set];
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
