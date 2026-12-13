import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import PresidentIncidents from './PresidentIncidents.jsx';

afterEach(() => cleanup());
const incidents = [
  {
    id: '1',
    title: 'Fuga',
    description: 'Hay agua en el portal.',
    category: 'fontaneria',
    status: 'pendiente',
    createdAt: '2026-12-01T10:00:00Z',
    hasImage: true,
    author: { name: 'Eva', dwelling: '1 A' },
  },
  {
    id: '2',
    title: 'Luz',
    category: 'electricidad',
    status: 'resuelta',
    createdAt: '2026-12-02T10:00:00Z',
    hasImage: false,
    author: { name: 'Luis', dwelling: '2 B' },
  },
];

it('filtra, actualiza el estado y amplía una fotografía', async () => {
  const api = vi.fn(async (path, options) => {
    if (path === '/api/incidents') return { incidents };
    if (path.endsWith('/image')) return { url: 'https://example.test/photo' };
    if (path.endsWith('/messages')) return { messages: [] };
    if (options?.method === 'PATCH') return { id: '1', status: options.body.status };
  });
  render(<PresidentIncidents api={api} />);
  expect(await screen.findByText('Fuga')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /Filtrar incidencias/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Pendiente' }));
  expect(screen.queryByText('Luz')).toBeNull();
  fireEvent.change(screen.getByLabelText('Categoría'), { target: { value: 'electricidad' } });
  expect(screen.getByText('No hay resultados')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Categoría'), { target: { value: 'todas' } });
  fireEvent.click(await screen.findByRole('button', { name: 'Ampliar fotografía de Fuga' }));
  expect(await screen.findByRole('dialog')).toBeTruthy();
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.change(screen.getByLabelText('Cambiar estado de Fuga'), {
    target: { value: 'en_tramite' },
  });
  await waitFor(() =>
    expect(api).toHaveBeenCalledWith('/api/incidents/1/status', {
      method: 'PATCH',
      body: { status: 'en_tramite' },
    }),
  );
  await waitFor(() => expect(screen.queryByText('Fuga')).toBeNull());
  fireEvent.click(screen.getByRole('button', { name: 'En trámite' }));
  expect(screen.getByText('Fuga')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Fuga' }));
  expect(screen.getByText('Hay agua en el portal.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Incidencias de la comunidad' }));
  expect(screen.getByRole('button', { name: 'Fuga' })).toBeTruthy();
});

it('mantiene el estado anterior si falla la actualización', async () => {
  const api = vi.fn(async (path) => {
    if (path === '/api/incidents') return { incidents: [{ ...incidents[0], hasImage: false }] };
    throw new Error('Error');
  });
  render(<PresidentIncidents api={api} />);
  const select = await screen.findByLabelText('Cambiar estado de Fuga');
  fireEvent.change(select, { target: { value: 'en_tramite' } });
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(select.value).toBe('pendiente');
  expect(screen.getByRole('button', { name: 'Actualizar listado' })).toBeTruthy();
});

it('permite reintentar la carga y muestra el estado vacío', async () => {
  const api = vi
    .fn()
    .mockRejectedValueOnce(new Error('Sin conexión'))
    .mockResolvedValueOnce({ incidents: [] });
  render(<PresidentIncidents api={api} />);
  expect(await screen.findByRole('alert')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  expect(await screen.findByText('Todavía no hay incidencias.')).toBeTruthy();
});

it('no permite editar una incidencia resuelta', async () => {
  const api = vi.fn(async () => ({ incidents: [incidents[1]] }));
  render(<PresidentIncidents api={api} />);
  expect((await screen.findByLabelText('Cambiar estado de Luz')).disabled).toBe(true);
});

it('integra el chat privado y permite responder como presidencia desde el detalle', async () => {
  const api = vi.fn(async (path, options) => {
    if (path === '/api/incidents') return { incidents: [incidents[1]] };
    if (options?.method === 'POST')
      return {
        message: {
          id: 'm1',
          senderId: 'president',
          senderRole: 'president',
          body: options.body.body,
          createdAt: '2026-12-13T12:00:00Z',
        },
      };
    return { messages: [] };
  });
  render(<PresidentIncidents api={api} user={{ id: 'president', role: 'president' }} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Luz' }));
  await waitFor(() => expect(screen.getByLabelText('Escribir mensaje').disabled).toBe(false));
  fireEvent.change(screen.getByLabelText('Escribir mensaje'), {
    target: { value: 'Está reparada' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
  expect(await screen.findByText('Está reparada')).toBeTruthy();
  expect(screen.getByText('Tú · Presidencia')).toBeTruthy();
});
