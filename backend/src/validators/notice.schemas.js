import { z } from 'zod';

export const createNoticeSchema = z
  .object({
    title: z
      .string({ error: 'El título es obligatorio' })
      .trim()
      .min(1, { error: 'El título es obligatorio' })
      .max(120, { error: 'El título no puede superar los 120 caracteres' }),
    body: z
      .string({ error: 'El comunicado es obligatorio' })
      .trim()
      .min(1, { error: 'El comunicado es obligatorio' })
      .max(3000, { error: 'El comunicado no puede superar los 3000 caracteres' }),
    isUrgent: z.boolean({ error: 'isUrgent debe ser true o false' }).default(false),
  })
  .strict();

// Parámetros de la URL de GET /api/notices. Llegan siempre como texto.
export const listNoticesQuerySchema = z.object({
  page: z.coerce
    .number({ error: 'La página debe ser un número' })
    .int({ error: 'La página debe ser un número entero' })
    .min(1, { error: 'La página empieza en 1' })
    .default(1),
  limit: z.coerce
    .number({ error: 'El límite debe ser un número' })
    .int({ error: 'El límite debe ser un número entero' })
    .min(1, { error: 'El límite mínimo es 1' })
    .max(50, { error: 'El límite máximo es 50' })
    .default(20),
  urgent: z.enum(['true', 'false'], { error: 'urgent debe ser true o false' }).optional(),
});