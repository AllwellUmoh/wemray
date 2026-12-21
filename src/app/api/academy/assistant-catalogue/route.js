import { NextResponse } from 'next/server';
import { listCoursesForAssistant, listTracks } from '@/lib/academy/courses';

export const dynamic = 'force-dynamic';

export async function GET() {
  const [courses, tracks] = await Promise.all([listCoursesForAssistant(), listTracks()]);
  return NextResponse.json({ courses, tracks }, { headers: { 'Cache-Control': 'no-store' } });
}
