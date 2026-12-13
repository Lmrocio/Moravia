import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import CommunityPolls from './CommunityPolls.jsx';

const user = {
  id: 'resident',
  communityId: 'c',
  role: 'resident',
  membershipStatus: 'validated',
  dwellingId: 'house',
};
const open = {
  id: 'one',
  communityId: 'c',
  question: '¿Pintamos el portal?',
  createdAt: '2026-12-13T10:00:00Z',
  status: 'open',
  hasParticipated: false,
  closesAt: null,
  options: [
    { id: 'yes', label: 'Sí' },
    { id: 'no', label: 'No' },
  ],
  results: null,
  totalVotes: null,
};
const closed = {
  ...open,
  status: 'closed',
  results: [
    { id: 'yes', label: 'Sí', count: 3 },
    { id: 'no', label: 'No', count: 1 },
  ],
  totalVotes: 4,
};
afterEach(() => cleanup());

it('adapta question, lee el detalle y confirma un voto con el contrato real', async () => {
  const api = vi.fn(async (path, options) =>
    options?.method === 'POST'
      ? { hasParticipated: true }
      : path === '/api/polls'
        ? { polls: [open] }
        : { poll: open },
  );
  render(<CommunityPolls api={api} user={user} />);
  fireEvent.click(await screen.findByRole('button', { name: /Ver consulta/ }));
  await waitFor(() => expect(screen.getByLabelText('Sí').matches(':disabled')).toBe(false));
  expect(screen.getByRole('heading', { name: open.question })).toBeTruthy();
  fireEvent.click(screen.getByLabelText('Sí'));
  fireEvent.click(screen.getByRole('button', { name: 'Enviar respuesta' }));
  expect(await screen.findByText('Respuesta enviada correctamente.')).toBeTruthy();
  expect(api).toHaveBeenCalledWith('/api/polls/one/votes', {
    method: 'POST',
    body: { optionId: 'yes' },
  });
  expect(screen.getByLabelText('Sí').matches(':disabled')).toBe(true);
  expect(screen.queryByText('Resultados')).toBeNull();
});

it('actualiza el estado tras un conflicto y bloquea un segundo voto', async () => {
  let duplicate = false;
  const api = vi.fn(async (path, options) => {
    if (options?.method === 'POST') {
      duplicate = true;
      throw Object.assign(new Error('Duplicado'), { status: 409 });
    }
    return path === '/api/polls'
      ? { polls: [open] }
      : { poll: { ...open, hasParticipated: duplicate } };
  });
  render(<CommunityPolls api={api} user={user} />);
  fireEvent.click(await screen.findByRole('button', { name: /Ver consulta/ }));
  await waitFor(() => expect(screen.getByLabelText('Sí').matches(':disabled')).toBe(false));
  fireEvent.click(screen.getByLabelText('Sí'));
  fireEvent.click(screen.getByRole('button', { name: 'Enviar respuesta' }));
  expect(await screen.findByText(/Tu vivienda ya ha respondido/)).toBeTruthy();
  expect(screen.getByRole('button', { name: /Reintentar envío|Enviar respuesta/ }).disabled).toBe(
    true,
  );
});

it('actualiza resultados solo después del cierre', async () => {
  let finished = false;
  const api = vi.fn(async (path) =>
    path === '/api/polls' ? { polls: [open] } : { poll: finished ? closed : open },
  );
  render(<CommunityPolls api={api} user={user} />);
  fireEvent.click(await screen.findByRole('button', { name: /Ver consulta/ }));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Actualizar consulta' }).disabled).toBe(false),
  );
  expect(screen.queryByText('Resultados')).toBeNull();
  finished = true;
  fireEvent.click(screen.getByRole('button', { name: 'Actualizar consulta' }));
  expect(await screen.findByText('3 respuestas · 75 %')).toBeTruthy();
  expect(screen.queryByRole('radio')).toBeNull();
});

it('permite crear y cerrar desde presidencia y explica la ausencia de vivienda', async () => {
  const api = vi.fn(async (path, options) => {
    if (options?.method === 'POST') return { poll: { ...open, hasParticipated: null } };
    if (options?.method === 'PATCH') return { poll: { ...closed, hasParticipated: null } };
    return path === '/api/polls' ? { polls: [] } : { poll: { ...open, hasParticipated: null } };
  });
  render(<CommunityPolls api={api} user={{ ...user, role: 'president', dwellingId: null }} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Crear consulta' }));
  fireEvent.change(screen.getByLabelText('Pregunta'), { target: { value: open.question } });
  fireEvent.change(screen.getByLabelText('Opción 1'), { target: { value: 'Sí' } });
  fireEvent.change(screen.getByLabelText('Opción 2'), { target: { value: 'No' } });
  fireEvent.click(screen.getByRole('button', { name: 'Publicar consulta' }));
  expect(await screen.findByText('Consulta publicada correctamente.')).toBeTruthy();
  expect(
    screen.getByText('Para responder necesitas una vivienda validada de la comunidad.'),
  ).toBeTruthy();
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Cerrar consulta' }).disabled).toBe(false),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Cerrar consulta' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar cierre' }));
  expect(await screen.findByText('4 respuestas en total')).toBeTruthy();
  expect(api).toHaveBeenCalledWith('/api/polls/one/close', { method: 'PATCH' });
});

it('distingue un fallo de carga de un listado vacío', async () => {
  const api = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ polls: [] });
  render(<CommunityPolls api={api} user={user} />);
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.queryByText('Todavía no hay consultas')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar consultas' }));
  expect(await screen.findByText('Todavía no hay consultas')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Crear consulta' })).toBeNull();
});

it('descarta consultas de otra comunidad', async () => {
  const api = vi.fn().mockResolvedValue({ polls: [{ ...open, communityId: 'otra' }] });
  render(<CommunityPolls api={api} user={user} />);
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.queryByText(open.question)).toBeNull();
});

it('ignora respuestas tardías al cambiar de comunidad', async () => {
  let finish;
  const api = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    )
    .mockResolvedValue({ polls: [] });
  const { rerender } = render(<CommunityPolls api={api} user={user} />);
  rerender(<CommunityPolls api={api} user={{ ...user, communityId: 'otra' }} />);
  await act(async () => finish({ polls: [open] }));
  expect(await screen.findByText('Todavía no hay consultas')).toBeTruthy();
  expect(screen.queryByText(open.question)).toBeNull();
});

it('retira las consultas al perder el acceso', async () => {
  const api = vi
    .fn()
    .mockResolvedValueOnce({ polls: [open] })
    .mockRejectedValue(Object.assign(new Error('Forbidden'), { status: 403 }));
  render(<CommunityPolls api={api} user={user} />);
  expect(await screen.findByText(open.question)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Actualizar consultas' }));
  expect((await screen.findByRole('alert')).textContent).toContain('Ya no tienes acceso');
  expect(screen.queryByText(open.question)).toBeNull();
});
