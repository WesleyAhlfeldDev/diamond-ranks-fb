// Player value: a weighted mix of 2027 projection stats and "track record"
// stats from past MLB seasons, chosen and weighted by the user.
//
// Track record, per stat, Marcel-style (Tom Tango's baseline forecaster):
//   • seasons back N (0–5): the N most recent seasons, most recent weighted most
//     (1, .8, .6, .4, .2 — the 5/4/3/2/1 pattern),
//   • each season also weighted by playing time (PA for hitters, batters faced
//     for pitchers),
//   • regressed toward league average by adding R "plate appearances" of league
//     average, where R is roughly where that stat stabilizes (Carleton's work):
//     K% steadies fast, so a little sample says a lot; xERA needs much more.
// Every chosen stat is z-scored within its pool (hitters, SP, RP), inverted where
// lower is better, and the weighted mean of those z-scores is the player's score.
// Steamer projections already use past seasons, so the default leans on them and
// uses track record for the skills the research says carry forward.

import { blendedScore, n } from './scoring.js';
import { ageAdjust } from './scoring.js';

export const SEASON_WEIGHTS = [1, 0.8, 0.6, 0.4, 0.2];

// dir: 1 = higher is better, -1 = lower is better. reg: regression sample (PA/BF).
export const STATS = {
  hit: [
    { id: 'p:wOBA', src: 'proj', col: 'wOBA', label: 'wOBA', dir: 1, note: 'Overall hitting value per PA' },
    { id: 'p:HR', src: 'proj', col: 'HR', label: 'HR', dir: 1 },
    { id: 'p:R', src: 'proj', col: 'R', label: 'R', dir: 1 },
    { id: 'p:RBI', src: 'proj', col: 'RBI', label: 'RBI', dir: 1 },
    { id: 'p:SB', src: 'proj', col: 'SB', label: 'SB', dir: 1 },
    { id: 'p:OBP', src: 'proj', col: 'OBP', label: 'OBP', dir: 1 },
    { id: 'p:AVG', src: 'proj', col: 'AVG', label: 'AVG', dir: 1 },
    { id: 'p:ISO', src: 'proj', col: 'ISO', label: 'ISO', dir: 1 },
    { id: 'p:PA', src: 'proj', col: 'PA', label: 'PA', dir: 1, note: 'Playing time' },
    { id: 'h:xwoba', src: 'hist', key: 'xwoba', label: 'xwOBA', dir: 1, reg: 250, note: 'Quality of contact plus K and BB; the best single skill measure' },
    { id: 'h:barrel', src: 'hist', key: 'barrel', label: 'Barrel %', dir: 1, reg: 120, note: 'Most reliable power signal year to year' },
    { id: 'h:hardhit', src: 'hist', key: 'hardhit', label: 'Hard-hit %', dir: 1, reg: 100 },
    { id: 'h:k', src: 'hist', key: 'k', label: 'K %', dir: -1, reg: 60, note: 'Steadies fastest of any hitting stat' },
    { id: 'h:bb', src: 'hist', key: 'bb', label: 'BB %', dir: 1, reg: 120 },
    { id: 'h:chase', src: 'hist', key: 'chase', label: 'Chase %', dir: -1, reg: 60, note: 'Swings at pitches outside the zone' },
    { id: 'h:whiff', src: 'hist', key: 'whiff', label: 'Whiff %', dir: -1, reg: 80 },
    { id: 'h:iso', src: 'hist', key: 'iso', label: 'ISO (past)', dir: 1, reg: 160 },
    { id: 'h:sb', src: 'hist', key: 'sb600', label: 'SB rate (past)', dir: 1, reg: 200, note: 'Stolen bases per 600 PA in past seasons' },
    { id: 'h:speed', src: 'hist', key: 'speed', label: 'Sprint speed', dir: 1, reg: 40, note: 'Raw speed; steals and infield hits; ages early' },
  ],
  pit: [
    { id: 'p:SO', src: 'proj', col: 'SO', label: 'K', dir: 1 },
    { id: 'p:ERA', src: 'proj', col: 'ERA', label: 'ERA', dir: -1 },
    { id: 'p:WHIP', src: 'proj', col: 'WHIP', label: 'WHIP', dir: -1 },
    { id: 'p:QS', src: 'proj', col: 'QS', label: 'QS', dir: 1 },
    { id: 'p:FIP', src: 'proj', col: 'FIP', label: 'FIP', dir: -1 },
    { id: 'p:SVH', src: 'proj', col: '_svH', label: 'SV+H', dir: 1 },
    { id: 'p:W', src: 'proj', col: 'W', label: 'W', dir: 1 },
    { id: 'p:IP', src: 'proj', col: 'IP', label: 'IP', dir: 1, note: 'Playing time' },
    { id: 'h:kbb', src: 'hist', key: 'kbb', label: 'K−BB %', dir: 1, reg: 150, note: 'The most predictive single pitching skill' },
    { id: 'h:k', src: 'hist', key: 'k', label: 'K %', dir: 1, reg: 70 },
    { id: 'h:bb', src: 'hist', key: 'bb', label: 'BB %', dir: -1, reg: 170 },
    { id: 'h:whiff', src: 'hist', key: 'whiff', label: 'Whiff %', dir: 1, reg: 100, note: 'Swing-and-miss; drives strikeouts' },
    { id: 'h:chase', src: 'hist', key: 'chase', label: 'Chase %', dir: 1, reg: 100 },
    { id: 'h:xera', src: 'hist', key: 'xera', label: 'xERA', dir: -1, reg: 400, note: 'ERA from quality of contact allowed' },
    { id: 'h:barrel', src: 'hist', key: 'barrel', label: 'Barrels avoided', dir: -1, reg: 300, note: 'Barrel % allowed: how rarely hitters square him up' },
    { id: 'h:hardhit', src: 'hist', key: 'hardhit', label: 'Hard-hit % allowed', dir: -1, reg: 250 },
    { id: 'h:gb', src: 'hist', key: 'gb', label: 'Ground-ball %', dir: 1, reg: 100 },
  ],
};
const byId = group => Object.fromEntries(STATS[group].map(s => [s.id, s]));
export const STAT_BY_ID = { hit: byId('hit'), pit: byId('pit') };

