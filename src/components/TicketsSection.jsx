import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { DEMO_WALLET, EVENT, dateLabel, formatMoney, relativeDay } from '../config.js';
import { ticketTitle, validOn } from '../data/tickets.js';
import { orderResultText } from '../tools/format.js';
import { TicketPass } from './TicketPass.jsx';

// The checkout is one plain HTML <form>.
// In "<form toolname>" mode the browser turns it into the buy_ticket WebMCP tool:
// the agent can fill ticket type and quantity, but has no toolautosubmit,
// so a human must press Pay (and then confirm the payment).
export function TicketsSection({ user, ticketTypes, mode, draft, glow, lastOrder, onCheckout }) {
  const formRef = useRef(null);
  const [selected, setSelected] = useState(draft.typeId);
  const [quantity, setQuantity] = useState(draft.quantity);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  // When the agent (imperative tool) picks a ticket, show it in the visible form.
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    form.elements.ticketType.value = draft.typeId;
    form.elements.quantity.value = String(draft.quantity);
    setSelected(draft.typeId);
    setQuantity(draft.quantity);
    setMessage('');
  }, [draft.rev]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (id) => {
    formRef.current.elements.ticketType.value = id;
    setSelected(id);
  };

  function handleSubmit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const typeId = String(data.get('ticketType'));
    const qty = Number(data.get('quantity') || 1);
    const native = event.nativeEvent;
    const via = native.agentInvoked ? 'agent' : 'human';

    setBusy(true);
    const pending = onCheckout({ typeId, quantity: qty, via, fromForm: true }).then((res) => {
      setBusy(false);
      setMessage(res.ok ? '' : res.message);
      return res;
    });
    // Declarative API: hand the result back to the model as the tool's output.
    if (native.agentInvoked && typeof native.respondWith === 'function') {
      native.respondWith(pending.then((res) => orderResultText(res, api.getSnapshot())));
    }
  }

  const declarative = mode === 'declarative' && user
    ? {
        toolname: 'buy_ticket',
        tooldescription:
          `Buy ${EVENT.name} tickets for the signed-in user with their demo wallet. ` +
          'Only use when the user asks to buy. Fills the checkout; the user presses Pay and confirms.',
      }
    : {};

  const type = ticketTypes.find((t) => t.id === selected) ?? ticketTypes[0];
  const total = type.price * (Number(quantity) || 1);
  const order = lastOrder && ticketTypes.find((t) => t.id === lastOrder.ticketTypeId);

  return (
    <section className={`section ${glow === 'checkout' || glow === 'order' ? 'agent-glow' : ''}`} id="tickets">
      <div className="section-head">
        <p className="eyebrow">Tickets</p>
        <h2>Pick your pass</h2>
      </div>

      <div className="ticket-grid">
        {ticketTypes.map((t) => {
          const rel = t.days.length === 1 ? relativeDay(validOn(t)[0]) : '';
          return (
            <button
              key={t.id}
              type="button"
              className={`ticket-card ${t.id === selected ? 'is-selected' : ''} ${t.id === selected && glow === 'checkout' ? 'is-agent' : ''}`}
              onClick={() => pick(t.id)}
              aria-pressed={t.id === selected}
            >
              <span className="ticket-kind">{t.kind}</span>
              <span className="ticket-dates">
                {validOn(t).map(dateLabel).join(' + ')}
                {rel && <span className="pill pill-live">{rel}</span>}
              </span>
              <span className="ticket-price">{formatMoney(t.price)}</span>
              <span className={`ticket-stock ${t.stock < 20 ? 'is-low' : ''}`}>{t.stock} left</span>
            </button>
          );
        })}
      </div>

      <form ref={formRef} className={`card checkout ${glow === 'checkout' ? 'is-agent' : ''}`} onSubmit={handleSubmit} {...declarative}>
        <div className="checkout-head">
          <h3>Checkout</h3>
          {declarative.toolname && <code className="pill pill-agent">toolname="buy_ticket"</code>}
        </div>

        <div className="checkout-fields">
          <label>
            Ticket
            <select
              name="ticketType"
              defaultValue={draft.typeId}
              onChange={(e) => setSelected(e.target.value)}
              disabled={!user}
              toolparamdescription="Ticket type: day-1, day-2 or full (both days)."
            >
              {ticketTypes.map((t) => (
                <option key={t.id} value={t.id}>{ticketTitle(t)} · {formatMoney(t.price)}</option>
              ))}
            </select>
          </label>
          <label>
            Quantity
            <input
              name="quantity"
              type="number"
              min="1"
              max="4"
              defaultValue={draft.quantity}
              onChange={(e) => setQuantity(e.target.value)}
              disabled={!user}
              toolparamdescription="Number of tickets, 1 to 4."
            />
          </label>
        </div>

        {user ? (
          <dl className="checkout-summary">
            <div><dt>Attendee</dt><dd>{user.name} · {user.email}</dd></div>
            <div><dt>Payment</dt><dd>{DEMO_WALLET}</dd></div>
            <div className="checkout-total"><dt>Total</dt><dd>{formatMoney(total)}</dd></div>
          </dl>
        ) : (
          <p className="hint">Sign in to buy tickets. Use “Sign in as Ada” at the top.</p>
        )}

        <button type="submit" className="btn btn-primary btn-large" disabled={!user || busy}>
          {busy ? 'Processing…' : `Pay ${formatMoney(total)}`}
        </button>
        {message && <p className="hint warn" role="status">{message}</p>}
      </form>

      {order && (
        <div className={`order ${glow === 'order' ? 'is-agent' : ''}`} role="status">
          <div>
            <p className="eyebrow">Order {lastOrder.id} · {lastOrder.via === 'agent' ? 'bought by your agent' : 'confirmed'}</p>
            <h3>You’re going to {EVENT.name}!</h3>
            <p className="hint">{lastOrder.quantity} × {ticketTitle(order)} · {formatMoney(lastOrder.total)} · sent to {user?.email}</p>
          </div>
          <div className="order-passes">
            {lastOrder.tickets.map((t) => <TicketPass key={t.code} code={t.code} title={ticketTitle(order)} />)}
          </div>
        </div>
      )}
    </section>
  );
}
