import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { api } from './api.js';
import { DEMO_WALLET, formatMoney } from './config.js';
import { ticketTitle } from './data/tickets.js';
import { useConfirm } from './ui/ConfirmProvider.jsx';
import { useAgentLog } from './webmcp/AgentLog.jsx';
import { useConferenceTools } from './tools/useConferenceTools.js';
import { Header } from './components/Header.jsx';
import { Hero } from './components/Hero.jsx';
import { TicketsSection } from './components/TicketsSection.jsx';
import { AgendaSection } from './components/AgendaSection.jsx';
import { AccountSection } from './components/AccountSection.jsx';
import { DevPanel } from './components/DevPanel.jsx';
import { AgentToast } from './components/AgentToast.jsx';

const EMPTY = { query: '', date: '', type: '' };
const sleep = (ms, signal) => new Promise((resolve, reject) => {
  const t = setTimeout(resolve, ms);
  signal?.addEventListener('abort', () => { clearTimeout(t); reject(new DOMException('Cancelled', 'AbortError')); }, { once: true });
});

export default function App() {
  const state = useSyncExternalStore(api.subscribe, api.getSnapshot);
  const requestConfirm = useConfirm();
  const { log } = useAgentLog();

  const [mode, setMode] = useState('imperative'); // or 'declarative'
  const [xray, setXray] = useState(true);
  const [glow, setGlow] = useState(null); // what the agent just touched
  const glowTimer = useRef();

  // Agenda
  const [filters, setFilters] = useState(EMPTY);
  const [formKey, setFormKey] = useState(0);
  const [resultIds, setResultIds] = useState([]);
  const [selectedId, setSelectedId] = useState(null);

  // Tickets
  const [draft, setDraft] = useState({ typeId: 'day-1', quantity: 1, rev: 0 });
  const [lastOrder, setLastOrder] = useState(null);

  /** Scrolls to a section and highlights what the agent is working on. */
  const flash = useCallback((key, sectionId) => {
    setGlow(key);
    clearTimeout(glowTimer.current);
    glowTimer.current = setTimeout(() => setGlow(null), 4500);
    if (sectionId) document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  // One search path for human clicks, the declarative form and the imperative tool.
  const search = useCallback(async (next, { signal, via = 'human', fromForm = false } = {}) => {
    setFilters(next);
    if (!fromForm) setFormKey((k) => k + 1); // show what the tool searched in the visible form
    if (via === 'agent') flash('agenda', 'agenda');
    const res = await api.search(next, { signal, via });
    if (res.ok) setResultIds(res.data.map((s) => s.id));
    return res;
  }, [flash]);

  const openSession = useCallback((id, { via = 'human' } = {}) => {
    setSelectedId(id);
    if (via === 'agent') flash(`session:${id}`, 'agenda');
  }, [flash]);

  // One checkout path for the Pay button, the declarative form and the buy_ticket tool.
  const checkout = useCallback(async ({ typeId, quantity, via = 'human', signal, fromForm = false }) => {
    const byAgent = via === 'agent';
    if (byAgent && !fromForm) {
      setDraft((d) => ({ typeId, quantity, rev: d.rev + 1 })); // fill the checkout on screen
      flash('checkout', 'tickets');
      await sleep(900, signal); // give the audience a moment to see it
    }
    const quote = await api.quote(typeId, quantity, { signal, via });
    if (!quote.ok) return quote;

    const { user } = api.getSnapshot();
    const { type, total } = quote.data;
    const confirmed = await requestConfirm({
      byAgent,
      title: 'Confirm payment',
      lines: [
        ['Ticket', ticketTitle(type)],
        ['Quantity', String(quantity)],
        ['Attendee', `${user.name} · ${user.email}`],
        ['Pay with', DEMO_WALLET],
      ],
      total: formatMoney(total),
      note: 'Simulated payment for the demo. No real money moves.',
      confirmLabel: `Pay ${formatMoney(total)}`,
      signal,
    });
    if (!confirmed) {
      return { ok: false, code: 'declined', message: 'The user declined the payment. No ticket was bought. Do not retry unless they ask again.' };
    }
    const res = await api.buyTicket(typeId, quantity, { signal, via, idempotencyKey: `${user.id}:${typeId}:${quantity}` });
    if (res.ok) {
      setLastOrder(res.data);
      flash('order', 'tickets');
    }
    return res;
  }, [flash, requestConfirm]);

  useEffect(() => { search(EMPTY); }, [search]);

  const ui = useMemo(() => ({ search, openSession, checkout, flash }), [search, openSession, checkout, flash]);
  useConferenceTools({ user: state.user, mode, ui, requestConfirm });

  function resetDemo() {
    api.reset();
    log.clear();
    setLastOrder(null);
    setSelectedId(null);
    setDraft((d) => ({ typeId: 'day-1', quantity: 1, rev: d.rev + 1 }));
    search(EMPTY);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const results = resultIds.map((id) => state.sessions.find((s) => s.id === id)).filter(Boolean);
  const selected = state.sessions.find((s) => s.id === selectedId) ?? null;

  return (
    <div className={`app ${xray ? 'with-xray' : ''}`}>
      <p className="demo-banner">
        Demo site for the talk “From Clicks to Tool Calls”. Toolcall Conf is a fictional event. Payments are simulated.
      </p>
      <Header user={state.user} mode={mode} onMode={setMode} xray={xray} onXray={() => setXray((x) => !x)} />
      <div className="page">
        <main className="site">
          <Hero />
          <TicketsSection
            user={state.user}
            ticketTypes={state.ticketTypes}
            mode={mode}
            draft={draft}
            glow={glow}
            lastOrder={lastOrder}
            onCheckout={checkout}
          />
          <AgendaSection
            state={state}
            mode={mode}
            filters={filters}
            formKey={formKey}
            results={results}
            selected={selected}
            glow={glow}
            onSearch={search}
            onOpen={(id) => openSession(id)}
          />
          <AccountSection state={state} glow={glow} onOpen={(id) => openSession(id)} />
          <footer className="footer">
            Toolcall Conf Planner · a WebMCP demo for Toolcall Conf 2026 (fictional event) · fictional sessions and speakers
          </footer>
        </main>
        {xray && <DevPanel audit={state.audit} user={state.user} mode={mode} onReset={resetDemo} />}
      </div>
      <AgentToast />
    </div>
  );
}