// Weights are relative (any numbers); the score uses the weighted mean.
export const PRESETS = {
  research: {
    label: 'Research-backed',
    note: 'Steamer projections plus the track-record skills that carry forward best: xwOBA and barrel rate for hitters, K−BB%, xERA and barrels avoided for pitchers. Speed (projected steals, past steal rate, sprint speed) is about a fifth of hitter value, like steals in a 5-category league.',
    hit: { 'p:wOBA': 18, 'p:HR': 10, 'p:R': 8, 'p:RBI': 8, 'p:SB': 12, 'h:xwoba': 13, 'h:barrel': 10, 'h:k': 5, 'h:bb': 3, 'h:sb': 6, 'h:speed': 4, 'h:chase': 2, 'h:hardhit': 1 },
    sp: { 'p:SO': 16, 'p:ERA': 12, 'p:WHIP': 12, 'p:QS': 12, 'h:kbb': 18, 'h:xera': 9, 'h:barrel': 9, 'h:whiff': 7, 'h:gb': 3, 'h:chase': 2 },
    rp: { 'p:SO': 15, 'p:ERA': 10, 'p:WHIP': 14, 'p:SVH': 25, 'h:kbb': 15, 'h:whiff': 9, 'h:barrel': 7, 'h:xera': 5 },
  },
  categories: {
    label: 'Projections only',
    note: 'The original Diamond Ranks weights: 2027 Steamer projections in the standard categories, no track record.',
    hit: { 'p:wOBA': 30, 'p:HR': 20, 'p:R': 15, 'p:RBI': 15, 'p:SB': 10, 'p:OBP': 10 },
    sp: { 'p:SO': 20, 'p:ERA': 20, 'p:WHIP': 20, 'p:QS': 20, 'p:FIP': 20 },
    rp: { 'p:SO': 25, 'p:ERA': 15, 'p:WHIP': 30, 'p:SVH': 30 },
  },
  track: {
    label: 'Track record only',
    note: 'Past seasons only, no projections: what each player has shown, regressed to league average.',
    hit: { 'h:xwoba': 28, 'h:barrel': 18, 'h:k': 10, 'h:bb': 8, 'h:sb': 14, 'h:speed': 8, 'h:chase': 7, 'h:hardhit': 7 },
    sp: { 'h:kbb': 33, 'h:xera': 22, 'h:barrel': 15, 'h:whiff': 15, 'h:gb': 8, 'h:chase': 7 },
    rp: { 'h:kbb': 33, 'h:whiff': 23, 'h:barrel': 16, 'h:xera': 18, 'h:chase': 10 },
  },
};

