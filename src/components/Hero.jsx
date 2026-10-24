import { EVENT, dateLabel, relativeDay } from '../config.js';

export function Hero() {
  const [first, last] = [EVENT.days[0].date, EVENT.days.at(-1).date];
  const isToday = relativeDay(first) === 'today';
  return (
    <section className="hero" id="top">
      <p className="eyebrow">Community developer conference · demo site</p>
      <h1>{EVENT.name}</h1>
      <p className="hero-meta">
        {isToday && <span className="pill pill-live">Happening today</span>}
        <span>{dateLabel(first)} – {dateLabel(last)}</span>
        <span aria-hidden="true">·</span>
        <span>{EVENT.venue}</span>
      </p>
      <p className="hero-lede">Two days of talks and hands-on workshops on web, AI, mobile and cloud.</p>
      <div className="hero-actions">
        <a className="btn btn-primary btn-large" href="#tickets">Get tickets</a>
        <a className="btn btn-large btn-on-dark" href="#agenda">See the agenda</a>
      </div>
    </section>
  );
}
