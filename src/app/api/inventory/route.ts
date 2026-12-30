import { NextRequest, NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/mongo/client';
import { getSession } from '@/lib/auth';
import { ObjectId } from 'mongodb';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = await getMongoDb();
  const { searchParams } = new URL(req.url);
  const low = searchParams.get('low') === 'true';
  const search = searchParams.get('search') || '';

  const filter: any = { isActive: true, trackStock: true };
  if (search) filter.$or = [
    { name: { $regex: search, $options: 'i' } },
    { sku: { $regex: search, $options: 'i' } },
  ];
  if (low) filter.$expr = { $lte: ['$inventory.quantity', '$inventory.lowStockThreshold'] };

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

  return NextResponse.json(products.map(p => ({
    id: p._id.toHexString(),
    product_id: p._id.toHexString(),
    product_name: p.name,
    product_sku: p.sku ?? null,
    category_name: catMap[p.categoryId] ?? null,
    quantity: p.inventory?.quantity ?? 0,
    low_stock_threshold: p.inventory?.lowStockThreshold ?? 5,
    track_stock: p.trackStock ? 1 : 0,
  })));
}
