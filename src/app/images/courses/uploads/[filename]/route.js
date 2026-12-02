import { query } from '@/lib/db';

export const dynamic = 'force-dynamic';

const MIME_BY_EXTENSION = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

export async function GET(_request, { params }) {
  const { filename } = await params;
  const match = /^course-(\d+)-([0-9a-f-]{36})\.(jpg|png|webp)$/i.exec(filename || '');
  if (!match) return new Response('Not found', { status: 404 });

  const courseId = Number(match[1]);
  if (!Number.isSafeInteger(courseId) || courseId <= 0) {
    return new Response('Not found', { status: 404 });
  }

  const result = await query(
    `select content_type, file_data
     from academy_course_images
     where course_id = $1 and file_name = $2`,
    [courseId, filename],
  );
  const image = result.rows[0];
  if (!image || image.content_type !== MIME_BY_EXTENSION[match[3].toLowerCase()]) {
    return new Response('Not found', { status: 404 });
  }

  return new Response(image.file_data, {
    headers: {
      'Content-Type': image.content_type,
      'Content-Length': String(image.file_data.length),
      'Content-Disposition': `inline; filename="${filename}"`,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
