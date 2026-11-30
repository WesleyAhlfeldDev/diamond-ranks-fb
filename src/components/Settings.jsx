import { useId } from 'react';
import { DEFAULT_LEAGUE, isPointsFormat } from '../lib/scoring.js';
import ValueModel from './ValueModel.jsx';
import { PROSPECT_DEFAULTS } from '../lib/value.js';
import { OF_SPOTS, SLOT_ORDER } from '../lib/draft.js';
import Keepers from './Keepers.jsx';

const FORMATS = ['H2H Categories', 'H2H Points', 'Rotisserie', 'Total Points'];
const SIZES = [8, 10, 12, 14, 16];

function Section({ title, children, aside }) {
  const id = useId();
  return (
    <section className="set-row" aria-labelledby={id}>
      <div className="set-label">
        <h2 id={id}>{title}</h2>
        {aside}
      </div>
      <div className="set-panel">{children}</div>
    </section>
  );
}

function Slider({ label, value, onChange, min = 0, max = 1, step = 0.01, isDefault, format }) {
  const id = useId();
  const text = format(value);
  return (
    <div className={`slider${isDefault ? '' : ' changed'}`}>
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id} className="num">{text}</output>
      <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={text}
        style={{ '--fill': `${((value - min) / (max - min)) * 100}%` }}
        onChange={e => onChange(parseFloat(e.target.value))} />
    </div>
  );
}


function CatGrid({ group, ptsGroup, league, setLeague, points }) {
  const cats = Object.keys(league[group]);
  const toggle = c => setLeague(l => ({ ...l, [group]: { ...l[group], [c]: !l[group][c] } }));
  const setPts = (c, v) => setLeague(l => ({ ...l, [ptsGroup]: { ...l[ptsGroup], [c]: v === '' ? '' : parseFloat(v) } }));
  return (
    <ul className={`cat-grid${points ? ' with-pts' : ''}`}>
      {cats.map(c => (
        <li key={c}>
          <label className="check">
            <input type="checkbox" checked={league[group][c]} onChange={() => toggle(c)} />
            <span>{c}</span>
          </label>
          {points && league[group][c] && (
            <label className="pts">
              <span className="sr-only">Points per {c}</span>
              <input type="number" step="any" inputMode="decimal" className="num" value={league[ptsGroup][c] ?? 0}
                onChange={e => setPts(c, e.target.value)} />
              <span className="muted">pts</span>
            </label>
          )}
        </li>
      ))}
    </ul>
  );
}

