import { NextRequest, NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/mongo/client';
import { getSession } from '@/lib/auth';
import { ObjectId } from 'mongodb';

export const dynamic = 'force-dynamic';

function serOrder(o: any, customerName?: string) {
  if (!o) return null;
  const { _id, ...r } = o;
  return {
    id: _id.toHexString(), order_number: r.orderNumber,
    customer_id: r.customerId ?? null, customer_name: customerName ?? r.customerName ?? null,
    status: r.status, subtotal: r.subtotal, discount_amount: r.discountAmount,
    tax_amount: r.taxAmount, total: r.total,
    payment_method: r.paymentMethod ?? null, payment_status: r.paymentStatus,
    notes: r.notes ?? null, created_at: r.createdAt?.toISOString() ?? '',
  };
}

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = await getMongoDb();
  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status') || '';
  const search = searchParams.get('search') || '';

  const filter: any = {};
  if (status) filter.status = status;
  if (search) filter.$or = [
    { orderNumber: { $regex: search, $options: 'i' } },
  ];

  const orders = await db.collection('orders').find(filter).sort({ createdAt: -1 }).limit(100).toArray();

  const customerIds = [...new Set(orders.map((o: any) => o.customerId).filter(Boolean))];
  const customerMap: Record<string, string> = {};
  if (customerIds.length > 0) {
    const customers = await db.collection('customers').find({
      _id: { $in: customerIds.map((id: any) => { try { return new ObjectId(id); } catch { return null; } }).filter((id): id is ObjectId => id !== null) }
    }).toArray();
    for (const c of customers) customerMap[c._id.toHexString()] = c.name;
  }

  return NextResponse.json(orders.map(o => serOrder(o, customerMap[o.customerId] ?? undefined)));
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = await getMongoDb();
  const { customer_id, items, discount_amount, payment_method, notes } = await req.json();

  if (!items || !Array.isArray(items) || items.length === 0) {
    return NextResponse.json({ error: 'Order must have at least one item' }, { status: 400 });
  }

  // Get order number from settings
  const settingsDoc = await db.collection('settings').findOne({ _id: 'global' as any });
  const prefix = settingsDoc?.order_number_prefix ?? 'ORD';
  const next = Number(settingsDoc?.order_number_next ?? 1);
  const orderNumber = `${prefix}${String(next).padStart(6, '0')}`;

  // Calculate totals
  let subtotal = 0;
  for (const item of items) {
    subtotal += Number(item.quantity) * Number(item.unit_price);
  }
  const disc = Number(discount_amount || 0);
  const taxEnabled = settingsDoc?.tax_enabled ?? false;
  const taxRate = Number(settingsDoc?.tax_rate ?? 0);
  const taxAmount = taxEnabled ? Math.round((subtotal - disc) * taxRate / 100 * 100) / 100 : 0;
  const total = subtotal - disc + taxAmount;

  const orderItems = items.map((item: any) => ({
    productId: item.product_id || null,
    wrappingPackageId: item.wrapping_package_id || null,
    itemType: item.item_type || 'product',
    name: item.name,
    quantity: Number(item.quantity),
    unitPrice: Number(item.unit_price),
    discountAmount: Number(item.discount_amount || 0),
    lineTotal: Number(item.quantity) * Number(item.unit_price) - Number(item.discount_amount || 0),
  }));

  const transactions = payment_method ? [{
    amount: total, method: payment_method, reference: null, createdAt: new Date()
  }] : [];

  const result = await db.collection('orders').insertOne({
    orderNumber,
    customerId: customer_id || null,
    status: 'completed',
    subtotal, discountAmount: disc, taxAmount, total,
    paymentMethod: payment_method || null,
    paymentStatus: payment_method ? 'paid' : 'unpaid',
    notes: notes || null,
    userId: session.id,
    items: orderItems,
    transactions,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  // Deduct stock and record movements
  for (const item of items) {
    if (item.product_id && item.item_type === 'product') {
      let oid: ObjectId | null = null;
      try { oid = new ObjectId(item.product_id); } catch {}
      if (oid) {
        const product = await db.collection('products').findOne({ _id: oid });
        if (product && product.trackStock) {
          const newQty = Math.max(0, (product.inventory?.quantity ?? 0) - Number(item.quantity));
          await db.collection('products').updateOne({ _id: oid }, { $set: { 'inventory.quantity': newQty, 'inventory.updatedAt': new Date(), updatedAt: new Date() } });
          await db.collection('stock_movements').insertOne({ productId: item.product_id, type: 'sale', quantity: Number(item.quantity), note: `Order ${orderNumber}`, userId: session.id, createdAt: new Date() });
        }
      }
    }
  }

  // Advance order number
  await db.collection('settings').updateOne({ _id: 'global' as any }, { $set: { order_number_next: next + 1, updatedAt: new Date() } });

  const order = await db.collection('orders').findOne({ _id: result.insertedId });
  if (!order) return NextResponse.json({ error: 'Order creation failed' }, { status: 500 });
  return NextResponse.json({ order: serOrder(order), items: orderItems }, { status: 201 });
}
