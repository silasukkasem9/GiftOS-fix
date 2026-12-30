import { NextRequest, NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/mongo/client';
import { getSession } from '@/lib/auth';
import { ObjectId } from 'mongodb';

export const dynamic = 'force-dynamic';
function toOid(id: string) { try { return new ObjectId(id); } catch { return null; } }

function serialize(c: any) {
  if (!c) return null;
  const { _id, ...rest } = c;
  return { id: _id.toHexString(), name: rest.name, email: rest.email ?? null, phone: rest.phone ?? null, address: rest.address ?? null, membership_tier_id: rest.membershipTierId ?? null, points: rest.points ?? 0, is_active: rest.isActive ? 1 : 0 };
}

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const db = await getMongoDb();
  const oid = toOid(id); if (!oid) return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
  const c = await db.collection('customers').findOne({ _id: oid });
  if (!c) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json(serialize(c));
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const oid = toOid(id); if (!oid) return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
  const db = await getMongoDb();
  const { name, email, phone, address, membership_tier_id, is_active } = await req.json();
  if (!name) return NextResponse.json({ error: 'Name required' }, { status: 400 });
  if (email) {
    const dup = await db.collection('customers').findOne({ email, _id: { $ne: oid } });
    if (dup) return NextResponse.json({ error: 'Email already in use' }, { status: 409 });
  }
  await db.collection('customers').updateOne({ _id: oid }, { $set: { name, email: email || null, phone: phone || null, address: address || null, membershipTierId: membership_tier_id || null, isActive: is_active !== false, updatedAt: new Date() } });
  const c = await db.collection('customers').findOne({ _id: oid });
  return NextResponse.json(serialize(c));
}
