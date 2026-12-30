/**
 * MongoDB connection client for GiftOS.
 * Uses a module-level cached client to survive Next.js hot reloads in dev.
 * Never exposes the connection string to the browser.
 */

import { MongoClient, Db, MongoClientOptions } from 'mongodb';

if (!process.env.MONGODB_URI) {
  throw new Error(
    'MONGODB_URI is not set. Add it to .env.local:\n' +
    'MONGODB_URI must be configured in .env.local.'
  );
}

const uri: string = process.env.MONGODB_URI;
const DB_NAME = 'giftos';

const options: MongoClientOptions = {
  maxPoolSize: 10,
  serverSelectionTimeoutMS: 10000,
  connectTimeoutMS: 10000,
};

// Module-level cache — survives Next.js HMR
declare global {
  // eslint-disable-next-line no-var
  var _mongoClientPromise: Promise<MongoClient> | undefined;
}

let clientPromise: Promise<MongoClient>;

if (process.env.NODE_ENV === 'development') {
  if (!global._mongoClientPromise) {
    global._mongoClientPromise = new MongoClient(uri, options).connect();
  }
  clientPromise = global._mongoClientPromise;
} else {
  clientPromise = new MongoClient(uri, options).connect();
}

export async function getMongoDb(): Promise<Db> {
  const client = await clientPromise;
  return client.db(DB_NAME);
}

export async function healthCheck(): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
  const start = Date.now();
  try {
    const db = await getMongoDb();
    await db.command({ ping: 1 });
    return { ok: true, latencyMs: Date.now() - start };
  } catch (err: any) {
    return { ok: false, latencyMs: Date.now() - start, error: err.message };
  }
}

export default clientPromise;
