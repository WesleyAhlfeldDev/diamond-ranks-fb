import { useEffect, useRef } from 'react';
import { CloseIcon } from './Icons.jsx';

// One toast at a time, in a fixed notifications region. Auto-dismisses after
// 6s, but not while focus is inside it. The text is announced through a live
// region that is always in the page. Undo is also on the draft panel, so
// nothing here is the only way to do something.
const canNotify = typeof document !== 'undefined' && typeof document.ariaNotify === 'function';

export default function Toast({ toast, onClose }) {
  const ref = useRef(null);
  const said = toast ? toast.message + (toast.undo ? ' Undo available.' : '') : '';

  useEffect(() => {
    if (!toast) return;
    if (canNotify) document.ariaNotify(said);
    const t = setInterval(() => {
      if (!ref.current?.contains(document.activeElement)) { clearInterval(t); onClose(); }
    }, 6000);
    return () => clearInterval(t);
  }, [toast, said, onClose]);

  return (
    <div className="toasts" role="region" aria-label="Notifications">
      <p className="sr-only" aria-live="polite">{canNotify ? '' : said}</p>
      {toast && (
        <div className="toast" ref={ref} key={toast.id}>
          <span>{toast.message}</span>
          {toast.undo && (
            <button type="button" className="btn-text" onClick={() => { toast.undo(); onClose(); }}>Undo</button>
          )}
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Dismiss"><CloseIcon /></button>
        </div>
      )}
    </div>
  );
}