export default function Settings({ league, setLeague, value, setValue, historyInfo, historyError, draftCount, sleeperCount, clearDraft, clearSleepers, players, rostered, setRostered }) {
  const dynasty = league.draftType === 'dynasty';
  const horizon = league.horizon ?? 0.5;
  const fvWeight = value.prospects?.fvWeight ?? PROSPECT_DEFAULTS.fvWeight;
  const etaDiscount = value.prospects?.etaDiscount ?? PROSPECT_DEFAULTS.etaDiscount;
  const horizonText = v => (v <= 0.15 ? 'Win now' : v >= 0.85 ? 'Long term' : v < 0.4 ? 'Lean now' : v > 0.6 ? 'Lean long term' : 'Balanced');
  const points = isPointsFormat(league.format);
  const on = g => Object.entries(league[g]).filter(([, v]) => v).map(([k]) => k);

  return (
    <div className="settings">
      <header className="title-row">
        <div>
          <h1 tabIndex={-1}>Settings</h1>
          <p className="subline">Set these to match your league. Every change re-ranks the board and is saved in this browser.</p>
        </div>
      </header>

      <Section title="Draft type" aside={<p>Redraft ranks this season only. A dynasty startup also weighs age: younger players gain, older ones lose. Each type keeps its own draft marks, keepers and sleepers.</p>}>
        <fieldset>
          <legend>Type</legend>
          <div className="choice-row">
            {[['redraft', 'Redraft'], ['dynasty', 'Dynasty startup']].map(([v, label]) => (
              <label key={v} className="choice">
                <input type="radio" name="draftType" checked={(league.draftType || 'redraft') === v}
                  onChange={() => setLeague(l => ({ ...l, draftType: v }))} />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {dynasty && (
          <>
            <Slider label="Horizon" value={horizon} min={0} max={1} step={0.05}
              format={horizonText} isDefault={horizon === 0.5}
              onChange={v => setLeague(l => ({ ...l, horizon: v }))} />
            <p className="muted small-note">
              At Balanced, a 22-year-old gains about +0.5 and a 34-year-old loses about −0.7 against this season's score.
              Long term doubles that; Win now turns it off.
            </p>
            <Slider label="Prospect grade (FV) weight" value={fvWeight} min={0} max={0.8} step={0.05}
              format={v => `${Math.round(v * 100)}%`} isDefault={fvWeight === PROSPECT_DEFAULTS.fvWeight}
              onChange={v => setValue(x => ({ ...x, prospects: { ...PROSPECT_DEFAULTS, ...(x.prospects || {}), fvWeight: v } }))} />
            <Slider label="Discount per year until ETA" value={etaDiscount} min={0} max={0.5} step={0.05}
              format={v => v.toFixed(2)} isDefault={etaDiscount === PROSPECT_DEFAULTS.etaDiscount}
              onChange={v => setValue(x => ({ ...x, prospects: { ...PROSPECT_DEFAULTS, ...(x.prospects || {}), etaDiscount: v } }))} />
            <p className="muted small-note">
              Prospects are scored as full-timers (Steamer's rates over a full season), blended with FanGraphs' Future Value grade at this weight,
              then discounted for each season until their ETA. At Balanced, a 2029 ETA costs {(etaDiscount * 2).toFixed(2)}.
            </p>
          </>
        )}
      </Section>

      <Section title="Keepers" aside={<p>Players already on rosters before this draft ({dynasty ? 'dynasty' : 'redraft'} keepers). They leave the board and fill your diamond, but don't count as picks. Paste names from your league site.</p>}>
        <Keepers key={league.draftType || 'redraft'} players={players} rostered={rostered} setRostered={setRostered} />
      </Section>

      <Section title="League" aside={<p>{league.teams} teams, {league.format}. The team count and your draft slot set the pick, round and when you're up on the draft board.</p>}>
        <fieldset>
          <legend>Format</legend>
          <div className="choice-row">
            {FORMATS.map(f => (
              <label key={f} className="choice">
                <input type="radio" name="format" checked={league.format === f} onChange={() => setLeague(l => ({ ...l, format: f }))} />
                <span>{f}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Teams</legend>
          <div className="choice-row">
            {SIZES.map(s => (
              <label key={s} className="choice num">
                <input type="radio" name="teams" checked={league.teams === s} onChange={() => setLeague(l => ({ ...l, teams: s }))} />
                <span>{s}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </Section>

      <Section title="Two-way players" aside={<p>Shohei Ohtani and two-way prospects. Some leagues list them twice (Yahoo); others as one player who earns both (ESPN). Match your league.</p>}>
        <fieldset>
          <legend>Count them as</legend>
          <div className="choice-row">
            {[['separate', 'Two players (a hitter and a pitcher)'], ['combined', 'One player (both count)']].map(([v, label]) => (
              <label key={v} className="choice">
                <input type="radio" name="twoWay" checked={(league.twoWay || 'separate') === v}
                  onChange={() => setLeague(l => ({ ...l, twoWay: v }))} />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <p className="muted small-note">
          {(league.twoWay || 'separate') === 'combined'
            ? "One row: his hitting value plus his pitching value. A pitching line that would hurt counts as zero, since you'd just not pitch him. Drafting him fills one roster spot."
            : 'Two rows, each ranked on its own: drafting the hitter leaves the pitcher on the board, the way Yahoo lists him.'}
        </p>
      </Section>

      <Section title="Your draft slot" aside={<p>Where you pick in round 1. With a snake draft the order reverses every round.</p>}>
        <div className="slot-row">
          <label className="select">
            <span>Draft slot</span>
            <select value={league.draftSlot || 0}
              onChange={e => setLeague(l => ({ ...l, draftSlot: parseInt(e.target.value, 10) }))}>
              <option value={0}>Not set</option>
              {Array.from({ length: league.teams }, (_, i) => i + 1).map(n => (
                <option key={n} value={n}>Pick {n} of {league.teams}</option>
              ))}
            </select>
          </label>
          <label className="check">
            <input type="checkbox" checked={league.snake !== false}
              onChange={e => setLeague(l => ({ ...l, snake: e.target.checked }))} />
            <span>Snake draft</span>
          </label>
        </div>
      </Section>

      <Section title="Outfield" aside={<p>Most leagues have one OF group. Some fill a left, center and right fielder.</p>}>
        <fieldset className="choice-set">
          <legend>List outfielders as</legend>
          <div className="choice-row">
            {[[false, 'OF'], [true, 'LF, CF and RF']].map(([v, label]) => (
              <label key={label} className="choice">
                <input type="radio" name="splitOF" checked={!!league.splitOF === v}
                  onChange={() => setLeague(l => {
                    const r = l.roster;
                    const spots = OF_SPOTS.reduce((s, k) => s + (r[k] || 0), 0);
                    // Turning it on swaps three OF spots for one at each position; off folds them back.
                    const roster = v
                      ? (spots ? r : { ...r, LF: 1, CF: 1, RF: 1, OF: Math.max(0, (r.OF || 0) - 3) })
                      : { ...r, LF: 0, CF: 0, RF: 0, OF: (r.OF || 0) + spots };
                    return { ...l, splitOF: v, roster };
                  })} />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <p className="muted small-note">
          {league.splitOF
            ? 'Each outfielder is listed at the spots where he played 10+ MLB games last season (both of the last two if he was hurt or came up late; else where he played most). Prospects use their FanGraphs position. The OF tab becomes LF, CF and RF, and any OF roster spots below take an outfielder of any kind.'
            : 'All outfielders are listed as OF, with one OF tab.'}
        </p>
      </Section>

      <Section title="Roster spots" aside={<p>Used by Your diamond and Best at your open spots. Extra picks go to the bench.</p>}>
        <ul className="roster-grid">
          {SLOT_ORDER.filter(s => league.splitOF || !OF_SPOTS.includes(s)).map(s => (
            <li key={s}>
              <label>
                <span>{s === 'OF' && league.splitOF ? 'OF (any)' : s}</span>
                <input type="number" min="0" max="10" inputMode="numeric" className="num" value={league.roster[s] || 0}
                  onChange={e => setLeague(l => ({ ...l, roster: { ...l.roster, [s]: Math.max(0, Math.min(10, parseInt(e.target.value, 10) || 0)) } }))} />
              </label>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Hitting categories" aside={<p>{on('hitCats').join(', ') || 'None'}. Checked categories become columns on the board{points ? ', and their points add up to Proj pts' : ''}.</p>}>
        <CatGrid group="hitCats" ptsGroup="hitPts" league={league} setLeague={setLeague} points={points} />
      </Section>

      <Section title="Pitching categories" aside={<p>{on('pitchCats').join(', ') || 'None'}. Shown on the SP, RP and Pitchers tabs.</p>}>
        <CatGrid group="pitchCats" ptsGroup="pitchPts" league={league} setLeague={setLeague} points={points} />
      </Section>

      <Section title="Player value" aside={
        <>
          <p>Choose the stats that make a player valuable, and how much each counts. Mix 2027 projections with each player's track record from past seasons.</p>
          <p>Research on what predicts next season points to the defaults: xwOBA and barrel rate for hitters (contact quality holds up year to year), K−BB% and xERA for pitchers (strikeouts minus walks is the most stable pitching skill), plus barrels avoided. Speed (projected steals, past steal rate, sprint speed) is about a fifth of hitter value, the way steals are one of five categories in most leagues.</p>
        </>}>
        <ValueModel value={value} setValue={setValue} historyInfo={historyInfo} historyError={historyError} />
      </Section>

      <Section title="How scores work">
        <div className="prose">
          <p>Scores run from 0 to 1,000: 1,000 is the best player on the board, and the rest fall on a straight line below him (the bottom 2% sit at 0). Hover any score on the board to see what it's made of; the parts add up to the score. Behind the scale, each player's value is a weighted average of z-scores: how many standard deviations each chosen stat sits above or below the average player in his pool. Hitters, starting pitchers (5+ projected starts) and relievers are three separate pools. Stats where lower is better (K% for hitters, ERA, xERA, walks for pitchers) count in reverse.</p>
          <p>Track record comes from Baseball Savant's Statcast leaderboards. For each stat, the chosen seasons are weighted 5, 4, 3, 2, 1 from the latest back (the Marcel method) and by playing time, then pulled toward league average by a sample size that depends on how fast the stat becomes reliable: K% after about 60 plate appearances, walks after about 120, xERA for pitchers after about 400 batters. A player with no MLB seasons in the window counts as pool-average on track-record stats.</p>
          <p>Each player is then measured against replacement level: the last starter at his spot in your league (teams × roster spots, so the 100th hitter, 50th starter and 30th reliever in a 10-team league). That's what you could pick up instead, and it keeps the board from overrating pools a league rosters few of. For the Overall rank, pitcher scores are also multiplied by the SP and RP scales (0.75× and 0.3× by default): pitchers get hurt more often and swing more year to year, and relievers help fewer categories. With these defaults about 16 starters land in the top 50 and the first reliever around pick 30, close to draft markets. Steamer already uses past seasons, so projection and track record overlap; the default leans on projections and adds the skills that carry forward best.</p>
          <p>Prospects: every FV 40+ prospect on FanGraphs' The Board who is still a rookie (under 150 career MLB plate appearances or 50 innings, about MLB's own limits) is on the board, however much Steamer expects him to play in 2027 (the Prospects tab lists them). In redraft they're scored on their real 2027 projection, so most rank low. In a dynasty startup they're scored as full-timers (600 PA, or 170 / 65 innings), blended with their Future Value grade (FV 50 counts as an average regular, each 10 FV about one standard deviation), minus a discount per season until their ETA. Prospects with no Steamer line appear in dynasty only. In dynasty, they and prospects with a token line (under 100 PA or 20 innings, mostly teenagers) are valued on FV, their minor-league record and age. Their track record adds minor-league seasons, translated to MLB level (strikeouts up, walks, power and steals down, a bonus for being young for the level) and counted at half the weight of an MLB season.</p>
          <p>Steamer doesn't project xwOBA, so the projected side uses wOBA. A tier break on the board marks a score drop at least three times the usual gap between players at that depth, so tiers stay meaningful deep into the draft.</p>
          <p>Dynasty score: the same score plus an age adjustment, using age on June 30 (baseball's convention, from MLB's player records). Below 26.5 a player gains 0.12 per year; from 26.5 to 29.5 nothing changes; above 29.5 he loses 0.15 per year, capped at +1.0 and −1.2. The Horizon slider scales all of it: Balanced applies it as written, Long term doubles it, Win now turns it off. It's a simple curve, not a prospect model: players without a 2027 projection aren't on the board.</p>
        </div>
      </Section>

      <Section title="Draft data" aside={<p>Clears this browser's 2027 {dynasty ? 'dynasty' : 'redraft'} draft marks or sleepers. The other draft type, settings and weights stay.</p>}>
        <div className="danger-row">
          <button type="button" className="btn danger" disabled={!draftCount}
            onClick={() => window.confirm(`Clear all ${draftCount} draft marks? This can't be undone.`) && clearDraft()}>
            Clear draft ({draftCount})
          </button>
          <button type="button" className="btn danger" disabled={!sleeperCount}
            onClick={() => window.confirm(`Clear all ${sleeperCount} sleepers? This can't be undone.`) && clearSleepers()}>
            Clear sleepers ({sleeperCount})
          </button>
          <button type="button" className="btn" onClick={() => window.confirm('Reset league, roster and categories to the defaults?') && setLeague(DEFAULT_LEAGUE)}>
            Reset league settings
          </button>
        </div>
      </Section>
    </div>
  );
}
