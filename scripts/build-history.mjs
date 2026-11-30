// Builds public/history-<year>.json: up to five past MLB seasons of skill stats
// for every player on the <year> board, from Baseball Savant's public custom
// leaderboards (no login). The app turns these into a "track record" value:
// recent seasons weighted most, each regressed toward league average.
//
//   node scripts/build-history.mjs 2027          # writes public/history-2027.json
//   node scripts/build-history.mjs 2027 --check  # report only
//
// Run it after build-data.mjs (it reads public/players-<year>.json for the IDs).
import fs from 'node:fs';
import path from 'node:path';

const [yearArg, ...flags] = process.argv.slice(2);
const year = +yearArg;
if (!(year > 2000)) { console.error('usage: node scripts/build-history.mjs <season> [--check]'); process.exit(1); }
const check = flags.includes('--check');
const root = path.resolve(import.meta.dirname, '..');
const board = JSON.parse(fs.readFileSync(path.join(root, `public/players-${year}.json`), 'utf8'));
const OUT = path.join(root, `public/history-${year}.json`);
const SEASONS = [year - 1, year - 2, year - 3, year - 4, year - 5];

// Savant field → our short name. Rates are percentages as Savant prints them.
const BAT = {
  pa: 'pa', k_percent: 'k', bb_percent: 'bb', whiff_percent: 'whiff', oz_swing_percent: 'chase',
  barrel_batted_rate: 'barrel', hard_hit_percent: 'hardhit', xwoba: 'xwoba', isolated_power: 'iso',
  sprint_speed: 'speed', r_total_stolen_base: 'sb',
};
const PIT = {
  pa: 'bf', p_formatted_ip: 'ip', p_game: 'g', p_starting_p: 'gs', k_percent: 'k', bb_percent: 'bb',
  whiff_percent: 'whiff', oz_swing_percent: 'chase', barrel_batted_rate: 'barrel',
  hard_hit_percent: 'hardhit', groundballs_percent: 'gb', xera: 'xera', xwoba: 'xwoba',
};

