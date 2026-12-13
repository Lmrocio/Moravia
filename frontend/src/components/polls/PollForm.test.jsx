import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import PollForm from './PollForm.jsx';

afterEach(() => cleanup());

it('valida la pregunta y las opciones duplicadas antes de llamar a la API', () => {
  const onCreate = vi.fn();
  render(<PollForm onCreate={onCreate} onCreated={vi.fn()} onCancel={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Publicar consulta' }));
  expect(document.activeElement).toBe(screen.getByLabelText('Pregunta'));
  fireEvent.change(screen.getByLabelText('Pregunta'), { target: { value: '¿Pintamos?' } });
  fireEvent.change(screen.getByLabelText('Opción 1'), { target: { value: 'Sí' } });
  fireEvent.change(screen.getByLabelText('Opción 2'), { target: { value: 'sí' } });
  fireEvent.click(screen.getByRole('button', { name: 'Publicar consulta' }));
  expect(screen.getByRole('alert').textContent).toContain('opciones diferentes');
  expect(onCreate).not.toHaveBeenCalled();
});

it('permite añadir y quitar opciones y conserva el borrador tras un error', async () => {
  const onCreate = vi.fn().mockRejectedValue(new Error('offline'));
  render(<PollForm onCreate={onCreate} onCreated={vi.fn()} onCancel={vi.fn()} />);
  fireEvent.change(screen.getByLabelText('Pregunta'), { target: { value: '¿Pintamos?' } });
  fireEvent.change(screen.getByLabelText('Opción 1'), { target: { value: 'Sí' } });
  fireEvent.change(screen.getByLabelText('Opción 2'), { target: { value: 'No' } });
  fireEvent.click(screen.getByRole('button', { name: 'Añadir opción' }));
  fireEvent.change(screen.getByLabelText('Opción 3'), { target: { value: 'Más adelante' } });
  fireEvent.click(screen.getByRole('button', { name: 'Eliminar opción 3' }));
  fireEvent.click(screen.getByRole('button', { name: 'Publicar consulta' }));
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.getByLabelText('Pregunta').value).toBe('¿Pintamos?');
  expect(screen.getByLabelText('Opción 1').value).toBe('Sí');
  expect(onCreate).toHaveBeenCalledWith({ question: '¿Pintamos?', options: ['Sí', 'No'] });
});

it('rechaza una fecha pasada sin publicar', () => {
  const onCreate = vi.fn();
  render(<PollForm onCreate={onCreate} onCreated={vi.fn()} onCancel={vi.fn()} />);
  fireEvent.change(screen.getByLabelText('Pregunta'), { target: { value: '¿Pintamos?' } });
  fireEvent.change(screen.getByLabelText('Opción 1'), { target: { value: 'Sí' } });
  fireEvent.change(screen.getByLabelText('Opción 2'), { target: { value: 'No' } });
  fireEvent.change(screen.getByLabelText('Fecha de cierre (opcional)'), {
    target: { value: '2020-01-01T10:00' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Publicar consulta' }));
  expect(screen.getByRole('alert').textContent).toContain('fecha futura');
  expect(onCreate).not.toHaveBeenCalled();
});
