import { useState } from 'react';
import { api } from '../api.js';
import { dayLabel } from '../config.js';
import { useConfirm } from '../ui/ConfirmProvider.jsx';

// The human path: same api calls and the same confirm dialog as the agent tools.
export function SessionDetail({ session, state, glow }) {
  const requestConfirm = useConfirm();
  const [message, setMessage] = useState('');

  if (!session) {
    return (
      <div className="card detail detail-empty">
        <p>Pick a session, or ask your agent to find one.</p>
      </div>
    );
  }

  const saved = state.schedule.includes(session.id);
  const booking = state.bookings.find((b) => b.sessionId === session.id);
  const isWorkshop = session.type === 'workshop';

  async function save() {
    const res = await api.addToSchedule(session.id);
    setMessage(res.ok ? 'Saved to your schedule.' : res.message);
  }

  async function book() {
    const ok = await requestConfirm({
      title: 'Book this workshop seat?',
      lines: [['Workshop', session.title], ['When', `${dayLabel(session.day)}, ${session.time}`], ['Room', session.room]],
      confirmLabel: 'Book seat',
    });
    if (!ok) return;
    const res = await api.book(session.id, { idempotencyKey: `${state.user?.id}:${session.id}` });
    setMessage(res.ok ? `Booked: seat ${res.data.seat}. See “My account”.` : res.message);
  }

  return (
    <article className={`card detail ${glow === `session:${session.id}` ? 'is-agent' : ''}`}>
      <p className="eyebrow">{isWorkshop ? 'Workshop' : 'Talk'} · {session.id}</p>
      <h3>{session.title}</h3>
      <p className="detail-meta">
        {session.speaker} · {dayLabel(session.day)} {session.time} · {session.room}
        {isWorkshop && ` · ${session.seatsLeft} of ${session.capacity} seats left`}
      </p>
      <p>{session.abstract}</p>

      <div className="detail-actions">
        {!state.user && <p className="hint">Sign in to save or book.</p>}
        {state.user && (
          <button type="button" className="btn" onClick={save} disabled={saved}>
            {saved ? 'In your schedule' : 'Add to schedule'}
          </button>
        )}
        {state.user && isWorkshop && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={book}
            disabled={Boolean(booking) || session.seatsLeft === 0}
          >
            {booking ? `Booked · seat ${booking.seat}` : session.seatsLeft === 0 ? 'Full' : 'Book a seat'}
          </button>
        )}
      </div>
      {message && <p className="hint" role="status">{message}</p>}

      {session.reviews.length > 0 && (
        <div className="reviews">
          <h4>Attendee reviews <span className="pill pill-warn">untrusted content</span></h4>
          <ul>
            {session.reviews.map((r, i) => <li key={i}><b>{r.author}:</b> {r.text}</li>)}
          </ul>
        </div>
      )}
    </article>
  );
}
