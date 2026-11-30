// Scoring: weighted z-scores within each pool (hitters, SP, RP), then a scale
// multiplier on pitchers so one Overall rank compares everyone.
// The maths is unchanged from the original single-file app.

export function calcZScores(values, invert = false) {
  const valid = values.filter(v => v != null && !isNaN(v));
  if (!valid.length) return values.map(() => 0);
  const mean = valid.reduce((a, b) => a + b, 0) / valid.length;
  const std = Math.sqrt(valid.reduce((a, b) => a + (b - mean) ** 2, 0) / valid.length);
  return values.map(v => {
    if (v == null || isNaN(v)) return 0;
    const z = std === 0 ? 0 : (v - mean) / std;
    return invert ? -z : z;
  });
}

// Safe numeric accessor.
export function n(p, key, fallback = 0) {
  const v = parseFloat(p[key]);
  return isNaN(v) ? fallback : v;
}

// LF, CF and RF (a split outfield) still count as OF, for an OF roster spot.
export const posList = p => {
  const list = (p.Pos || '').toUpperCase().split(/[/,\s]+/).map(s => s.trim()).filter(Boolean);
  return list.some(s => s === 'LF' || s === 'CF' || s === 'RF') && !list.includes('OF') ? [...list, 'OF'] : list;
};

// Does a hitter qualify for a position tab? UTIL = every hitter.
export function hasPos(player, tab) {
  if (tab === 'UTIL') return true;
  return posList(player).includes(tab);
}

export function scoreHitters(players, hw) {
  if (!players.length) return [];
  const cats = [
    { key: 'wOBA', w: hw.wOBA }, { key: 'HR', w: hw.HR },
    { key: 'R', w: hw.R }, { key: 'RBI', w: hw.RBI },
    { key: 'SB', w: hw.SB }, { key: 'OBP', w: hw.OBP },
  ];
  const zMap = {};
  cats.forEach(({ key }) => { zMap[key] = calcZScores(players.map(p => n(p, key, null))); });
  return players.map((p, i) => ({
    ...p,
    _score: cats.reduce((s, { key, w }) => s + (zMap[key][i] || 0) * w, 0),
    _type: 'hitter',
  }));
}

// SP (GS >= 5) and RP are scored in separate pools so relievers' rate stats
// aren't inflated against starters.
export function scorePitchers(players, spw, rpw) {
  if (!players.length) return [];
  const withMeta = players.map(p => ({ ...p, _isSP: n(p, 'GS') >= 5, _svH: n(p, 'SV') + n(p, 'HLD') }));
  const rankGroup = (arr, cats) => {
    if (!arr.length) return [];
    const zMap = {};
    cats.forEach(({ key, inv, get }) => { zMap[key] = calcZScores(arr.map(get), inv); });
    return arr.map((p, i) => ({ ...p, _score: cats.reduce((s, { key, w }) => s + (zMap[key][i] || 0) * w, 0) }));
  };
  const sp = rankGroup(withMeta.filter(p => p._isSP), [
    { key: 'SO', w: spw.SO, inv: false, get: p => n(p, 'SO') },
    { key: 'ERA', w: spw.ERA, inv: true, get: p => n(p, 'ERA', 4.5) },
    { key: 'WHIP', w: spw.WHIP, inv: true, get: p => n(p, 'WHIP', 1.35) },
    { key: 'QS', w: spw.QS, inv: false, get: p => n(p, 'QS') },
    { key: 'FIP', w: spw.FIP, inv: true, get: p => n(p, 'FIP', 4.5) },
  ]).map(p => ({ ...p, _role: 'SP', _type: 'pitcher' }));
  const rp = rankGroup(withMeta.filter(p => !p._isSP), [
    { key: 'SO', w: rpw.SO, inv: false, get: p => n(p, 'SO') },
    { key: 'ERA', w: rpw.ERA, inv: true, get: p => n(p, 'ERA', 3.5) },
    { key: 'WHIP', w: rpw.WHIP, inv: true, get: p => n(p, 'WHIP', 1.2) },
    { key: '_svH', w: rpw.svH, inv: false, get: p => p._svH },
  ]).map(p => ({ ...p, _role: 'RP', _type: 'pitcher' }));
  return [...sp, ...rp];
}

// Pitchers' pool scores are scaled before the Overall rank (RP 0.55x by default:
// relievers help fewer categories).
export function blendedScore(player, scale) {
  if (player._type !== 'pitcher') return player._score;
  return player._score * (player._role === 'SP' ? (scale?.sp ?? 1.0) : (scale?.rp ?? 0.55));
}

