import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import IncidentForm from './IncidentForm.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('permite elegir una foto, previsualizarla y eliminarla', async () => {
  const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:foto');
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  render(<IncidentForm />);
  fireEvent.click(screen.getByRole('button', { name: 'Añadir fotografía' }));
  const camera = screen.getByLabelText('Usar cámara');
  expect(camera.getAttribute('capture')).toBe('environment');
  const image = new File(['foto'], 'averia.png', { type: 'image/png' });
  fireEvent.change(screen.getByLabelText('Elegir de la galería'), { target: { files: [image] } });
  expect(await screen.findByAltText('Vista previa de la fotografía seleccionada')).toBeTruthy();
  expect(create).toHaveBeenCalledWith(image);
  fireEvent.click(screen.getByRole('button', { name: 'Eliminar fotografía' }));
  expect(screen.queryByAltText('Vista previa de la fotografía seleccionada')).toBeNull();
  expect(revoke).toHaveBeenCalledWith('blob:foto');
  expect(screen.getByRole('button', { name: 'Enviar incidencia' }).disabled).toBe(true);
});

it('rechaza imágenes con formato o tamaño no admitido', () => {
  render(<IncidentForm />);
  fireEvent.click(screen.getByRole('button', { name: 'Añadir fotografía' }));
  const gallery = screen.getByLabelText('Elegir de la galería');
  fireEvent.change(gallery, {
    target: { files: [new File(['texto'], 'archivo.txt', { type: 'text/plain' })] },
  });
  expect(screen.getByRole('alert').textContent).toContain('JPEG, PNG o WebP');
  fireEvent.change(gallery, {
    target: {
      files: [new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'grande.png', { type: 'image/png' })],
    },
  });
  expect(screen.getByRole('alert').textContent).toContain('5 MB');
});

it('conserva los datos en caso de error y muestra la espera mientras se envía', async () => {
  let rejectRequest;
  const submit = vi.fn(
    () =>
      new Promise((resolve, reject) => {
        rejectRequest = reject;
      }),
  );
  render(<IncidentForm onSubmit={submit} />);
  fireEvent.change(screen.getByLabelText('Título de la incidencia'), {
    target: { value: 'Fuga de agua' },
  });
  fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'En la entrada' } });
  fireEvent.change(screen.getByLabelText('Categoría'), { target: { value: 'fontaneria' } });
  fireEvent.click(screen.getByRole('button', { name: 'Enviar incidencia' }));
  expect(screen.getByRole('status').textContent).toContain('Enviando');
  expect(submit).toHaveBeenCalledWith({
    title: 'Fuga de agua',
    description: 'En la entrada',
    category: 'fontaneria',
    photo: null,
  });
  rejectRequest(new Error('No se pudo guardar'));
  expect((await screen.findByRole('alert')).textContent).toContain('No se pudo guardar');
  expect(screen.getByLabelText('Título de la incidencia').value).toBe('Fuga de agua');
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Reintentar envío' }).disabled).toBe(false),
  );
});
