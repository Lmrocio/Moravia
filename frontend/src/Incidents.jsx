import { useEffect, useState } from 'react';
import IncidentForm from './IncidentForm.jsx';
import IncidentConversation from './IncidentConversation.jsx';
import { IncidentCard, IncidentStatus, categoryLabels } from './IncidentComponents.jsx';
import './incident-preview.css';

function IncidentList({ api, onOpen, onCreate, onBack }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    api('/api/incidents')
      .then((data) => {
        if (!Array.isArray(data?.incidents)) throw new Error('Respuesta inválida');
        if (active) {
          setItems(data.incidents);
          setError(false);
        }
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api, revision]);

  return (
    <>
      <button className="incident-text-link" onClick={onBack}>
        Volver al panel
      </button>
      <div className="incident-screen-heading">
        <h2>Mis incidencias</h2>
        <p>Consulta y sigue las incidencias que has comunicado a la presidencia.</p>
      </div>
      <button className="incident-button" onClick={onCreate}>
        Comunicar incidencia
      </button>
      {loading ? (
        <p role="status">Cargando incidencias…</p>
      ) : error ? (
        <div role="alert">
          <p>No se han podido cargar tus incidencias.</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setRevision((value) => value + 1);
            }}
          >
            Reintentar listado
          </button>
        </div>
      ) : items.length ? (
        <div className="incident-cards">
          {items.map((item) => (
            <IncidentCard key={item.id} item={item} onOpen={onOpen} />
          ))}
        </div>
      ) : (
        <p>Todavía no has comunicado ninguna incidencia.</p>
      )}
    </>
  );
}

export default function Incidents({ api, user }) {
  const [view, setView] = useState('closed');
  const [selected, setSelected] = useState(null);
  const [createdId, setCreatedId] = useState(null);
  const president = user?.role === 'president';
  const back = () => setView(president ? 'closed' : 'list');

  async function submitIncident({ title, description, category, photo }) {
    const body = new FormData();
    body.append('title', title);
    body.append('description', description);
    body.append('category', category);
    if (photo) body.append('image', photo);
    const result = await api('/api/tickets', { method: 'POST', body });
    const id = result?.ticket?.id ?? result?.ticket?._id;
    if (!id) throw new Error('No se ha podido confirmar la incidencia.');
    setSelected({ ...result.ticket, id });
    setCreatedId(id);
    setView('detail');
  }

  if (view === 'closed') {
    return (
      <section className="card">
        <h2>{president ? 'Comunicar incidencia' : 'Mis incidencias'}</h2>
        <p>Comunica y consulta las incidencias de tu comunidad.</p>
        <button className="incident-button" onClick={() => setView(president ? 'form' : 'list')}>
          {president ? 'Comunicar incidencia' : 'Ver mis incidencias'}
        </button>
      </section>
    );
  }

  return (
    <section className="incident-preview" aria-label="Incidencias">
      {view === 'list' && (
        <IncidentList
          api={api}
          onBack={() => setView('closed')}
          onCreate={() => setView('form')}
          onOpen={(item) => {
            setSelected(item);
            setCreatedId(null);
            setView('detail');
          }}
        />
      )}
      {view === 'form' && <IncidentForm onSubmit={submitIncident} onCancel={back} />}
      {view === 'detail' && selected && (
        <>
          <button className="incident-text-link" onClick={back}>
            {president ? 'Volver al panel' : 'Mis incidencias'}
          </button>
          {createdId === selected.id && (
            <p className="incident-success-banner" role="status">
              Incidencia enviada correctamente.
            </p>
          )}
          <div className="incident-screen-heading">
            <h2>{selected.title}</h2>
          </div>
          <section className="incident-detail-card">
            <h2>Estado de la incidencia</h2>
            <IncidentStatus status={selected.status} />
            {selected.category && <p>{categoryLabels[selected.category] || selected.category}</p>}
          </section>
          <section className="incident-detail-section">
            <h2>Descripción</h2>
            <p>{selected.description}</p>
          </section>
          <IncidentConversation api={api} incident={selected} user={user} />
        </>
      )}
    </section>
  );
}
