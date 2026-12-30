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
  const { name, description, price, is_active } = await req.json();
  if (!name) return NextResponse.json({ error: 'Name required' }, { status: 400 });
  await db.collection('wrapping_packages').updateOne({ _id: oid }, { $set: { name, description: description || null, price: Number(price || 0), isActive: is_active !== false, updatedAt: new Date() } });
  const w = await db.collection('wrapping_packages').findOne({ _id: oid });
  if (!w) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const { _id, ...r } = w;
  return NextResponse.json({ id: _id.toHexString(), name: r.name, description: r.description ?? null, price: r.price, is_active: r.isActive ? 1 : 0 });
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession(); if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params; const oid = toOid(id); if (!oid) return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
  const db = await getMongoDb();
  const inOrders = await db.collection('orders').countDocuments({ 'items.wrappingPackageId': id });
  if (inOrders > 0) { await db.collection('wrapping_packages').updateOne({ _id: oid }, { $set: { isActive: false } }); return NextResponse.json({ archived: true }); }
  await db.collection('wrapping_packages').deleteOne({ _id: oid });
  return NextResponse.json({ deleted: true });
}
