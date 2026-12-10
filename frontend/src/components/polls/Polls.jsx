import { useState } from 'react';
import { FormError } from '../common/Feedback.jsx';
import './polls.css';

const PRIVACY =
  'Registramos que tu vivienda ha participado para evitar respuestas duplicadas. La opción elegida se guarda por separado de ese registro. Esta separación reduce la vinculación directa, pero no garantiza anonimato absoluto.';

function dateLabel(value) {
  const date = new Date(value);
  return value && !Number.isNaN(date.getTime())
    ? new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }).format(
        date,
      )
    : 'Fecha no disponible';
}

function PollResults({ results }) {
  if (!results) return <p role="status">Los resultados no están disponibles en este momento.</p>;
  const total = results.reduce((sum, option) => sum + option.count, 0);
  if (!total)
    return (
      <div className="poll-empty">
        <strong>Esta consulta terminó sin respuestas.</strong>
        <p>No hay resultados que mostrar.</p>
      </div>
    );
  return (
    <div className="poll-results">
      <p className="poll-muted">
        {total} {total === 1 ? 'respuesta' : 'respuestas'} en total
      </p>
      {results.map((option) => {
        const percentage = Math.round((option.count / total) * 100);
        return (
          <div className="poll-result" key={option.id}>
            <div className="poll-result-heading">
              <strong>{option.label}</strong>
              <span>
                {option.count} {option.count === 1 ? 'respuesta' : 'respuestas'} · {percentage} %
              </span>
            </div>
            <div className="poll-result-track" aria-hidden="true">
              <div style={{ width: `${percentage}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function PollDetail({ poll, onBack, onVote, onParticipated, blocked, onConflict }) {
  const [selection, setSelection] = useState('');
  const [sending, setSending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState(
    blocked
      ? 'No se ha podido enviar la respuesta. Actualiza la consulta para comprobar su estado.'
      : '',
  );
  const closed = poll.status === 'closed';
  const participated = poll.hasParticipated === true || submitted;
  const canVote =
    poll.status === 'open' &&
    poll.hasParticipated === false &&
    !submitted &&
    !blocked &&
    Boolean(onVote);

  async function submit(event) {
    event.preventDefault();
    if (!canVote || !selection || sending) return;
    setSending(true);
    setError('');
    try {
      await onVote(poll.id, selection);
      setSelection('');
      setSubmitted(true);
      onParticipated(poll.id);
    } catch (err) {
      if (err.status === 409) {
        onConflict(poll.id);
        setError(
          'No se ha podido enviar la respuesta. Actualiza la consulta para comprobar su estado.',
        );
        setSelection('');
      } else
        setError(
          'No se ha podido enviar la respuesta. Comprueba tu conexión e inténtalo de nuevo.',
        );
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="poll-detail" aria-labelledby="poll-title">
      <button className="poll-back" type="button" onClick={onBack} disabled={sending}>
        Consultas vecinales
      </button>
      {submitted && (
        <p className="poll-success" role="status">
          Respuesta enviada correctamente.
        </p>
      )}
      <p className={`poll-status ${closed ? '' : 'poll-status--open'}`}>
        {closed ? 'Consulta cerrada' : 'Consulta abierta'}
      </p>
      <h2 id="poll-title">{poll.title}</h2>
      <p className="poll-muted">Publicada el {dateLabel(poll.createdAt)}</p>
      {closed ? (
        <>
          <h3>Resultados</h3>
          <PollResults results={poll.results} />
        </>
      ) : (
        <>
          {participated && (
            <p className="poll-info">
              Tu vivienda ya ha respondido. No puede enviar otra respuesta.
            </p>
          )}
          {!participated && poll.hasParticipated !== false && (
            <p className="poll-info">No se ha podido comprobar si tu vivienda ya ha participado.</p>
          )}
          <form onSubmit={submit}>
            <fieldset disabled={!canVote || sending}>
              <legend>Elige una opción</legend>
              <div className="poll-options">
                {poll.options.map((option) => (
                  <label
                    className={`poll-option ${selection === option.id ? 'poll-option--selected' : ''}`}
                    key={option.id}
                  >
                    <input
                      type="radio"
                      name="poll-option"
                      value={option.id}
                      checked={selection === option.id}
                      onChange={(event) => setSelection(event.target.value)}
                    />
                    <span>{option.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <p className="poll-info">{PRIVACY}</p>
            {!onVote && !participated && (
              <p className="poll-muted">El envío de respuestas todavía no está disponible.</p>
            )}
            <FormError>{error}</FormError>
            <button
              className="poll-submit"
              type="submit"
              disabled={!canVote || !selection || sending}
            >
              {sending ? 'Enviando respuesta…' : error ? 'Reintentar envío' : 'Enviar respuesta'}
            </button>
          </form>
        </>
      )}
    </section>
  );
}

// Los datos y el envío se conectarán al contrato de la API de la issue 26.
export default function Polls({ polls, onVote }) {
  const [selectedId, setSelectedId] = useState(null);
  const [submittedIds, setSubmittedIds] = useState([]);
  const [blockedIds, setBlockedIds] = useState([]);
  const selected = polls?.find((poll) => poll.id === selectedId);
  if (selected)
    return (
      <div className="polls">
        <PollDetail
          key={selected.id}
          poll={
            submittedIds.includes(selected.id) ? { ...selected, hasParticipated: true } : selected
          }
          onBack={() => setSelectedId(null)}
          onVote={onVote}
          blocked={blockedIds.includes(selected.id)}
          onConflict={(id) => setBlockedIds((current) => [...current, id])}
          onParticipated={(id) => setSubmittedIds((current) => [...current, id])}
        />
      </div>
    );
  return (
    <section className="polls" aria-labelledby="polls-title">
      <h2 id="polls-title">Consultas vecinales</h2>
      <p className="poll-muted">Participa en las decisiones de tu comunidad.</p>
      {polls == null ? (
        <div className="poll-empty">
          <strong>Consultas no disponibles</strong>
          <p>El servicio de consultas estará disponible próximamente.</p>
        </div>
      ) : polls.length === 0 ? (
        <div className="poll-empty">
          <strong>Todavía no hay consultas</strong>
          <p>Cuando haya una consulta disponible, aparecerá aquí.</p>
        </div>
      ) : (
        <div className="poll-list">
          {polls.map((poll) => (
            <article className="poll-card" key={poll.id}>
              <span className={`poll-status ${poll.status === 'open' ? 'poll-status--open' : ''}`}>
                {poll.status === 'closed' ? 'Cerrada' : 'Abierta'}
              </span>
              <h3>{poll.title}</h3>
              <p className="poll-muted">Publicada el {dateLabel(poll.createdAt)}</p>
              {typeof poll.hasParticipated === 'boolean' && (
                <p className="poll-participation">
                  {poll.hasParticipated || submittedIds.includes(poll.id)
                    ? 'Tu vivienda ya participó'
                    : 'Tu vivienda aún no ha participado'}
                </p>
              )}
              <button type="button" className="poll-back" onClick={() => setSelectedId(poll.id)}>
                Ver consulta<span className="poll-sr-only">: {poll.title}</span>
              </button>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
