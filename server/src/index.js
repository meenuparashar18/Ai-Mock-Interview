import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env, isGeminiConfigured } from './config/env.js';

async function bootstrap() {
  try {
    await connectDB();
  } catch (err) {
    console.error('[boot] could not connect to MongoDB:', err.message);
    console.error('[boot] check MONGODB_URI in server/.env (is mongod running?)');
    process.exit(1);
  }

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`\n  IntervuAI API  →  http://localhost:${env.port}`);
    console.log(`  env            →  ${env.nodeEnv}`);
    console.log(`  cors origins   →  ${env.clientOrigin.join(', ')}`);
    console.log(
      `  gemini         →  ${isGeminiConfigured() ? `${env.gemini.model} (live)` : 'NOT configured — offline scoring mode'}\n`
    );
  });

  const shutdown = async (signal) => {
    console.log(`\n[boot] ${signal} received, shutting down`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('unhandledRejection', (reason) => console.error('[boot] unhandled rejection:', reason));
}

bootstrap();
