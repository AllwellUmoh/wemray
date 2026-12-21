'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin-auth';
import { query } from '@/lib/db';
import { normalizeRaynovationCommunityUrl } from '@/lib/raynovation/site-url';

export async function saveRaynovationCommunityAction(_state, formData) {
  await requireAdmin();
  const value = String(formData.get('invite_url') || '').trim();
  const inviteUrl = normalizeRaynovationCommunityUrl(value);
  if (!inviteUrl || value.length > 2048) {
    return { error: 'Enter a complete WhatsApp group invite link starting with https://chat.whatsapp.com/.' };
  }

  try {
    await query(
      `insert into raynovation_community_settings (id, invite_url, updated_at)
       values (1, $1, now())
       on conflict (id) do update set invite_url = excluded.invite_url, updated_at = now()`,
      [inviteUrl],
    );
  } catch (error) {
    console.error('Unable to save Raynovation community link', error);
    return { error: 'The community link could not be saved. Please try again.' };
  }

  revalidatePath('/admin/raynovation-community');
  revalidatePath('/raynovation/student', 'layout');
  return { success: true, url: inviteUrl };
}
