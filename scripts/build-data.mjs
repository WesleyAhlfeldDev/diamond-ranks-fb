// Rebuilds public/players-<year>.json (the data the app fetches) from a
// season's CSV exports. The year comes from the folder name.
//
//   node scripts/build-data.mjs spreadsheets/2027            # writes the file
//   node scripts/build-data.mjs spreadsheets/2027 --check    # report only
//
// A new season: run it on spreadsheets/<year>, then change SEASON in src/App.jsx.
//
// The folder needs the FanGraphs Steamer exports, named as FanGraphs names them:
//   fangraphs-leaderboard-projections.csv           (hitters, all positions)
//   fangraphs-leaderboard-projections_pitcher.csv   (pitchers)
//   fangraphs-leaderboard-projections_<pos>.csv     (optional: catcher, 1b, 2b, 3b, ss, of, dh)
// and optionally FantasyPros_<year>_Draft_ALL_Rankings.csv for the _fp field.
//
// Pos: a returning player keeps the position string already in the app (it was
// curated by hand); a new player gets the positional files he appears in, most
// projected PA first, else his FantasyPros position, else "UTIL".
import fs from "node:fs";
import path from "node:path";

const [dir, ...flags] = process.argv.slice(2);
if (!dir) { console.error("usage: node scripts/build-data.mjs <csv folder> [--check]"); process.exit(1); }
const check = flags.includes("--check");
const year = path.basename(path.resolve(dir));
if (!/^\d{4}$/.test(year)) { console.error(`the folder name must be the season, e.g. spreadsheets/2027 (got "${year}")`); process.exit(1); }
const OUT = path.resolve(import.meta.dirname, `../public/players-${year}.json`);
// Last season's file, for positions curated by hand.
const PREV = [OUT, path.resolve(import.meta.dirname, `../public/players-${+year - 1}.json`)].find(f => fs.existsSync(f));

const MIN_PA = 150, MIN_IP = 20;
const HIT_COLS = ["Name","Team","G","PA","AB","H","2B","3B","HR","R","RBI","BB","SO","HBP","SB","CS","AVG","OBP","SLG","OPS","wOBA","ISO","BABIP","wRC+","WAR","MLBAMID"];
const PIT_COLS = ["Name","Team","W","L","G","GS","IP","H","ER","HR","BB","SO","HBP","QS","SV","HLD","BS","ERA","WHIP","FIP","AVG","BABIP","K/9","BB/9","K/BB","HR/9","K%","BB%","WAR","MLBAMID"];
const POS_FILES = { catcher: "C", "1b": "1B", "2b": "2B", "3b": "3B", ss: "SS", of: "OF", dh: "DH" };

