import mongoose from 'mongoose';
import { ENV } from './env.js';

let connectionPromise: Promise<typeof mongoose> | null = null;

export const connectDB = async (): Promise<void> => {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  try {
    if (!connectionPromise) {
      connectionPromise = mongoose.connect(ENV.MONGO_URI, {
        autoIndex: true,
      });
    }
    const conn = await connectionPromise;
    console.log(`[Database] MongoDB Connected: ${conn.connection.host}/${conn.connection.name}`);
  } catch (error) {
    connectionPromise = null;
    console.error('[Database] MongoDB Connection Error:', error);
    if (process.env.VERCEL) {
      throw error;
    }
    process.exit(1);
  }
};
