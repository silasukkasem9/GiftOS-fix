import { NextRequest, NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/mongo/client';
import { getSession } from '@/lib/auth';
import { ObjectId } from 'mongodb';

export const dynamic = 'force-dynamic';

function toOid(id: string) { try { return new ObjectId(id); } catch { return null; } }

function serialize(p: any) {
  if (!p) return null;
  const { _id, ...rest } = p;
  return {
    id: _id.toHexString(),
    name: rest.name, description: rest.description ?? null,
    sku: rest.sku ?? null, barcode: rest.barcode ?? null,
    category_id: rest.categoryId ?? null, category_name: rest.categoryName ?? null,
    sell_price: rest.sellPrice, cost_price: rest.costPrice,
    image_url: rest.imageUrl ?? null,
    track_stock: rest.trackStock ? 1 : 0, is_active: rest.isActive ? 1 : 0,
    stock_quantity: rest.inventory?.quantity ?? 0,
    low_stock_threshold: rest.inventory?.lowStockThreshold ?? 5,
    created_at: rest.createdAt?.toISOString() ?? '',
  };
}

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const oid = toOid(id);
  if (!oid) return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
  const db = await getMongoDb();
  const p = await db.collection('products').findOne({ _id: oid });
  if (!p) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json(serialize(p));
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const oid = toOid(id);
  if (!oid) return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
  const db = await getMongoDb();
  const body = await req.json();
  const { name, description, sku, barcode, category_id, sell_price, cost_price, image_url, track_stock, is_active } = body;
  if (!name) return NextResponse.json({ error: 'Product name required' }, { status: 400 });
  if (sku) {
    const dup = await db.collection('products').findOne({ sku, _id: { $ne: oid } });
    if (dup) return NextResponse.json({ error: 'SKU already in use' }, { status: 409 });
  }
  await db.collection('products').updateOne({ _id: oid }, {
    $set: {
      name, description: description || null, sku: sku || null, barcode: barcode || null,
      categoryId: category_id || null, sellPrice: Number(sell_price), costPrice: Number(cost_price || 0),
      imageUrl: image_url || null, trackStock: track_stock !== false, isActive: is_active !== false,
      updatedAt: new Date(),
    }
  });
  const p = await db.collection('products').findOne({ _id: oid });
  return NextResponse.json(serialize(p));
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const oid = toOid(id);
  if (!oid) return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
  const db = await getMongoDb();
  // Check if used in any order
  const inOrders = await db.collection('orders').countDocuments({ 'items.productId': id });
  if (inOrders > 0) {
    await db.collection('products').updateOne({ _id: oid }, { $set: { isActive: false, updatedAt: new Date() } });
    return NextResponse.json({ archived: true });
  }
  await db.collection('products').deleteOne({ _id: oid });
  return NextResponse.json({ deleted: true });
}
