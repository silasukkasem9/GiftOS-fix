import { NextResponse } from 'next/server';
import { healthCheck } from '@/lib/mongo/client';

export const dynamic = 'force-dynamic';

export async function GET() {
  const result = await healthCheck();
  return NextResponse.json(result, { status: result.ok ? 200 : 503 });
}