function parseCsv(text) {
  text = text.replace(/^﻿/, '');
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows.filter(r => r.length > 1);
  return body.map(r => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
}

async function leaderboard(type, season, fields) {
  const url = `https://baseballsavant.mlb.com/leaderboard/custom?year=${season}&type=${type}&filter=&min=1&selections=${Object.keys(fields).join(',')}&csv=true`;
  const res = await fetch(url, { headers: { 'User-Agent': 'diamond-ranks-build' } });
  if (!res.ok) throw new Error(`Savant ${type} ${season}: HTTP ${res.status}`);
  return parseCsv(await res.text());
}

const num = v => { const x = parseFloat(v); return Number.isFinite(x) ? x : null; };
// Savant prints IP as "123.1" meaning 123 and 1/3.
const ipOf = v => { const x = num(v); if (x == null) return null; const w = Math.trunc(x); return w + Math.round((x - w) * 10) / 3; };

const ids = {
  hitters: new Set(board.hitters.map(p => String(p.MLBAMID))),
  pitchers: new Set(board.pitchers.map(p => String(p.MLBAMID))),
};
const out = { season: year, seasons: SEASONS, pulled: new Date().toISOString().slice(0, 10), league: { hitters: {}, pitchers: {} }, hitters: {}, pitchers: {} };

for (const [group, type, fields, pt] of [['hitters', 'batter', BAT, 'pa'], ['pitchers', 'pitcher', PIT, 'bf']]) {
  for (const season of SEASONS) {
    const rows = await leaderboard(type, season, fields);
    // League averages for this season: playing-time-weighted, over every player.
    const sums = {}, wts = {};
    for (const r of rows) {
      const rec = {};
      for (const [src, dst] of Object.entries(fields)) rec[dst] = dst === 'ip' ? ipOf(r[src]) : num(r[src]);
      const w = rec[pt] || 0;
      // Steals as a rate (per 600 PA), so part seasons compare fairly with full ones.
      if ('sb' in rec) rec.sb600 = w ? +((rec.sb || 0) / w * 600).toFixed(2) : null;
      for (const [k, v] of Object.entries(rec)) {
        if (k === pt || k === 'ip' || k === 'g' || k === 'gs' || k === 'sb' || v == null || !w) continue;
        sums[k] = (sums[k] || 0) + v * w; wts[k] = (wts[k] || 0) + w;
      }
      const id = String(r.player_id);
      if (!ids[group].has(id) || !w) continue;
      (out[group][id] ||= {})[season] = rec;
    }
    out.league[group][season] = Object.fromEntries(Object.keys(sums).map(k => [k, +(sums[k] / wts[k]).toFixed(4)]));
    console.log(`${group} ${season}: ${rows.length} rows, league ${Object.entries(out.league[group][season]).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  }
}

// ── Minor leagues (MLB Stats API) ─────────────────────────────────────────────
// For prospects and young players: each minor-league season translated to an
// MLB equivalent. Two adjustments, both approximations from the usual
// major-league-equivalency (MLE) work:
//   • level: strikeouts rise, walks/power/steals fall as a hitter moves up;
//     pitchers lose strikeouts and gain walks;
//   • age for the level: each year younger than the level's average age is
//     worth about 4% on the good-direction rates (capped at ±15%).
// The app counts minor-league seasons at half the weight of MLB seasons.
const LEVELS = { 11: 'AAA', 12: 'AA', 13: 'A+', 14: 'A' };
const MLE = {
  hit: { AAA: { k: 1.10, bb: 0.92, iso: 0.85, sb: 0.75 }, AA: { k: 1.17, bb: 0.88, iso: 0.78, sb: 0.65 },
    'A+': { k: 1.25, bb: 0.84, iso: 0.70, sb: 0.55 }, A: { k: 1.32, bb: 0.80, iso: 0.62, sb: 0.50 } },
  pit: { AAA: { k: 0.90, bb: 1.08 }, AA: { k: 0.86, bb: 1.12 }, 'A+': { k: 0.82, bb: 1.16 }, A: { k: 0.78, bb: 1.20 } },
};
async function milb(group, sportId, season) {
  const url = `https://statsapi.mlb.com/api/v1/stats?stats=season&group=${group}&sportId=${sportId}&season=${season}&playerPool=ALL&limit=5000`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`MLB Stats API ${group} ${sportId} ${season}: HTTP ${res.status}`);
  return (await res.json()).stats?.[0]?.splits || [];
}
const ageFactor = (levelAge, age) => 1 + Math.max(-0.15, Math.min(0.15, 0.04 * (levelAge - age)));
out.minors = { hitters: {}, pitchers: {} };
for (const season of SEASONS) {
  for (const [sportId, level] of Object.entries(LEVELS)) {
    for (const [group, api] of [['hitters', 'hitting'], ['pitchers', 'pitching']]) {
      let rows;
      try { rows = await milb(api, sportId, season); } catch (e) { console.warn(`  skipped ${level} ${season} ${api}: ${e.message}`); continue; }
      // Merge a player's rows (traded mid-season) and find the level's average age.
      const byId = new Map(); let ageSum = 0, ageW = 0;
      for (const r of rows) {
        const s = r.stat, id = String(r.player?.id);
        const pt = group === 'hitters' ? s.plateAppearances : s.battersFaced;
        if (!pt) continue;
        ageSum += (s.age || 0) * pt; ageW += pt;
        const cur = byId.get(id) || { age: s.age, pt: 0, k: 0, bb: 0, ab: 0, tb: 0, h: 0, sb: 0, gs: 0, g: 0 };
        cur.pt += pt; cur.k += s.strikeOuts || 0; cur.bb += s.baseOnBalls || 0;
        cur.ab += s.atBats || 0; cur.tb += s.totalBases || 0; cur.h += s.hits || 0; cur.sb += s.stolenBases || 0;
        cur.gs += s.gamesStarted || 0; cur.g += s.gamesPitched || s.gamesPlayed || 0;
        byId.set(id, cur);
      }
      const levelAge = ageW ? ageSum / ageW : 24;
      let kept = 0;
      for (const [id, c] of byId) {
        if (!ids[group].has(id)) continue;
        const f = ageFactor(levelAge, c.age || levelAge);
        let rec;
        if (group === 'hitters') {
          const m = MLE.hit[level];
          const iso = c.ab ? (c.tb - c.h) / c.ab : 0;
          rec = { pa: c.pt, level, age: c.age, k: +(c.k / c.pt * 100 * m.k / f).toFixed(2), bb: +(c.bb / c.pt * 100 * m.bb * f).toFixed(2),
            iso: +(iso * m.iso * f).toFixed(4), sb600: +(c.sb / c.pt * 600 * m.sb).toFixed(2) };
        } else {
          const m = MLE.pit[level];
          rec = { bf: c.pt, level, age: c.age, gs: c.gs, g: c.g, k: +(c.k / c.pt * 100 * m.k * f).toFixed(2), bb: +(c.bb / c.pt * 100 * m.bb / f).toFixed(2) };
        }
        // Several levels in one season: keep each, the app sums them.
        ((out.minors[group][id] ||= {})[season] ||= []).push(rec);
        kept++;
      }
      console.log(`minors ${season} ${level} ${api}: ${byId.size} players, avg age ${levelAge.toFixed(1)}, ${kept} on the board`);
    }
  }
}

const covered = g => Object.keys(out[g]).length;
console.log(`players with minor-league seasons: hitters ${Object.keys(out.minors.hitters).length}, pitchers ${Object.keys(out.minors.pitchers).length}`);
console.log(`players with at least one season: hitters ${covered('hitters')}/${ids.hitters.size}, pitchers ${covered('pitchers')}/${ids.pitchers.size}`);
if (covered('hitters') < 200 || covered('pitchers') < 300) { console.error('refusing to write: too few players matched'); process.exit(1); }
if (check) process.exit(0);
fs.writeFileSync(OUT, JSON.stringify(out));
console.log(`wrote ${path.relative(process.cwd(), OUT)} (${(fs.statSync(OUT).size / 1024).toFixed(0)} KB)`);
