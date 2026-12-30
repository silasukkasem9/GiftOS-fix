import { NextRequest, NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/mongo/client';
import { getSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await getSession(); if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = await getMongoDb();
  const doc = await db.collection('settings').findOne({ _id: 'global' as any });
  if (!doc) return NextResponse.json({});
  const { _id, updatedAt, ...settings } = doc;
  return NextResponse.json(settings);
}

export async function PUT(req: NextRequest) {
  const session = await getSession(); if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.role !== 'owner' && session.role !== 'manager') return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
  const db = await getMongoDb();
  const body = await req.json();
  await db.collection('settings').updateOne({ _id: 'global' as any }, { $set: { ...body, updatedAt: new Date() } }, { upsert: true });
  return NextResponse.json({ ok: true });
}
