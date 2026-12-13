import { Router } from 'express';
import { z } from 'zod';
import {
  getIncident,
  listIncidents,
  listMessages,
  sendMessage,
  updateIncidentStatus,
} from '../controllers/incident.controller.js';
import { requireAuth } from '../middlewares/requireAuth.js';
import { validateBody } from '../middlewares/validate.js';
import { sendMessageSchema } from '../validators/ticket.schemas.js';

const router = Router();
const statusSchema = z.object({ status: z.enum(['pendiente', 'en_tramite', 'resuelta']) }).strict();
router.use(requireAuth);
router.get('/', listIncidents);
router.patch('/:id/status', validateBody(statusSchema), updateIncidentStatus);
router.get('/:id', getIncident);
router.get('/:id/messages', listMessages);
router.post('/:id/messages', validateBody(sendMessageSchema), sendMessage);
export default router;