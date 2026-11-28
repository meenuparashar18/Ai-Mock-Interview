import mongoose from 'mongoose';
import { env } from './env.js';

mongoose.set('strictQuery', true);

export async function connectDB() {
  mongoose.connection.on('connected', () => console.log('[db] mongo connected'));
  mongoose.connection.on('error', (err) => console.error('[db] mongo error:', err.message));
  mongoose.connection.on('disconnected', () => console.warn('[db] mongo disconnected'));

  await mongoose.connect(env.mongoUri, {
    serverSelectionTimeoutMS: 10000,
  });

  return mongoose.connection;
}

export async function disconnectDB() {
  await mongoose.connection.close();
}