// Dynasty age curve, in score units (the same z-score scale as everything else).
// Young players gain for the seasons ahead of them, older ones lose for the
// decline. It is added to a player's own pool score before the SP/RP scale, so
// relievers aren't over-credited. horizon 0..1 is the "Win now ↔ Long term"
// slider; 0.5 (the default) applies the curve as written below.
export const AGE_CURVE = { peakFrom: 26.5, peakTo: 29.5, upPerYear: 0.12, downPerYear: 0.15, max: 1.0, min: -1.2 };
export function ageAdjust(age, horizon = 0.5) {
  const a = parseFloat(age);
  if (!Number.isFinite(a)) return 0;
  const c = AGE_CURVE;
  const raw = a < c.peakFrom ? (c.peakFrom - a) * c.upPerYear : a > c.peakTo ? -(a - c.peakTo) * c.downPerYear : 0;
  return Math.max(c.min, Math.min(c.max, raw)) * horizon * 2;
}

// data: the season file from public/players-<year>.json ({ hitters, pitchers }).
// dynasty: { horizon } to rank for a dynasty startup, or null for redraft.
export function scoreAll(weights, data, dynasty = null) {
  const hitters = scoreHitters(data.hitters.filter(p => n(p, 'PA') >= 150), weights.hit);
  const pitchers = scorePitchers(data.pitchers, weights.sp, weights.rp);
  const all = [...hitters, ...pitchers].map(p => {
    const now = blendedScore(p, weights.scale);
    if (!dynasty) return { ...p, _key: p.Name + '|' + p._type, _overall: now, _now: now };
    const adj = ageAdjust(p.Age, dynasty.horizon);
    const overall = blendedScore({ ...p, _score: p._score + adj }, weights.scale);
    return { ...p, _key: p.Name + '|' + p._type, _overall: overall, _now: now, _ageAdj: overall - now };
  });
  all.sort((a, b) => b._overall - a._overall);
  all.forEach((p, i) => { p._ovr = i + 1; });
  return all;
}

// Fixed decimals per stat; a grey dash for anything missing.
export function fmt(v, d = 0) {
  const f = parseFloat(v);
  return isNaN(f) ? '—' : f.toFixed(d);
}
// Signed score with a true minus sign.
export function signed(v, d = 2) {
  if (v == null || isNaN(v)) return '—';
  const s = Math.abs(v).toFixed(d);
  return (v >= 0 ? '+' : '−') + s;
}

// Category label → data field and decimals.
export const CAT_META = {
  R: { col: 'R', dec: 0 }, HR: { col: 'HR', dec: 0 }, RBI: { col: 'RBI', dec: 0 }, SB: { col: 'SB', dec: 0 },
  OBP: { col: 'OBP', dec: 3 }, wOBA: { col: 'wOBA', dec: 3 }, AVG: { col: 'AVG', dec: 3 }, H: { col: 'H', dec: 0 },
  AB: { col: 'AB', dec: 0 }, '2B': { col: '2B', dec: 0 }, '3B': { col: '3B', dec: 0 }, BB: { col: 'BB', dec: 0 },
  SO: { col: 'SO', dec: 0 }, HBP: { col: 'HBP', dec: 0 }, CS: { col: 'CS', dec: 0 }, SLG: { col: 'SLG', dec: 3 },
  OPS: { col: 'OPS', dec: 3 }, ISO: { col: 'ISO', dec: 3 }, BABIP: { col: 'BABIP', dec: 3 },
  'wRC+': { col: 'wRC_plus', dec: 0 }, WAR: { col: 'WAR', dec: 1 },
  K: { col: 'SO', dec: 0 }, ERA: { col: 'ERA', dec: 2 }, WHIP: { col: 'WHIP', dec: 3 }, QS: { col: 'QS', dec: 0 },
  'SV+H': { col: '_svH', dec: 0 }, SV: { col: 'SV', dec: 0 }, HLD: { col: 'HLD', dec: 0 }, W: { col: 'W', dec: 0 },
  IP: { col: 'IP', dec: 1 }, ER: { col: 'ER', dec: 0 }, BS: { col: 'BS', dec: 0 }, 'K/9': { col: 'K/9', dec: 2 },
  'BB/9': { col: 'BB/9', dec: 2 }, 'K/BB': { col: 'K/BB', dec: 2 }, 'HR/9': { col: 'HR/9', dec: 2 },
  'K%': { col: 'K%', dec: 1 }, 'BB%': { col: 'BB%', dec: 1 }, FIP: { col: 'FIP', dec: 2 },
};
// Lower is better: sort these ascending first.
export const ASC_FIRST = ['ERA', 'WHIP', 'FIP', 'BB/9', 'HR/9', 'BB%', 'age', 'ETA'];

