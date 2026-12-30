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
  const { name, min_points, discount_percent, points_per_currency, redemption_rate, is_active } = await req.json();
  if (!name) return NextResponse.json({ error: 'Name required' }, { status: 400 });
  await db.collection('membership_tiers').updateOne({ _id: oid }, { $set: { name, minPoints: Number(min_points || 0), discountPercent: Number(discount_percent || 0), pointsPerCurrency: Number(points_per_currency || 1), redemptionRate: Number(redemption_rate || 100), isActive: is_active !== false, updatedAt: new Date() } });
  const t = await db.collection('membership_tiers').findOne({ _id: oid });
  if (!t) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const { _id, ...r } = t;
  return NextResponse.json({ id: _id.toHexString(), name: r.name, min_points: r.minPoints, discount_percent: r.discountPercent, points_per_currency: r.pointsPerCurrency, redemption_rate: r.redemptionRate, is_active: r.isActive ? 1 : 0 });
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession(); if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params; const oid = toOid(id); if (!oid) return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
  const db = await getMongoDb();
  const inUse = await db.collection('customers').countDocuments({ membershipTierId: id });
  if (inUse > 0) return NextResponse.json({ error: 'Tier is assigned to customers' }, { status: 409 });
  await db.collection('membership_tiers').deleteOne({ _id: oid });
  return NextResponse.json({ deleted: true });
}
