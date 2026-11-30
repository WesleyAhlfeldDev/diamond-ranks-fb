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

### Hitters
Each hitter is assigned a **blend score** using weighted z-scores across active stat categories.

1. For each stat, compute z-scores across the full hitter pool
2. Multiply each z-score by the configured weight for that stat
3. Sum the weighted z-scores into a single score

### Pitchers
SP and RP are scored in **separate pools** to prevent rate stat inflation. After scoring:

- SP scores are multiplied by the SP scale (default **1.0×**)
- RP scores are multiplied by the RP scale (default **0.55×**) to account for fewer scoring categories

Both pools merge with hitters into the unified OVR ranking.

### Default Weights

```
Hitters:  wOBA 30% | HR 20% | R 15% | RBI 15% | SB 10% | OBP 10%
SP:       K 20%    | ERA 20% | WHIP 20% | QS 20% | FIP 20%
RP:       WHIP 30% | SV+H 30% | K 25% | ERA 15%
```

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
│   └── build-data.mjs            # Rebuilds public/players-<year>.json from FanGraphs CSVs
├── public/players-2027.json      # Generated player data the app loads (don't edit by hand)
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
`node scripts/build-data.mjs spreadsheets/2027` (add `--check` for a dry run).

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
