import { NextRequest, NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/mongo/client';
import { getSession } from '@/lib/auth';
import { ObjectId } from 'mongodb';

export const dynamic = 'force-dynamic';
function toOid(id: string) { try { return new ObjectId(id); } catch { return null; } }

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const oid = toOid(id);
  if (!oid) return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
  const db = await getMongoDb();
  const { name, description, image_url, is_active } = await req.json();
  if (!name) return NextResponse.json({ error: 'Name required' }, { status: 400 });
  const dup = await db.collection('categories').findOne({ name, _id: { $ne: oid } });
  if (dup) return NextResponse.json({ error: 'Name already in use' }, { status: 409 });
  await db.collection('categories').updateOne({ _id: oid }, {
    $set: { name, description: description || null, imageUrl: image_url || null, isActive: is_active !== false, updatedAt: new Date() }
  });
  const c = await db.collection('categories').findOne({ _id: oid });
  const count = await db.collection('products').countDocuments({ categoryId: id, isActive: true });
  if (!c) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const { _id, ...rest } = c;
  return NextResponse.json({ id: _id.toHexString(), ...rest, is_active: rest.isActive ? 1 : 0, product_count: count });
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const oid = toOid(id);
  if (!oid) return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
  const db = await getMongoDb();
  const inUse = await db.collection('products').countDocuments({ categoryId: id });
  if (inUse > 0) return NextResponse.json({ error: 'Cannot delete category with products. Deactivate it instead.' }, { status: 409 });
  await db.collection('categories').deleteOne({ _id: oid });
  return NextResponse.json({ deleted: true });
}
