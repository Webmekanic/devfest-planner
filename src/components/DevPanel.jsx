import { useCallback, useEffect, useState } from 'react';
import { useAgentLog } from '../webmcp/AgentLog.jsx';
import { getModelContext } from '../webmcp/modelContext.js';

// The "x-ray" panel for the audience: what the agent called, which tools
// exist right now, and what the server saw.
export function DevPanel({ audit, user, onReset }) {
  const [tab, setTab] = useState('activity');
  return (
    <aside className="devpanel" aria-label="Developer x-ray panel">
      <div className="devpanel-head">
        <strong>X-ray</strong>
        <span className="hint">what the page and the server see</span>
        <button type="button" className="btn btn-small" onClick={onReset}>Reset demo</button>
      </div>
      <div className="tabs" role="tablist">
        {[
          ['activity', 'Agent activity'],
          ['tools', 'Tool inspector'],
          ['server', 'Server log'],
        ].map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'activity' && <Activity />}
      {tab === 'tools' && <ToolInspector user={user} />}
      {tab === 'server' && <ServerLog audit={audit} />}
    </aside>
  );
}

const pretty = (value) => {
  if (typeof value !== 'string') return JSON.stringify(value, null, 2);
  try { return JSON.stringify(JSON.parse(value), null, 2); } catch { return value; }
};

function Activity() {
  const { entries } = useAgentLog();
  if (entries.length === 0) {
    return <p className="hint pad">No tool calls yet. Ask your agent: “Buy me a ticket for today’s event.”</p>;
  }
  return (
    <ol className="log">
      {entries.map((e) => (
        <li key={e.id} className={`log-entry is-${e.status}`}>
          <div className="log-head">
            <code>{e.name}</code>
            <span className="log-status">{e.status === 'running' ? 'running…' : e.status}</span>
            <time>{e.at.toLocaleTimeString()}</time>
          </div>
          <pre className="log-io"><span>input</span>{pretty(e.input ?? {})}</pre>
          {e.result !== undefined && <pre className="log-io"><span>output</span>{pretty(e.result)}</pre>}
        </li>
      ))}
    </ol>
  );
}

function exampleInput(schema) {
  const parsed = typeof schema === 'string' ? JSON.parse(schema) : schema ?? {};
  const example = {};
  for (const name of parsed.required ?? []) {
    const prop = parsed.properties?.[name] ?? {};
    example[name] = prop.enum?.[0] ?? (name === 'sessionId' ? 'ws-14' : name === 'bookingId' ? 'b-381' : '');
  }
  if (parsed.properties?.query && !parsed.required?.includes('query')) example.query = 'WebMCP';
  return JSON.stringify(example, null, 2);
}

function ToolInspector({ user }) {
  const [tools, setTools] = useState([]);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    const mc = getModelContext();
    if (typeof mc.getTools !== 'function') {
      setError('This browser build does not expose getTools(). Update Chrome or use an agent extension.');
      return;
    }
    try {
      setTools(await mc.getTools());
      setError('');
    } catch (e) {
      setError(String(e?.message ?? e));
    }
  }, []);

  useEffect(() => {
    const mc = getModelContext();
    refresh();
    const t = setTimeout(refresh, 300); // pick up tools registered in the same tick
    mc.addEventListener?.('toolchange', refresh);
    return () => {
      clearTimeout(t);
      mc.removeEventListener?.('toolchange', refresh);
    };
  }, [refresh, user]);

  return (
    <div className="inspector">
      <div className="inspector-head">
        <p className="hint">{tools.length} tool{tools.length === 1 ? '' : 's'} on this page (same list as the Model Context Tool Inspector).</p>
        <button type="button" className="btn btn-small" onClick={refresh}>Refresh</button>
      </div>
      {error && <p className="hint warn">{error}</p>}
      {tools.map((tool) => <ToolCard key={tool.name} tool={tool} />)}
    </div>
  );
}

function ToolCard({ tool }) {
  const [input, setInput] = useState(() => exampleInput(tool.inputSchema));
  const [output, setOutput] = useState(null);
  const [busy, setBusy] = useState(false);
  const hints = Object.entries(tool.annotations ?? {}).filter(([, v]) => v === true).map(([k]) => k);

  async function run() {
    setBusy(true);
    try {
      const args = JSON.parse(input || '{}');
      const result = await getModelContext().executeTool(tool, args);
      setOutput(result ?? '(null: the tool navigated)');
    } catch (e) {
      setOutput(`Error: ${e?.message ?? e}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="tool">
      <summary>
        <code>{tool.name}</code>
        {hints.map((h) => <span key={h} className="pill pill-hint">{h.replace('Hint', '')}</span>)}
      </summary>
      <p className="tool-desc">{tool.description}</p>
      <pre className="log-io"><span>inputSchema</span>{pretty(tool.inputSchema)}</pre>
      <label className="tool-input">
        Input (JSON)
        <textarea rows={3} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} />
      </label>
      <button type="button" className="btn btn-small btn-primary" onClick={run} disabled={busy}>
        {busy ? 'Running…' : 'executeTool()'}
      </button>
      {output !== null && <pre className="log-io"><span>result</span>{pretty(output)}</pre>}
    </details>
  );
}

function ServerLog({ audit }) {
  return (
    <ol className="log">
      {audit.map((a, i) => (
        <li key={`${a.at.getTime()}-${i}`} className="server-entry">
          <span className={`pill ${a.via === 'agent' ? 'pill-agent' : 'pill-human'}`}>{a.via}</span>
          <code>{a.request}</code>
          <span className={`status s${String(a.status)[0]}`}>{a.status}</span>
          {a.detail && <span className="server-detail">{a.detail}</span>}
        </li>
      ))}
    </ol>
  );
}
