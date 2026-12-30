import { NextRequest, NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/mongo/client';
import { getSession } from '@/lib/auth';
import { ObjectId } from 'mongodb';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { product_id, type, quantity, note, threshold } = await req.json();
  if (!product_id || !type || quantity == null) {
    return NextResponse.json({ error: 'product_id, type, and quantity required' }, { status: 400 });
  }

  let oid: ObjectId;
  try { oid = new ObjectId(product_id); } catch { return NextResponse.json({ error: 'Invalid product_id' }, { status: 400 }); }

  const db = await getMongoDb();
  const product = await db.collection('products').findOne({ _id: oid });
  if (!product) return NextResponse.json({ error: 'Product not found' }, { status: 404 });

  const currentQty = product.inventory?.quantity ?? 0;
  let newQty: number;
  if (type === 'adjustment') {
    newQty = Number(quantity);
  } else if (type === 'in') {
    newQty = currentQty + Number(quantity);
  } else {
    newQty = Math.max(0, currentQty - Number(quantity));
  }

  const invUpdate: any = { 'inventory.quantity': newQty, 'inventory.updatedAt': new Date(), updatedAt: new Date() };
  if (threshold != null) invUpdate['inventory.lowStockThreshold'] = Number(threshold);

  await db.collection('products').updateOne({ _id: oid }, { $set: invUpdate });

  await db.collection('stock_movements').insertOne({
    productId: product_id,
    variantId: null,
    type,
    quantity: Number(quantity),
    note: note || null,
    userId: session.id,
    createdAt: new Date(),
  });

  return NextResponse.json({ ok: true, new_quantity: newQty });
}
