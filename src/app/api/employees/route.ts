import { NextRequest, NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/mongo/client';
import { getSession, hashPassword } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await getSession(); if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = await getMongoDb();
  const users = await db.collection('users').find({}).sort({ name: 1 }).toArray();
  return NextResponse.json(users.map(u => ({ id: u._id.toHexString(), email: u.email, name: u.name, role_name: u.role, role_display: u.role, is_active: u.isActive ? 1 : 0, created_at: u.createdAt?.toISOString() ?? '' })));
}

export async function POST(req: NextRequest) {
  const session = await getSession(); if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.role !== 'owner' && session.role !== 'manager') return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
  const db = await getMongoDb();
  const { name, email, password, role_id } = await req.json();
  if (!name || !email || !password) return NextResponse.json({ error: 'Name, email, and password required' }, { status: 400 });

  const dup = await db.collection('users').findOne({ email });
  if (dup) return NextResponse.json({ error: 'Email already in use' }, { status: 409 });

  // Resolve role
  const roleMap: Record<string, { name: string; permissions: string[] }> = {
    '1': { name: 'owner', permissions: ['*'] },
    '2': { name: 'manager', permissions: ['dashboard','pos','products','categories','inventory','wrapping','orders','customers','membership','employees','suppliers','finance','reports','devices','settings'] },
    '3': { name: 'cashier', permissions: ['dashboard','pos','orders','customers'] },
    '4': { name: 'stock_clerk', permissions: ['dashboard','products','inventory','suppliers'] },
  };
  const roleInfo = roleMap[String(role_id)] ?? { name: 'cashier', permissions: ['dashboard','pos','orders','customers'] };

  const hash = await hashPassword(password);
  const r = await db.collection('users').insertOne({ email, passwordHash: hash, name, role: roleInfo.name, permissions: roleInfo.permissions, isActive: true, createdAt: new Date(), updatedAt: new Date() });
  const u = await db.collection('users').findOne({ _id: r.insertedId });
  if (!u) return NextResponse.json({ error: 'Insert failed' }, { status: 500 });
  return NextResponse.json({ id: u._id.toHexString(), email: u.email, name: u.name, role_name: u.role, is_active: 1 }, { status: 201 });
}
