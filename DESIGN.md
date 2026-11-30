# Diamond Ranks — design decisions

Redesign, November 2026. Built with the `design-taste-frontend` app-screen run, checked against
`ui-ux-pro-max` and `modern-web-guidance`. This file is the source of truth for the look; change it
here first, then in `src/styles.css`.

## What the screen is for

- **Who:** one fantasy manager, in long prep sessions and during a live draft. Laptop first, phone second.
- **The one question:** *who is the best player still on the board for me right now?*
- **The most frequent job:** a pick happens → mark it **Taken** (or **Mine**) → read the next best.
  Both are one click on every row, with **Undo** for the last mark.
- **What's biggest:** the ranked table. The draft panel beside it answers the next questions:
  where the draft is (pick and round), what my roster still needs, and who's best at each open spot.

## Style: Data terminal (dark)

Dealt by `draw.mjs --app --kind markets --style data-terminal` (seed 95377414). Its move, kept intact:
**every selection (tab, toggle, rail item, sort column) is a 1px accent line as wide as its label**, and
numbers stay white or grey and carry their sign in the text (`+2.85`, `−0.41`).

| Token | Value | Use |
| --- | --- | --- |
| `--ground` | `#171719` | page |
| `--surface` | `#131217` | cards and the table (darker than the ground) |
| `--raised` | `#212023` | hover, inputs, nested wells |
| `--border` / `--rule` | `#222224` / `#1b1a1f` | card edges / row rules |
| `--control` | `#3a3a3e` | control borders |
| `--text` / `--muted` | `#ffffff` / `#8a8c92` | ink / secondary (5.4:1 on surface) |
| `--accent` | `#2fd27f` | Diamond Ranks green: selection lines, the score bar, "Mine" |
| `--negative` | `#e5566f` | destructive actions only |
| `--warning` | `#d9a441` | the sleeper star |

Colour budget under 3% of the screen. The accent is the product's own green (from the diamond mark)
in place of the dealt blue, and because it's green it also stands in for "positive".

## The face

- **Figures in IBM Plex Mono**, text in **Public Sans**. Plex Mono was already the app's figure face,
  so the brand carries over; every rank, stat and score stacks digit for digit.
- **The diamond mark** at the top of the rail, redrawn as a plain outline in the accent.
- **Signature element: "Your diamond"** — a baseball diamond showing which roster spots your picks
  fill (C, 1B, 2B, 3B, SS on the infield, OF across the outfield, UTIL/SP/RP counts beside it), with
  **best available at each open spot** underneath.

## Type

Public Sans 400/500/600/700. Title 26, section 20 (400, muted), card titles 16/600, body 13, small 12.
Nothing under 11px. Sentence case, no tracked capitals. `font-size-adjust: from-font` so the fallback
doesn't shift the table while fonts load.

## Shell

Icon rail, 56px, on the ground with a 1px edge: mark, then Board, My team, Sleepers, Settings.
Active item = a 1px accent bar on the rail's edge. On phones the rail becomes a bottom bar with labels.

## Board

- Title row: `h1` "Draft board", the league scope (links to Settings), the finding line
  ("Best available: … · N players left in this tier"), export actions on the right.
- Filter row: position tabs (accent underline), then search (`/` focuses it), team, Available / All.
- Table: 42px rows, right-aligned tabular figures, 12px grey sentence-case headers, sort buttons in
  `th` with `aria-sort`. Tier breaks (opt-in via the **Tiers** toggle in the filter row, off by default,
  remembered per browser) get a labelled row: a drop at least 3× the usual gap at that
  depth (median of the 12 neighbours each side), tiers of 4+ (`src/lib/draft.js`).
  100 rows at a time with "Show more", the total stated.
- Phone (≤ 720px): rows become two lines (name and score; team, position and key stats), actions on
  the right at 44px.

## The draft loop (after the November review)

- **Taken comes first** on every row (about 9 of 10 marks are Taken); **Mine** is second, outlined
  in the accent and filling green on hover. 8px apart.
- **Search a pick, press Enter:** with one match, Enter marks it Taken, Shift+Enter marks it Mine,
  Esc clears. After any mark from a search, the search clears and keeps focus.
- **Your draft slot + snake** (Settings) give "You pick at 18, 14 picks away" in the Draft card;
  on the clock, the card's edge turns accent.
- Panel order: Draft, **Best at your open spots** (the actionable card), then Your diamond.
  Empty diamond spots show a hollow marker and the position only.
- Pitchers in hitting views (and the reverse) show their own line: SP K/ERA/WHIP/QS,
  RP K/ERA/WHIP/SV+H, in the text face so it fits.
- Sleepers stay starred when drafted, so every Undo path restores the same state.
- Data loads from `public/players-<year>.json` (preloaded) and the page paints its frame first.
  ≤1360px the table compacts (no score bar, team folded into Pos, narrower panel).

## Dynasty mode (phase 1, Nov 2026)

- **Draft type** in Settings: Redraft or Dynasty startup. Each type keeps its own draft marks,
  picks, keepers and sleepers (`diamondRanks_*_2027_dynasty`), so the two never mix.
