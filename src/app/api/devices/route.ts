import { NextRequest, NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/mongo/client';
import { getSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';
function ser(d: any) { if (!d) return null; const { _id, ...r } = d; return { id: _id.toHexString(), name: r.name, type: r.type, connection_type: r.connectionType, config: r.config ?? {}, is_active: r.isActive ? 1 : 0, created_at: r.createdAt?.toISOString() ?? '' }; }

export async function GET() {
  const session = await getSession(); if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = await getMongoDb();
  return NextResponse.json((await db.collection('devices').find({}).sort({ name: 1 }).toArray()).map(ser));
}

export async function POST(req: NextRequest) {
  const session = await getSession(); if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = await getMongoDb();
  const { name, type, connection_type, config } = await req.json();
  if (!name || !type || !connection_type) return NextResponse.json({ error: 'Name, type, and connection type required' }, { status: 400 });
  const r = await db.collection('devices').insertOne({ name, type, connectionType: connection_type, config: config ?? {}, isActive: true, createdAt: new Date(), updatedAt: new Date() });
  return NextResponse.json(ser(await db.collection('devices').findOne({ _id: r.insertedId })), { status: 201 });
}
