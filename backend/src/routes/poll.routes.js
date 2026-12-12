import { Router } from 'express';
import { closePoll, createPoll, getPoll, listPolls, vote } from '../controllers/poll.controller.js';
import { requireAuth } from '../middlewares/requireAuth.js';
import { validateBody } from '../middlewares/validate.js';
import { createPollSchema, voteSchema } from '../validators/poll.schemas.js';

const router = Router();

router.use(requireAuth);
router.get('/', listPolls);
router.post('/', validateBody(createPollSchema), createPoll);
router.get('/:id', getPoll);
router.patch('/:id/close', closePoll);
router.post('/:id/votes', validateBody(voteSchema), vote);

export default router;