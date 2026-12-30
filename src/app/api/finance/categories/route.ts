import { NextRequest, NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/mongo/client';
import { getSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await getSession(); if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = await getMongoDb();
  const cats = await db.collection('expense_categories').find({ isActive: true }).sort({ name: 1 }).toArray();
  return NextResponse.json(cats.map(c => ({ id: c._id.toHexString(), name: c.name, description: c.description ?? null })));
}

export async function POST(req: NextRequest) {
  const session = await getSession(); if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = await getMongoDb();
  const { name, description } = await req.json();
  if (!name) return NextResponse.json({ error: 'Name required' }, { status: 400 });
  const dup = await db.collection('expense_categories').findOne({ name });
  if (dup) return NextResponse.json({ error: 'Category exists' }, { status: 409 });
  const r = await db.collection('expense_categories').insertOne({ name, description: description || null, isActive: true, createdAt: new Date() });
  const c = await db.collection('expense_categories').findOne({ _id: r.insertedId });
  if (!c) return NextResponse.json({ error: 'Insert failed' }, { status: 500 });
  return NextResponse.json({ id: c._id.toHexString(), name: c.name }, { status: 201 });
}
