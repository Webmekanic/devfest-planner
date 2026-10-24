import { EVENT, dateLabel, relativeDay } from '../config.js';
import { searchResultText } from '../tools/format.js';

// In "<form toolname>" mode this plain HTML form IS the search_sessions tool:
// the browser reads toolname / tooldescription / toolparamdescription,
// builds a JSON Schema from the fields, and lets an agent fill and submit it.
export function SearchForm({ filters, mode, onSearch }) {
  const declarative = mode === 'declarative'
    ? {
        toolname: 'search_sessions',
        tooldescription: 'Search the agenda by keywords, date and type. Shows matching sessions on screen.',
        toolautosubmit: '', // searching is safe, so the agent may submit it
      }
    : {};

  function handleSubmit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const next = {
      query: String(data.get('query') ?? ''),
      date: String(data.get('date') ?? ''),
      type: String(data.get('type') ?? ''),
    };
    const native = event.nativeEvent;
    const via = native.agentInvoked ? 'agent' : 'human';
    const pending = onSearch(next, { via, fromForm: true });
    if (native.agentInvoked && typeof native.respondWith === 'function') {
      native.respondWith(pending.then(searchResultText));
    }
  }

  return (
    <form className="card search" onSubmit={handleSubmit} {...declarative}>
      {declarative.toolname && <code className="pill pill-agent search-tag">toolname="search_sessions"</code>}
      <div className="search-fields">
        <label>
          Keywords
          <input
            name="query"
            defaultValue={filters.query}
            placeholder="WebMCP, Kotlin, evals…"
            toolparamdescription='Keywords, e.g. "WebMCP" or "afternoon". Empty lists everything.'
          />
        </label>
        <label>
          Day
          <select name="date" defaultValue={filters.date} toolparamdescription={`Event date (YYYY-MM-DD). Today is ${EVENT.today}.`}>
            <option value="">Both days</option>
            {EVENT.days.map((d) => (
              <option key={d.date} value={d.date}>
                {dateLabel(d.date)}{relativeDay(d.date) ? ` (${relativeDay(d.date)})` : ''}
              </option>
            ))}
          </select>
        </label>
        <label>
          Type
          <select name="type" defaultValue={filters.type} toolparamdescription="Workshops need a booked seat.">
            <option value="">Talks and workshops</option>
            <option value="talk">Talks</option>
            <option value="workshop">Workshops</option>
          </select>
        </label>
        <button type="submit" className="btn btn-primary">Search</button>
      </div>
    </form>
  );
}
