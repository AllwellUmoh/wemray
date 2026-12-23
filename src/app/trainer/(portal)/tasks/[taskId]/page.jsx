import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireTrainer } from '@/lib/raynovation/trainer-auth';
import { listCalendarCohorts } from '@/lib/raynovation/learning-calendar-data';
import { isCalendarId } from '@/lib/raynovation/learning-calendar';
import { formatTaskMoment, getAdminLearningTask, listAdminTaskCompletions, listAdminTaskSubmissions } from '@/lib/raynovation/learning-tasks-data';
import { CompletionReviewForm, TaskForm } from '@/app/admin/(protected)/raynovation/tasks/TaskForms';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Review Track Activity | Raynovation Trainer' };

export default async function TrainerTaskDetailPage({ params, searchParams }) {
  const trainer = await requireTrainer();
  const { taskId } = await params;
  if (!isCalendarId(taskId)) notFound();
  const [task, search] = await Promise.all([getAdminLearningTask(taskId), searchParams]);
  if (!task || !trainer.trackKeys.includes(task.track_key)) notFound();
  const [cohorts, submissions, completions] = await Promise.all([
    listCalendarCohorts({ trackKeys: trainer.trackKeys }),
    task.submission_mode === 'submit' ? listAdminTaskSubmissions(taskId) : Promise.resolve([]),
    task.submission_mode === 'complete' && task.kind !== 'quiz' ? listAdminTaskCompletions(taskId) : Promise.resolve([]),
  ]);
  return <main className="trainer-content rl-admin-page">
    <Link className="rl-back" href={'/trainer/tasks?track=' + task.track_key}>← Track activities</Link>
    <header className="trainer-page-header"><p className="trainer-kicker">{task.track_label || task.track_key} · {task.kind}</p>
      <h1>{task.title}</h1><p><span className={'rl-pill rl-' + task.status}>{task.status}</span> · {task.cohort_name} · {task.completion_count} completions</p>
    </header>
    {search?.saved === '1' ? <p className="rl-success" role="status">Activity saved.</p> : null}
    <section className="rl-panel"><h2>Edit activity</h2><TaskForm key={task.id + task.status + task.title} cohorts={cohorts} task={task} /></section>
    {task.submission_mode === 'submit' ? <section className="rl-panel">
      <div className="rl-panel-heading"><div><h2>Student submissions</h2><p className="rl-muted">Open student work to score it and leave feedback.</p></div></div>
      {submissions.length ? <div className="rl-list">{submissions.map((item) => <Link className="rl-list-link" key={item.id} href={'/trainer/tasks/' + taskId + '/submissions/' + item.id}>
        <span><strong>{item.name || item.email}</strong><small>{item.email} · Version {item.version} · {formatTaskMoment(item.submitted_at, task.time_zone)}</small></span>
        <span className="rl-list-meta"><span className="rl-pill">{item.review_state}</span>{!item.is_latest ? <small>Earlier version</small> : null}</span>
      </Link>)}</div> : <p className="rl-muted">No student submissions yet.</p>}
    </section> : task.kind !== 'quiz' ? <section className="rl-panel">
      <div className="rl-panel-heading"><div><h2>Completed tasks</h2><p className="rl-muted">Read each student reflection, then save a score and private feedback for the student.</p></div></div>
      {completions.length ? <div className="trainer-completion-list">{completions.map((item) => <article className="trainer-completion-card" key={item.student_user_id}>
        <header><div><h3>{item.name || item.email}</h3><p>{item.email} · Completed {formatTaskMoment(item.completed_at, task.time_zone)}</p></div>
          <span className={'rl-pill ' + (item.review_state === 'reviewed' ? 'rl-published' : '')}>{item.review_state === 'reviewed' ? `Reviewed · ${item.score} / 100` : 'Needs review'}</span></header>
        {item.reflection ? <div className="trainer-student-reflection"><strong>Student reflection</strong><p>{item.reflection}</p></div> : <p className="rl-muted">The student marked the task complete without a reflection.</p>}
        {item.review_state === 'reviewed' && item.feedback ? <div className="trainer-student-reflection"><strong>Saved feedback</strong><p>{item.feedback}</p></div> : null}
        <CompletionReviewForm key={item.student_user_id + item.review_state + item.score} taskId={taskId} completion={item} />
      </article>)}</div> : <p className="rl-muted">No students have marked this activity complete yet.</p>}
    </section> : null}
  </main>;
}
