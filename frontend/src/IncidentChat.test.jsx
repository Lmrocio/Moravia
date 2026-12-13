import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import IncidentChat from './IncidentChat.jsx';

const incident = { id: 'ticket-1', title: 'Luz del portal', status: 'Pendiente' };
const residentMessage = {
  id: '1',
  senderId: 'resident',
  senderRole: 'resident',
  body: 'No funciona la luz',
  createdAt: '2026-12-02T10:30:00Z',
};
const presidentMessage = {
  id: '2',
  senderId: 'president',
  senderRole: 'president',
  body: 'Lo revisaremos',
  createdAt: '2026-12-02T11:30:00Z',
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('muestra mensajes de ambos roles, sus fechas y los nuevos mensajes recibidos', () => {
  const { rerender } = render(
    <IncidentChat incident={incident} currentUserId="resident" messages={[residentMessage]} />,
  );
  expect(screen.getByText('Tú')).toBeTruthy();
  expect(screen.getByText('No funciona la luz').closest('article').className).toContain('resident');
  expect(
    screen.getByText('No funciona la luz').closest('article').querySelector('time').dateTime,
  ).toBe('2026-12-02T10:30:00.000Z');
  rerender(
    <IncidentChat
      incident={incident}
      currentUserId="resident"
      messages={[residentMessage, presidentMessage]}
    />,
  );
  expect(screen.getByText('Presidencia')).toBeTruthy();
  expect(screen.getByText('Lo revisaremos').closest('article').className).toContain('president');
});

it('presenta la conversación desde presidencia según su diseño', () => {
  const { rerender } = render(
    <IncidentChat incident={incident} currentUserId="president" currentUserRole="president" />,
  );
  expect(screen.getByText('Escribe al vecino sobre esta incidencia.')).toBeTruthy();
  rerender(
    <IncidentChat
      incident={incident}
      currentUserId="president"
      currentUserRole="president"
      messages={[residentMessage, presidentMessage]}
    />,
  );
  expect(
    screen.getByText(
      'Conversación privada entre presidencia y el vecino que comunicó la incidencia.',
    ),
  ).toBeTruthy();
  expect(screen.getByText('Tú · Presidencia')).toBeTruthy();
  expect(screen.getByText('Vecino')).toBeTruthy();
  expect(screen.getByText('Lo revisaremos').closest('article').className).toContain('president');
  expect(screen.getByText('Lo revisaremos').closest('li').className).toContain('mine');
  expect(screen.getByText('No funciona la luz').closest('article').className).toContain('resident');
});

it('desplaza la conversación al último mensaje al recibir y al enviar', async () => {
  const height = vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(1200);
  const onSend = vi.fn(async () => residentMessage);
  const { rerender } = render(
    <IncidentChat incident={incident} currentUserId="resident" messages={[]} onSend={onSend} />,
  );
  const history = screen.getByRole('log');
  history.scrollTop = 0;
  rerender(
    <IncidentChat
      incident={incident}
      currentUserId="resident"
      messages={[presidentMessage]}
      onSend={onSend}
    />,
  );
  await waitFor(() => expect(history.scrollTop).toBe(1200));
  history.scrollTop = 0;
  fireEvent.change(screen.getByLabelText('Escribir mensaje'), {
    target: { value: ' No funciona la luz ' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
  expect(await screen.findByText('No funciona la luz')).toBeTruthy();
  expect(onSend).toHaveBeenCalledWith('No funciona la luz');
  await waitFor(() => expect(history.scrollTop).toBe(1200));
  expect(screen.getByLabelText('Escribir mensaje').value).toBe('');
  expect(height).toHaveBeenCalled();
});

it('conserva el borrador cuando falla el envío y permite reintentar sin duplicar', async () => {
  const onSend = vi
    .fn()
    .mockRejectedValueOnce(new Error('sin conexión'))
    .mockResolvedValueOnce(residentMessage);
  const { rerender } = render(
    <IncidentChat incident={incident} currentUserId="resident" onSend={onSend} />,
  );
  fireEvent.change(screen.getByLabelText('Escribir mensaje'), {
    target: { value: 'No funciona la luz' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.getByLabelText('Escribir mensaje').value).toBe('No funciona la luz');
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar envío' }));
  expect(await screen.findByText('No funciona la luz')).toBeTruthy();
  rerender(
    <IncidentChat
      incident={incident}
      currentUserId="resident"
      messages={[residentMessage]}
      onSend={onSend}
    />,
  );
  expect(within(screen.getByRole('log')).getAllByText('No funciona la luz')).toHaveLength(1);
});

it('no aparenta enviar mensajes si el servicio aún no está conectado', () => {
  render(<IncidentChat incident={incident} currentUserId="resident" />);
  expect(screen.getByText('Todavía no hay mensajes.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Enviar' }).disabled).toBe(true);
  expect(screen.getByText('El envío de mensajes aún no está disponible.')).toBeTruthy();
});

it('permite reintentar la actualización después de un error de carga', async () => {
  const onRefresh = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce();
  render(<IncidentChat incident={incident} currentUserId="resident" onRefresh={onRefresh} />);
  fireEvent.click(screen.getByRole('button', { name: 'Actualizar mensajes' }));
  expect(await screen.findByRole('alert')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Actualizar mensajes' }));
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  expect(onRefresh).toHaveBeenCalledTimes(2);
});

it('limpia el estado al abrir otra incidencia', async () => {
  const { rerender } = render(
    <IncidentChat incident={incident} currentUserId="resident" onSend={vi.fn()} />,
  );
  fireEvent.change(screen.getByLabelText('Escribir mensaje'), { target: { value: 'Borrador' } });
  rerender(
    <IncidentChat
      incident={{ id: 'ticket-2', title: 'Otra incidencia' }}
      currentUserId="resident"
      onSend={vi.fn()}
    />,
  );
  expect(screen.getByLabelText('Escribir mensaje').value).toBe('');
});

it('no mueve el historial al refrescar si no ha llegado ningún mensaje nuevo', () => {
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(1200);
  const { rerender } = render(<IncidentChat incident={incident} messages={[residentMessage]} />);
  const history = screen.getByRole('log');
  history.scrollTop = 100;
  rerender(<IncidentChat incident={incident} messages={[{ ...residentMessage }]} />);
  expect(history.scrollTop).toBe(100);
});

it('impide enviar texto vacío o demasiado largo y conserva el borrador si el hilo está lleno', async () => {
  const onSend = vi.fn().mockRejectedValue(Object.assign(new Error('Límite'), { status: 409 }));
  render(<IncidentChat incident={incident} onSend={onSend} />);
  const input = screen.getByLabelText('Escribir mensaje');
  expect(input.maxLength).toBe(1000);
  fireEvent.change(input, { target: { value: '   ' } });
  fireEvent.submit(input.closest('form'));
  fireEvent.change(input, { target: { value: 'x'.repeat(1001) } });
  fireEvent.submit(input.closest('form'));
  expect(onSend).not.toHaveBeenCalled();
  fireEvent.change(input, { target: { value: 'Mensaje pendiente' } });
  fireEvent.submit(input.closest('form'));
  expect((await screen.findByRole('alert')).textContent).toContain('máximo de mensajes');
  expect(input.value).toBe('Mensaje pendiente');
});
