import { createContext, useContext, useMemo, useState } from 'react';

// Records every tool execution so the audience can watch the agent work.
const AgentLogContext = createContext(null);
let seq = 0;

export function AgentLogProvider({ children }) {
  const [entries, setEntries] = useState([]);

  const log = useMemo(() => ({
    start(name, input) {
      const id = ++seq;
      setEntries((e) => [{ id, name, input, status: 'running', at: new Date() }, ...e].slice(0, 40));
      return id;
    },
    finish(id, result) {
      setEntries((e) => e.map((x) => (x.id === id ? { ...x, status: 'done', result } : x)));
    },
    fail(id, error) {
      setEntries((e) => e.map((x) => (x.id === id ? { ...x, status: 'error', result: String(error?.message ?? error) } : x)));
    },
    clear() {
      setEntries([]);
    },
  }), []);

  const value = useMemo(() => ({ entries, log }), [entries, log]);
  return <AgentLogContext.Provider value={value}>{children}</AgentLogContext.Provider>;
}

export const useAgentLog = () => useContext(AgentLogContext);
