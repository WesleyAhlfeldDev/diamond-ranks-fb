// Games each player played at LF, CF and RF in the last two MLB seasons, from
// the MLB Stats API (no key). Feeds the "split the outfield" setting.
//
//   node scripts/fetch-of-games.mjs spreadsheets/2027   # writes of-games.json there
import fs from "node:fs";
import path from "node:path";

const dir = process.argv[2];
if (!dir) { console.error("usage: node scripts/fetch-of-games.mjs <season folder>"); process.exit(1); }
const year = +path.basename(path.resolve(dir));
const out = {};
for (const season of [year - 2, year - 1]) {
  const url = `https://statsapi.mlb.com/api/v1/stats?stats=season&group=fielding&season=${season}&sportId=1&playerPool=ALL&limit=10000`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const { stats } = await res.json();
  let n = 0;
  for (const s of stats[0].splits) {
    const pos = s.position?.abbreviation;
    if (!["LF", "CF", "RF"].includes(pos)) continue;
    const id = String(s.player.id);
    out[id] ??= {};
    out[id][season] ??= {};
    out[id][season][pos] = (out[id][season][pos] || 0) + (s.stat.gamesPlayed || 0);
    n++;
  }
  console.log(`${season}: ${n} outfield rows`);
}
fs.writeFileSync(path.join(dir, "of-games.json"), JSON.stringify(out));
console.log(`${Object.keys(out).length} players → ${path.join(dir, "of-games.json")}`);
