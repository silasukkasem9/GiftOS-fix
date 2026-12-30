import { NextRequest, NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/mongo/client';
import { getSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';
function ser(t: any) { if (!t) return null; const { _id, ...r } = t; return { id: _id.toHexString(), name: r.name, min_points: r.minPoints, discount_percent: r.discountPercent, points_per_currency: r.pointsPerCurrency, redemption_rate: r.redemptionRate, is_active: r.isActive ? 1 : 0 }; }

export async function GET() {
  const session = await getSession(); if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = await getMongoDb();
  return NextResponse.json((await db.collection('membership_tiers').find({}).sort({ minPoints: 1 }).toArray()).map(ser));
}

export async function POST(req: NextRequest) {
  const session = await getSession(); if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = await getMongoDb();
  const { name, min_points, discount_percent, points_per_currency, redemption_rate } = await req.json();
  if (!name) return NextResponse.json({ error: 'Tier name required' }, { status: 400 });
  const r = await db.collection('membership_tiers').insertOne({ name, minPoints: Number(min_points || 0), discountPercent: Number(discount_percent || 0), pointsPerCurrency: Number(points_per_currency || 1), redemptionRate: Number(redemption_rate || 100), isActive: true, createdAt: new Date(), updatedAt: new Date() });
  return NextResponse.json(ser(await db.collection('membership_tiers').findOne({ _id: r.insertedId })), { status: 201 });
}
