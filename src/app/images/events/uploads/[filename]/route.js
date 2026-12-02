import { query } from '@/lib/db';

export const dynamic = 'force-dynamic';

const MIME_BY_EXTENSION = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

export async function GET(_request, { params }) {
  const { filename } = await params;
  const match = /^event-(\d+)\.(jpg|png|webp)$/i.exec(filename || '');
  if (!match) return new Response('Not found', { status: 404 });

  const eventId = Number(match[1]);
  if (!Number.isSafeInteger(eventId) || eventId <= 0) {
    return new Response('Not found', { status: 404 });
  }

  const result = await query(
    `select content_type, file_data
     from academy_event_flyers where event_id = $1`,
    [eventId],
  );
  const flyer = result.rows[0];
  if (!flyer || flyer.content_type !== MIME_BY_EXTENSION[match[2].toLowerCase()]) {
    return new Response('Not found', { status: 404 });
  }

  return new Response(flyer.file_data, {
    headers: {
      'Content-Type': flyer.content_type,
      'Content-Length': String(flyer.file_data.length),
      'Content-Disposition': `inline; filename="${filename}"`,
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
