import { query } from '@/lib/db';

export async function getTrackSwitchingState(studentUserId = null) {
  try {
    const settings = await query('select is_open from raynovation_track_switch_settings where id = 1');
    const isOpen = Boolean(settings.rows[0]?.is_open);
    if (!studentUserId) return { isOpen, hasSwitched: false };
    const history = await query(
      'select 1 from raynovation_track_switch_history where student_user_id = $1', [studentUserId],
    );
    return { isOpen, hasSwitched: Boolean(history.rowCount) };
  } catch (error) {
    if (error.code === '42P01') return { isOpen: false, hasSwitched: false };
    throw error;
  }
}
