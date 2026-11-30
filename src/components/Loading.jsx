// The board's own layout with grey bars where the data will land, so nothing
// shifts when it arrives. A failed load says so in place, with Retry.
export default function Loading({ error, retry }) {
  return (
    <div className="board">
      <div className="board-main">
        <header className="title-row">
          <div>
            <h1 tabIndex={-1}>Draft board</h1>
            {error ? (
              <p className="subline" role="alert">
                Couldn't load the 2027 projections ({error.message}).{' '}
                <button type="button" className="btn-text" onClick={retry}>Retry</button>
              </p>
            ) : (
              <p className="subline">Loading 2027 Steamer projections for 1,128 players, ranked for your league…</p>
            )}
          </div>
        </header>
        <div className="table-wrap skeleton" aria-hidden="true">
          {Array.from({ length: 12 }, (_, i) => (
            <div className="skeleton-row" key={i}><span /><span /><span /><span /></div>
          ))}
        </div>
      </div>
      <div className="panel-col skeleton" aria-hidden="true">
        <div className="card" style={{ blockSize: 150 }} />
        <div className="card" style={{ blockSize: 300 }} />
      </div>
    </div>
  );
}
