import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  answerSchema,
  createSession,
  createSessionSchema,
  deleteSession,
  finishSession,
  getSession,
  getStats,
  listSchema,
  listSessions,
  practiceAgain,
  submitAnswer,
} from '../controllers/session.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();

// Generation and grading are the paid calls — cap them per user, not per IP.
const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => req.user?._id?.toString() || req.ip,
  message: { ok: false, error: { message: 'Slow down a moment — too many AI requests' } },
});

router.use(requireAuth);

router.route('/')
  .post(aiLimiter, validate(createSessionSchema), createSession)
  .get(validate(listSchema, 'query'), listSessions);

router.get('/stats', getStats);

router.get('/:id', getSession);
router.delete('/:id', deleteSession);
router.post('/:id/answers', aiLimiter, validate(answerSchema), submitAnswer);
router.post('/:id/finish', aiLimiter, finishSession);
router.post('/:id/practice-again', aiLimiter, practiceAgain);

export default router;
