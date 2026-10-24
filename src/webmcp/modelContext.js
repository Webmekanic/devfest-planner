// Finds the WebMCP entry point.
//   - Current drafts (and Chrome 150+):   document.modelContext
//   - Chrome 149 and older builds:        navigator.modelContext
//   - Neither (flag off / other browser): an in-page shim, so the demo UI and
//     the Tool Inspector still work. The shim is NOT visible to real agents.
let shim;

export function getModelContext() {
  return document.modelContext ?? navigator.modelContext ?? (shim ??= createShim());
}

export function entryPointName() {
  if (document.modelContext) return 'document.modelContext';
  if (navigator.modelContext) return 'navigator.modelContext';
  return 'simulated';
}

function createShim() {
  const tools = new Map();
  const events = new EventTarget();
  const changed = () => events.dispatchEvent(new Event('toolchange'));

  return {
    simulated: true,
    registerTool(tool, { signal } = {}) {
      if (signal?.aborted) return;
      if (tools.has(tool.name)) {
        throw new DOMException(`A tool named "${tool.name}" is already registered.`, 'InvalidStateError');
      }
      tools.set(tool.name, tool);
      changed();
      signal?.addEventListener('abort', () => {
        if (tools.get(tool.name) === tool) {
          tools.delete(tool.name);
          changed();
        }
      }, { once: true });
    },
    unregisterTool(name) {
      if (tools.delete(name)) changed();
    },
    async getTools() {
      return [...tools.values()]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(({ execute, ...descriptor }) => ({ title: '', ...descriptor, origin: location.origin }));
    },
    async executeTool(tool, input = {}, { signal } = {}) {
      const name = typeof tool === 'string' ? tool : tool.name;
      const target = tools.get(name);
      if (!target) throw new DOMException(`No tool named "${name}".`, 'NotFoundError');
      const args = typeof input === 'string' ? JSON.parse(input) : input;
      return target.execute(args, { signal: signal ?? new AbortController().signal });
    },
    addEventListener: (...args) => events.addEventListener(...args),
    removeEventListener: (...args) => events.removeEventListener(...args),
  };
}
