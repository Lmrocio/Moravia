import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import IncidentConversation, { CHAT_REFRESH_MS } from './IncidentConversation.jsx';

const incident = { id: 'ticket-1', title: 'Luz del portal' };
const user = { id: 'resident', role: 'resident' };
const message = {
  id: 'm1',
  senderId: user.id,
  senderRole: 'resident',
  body: 'Sigue apagada',
  createdAt: '2026-12-13T10:00:00Z',
};

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('carga el hilo, envía con el contrato real y refresca sin duplicar mensajes', async () => {
  const api = vi.fn(async (_path, options) =>
    options?.method === 'POST' ? { message } : { messages: [] },
  );
  render(<IncidentConversation api={api} incident={incident} user={user} />);
  await waitFor(() => expect(screen.getByLabelText('Escribir mensaje').disabled).toBe(false));
  fireEvent.change(screen.getByLabelText('Escribir mensaje'), { target: { value: message.body } });
  fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
  expect(await screen.findByText(message.body)).toBeTruthy();
  expect(api).toHaveBeenCalledWith('/api/incidents/ticket-1/messages', {
    method: 'POST',
    body: { body: message.body },
  });
  api.mockResolvedValue({ messages: [message] });
  fireEvent.click(screen.getByRole('button', { name: 'Actualizar mensajes' }));
  await waitFor(() => expect(api).toHaveBeenCalledTimes(3));
  expect(screen.getAllByText(message.body)).toHaveLength(1);
});

it('recibe respuestas automáticamente, pausa en pestañas ocultas y limpia el temporizador', async () => {
  vi.useFakeTimers();
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
  const api = vi.fn().mockResolvedValue({ messages: [] });
  const { unmount } = render(<IncidentConversation api={api} incident={incident} user={user} />);
  await act(async () => {});
  api.mockResolvedValue({
    messages: [{ ...message, id: 'reply', senderRole: 'president', body: 'Ya funciona' }],
  });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(CHAT_REFRESH_MS);
  });
  expect(screen.getByText('Ya funciona')).toBeTruthy();
  visibility.mockReturnValue('hidden');
  await act(async () => {
    await vi.advanceTimersByTimeAsync(CHAT_REFRESH_MS);
  });
  expect(api).toHaveBeenCalledTimes(2);
  visibility.mockReturnValue('visible');
  await act(async () => {
    fireEvent(document, new Event('visibilitychange'));
  });
  expect(api).toHaveBeenCalledTimes(3);
  unmount();
  expect(vi.getTimerCount()).toBe(0);
});

it('permite recuperar una carga fallida sin aparentar que el envío está disponible', async () => {
  const api = vi
    .fn()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue({ messages: [message] });
  render(<IncidentConversation api={api} incident={incident} user={user} />);
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Enviar' }).disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Actualizar mensajes' }));
  expect(await screen.findByText(message.body)).toBeTruthy();
  expect(screen.queryByRole('alert')).toBeNull();
});

it('retira el historial y el formulario cuando el servidor revoca el acceso', async () => {
  const api = vi
    .fn()
    .mockResolvedValueOnce({ messages: [message] })
    .mockRejectedValue(Object.assign(new Error('Forbidden'), { status: 403 }));
  render(<IncidentConversation api={api} incident={incident} user={user} />);
  expect(await screen.findByText(message.body)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Actualizar mensajes' }));
  expect((await screen.findByRole('alert')).textContent).toContain('Ya no tienes acceso');
  expect(screen.queryByText(message.body)).toBeNull();
  expect(screen.queryByLabelText('Escribir mensaje')).toBeNull();
});

it('ignora una respuesta tardía de otra incidencia', async () => {
  let resolveFirst;
  const api = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFirst = resolve;
        }),
    )
    .mockResolvedValue({ messages: [] });
  const { rerender } = render(<IncidentConversation api={api} incident={incident} user={user} />);
  rerender(
    <IncidentConversation api={api} incident={{ id: 'ticket-2', title: 'Ascensor' }} user={user} />,
  );
  await act(async () => {
    resolveFirst({ messages: [message] });
  });
  expect(screen.queryByText(message.body)).toBeNull();
  await waitFor(() => expect(screen.getByLabelText('Escribir mensaje').disabled).toBe(false));
});
