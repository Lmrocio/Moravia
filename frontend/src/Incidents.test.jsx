import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import Incidents from './Incidents.jsx';

afterEach(() => cleanup());
const user = { id: 'resident', role: 'resident' };
const incident = {
  id: 'ticket-1',
  title: 'Luz del portal',
  description: 'No se enciende',
  category: 'electricidad',
  status: 'pendiente',
  createdAt: '2026-12-13T10:00:00Z',
  author: { name: 'Eva', dwelling: '1 A' },
};

it('abre una incidencia propia y conversa sin abandonar su detalle', async () => {
  const api = vi.fn(async (path, options) => {
    if (path === '/api/incidents') return { incidents: [incident] };
    if (options?.method === 'POST')
      return {
        message: {
          id: 'm1',
          body: options.body.body,
          senderId: user.id,
          senderRole: 'resident',
          createdAt: new Date().toISOString(),
        },
      };
    return { messages: [] };
  });
  render(<Incidents api={api} user={user} />);
  fireEvent.click(screen.getByRole('button', { name: 'Ver mis incidencias' }));
  fireEvent.click(await screen.findByRole('button', { name: incident.title }));
  expect(screen.getByText(incident.description)).toBeTruthy();
  await waitFor(() => expect(screen.getByLabelText('Escribir mensaje').disabled).toBe(false));
  fireEvent.change(screen.getByLabelText('Escribir mensaje'), { target: { value: 'Gracias' } });
  fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
  expect(await screen.findByText('Gracias')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Mis incidencias' }));
  expect(await screen.findByRole('button', { name: incident.title })).toBeTruthy();
  expect(screen.queryByRole('log')).toBeNull();
});

it('recupera un error del listado y muestra el estado vacío', async () => {
  const api = vi
    .fn()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue({ incidents: [] });
  render(<Incidents api={api} user={user} />);
  fireEvent.click(screen.getByRole('button', { name: 'Ver mis incidencias' }));
  expect(await screen.findByRole('alert')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar listado' }));
  expect(await screen.findByText('Todavía no has comunicado ninguna incidencia.')).toBeTruthy();
});
