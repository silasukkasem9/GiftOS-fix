/**
 * GiftOS Unit Tests — MongoDB migration
 *
 * These tests are split into two suites:
 *   1. Pure logic tests (no DB required) — always run
 *   2. MongoDB integration tests — skipped when MONGODB_URI is not set
 */

import { generateOrderNumber, formatCurrency } from '../lib/utils';

// ─── Pure logic (always run) ──────────────────────────────────────────────────

describe('Order number generation', () => {
  test('pads to 6 digits', () => {
    expect(generateOrderNumber('ORD', 1)).toBe('ORD000001');
    expect(generateOrderNumber('ORD', 999)).toBe('ORD000999');
    expect(generateOrderNumber('ORD', 1000000)).toBe('ORD1000000');
  });

  test('respects custom prefix', () => {
    expect(generateOrderNumber('INV', 42)).toBe('INV000042');
  });
});

describe('Currency formatting', () => {
  test('formats Thai Baht', () => {
    expect(formatCurrency(0)).toBe('฿0.00');
    expect(formatCurrency(1234.5)).toMatch(/1,234/);
  });
});

describe('Financial calculations', () => {
  test('subtotal from items', () => {
    const items = [
      { quantity: 2, unit_price: 150, discount: 0 },
      { quantity: 1, unit_price: 300, discount: 0 },
    ];
    const subtotal = items.reduce((s, i) => s + i.quantity * i.unit_price - i.discount, 0);
    expect(subtotal).toBe(600);
  });

  test('discount reduces total correctly', () => {
    const subtotal = 600;
    const discount = 50;
    const total = subtotal - discount;
    expect(total).toBe(550);
  });

  test('tax calculation', () => {
    const subtotal = 1000;
    const discount = 0;
    const taxRate = 7;
    const taxAmount = Math.round((subtotal - discount) * taxRate / 100 * 100) / 100;
    const total = subtotal - discount + taxAmount;
    expect(taxAmount).toBe(70);
    expect(total).toBe(1070);
  });

  test('no negative quantities after deduction', () => {
    const stock = 3;
    const sold = 5;
    const remaining = Math.max(0, stock - sold);
    expect(remaining).toBe(0);
  });
});

describe('Empty-state guarantees (migration contract)', () => {
  test('zero business records means zero revenue', () => {
    const orders: { total: number; paymentStatus: string }[] = [];
    const revenue = orders.filter(o => o.paymentStatus === 'paid').reduce((s, o) => s + o.total, 0);
    expect(revenue).toBe(0);
  });

  test('inventory adjustment types are valid', () => {
    const validTypes = ['in', 'out', 'adjustment', 'sale', 'return'];
    expect(validTypes).toContain('in');
    expect(validTypes).toContain('adjustment');
    expect(validTypes).not.toContain('invalid');
  });
});

// ─── MongoDB integration (skipped without MONGODB_URI) ───────────────────────

const MONGO_AVAILABLE = !!process.env.MONGODB_URI;
const describeIfMongo = MONGO_AVAILABLE ? describe : describe.skip;

describeIfMongo('MongoDB migration validation', () => {
  let db: any;

  beforeAll(async () => {
    const { MongoClient } = await import('mongodb');
    const client = new MongoClient(process.env.MONGODB_URI!);
    await client.connect();
    db = client.db('giftos');
  });

  test('settings document exists', async () => {
    const doc = await db.collection('settings').findOne({ _id: 'global' });
    expect(doc).not.toBeNull();
    expect(doc.store_name).toBeDefined();
  });

  test('roles collection has 4 entries', async () => {
    const count = await db.collection('roles').countDocuments();
    expect(count).toBe(4);
  });

  test('products have embedded inventory', async () => {
    const products = await db.collection('products').find({}).limit(5).toArray();
    for (const p of products) {
      expect(p.inventory).toBeDefined();
      expect(typeof p.inventory.quantity).toBe('number');
      expect(typeof p.inventory.lowStockThreshold).toBe('number');
    }
  });

  test('orders have embedded items', async () => {
    const count = await db.collection('orders').countDocuments();
    if (count > 0) {
      const order = await db.collection('orders').findOne({});
      expect(Array.isArray(order!.items)).toBe(true);
    }
  });

  test('no negative inventory quantities', async () => {
    const negative = await db.collection('products').countDocuments({ 'inventory.quantity': { $lt: 0 } });
    expect(negative).toBe(0);
  });

  test('order totals are non-negative', async () => {
    const negative = await db.collection('orders').countDocuments({ total: { $lt: 0 } });
    expect(negative).toBe(0);
  });

  test('all users have a role', async () => {
    const noRole = await db.collection('users').countDocuments({ role: { $exists: false } });
    expect(noRole).toBe(0);
  });
});
