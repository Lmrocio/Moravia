import { useState } from 'react';
import IncidentForm from './IncidentForm.jsx';
import './incident-preview.css';

export default function Incidents({ api }) {
  const [view, setView] = useState('closed');
  const [created, setCreated] = useState(null);

  async function submitIncident({ title, description, category, photo }) {
    const body = new FormData();
    body.append('title', title);
    body.append('description', description);
    body.append('category', category);
    if (photo) body.append('image', photo);
    const result = await api('/api/tickets', { method: 'POST', body });
    setCreated(result.ticket);
    setView('created');
  }

  if (view === 'closed') {
    return (
      <section className="card">
        <h2>Mis incidencias</h2>
        <p>Comunica y consulta las incidencias de tu comunidad.</p>
        <button className="incident-button" onClick={() => setView('list')}>
          Ver mis incidencias
        </button>
      </section>
    );
  }

  return (
    <section className="incident-preview" aria-label="Incidencias">
      {view === 'list' && (
        <>
          <button className="incident-text-link" onClick={() => setView('closed')}>
            Volver al panel
          </button>
          <div className="incident-screen-heading">
            <h2>Mis incidencias</h2>
            <p>Consulta y sigue las incidencias que has comunicado a la presidencia.</p>
          </div>
          <button className="incident-button" onClick={() => setView('form')}>
            Comunicar incidencia
          </button>
          <div className="incident-preview-callout">
            <h2>Consulta de incidencias pendiente</h2>
            <p>El listado estará disponible cuando se incorpore el servicio de consulta.</p>
          </div>
        </>
      )}
      {view === 'form' && (
        <IncidentForm onSubmit={submitIncident} onCancel={() => setView('list')} />
      )}
      {view === 'created' && created && (
        <>
          <button className="incident-text-link" onClick={() => setView('list')}>
            Mis incidencias
          </button>
          <p className="incident-success-banner" role="status">
            Incidencia enviada correctamente.
          </p>
          <div className="incident-screen-heading">
            <h2>{created.title}</h2>
          </div>
          <section className="incident-detail-card">
            <h2>Estado de la incidencia</h2>
            <span className="incident-status incident-status--pending">Pendiente</span>
            <p>La incidencia está pendiente de gestión por parte de la presidencia.</p>
          </section>
          <section className="incident-detail-section">
            <h2>Descripción</h2>
            <p>{created.description}</p>
          </section>
          <section className="incident-conversation-card">
            <h2>Conversación con presidencia</h2>
            <p>La conversación estará disponible cuando se incorpore su servicio.</p>
          </section>
        </>
      )}
    </section>
  );
}
