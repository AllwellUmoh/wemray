import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireTrainer } from '@/lib/raynovation/trainer-auth';
import { isCalendarId } from '@/lib/raynovation/learning-calendar';
import { formatTaskMoment, getAdminLearningTask, getAdminTaskSubmission } from '@/lib/raynovation/learning-tasks-data';
import { ReviewForm } from '@/app/admin/(protected)/raynovation/tasks/TaskForms';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Review Student Work | Raynovation Trainer' };

export default async function TrainerReviewSubmissionPage({ params, searchParams }) {
  const trainer = await requireTrainer();
  const { taskId, submissionId } = await params;
  if (!isCalendarId(taskId) || !isCalendarId(submissionId)) notFound();
  const [task, submission, search] = await Promise.all([
    getAdminLearningTask(taskId), getAdminTaskSubmission(taskId, submissionId, trainer.user.id), searchParams,
  ]);
  if (!task || !submission || !trainer.trackKeys.includes(task.track_key)) notFound();
  const snapshot = submission.task_snapshot;
  return <main className="trainer-content rl-admin-page">
    <Link className="rl-back" href={'/trainer/tasks/' + taskId}>← Activity and submissions</Link>
    <header className="trainer-page-header"><p className="trainer-kicker">{task.track_label || task.track_key} · Version {submission.version}</p>
      <h1>{submission.name || submission.email}</h1><p>{snapshot.title} · {formatTaskMoment(submission.submitted_at, task.time_zone)}</p>
    </header>
    {search?.saved === '1' ? <p className="rl-success" role="status">Review saved and made available to the student.</p> : null}
    <section className="rl-panel"><h2>Submitted work</h2><p className="rl-muted">{submission.email} · {submission.review_state}</p>
      <details className="rl-month-group"><summary>Instructions at submission</summary><p className="rl-task-text">{snapshot.instructions}</p></details>
      {submission.response_text ? <p className="rl-task-text">{submission.response_text}</p> : null}
      {submission.response_url ? <a className="rl-back" href={submission.response_url} target="_blank" rel="noopener noreferrer">Open submitted link ↗</a> : null}
    </section>
    <section className="rl-panel"><h2>Score and feedback</h2>
      {submission.is_latest ? <ReviewForm key={submission.id + submission.review_state} submission={submission} /> : <>
        <p className="rl-muted">This is an earlier version. Review the latest submission to update the student’s feedback.</p>
        {submission.feedback ? <p className="rl-task-text">{submission.feedback}</p> : null}
      </>}
    </section>
  </main>;
}
