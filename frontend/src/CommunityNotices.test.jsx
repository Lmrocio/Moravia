import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import CommunityNotices from './CommunityNotices.jsx';

afterEach(() => cleanup());

it('consulta los avisos reales y publica mediante el endpoint previsto', async () => {
  const notice = {
    id: 'notice-1',
    title: 'Revisión',
    body: 'Mañana por la mañana',
    isUrgent: false,
    createdAt: '2026-12-01T10:00:00Z',
  };
  const api = vi.fn(async (path, options) => {
    if (options?.method === 'POST') return { notice };
    return { notices: [] };
  });
  render(<CommunityNotices api={api} user={{ communityId: 'c', role: 'president' }} />);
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
});

it('muestra un error recuperable si la API todavía no está disponible', async () => {
  const api = vi.fn().mockRejectedValue(new Error('No disponible'));
  render(<CommunityNotices api={api} user={{ communityId: 'c', role: 'resident' }} />);
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Publicar aviso' })).toBeNull();
});
