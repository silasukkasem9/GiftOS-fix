import { NextRequest, NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/mongo/client';
import { getSession } from '@/lib/auth';
import { ObjectId } from 'mongodb';

export const dynamic = 'force-dynamic';

function serialize(c: any, tierName?: string) {
  if (!c) return null;
  const { _id, ...rest } = c;
  return {
    id: _id.toHexString(), name: rest.name, email: rest.email ?? null,
    phone: rest.phone ?? null, address: rest.address ?? null,
    membership_tier_id: rest.membershipTierId ?? null,
    tier_name: tierName ?? null, points: rest.points ?? 0,
    is_active: rest.isActive ? 1 : 0, created_at: rest.createdAt?.toISOString() ?? '',
  };
}

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = await getMongoDb();
  const { searchParams } = new URL(req.url);
  const search = searchParams.get('search') || '';
  const filter: any = { isActive: true };
  if (search) filter.$or = [
    { name: { $regex: search, $options: 'i' } },
    { email: { $regex: search, $options: 'i' } },
    { phone: { $regex: search, $options: 'i' } },
  ];
  const customers = await db.collection('customers').find(filter).sort({ name: 1 }).toArray();
  const tierIds = [...new Set(customers.map((c: any) => c.membershipTierId).filter(Boolean))];
  const tierMap: Record<string, string> = {};
  if (tierIds.length > 0) {
    const tiers = await db.collection('membership_tiers').find({
      _id: { $in: tierIds.map((id: any) => { try { return new ObjectId(id); } catch { return null; } }).filter((id): id is ObjectId => id !== null) }
    }).toArray();
    for (const t of tiers) tierMap[t._id.toHexString()] = t.name;
  }
  return NextResponse.json(customers.map(c => serialize(c, tierMap[c.membershipTierId] ?? undefined)));
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = await getMongoDb();
  const { name, email, phone, address, membership_tier_id } = await req.json();
  if (!name) return NextResponse.json({ error: 'Customer name required' }, { status: 400 });
  if (email) {
    const dup = await db.collection('customers').findOne({ email });
    if (dup) return NextResponse.json({ error: 'Email already registered' }, { status: 409 });
  }
  const r = await db.collection('customers').insertOne({
    name, email: email || null, phone: phone || null, address: address || null,
    membershipTierId: membership_tier_id || null, points: 0,
    isActive: true, createdAt: new Date(), updatedAt: new Date(),
  });
  const inserted = await db.collection('customers').findOne({ _id: r.insertedId });
  return NextResponse.json(serialize(inserted), { status: 201 });
}
