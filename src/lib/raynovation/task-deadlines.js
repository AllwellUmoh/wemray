import { addCalendarDays, isDateOnly } from './learning-calendar.js';

export const TASK_ZONE = 'Africa/Lagos';

export function deadlineWindow(date) {
  if (!isDateOnly(date)) return null;
  const day = new Date(date + 'T00:00:00Z').getUTCDay();
  return {
    end: addCalendarDays(date, day === 2 || day === 5 ? 2 : 1),
    fixed: day === 2,
    capped: day === 5,
  };
}

// Revisions can extend ordinary tasks. Weekly deadlines remain hard limits.
export const EFFECTIVE_DEADLINE = `case
  when extract(isodow from t.release_at at time zone 'Africa/Lagos') in (2,5)
    then least(t.due_at, latest.revised_due_at)
  else coalesce(latest.revised_due_at, t.due_at) end`;
