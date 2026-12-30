import { NextRequest, NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/mongo/client';
import { getSession } from '@/lib/auth';
import { ObjectId } from 'mongodb';

export const dynamic = 'force-dynamic';
function toOid(id: string) { try { return new ObjectId(id); } catch { return null; } }

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession(); if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params; const oid = toOid(id); if (!oid) return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
  const db = await getMongoDb();
  const { name, email, role_id, is_active } = await req.json();
  if (!name || !email) return NextResponse.json({ error: 'Name and email required' }, { status: 400 });
  const dup = await db.collection('users').findOne({ email, _id: { $ne: oid } });
  if (dup) return NextResponse.json({ error: 'Email in use' }, { status: 409 });
  const roleMap: Record<string, string> = { '1': 'owner', '2': 'manager', '3': 'cashier', '4': 'stock_clerk' };
  const role = roleMap[String(role_id)] ?? 'cashier';
  await db.collection('users').updateOne({ _id: oid }, { $set: { name, email, role, isActive: is_active !== false, updatedAt: new Date() } });
  const u = await db.collection('users').findOne({ _id: oid });
  if (!u) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ id: u._id.toHexString(), email: u.email, name: u.name, role_name: u.role, is_active: u.isActive ? 1 : 0 });
}
