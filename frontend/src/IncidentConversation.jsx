import { useEffect, useRef, useState } from 'react';
import IncidentChat from './IncidentChat.jsx';

export const CHAT_REFRESH_MS = 10000;

function Conversation({ api, incident, user }) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [blocked, setBlocked] = useState(null);
  const refreshRef = useRef(null);

  useEffect(() => {
    let active = true;
    let pending;
    function refresh() {
      if (pending) return pending;
      pending = api(`/api/incidents/${incident.id}/messages`)
        .then((data) => {
          if (!Array.isArray(data?.messages)) throw new Error('Respuesta de chat inválida');
          if (active) {
            setMessages(data.messages);
            setLoaded(true);
            setLoadError(false);
            setBlocked(null);
          }
        })
        .catch((error) => {
          if (active) {
            setLoadError(true);
            if ([401, 403, 404].includes(error.status)) {
              setBlocked(error.status);
              setMessages([]);
            }
          }
          throw error;
        })
        .finally(() => {
          pending = null;
          if (active) setLoading(false);
        });
      return pending;
    }
    refreshRef.current = refresh;
    function refreshVisible() {
      if (document.visibilityState !== 'hidden') refresh().catch(() => {});
    }
    refreshVisible();
    const timer = window.setInterval(refreshVisible, CHAT_REFRESH_MS);
    document.addEventListener('visibilitychange', refreshVisible);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshVisible);
      refreshRef.current = null;
    };
  }, [api, incident.id]);

  async function send(body) {
    const data = await api(`/api/incidents/${incident.id}/messages`, {
      method: 'POST',
      body: { body },
    });
    return data?.message;
  }

  if (blocked) {
    return (
      <section className="incident-chat" aria-label="Conversación no disponible">
        <p role="alert">
          {blocked === 401
            ? 'Tu sesión ha caducado. Inicia sesión para ver la conversación.'
            : blocked === 404
              ? 'La incidencia ya no está disponible.'
              : 'Ya no tienes acceso a esta conversación.'}
        </p>
        <button type="button" onClick={() => refreshRef.current?.().catch(() => {})}>
          Reintentar conversación
        </button>
      </section>
    );
  }

  return (
    <IncidentChat
      incident={incident}
      currentUserId={user?.id}
      currentUserRole={user?.role}
      messages={messages}
      loading={loading}
      loadError={loadError}
      onSend={loaded ? send : undefined}
      onRefresh={() => refreshRef.current?.()}
    />
  );
}

export default function IncidentConversation(props) {
  return <Conversation key={`${props.user?.id}:${props.incident.id}`} {...props} />;
}