export const DEFAULT_VALUE = {
  preset: 'research',
  seasons: 3,
  hit: { ...PRESETS.research.hit },
  sp: { ...PRESETS.research.sp },
  rp: { ...PRESETS.research.rp },
  // Pitchers get hurt more and swing more year to year, and fantasy markets price
  // that in. Calibrated (Nov 2026) so the board holds about 16 SP in the redraft
  // top 50 and the first reliever around pick 30, close to draft markets.
  scale: { sp: 0.75, rp: 0.3 },
  prospects: { fvWeight: 0.4, etaDiscount: 0.15 },
};

// Which preset the current weights match, or 'custom'.
const POOL_IDS = ['hit', 'sp', 'rp'];
function samePool(a, b) {
  const ka = Object.keys(a).filter(k => a[k] > 0), kb = Object.keys(b).filter(k => b[k] > 0);
  return ka.length === kb.length && ka.every(k => a[k] === b[k]);
}
export function presetOf(value) {
  return Object.keys(PRESETS).find(p => POOL_IDS.every(id => samePool(value[id], PRESETS[p][id]))) || 'custom';
}

// Minor-league seasons count at this share of an MLB season's weight: they
// predict less, even translated (see scripts/build-history.mjs).
export const MINORS_WEIGHT = 0.5;

// Per-stat track-record estimates for one player: MLB seasons, plus translated
// minor-league seasons at half weight. Returns null for a stat when the player
// has no playing time in the window (counted as pool average).
export function trackRecord(history, group, id, seasons, stats) {
  const rows = history?.[group]?.[id];
  const minors = history?.minors?.[group]?.[id];
  const ptKey = group === 'hitters' ? 'pa' : 'bf';
  const window = (history?.seasons || []).slice(0, seasons);
  const out = { _pt: 0, _seasons: 0, _minorsPt: 0 };
  const valueOf = (r, key) => (key === 'kbb' ? (r.k != null && r.bb != null ? r.k - r.bb : null) : r[key]);
  for (const s of stats) {
    let num = 0, den = 0, lg = 0, lgw = 0;
    window.forEach((yr, i) => {
      const w = SEASON_WEIGHTS[i];
      const L = history.league[group][yr];
      const lv = s.key === 'kbb' ? (L?.k ?? 0) - (L?.bb ?? 0) : L?.[s.key];
      if (lv != null) { lg += w * lv; lgw += w; }
      const add = (r, factor) => {
        const v = valueOf(r, s.key), pt = r[ptKey] || 0;
        if (v == null || !pt) return;
        num += w * factor * pt * v; den += w * factor * pt;
      };
      if (rows?.[yr]) add(rows[yr], 1);
      for (const m of minors?.[yr] || []) add(m, MINORS_WEIGHT);
    });
    if (!den || !lgw) { out[s.key] = null; continue; }
    const league = lg / lgw;
    out[s.key] = (num + s.reg * league) / (den + s.reg);
  }
  window.forEach(yr => {
    const r = rows?.[yr];
    if (r?.[ptKey]) { out._pt += r[ptKey]; out._seasons += 1; }
    for (const m of minors?.[yr] || []) out._minorsPt += m[ptKey] || 0;
  });
  return out;
}

// z-scores against a reference set (established players), so adding hundreds of
// prospects doesn't move the yardstick for everyone else.
function zscores(values, dir, ref) {
  const valid = values.filter((v, i) => ref[i] && v != null && Number.isFinite(v));
  if (valid.length < 2) return values.map(() => 0);
  const mean = valid.reduce((a, b) => a + b, 0) / valid.length;
  const sd = Math.sqrt(valid.reduce((a, b) => a + (b - mean) ** 2, 0) / valid.length) || 1;
  return values.map(v => (v == null || !Number.isFinite(v) ? 0 : dir * (v - mean) / sd));
}

