import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/admin-auth';
import { isCalendarId } from '@/lib/raynovation/learning-calendar';
import TaskTime from '@/app/raynovation/student/tasks/TaskTime';
import { getAdminLearningTask } from '@/lib/raynovation/learning-tasks-data';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Activity Preview | Wemray Admin' };

export default async function ActivityPreviewPage({ params }) {
  await requireAdmin();
  const { taskId } = await params;
  if (!isCalendarId(taskId)) notFound();
  const task = await getAdminLearningTask(taskId);
  if (!task) notFound();
  return <div className="rl-admin-page">
    <Link className="rl-back" href={'/admin/raynovation/tasks/' + taskId}>← Edit activity</Link>
    <header className="rl-admin-heading"><span className="rl-kicker">Student preview · {task.status}</span>
      <h1>{task.title}</h1><p>{task.cohort_name} · {task.kind}</p>
    </header>
    <section className="rl-panel"><h2>Activity details</h2>
      <p className="rl-muted">Opens <TaskTime value={task.release_at} /></p>
      {task.due_at ? <p className="rl-muted">Due <TaskTime value={task.due_at} /></p> : null}
      <p className="rl-task-text">{task.instructions || 'No instructions added yet.'}</p>
      {task.suggested_minutes ? <p className="rl-muted">Suggested viewing time · {task.suggested_minutes} minutes</p> : null}
      {task.resources?.map((resource, index) => <a className="rl-back" key={index} href={resource.url} target="_blank" rel="noopener noreferrer">{resource.label} ↗</a>)}
      {task.text_alternative ? <p className="rl-task-text">{task.text_alternative}</p> : null}
      <p className="rl-notice">{task.kind === 'quiz' ? 'A reviewer will read each quiz response before assigning a mark.' : task.submission_mode === 'submit' ? 'Students will be able to submit text or a link when the activity opens.' : 'Students will be able to mark this activity complete when it opens.'}</p>
    </section>
  </div>;
}
