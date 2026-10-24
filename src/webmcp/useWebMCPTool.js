import { useEffect, useRef } from 'react';
import { getModelContext } from './modelContext.js';
import { useAgentLog } from './AgentLog.jsx';

/**
 * Registers a WebMCP tool for as long as the component is mounted and `enabled` is true.
 *
 *   useWebMCPTool({ name, description, inputSchema, annotations, execute }, { enabled })
 *
 * - The tool is registered with an AbortSignal; aborting it unregisters the tool.
 * - `execute` always sees the latest props/state (we call it through a ref),
 *   so the tool does not need re-registering on every render.
 * - Every call is written to the on-screen Agent activity log.
 */
export function useWebMCPTool(definition, { enabled = true } = {}) {
  const latest = useRef(definition);
  latest.current = definition;
  const { log } = useAgentLog();

  useEffect(() => {
    if (!enabled) return undefined;
    const mc = getModelContext();
    const controller = new AbortController();
    const { execute, ...descriptor } = latest.current;

    const tool = {
      ...descriptor,
      async execute(input, context) {
        const entry = log.start(descriptor.name, input);
        try {
          const result = await latest.current.execute(input ?? {}, context ?? {});
          log.finish(entry, result);
          return result;
        } catch (error) {
          log.fail(entry, error);
          // Tell the agent what happened instead of failing silently.
          if (error?.name === 'AbortError') return 'The call was cancelled.';
          return `Unexpected error in ${descriptor.name}: ${error?.message ?? error}. It is safe to retry once.`;
        }
      },
    };

    const warn = (error) => console.warn(`[WebMCP] Could not register ${tool.name}:`, error);
    try {
      // Register synchronously so a fast unmount can't leave the tool behind.
      Promise.resolve(mc.registerTool(tool, { signal: controller.signal })).catch(warn);
    } catch (error) {
      warn(error);
    }

    return () => {
      controller.abort();
      // Very early builds ignored the signal and only had unregisterTool(name).
      if (!mc.simulated && typeof mc.unregisterTool === 'function') {
        try { mc.unregisterTool(tool.name); } catch { /* already gone */ }
      }
    };
  }, [enabled, definition.name, definition.description, log]);
}
