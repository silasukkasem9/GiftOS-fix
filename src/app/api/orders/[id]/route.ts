import { NextRequest, NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/mongo/client';
import { getSession } from '@/lib/auth';
import { ObjectId } from 'mongodb';

export const dynamic = 'force-dynamic';
function toOid(id: string) { try { return new ObjectId(id); } catch { return null; } }

function serOrder(o: any) {
  if (!o) return null;
  const { _id, ...r } = o;
  return { id: _id.toHexString(), order_number: r.orderNumber, customer_id: r.customerId ?? null, status: r.status, subtotal: r.subtotal, discount_amount: r.discountAmount, tax_amount: r.taxAmount, total: r.total, payment_method: r.paymentMethod ?? null, payment_status: r.paymentStatus, notes: r.notes ?? null, created_at: r.createdAt?.toISOString() ?? '' };
}

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession(); if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params; const oid = toOid(id); if (!oid) return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
  const db = await getMongoDb();
  const o = await db.collection('orders').findOne({ _id: oid });
  if (!o) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const items = (o.items ?? []).map((i: any, idx: number) => ({ id: idx, ...i, unit_price: i.unitPrice, discount_amount: i.discountAmount, line_total: i.lineTotal, item_type: i.itemType, product_id: i.productId, wrapping_package_id: i.wrappingPackageId }));
  return NextResponse.json({ order: serOrder(o), items });
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession(); if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params; const oid = toOid(id); if (!oid) return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
  const db = await getMongoDb();
  const { status, payment_status, notes } = await req.json();
  const o = await db.collection('orders').findOne({ _id: oid });
  if (!o) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  if (o.status === 'completed' && status === 'cancelled') return NextResponse.json({ error: 'Cannot cancel a completed order' }, { status: 409 });
  await db.collection('orders').updateOne({ _id: oid }, { $set: { status, paymentStatus: payment_status, notes: notes || null, updatedAt: new Date() } });
  const updated = await db.collection('orders').findOne({ _id: oid });
  return NextResponse.json(serOrder(updated));
}
