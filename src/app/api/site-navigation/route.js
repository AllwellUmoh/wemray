import { NextResponse } from 'next/server';
import { getSiteNavigationAccount } from '@/lib/site-navigation';

export const dynamic = 'force-dynamic';

export async function GET() {
  const account = await getSiteNavigationAccount();
  return NextResponse.json({ account }, { headers: { 'Cache-Control': 'private, no-store' } });
}
