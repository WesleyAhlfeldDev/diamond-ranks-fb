// Draft helpers: roster slots, pick/round, tiers, best available.
import { posList } from './scoring.js';

export const SLOT_ORDER = ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'OF', 'UTIL', 'SP', 'RP'];
export const OF_SPOTS = ['LF', 'CF', 'RF'];

// Place my players into roster slots in the order I drafted them.
// A hitter takes the first open spot he's eligible for (his listed positions,
// then UTIL); a pitcher takes SP or RP. Anyone left over is on the bench.
export function fillRoster(myPlayers, roster) {
  const slots = Object.fromEntries(SLOT_ORDER.map(s => [s, []]));
  const bench = [];
  for (const p of myPlayers) {
    const open = s => slots[s].length < (roster[s] || 0);
    let placed = null;
    if (p._type === 'pitcher') {
      if (open(p._role)) placed = p._role;
    } else {
      placed = posList(p).find(s => s !== 'DH' && slots[s] && open(s)) || (open('UTIL') ? 'UTIL' : null);
    }
    if (placed) slots[placed].push(p); else bench.push(p);
  }
  return { slots, bench };
}

// Overall pick number and round, from how many players are marked drafted.
export function draftPosition(pickCount, teams) {
  const next = pickCount + 1;
  return { next, round: Math.floor(pickCount / teams) + 1, inRound: (pickCount % teams) + 1 };
}

// My next pick, from my draft slot (1-based; 0 = not set). In a snake draft the
// order reverses every round: slot 3 of 10 picks 3, 18, 23, 38…
export function myNextPick(pickCount, teams, slot, snake) {
  if (!slot || slot > teams) return null;
  const next = pickCount + 1;
  for (let round = Math.floor(pickCount / teams) + 1; round < 100; round++) {
    const inRound = snake && round % 2 === 0 ? teams - slot + 1 : slot;
    const overall = (round - 1) * teams + inRound;
    if (overall >= next) return { overall, round, away: overall - next, onClock: overall === next };
  }
  return null;
}

// Tier breaks in a score-sorted list. Scores bunch closer together the deeper
// you go, so a fixed gap only splits the top dozen. A new tier starts where the
// drop to the next player is at least TIER_K times the usual spacing around it
// (the median gap of the 12 neighbours each side), and every tier has at
// least TIER_MIN players. Checked against the 2027 data: about 8 tiers in the
// top 300, starting at ranks 7, 11, 32, 38, 52, 61, 98, 130.
const TIER_K = 3, TIER_MIN = 4, TIER_WINDOW = 12, TIER_FLOOR = 0.02;
const median = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] ?? 0; };

export function tierBreaks(rows, key = '_overall') {
  const breaks = new Map(); // index of a tier's first row → { tier, drop }
  const gaps = rows.map((p, i) => (i ? rows[i - 1][key] - p[key] : 0));
  let tier = 1, size = 1;
  for (let i = 1; i < rows.length; i++) {
    const usual = median(gaps.slice(Math.max(1, i - TIER_WINDOW), i + TIER_WINDOW));
    if (gaps[i] >= TIER_FLOOR && gaps[i] >= TIER_K * usual && size >= TIER_MIN) {
      tier += 1; size = 1; breaks.set(i, { tier, drop: gaps[i] });
    } else size += 1;
  }
  return breaks;
}

// How many players share the top available player's tier.
export function topTierSize(rows, key = '_overall') {
  if (!rows.length) return 0;
  const first = [...tierBreaks(rows, key).keys()][0];
  return first ?? rows.length;
}

// Best available player for each roster spot I still need. A player named for
// one spot isn't named again for a later one (an OF isn't also the UTIL pick).
export function bestForOpenSlots(available, slots, roster) {
  const out = [];
  const used = new Set();
  for (const s of SLOT_ORDER) {
    const need = (roster[s] || 0) - slots[s].length;
    if (need <= 0) continue;
    const best = available.find(p => !used.has(p._key) && (
      s === 'SP' || s === 'RP' ? p._role === s
        : p._type === 'hitter' && (s === 'UTIL' || posList(p).includes(s))));
    if (best) used.add(best._key);
    out.push({ slot: s, need, player: best || null });
  }
  return out;
}
