import { useMemo } from 'react';
import { signed } from '../lib/scoring.js';
import { bestForOpenSlots, draftPosition, fillRoster } from '../lib/draft.js';

const lastName = name => {
  const parts = name.replace(/\s+(Jr\.|Sr\.|II|III|IV)$/, '').split(' ');
  return parts[parts.length - 1];
};

// Positions on the infield diagram (viewBox 300 × 230).
const INFIELD = {
  C: [150, 212], '1B': [228, 140], '2B': [190, 96], SS: [110, 96], '3B': [72, 140],
};

function Diamond({ slots, roster }) {
  const ofCount = Math.min(roster.OF || 0, 5);
  // Outfield spots spread along an arc.
  const of = Array.from({ length: ofCount }, (_, i) => {
    const t = ofCount === 1 ? 0.5 : i / (ofCount - 1);
    const angle = Math.PI * (0.82 - 0.64 * t);
    return [150 + Math.cos(angle) * 128, 168 - Math.sin(angle) * 150];
  });
  const spot = (label, p, [x, y], key) => (
    <g key={key} className={p ? 'spot filled' : 'spot'}>
      <text x={x} y={y - 9} textAnchor="middle" className="spot-pos">{label}</text>
      <text x={x} y={y + 7} textAnchor="middle" className="spot-name">{p ? lastName(p.Name) : 'Open'}</text>
    </g>
  );
  return (
    <svg viewBox="0 0 300 230" className="diamond" role="img"
      aria-label={`Infield and outfield: ${['C', '1B', '2B', 'SS', '3B'].map(s => `${s} ${slots[s][0]?.Name || 'open'}`).join(', ')}, outfield ${slots.OF.map(p => p.Name).join(', ') || 'open'}`}>
      <path d="M150 196 L220 126 L150 56 L80 126 Z" className="field" />
      {['C', '1B', '2B', 'SS', '3B'].filter(s => roster[s] > 0).map(s => spot(s, slots[s][0], INFIELD[s], s))}
      {of.map((xy, i) => spot('OF', slots.OF[i], xy, `of${i}`))}
    </svg>
  );
}

export default function DraftPanel({ players, available, league, draft }) {
  const { drafted, pickOrder, mark, undoLast } = draft;
  const byKey = useMemo(() => new Map(players.map(p => [p._key, p])), [players]);
  const mine = pickOrder.filter(k => drafted[k] === 'mine').map(k => byKey.get(k)).filter(Boolean);
  const { slots, bench } = fillRoster(mine, league.roster);
  const pos = draftPosition(pickOrder.length, league.teams);
  const last = byKey.get(pickOrder[pickOrder.length - 1]);
  const others = pickOrder.length - mine.length;
  const needs = bestForOpenSlots(available, slots, league.roster);
  const count = s => `${slots[s].length}/${league.roster[s] || 0}`;

  return (
    <aside className="panel-col" aria-label="Your draft">
      <section className="card">
        <h2 className="card-title">Draft</h2>
        <dl className="draft-figs">
          <div><dt>Next pick</dt><dd className="num lead">{pos.next}</dd></div>
          <div><dt>Round</dt><dd className="num">{pos.round} <span className="muted">pick {pos.inRound}/{league.teams}</span></dd></div>
          <div><dt>Yours</dt><dd className="num">{mine.length}</dd></div>
          <div><dt>Others</dt><dd className="num">{others}</dd></div>
        </dl>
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
        <h2 className="card-title">Your diamond</h2>
        <Diamond slots={slots} roster={league.roster} />
        <ul className="slot-counts num">
          <li><span>UTIL</span> {count('UTIL')}</li>
          <li><span>SP</span> {count('SP')}</li>
          <li><span>RP</span> {count('RP')}</li>
          <li><span>Bench</span> {bench.length}</li>
        </ul>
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
                    <span className="need-name">{player.Name}</span>
                    <span className="num need-score">{signed(player._overall)}</span>
                    <button type="button" className="row-btn mine" onClick={() => mark(player._key, 'mine')}
                      aria-label={`Draft ${player.Name} to my team`}>Mine</button>
                  </>
                ) : <span className="muted">No one left</span>}
              </li>
            ))}
          </ul>
        ) : <p className="muted">Every roster spot is filled. Picks from here go to your bench.</p>}
      </section>
    </aside>
  );
}
