import { NextRequest, NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/mongo/client';
import { signToken, verifyPassword, hashPassword, getSession } from '@/lib/auth';
import { cookies } from 'next/headers';
import { ObjectId } from 'mongodb';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const { action, email, password, name, role_id } = await req.json();
    const db = await getMongoDb();

    if (action === 'login') {
      if (!email || !password) return NextResponse.json({ error: 'Email and password required' }, { status: 400 });

      const user = await db.collection('users').findOne({ email });
      if (!user || !user.isActive) return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });

      const valid = await verifyPassword(password, user.passwordHash);
      if (!valid) return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });

      const token = await signToken({
        id: user._id.toHexString(),
        email: user.email,
        name: user.name,
        role: user.role,
        permissions: user.permissions ?? [],
      });

      const cookieStore = await cookies();
      cookieStore.set('giftos_session', token, {
        httpOnly: true, secure: false, sameSite: 'lax', maxAge: 86400, path: '/'
      });

      return NextResponse.json({ ok: true, user: { id: user._id.toHexString(), name: user.name, role: user.role } });
    }

    if (action === 'logout') {
      const cookieStore = await cookies();
      cookieStore.delete('giftos_session');
      return NextResponse.json({ ok: true });
    }

    if (action === 'setup') {
      const existing = await db.collection('users').countDocuments();
      if (existing > 0) return NextResponse.json({ error: 'Store already set up' }, { status: 400 });
      if (!email || !password || !name) return NextResponse.json({ error: 'Name, email, and password required' }, { status: 400 });

      const ownerRole = await db.collection('roles').findOne({ name: 'owner' });
      const hash = await hashPassword(password);
      const result = await db.collection('users').insertOne({
        email, passwordHash: hash, name,
        roleId: ownerRole?._id ?? null,
        role: 'owner',
        permissions: ['*'],
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      return NextResponse.json({ ok: true, id: result.insertedId.toHexString() });
    }

    if (action === 'setup_check') {
      const count = await db.collection('users').countDocuments();
      return NextResponse.json({ needed: count === 0 });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ user: null });
  return NextResponse.json({ user: session });
}
