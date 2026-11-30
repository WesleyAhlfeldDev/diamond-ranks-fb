import { useId, useMemo, useState } from 'react';

// Pre-draft rosters: paste one name per line (or comma-separated), as copied
// from a league site. Names match loosely: accents, "Jr.", punctuation and case
// are ignored. A two-way name (Ohtani) marks both his hitter and pitcher rows.
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/\b(jr|sr|ii|iii|iv)\b\.?/g, '').replace(/[^a-z]/g, '');
// People, not rows: a two-way player is one keeper.
const people = (map, owner) => new Set(Object.keys(map).filter(k => map[k] === owner).map(k => k.split('|')[0])).size;
const split = text => text.split(/[\n,;]+/).map(s => s.replace(/^\s*\d+[.)]\s*/, '').trim()).filter(Boolean);

export default function Keepers({ players, rostered, setRostered }) {
  const byName = useMemo(() => {
    const m = new Map();
    for (const p of players) {
      const k = norm(p.Name);
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(p._key);
    }
    return m;
  }, [players]);
  const listOf = owner => players.filter(p => rostered[p._key] === owner).map(p => p.Name);
  const [mine, setMine] = useState(() => [...new Set(listOf('mine'))].join('\n'));
  const [others, setOthers] = useState(() => [...new Set(listOf('other'))].join('\n'));
  const [result, setResult] = useState(null);
  const ids = { mine: useId(), others: useId(), result: useId() };

  const apply = () => {
    const next = {};
    const missed = [];
    for (const [text, owner] of [[others, 'other'], [mine, 'mine']]) {
      for (const name of split(text)) {
        const keys = byName.get(norm(name));
        if (!keys) { missed.push(name); continue; }
        for (const k of keys) next[k] = owner;
      }
    }
    setRostered(next);
    setResult({ mine: people(next, 'mine'), others: people(next, 'other'), missed });
  };

  return (
    <div className="keepers">
      <div className="keepers-lists">
        <label htmlFor={ids.mine}>On my team</label>
        <textarea id={ids.mine} rows={6} value={mine} onChange={e => setMine(e.target.value)}
          placeholder={'Juan Soto\nPaul Skenes'} spellCheck={false} />
        <label htmlFor={ids.others}>On other teams</label>
        <textarea id={ids.others} rows={6} value={others} onChange={e => setOthers(e.target.value)}
          placeholder="One name per line, or comma-separated" spellCheck={false} />
      </div>
      <div className="keepers-actions">
        <button type="button" className="btn" onClick={apply} aria-describedby={ids.result}>Apply keepers</button>
        <button type="button" className="btn" disabled={!Object.keys(rostered).length}
          onClick={() => { setRostered({}); setMine(''); setOthers(''); setResult(null); }}>Clear keepers</button>
      </div>
      <p id={ids.result} className="keepers-result" role="status">
        {result ? (
          <>
            {result.mine} on your team and {result.others} on other teams are off the board.
            {result.missed.length > 0 && <> Not found: <strong>{result.missed.join(', ')}</strong>. Check the spelling, or they may have no 2027 projection.</>}
          </>
        ) : Object.keys(rostered).length
          ? `${people(rostered, 'mine')} on your team and ${people(rostered, 'other')} on other teams are off the board.`
          : 'No keepers yet. Kept players leave the board but don\'t count as picks.'}
      </p>
    </div>
  );
}
