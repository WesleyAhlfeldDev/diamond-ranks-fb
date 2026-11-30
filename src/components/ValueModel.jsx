import { useId, useState } from 'react';
import { PRESETS, SEASON_WEIGHTS, STATS, presetOf } from '../lib/value.js';

// Settings → Player value: which stats count, how much, and how many past
// seasons the track record uses. Weights are relative; each row shows its
// share of the pool's total so the mix is readable at a glance.
const POOLS = [
  { id: 'hit', stats: 'hit', label: 'Hitters' },
  { id: 'sp', stats: 'pit', label: 'Starting pitchers' },
  { id: 'rp', stats: 'pit', label: 'Relief pitchers' },
];
const MAX_W = 40;

function StatRow({ stat, weight, total, onChange, disabled }) {
  const id = useId();
  const on = weight > 0;
  const share = on && total ? Math.round((weight / total) * 100) : 0;
  return (
    <li className={`stat-row${on ? ' on' : ''}${disabled ? ' off' : ''}`}>
      <label className="check" htmlFor={id}>
        <input id={id} type="checkbox" checked={on} disabled={disabled}
          onChange={e => onChange(e.target.checked ? 10 : 0)} />
        <span title={stat.note}>{stat.label}</span>
      </label>
      {on && !disabled ? (
        <>
          <input type="range" min={1} max={MAX_W} step={1} value={weight} aria-label={`${stat.label} weight`}
            aria-valuetext={`${share}% of the total`} style={{ '--fill': `${((weight - 1) / (MAX_W - 1)) * 100}%` }}
            onChange={e => onChange(parseInt(e.target.value, 10))} />
          <output className="num">{share}%</output>
        </>
      ) : <span className="stat-note">{stat.note || ''}</span>}
    </li>
  );
}

export default function ValueModel({ value, setValue, historyInfo, historyError }) {
  const [pool, setPool] = useState('hit');
  const P = POOLS.find(p => p.id === pool);
  const weights = value[pool];
  const preset = presetOf(value);
  const histOff = !historyInfo || value.seasons === 0;
  const counted = Object.entries(weights).filter(([k, w]) => w > 0 && (k.startsWith('p:') || !histOff));
  const total = counted.reduce((a, [, w]) => a + w, 0);
  const projShare = total ? Math.round((counted.filter(([k]) => k.startsWith('p:')).reduce((a, [, w]) => a + w, 0) / total) * 100) : 0;

  const setW = (statId, w) => setValue(v => ({ ...v, [pool]: { ...v[pool], [statId]: w } }));
  const applyPreset = key => setValue(v => ({ ...v, preset: key, hit: { ...PRESETS[key].hit }, sp: { ...PRESETS[key].sp }, rp: { ...PRESETS[key].rp } }));
  const yrs = historyInfo?.seasons || [];

  const list = src => STATS[P.stats].filter(s => s.src === src);
  return (
    <div className="value-model">
      <fieldset>
        <legend>Starting point</legend>
        <div className="choice-row">
          {Object.entries(PRESETS).map(([key, p]) => (
            <label key={key} className="choice">
              <input type="radio" name="preset" checked={preset === key} onChange={() => applyPreset(key)} />
              <span>{p.label}</span>
            </label>
          ))}
          {preset === 'custom' && <span className="choice custom-tag"><span>Custom</span></span>}
        </div>
        <p className="small-note muted">{preset === 'custom' ? 'Your own mix. Pick a starting point above to reset every pool.' : PRESETS[preset].note}</p>
      </fieldset>

      <fieldset>
        <legend>Seasons back for track record</legend>
        <div className="choice-row">
          {[0, 1, 2, 3, 4, 5].map(nn => (
            <label key={nn} className="choice num">
              <input type="radio" name="seasons" checked={value.seasons === nn} disabled={!historyInfo && nn > 0}
                onChange={() => setValue(v => ({ ...v, seasons: nn }))} />
              <span>{nn}</span>
            </label>
          ))}
        </div>
        <p className="small-note muted">
          {historyError ? `Past seasons couldn't load (${historyError.message}), so the board uses projections only.`
            : value.seasons === 0 ? 'Off: track-record stats are ignored and the board uses 2027 projections only.'
              : <>The most recent season counts most: {yrs.slice(0, value.seasons).map((y, i) => <span key={y}>{i > 0 && ", "}<span className="num season-w">{y} ×{SEASON_WEIGHTS[i].toFixed(1)}</span></span>)}. Each season is also weighted by playing time, and every stat is pulled toward league average until the sample is big enough to trust.</>}
        </p>
      </fieldset>

      <div className="tabs pool-tabs" role="group" aria-label="Player pool">
        {POOLS.map(p => (
          <button key={p.id} type="button" className="tab" aria-pressed={pool === p.id} onClick={() => setPool(p.id)}>{p.label}</button>
        ))}
      </div>

      <p className="mix num">
        {total ? <>{projShare}% projection · {100 - projShare}% track record</> : 'No stats chosen: every player in this pool scores 0.'}
      </p>

      <div className="stat-cols">
        <div>
          <h3>2027 projection <span className="muted">Steamer</span></h3>
          <ul className="stat-list">
            {list('proj').map(s => <StatRow key={s.id} stat={s} weight={weights[s.id] || 0} total={total} onChange={w => setW(s.id, w)} />)}
          </ul>
        </div>
        <div>
          <h3>Track record <span className="muted">{histOff ? 'off' : `last ${value.seasons} ${value.seasons === 1 ? 'season' : 'seasons'}, Statcast`}</span></h3>
          <ul className="stat-list">
            {list('hist').map(s => <StatRow key={s.id} stat={s} weight={weights[s.id] || 0} total={total} disabled={histOff} onChange={w => setW(s.id, w)} />)}
          </ul>
        </div>
      </div>

      {pool !== 'hit' && (
        <div className="scale-row">
          <label htmlFor={`scale-${pool}`}>{pool === 'sp' ? 'SP' : 'RP'} scale in Overall</label>
          <input id={`scale-${pool}`} type="range" min={pool === 'sp' ? 0.5 : 0.2} max={pool === 'sp' ? 1.5 : 1} step={0.05}
            value={value.scale[pool]} style={{ '--fill': `${((value.scale[pool] - (pool === 'sp' ? 0.5 : 0.2)) / (pool === 'sp' ? 1 : 0.8)) * 100}%` }}
            onChange={e => setValue(v => ({ ...v, scale: { ...v.scale, [pool]: parseFloat(e.target.value) } }))} />
          <output className="num">{value.scale[pool].toFixed(2)}×</output>
        </div>
      )}
    </div>
  );
}
