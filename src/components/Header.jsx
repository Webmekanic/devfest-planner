import { api } from '../api.js';
import { entryPointName } from '../webmcp/modelContext.js';

export function Header({ user, mode, onMode, xray, onXray }) {
  const entry = entryPointName();
  return (
    <header className="header">
      <a className="brand" href="#top">
        <span className="logo" aria-hidden="true">{'{ }'}</span>
        <span>
          <strong>Toolcall Conf</strong>
          <small>2026 · Planner</small>
        </span>
      </a>

      <nav className="nav" aria-label="Sections">
        <a href="#tickets">Tickets</a>
        <a href="#agenda">Agenda</a>
        <a href="#account">My account</a>
      </nav>

      <div className="header-controls">
        <span className={`pill ${entry === 'simulated' ? 'pill-warn' : 'pill-ok'}`} title="Where tools are registered">
          {entry === 'simulated' ? 'WebMCP off: turn on the Chrome flag' : `WebMCP · ${entry}`}
        </span>

        <div className="segmented" role="group" aria-label="How search and checkout are exposed to agents">
          {['imperative', 'declarative'].map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => onMode(m)}>
              {m === 'imperative' ? 'registerTool()' : '<form toolname>'}
            </button>
          ))}
        </div>

        <button type="button" className="btn btn-ghost" aria-pressed={xray} onClick={onXray}>
          {xray ? 'Hide x-ray' : 'Show x-ray'}
        </button>

        {user ? (
          <button type="button" className="btn btn-ghost" onClick={() => api.signOut()}>
            Sign out {user.name.split(' ')[0]}
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => api.signIn()}>
            Sign in as Ada (test user)
          </button>
        )}
      </div>
    </header>
  );
}
