import { randomInt } from 'node:crypto';
import { addCalendarDays, isCalendarId } from './learning-calendar.js';
import { CalendarInputError } from './learning-errors.js';
import { listTrackStudents } from './learning-progress.js';
import { studentTrackCalendarSql } from './track-calendar.js';

const BRIEFS = {
  'web-design-development': 'Build a responsive website together. Agree on the audience and page structure in week 4, build and test it in week 5, then present the finished site in week 6.',
  'graphics-product-design': 'Create a shared design case study. Define the user and problem in week 4, build and test a prototype in week 5, then present the final design in week 6.',
  'ai-essential': 'Design an AI-assisted workflow together. Define the goal and review criteria in week 4, test and refine the workflow in week 5, then demonstrate it in week 6.',
  'digital-marketing': 'Plan an integrated campaign together. Define the audience and objective in week 4, develop content and measurement in week 5, then present the campaign in week 6.',
};

export function collaborationPairs(students, choose = (max) => randomInt(max)) {
  const shuffled = [...students];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = choose(i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const groups = [];
  while (shuffled.length >= 2) {
    const size = shuffled.length === 3 ? 3 : 2;
    groups.push(shuffled.splice(0, size));
  }
  return { groups, waiting: shuffled };
}

export async function createOrPairCollaboration(client, cohortId) {
  if (!isCalendarId(cohortId)) throw new CalendarInputError('Choose a valid calendar.');
  const cohort = (await client.query(`
    select id::text, track_key, time_zone, duration_weeks, status,
      to_char(start_date, 'YYYY-MM-DD') as start_date
    from raynovation_cohorts where id = $1 for update
  `, [cohortId])).rows[0];
  if (!cohort || cohort.status !== 'published' || cohort.duration_weeks < 6 || !BRIEFS[cohort.track_key]) {
    throw new CalendarInputError('Choose a published track calendar with at least six weeks.');
  }
  const selected = (await client.query(`select ${studentTrackCalendarSql('$1')}::text as id`, [cohort.track_key])).rows[0];
  if (selected.id !== cohort.id) throw new CalendarInputError('This is not the current calendar for the track.');
  let task = (await client.query(`
    select id::text, status, archived_at from raynovation_learning_tasks
    where cohort_id = $1 and template_key = 'track-collaboration-weeks-4-6' for update
  `, [cohortId])).rows[0];
  if (task && (task.status !== 'published' || task.archived_at)) {
    throw new CalendarInputError('The collaboration project is cancelled or removed. Review it in Tasks first.');
  }
  if (!task) {
    const release = addCalendarDays(cohort.start_date, 21);
    const due = addCalendarDays(cohort.start_date, 39);
    task = (await client.query(`
      insert into raynovation_learning_tasks
        (cohort_id, template_key, kind, title, instructions, submission_mode, release_at, due_at, status)
      values ($1, 'track-collaboration-weeks-4-6', 'collaboration', $2, $3, 'submit',
        ($4::date + time '09:00') at time zone $6, ($5::date + time '18:00') at time zone $6, 'published')
      returning id::text
    `, [cohortId, 'Collaboration project · Weeks 4–6',
      BRIEFS[cohort.track_key] + ' Submit one shared response or link for your team by Friday of week 6.',
      release, due, cohort.time_zone])).rows[0];
  }
  const students = await listTrackStudents(client, cohortId);
  const members = (await client.query(
    'select student_user_id from raynovation_collaboration_members where task_id = $1', [task.id],
  )).rows;
  const assigned = new Set(members.map((member) => member.student_user_id));
  const { groups, waiting } = collaborationPairs(students.filter((student) => !assigned.has(student.user_id)));
  let number = (await client.query(
    'select coalesce(max(group_number), 0)::int as number from raynovation_collaboration_groups where task_id = $1', [task.id],
  )).rows[0].number;
  for (const group of groups) {
    const id = (await client.query(`
      insert into raynovation_collaboration_groups (task_id, group_number) values ($1, $2) returning id::text
    `, [task.id, ++number])).rows[0].id;
    await client.query(`
      insert into raynovation_collaboration_members (group_id, task_id, student_user_id)
      select $1, $2, unnest($3::text[])
    `, [id, task.id, group.map((student) => student.user_id)]);
  }
  return { taskId: task.id, groups: groups.length, waiting: waiting.length };
}

export async function getCollaborationTeam(db, taskId, studentId) {
  const result = await db.query(`
    select g.group_number, u.name
    from raynovation_collaboration_members mine
    join raynovation_collaboration_groups g on g.id = mine.group_id
    join raynovation_collaboration_members m on m.group_id = g.id
    join "user" u on u.id = m.student_user_id
    where mine.task_id = $1 and mine.student_user_id = $2
    order by u.name, u.id
  `, [taskId, studentId]);
  return result.rows;
}

export async function getCollaborationMembers(db, taskId, studentId) {
  const result = await db.query(`
    select m.student_user_id from raynovation_collaboration_members mine
    join raynovation_collaboration_members m on m.group_id = mine.group_id
    where mine.task_id = $1 and mine.student_user_id = $2 order by m.student_user_id
  `, [taskId, studentId]);
  return result.rows.map((row) => row.student_user_id);
}
