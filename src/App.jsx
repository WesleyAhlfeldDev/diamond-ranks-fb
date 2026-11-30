import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_LEAGUE, isPointsFormat, projPoints } from './lib/scoring.js';
import { DEFAULT_VALUE, OLD_DEFAULTS, PROSPECT_DEFAULTS, scoreBoard } from './lib/value.js';
import { usePersistent, useHashRoute } from './lib/usePersistent.js';
import Rail from './components/Rail.jsx';
import Board from './components/Board.jsx';
import Settings from './components/Settings.jsx';
import Toast from './components/Toast.jsx';
import Loading from './components/Loading.jsx';

// Saved league settings may predate newer categories or the roster: merge.
const reviveLeague = saved => ({
  ...DEFAULT_LEAGUE, ...saved,
  hitCats: { ...DEFAULT_LEAGUE.hitCats, ...(saved.hitCats || {}) },
  pitchCats: { ...DEFAULT_LEAGUE.pitchCats, ...(saved.pitchCats || {}) },
  hitPts: { ...DEFAULT_LEAGUE.hitPts, ...(saved.hitPts || {}) },
  pitchPts: { ...DEFAULT_LEAGUE.pitchPts, ...(saved.pitchPts || {}) },
  roster: { ...DEFAULT_LEAGUE.roster, ...(saved.roster || {}) },
});
const same = (a, b) => !!a && Object.keys(b).every(k => a[k] === b[k]);
// The value model: chosen stats with weights per pool, seasons back, SP/RP scale.
// A saved pool replaces the default whole (removing a stat must stick).
const reviveValue = saved => ({
  ...DEFAULT_VALUE, ...saved,
  seasons: Math.max(0, Math.min(5, saved.seasons ?? DEFAULT_VALUE.seasons)),
  hit: saved.hit || DEFAULT_VALUE.hit,
  sp: saved.sp || DEFAULT_VALUE.sp,
  rp: saved.rp || DEFAULT_VALUE.rp,
  // Still on the old defaults (never moved the sliders): take the recalibrated ones.
  scale: same(saved.scale, OLD_DEFAULTS.scale) ? DEFAULT_VALUE.scale : { ...DEFAULT_VALUE.scale, ...(saved.scale || {}) },
  prospects: same(saved.prospects, OLD_DEFAULTS.prospects) ? PROSPECT_DEFAULTS : { ...PROSPECT_DEFAULTS, ...(saved.prospects || {}) },
});
const toSet = a => new Set(a);
const fromSet = s => [...s];

// The season's projections live in public/players-<SEASON>.json (scripts/build-data.mjs)
// and past seasons in public/history-<SEASON>.json (scripts/build-history.mjs). Both
// are preloaded from index.html. Without history the board still works, on
// projections only, and Settings says so.
export const SEASON = 2027;
const DATA_URL = `/players-${SEASON}.json`;
const HISTORY_URL = `/history-${SEASON}.json`;
const getJson = url => fetch(url).then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); });

function useSeasonData() {
  const [state, setState] = useState({ data: null, history: null, historyError: null, error: null, attempt: 0 });
  useEffect(() => {
    let live = true;
    Promise.all([getJson(DATA_URL), getJson(HISTORY_URL).catch(e => ({ __error: e }))])
      .then(([data, history]) => {
        if (!live) return;
        const failed = history && history.__error;
        setState(s => ({ ...s, data, history: failed ? null : history, historyError: failed ? history.__error : null, error: null }));
      })
      .catch(error => { if (live) setState(s => ({ ...s, error })); });
    return () => { live = false; };
  }, [state.attempt]);
  const retry = () => setState(s => ({ ...s, error: null, attempt: s.attempt + 1 }));
  return { ...state, retry };
}

