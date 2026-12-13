import { useEffect, useId, useRef, useState } from 'react';
import { incidentStatuses } from './IncidentComponents.jsx';
import './incident-chat.css';

const EMPTY_MESSAGES = [];

function MessageBubble({ message, currentUserId }) {
  const mine =
    currentUserId != null &&
    message.senderId != null &&
    String(message.senderId) === String(currentUserId);
  const sender = mine
    ? message.senderRole === 'president'
      ? 'Tú · Presidencia'
      : 'Tú'
    : message.senderRole === 'president'
      ? 'Presidencia'
      : 'Vecino';
  const date = new Date(message.createdAt);
  const formattedDate = Number.isNaN(date.getTime())
    ? 'Fecha no disponible'
    : new Intl.DateTimeFormat('es-ES', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(date);
  return (
    <li className={`incident-message-row${mine ? ' incident-message-row--mine' : ''}`}>
      <article className={`incident-message incident-message--${message.senderRole}`}>
        <strong>{sender}</strong>
        <p>{message.body}</p>
        <time dateTime={Number.isNaN(date.getTime()) ? undefined : date.toISOString()}>
          {formattedDate}
        </time>
      </article>
    </li>
  );
}

function Conversation({
  incident,
  currentUserId,
  currentUserRole = 'resident',
  messages = EMPTY_MESSAGES,
  onSend,
  onRefresh,
  loading,
  loadError,
  onBack,
}) {
  const [draft, setDraft] = useState('');
  const [confirmed, setConfirmed] = useState([]);
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [sendError, setSendError] = useState('');
  const [refreshError, setRefreshError] = useState('');
  const listRef = useRef(null);
  const headingId = useId();
  const inputId = useId();
  const serverIds = new Set(messages.map((message) => String(message.id)));
  const displayed = [
    ...messages,
    ...confirmed.filter((message) => !serverIds.has(String(message.id))),
  ].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const lastMessageId = displayed.at(-1)?.id;
  const messageCount = displayed.length;

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [lastMessageId, messageCount]);

  async function send(event) {
    event.preventDefault();
    const body = draft.trim();
    if (!body || body.length > 1000 || !onSend || sending) return;
    setSending(true);
    setSendError('');
    try {
      const saved = await onSend(body);
      if (!saved?.id || !saved.body || !saved.senderId || !saved.senderRole || !saved.createdAt) {
        throw new Error('Invalid response');
      }
      setConfirmed((current) => [...current.filter((message) => message.id !== saved.id), saved]);
      setDraft('');
    } catch (error) {
      setSendError(
        error.status === 409
          ? 'La conversación ha alcanzado el máximo de mensajes.'
          : error.status === 401 || error.status === 403
            ? 'Tu sesión ha caducado o ya no tienes acceso a esta conversación.'
            : 'No se ha podido enviar el mensaje. Comprueba tu conexión e inténtalo de nuevo.',
      );
    } finally {
      setSending(false);
    }
  }

  async function refresh() {
    if (!onRefresh || refreshing) return;
    setRefreshing(true);
    setRefreshError('');
    try {
      await onRefresh();
    } catch {
      setRefreshError(
        'No se han podido cargar los mensajes. Comprueba tu conexión y vuelve a intentarlo.',
      );
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <section className="incident-chat" aria-labelledby={headingId}>
      {onBack && (
        <button className="incident-chat-link" type="button" onClick={onBack}>
          Detalle de incidencia
        </button>
      )}
      <header className="incident-chat-heading">
        <h2 id={headingId}>Conversación</h2>
        <p>
          {incident.title}
          {incident.status
            ? ` · ${incidentStatuses.find(([value]) => value === incident.status)?.[1] || incident.status}`
            : ''}
        </p>
      </header>
      <p className="incident-chat-private">
        {currentUserRole === 'president'
          ? 'Conversación privada entre presidencia y el vecino que comunicó la incidencia.'
          : 'Solo tú y la presidencia podéis ver estos mensajes.'}
      </p>
      <div
        className="incident-chat-history"
        ref={listRef}
        role="log"
        aria-label="Mensajes de la conversación"
        aria-live="polite"
        aria-relevant="additions"
      >
        {loading && !displayed.length ? (
          <p role="status">Actualizando mensajes…</p>
        ) : (loadError || refreshError) && !displayed.length ? (
          <div className="incident-chat-empty" role="alert">
            <h3>No se han podido cargar los mensajes.</h3>
            <p>Comprueba tu conexión y pulsa Actualizar mensajes.</p>
          </div>
        ) : !displayed.length ? (
          <div className="incident-chat-empty">
            <h3>Todavía no hay mensajes.</h3>
            <p>
              {currentUserRole === 'president'
                ? 'Escribe al vecino sobre esta incidencia.'
                : 'Escribe a la presidencia sobre esta incidencia.'}
            </p>
          </div>
        ) : (
          <ol className="incident-chat-messages">
            {displayed.map((message) => (
              <MessageBubble key={message.id} message={message} currentUserId={currentUserId} />
            ))}
          </ol>
        )}
      </div>
      {(loadError || refreshError) && displayed.length > 0 && (
        <p className="incident-chat-error" role="alert">
          No se han podido actualizar los mensajes.
        </p>
      )}
      {sendError && (
        <p className="incident-chat-error" role="alert">
          {sendError}
        </p>
      )}
      <form className="incident-chat-form" onSubmit={send}>
        <label htmlFor={inputId}>Escribir mensaje</label>
        <textarea
          id={inputId}
          maxLength={1000}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Escribe un mensaje…"
          rows={3}
          disabled={sending || !onSend}
        />
        <p className="incident-chat-count">{draft.length}/1000 caracteres</p>
        {!onSend && (
          <p className="incident-chat-unavailable">El envío de mensajes aún no está disponible.</p>
        )}
        <button type="submit" disabled={sending || !draft.trim() || !onSend}>
          {sending ? 'Enviando mensaje…' : sendError ? 'Reintentar envío' : 'Enviar'}
        </button>
        {sending && (
          <span role="status" className="incident-chat-sr-only">
            Enviando mensaje…
          </span>
        )}
      </form>
      {onRefresh && (
        <button
          className="incident-chat-link"
          type="button"
          onClick={refresh}
          disabled={refreshing}
        >
          {refreshing ? 'Actualizando mensajes…' : 'Actualizar mensajes'}
        </button>
      )}
    </section>
  );
}

export default function IncidentChat({ incident, ...props }) {
  return <Conversation key={incident.id} incident={incident} {...props} />;
}
