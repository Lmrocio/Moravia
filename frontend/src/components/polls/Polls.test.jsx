import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import Polls from './Polls.jsx';

const options = [
  { id: 'yes', label: 'Sí' },
  { id: 'no', label: 'No' },
];
const openPoll = {
  id: 'one',
  title: '¿Mejoramos el portal?',
  createdAt: '2026-12-10',
  status: 'open',
  hasParticipated: false,
  options,
  results: [{ id: 'yes', label: 'Sí', count: 10 }],
};
afterEach(cleanup);

it('muestra el servicio no disponible sin inventar consultas', () => {
  render(<Polls />);
  expect(screen.getByText('Consultas no disponibles')).toBeTruthy();
});

it('permite votar sin mostrar resultados mientras la consulta está abierta', async () => {
  let finish;
  const vote = vi.fn(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  render(<Polls polls={[openPoll]} onVote={vote} />);
  fireEvent.click(screen.getByRole('button', { name: /Ver consulta/ }));
  expect(screen.queryByText('Resultados')).toBeNull();
  expect(screen.queryByText('10 respuestas en total')).toBeNull();
  expect(screen.getByText(/no garantiza anonimato absoluto/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Enviar respuesta' }).disabled).toBe(true);
  fireEvent.click(screen.getByLabelText('Sí'));
  fireEvent.click(screen.getByRole('button', { name: 'Enviar respuesta' }));
  expect(vote).toHaveBeenCalledWith('one', 'yes');
  expect(screen.getByRole('button', { name: 'Enviando respuesta…' }).disabled).toBe(true);
  finish();
  expect(await screen.findByText('Respuesta enviada correctamente.')).toBeTruthy();
  expect(screen.getByLabelText('Sí').matches(':disabled')).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Consultas vecinales' }));
  fireEvent.click(screen.getByRole('button', { name: /Ver consulta/ }));
  expect(screen.getByLabelText('Sí').matches(':disabled')).toBe(true);
});

it('impide votar a una vivienda que ya participó o cuya participación no se conoce', () => {
  const { rerender } = render(
    <Polls polls={[{ ...openPoll, hasParticipated: true }]} onVote={vi.fn()} />,
  );
  fireEvent.click(screen.getByRole('button', { name: /Ver consulta/ }));
  expect(screen.getByText(/Tu vivienda ya ha respondido/)).toBeTruthy();
  expect(screen.getByLabelText('Sí').matches(':disabled')).toBe(true);
  rerender(<Polls polls={[{ ...openPoll, hasParticipated: undefined }]} onVote={vi.fn()} />);
  expect(screen.getByText(/No se ha podido comprobar/)).toBeTruthy();
  expect(screen.getByLabelText('Sí').matches(':disabled')).toBe(true);
});

it('muestra los resultados únicamente tras el cierre y contempla cero respuestas', () => {
  const closed = {
    ...openPoll,
    status: 'closed',
    results: [
      { id: 'yes', label: 'Sí', count: 3 },
      { id: 'no', label: 'No', count: 1 },
    ],
  };
  const { rerender } = render(<Polls polls={[closed]} />);
  fireEvent.click(screen.getByRole('button', { name: /Ver consulta/ }));
  expect(screen.getByText('4 respuestas en total')).toBeTruthy();
  expect(screen.getByText('3 respuestas · 75 %')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Enviar respuesta' })).toBeNull();
  rerender(<Polls polls={[{ ...closed, results: [] }]} />);
  expect(screen.getByText('Esta consulta terminó sin respuestas.')).toBeTruthy();
});

it('bloquea un nuevo intento tras un conflicto de participación', async () => {
  const vote = vi.fn().mockRejectedValue({ status: 409 });
  render(<Polls polls={[openPoll]} onVote={vote} />);
  fireEvent.click(screen.getByRole('button', { name: /Ver consulta/ }));
  fireEvent.click(screen.getByLabelText('Sí'));
  fireEvent.click(screen.getByRole('button', { name: 'Enviar respuesta' }));
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.getByLabelText('Sí').matches(':disabled')).toBe(true);
});
