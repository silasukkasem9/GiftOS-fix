/**
 * GiftOS: SQLite → MongoDB Atlas migration script.
 *
 * Safe to run multiple times — uses upsert with the original SQLite integer id
 * stored as `sqliteId` for idempotency. Never drops collections.
 *
 * Run:
 *   npx ts-node --project tsconfig.scripts.json scripts/migrate-sqlite-to-mongo.ts
 *
 * Requires MONGODB_URI in .env.local
 */

import * as dotenv from 'dotenv';
import * as path from 'path';
import * as fs from 'fs';

// Load .env.local before anything else
dotenv.config({ path: path.join(process.cwd(), '.env.local') });

import { MongoClient, Db, ObjectId } from 'mongodb';

const EXPORT_PATH = path.join(process.cwd(), 'data', 'sqlite_export.json');

if (!process.env.MONGODB_URI) {
  console.error('ERROR: MONGODB_URI not set in .env.local');
  process.exit(1);
}

if (!fs.existsSync(EXPORT_PATH)) {
  console.error('ERROR: SQLite export not found at', EXPORT_PATH);
  console.error('Run the export step first (see README).');
  process.exit(1);
}

const data = JSON.parse(fs.readFileSync(EXPORT_PATH, 'utf-8'));

// Map: sqliteId (integer) → MongoDB ObjectId (hex string), per table
// Built as we insert, used to resolve foreign-key references.
const idMap: Record<string, Record<number, string>> = {};

function mapId(table: string, sqliteId: number): string {
  return idMap[table]?.[sqliteId] ?? String(sqliteId);
}

