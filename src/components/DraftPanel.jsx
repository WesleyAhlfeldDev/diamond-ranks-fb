import { useMemo } from 'react';
import { bestForOpenSlots, draftPosition, fillRoster, myNextPick } from '../lib/draft.js';

const lastName = name => {
  const parts = name.replace(/\s+(Jr\.|Sr\.|II|III|IV)$/, '').split(' ');
  return parts[parts.length - 1];
};

// The field (viewBox 0 -40 300 290): home 150,200 · 1B 200,150 · 2B 150,100 · 3B 100,150.
// Every label sits off the base paths: C below home, 1B/3B outside their bags,
// 2B/SS beyond the infield, the outfield in an arc above. Each spot has a marker
// that fills in the accent when a pick lands there.
const SPOTS = {
  C: { mark: [150, 200], label: [150, 222] },
  '1B': { mark: [200, 150], label: [246, 146] },
  '3B': { mark: [100, 150], label: [54, 146] },
  '2B': { mark: [182, 112], label: [224, 96] },
  SS: { mark: [118, 112], label: [76, 96] },
};

function Spot({ label, player, mark, at, anchor = 'middle' }) {
  return (
    <g className={player ? 'spot filled' : 'spot'}>
      <circle cx={mark[0]} cy={mark[1]} r="5" className="spot-mark" />
      <text x={at[0]} y={at[1]} textAnchor={anchor} className="spot-pos">{label}</text>
      {player && <text x={at[0]} y={at[1] + 15} textAnchor={anchor} className="spot-name">{lastName(player.Name)}</text>}
    </g>
  );
}

function Diamond({ slots, roster }) {
  // Outfield spots along an arc behind the infield, left to right: LF, any-OF
  // spots and CF in the middle, RF on the right.
  const take = s => Array.from({ length: roster[s] || 0 }, (_, i) => ({ label: s, player: slots[s][i] }));
  const ofSpots = [...take('LF'), ...take('OF'), ...take('CF'), ...take('RF')].slice(0, 5);
  const ofCount = ofSpots.length;
  const of = ofSpots.map((o, i) => {
    const t = ofCount === 1 ? 0.5 : i / (ofCount - 1);
    const angle = Math.PI * (0.78 - 0.56 * t);
    const x = 150 + Math.cos(angle) * 115, y = 150 - Math.sin(angle) * 125;
    return { ...o, mark: [x, y], at: [x, y - 26] };
  });
  const infield = ['C', '1B', '2B', 'SS', '3B'].filter(s => roster[s] > 0);
  return (
    <svg viewBox="0 -40 300 290" className="diamond" role="img"
      aria-label={`Your roster on the field: ${infield.map(s => `${s} ${slots[s][0]?.Name || 'open'}`).join(', ')}, outfield ${ofSpots.filter(o => o.player).map(o => `${o.label} ${o.player.Name}`).join(', ') || 'open'}`}>
      <path d="M150 200 L200 150 L150 100 L100 150 Z" className="field" />
      {infield.map(s => <Spot key={s} label={s} player={slots[s][0]} mark={SPOTS[s].mark} at={SPOTS[s].label} />)}
      {of.map((o, i) => <Spot key={`of${i}`} label={o.label} player={o.player} mark={o.mark} at={o.at} />)}
    </svg>
  );
}

export default function DraftPanel({ players, available, league, draft }) {
  const { drafted, kept, pickOrder, mark, undoLast } = draft;
  const byKey = useMemo(() => new Map(players.map(p => [p._key, p])), [players]);
  // My keepers fill the roster first, then my picks in the order I made them.
  const keptMine = Object.keys(kept).filter(k => kept[k] === 'mine').map(k => byKey.get(k)).filter(Boolean);
  const pickedMine = pickOrder.filter(k => drafted[k] === 'mine').map(k => byKey.get(k)).filter(Boolean);
  const mine = [...keptMine, ...pickedMine];
  const { slots, bench } = fillRoster(mine, league.roster);
  // The pick number counts picks made at the draft, not keepers.
  const pos = draftPosition(pickOrder.length, league.teams);
  const last = byKey.get(pickOrder[pickOrder.length - 1]);
  const others = pickOrder.length - pickedMine.length;
  const needs = bestForOpenSlots(available, slots, league.roster);
  const count = s => `${slots[s].length}/${league.roster[s] || 0}`;
  const me = myNextPick(pickOrder.length, league.teams, league.draftSlot, league.snake);

  return (
    <aside className="panel-col" id="draft-panel" aria-label="Your draft">
      <section className={`card${me?.onClock ? ' on-clock' : ''}`}>
        <h2 className="card-title">Draft</h2>
        <dl className="draft-figs">
          <div><dt>Next pick</dt><dd className="num lead">{pos.next}</dd></div>
          <div><dt>Round</dt><dd className="num">{pos.round} <span className="muted">pick {pos.inRound}/{league.teams}</span></dd></div>
          <div><dt>Yours</dt><dd className="num">{pickedMine.length}{keptMine.length > 0 && <span className="muted"> +{new Set(keptMine.map(p => p.Name)).size} kept</span>}</dd></div>
          <div><dt>Others</dt><dd className="num">{others}</dd></div>
        </dl>
        {me ? (
          <p className="my-turn" role="status">
            {me.onClock
              ? <strong>You're on the clock.</strong>
              : <>You pick at <span className="num">{me.overall}</span>, <span className="num">{me.away}</span> {me.away === 1 ? 'pick' : 'picks'} away.</>}
          </p>
        ) : (
          <p className="my-turn muted">Set your draft slot in <a href="#/settings">Settings</a> to see when you're up.</p>
        )}
        {last ? (
          <p className="last-pick">
            Last: <strong>{last.Name}</strong> {drafted[last._key] === 'mine' ? '(yours)' : '(taken)'}
            <button type="button" className="btn-text" onClick={undoLast}>Undo</button>
          </p>
        ) : (
          <p className="last-pick muted">No picks yet. Mark each pick as it happens.</p>
        )}
      </section>

      <section className="card">
        <h2 className="card-title">Best at your open spots</h2>
        {needs.length ? (
          <ul className="needs">
            {needs.map(({ slot, need, player }) => (
              <li key={slot}>
                <span className="need-slot">{slot}{need > 1 && <span className="muted num"> ×{need}</span>}</span>
                {player ? (
                  <>
                    <span className="need-name" title={player.Name}>{player.Name}</span>
                    <span className="num need-score">{player._points}</span>
                    <button type="button" className="row-btn mine" onClick={() => mark(player._key, 'mine')}
                      aria-label={`Mine: draft ${player.Name} to my team`}>Mine</button>
                  </>
                ) : <span className="muted">No one left</span>}
              </li>
            ))}
          </ul>
        ) : <p className="muted">Every roster spot is filled. Picks from here go to your bench.</p>}
      </section>

      <section className="card">
        <h2 className="card-title">Your diamond</h2>
        <Diamond slots={slots} roster={league.roster} />
        <ul className="slot-counts num">
          <li><span>UTIL</span> {count('UTIL')}</li>
          <li><span>SP</span> {count('SP')}</li>
          <li><span>RP</span> {count('RP')}</li>
          <li><span>Bench</span> {bench.length}</li>
        </ul>
      </section>
    </aside>
  );
}
