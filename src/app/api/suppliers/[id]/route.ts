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
  const { name, contact_name, email, phone, address, notes, is_active } = await req.json();
  if (!name) return NextResponse.json({ error: 'Name required' }, { status: 400 });
  await db.collection('suppliers').updateOne({ _id: oid }, { $set: { name, contactName: contact_name || null, email: email || null, phone: phone || null, address: address || null, notes: notes || null, isActive: is_active !== false, updatedAt: new Date() } });
  const s = await db.collection('suppliers').findOne({ _id: oid });
  if (!s) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const { _id, ...r } = s;
  return NextResponse.json({ id: _id.toHexString(), name: r.name, contact_name: r.contactName ?? null, email: r.email ?? null, phone: r.phone ?? null, is_active: r.isActive ? 1 : 0 });
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession(); if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params; const oid = toOid(id); if (!oid) return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
  const db = await getMongoDb();
  await db.collection('suppliers').updateOne({ _id: oid }, { $set: { isActive: false } });
  return NextResponse.json({ archived: true });
}
