import { NextRequest, NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/mongo/client';
import { getSession } from '@/lib/auth';
import { ObjectId } from 'mongodb';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const session = await getSession(); if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = await getMongoDb();
  const { searchParams } = new URL(req.url);
  const from = searchParams.get('from') || '';
  const to = searchParams.get('to') || '';
  const filter: any = {};
  if (from) filter.date = { ...filter.date, $gte: from };
  if (to) filter.date = { ...filter.date, $lte: to };
  const expenses = await db.collection('expenses').find(filter).sort({ date: -1, _id: -1 }).toArray();
  const catIds = [...new Set(expenses.map((e: any) => e.categoryId).filter(Boolean))];
  const catMap: Record<string, string> = {};
  if (catIds.length > 0) {
    const cats = await db.collection('expense_categories').find({ _id: { $in: catIds.map((id: any) => { try { return new ObjectId(id); } catch { return null; } }).filter((id): id is ObjectId => id !== null) } }).toArray();
    for (const c of cats) catMap[c._id.toHexString()] = c.name;
  }
  return NextResponse.json(expenses.map(e => ({ id: e._id.toHexString(), category_name: catMap[e.categoryId] ?? null, description: e.description, amount: e.amount, date: e.date, created_at: e.createdAt?.toISOString() ?? '' })));
}

export async function POST(req: NextRequest) {
  const session = await getSession(); if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = await getMongoDb();
  const { category_id, description, amount, date } = await req.json();
  if (!description || amount == null || !date) return NextResponse.json({ error: 'Description, amount, and date required' }, { status: 400 });
  const r = await db.collection('expenses').insertOne({ categoryId: category_id || null, description, amount: Number(amount), date, userId: session.id, createdAt: new Date() });
  const e = await db.collection('expenses').findOne({ _id: r.insertedId });
  if (!e) return NextResponse.json({ error: 'Insert failed' }, { status: 500 });
  return NextResponse.json({ id: e._id.toHexString(), description: e.description, amount: e.amount, date: e.date }, { status: 201 });
}
