import { z } from 'zod';
import { TICKET_CATEGORIES } from '../models/Ticket.js';

// Los campos llegan como texto: en JSON o en un formulario multipart con la foto.
export const createTicketSchema = z.object({
  title: z
    .string({ error: 'El título es obligatorio' })
    .trim()
    .min(3, { error: 'El título debe tener al menos 3 caracteres' })
    .max(100, { error: 'El título no puede superar los 100 caracteres' }),
  description: z
    .string({ error: 'La descripción es obligatoria' })
    .trim()
    .min(10, { error: 'La descripción debe tener al menos 10 caracteres' })
    .max(2000, { error: 'La descripción no puede superar los 2000 caracteres' }),
  category: z.enum(TICKET_CATEGORIES, { error: 'La categoría no es válida' }),
});
// Mensaje del chat privado de una incidencia.
export const sendMessageSchema = z
  .object({
    body: z
      .string({ error: 'El mensaje es obligatorio' })
      .trim()
      .min(1, { error: 'El mensaje no puede estar vacío' })
      .max(1000, { error: 'El mensaje no puede superar los 1000 caracteres' }),
  })
  .strict();