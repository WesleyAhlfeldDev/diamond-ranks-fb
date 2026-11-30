import { useId } from 'react';
import { DEFAULT_LEAGUE, DEFAULT_WEIGHTS, isPointsFormat } from '../lib/scoring.js';
import { SLOT_ORDER } from '../lib/draft.js';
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

const pct = v => `${Math.round(v * 100)}%`;
const times = v => `${v.toFixed(2)}×`;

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

export default function Settings({ league, setLeague, weights, setWeights, draftCount, sleeperCount, clearDraft, clearSleepers, players, rostered, setRostered }) {
  const dynasty = league.draftType === 'dynasty';
  const horizon = league.horizon ?? 0.5;
  const horizonText = v => (v <= 0.15 ? 'Win now' : v >= 0.85 ? 'Long term' : v < 0.4 ? 'Lean now' : v > 0.6 ? 'Lean long term' : 'Balanced');
  const points = isPointsFormat(league.format);
  const setW = (g, k, v) => setWeights(w => ({ ...w, [g]: { ...w[g], [k]: v } }));
  const on = g => Object.entries(league[g]).filter(([, v]) => v).map(([k]) => k);
  const sum = g => Object.values(weights[g]).reduce((a, b) => a + b, 0);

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

      <Section title="Roster spots" aside={<p>Used by Your diamond and Best at your open spots. Extra picks go to the bench.</p>}>
        <ul className="roster-grid">
          {SLOT_ORDER.map(s => (
            <li key={s}>
              <label>
                <span>{s}</span>
                <input type="number" min="0" max="10" inputMode="numeric" className="num" value={league.roster[s]}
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

      <Section title="Scoring weights" aside={
        <>
          <p>How much each stat counts toward a player's score. Changed values show in green.</p>
          <p className="num">Hitters {pct(sum('hit'))} · SP {pct(sum('sp'))} · RP {pct(sum('rp'))}</p>
        </>}>
        <div className="weights">
          <div>
            <h3>Hitters</h3>
            {[['wOBA', 'wOBA'], ['HR', 'HR'], ['R', 'R'], ['RBI', 'RBI'], ['SB', 'SB'], ['OBP', 'OBP']].map(([k, l]) => (
              <Slider key={k} label={l} value={weights.hit[k]} format={pct} isDefault={weights.hit[k] === DEFAULT_WEIGHTS.hit[k]} onChange={v => setW('hit', k, v)} />
            ))}
          </div>
          <div>
            <h3>Starting pitchers</h3>
            {[['SO', 'K'], ['ERA', 'ERA'], ['WHIP', 'WHIP'], ['QS', 'QS'], ['FIP', 'FIP']].map(([k, l]) => (
              <Slider key={k} label={l} value={weights.sp[k]} format={pct} isDefault={weights.sp[k] === DEFAULT_WEIGHTS.sp[k]} onChange={v => setW('sp', k, v)} />
            ))}
            <Slider label="SP scale in Overall" value={weights.scale.sp} min={0.5} max={1.5} step={0.05} format={times}
              isDefault={weights.scale.sp === DEFAULT_WEIGHTS.scale.sp} onChange={v => setW('scale', 'sp', v)} />
          </div>
          <div>
            <h3>Relief pitchers</h3>
            {[['SO', 'K'], ['ERA', 'ERA'], ['WHIP', 'WHIP'], ['svH', 'SV+H']].map(([k, l]) => (
              <Slider key={k} label={l} value={weights.rp[k]} format={pct} isDefault={weights.rp[k] === DEFAULT_WEIGHTS.rp[k]} onChange={v => setW('rp', k, v)} />
            ))}
            <Slider label="RP scale in Overall" value={weights.scale.rp} min={0.2} max={1} step={0.05} format={times}
              isDefault={weights.scale.rp === DEFAULT_WEIGHTS.scale.rp} onChange={v => setW('scale', 'rp', v)} />
          </div>
        </div>
        <button type="button" className="btn" onClick={() => setWeights(DEFAULT_WEIGHTS)}>Reset weights</button>
      </Section>

      <Section title="How scores work">
        <div className="prose">
          <p>Each player's score is a weighted sum of z-scores: how many standard deviations his projection sits above or below the average player in his pool. Hitters, starting pitchers (5+ projected starts) and relievers are three separate pools.</p>
          <p>For the Overall rank, pitcher scores are multiplied by the SP and RP scales above (relievers 0.55× by default, since they help fewer categories). Scores come from the Steamer projections only; there is no expert-ranking blend.</p>
          <p>Steamer doesn't project xwOBA, so wOBA stands in for it. A tier break on the board marks a score drop at least three times the usual gap between players at that depth, so tiers stay meaningful deep into the draft.</p>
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
