import { z } from 'zod';

const MAX_DAYS_OPEN = 365;

export const createPollSchema = z
  .object({
    question: z
      .string({ error: 'La pregunta es obligatoria' })
      .trim()
      .min(5, { error: 'La pregunta debe tener al menos 5 caracteres' })
      .max(200, { error: 'La pregunta no puede superar los 200 caracteres' }),
    options: z
      .array(
        z
          .string({ error: 'Cada opción debe ser un texto' })
          .trim()
          .min(1, { error: 'Las opciones no pueden estar vacías' })
          .max(100, { error: 'Cada opción puede tener como máximo 100 caracteres' }),
        { error: 'Las opciones deben ser una lista' },
      )
      .min(2, { error: 'Añade al menos 2 opciones' })
      .max(10, { error: 'Puedes añadir como máximo 10 opciones' })
      .refine(
        (options) => new Set(options.map((o) => o.toLocaleLowerCase('es'))).size === options.length,
        { error: 'Las opciones no pueden repetirse' },
      ),
    closesAt: z.iso
      .datetime({ offset: true, error: 'La fecha de cierre no es válida' })
      .transform((value) => new Date(value))
      .refine((date) => date > new Date(), { error: 'La fecha de cierre debe ser futura' })
      .refine((date) => date <= new Date(Date.now() + MAX_DAYS_OPEN * 24 * 60 * 60 * 1000), {
        error: `La consulta puede estar abierta como máximo ${MAX_DAYS_OPEN} días`,
      })
      .optional(),
  })
  .strict();

export const voteSchema = z
  .object({
    optionId: z.string({ error: 'Elige una opción' }).min(1, { error: 'Elige una opción' }),
  })
  .strict();