export const DEFAULT_WEIGHTS = {
  hit: { wOBA: 0.30, HR: 0.20, R: 0.15, RBI: 0.15, SB: 0.10, OBP: 0.10 },
  sp: { SO: 0.20, ERA: 0.20, WHIP: 0.20, QS: 0.20, FIP: 0.20 },
  rp: { SO: 0.25, ERA: 0.15, WHIP: 0.30, svH: 0.30 },
  scale: { sp: 1.0, rp: 0.55 },
};

export const DEFAULT_LEAGUE = {
  format: 'H2H Categories',
  teams: 10,
  draftSlot: 0, // my pick in round 1; 0 = not set
  snake: true,
  draftType: 'redraft', // 'redraft' | 'dynasty'
  horizon: 0.5,         // dynasty: 0 = win now, 1 = long term
  twoWay: 'separate',   // two-way players: 'separate' (hitter + pitcher rows) | 'combined' (one player)
  hitCats: {
    R: true, HR: true, RBI: true, SB: true, OBP: true, wOBA: true,
    AVG: false, H: false, AB: false, '2B': false, '3B': false, BB: false, SO: false, HBP: false, CS: false,
    SLG: false, OPS: false, ISO: false, BABIP: false, 'wRC+': false, WAR: false,
  },
  pitchCats: {
    K: true, ERA: true, WHIP: true, QS: true, 'SV+H': true,
    SV: false, HLD: false, W: false, IP: false, BB: false, H: false, ER: false, HR: false, HBP: false, BS: false,
    'K/9': false, 'BB/9': false, 'K/BB': false, 'HR/9': false, 'K%': false, 'BB%': false, AVG: false, BABIP: false, FIP: false, WAR: false,
  },
  hitPts: {
    R: 1, HR: 4, RBI: 1, SB: 2, OBP: 0, wOBA: 0, AVG: 0, H: 1, AB: 0, '2B': 2, '3B': 3, BB: 1, SO: -1, HBP: 1, CS: -1,
    SLG: 0, OPS: 0, ISO: 0, BABIP: 0, 'wRC+': 0, WAR: 5,
  },
  pitchPts: {
    K: 1, ERA: 0, WHIP: 0, QS: 5, 'SV+H': 5, SV: 5, HLD: 3, W: 5, IP: 1, BB: -1, H: -1, ER: -1, HR: -2, HBP: -1, BS: -3,
    'K/9': 0, 'BB/9': 0, 'K/BB': 0, 'HR/9': 0, 'K%': 0, 'BB%': 0, AVG: 0, BABIP: 0, FIP: 0, WAR: 5,
  },
  roster: { C: 1, '1B': 1, '2B': 1, '3B': 1, SS: 1, LF: 0, CF: 0, RF: 0, OF: 3, UTIL: 2, SP: 5, RP: 3 },
  splitOF: false, // list outfielders as LF / CF / RF instead of OF
};

export const isPointsFormat = f => f === 'H2H Points' || f === 'Total Points';

// Projected fantasy points. In a points league, the checked categories at their
// point values. In a categories league (allStats), every stat that has a point
// value in Settings, so the Overall tab can still show a points projection;
// SV+H is skipped there because SV and HLD already count.
export function projPoints(p, league, allStats = false) {
  const cats = p._type === 'pitcher' ? league.pitchCats : league.hitCats;
  const pts = p._type === 'pitcher' ? league.pitchPts : league.hitPts;
  let total = 0;
  for (const [cat, on] of Object.entries(cats)) {
    if (!CAT_META[cat] || (allStats ? cat === 'SV+H' : !on)) continue;
    const col = CAT_META[cat].col;
    const val = col === '_svH' ? p._svH : parseFloat(p[col]) || 0;
    total += val * (parseFloat(pts[cat]) || 0);
  }
  return total;
}

export const activeCats = (league, pitch) =>
  Object.entries(pitch ? league.pitchCats : league.hitCats).filter(([c, v]) => v && CAT_META[c]).map(([c]) => c);