function parseCsv(text) {
  text = text.replace(/^﻿/, "");
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows.filter(r => r.length > 1 || r[0]);
  return body.map(r => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}
const readCsv = f => parseCsv(fs.readFileSync(path.join(dir, f), "utf8"));
const need = f => { if (!fs.existsSync(path.join(dir, f))) { console.error(`missing ${path.join(dir, f)}`); process.exit(1); } return readCsv(f); };

const norm = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
  .replace(/\b(jr|sr|ii|iii|iv)\b\.?/g, "").replace(/[^a-z]/g, "");
// FanGraphs → FantasyPros team codes where they differ.
const TEAM = { KCR: "KC", SDP: "SD", SFG: "SF", TBR: "TB", WSN: "WSH", CHW: "CWS", OAK: "ATH" };
const teamOf = t => TEAM[t] || t;

// ── Existing app data (for hand-curated Pos) ──────────────────────────────────
const prev = PREV ? JSON.parse(fs.readFileSync(PREV, "utf8")) : { hitters: [], pitchers: [] };
const oldHitters = prev.hitters, oldPitchers = prev.pitchers;
const oldPos = new Map(oldHitters.map(p => [String(p.MLBAMID), p.Pos]));

// ── FantasyPros ───────────────────────────────────────────────────────────────
const fpFile = fs.readdirSync(dir).find(f => /^FantasyPros_.*\.csv$/i.test(f));
const fpRows = fpFile ? readCsv(fpFile) : [];
const fpByName = new Map();
for (const r of fpRows) {
  const k = norm(r["PLAYER NAME"] || "");
  if (!fpByName.has(k)) fpByName.set(k, []);
  fpByName.get(k).push(r);
}
const num = v => { const x = parseFloat(v); return Number.isFinite(x) ? x : null; };
function fpFor(p, pitcher) {
  const rows = (fpByName.get(norm(p.Name)) || []).filter(r => /^(SP|RP|P)\d*$/.test(r.POS) === pitcher);
  const r = rows.find(r => r.TEAM === teamOf(p.Team)) || (rows.length === 1 ? rows[0] : null);
  return r ? { rk: num(r.RK), avg: num(r["AVG."]), pos: r.POS, best: num(r.BEST), worst: num(r.WORST) } : null;
}

// ── Hitters ───────────────────────────────────────────────────────────────────
const posPA = new Map(); // MLBAMID → [[pos, PA]]
for (const [file, pos] of Object.entries(POS_FILES)) {
  const f = `fangraphs-leaderboard-projections_${file}.csv`;
  if (!fs.existsSync(path.join(dir, f))) continue;
  for (const r of readCsv(f)) {
    const id = String(r.MLBAMID);
    if (!posPA.has(id)) posPA.set(id, []);
    posPA.get(id).push([pos, num(r.PA) || 0]);
  }
}
// positions.txt (pulled from FanGraphs' API instead of CSV exports):
// one line per position, "c=<MLBAMID>:<PA> <MLBAMID>:<PA> …"
if (fs.existsSync(path.join(dir, "positions.txt"))) {
  for (const line of fs.readFileSync(path.join(dir, "positions.txt"), "utf8").split(/\r?\n/)) {
    const [file, list] = line.split("=");
    const pos = POS_FILES[file === "c" ? "catcher" : file];
    if (!pos || !list) continue;
    for (const pair of list.trim().split(/\s+/)) {
      const [id, pa] = pair.split(":");
      if (!posPA.has(id)) posPA.set(id, []);
      posPA.get(id).push([pos, num(pa) || 0]);
    }
  }
}
function posFor(r, fp) {
  const id = String(r.MLBAMID);
  if (oldPos.has(id)) return { pos: oldPos.get(id), from: "app" };
  const list = (posPA.get(id) || []).sort((a, b) => b[1] - a[1]).map(([p]) => p);
  if (list.length) return { pos: list.slice(0, 2).join("/"), from: "csv" };
  if (fp) return { pos: fp.pos.replace(/\d+$/, ""), from: "fp" };
  return { pos: "UTIL", from: "none" };
}

const byWar = (a, b) => (num(b.WAR) ?? -99) - (num(a.WAR) ?? -99);
const posSource = { app: 0, csv: 0, fp: 0, none: 0 };
const hitters = need("fangraphs-leaderboard-projections.csv")
  .filter(r => (num(r.PA) || 0) >= MIN_PA).sort(byWar)
  .map(r => {
    const o = {};
    for (const c of HIT_COLS) o[c === "wRC+" ? "wRC_plus" : c] = r[c] ?? "";
    if (!o.Team) o.Team = "FA"; // unsigned free agent
    const fp = fpFor(o, false);
    const { pos, from } = posFor(r, fp); posSource[from]++;
    return { ...o, Pos: pos, _fp: fp };
  });

const pitchers = need("fangraphs-leaderboard-projections_pitcher.csv")
  .filter(r => (num(r.IP) || 0) >= MIN_IP).sort(byWar)
  .map(r => {
    const o = {};
    for (const c of PIT_COLS) o[c] = r[c] ?? "";
    if (!o.Team) o.Team = "FA";
    return { ...o, Pos: "", _fp: fpFor(o, true) };
  });

// ── Prospects (FanGraphs The Board + Steamer) ────────────────────────────────
// prospects.json is pulled from FanGraphs in a browser (see README): The Board's
// Future Value grade, ETA, organization and level for every FV 40+ prospect,
// with each one's full Steamer line. Prospects already on the board get the
// prospect record attached; the rest join with their (small) projected
// playing time, so redraft ranks them honestly low, while dynasty mode scores
// them on a full-time line plus FV (src/lib/value.js).
const PROS_POS = { CF: 'OF', LF: 'OF', RF: 'OF', OF: 'OF', C: 'C', '1B': '1B', '2B': '2B', '3B': '3B', SS: 'SS', UTIL: 'UTIL' };
let prospectCount = { attached: 0, added: 0, noProjection: 0, unmatched: [] };
const noLine = [];
const prosFile = path.join(dir, 'prospects.json');
if (fs.existsSync(prosFile)) {
  const P = JSON.parse(fs.readFileSync(prosFile, 'utf8'));
  const hitById = new Map(hitters.map(p => [String(p.MLBAMID), p]));
  const pitById = new Map(pitchers.map(p => [String(p.MLBAMID), p]));
  for (const b of P.board) {
    const info = { fv: b.fv, fvText: b.fvText, eta: b.eta, org: b.org, level: b.level, pos: b.pos, rank: b.rank, spd: b.spd };
    // Two-way prospects (TWP) are listed as hitters and pitchers when Steamer has both.
    const kinds = b.pos === 'TWP' ? ['bat', 'pit'] : [/^(SP|SIRP|MIRP|RP)$/.test(b.pos) ? 'pit' : 'bat'];
    let any = false;
    for (const kind of kinds) {
      const row = P.steamer[kind][b.fg];
      if (!row || !row.xMLBAMID) continue;
      any = true;
      const id = String(row.xMLBAMID);
      const existing = (kind === 'bat' ? hitById : pitById).get(id);
      if (existing) { existing._prospect = info; prospectCount.attached++; continue; }
      const o = {};
      if (kind === 'bat') {
        for (const c of HIT_COLS) o[c === 'wRC+' ? 'wRC_plus' : c] = c === 'Name' ? row.PlayerName : c === 'MLBAMID' ? id : String(row[c] ?? '');
        o.Team = row.Team || b.org || 'FA';
        hitters.push({ ...o, Pos: PROS_POS[b.pos] || 'UTIL', _fp: null, _prospect: info });
      } else {
        for (const c of PIT_COLS) o[c] = c === 'Name' ? row.PlayerName : c === 'MLBAMID' ? id : String(row[c] ?? '');
        o.Team = row.Team || b.org || 'FA';
        pitchers.push({ ...o, Pos: '', _fp: null, _prospect: info });
      }
      prospectCount.added++;
    }
    if (!any) noLine.push({ b, info });
  }
  // Prospects with no Steamer line (mostly teenagers in rookie ball): found in
  // MLB's player search by name, matched on birth year, and added with empty
  // stats as dynasty-only players (_noProjection), valued on FV, minor-league
  // record and age. Redraft leaves them out: they have no 2027 line.
  for (const { b, info } of noLine) {
    let id = null;
    try {
      b.name = b.name.replace(/\*+$/, '').trim(); // FanGraphs marks some names with an asterisk
      const res = await fetch(`https://statsapi.mlb.com/api/v1/people/search?names=${encodeURIComponent(b.name)}&sportIds=1,11,12,13,14,15,16`);
      const people = res.ok ? (await res.json()).people || [] : [];
      const born = +year - Math.round(b.age);
      const cands = people.filter(p => Math.abs((+(p.birthDate || '').slice(0, 4)) - born) <= 1);
      if (cands.length === 1) id = String(cands[0].id);
    } catch { /* no network: skip */ }
    if (!id) { prospectCount.unmatched.push(b.name); continue; }
    const pitcher = /^(SP|SIRP|MIRP|RP)$/.test(b.pos);
    const o = {};
    for (const c of pitcher ? PIT_COLS : HIT_COLS) o[c === 'wRC+' ? 'wRC_plus' : c] = '';
    Object.assign(o, { Name: b.name, MLBAMID: id, Team: b.org || 'FA' });
    (pitcher ? pitchers : hitters).push({ ...o, Pos: pitcher ? '' : PROS_POS[b.pos] || 'UTIL', _fp: null, _prospect: info, _noProjection: true });
    prospectCount.noProjection++;
  }
}

// ── Age and debut (MLB Stats API, by MLBAMID) ─────────────────────────────────
// Dynasty mode needs age; FanGraphs' projections don't carry it. Age is the
// baseball convention: age on June 30 of the season. If the API can't be
// reached, last run's values are kept so a refresh never loses them.
const prevBio = new Map([...oldHitters, ...oldPitchers].map(p => [String(p.MLBAMID), { Born: p.Born, Debut: p.Debut }]));
const ageOn = (born, y) => {
  if (!born) return '';
  const [by, bm, bd] = born.split('-').map(Number);
  return String(y - by - (bm > 6 || (bm === 6 && bd > 30) ? 1 : 0));
};
async function fetchBio(idList) {
  const out = new Map();
  for (let i = 0; i < idList.length; i += 150) {
    const batch = idList.slice(i, i + 150);
    const res = await fetch(`https://statsapi.mlb.com/api/v1/people?personIds=${batch.join(',')}&fields=people,id,birthDate,mlbDebutDate`);
    if (!res.ok) throw new Error(`MLB Stats API ${res.status}`);
    for (const p of (await res.json()).people || []) out.set(String(p.id), { Born: p.birthDate || '', Debut: p.mlbDebutDate || '' });
  }
  return out;
}
const allIds = [...new Set([...hitters, ...pitchers].map(p => String(p.MLBAMID)).filter(id => /^\d+$/.test(id)))];
let bio, bioFrom = 'MLB Stats API';
try { bio = await fetchBio(allIds); }
catch (e) { bio = prevBio; bioFrom = `previous file (${e.message})`; }
for (const p of [...hitters, ...pitchers]) {
  const b = bio.get(String(p.MLBAMID)) || prevBio.get(String(p.MLBAMID)) || {};
  p.Born = b.Born || ''; p.Debut = b.Debut || ''; p.Age = ageOn(p.Born, +year);
}

// ── Outfield spots (LF / CF / RF) ─────────────────────────────────────────────
// For leagues that split the outfield. of-games.json (scripts/fetch-of-games.mjs)
// holds MLB games at each spot over the last two seasons. The usual league rule:
// 10+ games there last season. Someone hurt or up late last season uses both
// seasons; if no spot reaches 10, he gets the one he played most. A prospect with
// no MLB outfield games gets The Board's position; with nothing at all, all three.
// A major leaguer with no outfield games (Ohtani, a 1B/OF by hand) keeps plain OF:
// he fills an any-OF spot, not LF, CF or RF.
const OF_SPOTS = ['LF', 'CF', 'RF'];
const ofFile = path.join(dir, 'of-games.json');
const ofGames = fs.existsSync(ofFile) ? JSON.parse(fs.readFileSync(ofFile, 'utf8')) : {};
const ofFrom = { last: 0, both: 0, most: 0, board: 0, all: 0, none: 0 };
for (const p of hitters) {
  if (!/(^|\/)OF($|\/)/.test(p.Pos)) continue;
  const g = ofGames[String(p.MLBAMID)] || {};
  const last = g[+year - 1] || {}, prev2 = g[+year - 2] || {};
  const both = Object.fromEntries(OF_SPOTS.map(s => [s, (last[s] || 0) + (prev2[s] || 0)]));
  let spots = OF_SPOTS.filter(s => (last[s] || 0) >= 10), from = 'last';
  if (!spots.length) { spots = OF_SPOTS.filter(s => both[s] >= 10); from = 'both'; }
  if (!spots.length && Math.max(...Object.values(both)) > 0) {
    spots = [OF_SPOTS.reduce((a, b) => (both[b] > both[a] ? b : a))]; from = 'most';
  }
  if (!spots.length && OF_SPOTS.includes(p._prospect?.pos)) { spots = [p._prospect.pos]; from = 'board'; }
  if (!spots.length && p.Debut) { ofFrom.none++; continue; }
  if (!spots.length) { spots = OF_SPOTS; from = 'all'; }
  p.OFPos = spots.join('/');
  ofFrom[from]++;
}

// ── Report ────────────────────────────────────────────────────────────────────
const ids = a => new Set(a.map(p => String(p.MLBAMID)));
const diff = (a, b) => [...ids(a)].filter(x => !ids(b).has(x)).length;
console.log(`hitters  ${hitters.length} (was ${oldHitters.length}; ${diff(hitters, oldHitters)} new, ${diff(oldHitters, hitters)} gone)  top: ${hitters.slice(0, 5).map(p => p.Name).join(", ")}`);
console.log(`pitchers ${pitchers.length} (was ${oldPitchers.length}; ${diff(pitchers, oldPitchers)} new, ${diff(oldPitchers, pitchers)} gone)  top: ${pitchers.slice(0, 5).map(p => p.Name).join(", ")}`);
console.log(`Pos from: kept ${posSource.app}, positional CSVs ${posSource.csv}, FantasyPros ${posSource.fp}, unknown→UTIL ${posSource.none}`);
console.log(`Outfield spots: ${JSON.stringify(ofFrom)} (10+ games last season / both seasons / most games / The Board / unknown, all three / major leaguer with none, plain OF)`);
console.log(`FantasyPros: ${fpFile || "none"}; matched ${hitters.filter(p => p._fp).length} hitters, ${pitchers.filter(p => p._fp).length} pitchers`);
console.log(`Prospects: ${prospectCount.added} added, ${prospectCount.attached} already on the board, ${prospectCount.noProjection} without a Steamer line (dynasty only), ${prospectCount.unmatched.length} not found in MLB search${prospectCount.unmatched.length ? ` (${prospectCount.unmatched.slice(0, 6).join(", ")}${prospectCount.unmatched.length > 6 ? "…" : ""})` : ""}`);
const noAge = [...hitters, ...pitchers].filter(p => !p.Age);
console.log(`Age from ${bioFrom}: ${hitters.length + pitchers.length - noAge.length} players, ${noAge.length} without${noAge.length ? ` (${noAge.slice(0, 5).map(p => p.Name).join(', ')}${noAge.length > 5 ? '…' : ''})` : ''}`);
if (hitters.length < 200 || pitchers.length < 300) { console.error("refusing to write: too few players (partial export?)"); process.exit(1); }
if (check) process.exit(0);

const pulled = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
fs.writeFileSync(OUT, JSON.stringify({
  season: +year,
  source: `FanGraphs Steamer ${year} pre-season projections, pulled ${pulled}`,
  hitters, pitchers,
}));
console.log(`wrote ${path.relative(process.cwd(), OUT)}`);
