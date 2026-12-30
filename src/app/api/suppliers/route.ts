import { NextRequest, NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/mongo/client';
import { getSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';
function ser(s: any) { if (!s) return null; const { _id, ...r } = s; return { id: _id.toHexString(), name: r.name, contact_name: r.contactName ?? null, email: r.email ?? null, phone: r.phone ?? null, address: r.address ?? null, notes: r.notes ?? null, is_active: r.isActive ? 1 : 0, created_at: r.createdAt?.toISOString() ?? '' }; }

export async function GET(req: NextRequest) {
  const session = await getSession(); if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = await getMongoDb();
  const { searchParams } = new URL(req.url); const search = searchParams.get('search') || '';
  const filter: any = { isActive: true };
  if (search) filter.$or = [{ name: { $regex: search, $options: 'i' } }, { contactName: { $regex: search, $options: 'i' } }];
  return NextResponse.json((await db.collection('suppliers').find(filter).sort({ name: 1 }).toArray()).map(ser));
}

export async function POST(req: NextRequest) {
  const session = await getSession(); if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = await getMongoDb();
  const { name, contact_name, email, phone, address, notes } = await req.json();
  if (!name) return NextResponse.json({ error: 'Supplier name required' }, { status: 400 });
  const r = await db.collection('suppliers').insertOne({ name, contactName: contact_name || null, email: email || null, phone: phone || null, address: address || null, notes: notes || null, isActive: true, createdAt: new Date(), updatedAt: new Date() });
  return NextResponse.json(ser(await db.collection('suppliers').findOne({ _id: r.insertedId })), { status: 201 });
}
