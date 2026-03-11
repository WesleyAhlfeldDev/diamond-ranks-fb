# ⬦ Diamond Ranks

**Fantasy Baseball Rankings Tool — 2026 Season**  
Built by [Ahlfeld Solutions](https://ahlfeldsolutions.com)

🔗 **Live Demo:** [diamondranks.ahlfeldsolutions.com](https://diamondranks.ahlfeldsolutions.com)

---

## Overview

Diamond Ranks is a custom fantasy baseball rankings tool powered by FanGraphs Steamer 2026 projections. It ranks 380+ hitters and 680+ pitchers using a configurable weighted z-score model, letting you tune the rankings to match your exact league setup — categories, format, team count, and scoring weights — all in real time.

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
- **Search** — filter by player name or team name
- **Team dropdown** — filter the table to a single MLB team
- **Baseball Savant links** — every player name is a clickable link to their Baseball Savant page, opening in a new tab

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
When format is set to **H2H Points** or **Total Points**, each active category gets a per-unit point value input. A **PROJ PTS** column appears in the table showing each player's projected season fantasy point total based on your scoring settings.

Default point values are pre-filled (e.g. HR=4, SB=2, W=5, K=1, ER=-1) and fully editable. Supports decimals and negative values.

### ✅ Draft Tracker
- Check the box next to any player to mark them as drafted
- Choose **⭐ My Team** or **✕ Other Team** from the popup
- My Team players highlight green; Other Team players are grayed out with strikethrough
- **⭐ My Team tab** shows your full roster in one place
- Draft state persists across page refreshes
- **Clear Draft** button in the footer resets everything

### ⚡ Sleepers
- Click the ⚡ icon on any row to bookmark a player as a personal sleeper — someone you value higher than consensus
- **⚡ Sleepers tab** shows all your bookmarked players ranked together in one list
- Sleeper rows get a subtle gold tint in the main table so they stand out while browsing
- When a player gets drafted, they are automatically removed from your sleepers list
- **Clear Sleepers** button in the footer removes all bookmarks
- Sleeper list persists across page refreshes via localStorage

---

## Data Sources

| Source | Description |
|---|---|
| [FanGraphs Steamer 2026](https://www.fangraphs.com/projections) | Hitter and pitcher projections (PA ≥ 150 / IP ≥ 20) |
| [FantasyPros 2026 Draft Rankings](https://www.fantasypros.com) | Consensus ADP/ECR for reference (embedded but not used in scoring) |

---

## How Scoring Works

### Hitters
Each hitter is assigned a **blend score** using weighted z-scores across the active stat categories.

1. For each stat, compute z-scores across the full hitter pool (how many standard deviations above/below average each player is)
2. Multiply each z-score by the user-configured weight for that stat
3. Sum the weighted z-scores into a single score

### Pitchers
SP and RP are scored in **separate pools** to prevent rate stat inflation (an RP's ERA looks better than an SP's when scored together). After scoring:

- SP scores are multiplied by the SP scale (default **1.0×**)
- RP scores are multiplied by the RP scale (default **0.55×**) to account for fewer scoring categories

Both are then merged with hitters into the unified OVR ranking.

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
# Clone the repo
git clone https://github.com/your-username/diamond-ranks-fb.git
cd diamond-ranks-fb

# Install dependencies
npm install

# Start dev server
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

### Project Structure

```
diamond-ranks-fb/
├── public/
│   └── favicon.ico               # Ahlfeld Solutions neon-green icon
├── src/
│   ├── fantasy_rankings.jsx      # Main component — all logic and UI
│   └── main.jsx                  # Vite entry point
├── index.html                    # Sets page title + favicon
└── package.json
```

All application code lives in a single component file (`fantasy_rankings.jsx`) for portability. The embedded JSON data arrays at the top of the file are the pre-processed projection exports.

---

## Persistence

All user settings are saved to `localStorage` automatically and restored on page load:

| Key | Contents |
|---|---|
| `diamondRanks_weights` | Stat weights for hitters, SP, RP, and scale |
| `diamondRanks_league` | League format, team count, active categories, point values |
| `diamondRanks_drafted` | Draft ownership map (mine / theirs) |
| `diamondRanks_sleepers` | Set of bookmarked sleeper player keys |

---

## Tech Stack

- [React](https://react.dev/) — UI and state management
- [Vite](https://vitejs.dev/) — dev server and build tool
- [Barlow Condensed](https://fonts.google.com/specimen/Barlow+Condensed) + [IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono) — typography

No external UI libraries. All styling is inline React styles.

---

## Built By

**Ahlfeld Solutions**  
Custom software and data tools.

---

*Projection data updated for the 2026 season. Rankings reflect Steamer projections as of pre-season.*
