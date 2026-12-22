'use server';

import { revalidatePath } from 'next/cache';
import { pool } from '@/lib/db';
import { requireRaynovationStudent } from '@/lib/raynovation/student-auth';

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function text(formData, key, maxLength) {
  const value = String(formData.get(key) || '').trim();
  return value.length <= maxLength ? value : null;
}

function validPhone(value) {
  return !value || (/^\+?[0-9][0-9\s().-]{5,28}$/.test(value) && value.replace(/\D/g, '').length >= 7);
}

function matchesSignature(data, type) {
  if (type === 'image/jpeg') return data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  if (type === 'image/png') return data.length >= 8 && data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (type === 'image/webp') return data.length >= 12 && data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP';
  return false;
}

async function imageUpload(value) {
  if (!value || typeof value !== 'object' || typeof value.arrayBuffer !== 'function' || Number(value.size) === 0) {
    return { file: null };
  }
  if (Number(value.size) > MAX_IMAGE_BYTES) return { error: 'Choose a photo that is 2 MB or smaller.' };
  const type = String(value.type || '').toLowerCase();
  if (!IMAGE_TYPES.has(type)) return { error: 'Upload a JPG, PNG or WebP image.' };
  const data = Buffer.from(await value.arrayBuffer());
  if (!matchesSignature(data, type)) return { error: 'This file does not appear to be a valid image.' };
  return { file: { type, data } };
}

export async function saveStudentProfileAction(_previousState, formData) {
  const { student } = await requireRaynovationStudent();
  if (student.must_change_password) return { error: 'Change your temporary password before editing your profile.' };

  const displayName = text(formData, 'display_name', 80);
  const certificateName = text(formData, 'certificate_name', 100);
  const phone = text(formData, 'phone', 32);
  const whatsapp = text(formData, 'whatsapp_number', 32);
  const bio = text(formData, 'bio', 300);
  const learningGoal = text(formData, 'learning_goal', 500);
  const upload = await imageUpload(formData.get('profile_image'));
  const removeImage = formData.get('remove_profile_image') === 'on';

  if ([displayName, certificateName, phone, whatsapp, bio, learningGoal].some((value) => value === null)) {
    return { error: 'One or more profile fields are too long. Review the limits below and try again.' };
  }
  if (!certificateName) return { error: 'Add the name you want printed on a future certificate.' };
  if (!validPhone(phone) || !validPhone(whatsapp)) {
    return { error: 'Enter a valid phone number, including the country code when possible.' };
  }
  if (upload.error) return { error: upload.error };

  const keepImage = !upload.file && !removeImage;
  const imageType = upload.file?.type || null;
  const imageData = upload.file?.data || null;
  const client = await pool.connect();
  try {
    const imageUpdate = keepImage
      ? 'profile_image_type = raynovation_student_profiles.profile_image_type, profile_image_data = raynovation_student_profiles.profile_image_data'
      : 'profile_image_type = excluded.profile_image_type, profile_image_data = excluded.profile_image_data';
    await client.query(`
      insert into raynovation_student_profiles
        (student_user_id, display_name, certificate_name, phone, whatsapp_number, bio, learning_goal, profile_image_type, profile_image_data, updated_at)
      values ($1, $2, $3, $4, $5, $6, $7, $8, $9, now())
      on conflict (student_user_id) do update set
        display_name = excluded.display_name,
        certificate_name = excluded.certificate_name,
        phone = excluded.phone,
        whatsapp_number = excluded.whatsapp_number,
        bio = excluded.bio,
        learning_goal = excluded.learning_goal,
        ${imageUpdate},
        updated_at = now()
    `, [student.user_id, displayName, certificateName, phone, whatsapp, bio, learningGoal, imageType, imageData]);
  } catch (error) {
    console.error('Unable to save Raynovation student profile', error);
    return { error: 'Your profile could not be saved. Please try again.' };
  } finally {
    client.release();
  }

  revalidatePath('/student/profile');
  revalidatePath('/student');
  revalidatePath('/student/certificates');
  revalidatePath('/admin/raynovation/progress');
  return { success: 'Your profile has been saved.' };
}
