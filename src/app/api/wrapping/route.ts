import { NextRequest, NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/mongo/client';
import { getSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';
function ser(w: any) { if (!w) return null; const { _id, ...r } = w; return { id: _id.toHexString(), name: r.name, description: r.description ?? null, price: r.price, is_active: r.isActive ? 1 : 0, created_at: r.createdAt?.toISOString() ?? '' }; }

export async function GET() {
  const session = await getSession(); if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = await getMongoDb();
  return NextResponse.json((await db.collection('wrapping_packages').find({}).sort({ name: 1 }).toArray()).map(ser));
}

export async function POST(req: NextRequest) {
  const session = await getSession(); if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = await getMongoDb();
  const { name, description, price, is_active } = await req.json();
  if (!name) return NextResponse.json({ error: 'Package name required' }, { status: 400 });
  if (price == null || isNaN(Number(price))) return NextResponse.json({ error: 'Valid price required' }, { status: 400 });
  const r = await db.collection('wrapping_packages').insertOne({ name, description: description || null, price: Number(price), isActive: is_active !== false, createdAt: new Date(), updatedAt: new Date() });
  return NextResponse.json(ser(await db.collection('wrapping_packages').findOne({ _id: r.insertedId })), { status: 201 });
}
