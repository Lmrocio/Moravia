import { useEffect, useState } from 'react';
import NoticeBoard from './NoticeBoard.jsx';

function parseNotice(value) {
  const notice = value?.notice ?? value;
  const id = notice?.id ?? notice?._id;
  if (
    !id ||
    !notice.title ||
    !notice.body ||
    !notice.createdAt ||
    typeof notice.isUrgent !== 'boolean'
  ) {
    throw new Error('Respuesta de aviso no válida');
  }
  return { ...notice, id: String(id) };
}

async function loadNotices(api) {
  const response = await api('/api/notices');
  const notices = Array.isArray(response) ? response : response?.notices;
  if (!Array.isArray(notices)) throw new Error('Respuesta de avisos no válida');
  return notices.map(parseNotice);
}

function CommunityNoticeContent({ api, user }) {
  const [notices, setNotices] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    loadNotices(api)
      .then((result) => {
        if (active) {
          setNotices(result);
          setLoadError(false);
        }
      })
      .catch(() => {
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api]);

  async function refresh() {
    try {
      setNotices(await loadNotices(api));
      setLoadError(false);
    } catch (error) {
      setLoadError(true);
      throw error;
    }
  }
  async function publish(fields) {
    return parseNotice(await api('/api/notices', { method: 'POST', body: fields }));
  }
  return (
    <NoticeBoard
      communityId={user.communityId}
      currentUserRole={user.role}
      notices={notices}
      loading={loading}
      loadError={loadError}
      onRefresh={refresh}
      onPublish={user.role === 'president' ? publish : undefined}
    />
  );
}

export default function CommunityNotices({ api, user }) {
  return <CommunityNoticeContent key={user.communityId} api={api} user={user} />;
}
