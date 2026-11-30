// Rebuilds the HITTERS / PITCHERS arrays in
// src/data/players.js from a season's CSV exports.
//
//   node scripts/build-data.mjs spreadsheets/2027            # writes the file
//   node scripts/build-data.mjs spreadsheets/2027 --check    # report only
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
const APP = path.resolve(import.meta.dirname, "../src/data/players.js");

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
const appLines = fs.readFileSync(APP, "utf8").split("\n");
const lineOf = name => appLines.findIndex(l => l.startsWith(`export const ${name} = [`));
const hIdx = lineOf("HITTERS"), pIdx = lineOf("PITCHERS");
if (hIdx < 0 || pIdx < 0) { console.error("could not find the data lines in src/data/players.js"); process.exit(1); }
const evalArr = l => Function("return " + l.slice(l.indexOf("["), l.lastIndexOf("]") + 1))();
const oldHitters = evalArr(appLines[hIdx]), oldPitchers = evalArr(appLines[pIdx]);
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

// ── Report ────────────────────────────────────────────────────────────────────
const ids = a => new Set(a.map(p => String(p.MLBAMID)));
const diff = (a, b) => [...ids(a)].filter(x => !ids(b).has(x)).length;
console.log(`hitters  ${hitters.length} (was ${oldHitters.length}; ${diff(hitters, oldHitters)} new, ${diff(oldHitters, hitters)} gone)  top: ${hitters.slice(0, 5).map(p => p.Name).join(", ")}`);
console.log(`pitchers ${pitchers.length} (was ${oldPitchers.length}; ${diff(pitchers, oldPitchers)} new, ${diff(oldPitchers, pitchers)} gone)  top: ${pitchers.slice(0, 5).map(p => p.Name).join(", ")}`);
console.log(`Pos from: kept ${posSource.app}, positional CSVs ${posSource.csv}, FantasyPros ${posSource.fp}, unknown→UTIL ${posSource.none}`);
console.log(`FantasyPros: ${fpFile || "none"}; matched ${hitters.filter(p => p._fp).length} hitters, ${pitchers.filter(p => p._fp).length} pitchers`);
if (hitters.length < 200 || pitchers.length < 300) { console.error("refusing to write: too few players (partial export?)"); process.exit(1); }
if (check) process.exit(0);

appLines[hIdx] = `export const HITTERS = ${JSON.stringify(hitters)};`;
appLines[pIdx] = `export const PITCHERS = ${JSON.stringify(pitchers)};`;
fs.writeFileSync(APP, appLines.join("\n"));
console.log(`wrote ${path.relative(process.cwd(), APP)}`);
