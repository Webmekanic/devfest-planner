import { dayLabel } from '../config.js';

export function SessionList({ sessions, selectedId, glow, onOpen }) {
  if (sessions.length === 0) return <p className="empty">No sessions match these filters.</p>;
  return (
    <ul className="session-list">
      {sessions.map((s) => {
        const selected = s.id === selectedId;
        return (
          <li key={s.id}>
            <button
              type="button"
              className={`session ${selected ? 'is-selected' : ''} ${glow === `session:${s.id}` ? 'is-agent' : ''}`}
              onClick={() => onOpen(s.id)}
            >
              <span className="session-time">{dayLabel(s.day)}<br />{s.time}</span>
              <span className="session-main">
                <span className="session-title">{s.title}</span>
                <span className="session-meta">{s.type === 'workshop' ? 'Workshop' : 'Talk'} · {s.speaker} · {s.room}</span>
              </span>
              {s.type === 'workshop' && (
                <span className={`pill ${s.seatsLeft > 0 ? 'pill-ok' : 'pill-warn'}`}>
                  {s.seatsLeft > 0 ? `${s.seatsLeft} seats` : 'Full'}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
