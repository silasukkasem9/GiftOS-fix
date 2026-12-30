import { NextRequest, NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/mongo/client';
import { getSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

function serialize(c: any) {
  if (!c) return null;
  const { _id, ...rest } = c;
  return {
    id: _id.toHexString(), name: rest.name, description: rest.description ?? null,
    image_url: rest.imageUrl ?? null, is_active: rest.isActive ? 1 : 0,
    product_count: rest.productCount ?? 0, created_at: rest.createdAt?.toISOString() ?? '',
  };
}

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = await getMongoDb();
  const { searchParams } = new URL(req.url);
  const active = searchParams.get('active') ?? '1';
  const filter: any = {};
  if (active !== 'all') filter.isActive = active === '1';
  const cats = await db.collection('categories').find(filter).sort({ name: 1 }).toArray();

  // Count products per category
  const result = await Promise.all(cats.map(async c => {
    const count = await db.collection('products').countDocuments({ categoryId: c._id.toHexString(), isActive: true });
    return serialize({ ...c, productCount: count });
  }));
  return NextResponse.json(result);
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = await getMongoDb();
  const { name, description, image_url } = await req.json();
  if (!name) return NextResponse.json({ error: 'Category name required' }, { status: 400 });
  const existing = await db.collection('categories').findOne({ name });
  if (existing) return NextResponse.json({ error: 'Category name already exists' }, { status: 409 });
  const r = await db.collection('categories').insertOne({
    name, description: description || null, imageUrl: image_url || null,
    isActive: true, createdAt: new Date(), updatedAt: new Date(),
  });
  const inserted = await db.collection('categories').findOne({ _id: r.insertedId });
  return NextResponse.json(serialize({ ...inserted, productCount: 0 }), { status: 201 });
}
