import { Router } from 'express';
import { z } from 'zod';
import { listIncidents, updateIncidentStatus } from '../controllers/incident.controller.js';
import { requireAuth } from '../middlewares/requireAuth.js';
import { validateBody } from '../middlewares/validate.js';

const router = Router();
const statusSchema = z.object({ status: z.enum(['pendiente', 'en_tramite', 'resuelta']) }).strict();
router.use(requireAuth);
router.get('/', listIncidents);
router.patch('/:id/status', validateBody(statusSchema), updateIncidentStatus);
export default router;
