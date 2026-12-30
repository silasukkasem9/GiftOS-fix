import { NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/mongo/client';
import { getSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = await getMongoDb();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayEnd = new Date(today);
  todayEnd.setHours(23, 59, 59, 999);

  const [
    revResult, txResult, todayResult,
    totalProducts, totalCustomers, outstandingOrders,
    lowStockCursor, pendingWrapping,
  ] = await Promise.all([
    db.collection('orders').aggregate([
      { $match: { paymentStatus: 'paid' } },
      { $group: { _id: null, total: { $sum: '$total' } } }
    ]).toArray(),
    db.collection('orders').countDocuments({ paymentStatus: 'paid' }),
    db.collection('orders').aggregate([
      { $match: { paymentStatus: 'paid', createdAt: { $gte: today, $lte: todayEnd } } },
      { $group: { _id: null, total: { $sum: '$total' } } }
    ]).toArray(),
    db.collection('products').countDocuments({ isActive: true }),
    db.collection('customers').countDocuments({ isActive: true }),
    db.collection('orders').countDocuments({
      status: { $in: ['pending', 'processing', 'ready'] },
      paymentStatus: { $ne: 'paid' }
    }),
    db.collection('products').find({
      trackStock: true,
      isActive: true,
      $expr: { $lte: ['$inventory.quantity', '$inventory.lowStockThreshold'] }
    }).toArray(),
    db.collection('orders').aggregate([
      { $match: { status: { $in: ['pending', 'processing'] } } },
      { $unwind: '$items' },
      { $match: { 'items.itemType': 'wrapping' } },
      { $count: 'total' }
    ]).toArray(),
  ]);

  // Last 7 days sales
  const days: { date: string; total: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    d.setHours(0, 0, 0, 0);
    const dEnd = new Date(d);
    dEnd.setHours(23, 59, 59, 999);
    const agg = await db.collection('orders').aggregate([
      { $match: { paymentStatus: 'paid', createdAt: { $gte: d, $lte: dEnd } } },
      { $group: { _id: null, total: { $sum: '$total' } } }
    ]).toArray();
    days.push({ date: d.toISOString().split('T')[0], total: agg[0]?.total ?? 0 });
  }

  // Recent orders
  const recentOrders = await db.collection('orders')
    .find({})
    .sort({ createdAt: -1 })
    .limit(10)
    .toArray();

  // Enrich with customer names
  const enriched = await Promise.all(recentOrders.map(async o => {
    let customerName = null;
    if (o.customerId) {
      try {
        const { ObjectId } = await import('mongodb');
        const c = await db.collection('customers').findOne({ _id: new ObjectId(o.customerId) });
        customerName = c?.name ?? null;
      } catch {}
    }
    return {
      id: o._id.toHexString(),
      order_number: o.orderNumber,
      customer_name: customerName,
      status: o.status,
      payment_status: o.paymentStatus,
      total: o.total,
      created_at: o.createdAt?.toISOString() ?? '',
    };
  }));

  return NextResponse.json({
    totalRevenue: revResult[0]?.total ?? 0,
    totalTransactions: txResult,
    todaySales: todayResult[0]?.total ?? 0,
    totalProducts,
    totalCustomers,
    outstandingOrders,
    lowStockItems: lowStockCursor.length,
    pendingWrappingJobs: pendingWrapping[0]?.total ?? 0,
    salesByDay: days,
    recentOrders: enriched,
  });
}
