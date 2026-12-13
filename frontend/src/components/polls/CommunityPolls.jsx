import { useCallback, useEffect, useRef, useState } from 'react';
import Polls from './Polls.jsx';
import { parsePoll } from './polls-contract.js';

function Content({ api, user }) {
  const [polls, setPolls] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [blocked, setBlocked] = useState(null);
  const [canManage, setCanManage] = useState(user.role === 'president');
  const active = useRef(false);
  const version = useRef(0);

  function mergePoll(poll) {
    setPolls((current) =>
      [poll, ...(current ?? []).filter((item) => item.id !== poll.id)].sort(
        (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id.localeCompare(a.id),
      ),
    );
  }

  const load = useCallback(
    async (id) => {
      const requestVersion = ++version.current;
      setLoading(true);
      try {
        const response = await api(id ? '/api/polls/' + id : '/api/polls');
        const incoming = id
          ? [parsePoll(response, user.communityId)]
          : Array.isArray(response?.polls)
            ? response.polls.map((poll) => parsePoll(poll, user.communityId))
            : (() => {
                throw new Error('Respuesta de consultas no válida');
              })();
        if (id && incoming[0].id !== id)
          throw new Error('La respuesta no corresponde a esta consulta');
        if (active.current && requestVersion === version.current) {
          setPolls((current) =>
            id ? (current ?? []).map((poll) => (poll.id === id ? incoming[0] : poll)) : incoming,
          );
          setError('');
          setBlocked(null);
        }
      } catch (error) {
        if (active.current && requestVersion === version.current) {
          setError(
            'No se han podido actualizar las consultas. Comprueba tu conexión y vuelve a intentarlo.',
          );
          if ([401, 403].includes(error.status)) {
            setBlocked(error.status);
            setPolls(null);
          }
          if (error.status === 404 && id) {
            setPolls((current) => (current ?? []).filter((poll) => poll.id !== id));
            setSelectedId(null);
            setError('La consulta ya no está disponible. Actualiza el listado.');
          }
        }
        throw error;
      } finally {
        if (active.current && requestVersion === version.current) setLoading(false);
      }
    },
    [api, user.communityId],
  );

  useEffect(() => {
    active.current = true;
    load().catch(() => {});
    return () => {
      active.current = false;
      version.current++;
    };
  }, [load]);

  function select(id) {
    version.current++;
    setSelectedId(id);
    setLoading(false);
    setError('');
    if (id) load(id).catch(() => {});
  }

  function deny(error, management = false) {
    if (!active.current) return;
    if (error.status === 401) {
      version.current++;
      setBlocked(401);
      setPolls(null);
    }
    if (management && error.status === 403) {
      setCanManage(false);
      setError('Ya no tienes permiso para gestionar consultas. Puedes seguir consultándolas.');
    }
  }

  async function vote(id, optionId) {
    try {
      const response = await api('/api/polls/' + id + '/votes', {
        method: 'POST',
        body: { optionId },
      });
      if (response?.hasParticipated !== true)
        throw new Error('No se ha podido confirmar la respuesta');
      if (active.current)
        setPolls((current) =>
          current?.map((poll) => (poll.id === id ? { ...poll, hasParticipated: true } : poll)),
        );
    } catch (error) {
      deny(error);
      if (active.current && error.status !== 401) await load(id).catch(() => {});
      throw error;
    }
  }

  async function create(fields) {
    try {
      const poll = parsePoll(
        await api('/api/polls', { method: 'POST', body: fields }),
        user.communityId,
      );
      if (active.current) {
        version.current++;
        setLoading(false);
        setError('');
        mergePoll(poll);
      }
      return poll;
    } catch (error) {
      deny(error, true);
      throw error;
    }
  }

  async function close(id) {
    try {
      const poll = parsePoll(
        await api('/api/polls/' + id + '/close', { method: 'PATCH' }),
        user.communityId,
      );
      if (poll.id !== id || poll.status !== 'closed') throw new Error('Cierre no confirmado');
      if (active.current) {
        version.current++;
        setLoading(false);
        setError('');
        mergePoll(poll);
      }
    } catch (error) {
      deny(error, true);
      if (active.current && error.status === 409) await load(id).catch(() => {});
      throw error;
    }
  }

  if (blocked)
    return (
      <section className="polls" aria-label="Consultas no disponibles">
        <p role="alert">
          {blocked === 401
            ? 'Tu sesión ha caducado. Inicia sesión para consultar las votaciones.'
            : 'Ya no tienes acceso a las consultas de esta comunidad.'}
        </p>
        <button className="poll-back" type="button" onClick={() => load().catch(() => {})}>
          Reintentar consultas
        </button>
      </section>
    );

  return (
    <>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <Polls
        polls={polls}
        selectedId={selectedId}
        onSelect={select}
        onVote={vote}
        loading={loading}
        loadError={Boolean(error)}
        onRefresh={() => load(selectedId)}
        onCreate={canManage ? create : undefined}
        onClose={canManage ? close : undefined}
      />
    </>
  );
}

export default function CommunityPolls(props) {
  return (
    <Content
      key={[
        props.user.id,
        props.user.communityId,
        props.user.role,
        props.user.membershipStatus,
        props.user.dwellingId,
      ].join(':')}
      {...props}
    />
  );
}
