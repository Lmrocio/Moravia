import { useId, useRef, useState } from 'react';
import successIcon from './assets/notices/success.svg';
import closeIcon from './assets/notices/close.svg';
import loadingIcon from './assets/notices/loading.svg';
import './notice-board.css';

const EMPTY_NOTICES = [];

function displayDate(value) {
  if (!value) return 'Fecha no disponible';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Fecha no disponible';
  return new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function NoticeCard({ notice }) {
  return (
    <article className={`notice-card${notice.isUrgent ? ' notice-card--urgent' : ''}`}>
      <div className="notice-card-labels">
        <strong className="notice-card-author">Presidencia</strong>
        {notice.isUrgent && <span className="notice-card-urgent">Urgente</span>}
      </div>
      <h3>{notice.title}</h3>
      <p className="notice-card-body">{notice.body}</p>
      <time dateTime={notice.createdAt || undefined}>{displayDate(notice.createdAt)}</time>
    </article>
  );
}

function NoticeForm({ onPublish, onPublished, onCancel, headingId }) {
  const id = useId();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [isUrgent, setUrgent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});
  const titleRef = useRef(null);
  const bodyRef = useRef(null);

  async function submit(event) {
    event.preventDefault();
    if (!onPublish || sending) return;
    const invalid = {
      title: !title.trim() || title.trim().length > 120,
      body: !body.trim() || body.trim().length > 3000,
    };
    setErrors(invalid);
    if (invalid.title || invalid.body) {
      (invalid.title ? titleRef : bodyRef).current?.focus();
      return;
    }
    setSending(true);
    setError('');
    try {
      const notice = await onPublish({ title: title.trim(), body: body.trim(), isUrgent });
      if (
        !notice?.id ||
        !notice.title ||
        !notice.body ||
        !notice.createdAt ||
        typeof notice.isUrgent !== 'boolean'
      ) {
        throw new Error('Invalid response');
      }
      onPublished(notice);
      setTitle('');
      setBody('');
      setUrgent(false);
    } catch (error) {
      setError(
        error.status === 403
          ? 'Solo la presidencia puede publicar avisos.'
          : error.status === 401
            ? 'Tu sesión ha caducado. Inicia sesión antes de publicar.'
            : error.status === 400
              ? 'Revisa el título y el comunicado antes de publicar.'
              : 'No se ha podido publicar el aviso. Comprueba tu conexión e inténtalo de nuevo.',
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="notice-form" onSubmit={submit} noValidate>
      <button type="button" className="notice-board-refresh" onClick={onCancel} disabled={sending}>
        Volver al tablón
      </button>
      <header className="notice-board-heading">
        <h2 id={headingId}>Publicar aviso</h2>
        <p>Comparte un comunicado con tu comunidad.</p>
      </header>
      <label htmlFor={`${id}-title`}>Título</label>
      <input
        id={`${id}-title`}
        ref={titleRef}
        maxLength={120}
        required
        value={title}
        onChange={(event) => {
          setTitle(event.target.value);
          setErrors((value) => ({ ...value, title: false }));
        }}
        placeholder="Escribe un título"
        aria-invalid={Boolean(errors.title)}
        aria-describedby={`${id}-title-hint${errors.title ? ` ${id}-title-error` : ''}`}
        disabled={sending || !onPublish}
      />
      <small id={`${id}-title-hint`} className="notice-form-hint">
        {title.length}/120 caracteres
      </small>
      {errors.title && (
        <p id={`${id}-title-error`} className="notice-form-error">
          Introduce un título de entre 1 y 120 caracteres.
        </p>
      )}
      <label htmlFor={`${id}-body`}>Comunicado</label>
      <textarea
        id={`${id}-body`}
        ref={bodyRef}
        maxLength={3000}
        required
        value={body}
        onChange={(event) => {
          setBody(event.target.value);
          setErrors((value) => ({ ...value, body: false }));
        }}
        placeholder="Escribe el comunicado para tu comunidad."
        rows={4}
        aria-invalid={Boolean(errors.body)}
        aria-describedby={`${id}-body-hint${errors.body ? ` ${id}-body-error` : ''}`}
        disabled={sending || !onPublish}
      />
      <small id={`${id}-body-hint`} className="notice-form-hint">
        {body.length}/3000 caracteres
      </small>
      {errors.body && (
        <p id={`${id}-body-error`} className="notice-form-error">
          Escribe un comunicado de entre 1 y 3.000 caracteres.
        </p>
      )}
      <label className="notice-form-urgent">
        <input
          type="checkbox"
          checked={isUrgent}
          onChange={(event) => setUrgent(event.target.checked)}
          disabled={sending || !onPublish}
        />
        <span>
          <strong>Marcar como urgente</strong>
          <small>Destaca la información que requiere atención inmediata.</small>
        </span>
      </label>
      {!onPublish && <p>La publicación de avisos aún no está disponible.</p>}
      {error && (
        <p className="notice-board-error" role="alert">
          {error}
        </p>
      )}
      <button className="notice-primary" type="submit" disabled={sending || !onPublish}>
        {sending && <img className="notice-loading-icon" src={loadingIcon} alt="" />}
        {sending ? 'Publicando aviso…' : error ? 'Reintentar publicación' : 'Publicar aviso'}
      </button>
      {!sending && (
        <button className="notice-secondary" type="button" onClick={onCancel}>
          Cancelar
        </button>
      )}
    </form>
  );
}

function Board({
  notices,
  currentUserRole,
  loading = false,
  loadError = false,
  onPublish,
  onRefresh,
  pagination,
  loadingMore = false,
  loadMoreError = false,
  onLoadMore,
}) {
  const headingId = useId();
  const [confirmed, setConfirmed] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [success, setSuccess] = useState(false);
  const source = notices ?? EMPTY_NOTICES;
  const existing = new Set(source.map((notice) => String(notice.id)));
  const displayed = [
    ...source,
    ...confirmed.filter((notice) => !existing.has(String(notice.id))),
  ].sort((a, b) => {
    if (a.isUrgent !== b.isUrgent) return Number(b.isUrgent) - Number(a.isUrgent);
    const first = Date.parse(a.createdAt) || 0;
    const second = Date.parse(b.createdAt) || 0;
    return second - first || String(b.id).localeCompare(String(a.id));
  });
  async function refresh() {
    if (!onRefresh || refreshing) return;
    setRefreshing(true);
    setRefreshError(false);
    try {
      await onRefresh();
    } catch {
      setRefreshError(true);
    } finally {
      setRefreshing(false);
    }
  }
  return (
    <section className="notice-board" aria-labelledby={headingId}>
      {showForm && currentUserRole === 'president' ? (
        <NoticeForm
          headingId={headingId}
          onPublish={onPublish}
          onCancel={() => setShowForm(false)}
          onPublished={(notice) => {
            setConfirmed((current) => [...current.filter((item) => item.id !== notice.id), notice]);
            setShowForm(false);
            setSuccess(true);
          }}
        />
      ) : (
        <>
          <header className="notice-board-heading">
            <h2 id={headingId}>Tablón de avisos</h2>
            <p>Comunicados de tu comunidad.</p>
          </header>
          {currentUserRole === 'president' && (
            <button
              type="button"
              className="notice-primary"
              onClick={() => {
                setShowForm(true);
                setSuccess(false);
              }}
            >
              Publicar aviso
            </button>
          )}
          {success && (
            <div className="notice-board-success" role="status">
              <img src={successIcon} alt="" />
              <div>
                <strong>Aviso publicado correctamente.</strong>
                <p>Ya está disponible para tu comunidad.</p>
              </div>
              <button type="button" aria-label="Cerrar aviso" onClick={() => setSuccess(false)}>
                <img src={closeIcon} alt="" />
              </button>
            </div>
          )}
          {loading && !displayed.length ? (
            <div className="notice-board-empty" role="status">
              <h3>Cargando avisos...</h3>
              <p>Estamos recuperando los comunicados.</p>
            </div>
          ) : (loadError || refreshError) && !displayed.length ? (
            <div className="notice-board-empty" role="alert">
              <h3>No se han podido cargar los avisos</h3>
              <p>Comprueba tu conexión e inténtalo de nuevo.</p>
            </div>
          ) : notices == null && !displayed.length ? (
            <div className="notice-board-empty">
              <h3>Avisos no disponibles</h3>
              <p>El tablón estará disponible cuando se conecte el servicio de avisos.</p>
            </div>
          ) : !displayed.length ? (
            <div className="notice-board-empty">
              <h3>Todavía no hay avisos</h3>
              <p>Cuando la presidencia publique un comunicado, aparecerá aquí.</p>
            </div>
          ) : (
            <div className="notice-board-feed" aria-label="Avisos de la comunidad">
              {displayed.map((notice) => (
                <NoticeCard key={notice.id} notice={notice} />
              ))}
            </div>
          )}
          {(loadError || refreshError) && displayed.length > 0 && (
            <p className="notice-board-error" role="alert">
              No se han podido actualizar los avisos.
            </p>
          )}
          {pagination && displayed.length > 0 && (
            <div className="notice-board-pagination">
              <p aria-live="polite">
                Mostrando {displayed.length} de {Math.max(pagination.total, displayed.length)}{' '}
                avisos
              </p>
              {loadMoreError && (
                <p className="notice-board-error" role="alert">
                  No se han podido cargar más avisos. Los anteriores siguen disponibles.
                </p>
              )}
              {onLoadMore && (
                <button
                  className="notice-secondary"
                  type="button"
                  disabled={loading || loadingMore || refreshing}
                  onClick={async () => {
                    try {
                      await onLoadMore();
                    } catch {
                      /* El contenedor muestra el error. */
                    }
                  }}
                >
                  {loadingMore
                    ? 'Cargando más avisos…'
                    : loadMoreError
                      ? 'Reintentar carga'
                      : 'Cargar más avisos'}
                </button>
              )}
            </div>
          )}
          {onRefresh && !loading && (
            <button
              className={
                (loadError || refreshError) && !displayed.length
                  ? 'notice-primary'
                  : 'notice-board-refresh'
              }
              type="button"
              onClick={refresh}
              disabled={refreshing || loadingMore}
            >
              {refreshing
                ? 'Actualizando avisos…'
                : (loadError || refreshError) && !displayed.length
                  ? 'Reintentar'
                  : 'Actualizar avisos'}
            </button>
          )}
        </>
      )}
    </section>
  );
}

export default function NoticeBoard({ communityId, ...props }) {
  return <Board key={communityId} {...props} />;
}
