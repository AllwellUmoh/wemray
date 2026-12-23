import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/admin-auth';
import { listCalendarCohorts } from '@/lib/raynovation/learning-calendar-data';
import { isCalendarId } from '@/lib/raynovation/learning-calendar';
import { getAdminLearningTask, listAdminTaskSubmissions, listAdminTaskCompletions, formatTaskMoment } from '@/lib/raynovation/learning-tasks-data';
import { CompletionReviewForm, TaskForm } from '../TaskForms';
import { archiveCancelledTaskAction } from '../actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Edit Learning Activity | Wemray Admin' };

export default async function EditActivityPage({ params, searchParams }) {
  await requireAdmin();
  const { taskId } = await params;
  if (!isCalendarId(taskId)) notFound();
  const [task, cohorts, search] = await Promise.all([getAdminLearningTask(taskId), listCalendarCohorts(), searchParams]);
  if (!task) notFound();
  const state = ['submitted', 'returned', 'reviewed'].includes(search?.state) ? search.state : null;
  const query = typeof search?.search === 'string' ? search.search.trim().slice(0, 120) : '';
  const submissions = await listAdminTaskSubmissions(taskId, state, query);
  const completions = task.submission_mode === 'complete' && task.kind !== 'quiz' ? await listAdminTaskCompletions(taskId) : [];
  return (
    <div className="rl-admin-page">
      <Link className="rl-back" href={'/admin/raynovation/tasks?cohort=' + task.cohort_id}>← Cohort activities</Link>
      <header className="rl-admin-heading"><span className="rl-kicker">{task.cohort_name} · {task.kind}</span>
        <h1>{task.title}</h1><p><span className={'rl-pill rl-' + task.status}>{task.status}</span> · {task.completion_count} completions</p>
      </header>
      {search?.saved === '1' ? <p className="rl-success" role="status">Activity saved.</p> : null}
      {task.status === 'cancelled' ? <form action={archiveCancelledTaskAction}>
        <input type="hidden" name="task_id" value={task.id} />
        <button className="rl-outline-button" type="submit">Remove cancelled task</button>
        <p className="rl-muted">Removes it from the task list and keeps any existing work in the database.</p>
      </form> : null}
      <div className="rl-form-actions"><Link className="rl-outline-button" href={'/admin/raynovation/tasks/' + taskId + '/preview'}>Preview student view</Link></div>
      <p className="rl-notice">Changes apply to future work. Submitted versions retain the instructions and rubric in effect when they were submitted.</p>
      <section className="rl-panel"><h2>Edit activity</h2><TaskForm key={task.id + task.status + task.title} cohorts={cohorts} task={task} /></section>
      {task.submission_mode === 'submit' ? <section className="rl-panel">
        <h2>Student submissions</h2>
        {task.kind === 'collaboration' ? <p className="rl-muted">Team members share a submission. Reviewing one copy updates the whole team.</p> : null}
        <form className="rl-task-filters" method="get">
          <label className="rl-field"><span>Review status</span><select name="state" defaultValue={state || ''}>
            <option value="">All statuses</option>{['submitted', 'returned', 'reviewed'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select></label>
          <label className="rl-field"><span>Student name or email</span><input name="search" defaultValue={query} maxLength={120} /></label>
          <button className="rl-outline-button" type="submit">Filter</button>
        </form>
        {submissions.length ? <div className="rl-list">{submissions.map((s) => (
          <Link className="rl-list-link" key={s.id} href={'/admin/raynovation/tasks/' + taskId + '/submissions/' + s.id}>
            <span><strong>{s.name || s.email}</strong><small>{s.email} · Version {s.version} · {formatTaskMoment(s.submitted_at, task.time_zone)}</small></span>
            <span className="rl-list-meta"><span className="rl-pill">{s.review_state}</span>{!s.is_latest ? <small>Earlier version</small> : null}</span>
          </Link>
        ))}</div> : <p className="rl-muted">No matching submissions yet.</p>}
      </section> : task.kind === 'quiz' ? <section className="rl-panel"><h2>Quiz scores</h2>
        <p className="rl-muted">Quiz scores are calculated automatically from each student’s answers.</p>
      </section> : <section className="rl-panel"><h2>Activity completions</h2>
        <p className="rl-muted">Review each student’s reflection, assign a percentage score and share feedback. This works across all Raynovation tracks.</p>
        {completions.length ? <div className="rl-list">{completions.map((item) => <div className="rl-member-row" key={item.student_user_id}>
          <span><strong>{item.name || item.email}</strong><small>{formatTaskMoment(item.completed_at, task.time_zone)}</small>
            {item.reflection ? <p className="rl-task-text">Student reflection: {item.reflection}</p> : <small>No reflection provided.</small>}
            {item.review_state === 'reviewed' && item.feedback ? <p className="rl-task-text">Previous feedback: {item.feedback}</p> : null}
          </span>
          <CompletionReviewForm key={item.student_user_id + item.review_state + item.score} taskId={taskId} completion={item} />
        </div>)}</div> : <p className="rl-muted">No completions yet.</p>}
      </section>}
    </div>
  );
}
