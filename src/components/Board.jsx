import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react';
import { usePersistent } from '../lib/usePersistent.js';
import { CAT_META, ASC_FIRST, activeCats, fmt, hasPos } from '../lib/scoring.js';
import { draftPosition, myNextPick, tierBreaks, topTierSize } from '../lib/draft.js';
import DraftPanel from './DraftPanel.jsx';
import { ExternalIcon, SearchIcon, StarIcon } from './Icons.jsx';

const TABS = ['Overall', 'C', '1B', '2B', '3B', 'SS', 'OF', 'UTIL', 'SP', 'RP', 'Hitters', 'Pitchers', 'Prospects'];
const TEAMS = ['ARI', 'ATH', 'ATL', 'BAL', 'BOS', 'CHC', 'CHW', 'CIN', 'CLE', 'COL', 'DET', 'HOU', 'KCR', 'LAA', 'LAD',
  'MIA', 'MIL', 'MIN', 'NYM', 'NYY', 'PHI', 'PIT', 'SDP', 'SEA', 'SFG', 'STL', 'TBR', 'TEX', 'TOR', 'WSN', 'FA'];
const PAGE = 100;

const TITLES = {
  board: 'Draft board',
  dynasty: 'Dynasty board',
  team: 'My team',
  sleepers: 'Sleepers',
};

const savant = p => `https://baseballsavant.mlb.com/savant-player/${p.Name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-')}-${p.MLBAMID}`;
const roleOf = p => (p._type === 'pitcher' ? p._role : p.Pos || '—');

