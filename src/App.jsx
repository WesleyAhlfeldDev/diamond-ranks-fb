import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_LEAGUE, DEFAULT_WEIGHTS, scoreAll, isPointsFormat, projPoints } from './lib/scoring.js';
import { usePersistent, useHashRoute } from './lib/usePersistent.js';
import Rail from './components/Rail.jsx';
import Board from './components/Board.jsx';
import Settings from './components/Settings.jsx';
import Toast from './components/Toast.jsx';

// Saved league settings may predate newer categories or the roster: merge.
const reviveLeague = saved => ({
  ...DEFAULT_LEAGUE, ...saved,
  hitCats: { ...DEFAULT_LEAGUE.hitCats, ...(saved.hitCats || {}) },
  pitchCats: { ...DEFAULT_LEAGUE.pitchCats, ...(saved.pitchCats || {}) },
  hitPts: { ...DEFAULT_LEAGUE.hitPts, ...(saved.hitPts || {}) },
  pitchPts: { ...DEFAULT_LEAGUE.pitchPts, ...(saved.pitchPts || {}) },
  roster: { ...DEFAULT_LEAGUE.roster, ...(saved.roster || {}) },
});
const reviveWeights = saved => ({
  hit: { ...DEFAULT_WEIGHTS.hit, ...(saved.hit || {}) },
  sp: { ...DEFAULT_WEIGHTS.sp, ...(saved.sp || {}) },
  rp: { ...DEFAULT_WEIGHTS.rp, ...(saved.rp || {}) },
  scale: { ...DEFAULT_WEIGHTS.scale, ...(saved.scale || {}) },
});
const toSet = a => new Set(a);
const fromSet = s => [...s];

export default function App() {
  const route = useHashRoute();
  const view = ['team', 'sleepers', 'settings'].includes(route) ? route : 'board';

  const [league, setLeague] = usePersistent('diamondRanks_league', DEFAULT_LEAGUE, { revive: reviveLeague });
  const [weights, setWeights] = usePersistent('diamondRanks_weights', DEFAULT_WEIGHTS, { revive: reviveWeights });
  // Draft state is per season. drafted: key → 'mine' | 'other'; picks: keys in the order marked.
  const [drafted, setDrafted] = usePersistent('diamondRanks_drafted_2027', {});
  const [picks, setPicks] = usePersistent('diamondRanks_picks_2027', []);
  const [sleepers, setSleepers] = usePersistent('diamondRanks_sleepers_2027', new Set(), { revive: toSet, serialize: fromSet });
  const [toast, setToast] = useState(null);

  // Keep the pick order in step with the drafted map (older saves have no order).
  const pickOrder = useMemo(() => {
    const inOrder = picks.filter(k => drafted[k]);
    const missing = Object.keys(drafted).filter(k => !inOrder.includes(k));
    return [...missing, ...inOrder];
  }, [picks, drafted]);

  const scored = useMemo(() => scoreAll(weights), [weights]);
  const points = isPointsFormat(league.format);
  const players = useMemo(
    () => scored.map(p => ({ ...p, _pts: points ? projPoints(p, league) : null })),
    [scored, points, league]);
  const byKey = useMemo(() => new Map(players.map(p => [p._key, p])), [players]);

  const announce = useCallback((message, undo) => setToast({ id: Date.now(), message, undo }), []);
  const closeToast = useCallback(() => setToast(null), []);

  const unmark = useCallback(key => {
    setDrafted(prev => { const next = { ...prev }; delete next[key]; return next; });
    setPicks(prev => prev.filter(k => k !== key));
  }, [setDrafted, setPicks]);

  const mark = useCallback((key, owner) => {
    const wasSleeper = sleepers.has(key);
    setDrafted(prev => ({ ...prev, [key]: owner }));
    setPicks(prev => [...prev.filter(k => k !== key), key]);
    // A drafted player is no longer a target.
    if (wasSleeper) setSleepers(prev => { const next = new Set(prev); next.delete(key); return next; });
    const name = byKey.get(key)?.Name || 'Player';
    announce(`${name} ${owner === 'mine' ? 'added to your team' : 'marked taken'}.`, () => {
      unmark(key);
      if (wasSleeper) setSleepers(prev => new Set(prev).add(key));
    });
  }, [byKey, sleepers, setDrafted, setPicks, setSleepers, announce, unmark]);

  const undoLast = useCallback(() => {
    const key = pickOrder[pickOrder.length - 1];
    if (!key) return;
    unmark(key);
    announce(`Undid ${byKey.get(key)?.Name || 'the last pick'}.`);
  }, [pickOrder, unmark, announce, byKey]);

  const toggleSleeper = useCallback(key => {
    setSleepers(prev => { const next = new Set(prev); next.has(key) ? next.delete(key) : next.add(key); return next; });
  }, [setSleepers]);

  const draft = { drafted, pickOrder, sleepers, mark, unmark, undoLast, toggleSleeper };

  // Move focus to the new view's heading on route change (not on first load).
  const mainRef = useRef(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    mainRef.current?.querySelector('h1')?.focus();
  }, [view]);

  const myCount = Object.values(drafted).filter(v => v === 'mine').length;

  return (
    <div className="shell">
      {/* Not href="#main": the hash is the router. */}
      <button type="button" className="skip" onClick={() => mainRef.current?.querySelector('h1')?.focus()}>
        Skip to content
      </button>
      <Rail view={view} myCount={myCount} sleeperCount={sleepers.size} />
      <main id="main" ref={mainRef} className="main">
        {view === 'settings' ? (
          <Settings league={league} setLeague={setLeague} weights={weights} setWeights={setWeights}
            draftCount={pickOrder.length} sleeperCount={sleepers.size}
            clearDraft={() => { setDrafted({}); setPicks([]); }}
            clearSleepers={() => setSleepers(new Set())} />
        ) : (
          <Board key={view} view={view} players={players} league={league} draft={draft} points={points} />
        )}
      </main>
      <Toast toast={toast} onClose={closeToast} />
    </div>
  );
}
