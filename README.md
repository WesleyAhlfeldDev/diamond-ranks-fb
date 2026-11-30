# ⬦ Diamond Ranks

**Fantasy Baseball Rankings Tool — 2027 Season**  
Built by [Ahlfeld Solutions](https://ahlfeldsolutions.com)

🔗 **Live Demo:** [diamondranks.ahlfeldsolutions.com](https://diamondranks.ahlfeldsolutions.com)

---

## Overview

Diamond Ranks is a custom fantasy baseball rankings tool powered by FanGraphs Steamer 2027 projections. It ranks 440 hitters and 680+ pitchers using a configurable weighted z-score model, letting you tune the rankings to match your exact league setup — categories, format, team count, and scoring weights — all in real time.

No backend. No account. Runs entirely in the browser.

---

## Features

### 📊 Rankings
- **Overall, positional, and pitcher tabs** — Overall, C, 1B, 2B, 3B, SS, OF, UTIL, SP, RP, Hitters, Pitchers
- **Hitters tab** — all 380+ projected hitters in one ranked list with hitting stat columns
- **Pitchers tab** — all 680+ projected pitchers (SP + RP combined) in one ranked list with pitching stat columns
- **OVR column** — unified rank across all player types for cross-position comparison
- **Blend Score bar** — visual tier indicator (Elite / Above Avg / Average / Below Avg / Poor)
- **Sortable columns** — click any stat header to sort; ERA/WHIP/FIP default ascending
- **Baseball Savant links** — every player name links to their Baseball Savant page

### 🔍 Sticky Controls Bar
A persistent search and filter bar sticks to the top of the page as you scroll:

- **Search** — filter by player name or team name
- **Team dropdown** — filter the table to a single MLB team
- **Available / All Players toggle** — show only undrafted players (default) or the full pool

The **position tabs** also stick just below the controls bar so you can switch positions without scrolling back up.

### ⚙️ Scoring Weights
Adjust the weight of every scoring category live via sliders. Rankings re-sort instantly as you drag.

| Group | Categories |
|---|---|
| Hitters | wOBA, HR, R, RBI, SB, OBP |
| Starting Pitchers | K, ERA, WHIP, QS, FIP |
| Relief Pitchers | WHIP, SV+H, K, ERA |
| SP/RP Scale | Overall multipliers to balance pitchers vs. hitters in unified rankings |

Changed weights highlight in green. Reset to defaults with one click.

### 🏟️ League Settings
Configure your league to match your platform (ESPN, Yahoo, Sleeper, etc.):

- **Format** — H2H Categories, H2H Points, Rotisserie, Total Points
- **Team count** — 8, 10, 12, 14, or 16 teams
- **Hitting categories** — 20 options including R, HR, RBI, SB, OBP, wOBA, AVG, H, 2B, 3B, BB, SO, SLG, OPS, ISO, wRC+, WAR, and more
- **Pitching categories** — 20 options including K, ERA, WHIP, QS, SV+H, W, IP, K/9, BB/9, K/BB, FIP, and more

Active categories are added as live columns in the table immediately when checked.

### 🏆 Points League Mode
When format is set to **H2H Points** or **Total Points**, each active category gets a per-unit point value input. A **PROJ PTS** column appears showing each player's projected fantasy point total based on your scoring settings.

Default point values are pre-filled (e.g. HR=4, SB=2, W=5, K=1, ER=-1) and fully editable. Supports decimals and negative values.

### ✅ Draft Tracker
Each player row has two inline draft buttons — no popup required:

- **＋** (blue) — draft to your team
- **✕** (dim red) — mark as taken by another team

After drafting, the button becomes a colored confirmation you can click to undo:

- **✓** (green) — on your team; click to release
- **✕** (red) — taken; click to release

My Team players highlight green; Other Team players are grayed out with strikethrough. The **Available / All Players toggle** hides drafted players by default to keep your board clean. Draft state persists across page refreshes.

### ⚡ Sleepers
- Click the ⚡ icon on any row to bookmark a player as a sleeper
- **⚡ Sleepers tab** shows all bookmarked players ranked together
- Players are auto-removed from sleepers when drafted
- Sleeper list persists across page refreshes via localStorage

### 📋 Yahoo Export
Two export tools for importing your rankings into Yahoo Fantasy:

- **📋 COPY FOR YAHOO** — copies all player names in OVR rank order to clipboard (one per line) for Yahoo's Custom Player Rankings tool. Flashes ✓ COPIED! on success.
- **⬇ YAHOO CSV** — downloads `diamond-ranks-yahoo.csv` with Rank, Name, Team, Position, and Role columns.

### 🌱 Prospects
Every FV 40+ prospect on FanGraphs' **The Board** who has a Steamer projection (about 750) is on the board, with a **Prospects** tab (FV, ETA, level, age) and an FV tag elsewhere.

- **Redraft:** scored on his real 2027 projection, small playing time and all, so most prospects rank low; the Prospects tab sorts by FV.
- **Every prospect** on The Board (1,325 of 1,328, FV 35+ included). The 161 with no Steamer line (mostly teenagers) are **dynasty only**, valued on FV, minor-league record and age.
- **Dynasty:** scored as a full-timer (Steamer's rates over 600 PA, or 170 / 65 IP), blended with his **Future Value** grade (default 40%, FV 50 = an average regular), minus a discount per season until his **ETA** (default 0.20 at Balanced), plus the age curve.
- **Track record** includes minor-league seasons from MLB's Stats API (A, A+, AA, AAA), translated to MLB level and adjusted for age-for-level, at half the weight of an MLB season.

### ⚾ Two-Way Players
Settings → **Two-way players**: **Two players** (a hitter row and a pitcher row, like Yahoo) or **One player** (hitting value plus pitching value on one row, like ESPN; a pitching line that would hurt counts as zero).

### 🧬 Dynasty Mode
Settings → Draft type → **Dynasty startup** turns the board into a dynasty board:

- **Dynasty score** = this season's score plus an age adjustment (+0.12 per year under 26.5, −0.15 per year over 29.5, capped). The **Horizon** slider runs from Win now (no adjustment) to Long term (double).
- **Age column** (age on June 30, from MLB's player records), sortable youngest first.
- **Keepers**: paste the players already on rosters; they leave the board, fill your diamond and don't count as picks.
- Dynasty and redraft keep separate draft marks, keepers and sleepers in the browser.

---

## Data Sources

| Source | Description |
|---|---|
| [FanGraphs Steamer 2027](https://www.fangraphs.com/projections) | Hitter and pitcher projections (PA ≥ 150 / IP ≥ 20) |
| [FantasyPros Draft Rankings](https://www.fantasypros.com) | Consensus rank stored as `_fp` (not used in scoring). 2027 rankings not out yet; re-run the import once they are |

---

## How Scoring Works

**Scores run from 0 to 1,000.** 1,000 is the best player on the board and everyone else falls on a straight line below (the bottom 2% at 0). Hover a score for its parts: average player, projection, track record (and in dynasty FV, ETA and age); they add up to the score.

A player's score is the **weighted average of z-scores** for the stats you choose in **Settings → Player value**: how far each stat sits above or below the average player in his pool. Hitters, starting pitchers and relievers are separate pools; stats where lower is better (K% for hitters, ERA, xERA, BB% for pitchers) count in reverse.

### Two kinds of stats
- **2027 projection** (FanGraphs Steamer): wOBA, HR, R, RBI, SB, OBP, AVG, ISO, PA · K, ERA, WHIP, QS, FIP, SV+H, W, IP.
- **Track record** (Baseball Savant / Statcast, past MLB seasons): xwOBA, barrel %, hard-hit %, K %, BB %, chase %, whiff %, ISO, past steal rate (SB per 600 PA), sprint speed · K−BB %, K %, BB %, whiff %, chase %, xERA, barrels avoided (barrel % allowed), hard-hit % allowed, ground-ball %.

### Seasons back (0–5, default 3)
Track-record stats use the last N seasons, Marcel-style: the latest season weighted most (5, 4, 3, 2, 1), each season by playing time, and each stat regressed toward league average by a sample sized to how fast it becomes reliable (K% ~60 PA, BB% ~120 PA, xERA ~400 batters faced). A player with no MLB seasons in the window counts as pool-average on those stats. 0 turns track record off.

### Presets
```
Research-backed (default)  56% projection / 44% track record for hitters; speed 22% of hitter value
  Hitters: wOBA 18 · SB 12 · HR 10 · R 8 · RBI 8 · xwOBA 13 · Barrel% 10 · SB rate 6 · K% 5 · Sprint 4 · BB% 3 · Chase% 2 · Hard-hit% 1
  SP:      K 16 · ERA 12 · WHIP 12 · QS 12 · K−BB% 18 · xERA 9 · Barrels avoided 9 · Whiff% 7 · GB% 3 · Chase% 2
  RP:      SV+H 25 · K 15 · WHIP 14 · ERA 10 · K−BB% 15 · Whiff% 9 · Barrels avoided 7 · xERA 5
Projections only           the original weights (wOBA 30 · HR 20 · R 15 · RBI 15 · SB 10 · OBP 10, …)
Track record only          past seasons only
```
Pitcher scores are then multiplied by the SP scale (0.75×) and RP scale (0.3×) for the unified Overall rank, for injury risk and year-to-year swings (relievers also help fewer categories). In dynasty mode an age adjustment is added before that scale.

### Replacement level
Each player is then measured against the last starter at his spot in your league: teams × roster spots, so the 100th hitter, 50th SP and 30th RP in a 10-team league. Changing teams or roster spots in Settings moves it.

### Calibration (Nov 30, 2026)
The pitcher scales and the prospect ETA discount (0.15 per year) were set by checking the boards against draft markets and HarryKnowsBall's crowd-sourced dynasty values: about 9 SP in the redraft top 25 and 17 in the top 50, the first reliever in the 30s, and 15 SP and one RP in the dynasty top 50 (HarryKnowsBall: 15 and 1). A saved value model still on the old defaults (1.0 / 0.55, ETA 0.2) moves to the new ones; sliders someone moved are kept.

### Prospects
A prospect is a player graded on FanGraphs' The Board who is still a rookie: under 150 career MLB PA or 50 IP. That covers top prospects Steamer expects to play a lot in 2027 (Kade Anderson, Walker Jenkins), who used to be scored as weak regulars. In dynasty, a token Steamer line (under 100 PA / 20 IP, usually a teenager projected for 1 PA) counts as no projection: he's valued on FV, his minor-league record and age.

---

## Local Development

### Requirements
- Node.js 18+
- npm

### Setup

```bash
git clone https://github.com/your-username/diamond-ranks-fb.git
cd diamond-ranks-fb
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

### Project Structure

```
diamond-ranks-fb/
├── public/
│   └── favicon.ico               # Neon-green favicon
├── scripts/
│   ├── build-data.mjs            # Rebuilds public/players-<year>.json from FanGraphs CSVs
│   └── build-history.mjs         # Rebuilds public/history-<year>.json from Baseball Savant
├── public/players-2027.json      # Generated player data the app loads (don't edit by hand)
├── public/history-2027.json      # Generated past-season Statcast stats (don't edit by hand)
├── spreadsheets/2027/            # The FanGraphs Steamer exports the data came from
├── src/
│   ├── App.jsx                   # State: league, weights, draft marks, sleepers; hash routes
│   ├── components/               # Rail, Board, DraftPanel (Your diamond), Settings, Toast, Loading
│   ├── lib/                      # scoring.js (z-scores), draft.js (roster, tiers), storage hook
│   ├── styles.css                # All styles; tokens at the top
│   └── main.jsx                  # Vite entry point
├── DESIGN.md                     # Design decisions (style, tokens, layout rules)
├── index.html                    # Title, fonts, favicon
└── package.json
```

To refresh projections: put new FanGraphs exports in `spreadsheets/2027/` and run
`node scripts/fetch-of-games.mjs spreadsheets/2027` (LF/CF/RF games for the split-outfield setting), then
`node scripts/build-data.mjs spreadsheets/2027` (add `--check` for a dry run). Then refresh the
track record with `node scripts/build-history.mjs 2027` (pulls 2022–2026 from Baseball Savant and the
minor leagues from MLB's Stats API).

Prospects come from `spreadsheets/2027/prospects.json`, pulled in a browser from FanGraphs (Cloudflare blocks
scripts): open fangraphs.com/prospects/the-board, read The Board from the page's `__NEXT_DATA__`, and the Steamer
lines from `/api/projections?type=steamer&stats=bat|pit`. Refresh it before the season and after the MLB Draft, then
re-run both scripts above.

---

## Persistence

All user settings are saved to `localStorage` and restored on page load:

| Key | Contents |
|---|---|
| `diamondRanks_weights` | Stat weights and SP/RP scale |
| `diamondRanks_league` | Format, team count, active categories, point values |
| `diamondRanks_drafted` | Draft ownership map (mine / theirs) |
| `diamondRanks_sleepers` | Bookmarked sleeper player keys |

---

## Tech Stack

- [React](https://react.dev/) — UI and state management
- [Vite](https://vitejs.dev/) — dev server and build tool
- [Barlow Condensed](https://fonts.google.com/specimen/Barlow+Condensed) + [IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono) — typography

No external UI libraries. All styling is inline React styles.

---

## Built By

**Ahlfeld Solutions** — Custom software and data tools.

---

*Projection data updated for the 2027 season from Steamer's pre-season projections (pulled Nov 29, 2026). Unsigned free agents show as FA. To refresh: put the FanGraphs exports in `spreadsheets/2027/` and run `node scripts/build-data.mjs spreadsheets/2027`.*