// Score one pool with the chosen stats. lines: the stat line each player is
// scored on (a prospect's full-time line in dynasty mode). ref: which players
// set the averages. Returns per-player { score, parts }.
function scorePool(pool, group, weights, seasons, history, lines = pool, ref = pool.map(() => true)) {
  const cat = STAT_BY_ID[group === 'hitters' ? 'hit' : 'pit'];
  const chosen = Object.entries(weights)
    .filter(([id, w]) => w > 0 && cat[id] && (cat[id].src === 'proj' || seasons > 0))
    .map(([id, w]) => ({ ...cat[id], w }));
  const total = chosen.reduce((a, s) => a + s.w, 0) || 1;
  const histStats = chosen.filter(s => s.src === 'hist');
  const tracks = pool.map(p => trackRecord(history, group, String(p.MLBAMID), seasons, histStats));
  const cols = chosen.map(s => zscores(lines.map((p, i) => (s.src === 'proj'
    ? (s.col === '_svH' ? p._svH : n(p, s.col, null))
    : tracks[i][s.key])), s.dir, ref));
  // The track record's share of the weights: lets a player with no projection be
  // scored on his track record alone (histPart / histShare).
  const histShare = histStats.reduce((a, s) => a + s.w, 0) / total;
  return pool.map((p, i) => {
    let score = 0, projPart = 0, histPart = 0;
    chosen.forEach((s, j) => {
      const c = cols[j][i] * s.w / total;
      score += c;
      if (s.src === 'proj') projPart += c; else histPart += c;
    });
    return { score, projPart, histPart, histShare, track: tracks[i] };
  });
}

// ── Prospects ────────────────────────────────────────────────────────────────
// A prospect is a player FanGraphs grades on The Board who is still a rookie
// (isProspect below).
// • Redraft: scored on his real 2027 projection, small playing time and all, so
//   he ranks where his 2027 contribution puts him.
// • Dynasty: scored on a full-time line (Steamer's rates over 600 PA, 170 IP as
//   a starter, 65 IP in relief), blended with his Future Value grade, minus a
//   discount for each season until his ETA. The Horizon slider scales the
//   discount, as it does the age curve.
export const PROSPECT_DEFAULTS = { fvWeight: 0.4, etaDiscount: 0.15 };
// Defaults before the Nov 2026 recalibration: a saved model still on them moves to the new ones.
export const OLD_DEFAULTS = { scale: { sp: 1.0, rp: 0.55 }, prospects: { fvWeight: 0.4, etaDiscount: 0.2 } };
const FULL_TIME = { hitter: 600, SP: 170, RP: 65 };
// Below this projected playing time a prospect's Steamer line is too thin to scale up.
const THIN_LINE = { hitter: 100, pitcher: 20 };
const HIT_COUNTING = ['G', 'PA', 'AB', 'H', '2B', '3B', 'HR', 'R', 'RBI', 'BB', 'SO', 'HBP', 'SB', 'CS', 'WAR'];
const PIT_COUNTING = ['W', 'L', 'G', 'GS', 'IP', 'H', 'ER', 'HR', 'BB', 'SO', 'HBP', 'QS', 'SV', 'HLD', 'BS', 'WAR'];
// Prospect = graded on The Board and still a rookie: under 150 career MLB plate
// appearances (about MLB's 130 at-bats) or 50 innings, from the Savant seasons
// in the history file. A projected 2027 role doesn't matter: a top prospect
// Steamer expects to play half the season is still valued as a prospect.
export function isProspect(p, history) {
  if (!p._prospect) return false;
  const rows = history?.[p._type === 'pitcher' ? 'pitchers' : 'hitters']?.[String(p.MLBAMID)];
  if (!history) return p._type === 'pitcher' ? n(p, 'IP') < 20 : n(p, 'PA') < 150; // no history file: projected time
  const career = Object.values(rows || {}).reduce((a, r) => a + ((p._type === 'pitcher' ? r.ip : r.pa) || 0), 0);
  return career < (p._type === 'pitcher' ? 50 : 150);
}
// FV 50 (an average regular) sits at the pool average; each 10 FV is about 1 SD.
export const fvZ = fv => (Number.isFinite(fv) ? (fv - 50) / 10 : 0);
function fullTimeLine(p) {
  const target = p._type === 'hitter' ? FULL_TIME.hitter : FULL_TIME[p._role];
  const base = n(p, p._type === 'hitter' ? 'PA' : 'IP');
  if (!(base > 0)) return p;
  const f = target / base;
  const line = { ...p };
  for (const c of p._type === 'hitter' ? HIT_COUNTING : PIT_COUNTING) if (p[c] !== '' && p[c] != null) line[c] = String(n(p, c) * f);
  if (p._type === 'pitcher') line._svH = p._svH * f;
  return line;
}

