/**
 * Query helpers — mirrors the SQLite dbGet/dbAll/dbRun surface
 * but operates on MongoDB collections.
 * All ID fields are stored as plain strings (hex ObjectId strings)
 * so the existing API response shapes are preserved exactly.
 */

import { Collection, Db, Document, Filter, ObjectId, OptionalUnlessRequiredId, WithId } from 'mongodb';
import { getMongoDb } from './client';

export function toOid(id: string | undefined | null): ObjectId | null {
  if (!id) return null;
  try { return new ObjectId(id); } catch { return null; }
}

export function toOids(ids: unknown[]): ObjectId[] {
  return ids
    .map(id => toOid(typeof id === 'string' ? id : String(id)))
    .filter((id): id is ObjectId => id !== null);
}

/** Convert a MongoDB document to the plain JS shape the API returns.
 *  Renames `_id` to `id` (string) and strips the raw `_id`. */
export function serialize<T extends Document>(doc: WithId<T> | null): (Omit<T, '_id'> & { id: string }) | null {
  if (!doc) return null;
  const { _id, ...rest } = doc as any;
  return { id: _id.toHexString(), ...rest };
}

export function serializeAll<T extends Document>(docs: WithId<T>[]): (Omit<T, '_id'> & { id: string })[] {
  return docs.map(d => serialize(d)!);
}

export async function col(name: string, db?: Db): Promise<Collection> {
  const mdb = db ?? await getMongoDb();
  return mdb.collection(name);
}

export function now(): string {
  return new Date().toISOString();
}

/** Get single document, returns serialized plain object or undefined */
export async function mGet<T extends Document>(
  collection: string,
  filter: Filter<T>
): Promise<(Omit<T, '_id'> & { id: string }) | undefined> {
  const c = await col(collection);
  const doc = await c.findOne(filter as Filter<Document>);
  return doc ? serialize(doc as WithId<T>) ?? undefined : undefined;
}

/** Get all documents */
export async function mAll<T extends Document>(
  collection: string,
  filter: Filter<T> = {},
  sort: Record<string, 1 | -1> = {}
): Promise<(Omit<T, '_id'> & { id: string })[]> {
  const c = await col(collection);
  const docs = await c.find(filter as Filter<Document>).sort(sort).toArray();
  return serializeAll(docs as WithId<T>[]);
}
