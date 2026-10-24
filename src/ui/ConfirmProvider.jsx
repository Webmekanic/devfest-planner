import { createContext, useCallback, useContext, useState } from 'react';

// requestConfirm({ title, lines, total, note, confirmLabel, byAgent, danger, signal }) → Promise<boolean>
// The same dialog serves human clicks and agent tool calls, so both paths get
// the same safeguard. If the tool call is cancelled, the dialog closes as "no".
const ConfirmContext = createContext(null);

export function ConfirmProvider({ children }) {
  const [request, setRequest] = useState(null);

  const requestConfirm = useCallback((options) => new Promise((resolve) => {
    const entry = { ...options, resolve };
    setRequest((previous) => {
      previous?.resolve(false); // one question at a time
      return entry;
    });
    options.signal?.addEventListener('abort', () => {
      resolve(false);
      setRequest((current) => (current === entry ? null : current));
    }, { once: true });
  }), []);

  const answer = (value) => {
    request.resolve(value);
    setRequest(null);
  };

  return (
    <ConfirmContext.Provider value={requestConfirm}>
      {children}
      {request && (
        <div className="modal-backdrop">
          <div className={`modal ${request.byAgent ? 'is-agent' : ''}`} role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
            {request.byAgent && <p className="pill pill-agent">Requested by an AI agent</p>}
            <h2 id="confirm-title">{request.title}</h2>
            {request.body && <p>{request.body}</p>}
            {request.lines && (
              <dl className="modal-lines">
                {request.lines.map(([k, v]) => (
                  <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
                ))}
                {request.total && <div className="modal-total"><dt>Total</dt><dd>{request.total}</dd></div>}
              </dl>
            )}
            {request.note && <p className="hint">{request.note}</p>}
            <div className="modal-actions">
              <button type="button" className="btn" onClick={() => answer(false)}>
                {request.danger ? 'Keep it' : 'Not now'}
              </button>
              <button
                type="button"
                className={request.danger ? 'btn btn-danger' : 'btn btn-primary'}
                onClick={() => answer(true)}
                autoFocus
              >
                {request.confirmLabel ?? 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

export const useConfirm = () => useContext(ConfirmContext);
