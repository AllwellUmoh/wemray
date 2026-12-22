import { addCalendarDays, isDateOnly } from './learning-calendar.js';

export const PILOT_CHECKS = [
  ['desktop', 'Desktop calendar and task navigation checked'],
  ['mobile', 'Phone calendar and task navigation checked'],
  ['reschedule', 'Rescheduled class and updated time checked'],
  ['cancel', 'Cancelled class and activity states checked'],
  ['links', 'Meeting links, video links and missing-link messages checked'],
  ['empty', 'Empty calendar and task states checked'],
  ['feedback', 'Submission, feedback and revision checked'],
];

// Shared by student calendar, task list and task actions. The aliases are fixed.
export const PILOT_TASK_WINDOW_SQL = `
  (pilot.week_number is null or (
    (case when t.submission_mode = 'submit' and t.due_at is not null then t.due_at else t.release_at end
      at time zone c.time_zone)::date >= c.start_date + (pilot.week_number - 1) * 7
    and (case when t.submission_mode = 'submit' and t.due_at is not null then t.due_at else t.release_at end
      at time zone c.time_zone)::date < c.start_date + pilot.week_number * 7
  ))
`;

export function pilotWeekRange(startDate, week, duration) {
  if (!isDateOnly(startDate) || !Number.isInteger(duration) || duration < 1 || duration > 52
    || !Number.isInteger(week) || week < 1 || week > duration) return null;
  const start = addCalendarDays(startDate, (week - 1) * 7);
  return { start, end: addCalendarDays(start, 7) };
}

export function pilotReadiness({ sessions, tasks, studentCount }) {
  const scheduled = sessions.filter((s) => s.status === 'scheduled');
  const published = tasks.filter((t) => t.status === 'published');
  const missingMeetings = scheduled.filter((s) => !s.join_url?.trim()).length;
  const missingVideos = published.filter((t) => t.kind === 'video' && !t.resources?.some((r) => {
    try { return ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'].includes(new URL(r.url).hostname); }
    catch { return false; }
  })).length;
  const required = [
    { label: 'At least one assigned student', ok: studentCount > 0 },
    { label: 'At least one scheduled class', ok: scheduled.length > 0 },
    { label: 'Meeting links on scheduled classes', ok: missingMeetings === 0 && scheduled.length > 0 },
    { label: 'At least one published project for submission', ok: published.some((t) => t.kind === 'project' && t.submission_mode === 'submit') },
    { label: 'YouTube links on published videos', ok: missingVideos === 0 },
  ];
  const warnings = [];
  if (scheduled.length < 2) warnings.push('This week has fewer than two scheduled classes.');
  if (!published.some((t) => t.kind === 'video')) warnings.push('No video activity is published this week.');
  if (!published.some((t) => t.kind === 'practice')) warnings.push('No practice activity is published this week.');
  if (tasks.some((t) => t.status === 'draft')) warnings.push('Draft activities will remain hidden from students.');
  return { required, warnings, ready: required.every((item) => item.ok) };
}

export function pilotChecklistComplete(checklist) {
  return PILOT_CHECKS.every(([key]) => checklist?.[key] === true);
}