function isoDate(s: string | null | undefined): Date | null {
  if (!s) return null;
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

async function upsert(db: Db, collection: string, sqliteId: number, doc: Record<string, any>): Promise<string> {
  const result = await db.collection(collection).findOneAndUpdate(
    { sqliteId },
    { $set: { ...doc, sqliteId } },
    { upsert: true, returnDocument: 'after' }
  );
  const oid = (result as any)?._id?.toHexString() ?? new ObjectId().toHexString();
  if (!idMap[collection]) idMap[collection] = {};
  idMap[collection][sqliteId] = oid;
  return oid;
}

async function migrate() {
  const client = new MongoClient(process.env.MONGODB_URI!);
  await client.connect();
  const db = client.db('giftos');

  console.log('✓ Connected to MongoDB');
  console.log('Starting migration from', EXPORT_PATH);

  // ── 1. Roles (embedded into settings — also store as collection for reference)
  console.log('\n── Roles');
  for (const r of data.roles ?? []) {
    await upsert(db, 'roles', r.id, {
      name: r.name,
      displayName: r.display_name,
      permissions: JSON.parse(r.permissions || '[]'),
      createdAt: isoDate(r.created_at) ?? new Date(),
    });
    console.log('  role:', r.name);
  }

  // ── 2. Settings (single document)
  console.log('\n── Settings');
  const settingsMap: Record<string, any> = {};
  for (const s of data.settings ?? []) {
    try { settingsMap[s.key] = JSON.parse(s.value); }
    catch { settingsMap[s.key] = s.value; }
  }
  await db.collection('settings').updateOne(
    { _id: 'global' as any },
    { $set: { ...settingsMap, updatedAt: new Date() } },
    { upsert: true }
  );
  console.log('  settings document upserted,', Object.keys(settingsMap).length, 'keys');

  // ── 3. Users
  console.log('\n── Users');
  for (const u of data.users ?? []) {
    const roleOid = mapId('roles', u.role_id);
    await upsert(db, 'users', u.id, {
      email: u.email,
      passwordHash: u.password_hash,
      name: u.name,
      roleId: roleOid,
      role: data.roles?.find((r: any) => r.id === u.role_id)?.name ?? 'cashier',
      permissions: JSON.parse(data.roles?.find((r: any) => r.id === u.role_id)?.permissions || '[]'),
      isActive: u.is_active === 1,
      createdAt: isoDate(u.created_at) ?? new Date(),
      updatedAt: isoDate(u.updated_at) ?? new Date(),
    });
    console.log('  user:', u.email);
  }

  // ── 4. Categories
  console.log('\n── Categories');
  for (const c of data.categories ?? []) {
    await upsert(db, 'categories', c.id, {
      name: c.name,
      description: c.description ?? null,
      imageUrl: c.image_url ?? null,
      isActive: c.is_active === 1,
      createdAt: isoDate(c.created_at) ?? new Date(),
      updatedAt: isoDate(c.updated_at) ?? new Date(),
    });
    console.log('  category:', c.name);
  }

  // ── 5. Membership tiers
  console.log('\n── Membership tiers');
  for (const t of data.membership_tiers ?? []) {
    await upsert(db, 'membership_tiers', t.id, {
      name: t.name,
      minPoints: t.min_points,
      discountPercent: t.discount_percent,
      pointsPerCurrency: t.points_per_currency,
      redemptionRate: t.redemption_rate,
      isActive: t.is_active === 1,
      createdAt: isoDate(t.created_at) ?? new Date(),
      updatedAt: isoDate(t.updated_at) ?? new Date(),
    });
    console.log('  tier:', t.name);
  }

  // ── 6. Suppliers
  console.log('\n── Suppliers');
  for (const s of data.suppliers ?? []) {
    await upsert(db, 'suppliers', s.id, {
      name: s.name,
      contactName: s.contact_name ?? null,
      email: s.email ?? null,
      phone: s.phone ?? null,
      address: s.address ?? null,
      notes: s.notes ?? null,
      isActive: s.is_active === 1,
      createdAt: isoDate(s.created_at) ?? new Date(),
      updatedAt: isoDate(s.updated_at) ?? new Date(),
    });
  }
  console.log('  suppliers:', (data.suppliers ?? []).length);

  // ── 7. Products + embedded inventory
  console.log('\n── Products');
  const inventoryBySqliteProductId: Record<number, any> = {};
  for (const inv of data.inventory ?? []) {
    if (!inv.variant_id) {
      inventoryBySqliteProductId[inv.product_id] = inv;
    }
  }

  for (const p of data.products ?? []) {
    const categoryId = p.category_id ? mapId('categories', p.category_id) : null;
    const inv = inventoryBySqliteProductId[p.id];
    await upsert(db, 'products', p.id, {
      name: p.name,
      description: p.description ?? null,
      sku: p.sku ?? null,
      barcode: p.barcode ?? null,
      categoryId,
      sellPrice: p.sell_price,
      costPrice: p.cost_price,
      imageUrl: p.image_url ?? null,
      trackStock: p.track_stock === 1,
      isActive: p.is_active === 1,
      inventory: inv ? {
        quantity: inv.quantity,
        lowStockThreshold: inv.low_stock_threshold,
        updatedAt: isoDate(inv.updated_at) ?? new Date(),
      } : { quantity: 0, lowStockThreshold: 5, updatedAt: new Date() },
      createdAt: isoDate(p.created_at) ?? new Date(),
      updatedAt: isoDate(p.updated_at) ?? new Date(),
    });
    console.log('  product:', p.name);
  }

  // ── 8. Customers
  console.log('\n── Customers');
  for (const c of data.customers ?? []) {
    const tierId = c.membership_tier_id ? mapId('membership_tiers', c.membership_tier_id) : null;
    await upsert(db, 'customers', c.id, {
      name: c.name,
      email: c.email ?? null,
      phone: c.phone ?? null,
      address: c.address ?? null,
      membershipTierId: tierId,
      points: c.points ?? 0,
      isActive: c.is_active === 1,
      createdAt: isoDate(c.created_at) ?? new Date(),
      updatedAt: isoDate(c.updated_at) ?? new Date(),
    });
  }
  console.log('  customers:', (data.customers ?? []).length);

  // ── 9. Wrapping packages
  console.log('\n── Wrapping packages');
  for (const w of data.wrapping_packages ?? []) {
    await upsert(db, 'wrapping_packages', w.id, {
      name: w.name,
      description: w.description ?? null,
      price: w.price,
      isActive: w.is_active === 1,
      createdAt: isoDate(w.created_at) ?? new Date(),
      updatedAt: isoDate(w.updated_at) ?? new Date(),
    });
  }
  console.log('  wrapping_packages:', (data.wrapping_packages ?? []).length);

  // ── 10. Expense categories
  console.log('\n── Expense categories');
  for (const ec of data.expense_categories ?? []) {
    await upsert(db, 'expense_categories', ec.id, {
      name: ec.name,
      description: ec.description ?? null,
      isActive: ec.is_active === 1,
      createdAt: isoDate(ec.created_at) ?? new Date(),
    });
  }
  console.log('  expense_categories:', (data.expense_categories ?? []).length);

  // ── 11. Expenses
  console.log('\n── Expenses');
  for (const e of data.expenses ?? []) {
    const catId = e.category_id ? mapId('expense_categories', e.category_id) : null;
    const userId = e.user_id ? mapId('users', e.user_id) : null;
    await upsert(db, 'expenses', e.id, {
      categoryId: catId,
      description: e.description,
      amount: e.amount,
      date: e.date,
      receiptUrl: e.receipt_url ?? null,
      userId,
      createdAt: isoDate(e.created_at) ?? new Date(),
    });
  }
  console.log('  expenses:', (data.expenses ?? []).length);

  // ── 12. Devices
  console.log('\n── Devices');
  for (const d of data.devices ?? []) {
    await upsert(db, 'devices', d.id, {
      name: d.name,
      type: d.type,
      connectionType: d.connection_type,
      config: JSON.parse(d.config || '{}'),
      isActive: d.is_active === 1,
      createdAt: isoDate(d.created_at) ?? new Date(),
      updatedAt: isoDate(d.updated_at) ?? new Date(),
    });
  }
  console.log('  devices:', (data.devices ?? []).length);

  // ── 13. Orders (with embedded items + transactions)
  console.log('\n── Orders');
  const itemsByOrderId: Record<number, any[]> = {};
  for (const item of data.order_items ?? []) {
    if (!itemsByOrderId[item.order_id]) itemsByOrderId[item.order_id] = [];
    itemsByOrderId[item.order_id].push(item);
  }
  const txByOrderId: Record<number, any[]> = {};
  for (const tx of data.transactions ?? []) {
    if (!txByOrderId[tx.order_id]) txByOrderId[tx.order_id] = [];
    txByOrderId[tx.order_id].push(tx);
  }

  let orderRevenue = 0;
  for (const o of data.orders ?? []) {
    const customerId = o.customer_id ? mapId('customers', o.customer_id) : null;
    const userId = o.user_id ? mapId('users', o.user_id) : null;

    const items = (itemsByOrderId[o.id] ?? []).map((i: any) => ({
      sqliteId: i.id,
      productId: i.product_id ? mapId('products', i.product_id) : null,
      wrappingPackageId: i.wrapping_package_id ? mapId('wrapping_packages', i.wrapping_package_id) : null,
      itemType: i.item_type,
      name: i.name,
      quantity: i.quantity,
      unitPrice: i.unit_price,
      discountAmount: i.discount_amount,
      lineTotal: i.line_total,
    }));

    const transactions = (txByOrderId[o.id] ?? []).map((t: any) => ({
      sqliteId: t.id,
      amount: t.amount,
      method: t.method,
      reference: t.reference ?? null,
      createdAt: isoDate(t.created_at) ?? new Date(),
    }));

    if (o.payment_status === 'paid') orderRevenue += o.total;

    await upsert(db, 'orders', o.id, {
      orderNumber: o.order_number,
      customerId,
      status: o.status,
      subtotal: o.subtotal,
      discountAmount: o.discount_amount,
      taxAmount: o.tax_amount,
      total: o.total,
      paymentMethod: o.payment_method ?? null,
      paymentStatus: o.payment_status,
      notes: o.notes ?? null,
      userId,
      items,
      transactions,
      createdAt: isoDate(o.created_at) ?? new Date(),
      updatedAt: isoDate(o.updated_at) ?? new Date(),
    });
    console.log('  order:', o.order_number, '฿' + o.total);
  }

  // ── 14. Stock movements
  console.log('\n── Stock movements');
  for (const m of data.stock_movements ?? []) {
    const productId = mapId('products', m.product_id);
    const userId = m.user_id ? mapId('users', m.user_id) : null;
    await upsert(db, 'stock_movements', m.id, {
      productId,
      variantId: null,
      type: m.type,
      quantity: m.quantity,
      note: m.note ?? null,
      userId,
      createdAt: isoDate(m.created_at) ?? new Date(),
    });
  }
  console.log('  stock_movements:', (data.stock_movements ?? []).length);

  // ── Validation
  console.log('\n── Validation');
  const counts: Record<string, number> = {};
  for (const cname of ['roles','users','categories','products','customers','orders','stock_movements','membership_tiers','expenses','devices','suppliers','wrapping_packages','expense_categories']) {
    counts[cname] = await db.collection(cname).countDocuments();
  }

  const expected: Record<string, number> = {
    roles: (data.roles??[]).length,
    users: (data.users??[]).length,
    categories: (data.categories??[]).length,
    products: (data.products??[]).length,
    customers: (data.customers??[]).length,
    orders: (data.orders??[]).length,
    stock_movements: (data.stock_movements??[]).length,
    membership_tiers: (data.membership_tiers??[]).length,
    expenses: (data.expenses??[]).length,
    devices: (data.devices??[]).length,
    suppliers: (data.suppliers??[]).length,
    wrapping_packages: (data.wrapping_packages??[]).length,
    expense_categories: (data.expense_categories??[]).length,
  };

  let allOk = true;
  for (const [col, exp] of Object.entries(expected)) {
    const got = counts[col];
    const ok = got >= exp;
    console.log(`  ${ok ? '✓' : '✗'} ${col}: expected ${exp}, got ${got}`);
    if (!ok) allOk = false;
  }

  // Revenue check
  const paidOrders = await db.collection('orders').find({ paymentStatus: 'paid' }).toArray();
  const mongoRevenue = paidOrders.reduce((s: number, o: any) => s + (o.total ?? 0), 0);
  const revenueMatch = Math.abs(mongoRevenue - orderRevenue) < 0.01;
  console.log(`  ${revenueMatch ? '✓' : '✗'} revenue: SQLite ฿${orderRevenue.toFixed(2)}, MongoDB ฿${mongoRevenue.toFixed(2)}`);

  if (!allOk || !revenueMatch) {
    console.error('\n✗ Migration validation FAILED — check logs above');
    process.exit(1);
  }

  console.log('\n✓ Migration complete and validated');
  await client.close();
}

migrate().catch(err => {
  console.error('Migration error:', err.message);
  process.exit(1);
});
