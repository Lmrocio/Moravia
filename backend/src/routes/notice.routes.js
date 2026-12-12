import { Router } from 'express';
import { createNotice, listNotices } from '../controllers/notice.controller.js';
import { requireAuth } from '../middlewares/requireAuth.js';
import { requireCommunityRole } from '../middlewares/requireCommunityRole.js';
import { validateBody } from '../middlewares/validate.js';
import { ROLES } from '../models/User.js';
import { createNoticeSchema } from '../validators/notice.schemas.js';

const router = Router();

router.use(requireAuth);
router.get('/', requireCommunityRole(ROLES.PRESIDENT, ROLES.RESIDENT), listNotices);
// El rol se comprueba antes de validar el cuerpo: un vecino recibe 403 aunque envíe datos válidos.
router.post(
  '/',
  requireCommunityRole(ROLES.PRESIDENT),
  validateBody(createNoticeSchema),
  createNotice,
);

export default router;