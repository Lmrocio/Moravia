import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import CommunityNotices from './CommunityNotices.jsx';

afterEach(() => cleanup());
const user = {
  id: 'president',
  communityId: 'c',
  role: 'president',
  membershipStatus: 'validated',
};
const notice = {
  id: 'notice-1',
  communityId: 'c',
  title: 'Revisión',
  body: 'Mañana por la mañana',
  isUrgent: false,
  createdAt: '2026-12-01T10:00:00Z',
};
function page(notices = [], current = 1, total = notices.length) {
  return {
    notices,
    pagination: { page: current, limit: 20, total, totalPages: Math.ceil(total / 20) },
  };
}
const resident = { ...user, id: 'resident', role: 'resident' };

it('consulta los avisos reales y publica mediante el endpoint previsto', async () => {
  let published = false;
  const api = vi.fn(async (_path, options) => {
    if (options?.method === 'POST') {
      published = true;
      return { notice };
    }
    return page(published ? [notice] : []);
  });
  render(<CommunityNotices api={api} user={user} />);
  expect(await screen.findByText('Todavía no hay avisos')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Publicar aviso' }));
  fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Revisión' } });
  fireEvent.change(screen.getByLabelText('Comunicado'), {
    target: { value: 'Mañana por la mañana' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Publicar aviso' }));
  expect(await screen.findByText('Aviso publicado correctamente.')).toBeTruthy();
  expect(api).toHaveBeenCalledWith('/api/notices', {
    method: 'POST',
    body: { title: 'Revisión', body: 'Mañana por la mañana', isUrgent: false },
  });
  expect(screen.getAllByRole('article')).toHaveLength(1);
});

it('carga páginas adicionales, elimina solapamientos y reinicia al actualizar', async () => {
  const first = Array.from({ length: 20 }, (_, i) => ({
    ...notice,
    id: 'n' + i,
    title: 'Aviso ' + i,
  }));
  const extra = { ...notice, id: 'extra', title: 'Último aviso' };
  const api = vi.fn(async (path) =>
    path.includes('page=2') ? page([first[19], extra], 2, 21) : page(first, 1, 21),
  );
  render(<CommunityNotices api={api} user={resident} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Cargar más avisos' }));
  expect(await screen.findByText('Último aviso')).toBeTruthy();
  expect(screen.getAllByRole('article')).toHaveLength(21);
  expect(api).toHaveBeenCalledWith('/api/notices?page=2&limit=20');
  expect(screen.queryByRole('button', { name: 'Cargar más avisos' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Actualizar avisos' }));
  await waitFor(() => expect(screen.queryByText('Último aviso')).toBeNull());
  expect(screen.getAllByRole('article')).toHaveLength(20);
});

it('conserva los avisos al fallar la siguiente página y permite reintentar', async () => {
  const api = vi
    .fn()
    .mockResolvedValueOnce(page([notice], 1, 21))
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(page([{ ...notice, id: 'n2', title: 'Otro aviso' }], 2, 21));
  render(<CommunityNotices api={api} user={resident} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Cargar más avisos' }));
  expect((await screen.findByRole('alert')).textContent).toContain('cargar más');
  expect(screen.getByText('Revisión')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar carga' }));
  expect(await screen.findByText('Otro aviso')).toBeTruthy();
});

it('muestra un error recuperable si la API todavía no está disponible', async () => {
  const api = vi.fn().mockRejectedValueOnce(new Error('No disponible')).mockResolvedValue(page());
  render(<CommunityNotices api={api} user={resident} />);
  expect(await screen.findByRole('alert')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  expect(await screen.findByText('Todavía no hay avisos')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Publicar aviso' })).toBeNull();
});

it('no presenta como vacío un contrato inválido o avisos de otra comunidad', async () => {
  const api = vi
    .fn()
    .mockResolvedValueOnce({ notices: [] })
    .mockResolvedValueOnce(page([{ ...notice, communityId: 'otra' }]));
  render(<CommunityNotices api={api} user={resident} />);
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.queryByText('Todavía no hay avisos')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  await waitFor(() => expect(api).toHaveBeenCalledTimes(2));
  expect(screen.queryByText('Revisión')).toBeNull();
});

it('ignora las respuestas tardías al cambiar de comunidad', async () => {
  let resolveFirst;
  const api = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFirst = resolve;
        }),
    )
    .mockResolvedValue(page());
  const { rerender } = render(<CommunityNotices api={api} user={resident} />);
  rerender(<CommunityNotices api={api} user={{ ...resident, communityId: 'otra' }} />);
  await act(async () => {
    resolveFirst(page([notice]));
  });
  expect(await screen.findByText('Todavía no hay avisos')).toBeTruthy();
  expect(screen.queryByText('Revisión')).toBeNull();
});

it('retira el historial cuando el servidor revoca el acceso', async () => {
  const api = vi
    .fn()
    .mockResolvedValueOnce(page([notice]))
    .mockRejectedValue(Object.assign(new Error('Forbidden'), { status: 403 }));
  render(<CommunityNotices api={api} user={resident} />);
  expect(await screen.findByText('Revisión')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Actualizar avisos' }));
  expect((await screen.findByRole('alert')).textContent).toContain('Ya no tienes acceso');
  expect(screen.queryByText('Revisión')).toBeNull();
});

it('mantiene la publicación confirmada aunque falle la recarga posterior', async () => {
  const api = vi
    .fn()
    .mockResolvedValueOnce(page())
    .mockResolvedValueOnce({ notice })
    .mockRejectedValue(new Error('GET offline'));
  render(<CommunityNotices api={api} user={user} />);
  await screen.findByText('Todavía no hay avisos');
  fireEvent.click(screen.getByRole('button', { name: 'Publicar aviso' }));
  fireEvent.change(screen.getByLabelText('Título'), { target: { value: notice.title } });
  fireEvent.change(screen.getByLabelText('Comunicado'), { target: { value: notice.body } });
  fireEvent.click(screen.getByRole('button', { name: 'Publicar aviso' }));
  expect(await screen.findByText('Aviso publicado correctamente.')).toBeTruthy();
  expect(
    within(screen.getByLabelText('Avisos de la comunidad')).getAllByRole('article'),
  ).toHaveLength(1);
  expect(screen.queryByRole('button', { name: 'Reintentar publicación' })).toBeNull();
});

it('retira el formulario cuando la presidencia pierde el permiso de publicar', async () => {
  const api = vi
    .fn()
    .mockResolvedValueOnce(page())
    .mockRejectedValue(Object.assign(new Error('Forbidden'), { status: 403 }));
  render(<CommunityNotices api={api} user={user} />);
  await screen.findByText('Todavía no hay avisos');
  fireEvent.click(screen.getByRole('button', { name: 'Publicar aviso' }));
  fireEvent.change(screen.getByLabelText('Título'), { target: { value: notice.title } });
  fireEvent.change(screen.getByLabelText('Comunicado'), { target: { value: notice.body } });
  fireEvent.click(screen.getByRole('button', { name: 'Publicar aviso' }));
  expect((await screen.findByRole('alert')).textContent).toContain('Ya no tienes permiso');
  expect(screen.queryByLabelText('Título')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Publicar aviso' })).toBeNull();
});
