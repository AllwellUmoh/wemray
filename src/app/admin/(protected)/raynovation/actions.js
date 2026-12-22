'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin-auth';
import { query } from '@/lib/db';

export async function setTrackSwitchingAction(_state, data) {
  await requireAdmin();
  const raw = String(data.get('is_open') || '');
  if (!['true', 'false'].includes(raw)) return { error: 'Choose whether track changes should be open or closed.' };
  try {
    const result = await query(`
      update raynovation_track_switch_settings set is_open = $1, updated_at = now()
      where id = 1 returning is_open
    `, [raw === 'true']);
    if (!result.rowCount) return { error: 'The track change setting is unavailable.' };
    revalidatePath('/admin/raynovation');
    revalidatePath('/student');
    return { saved: true, isOpen: result.rows[0].is_open };
  } catch (error) {
    console.error('Unable to update Raynovation track switching', error);
    return { error: 'The track change setting could not be saved.' };
  }
}
