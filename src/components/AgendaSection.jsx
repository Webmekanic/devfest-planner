import { SearchForm } from './SearchForm.jsx';
import { SessionList } from './SessionList.jsx';
import { SessionDetail } from './SessionDetail.jsx';

export function AgendaSection({ state, mode, filters, formKey, results, selected, glow, onSearch, onOpen }) {
  return (
    <section className={`section ${glow === 'agenda' ? 'agent-glow' : ''}`} id="agenda">
      <div className="section-head">
        <p className="eyebrow">Agenda</p>
        <h2>Talks and workshops</h2>
      </div>
      <SearchForm key={formKey} filters={filters} mode={mode} onSearch={onSearch} />
      <div className="agenda-grid">
        <SessionList sessions={results} selectedId={selected?.id} glow={glow} onOpen={onOpen} />
        <SessionDetail key={selected?.id ?? 'none'} session={selected} state={state} glow={glow} />
      </div>
    </section>
  );
}
