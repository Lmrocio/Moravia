import { useCallback, useEffect, useRef, useState } from 'react';
import NoticeBoard from './NoticeBoard.jsx';

const PAGE_SIZE = 20;

function parseNotice(value, communityId) {
  const notice = value?.notice ?? value;
  const id = notice?.id ?? notice?._id;
  if (
    typeof id !== 'string' ||
    !id ||
    typeof notice.title !== 'string' ||
    !notice.title.trim() ||
    typeof notice.body !== 'string' ||
    !notice.body.trim() ||
    !notice.createdAt ||
    Number.isNaN(Date.parse(notice.createdAt)) ||
    typeof notice.isUrgent !== 'boolean' ||
    (notice.communityId != null && String(notice.communityId) !== String(communityId))
  )
    throw new Error('Respuesta de aviso no válida');
  return { ...notice, id };
}

function mergeNotices(current, incoming) {
  return [...new Map([...current, ...incoming].map((notice) => [notice.id, notice])).values()];
}

async function loadNotices(api, communityId, page) {
  const path = page === 1 ? '/api/notices' : '/api/notices?page=' + page + '&limit=' + PAGE_SIZE;
  const response = await api(path);
  const pagination = response?.pagination;
  if (
    !Array.isArray(response?.notices) ||
    !pagination ||
    ![pagination.page, pagination.limit, pagination.total, pagination.totalPages].every(
      Number.isSafeInteger,
    ) ||
    pagination.page !== page ||
    pagination.limit < 1 ||
    pagination.limit > 50 ||
    pagination.total < 0 ||
    pagination.totalPages !== Math.ceil(pagination.total / pagination.limit)
  )
    throw new Error('Respuesta de avisos no válida');
  return {
    notices: response.notices.map((notice) => parseNotice(notice, communityId)),
    pagination,
  };
}

function CommunityNoticeContent({ api, user }) {
  const [notices, setNotices] = useState(null);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const [blocked, setBlocked] = useState(null);
  const [publishDenied, setPublishDenied] = useState(false);
  const active = useRef(false);
  const version = useRef(0);

  const loadPage = useCallback(
    async (page, replace) => {
      const requestVersion = ++version.current;
      setLoading(replace);
      setLoadingMore(!replace);
      setLoadMoreError(false);
      try {
        const result = await loadNotices(api, user.communityId, page);
        if (active.current && requestVersion === version.current) {
          setNotices((current) =>
            replace ? result.notices : mergeNotices(current ?? [], result.notices),
          );
          setPagination(result.pagination);
          setLoadError(false);
          setBlocked(null);
        }
      } catch (error) {
        if (active.current && requestVersion === version.current) {
          if (replace) setLoadError(true);
          else setLoadMoreError(true);
          if ([401, 403].includes(error.status)) {
            setBlocked(error.status);
            setNotices(null);
            setPagination(null);
          }
        }
        throw error;
      } finally {
        if (active.current && requestVersion === version.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [api, user.communityId],
  );

  useEffect(() => {
    active.current = true;
    loadPage(1, true).catch(() => {});
    return () => {
      active.current = false;
      version.current++;
    };
  }, [loadPage]);

  async function publish(fields) {
    try {
      const notice = parseNotice(
        await api('/api/notices', { method: 'POST', body: fields }),
        user.communityId,
      );
      if (active.current) {
        setNotices((current) => mergeNotices(current ?? [], [notice]));
        // Un POST confirmado sigue siendo correcto aunque falle el GET posterior.
        loadPage(1, true).catch(() => {});
      }
      return notice;
    } catch (error) {
      if (active.current && error.status === 403) setPublishDenied(true);
      if (active.current && error.status === 401) {
        version.current++;
        setBlocked(401);
        setNotices(null);
      }
      throw error;
    }
  }

  if (blocked) {
    return (
      <section className="notice-board" aria-label="Tablón no disponible">
        <p role="alert">
          {blocked === 401
            ? 'Tu sesión ha caducado. Inicia sesión para consultar el tablón.'
            : 'Ya no tienes acceso al tablón de esta comunidad.'}
        </p>
        <button
          className="notice-board-refresh"
          type="button"
          onClick={() => loadPage(1, true).catch(() => {})}
        >
          Reintentar tablón
        </button>
      </section>
    );
  }

  return (
    <>
      {publishDenied && (
        <p className="notice-board-error" role="alert">
          Ya no tienes permiso para publicar. Puedes seguir consultando los avisos.
        </p>
      )}
      <NoticeBoard
        communityId={user.communityId}
        currentUserRole={publishDenied ? 'resident' : user.role}
        notices={notices}
        pagination={pagination}
        loading={loading}
        loadingMore={loadingMore}
        loadError={loadError}
        loadMoreError={loadMoreError}
        onRefresh={() => loadPage(1, true)}
        onLoadMore={
          pagination && pagination.page < pagination.totalPages
            ? () => {
                if (loading || loadingMore) return Promise.resolve();
                return loadPage(pagination.page + 1, false);
              }
            : undefined
        }
        onPublish={user.role === 'president' && !publishDenied ? publish : undefined}
      />
    </>
  );
}

export default function CommunityNotices({ api, user }) {
  return (
    <CommunityNoticeContent
      key={[user.id, user.communityId, user.role, user.membershipStatus].join(':')}
      api={api}
      user={user}
    />
  );
}
