import { useAgentLog } from '../webmcp/AgentLog.jsx';

// A small banner while any tool call is running, so the room sees "the agent is doing this".
export function AgentToast() {
  const { entries } = useAgentLog();
  const running = entries.filter((e) => e.status === 'running');
  if (running.length === 0) return null;
  return (
    <div className="agent-toast" role="status" aria-live="polite">
      <span className="agent-dot" aria-hidden="true" />
      AI agent is calling <code>{running[0].name}</code>
    </div>
  );
}
