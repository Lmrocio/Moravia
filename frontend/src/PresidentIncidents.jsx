import { useEffect, useRef, useState } from 'react';
import IncidentConversation from './IncidentConversation.jsx';
import {
  IncidentCard,
  IncidentFilters,
  IncidentStatus,
  incidentStatuses,
  categoryLabels,
} from './IncidentComponents.jsx';
import './president-incidents.css';

function Photo({ id, title, api, onOpen }) {
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    api(`/api/tickets/${id}/image`)
      .then((data) => {
        if (active) setUrl(data.url);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [api, id]);
  if (failed) return <p className="incident-photo-message">Fotografía no disponible.</p>;
  if (!url) return <p className="incident-photo-message">Cargando fotografía…</p>;
  return (
    <button
      type="button"
      className="incident-thumbnail"
      onClick={() => onOpen({ id, title })}
      aria-label={`Ampliar fotografía de ${title}`}
    >
      <img src={url} alt="" onError={() => setFailed(true)} />
    </button>
  );
}

function PhotoDialog({ image, api, onClose }) {
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  const closeRef = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    closeRef.current?.focus();
    let active = true;
    api(`/api/tickets/${image.id}/image`)
      .then((data) => {
        if (active) setUrl(data.url);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      previous?.focus();
    };
  }, [api, image.id]);
  return (
    <div className="incident-dialog-backdrop" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="incident-photo-title"
        className="incident-photo-dialog"
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === 'Escape') onClose();
          if (event.key === 'Tab') event.preventDefault();
        }}
      >
        <h3 id="incident-photo-title">Fotografía: {image.title}</h3>
        {failed ? (
          <p role="alert">No se ha podido cargar la fotografía.</p>
        ) : url ? (
          <img src={url} alt={`Fotografía de ${image.title}`} onError={() => setFailed(true)} />
        ) : (
          <p role="status">Cargando fotografía…</p>
        )}
        <button ref={closeRef} type="button" onClick={onClose}>
          Cerrar
        </button>
      </div>
    </div>
  );
}

export default function PresidentIncidents({ api, user }) {
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState('todas');
  const [category, setCategory] = useState('todas');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updating, setUpdating] = useState({});
  const [image, setImage] = useState(null);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    api('/api/incidents')
      .then((data) => {
        if (!Array.isArray(data?.incidents)) throw new Error('Respuesta inválida');
        if (active) {
          setItems(data.incidents);
          setError('');
        }
      })
      .catch(() => {
        if (active) setError('No se han podido cargar las incidencias.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api, revision]);
  async function changeStatus(item, next) {
    setUpdating((current) => ({ ...current, [item.id]: true }));
    setError('');
    try {
      const result = await api(`/api/incidents/${item.id}/status`, {
        method: 'PATCH',
        body: { status: next },
      });
      setItems((current) =>
        current.map((entry) =>
          entry.id === item.id ? { ...entry, status: result.status } : entry,
        ),
      );
    } catch {
      setError('No se ha podido actualizar el estado. Inténtalo de nuevo.');
    } finally {
      setUpdating((current) => ({ ...current, [item.id]: false }));
    }
  }
  const categories = [...new Set(items.map((item) => item.category))].sort();
  const visible = items.filter(
    (item) =>
      (status === 'todas' || item.status === status) &&
      (category === 'todas' || item.category === category),
  );
  const selected = items.find((item) => item.id === selectedId);
  const statusControl = (item) => (
    <label className="incident-status-control">
      {item.status === 'resuelta' ? 'Estado final' : 'Cambiar estado'}
      <select
        aria-label={`Cambiar estado de ${item.title}`}
        value={item.status}
        disabled={Boolean(updating[item.id]) || item.status === 'resuelta'}
        onChange={(event) => changeStatus(item, event.target.value)}
      >
        {incidentStatuses
          .filter(([value], index) => {
            const currentIndex = incidentStatuses.findIndex(([status]) => status === item.status);
            return value === item.status || index === currentIndex + 1;
          })
          .map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
      </select>
      {updating[item.id] && <span role="status">Actualizando estado…</span>}
    </label>
  );
  return (
    <section className="president-incidents" aria-labelledby="president-incidents-title">
      {!selected && (
        <>
          <h2 id="president-incidents-title">Incidencias de la comunidad</h2>
          <p>Consulta las incidencias comunicadas y actualiza su estado.</p>
        </>
      )}
      {error && (
        <div role="alert" className="error">
          {error}{' '}
          {
            <button
              type="button"
              onClick={() => {
                setError('');
                setLoading(true);
                setRevision((value) => value + 1);
              }}
            >
              {items.length === 0 ? 'Reintentar' : 'Actualizar listado'}
            </button>
          }
        </div>
      )}
      {loading ? (
        <p role="status">Cargando incidencias…</p>
      ) : selected ? (
        <>
          <button type="button" className="incident-link" onClick={() => setSelectedId(null)}>
            Incidencias de la comunidad
          </button>
          <h2 id="president-incidents-title">{selected.title}</h2>
          <p className="incident-detail-meta">
            {categoryLabels[selected.category] || selected.category} ·{' '}
            {new Date(selected.createdAt).toLocaleDateString('es-ES', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </p>
          <div className="incident-detail-status">
            <h3>Estado de la incidencia</h3>
            <IncidentStatus status={selected.status} />
            <p>
              {selected.status === 'pendiente'
                ? 'La incidencia está pendiente de gestión por parte de la presidencia.'
                : selected.status === 'en_tramite'
                  ? 'La presidencia está gestionando la incidencia.'
                  : 'La presidencia ha marcado la incidencia como resuelta.'}
            </p>
            {statusControl(selected)}
          </div>
          <div className="incident-detail-description">
            <h3>Descripción</h3>
            <p>{selected.description}</p>
          </div>
          <p>
            {selected.author.name}
            {selected.author.dwelling ? ` · ${selected.author.dwelling}` : ''}
          </p>
          {selected.hasImage && (
            <Photo id={selected.id} title={selected.title} api={api} onOpen={setImage} />
          )}
          <IncidentConversation api={api} incident={selected} user={user} />
        </>
      ) : !error || items.length > 0 ? (
        <>
          <IncidentFilters
            open={filtersOpen}
            onToggle={() => setFiltersOpen((value) => !value)}
            status={status}
            onStatusChange={setStatus}
            category={category}
            onCategoryChange={setCategory}
            categories={categories}
          />
          {visible.length === 0 ? (
            <div className="incident-empty">
              <h3>{items.length ? 'No hay resultados' : 'Todavía no hay incidencias.'}</h3>
              <p>
                {items.length
                  ? 'Prueba con otros filtros o limpia la selección.'
                  : 'Cuando se comunique una incidencia, podrás consultarla aquí.'}
              </p>
            </div>
          ) : (
            <div className="incident-cards">
              {visible.map((item) => (
                <IncidentCard key={item.id} item={item} onOpen={(entry) => setSelectedId(entry.id)}>
                  {item.hasImage && (
                    <Photo id={item.id} title={item.title} api={api} onOpen={setImage} />
                  )}
                  {statusControl(item)}
                </IncidentCard>
              ))}
            </div>
          )}
        </>
      ) : null}
      {image && <PhotoDialog image={image} api={api} onClose={() => setImage(null)} />}
    </section>
  );
}
