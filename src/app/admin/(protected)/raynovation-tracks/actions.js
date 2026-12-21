'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/admin-auth';
import { query } from '@/lib/db';
import { slugify } from '@/lib/slugify';

export async function saveRaynovationTrackAction(_state, formData) {
  await requireAdmin();
  const key = String(formData.get('key') || '').trim();
  const label = String(formData.get('label') || '').trim();
  const description = String(formData.get('description') || '').trim();
  const order = Number(formData.get('sort_order'));
  const isActive = formData.get('is_active') === 'on';
  const newKey = slugify(label).slice(0, 80).replace(/-+$/, '');

  if (!label || label.length > 160 || !newKey) return { error: 'Enter a track name of up to 160 characters.' };
  if (description.length > 3000) return { error: 'Keep the description under 3,000 characters.' };
  if (!Number.isSafeInteger(order) || order < 0 || order > 1000000) return { error: 'Enter a valid display order.' };

  try {
    if (key) {
      const result = await query(
        `update raynovation_tracks set label = $2, description = $3, sort_order = $4,
         is_active = $5, updated_at = now() where key = $1 returning key`,
        [key, label, description, order, isActive],
      );
      if (!result.rows.length) return { error: 'That track could not be found.' };
    } else {
      await query(
        `insert into raynovation_tracks (key, label, description, sort_order, is_active)
         values ($1, $2, $3, $4, $5)`,
        [newKey, label, description, order, isActive],
      );
    }
  } catch (error) {
    if (error.code === '23505') return { error: 'A track with this name already exists.' };
    console.error('Unable to save Raynovation track', error);
    return { error: 'The track could not be saved. Please try again.' };
  }

  revalidatePath('/admin/raynovation-tracks');
  revalidatePath('/raynovation/apply');
  redirect(`/admin/raynovation-tracks?saved=${Date.now()}`);
}
