import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { errorHandler, notFound } from './middleware/error.js';
import authRoutes from './routes/auth.routes.js';
import rolesRoutes from './routes/roles.routes.js';
import sessionRoutes from './routes/session.routes.js';
import { geminiStatus } from './services/gemini.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow same-origin/non-browser callers (curl, health checks) which send no Origin.
        if (!origin || env.clientOrigin.includes(origin)) return callback(null, true);
        return callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  if (env.nodeEnv !== 'test') app.use(morgan('dev'));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      data: { status: 'up', env: env.nodeEnv, ai: geminiStatus(), time: new Date().toISOString() },
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/roles', rolesRoutes);
  app.use('/api/sessions', sessionRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