export default function App() {
  const route = useHashRoute();
  const view = ['team', 'sleepers', 'settings'].includes(route) ? route : 'board';

  const [league, setLeague] = usePersistent('diamondRanks_league', DEFAULT_LEAGUE, { revive: reviveLeague });
  const [value, setValue] = usePersistent('diamondRanks_value_v2', DEFAULT_VALUE, { revive: reviveValue });
  // Draft state is per season and per draft type, so a dynasty startup never
  // mixes with a redraft. drafted: key → 'mine' | 'other' (picks made here);
  // picks: keys in the order marked; rostered: keepers already on a team
  // before the draft (key → 'mine' | 'other'), entered in Settings.
  const dynasty = league.draftType === 'dynasty';
  const suffix = `_${SEASON}${dynasty ? '_dynasty' : ''}`;
  const [drafted, setDrafted] = usePersistent(`diamondRanks_drafted${suffix}`, {});
  const [picks, setPicks] = usePersistent(`diamondRanks_picks${suffix}`, []);
  const [rostered, setRostered] = usePersistent(`diamondRanks_rostered${suffix}`, {});
  const [sleepers, setSleepers] = usePersistent(`diamondRanks_sleepers${suffix}`, new Set(), { revive: toSet, serialize: fromSet });
  const [toast, setToast] = useState(null);

  // Keep the pick order in step with the drafted map (older saves have no order).
  const pickOrder = useMemo(() => {
    const inOrder = picks.filter(k => drafted[k]);
    const missing = Object.keys(drafted).filter(k => !inOrder.includes(k));
    return [...missing, ...inOrder];
  }, [picks, drafted]);

  const season = useSeasonData();
  const horizon = league.horizon ?? 0.5;
  const scored = useMemo(
    () => (season.data ? scoreBoard(season.data, season.history, value, dynasty ? { horizon } : null, league.twoWay, { teams: league.teams, roster: league.roster }) : []),
    [value, season.data, season.history, dynasty, horizon, league.twoWay, league.teams, league.roster]);
  const points = isPointsFormat(league.format);
  const players = useMemo(
    () => scored.map(p => {
      // Points: the league's own scoring in a points league; otherwise every stat
      // with a point value (shown on the Overall tab). A combined two-way player
      // earns both lines.
      const pts = q => projPoints(q, league, !points);
      // A split outfield lists each outfielder at the spots he plays (OFPos).
      const Pos = league.splitOF && p.OFPos ? p.Pos.replace(/(^|\/)OF(?=$|\/)/, `$1${p.OFPos}`) : p.Pos;
      return { ...p, Pos, _pts: pts(p) + (p._twoWay ? pts(p._twoWay.pitcher) : 0) };
    }),
    [scored, points, league]);
  const byKey = useMemo(() => new Map(players.map(p => [p._key, p])), [players]);

  const announce = useCallback((message, undo) => setToast({ id: Date.now(), message, undo }), []);
  const closeToast = useCallback(() => setToast(null), []);

  const unmark = useCallback(key => {
    setDrafted(prev => { const next = { ...prev }; delete next[key]; return next; });
    setPicks(prev => prev.filter(k => k !== key));
  }, [setDrafted, setPicks]);

  // Sleepers stay starred when drafted (the Sleepers view marks them Mine or
  // Taken), so every undo path puts things back exactly as they were.
  const mark = useCallback((key, owner) => {
    setDrafted(prev => ({ ...prev, [key]: owner }));
    setPicks(prev => [...prev.filter(k => k !== key), key]);
    const name = byKey.get(key)?.Name || 'Player';
    announce(`${name} ${owner === 'mine' ? 'added to your team' : 'marked taken'}.`, () => unmark(key));
  }, [byKey, setDrafted, setPicks, announce, unmark]);

  const undoLast = useCallback(() => {
    const key = pickOrder[pickOrder.length - 1];
    if (!key) return;
    unmark(key);
    announce(`Undid ${byKey.get(key)?.Name || 'the last pick'}.`);
  }, [pickOrder, unmark, announce, byKey]);

  const toggleSleeper = useCallback(key => {
    setSleepers(prev => { const next = new Set(prev); next.has(key) ? next.delete(key) : next.add(key); return next; });
  }, [setSleepers]);

  // Everyone off the board: keepers first, then picks made here.
  const status = useMemo(() => ({ ...rostered, ...drafted }), [rostered, drafted]);
  const draft = { drafted: status, picked: drafted, kept: rostered, pickOrder, sleepers, mark, unmark, undoLast, toggleSleeper, announce, dynasty };

  // Move focus to the new view's heading on route change (not on first load).
  const mainRef = useRef(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    mainRef.current?.querySelector('h1')?.focus();
  }, [view]);

  // People, not rows: a two-way player (Ohtani) counts once.
  const myCount = new Set(Object.keys(status).filter(k => status[k] === 'mine').map(k => k.split('|')[0])).size;

  return (
    <div className="shell">
      {/* Not href="#main": the hash is the router. */}
      <button type="button" className="skip" onClick={() => mainRef.current?.querySelector('h1')?.focus()}>
        Skip to content
      </button>
      <Rail view={view} myCount={myCount} sleeperCount={sleepers.size} />
      <main id="main" ref={mainRef} className="main">
        {view === 'settings' ? (
          <Settings league={league} setLeague={setLeague} value={value} setValue={setValue} historyInfo={season.history ? { seasons: season.history.seasons, pulled: season.history.pulled } : null} historyError={season.historyError}
            players={players} rostered={rostered} setRostered={setRostered}
            draftCount={pickOrder.length} sleeperCount={sleepers.size}
            clearDraft={() => { setDrafted({}); setPicks([]); }}
            clearSleepers={() => setSleepers(new Set())} />
        ) : season.data ? (
          <Board key={view} view={view} players={players} league={league} draft={draft} points={points}
            source={season.data.source} />
        ) : (
          <Loading error={season.error} retry={season.retry} />
        )}
      </main>
      <Toast toast={toast} onClose={closeToast} />
    </div>
  );
}
