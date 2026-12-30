/**
 * Index initialization for all GiftOS MongoDB collections.
 * Safe to call repeatedly — uses createIndex which is idempotent.
 */

import { Db } from 'mongodb';
import { getMongoDb } from './client';

export async function ensureIndexes(db?: Db): Promise<void> {
  const mdb = db ?? await getMongoDb();

  // users
  await mdb.collection('users').createIndex({ email: 1 }, { unique: true, name: 'users_email_unique' });
  await mdb.collection('users').createIndex({ role: 1 }, { name: 'users_role' });

  // products
  await mdb.collection('products').createIndex({ sku: 1 }, { unique: true, sparse: true, name: 'products_sku_unique' });
  await mdb.collection('products').createIndex({ categoryId: 1 }, { name: 'products_category' });
  await mdb.collection('products').createIndex({ isActive: 1 }, { name: 'products_active' });
  await mdb.collection('products').createIndex({ name: 'text' }, { name: 'products_text_search' });

  // categories
  await mdb.collection('categories').createIndex({ name: 1 }, { unique: true, name: 'categories_name_unique' });

  // customers
  await mdb.collection('customers').createIndex({ email: 1 }, { unique: true, sparse: true, name: 'customers_email_unique' });
  await mdb.collection('customers').createIndex({ phone: 1 }, { sparse: true, name: 'customers_phone' });

  // orders
  await mdb.collection('orders').createIndex({ orderNumber: 1 }, { unique: true, name: 'orders_number_unique' });
  await mdb.collection('orders').createIndex({ status: 1 }, { name: 'orders_status' });
  await mdb.collection('orders').createIndex({ customerId: 1 }, { sparse: true, name: 'orders_customer' });
  await mdb.collection('orders').createIndex({ createdAt: -1 }, { name: 'orders_created_desc' });
  await mdb.collection('orders').createIndex({ paymentStatus: 1 }, { name: 'orders_payment_status' });

  // stock_movements
  await mdb.collection('stock_movements').createIndex({ productId: 1 }, { name: 'movements_product' });
  await mdb.collection('stock_movements').createIndex({ createdAt: -1 }, { name: 'movements_created' });

  // expenses
  await mdb.collection('expenses').createIndex({ date: -1 }, { name: 'expenses_date' });
  await mdb.collection('expenses').createIndex({ categoryId: 1 }, { sparse: true, name: 'expenses_category' });

  // expense_categories
  await mdb.collection('expense_categories').createIndex({ name: 1 }, { unique: true, name: 'exp_cat_name_unique' });

  // settings — single document identified by _id: 'global'
  // no additional indexes needed

  // membership_tiers
  await mdb.collection('membership_tiers').createIndex({ minPoints: 1 }, { name: 'tiers_min_points' });

  // suppliers
  await mdb.collection('suppliers').createIndex({ name: 1 }, { name: 'suppliers_name' });

  // wrapping_packages
  await mdb.collection('wrapping_packages').createIndex({ name: 1 }, { name: 'wrapping_name' });

  // devices
  await mdb.collection('devices').createIndex({ name: 1 }, { name: 'devices_name' });
}
