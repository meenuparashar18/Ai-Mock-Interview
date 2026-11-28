import { Router } from 'express';
import { DIFFICULTIES, ROLES } from '../data/roles.js';
import { geminiStatus } from '../services/gemini.js';

const router = Router();

router.get('/', (_req, res) => {
  res.json({
    ok: true,
    data: {
      roles: ROLES,
      difficulties: DIFFICULTIES,
      ai: geminiStatus(),
    },
  });
});

export default router;
