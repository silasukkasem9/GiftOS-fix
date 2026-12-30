import { NextRequest, NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/mongo/client';
import { getSession } from '@/lib/auth';
import { ObjectId } from 'mongodb';

export const dynamic = 'force-dynamic';
function toOid(id: string) { try { return new ObjectId(id); } catch { return null; } }

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession(); if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params; const oid = toOid(id); if (!oid) return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
  const db = await getMongoDb();
  const { name, type, connection_type, config, is_active } = await req.json();
  await db.collection('devices').updateOne({ _id: oid }, { $set: { name, type, connectionType: connection_type, config: config ?? {}, isActive: is_active !== false, updatedAt: new Date() } });
  const d = await db.collection('devices').findOne({ _id: oid });
  if (!d) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const { _id, ...r } = d;
  return NextResponse.json({ id: _id.toHexString(), name: r.name, type: r.type, connection_type: r.connectionType, is_active: r.isActive ? 1 : 0 });
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession(); if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params; const oid = toOid(id); if (!oid) return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
  const db = await getMongoDb();
  await db.collection('devices').deleteOne({ _id: oid });
  return NextResponse.json({ deleted: true });
}