export default function Board({ view, players, league, draft, points, source }) {
  const { drafted, sleepers, unmark, toggleSleeper, announce } = draft;
  const [tab, setTab] = useState('Overall');
  const [search, setSearch] = useState('');
  const [team, setTeam] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(view === 'board');
  const [sort, setSort] = useState({ col: null, dir: 'desc' });
  // Paging restarts whenever the filters or sort change.
  const filterKey = JSON.stringify([tab, search, team, onlyAvailable, sort]);
  const [page, setPage] = useState({ key: filterKey, limit: PAGE });
  const limit = page.key === filterKey ? page.limit : PAGE;
  const showMore = () => setPage({ key: filterKey, limit: limit + PAGE });
  const [status, setStatus] = useState('');
  const searchRef = useRef(null);
  const captionId = useId();
  const hintId = useId();
  const mark = (key, owner) => {
    draft.mark(key, owner);
    if (search) { setSearch(''); searchRef.current?.focus(); }
  };

  // "/" jumps to search, unless you're already typing somewhere.
  useEffect(() => {
    const on = e => {
      if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) {
        e.preventDefault(); searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  const pitchView = tab === 'SP' || tab === 'RP' || tab === 'Pitchers';
  // Prospects tab: grade, ETA and level instead of 2027 stat columns (a prospect's
  // 2027 line is mostly playing time he won't get).
  const prospectView = view === 'board' && tab === 'Prospects';
  // Overall: just rank, player, team/position, projected points and score.
  // Position, Hitters and Pitchers tabs (and My team / Sleepers) show the stat columns.
  const overallView = view === 'board' && tab === 'Overall';
  const cats = prospectView || overallView ? [] : activeCats(league, pitchView);
  const showPts = points || overallView;
  const mixed = tab === 'Overall' || view !== 'board';
  const showPosRank = view === 'board' && tab !== 'Overall';

  const available = useMemo(() => players.filter(p => !drafted[p._key]), [players, drafted]);

  const rows = useMemo(() => {
    let pool;
    if (view === 'team') pool = players.filter(p => drafted[p._key] === 'mine');
    else if (view === 'sleepers') pool = players.filter(p => sleepers.has(p._key));
    else if (tab === 'Overall') pool = players;
    else if (tab === 'SP' || tab === 'RP') pool = players.filter(p => p._role === tab);
    else if (tab === 'Hitters') pool = players.filter(p => p._type === 'hitter');
    else if (tab === 'Pitchers') pool = players.filter(p => p._type === 'pitcher');
    else if (tab === 'Prospects') pool = players.filter(p => p._isProspect);
    else pool = players.filter(p => p._type === 'hitter' && hasPos(p, tab));
    // Position rank within the tab, before filters.
    pool = pool.map((p, i) => ({ ...p, _posRank: i + 1 }));
    const q = search.trim().toLowerCase();
    if (q) pool = pool.filter(p => p.Name.toLowerCase().includes(q) || (p.Team || '').toLowerCase().includes(q));
    if (team) pool = pool.filter(p => p.Team === team);
    if (onlyAvailable && view === 'board') pool = pool.filter(p => !drafted[p._key]);
    if (sort.col) {
      const val = p => {
        if (sort.col === '_pts') return p._pts ?? 0;
        if (sort.col === '_svH') return p._svH ?? 0;
        if (sort.col === '_fv') return p._prospect?.fv ?? null;
        if (sort.col === '_eta') return p._prospect?.eta ?? null;
        const v = parseFloat(p[sort.col]);
        return isNaN(v) ? null : v;
      };
      const f = sort.dir === 'asc' ? 1 : -1;
      // Missing values (a pitcher in a hitting column) always sink to the bottom.
      pool = [...pool].sort((a, b) => {
        const av = val(a), bv = val(b);
        if (av == null || bv == null) return (av == null) - (bv == null);
        return f * (av - bv);
      });
    }
    return pool;
  }, [view, players, tab, search, team, onlyAvailable, drafted, sleepers, sort]);

  // Tier rows are opt-in (off by default), remembered in this browser.
  const [showTiers, setShowTiers] = usePersistent('diamondRanks_tiers', false);
  const tiers = useMemo(
    () => (showTiers && !sort.col && !search && !team && view === 'board' ? tierBreaks(rows) : new Map()),
    [rows, sort.col, search, team, view, showTiers]);

  const sortBy = (col, label) => {
    const dir = sort.col === col ? (sort.dir === 'desc' ? 'asc' : 'desc') : (ASC_FIRST.includes(label) ? 'asc' : 'desc');
    setSort({ col, dir });
    setStatus(`Sorted by ${label}, ${dir === 'asc' ? 'lowest' : 'highest'} first.`);
  };
  const resetSort = () => { setSort({ col: null, dir: 'desc' }); setStatus('Sorted by score, highest first.'); };

  // The finding: the best player still on the board, and how deep his tier runs.
  const best = available[0];
  const tierLeft = topTierSize(available);

  const shown = rows.slice(0, limit);
  const oneMatch = !!search && rows.length === 1 && !drafted[rows[0]._key];
  const ariaSort = col => (sort.col === col ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined);
  const scoreSort = !sort.col ? 'descending' : undefined;

  // Yahoo's rankings import takes one name per line, best first.
  const exportNames = () => players.map(p => p.Name).join('\n');
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(exportNames());
      setCopied(true); setTimeout(() => setCopied(false), 2000);
    } catch { announce('Copy failed: the browser blocked the clipboard. Use Download CSV instead.'); }
  };
  const downloadCsv = () => {
    const lines = [['Rank', 'Name', 'Team', 'Position', 'Role'],
      ...players.map(p => [p._ovr, p.Name, p.Team || '', p.Pos || '', p._role || 'H'])];
    const csv = lines.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'diamond-ranks-yahoo.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  // act, star, rank, name, team, pos, score (+ position rank, categories, points)
  const dynasty = draft.dynasty;
  const kept = draft.kept;
  // Age shows on every tab, redraft and dynasty alike.
  const showAge = true;
  const colCount = (overallView ? 6 : 7) + (showAge ? 1 : 0) + (prospectView ? 3 : 0) + (showPosRank ? 1 : 0) + cats.length + (showPts ? 1 : 0);
  const prospectLine = p => [`FV ${p._prospect.fvText}`, p._prospect.eta ? `ETA ${p._prospect.eta}` : null, p._prospect.level || null].filter(Boolean).join(' · ');
  // Dynasty: the score splits into this season's value and the age adjustment.
  const pts = (z, perZ) => { const v = Math.round(z * perZ); return (v >= 0 ? '+' : '\u2212') + Math.abs(v); };
  const repl = p => (p._repl == null ? '' : `, measured against the ${p._replRank}th-best ${p._type === 'pitcher' ? (p._role === 'SP' ? 'starter' : 'reliever') : 'hitter'} (replacement level) ${pts(p._repl, p._perZ)}`);
  const scoreTitle = p => {
    const k = p._perZ;
    if (p._twoWay) {
      return `One player: ${p._points} on the 0–1,000 scale. Pitching as ${p._twoWay.role === "SP" ? "a starter" : "a reliever"} adds ${pts(p._twoWay.counted, k)}`
        + (p._twoWay.counted === 0 ? ' (his pitching line would hurt, so it counts as zero)' : '');
    }
    const t = p._track;
    const unit = p._type === 'pitcher' ? 'batters faced' : 'PA';
    const record = !t?._seasons ? 'no MLB seasons in the window'
      : `${t._seasons} ${t._seasons === 1 ? 'season' : 'seasons'}, ${Math.round(t._pt).toLocaleString()} ${unit}`;
    const minors = t?._minorsPt ? `, ${Math.round(t._minorsPt).toLocaleString()} ${unit} in the minors` : '';
    if (dynasty && p._isProspect) {
      return `${p._points}: average player ${p._base}${repl(p)}, prospect scored as a full-timer: ${p._noProjection ? "no 2027 projection" : `projection ${pts(p._proj, k)}`}, track record ${pts(p._hist, k)} (${record}${minors}), `
        + `FV ${p._prospect.fvText} ${pts(p._fvPart, k)}, ETA ${p._prospect.eta || '?'} ${pts(p._etaPart, k)}, age ${p.Age || '?'} ${pts(p._ageAdj, k)}`;
    }
    return `${p._points}: average player ${p._base}${repl(p)}, projection ${pts(p._proj, k)}, track record ${pts(p._hist, k)} (${record}${minors})`
      + (p._isProspect ? ', 2027 playing time only; switch to Dynasty to value his future' : '')
      + (dynasty ? `, age ${p.Age || '?'} adjustment ${pts(p._ageAdj, k)}` : '');
  };
  const ROLE_STATS = { SP: ['K', 'ERA', 'WHIP', 'QS'], RP: ['K', 'ERA', 'WHIP', 'SV+H'] };
  const statPairs = p => {
    const c = p._type === 'pitcher' ? ROLE_STATS[p._role] : activeCats(league, false).slice(0, 4);
    return c.map(cat => {
      const m = CAT_META[cat];
      return `${fmt(m.col === '_svH' ? p._svH : p[m.col], m.dec)} ${cat}`;
    });
  };
  const keyStats = p => statPairs(p).join(' · ');

  return (
    <div className={view === 'board' ? 'board' : 'board board-single'}>
      <div className="board-main">
        <header className="title-row">
          <div>
            <h1 tabIndex={-1}>{TITLES[view === 'board' && draft.dynasty ? 'dynasty' : view]}</h1>
            <p className="subline">
              {view === 'board' && best ? (
                <>Best available: <strong>{best.Name}</strong> ({roleOf(best)}, {best.Team}{dynasty && best.Age ? `, age ${best.Age}` : ''}) <span className="num">{best._points}</span>
                  {showTiers && <>{' '}· {tierLeft === 1 ? 'the last player in his tier' : `${tierLeft} players left in this tier`}</>}</>
              ) : view === 'team' ? (
                rows.length ? `${rows.length} ${rows.length === 1 ? 'player' : 'players'} drafted. Open spots and who's best for them are on the Board, under Your diamond.` : 'Players you mark as Mine show up here.'
              ) : view === 'sleepers' ? (
                rows.length ? `${rows.length} ${rows.length === 1 ? 'target' : 'targets'}. Drafted sleepers stay here, marked Mine or Taken.` : 'Star a player on the board to keep him here.'
              ) : 'Every player has been marked drafted.'}
            </p>
          </div>
          <div className="title-actions">
            <a className="scope" href="#/settings">{draft.dynasty ? 'Dynasty startup · ' : ''}{league.teams}-team {league.format}</a>
            <button type="button" className="btn" onClick={copy} aria-live="polite">{copied ? 'Copied' : 'Copy for Yahoo'}</button>
            <button type="button" className="btn" onClick={downloadCsv}>Download CSV</button>
          </div>
        </header>

        {view === 'board' && (() => {
          const at = draftPosition(draft.pickOrder.length, league.teams);
          const me = myNextPick(draft.pickOrder.length, league.teams, league.draftSlot, league.snake);
          return (
            <button type="button" className={`draft-jump${me?.onClock ? ' on-clock' : ''}`}
              onClick={() => document.getElementById('draft-panel')?.scrollIntoView({ block: 'start' })}>
              <span className="num">Pick {at.next}</span>
              <span>{me ? (me.onClock ? "· You're on the clock" : `· you pick at ${me.overall}, ${me.away} away`) : `· round ${at.round}`}</span>
              <span className="draft-jump-go">Your diamond</span>
            </button>
          );
        })()}

        <div className="filters">
          {view === 'board' && (
            <div className="tabs" role="group" aria-label="Position">
              {(league.splitOF ? TABS.flatMap(t => (t === 'OF' ? ['LF', 'CF', 'RF'] : [t])) : TABS).map(t => (
                <button key={t} type="button" aria-pressed={tab === t} className="tab"
                  onClick={() => {
                    setTab(t);
                    // Redraft scores prospects on 2027 playing time, so their tab opens by FV instead.
                    setSort(t === 'Prospects' && !draft.dynasty ? { col: '_fv', dir: 'desc' } : { col: null, dir: 'desc' });
                  }}>
                  {t}
                </button>
              ))}
            </div>
          )}
          <div className="filter-row">
            <label className="search">
              <span className="sr-only">Search players or teams</span>
              <SearchIcon />
              <input ref={searchRef} type="search" placeholder="Search players or teams" value={search}
                aria-describedby={hintId}
                onChange={e => setSearch(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Escape' && search) { e.preventDefault(); setSearch(''); }
                  if (e.key === 'Enter' && rows.length === 1 && !drafted[rows[0]._key]) {
                    e.preventDefault(); mark(rows[0]._key, e.shiftKey ? 'mine' : 'other');
                  }
                }} />
              <kbd aria-hidden="true">/</kbd>
            </label>
            <label className="select">
              <span className="sr-only">Team</span>
              <select value={team} onChange={e => setTeam(e.target.value)}>
                <option value="">All teams</option>
                {TEAMS.map(t => <option key={t} value={t}>{t === 'FA' ? 'Free agents' : t}</option>)}
              </select>
            </label>
            {view === 'board' && (
              <div className="toggle" role="group" aria-label="Show">
                <button type="button" aria-pressed={onlyAvailable} onClick={() => setOnlyAvailable(true)}>Available</button>
                <button type="button" aria-pressed={!onlyAvailable} onClick={() => setOnlyAvailable(false)}>All players</button>
              </div>
            )}
            {view === 'board' && (
              <div className="toggle">
                <button type="button" aria-pressed={showTiers} onClick={() => setShowTiers(v => !v)}
                  title="Mark where scores drop off sharply">Tiers</button>
              </div>
            )}
            <label className="select mobile-sort">
              <span className="sr-only">Sort by</span>
              <select value={sort.col || ''} onChange={e => {
                const col = e.target.value;
                if (!col) return resetSort();
                const cat = { _fv: 'FV', _eta: 'ETA', Age: 'age' }[col] || Object.keys(CAT_META).find(c => CAT_META[c].col === col) || 'Projected points';
                setSort({ col, dir: ASC_FIRST.includes(cat) ? 'asc' : 'desc' });
              }}>
                <option value="">Sort: score</option>
                {cats.map(c => <option key={c} value={CAT_META[c].col}>Sort: {c}</option>)}
                {showPts && <option value="_pts">Sort: projected points</option>}
                {prospectView && <option value="_fv">Sort: FV</option>}
                {prospectView && <option value="_eta">Sort: ETA</option>}
                <option value="Age">Sort: age</option>
              </select>
            </label>
            <p id={hintId} className={`search-hint${oneMatch ? ' ready' : ''}`}>
              {oneMatch
                ? <>Enter marks {rows[0].Name} Taken · Shift+Enter marks Mine</>
                : 'Search a pick, then press Enter to mark it Taken'}
            </p>
            <p className="count num">{rows.length.toLocaleString()} {rows.length === 1 ? 'player' : 'players'}</p>
          </div>
        </div>

        <p className="sr-only" role="status">{status}</p>

        <div className="table-wrap" role="region" aria-labelledby={captionId} tabIndex={0}>
          <table className="players">
            <caption id={captionId} className="sr-only">
              {TITLES[view === 'board' && draft.dynasty ? 'dynasty' : view]}{view === 'board' ? `, ${tab}` : ''}, ranked by {draft.dynasty ? 'dynasty score' : 'score'}
            </caption>
            <thead>
              <tr>
                <th scope="col" className="c-act"><span className="sr-only">Draft</span></th>
                <th scope="col" className="c-star"><span className="sr-only">Sleeper</span></th>
                <th scope="col" className="num c-rank">
                  <button type="button" onClick={resetSort} title="Overall rank">Rk</button>
                </th>
                {showPosRank && <th scope="col" className="num c-rank" title={`Rank among ${tab}`}>{tab}</th>}
                <th scope="col" className="c-name">Player</th>
                {overallView ? (
                  <th scope="col" className="c-teampos">Team / Pos</th>
                ) : (
                  <>
                    <th scope="col" className="c-team">Team</th>
                    <th scope="col" className="c-pos"><span className="pos-team">Team · </span>Pos</th>
                  </>
                )}
                {showAge && (
                  <th scope="col" className="num c-age" aria-sort={ariaSort('Age')}>
                    <button type="button" onClick={() => sortBy('Age', 'age')}>Age</button>
                  </th>
                )}
                {prospectView && (
                  <>
                    <th scope="col" className="num" aria-sort={ariaSort('_fv')}>
                      <button type="button" onClick={() => sortBy('_fv', 'FV')} title="FanGraphs Future Value grade">FV</button>
                    </th>
                    <th scope="col" className="num" aria-sort={ariaSort('_eta')}>
                      <button type="button" onClick={() => sortBy('_eta', 'ETA')} title="Expected MLB arrival">ETA</button>
                    </th>
                    <th scope="col">Level</th>
                  </>
                )}
                {cats.map(c => (
                  <th key={c} scope="col" className="num" aria-sort={ariaSort(CAT_META[c].col)}>
                    <button type="button" onClick={() => sortBy(CAT_META[c].col, c)}>{c}</button>
                  </th>
                ))}
                {showPts && (
                  <th scope="col" className="num" aria-sort={ariaSort('_pts')}>
                    <button type="button" onClick={() => sortBy('_pts', 'projected points')} title={points ? 'Projected fantasy points with your league scoring' : 'Projected fantasy points using the point values in Settings'}>Proj pts</button>
                  </th>
                )}
                <th scope="col" className="num c-score" aria-sort={scoreSort}>
                  <button type="button" onClick={resetSort} title="0 to 1,000: 1,000 is the best player on the board. Hover a score for what it's made of.">{dynasty ? 'Dynasty' : 'Score'}</button>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((p, i) => {
                const status = drafted[p._key];
                const tier = tiers.get(i);
                const isPitcher = p._type === 'pitcher';
                return (
                  <Fragment key={p._key}>
                    {tier && (
                      <tr className="tier-row">
                        <th scope="rowgroup" colSpan={colCount}>
                          Tier {tier.tier} <span className="num" title="How far the score falls from the player above">· drops {Math.round(tier.drop * (shown[i]?._perZ || 0))} points</span>
                        </th>
                      </tr>
                    )}
                    <tr className={status ? `is-${status}` : undefined}>
                      <td className="c-act">
                        {kept[p._key] && !draft.picked[p._key] ? (
                          <a className="row-btn row-link" href="#/settings" aria-label={`${p.Name} is a keeper; edit keepers in Settings`}>Keeper</a>
                        ) : status ? (
                          <button type="button" className="row-btn" onClick={() => unmark(p._key)}
                            aria-label={`Undo: put ${p.Name} back on the board`}>
                            Undo
                          </button>
                        ) : (
                          <span className="row-actions">
                            <button type="button" className="row-btn taken" onClick={() => mark(p._key, 'other')}
                              aria-label={`Taken: ${p.Name} went to another team`}>Taken</button>
                            <button type="button" className="row-btn mine" onClick={() => mark(p._key, 'mine')}
                              aria-label={`Mine: draft ${p.Name} to my team`}>Mine</button>
                          </span>
                        )}
                      </td>
                      <td className="c-star">
                        <button type="button" className={`star${sleepers.has(p._key) ? ' on' : ''}`}
                          aria-pressed={sleepers.has(p._key)} aria-label={`Sleeper: ${p.Name}`} title="Sleeper"
                          onClick={() => toggleSleeper(p._key)} disabled={!!status && !sleepers.has(p._key)}>
                          <StarIcon size={16} filled={sleepers.has(p._key)} />
                        </button>
                      </td>
                      <td className="num c-rank muted">{p._ovr}</td>
                      {showPosRank && <td className="num c-rank">{p._posRank}</td>}
                      <td className="c-name">
                        <span className="num rank-inline" aria-hidden="true">{p._ovr}</span>
                        {p.MLBAMID ? (
                          <a href={savant(p)} target="_blank" rel="noopener noreferrer" className="player">
                            {p.Name}<span className="sr-only"> on Baseball Savant (opens in a new tab)</span>
                          </a>
                        ) : <span className="player">{p.Name}</span>}
                        {status === 'mine' && <span className="pill pill-mine">{kept[p._key] && !draft.picked[p._key] ? 'Kept' : 'Mine'}</span>}
                        {status === 'other' && <span className="pill">{kept[p._key] && !draft.picked[p._key] ? 'Rostered' : 'Taken'}</span>}
                        {p._isProspect && !status && !prospectView && <span className="pill pill-prospect" title={`Prospect: ${prospectLine(p)}`}>FV {p._prospect.fvText}</span>}
                        <span className="sub">
                          <span>{p.Team} · {roleOf(p)}{p.Age ? ` · age ${p.Age}` : ''}</span>
                          {p._isProspect
                            ? <>{" "}<span>· {prospectLine(p)}</span></>
                            : statPairs(p).map(x => <Fragment key={x}>{" "}<span>· {x}</span></Fragment>)}
                        </span>
                      </td>
                      {overallView ? (
                        <td className="c-teampos muted">{p.Team} · {roleOf(p)}</td>
                      ) : (
                        <>
                          <td className="c-team muted">{p.Team}</td>
                          <td className="c-pos muted"><span className="pos-team">{p.Team} · </span>{roleOf(p)}</td>
                        </>
                      )}
                      {showAge && <td className="num c-age">{p.Age || '—'}</td>}
                      {prospectView && (
                        <>
                          <td className="num">{p._prospect?.fvText ?? '—'}</td>
                          <td className="num">{p._prospect?.eta ?? '—'}</td>
                          <td className="muted">{p._prospect?.level || '—'}</td>
                        </>
                      )}
                      {cats.length > 0 && mixed && isPitcher !== pitchView ? (
                        <td colSpan={cats.length} className="num other-line" title={keyStats(p)}>{keyStats(p)}</td>
                      ) : cats.map(c => {
                        const m = CAT_META[c];
                        const v = m.col === '_svH' ? p._svH : p[m.col];
                        return <td key={c} className={`num${v == null || v === '' ? ' muted' : ''}`}>{fmt(v, m.dec)}</td>;
                      })}
                      {showPts && <td className="num">{p._noProjection || p._pts == null ? '—' : Math.round(p._pts).toLocaleString()}</td>}
                      <td className="num c-score">
                        <span className="score-bar" aria-hidden="true">
                          <span style={{ inlineSize: `${p._points / 10}%` }} />
                        </span>
                        <span className="score" title={scoreTitle(p)}>{p._points}</span>
                        <span className="sr-only">, {scoreTitle(p)}</span>
                      </td>
                    </tr>
                  </Fragment>
                );
              })}
            </tbody>
          </table>
          {rows.length === 0 && (
            <p className="empty">
              {view === 'team' ? 'No one drafted yet. Press Mine on the Board when you make a pick.'
                : view === 'sleepers' ? 'No sleepers yet. Press the star beside a player to add him.'
                  : 'No players match. Clear the search or pick another team.'}
            </p>
          )}
        </div>

        {rows.length > shown.length && (
          <div className="more">
            <span className="num muted">1–{shown.length} of {rows.length.toLocaleString()}</span>
            <button type="button" className="btn" onClick={showMore}>Show {Math.min(PAGE, rows.length - shown.length)} more</button>
          </div>
        )}

        <footer className="credit">
          Projections: {source}. Names link to Baseball Savant.
          {' '}Built by <a href="https://ahlfeldsolutions.com" target="_blank" rel="noopener noreferrer">Ahlfeld Solutions<ExternalIcon /></a>
        </footer>
      </div>

      {view === 'board' && <DraftPanel players={players} available={available} league={league} draft={draft} />}
    </div>
  );
}
