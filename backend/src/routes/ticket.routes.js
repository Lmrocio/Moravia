import { Router } from 'express';
import { createTicket, getTicketImage } from '../controllers/ticket.controller.js';
import { requireAuth } from '../middlewares/requireAuth.js';
import { ticketImageUpload } from '../middlewares/upload.js';
import { validateBody } from '../middlewares/validate.js';
import { createTicketSchema } from '../validators/ticket.schemas.js';

const router = Router();

// requireAuth va antes que la subida: sin sesión no se llega a leer el archivo.
router.post('/', requireAuth, ticketImageUpload, validateBody(createTicketSchema), createTicket);
router.get('/:id/image', requireAuth, getTicketImage);

export default router;