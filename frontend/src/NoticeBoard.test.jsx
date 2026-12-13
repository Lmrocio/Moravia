import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import NoticeBoard from './NoticeBoard.jsx';

const first = {
  id: '1',
  title: 'Revisión del ascensor',
  body: 'El martes no funcionará.',
  isUrgent: false,
  createdAt: '2026-12-01T10:00:00Z',
};
const second = {
  id: '2',
  title: 'Corte de agua',
  body: 'Corte por avería.',
  isUrgent: true,
  createdAt: '2026-12-02T10:00:00Z',
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('presenta los avisos en orden cronológico e identifica los urgentes', () => {
  render(
    <NoticeBoard communityId="community" currentUserRole="resident" notices={[first, second]} />,
  );
  const cards = within(screen.getByLabelText('Avisos de la comunidad')).getAllByRole('article');
  expect(cards).toHaveLength(2);
  expect(within(cards[0]).getByText('Corte de agua')).toBeTruthy();
  expect(within(cards[0]).getByText('Urgente')).toBeTruthy();
  expect(cards[0].className).toContain('notice-card--urgent');
  expect(cards[1].className).not.toContain('notice-card--urgent');
  expect(within(cards[1]).getByText('Presidencia')).toBeTruthy();
  expect(cards[1].querySelector('time').dateTime).toBe(first.createdAt);
  expect(screen.queryByRole('button', { name: 'Publicar aviso' })).toBeNull();
});

it('permite a presidencia publicar y muestra el aviso confirmado sin duplicarlo', async () => {
  const onPublish = vi.fn().mockResolvedValue(second);
  const { rerender } = render(
    <NoticeBoard
      communityId="community"
      currentUserRole="president"
      notices={[]}
      onPublish={onPublish}
    />,
  );
  expect(screen.getByText('Todavía no hay avisos')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Publicar aviso' }));
  fireEvent.change(screen.getByLabelText('Título'), { target: { value: ' Corte de agua ' } });
  fireEvent.change(screen.getByLabelText('Comunicado'), {
    target: { value: ' Corte por avería. ' },
  });
  fireEvent.click(screen.getByRole('checkbox', { name: /Marcar como urgente/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Publicar aviso' }));
  expect(await screen.findByText('Aviso publicado correctamente.')).toBeTruthy();
  expect(onPublish).toHaveBeenCalledWith({
    title: 'Corte de agua',
    body: 'Corte por avería.',
    isUrgent: true,
  });
  expect(screen.getByText('Corte de agua')).toBeTruthy();
  expect(screen.queryByLabelText('Título')).toBeNull();
  rerender(
    <NoticeBoard
      communityId="community"
      currentUserRole="president"
      notices={[second]}
      onPublish={onPublish}
    />,
  );
  expect(screen.getAllByText('Corte de agua')).toHaveLength(1);
});

it('conserva el borrador cuando falla la publicación', async () => {
  const onPublish = vi.fn().mockRejectedValue(new Error('offline'));
  render(
    <NoticeBoard
      communityId="community"
      currentUserRole="president"
      notices={[]}
      onPublish={onPublish}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Publicar aviso' }));
  fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Aviso' } });
  fireEvent.change(screen.getByLabelText('Comunicado'), { target: { value: 'Contenido' } });
  fireEvent.click(screen.getByRole('button', { name: 'Publicar aviso' }));
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.getByLabelText('Título').value).toBe('Aviso');
  expect(screen.getByLabelText('Comunicado').value).toBe('Contenido');
  expect(screen.getByRole('button', { name: 'Reintentar publicación' })).toBeTruthy();
});

it('muestra errores al enviar campos vacíos y permite volver al tablón', () => {
  const onPublish = vi.fn();
  render(
    <NoticeBoard
      communityId="community"
      currentUserRole="president"
      notices={[]}
      onPublish={onPublish}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Publicar aviso' }));
  fireEvent.click(screen.getByRole('button', { name: 'Publicar aviso' }));
  expect(screen.getByText('Introduce un título de entre 1 y 120 caracteres.')).toBeTruthy();
  expect(screen.getByText('Escribe un comunicado de entre 1 y 3.000 caracteres.')).toBeTruthy();
  expect(onPublish).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
  expect(screen.getByText('Todavía no hay avisos')).toBeTruthy();
});

it('impide repetir el envío mientras se publica', async () => {
  let resolve;
  const onPublish = vi.fn(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  render(
    <NoticeBoard
      communityId="community"
      currentUserRole="president"
      notices={[]}
      onPublish={onPublish}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Publicar aviso' }));
  fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Corte de agua' } });
  fireEvent.change(screen.getByLabelText('Comunicado'), { target: { value: 'Corte por avería.' } });
  fireEvent.click(screen.getByRole('button', { name: 'Publicar aviso' }));
  expect(screen.getByRole('button', { name: 'Publicando aviso…' }).disabled).toBe(true);
  resolve(second);
  expect(await screen.findByText('Aviso publicado correctamente.')).toBeTruthy();
});

it('no presenta como vacío un tablón sin servicio conectado', () => {
  render(<NoticeBoard communityId="community" currentUserRole="president" />);
  expect(screen.getByText('Avisos no disponibles')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Publicar aviso' }));
  expect(screen.getByRole('button', { name: 'Publicar aviso' }).disabled).toBe(true);
});

it('recarga tras un error y no conserva avisos locales al cambiar de comunidad', async () => {
  const onRefresh = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce();
  const onPublish = vi.fn().mockResolvedValue(second);
  const { rerender } = render(
    <NoticeBoard
      communityId="a"
      currentUserRole="president"
      notices={[]}
      onRefresh={onRefresh}
      onPublish={onPublish}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Actualizar avisos' }));
  expect(await screen.findByRole('alert')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  fireEvent.click(screen.getByRole('button', { name: 'Publicar aviso' }));
  fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Corte' } });
  fireEvent.change(screen.getByLabelText('Comunicado'), { target: { value: 'Contenido' } });
  fireEvent.click(screen.getByRole('button', { name: 'Publicar aviso' }));
  expect(await screen.findByText('Corte de agua')).toBeTruthy();
  rerender(<NoticeBoard communityId="b" currentUserRole="resident" notices={[]} />);
  expect(screen.queryByText('Corte de agua')).toBeNull();
  expect(screen.getByText('Todavía no hay avisos')).toBeTruthy();
});

it('mantiene los urgentes delante aunque haya avisos normales más recientes', () => {
  render(
    <NoticeBoard
      communityId="community"
      currentUserRole="resident"
      notices={[
        { ...first, createdAt: '2026-12-10T10:00:00Z' },
        { ...second, createdAt: '2026-12-01T10:00:00Z' },
        { ...second, id: '3', title: 'Urgente más reciente', createdAt: '2026-12-03T10:00:00Z' },
      ]}
    />,
  );
  const cards = within(screen.getByLabelText('Avisos de la comunidad')).getAllByRole('article');
  expect(cards.map((card) => card.querySelector('h3').textContent)).toEqual([
    'Urgente más reciente',
    'Corte de agua',
    'Revisión del ascensor',
  ]);
});

it('limita los campos al contrato de la API y enfoca el primer error', () => {
  const onPublish = vi.fn();
  render(
    <NoticeBoard
      communityId="community"
      currentUserRole="president"
      notices={[]}
      onPublish={onPublish}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Publicar aviso' }));
  const title = screen.getByLabelText('Título');
  const body = screen.getByLabelText('Comunicado');
  expect(title.maxLength).toBe(120);
  expect(body.maxLength).toBe(3000);
  fireEvent.submit(title.closest('form'));
  expect(document.activeElement).toBe(title);
  fireEvent.change(title, { target: { value: 'Título válido' } });
  fireEvent.change(body, { target: { value: 'x'.repeat(3001) } });
  fireEvent.submit(title.closest('form'));
  expect(document.activeElement).toBe(body);
  expect(onPublish).not.toHaveBeenCalled();
});