// The whole board. value: the Settings value model; dynasty: { horizon } or null;
// twoWay: 'separate' (a hitter row and a pitcher row) or 'combined' (one player).
// league: { teams, roster } for replacement level (see below); null skips it.
export function scoreBoard(data, history, value, dynasty = null, twoWay = 'separate', league = null) {
  const seasons = history ? value.seasons : 0;
  const pros = { ...PROSPECT_DEFAULTS, ...(value.prospects || {}) };
  const year = data.season || 2027;
  // Prospects without a Steamer line have nothing to say about 2027: dynasty only.
  const inPlay = p => dynasty || !p._noProjection;
  const hitters = data.hitters.filter(p => (n(p, 'PA') >= 150 || p._prospect) && inPlay(p)).map(p => ({ ...p, _type: 'hitter' }));
  const pitchers = data.pitchers.filter(inPlay).map(p => ({
    ...p, _type: 'pitcher', _svH: n(p, 'SV') + n(p, 'HLD'),
    // FanGraphs' SP label decides for prospects (under 20 projected IP) whose few
    // projected starts would otherwise make them relievers.
    _role: n(p, 'GS') >= 5 || (p._prospect?.pos === 'SP' && n(p, 'IP') < 20) ? 'SP' : 'RP',
  }));
  const pools = [
    [hitters, 'hitters', value.hit],
    [pitchers.filter(p => p._role === 'SP'), 'pitchers', value.sp],
    [pitchers.filter(p => p._role === 'RP'), 'pitchers', value.rp],
  ];
  const all = [];
  for (const [pool, group, weights] of pools) {
    const prospect = pool.map(p => isProspect(p, history));
    const ref = prospect.map(x => !x);
    const lines = dynasty ? pool.map((p, i) => (prospect[i] ? fullTimeLine(p) : p)) : pool;
    const scored = scorePool(pool, group, weights, seasons, history, lines, ref);
    pool.forEach((p, i) => {
      const s = scored[i];
      let score = s.score, fvPart = 0, etaPart = 0, projPart = s.projPart, histPart = s.histPart;
      if (dynasty && prospect[i]) {
        // (1 − w) × stat score + w × FV score − years-to-ETA discount; the parts
        // shown in the tooltip add up to the total.
        const w = pros.fvWeight;
        const fvScore = fvZ(p._prospect.fv);
        let stat = s.score;
        // A token Steamer line (a teenager projected for 1 PA) blown up to 600
        // PA is noise, so it counts as no projection.
        const thin = p._noProjection || n(p, p._type === 'hitter' ? 'PA' : 'IP') < THIN_LINE[p._type === 'hitter' ? 'hitter' : 'pitcher'];
        if (thin) {
          // No usable Steamer line: the stat side is his track record alone (minor
          // leagues), or his FV when he hasn't played in the window either.
          const played = (s.track._pt || 0) + (s.track._minorsPt || 0) > 0;
          stat = played && s.histShare > 0 ? s.histPart / s.histShare : fvScore;
          projPart = 0;
          histPart = played && s.histShare > 0 ? stat : 0;
        }
        fvPart = w * fvScore + (thin && !histPart ? (1 - w) * fvScore : 0);
        etaPart = -pros.etaDiscount * dynasty.horizon * 2 * Math.max(0, (p._prospect.eta || year) - year);
        score = (1 - w) * stat + w * fvScore + etaPart;
        projPart *= 1 - w; histPart *= 1 - w;
      }
      const base = { ...p, _score: score, _isProspect: prospect[i] };
      const now = blendedScore({ ...base, _score: s.score }, value.scale);
      const adj = dynasty ? ageAdjust(p.Age, dynasty.horizon) : 0;
      const overall = blendedScore({ ...base, _score: score + adj }, value.scale);
      const scale = p._type === 'pitcher' ? (p._role === 'SP' ? value.scale.sp : value.scale.rp) : 1;
      all.push({
        ...base, _key: p.Name + '|' + p._type, _overall: overall, _now: now,
        _ageAdj: adj * scale, _fvPart: fvPart * scale, _etaPart: etaPart * scale,
        _proj: projPart * scale, _hist: histPart * scale, _track: s.track,
      });
    });
  }

  // Replacement level. A pool's z-scores say how a player compares with the
  // average player in his own pool, but leagues start far more hitters than
  // pitchers: a 10-team league fills about 100 hitter spots, 50 SP and 30 RP.
  // So each player is measured against the last starter in his pool (the
  // Nth best, N = teams × roster spots): what you'd get off waivers instead.
  // Without this, the 50th SP looks as good as the 100th hitter and pitchers
  // crowd the top of the board.
  if (league) {
    const t = league.teams || 10, r = league.roster || {};
    const need = {
      hitters: Object.entries(r).filter(([k]) => k !== 'SP' && k !== 'RP').reduce((a, [, v]) => a + (v || 0), 0),
      SP: r.SP || 0, RP: r.RP || 0,
    };
    const poolOf = p => (p._type === 'pitcher' ? p._role : 'hitters');
    for (const k of Object.keys(need)) {
      const vals = all.filter(p => poolOf(p) === k).map(p => p._overall).sort((a, b) => b - a);
      const at = Math.min(vals.length, Math.max(t, t * need[k])) - 1;
      const repl = vals[at] ?? 0;
      for (const p of all) if (poolOf(p) === k) { p._overall -= repl; p._repl = -repl; p._replRank = at + 1; }
    }
  }

  // Two-way players as one: hitter value plus pitcher value (a pitcher line that
  // would hurt him counts as zero: you'd just not pitch him). Kept on the hitter
  // row and key, so draft marks survive switching the option.
  let board = all;
  if (twoWay === 'combined') {
    const pitcherById = new Map(all.filter(p => p._type === 'pitcher').map(p => [String(p.MLBAMID), p]));
    const merged = new Set();
    board = all.map(p => {
      if (p._type !== 'hitter') return p;
      const pit = pitcherById.get(String(p.MLBAMID));
      if (!pit) return p;
      merged.add(pit._key);
      const add = Math.max(0, pit._overall);
      return {
        ...p, Pos: `${p.Pos || 'DH'}/${pit._role}`, _overall: p._overall + add,
        _twoWay: { hit: p._overall, pitch: pit._overall, counted: add, role: pit._role, pitcher: pit,
          line: { SO: pit.SO, ERA: pit.ERA, WHIP: pit.WHIP, QS: pit.QS, _svH: pit._svH, IP: pit.IP } },
      };
    }).filter(p => !merged.has(p._key));
  }

  board.sort((a, b) => b._overall - a._overall);
  board.forEach((p, i) => { p._ovr = i + 1; });

  // The 0–1,000 score: 1,000 is the best player on the board, 0 the floor, a
  // straight line between. The floor is the 2nd percentile rather than the very
  // last player, so one extreme line can't squash everyone else together.
  const zs = board.map(p => p._overall).sort((a, b) => a - b);
  const top = zs[zs.length - 1] ?? 1, floor = zs[Math.floor(zs.length * 0.02)] ?? 0;
  const perZ = 1000 / Math.max(1e-9, top - floor);
  for (const p of board) {
    p._points = Math.round(Math.max(0, Math.min(1000, (p._overall - floor) * perZ)));
    p._perZ = perZ;
    p._base = Math.round(-floor * perZ); // where a pool-average player lands
  }
  return board;
}

// A score part (in z units) as points on the 0–1,000 scale.
export const toPoints = (z, perZ) => Math.round(z * perZ);
