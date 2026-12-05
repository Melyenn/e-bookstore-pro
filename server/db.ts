import mongoose from 'mongoose';
import { getEnv } from './env';

// Cache the connection on globalThis so warm serverless invocations reuse it (DESIGN R2).
const g = globalThis as unknown as { __mongoose?: Promise<typeof mongoose> };

export function connectDb(): Promise<typeof mongoose> {
  if (!g.__mongoose) {
    g.__mongoose = mongoose
      .connect(getEnv().MONGODB_URI, {
        maxPoolSize: 5,
        serverSelectionTimeoutMS: 8000,
        // Indexes are built by `npm run seed` (syncIndexes). In production, don't re-send ~7 createIndex
        // commands on every serverless cold start, competing with the first request for the pool.
        autoIndex: !getEnv().isProduction,
      })
      .catch((err) => {
        g.__mongoose = undefined; // allow a retry on the next request
        throw err;
      });
  }
  return g.__mongoose;
}

export async function disconnectDb() {
  if (g.__mongoose) {
    await mongoose.disconnect();
    g.__mongoose = undefined;
  }
}