- **Dynasty score** = the player's pool score + an age adjustment, before the SP/RP scale:
  +0.12/yr under 26.5, nothing 26.5–29.5, −0.15/yr over 29.5, capped +1.0 / −1.2
  (`AGE_CURVE` in `src/lib/scoring.js`). **Horizon** slider scales it: Win now 0×, Balanced 1×,
  Long term 2×. Age is baseball's convention (age on June 30), from MLB's Stats API by MLBAMID,
  written into the season file by `scripts/build-data.mjs`.
- The board becomes **"Dynasty board"**: an Age column (sortable, youngest first), a **Dynasty**
  score column whose tooltip splits it into this season and the age adjustment, and age in the
  best-available line and the phone sublines.
- **Keepers** (Settings, both draft types): paste names for my team and other teams. They leave
  the board as "Kept" / "Rostered", fill Your diamond first, and don't count as picks. Matching
  ignores accents, "Jr." and punctuation, and reports names it couldn't find.
- The table compacts at ≤ 1400px so the extra column fits down to 1200px.
- Not in phase 1: prospects with no 2027 projection (that's the rookie-draft phase).

## Player value (Nov 2026)

- Settings → **Player value** replaces the fixed weights. Per pool (Hitters / SP / RP, as underline
  tabs), two lists: **2027 projection** (Steamer) and **Track record** (Statcast, past seasons).
  Each stat is a checkbox; checked stats get a 1–40 slider and show their share of the pool's total.
  The mix line reads "56% projection · 44% track record".
- **Seasons back** 0–5 (default 3) as an accent-line choice row; 0 greys out track-record stats.
- **Presets**: Research-backed (default), Projections only (reproduces the old ranking exactly),
  Track record only. Any edit shows "Custom".
- Model in `src/lib/value.js` (catalog, presets, Marcel weights 1/.8/.6/.4/.2, regression constants);
  data in `public/history-<year>.json` from `scripts/build-history.mjs` (Baseball Savant custom
  leaderboards, no login). Saved under `diamondRanks_value_v2`; the old weights key is ignored.
- Speed is ~22% of hitter value in the default (projected SB, past SB per 600 PA, sprint speed); pitchers
  weight "Barrels avoided" (barrel % allowed) at 9% SP / 7% RP.
- Score tooltip on the board: "Projection +1.37, track record +1.41 (3 seasons, 1,668 PA)".

## Prospects (Nov 2026)

- **Prospects** tab (last position tab): Age, FV, ETA, Level columns instead of 2027 stats; redraft
  opens it sorted by FV, dynasty by the dynasty score. Elsewhere a prospect row carries an outlined
  "FV 60" pill (an outline, so it never reads as a draft status).
- Score tooltip for a dynasty prospect: "Prospect, scored as a full-timer: projection, track record
  (… PA in the minors), FV +0.60, ETA −0.40, age +0.78" — the parts add up to the score.
- Settings → Draft type (dynasty): **Prospect grade (FV) weight** (default 40%) and **Discount per
  year until ETA** (default 0.20).
- z-scores use established players only as the yardstick, so the added prospects don't move anyone
  else's score: with Projections only, all 1,128 established players keep their old order and scores.

## Scores, all prospects, two-way (Nov 30)

- **0–1,000 score** everywhere a score shows (board, best-available line, panel, tier drops "drops 50
  points"). 1,000 = best on the board; floor = 2nd percentile; linear. The bar is points ÷ 10.
  Tooltip: "905: average player 427, projection +295, track record +278 …"; parts add up (±2).
- **All prospects** (FV 35+): 161 with no Steamer line are dynasty-only rows (`_noProjection`).
- **Two-way players** (Settings, league section): separate rows or one combined row (hitter + max(0,
  pitcher)), Pos "DH/OF/SP", tooltip says what pitching adds. Stored as `league.twoWay`.
- Recency is shown per season in Player value: "2026 ×1.0, 2025 ×0.8, 2024 ×0.6" (latest in accent).

## Columns

- **Overall:** Rk, Player, Team / Pos, Age, Proj pts, Score (plus Taken/Mine and the star).
- **Position, Hitters, Pitchers tabs:** Team, Pos, Age and the stat columns; **Prospects:** Age, FV, ETA, Level.
- Age shows in every mode. The table compacts at ≤ 1500px and the draft panel moves under the board
  at ≤ 1320px, so every tab fits from 1200px up without sideways scrolling.

## Settings

Two-column sections (label + description left, panel right): league format and size, roster slots,
hitting and pitching categories (with point values in points leagues), scoring weights, how the
rankings work, and draft data (clear draft / clear sleepers, last, in the negative colour, confirmed).
Every control saves itself to the browser.

**Outfield** (off by default): list outfielders as OF, or as LF / CF / RF. On, the OF tab becomes
LF, CF and RF tabs, the roster gains one spot at each (an "OF (any)" count stays for leagues that
have both), and the diamond labels its outfield spots.

## Rules kept

No gradients, glows, shadows on resting cards, emoji, icons in tinted squares, uppercase tracked
labels, or colour per position. Missing values are a grey dash; zeros print as zeros.
