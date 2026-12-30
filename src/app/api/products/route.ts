import { NextRequest, NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/mongo/client';
import { getSession } from '@/lib/auth';
import { ObjectId } from 'mongodb';

export const dynamic = 'force-dynamic';

function serialize(p: any) {
  if (!p) return null;
  const { _id, ...rest } = p;
  return {
    id: _id.toHexString(),
    name: rest.name,
    description: rest.description ?? null,
    sku: rest.sku ?? null,
    barcode: rest.barcode ?? null,
    category_id: rest.categoryId ?? null,
    category_name: rest.categoryName ?? null,
    sell_price: rest.sellPrice,
    cost_price: rest.costPrice,
    image_url: rest.imageUrl ?? null,
    track_stock: rest.trackStock ? 1 : 0,
    is_active: rest.isActive ? 1 : 0,
    stock_quantity: rest.inventory?.quantity ?? 0,
    low_stock_threshold: rest.inventory?.lowStockThreshold ?? 5,
    created_at: rest.createdAt?.toISOString() ?? '',
  };
}

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = await getMongoDb();
  const { searchParams } = new URL(req.url);
  const search = searchParams.get('search') || '';
  const category = searchParams.get('category') || '';
  const active = searchParams.get('active') ?? '1';

  const filter: any = {};
  if (active !== 'all') filter.isActive = active === '1';
  if (search) filter.$or = [
    { name: { $regex: search, $options: 'i' } },
    { sku: { $regex: search, $options: 'i' } },
    { barcode: { $regex: search, $options: 'i' } },
  ];
  if (category) filter.categoryId = category;

  const products = await db.collection('products').find(filter).sort({ name: 1 }).toArray();

  // Enrich with category names
  const catIds = [...new Set(products.map((p: any) => p.categoryId).filter(Boolean))];
  const catMap: Record<string, string> = {};
  if (catIds.length > 0) {
    const cats = await db.collection('categories').find({
      _id: { $in: catIds.map((id: any) => { try { return new ObjectId(id); } catch { return null; } }).filter((id): id is ObjectId => id !== null) }
    }).toArray();
    for (const c of cats) catMap[c._id.toHexString()] = c.name;
  }

  return NextResponse.json(products.map(p => serialize({ ...p, categoryName: catMap[p.categoryId] ?? null })));
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = await getMongoDb();
  const body = await req.json();
  const { name, description, sku, barcode, category_id, sell_price, cost_price, image_url, track_stock } = body;

  if (!name) return NextResponse.json({ error: 'Product name required' }, { status: 400 });
  if (sell_price == null || isNaN(Number(sell_price))) return NextResponse.json({ error: 'Valid sell price required' }, { status: 400 });

  if (sku) {
    const existing = await db.collection('products').findOne({ sku });
    if (existing) return NextResponse.json({ error: 'SKU already exists' }, { status: 409 });
  }

  const result = await db.collection('products').insertOne({
    name,
    description: description || null,
    sku: sku || null,
    barcode: barcode || null,
    categoryId: category_id || null,
    sellPrice: Number(sell_price),
    costPrice: Number(cost_price || 0),
    imageUrl: image_url || null,
    trackStock: track_stock !== false,
    isActive: true,
    inventory: { quantity: 0, lowStockThreshold: 5, updatedAt: new Date() },
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  const inserted = await db.collection('products').findOne({ _id: result.insertedId });
  return NextResponse.json(serialize(inserted), { status: 201 });
}
