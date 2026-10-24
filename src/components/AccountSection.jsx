import { api } from '../api.js';
import { dayLabel, formatMoney } from '../config.js';
import { ticketTitle } from '../data/tickets.js';
import { useConfirm } from '../ui/ConfirmProvider.jsx';
import { TicketPass } from './TicketPass.jsx';

export function AccountSection({ state, glow, onOpen }) {
  const requestConfirm = useConfirm();
  const { user } = state;

  async function cancel(booking, session) {
    const ok = await requestConfirm({
      danger: true,
      title: 'Cancel this booking?',
      lines: [['Workshop', session.title], ['Seat', String(booking.seat)]],
      confirmLabel: 'Cancel booking',
    });
    if (ok) await api.cancel(booking.id);
  }

  const items = state.schedule
    .map((id) => state.sessions.find((s) => s.id === id))
    .filter(Boolean)
    .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));

  return (
    <section className={`section ${glow === 'account' ? 'agent-glow' : ''}`} id="account">
      <div className="section-head">
        <p className="eyebrow">My account</p>
        <h2>{user ? `Hi ${user.name.split(' ')[0]}` : 'Not signed in'}</h2>
      </div>

      {!user && (
        <div className="card">
          <p className="hint">Sign in to see your tickets, schedule and workshop seats.</p>
          <button type="button" className="btn btn-primary" onClick={() => api.signIn()}>Sign in as Ada (test user)</button>
        </div>
      )}

      {user && (
        <div className="account-grid">
          <div className="card">
            <h3>Tickets</h3>
            {state.orders.length === 0 && <p className="hint">No tickets yet.</p>}
            <div className="order-passes">
              {state.orders.flatMap((o) => {
                const type = state.ticketTypes.find((t) => t.id === o.ticketTypeId);
                return o.tickets.map((t) => (
                  <div key={t.code} className="account-pass">
                    <TicketPass code={t.code} title={ticketTitle(type)} />
                    <p className="hint">Order {o.id} · {formatMoney(o.total)} · {o.via === 'agent' ? 'bought by agent' : 'bought by you'}</p>
                  </div>
                ));
              })}
            </div>
          </div>

          <div className="card schedule">
            <h3>My schedule</h3>
            {items.length === 0 && <p className="hint">Nothing saved yet.</p>}
            <ul>
              {items.map((s) => {
                const booking = state.bookings.find((b) => b.sessionId === s.id);
                return (
                  <li key={s.id}>
                    <button type="button" className="link" onClick={() => onOpen(s.id)}>
                      {dayLabel(s.day)} {s.time} · {s.title}
                    </button>
                    {booking ? (
                      <>
                        <span className="pill pill-ok">seat {booking.seat} · {booking.id}</span>
                        <button type="button" className="btn btn-small" onClick={() => cancel(booking, s)}>Cancel</button>
                      </>
                    ) : (
                      <button type="button" className="btn btn-small" onClick={() => api.removeFromSchedule(s.id)}>Remove</button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
