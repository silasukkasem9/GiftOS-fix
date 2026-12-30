import * as dotenv from 'dotenv';
import * as path from 'path';
dotenv.config({ path: path.join(process.cwd(), '.env.local') });

import { MongoClient } from 'mongodb';

async function check() {
  if (!process.env.MONGODB_URI) {
    console.error('MONGODB_URI not set in .env.local');
    process.exit(1);
  }
  const start = Date.now();
  const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
  try {
    await client.connect();
    const db = client.db('giftos');
    await db.command({ ping: 1 });
    const latency = Date.now() - start;
    console.log(`✓ MongoDB connected — ${latency}ms`);

    // Show collection counts if data exists
    const cols = await db.listCollections().toArray();
    for (const c of cols) {
      const n = await db.collection(c.name).countDocuments();
      if (n > 0) console.log(`  ${c.name}: ${n} documents`);
    }
  } catch (err: any) {
    console.error(`✗ MongoDB connection failed: ${err.message}`);
    process.exit(1);
  } finally {
    await client.close();
  }
}

check();
