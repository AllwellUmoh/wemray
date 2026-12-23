import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requireRaynovationStudent } from '@/lib/raynovation/student-auth';
import { isCalendarId } from '@/lib/raynovation/learning-calendar';
import { listStudentLearningTasks, getStudentTaskHistory, getLearningQuizQuestions, formatTaskMoment } from '@/lib/raynovation/learning-tasks-data';
import { LEARNING_STATE_LABELS, learningTaskState } from '@/lib/raynovation/learning-tasks';
import { getCollaborationTeam } from '@/lib/raynovation/collaboration';
import { pool } from '@/lib/db';
import StudentDashboardShell from '../../StudentDashboardShell';
import { CompletionForm, SubmissionForm } from '../StudentTaskForms';
import TaskTime from '../TaskTime';
import LearningQuizForm from '../LearningQuizForm';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Learning Activity | Raynovation' };

export default async function StudentActivityPage({ params, searchParams }) {
  const { student } = await requireRaynovationStudent();
  if (student.must_change_password) redirect('/student/change-password');
  const { taskId } = await params;
  if (!isCalendarId(taskId)) notFound();
  const [tasks, search] = await Promise.all([listStudentLearningTasks(student, taskId), searchParams]);
  const task = tasks[0];
  if (!task) notFound();
  const team = task.kind === 'collaboration' && task.is_open
    ? await getCollaborationTeam(pool, taskId, student.user_id) : [];
  const history = task.submission_mode === 'submit' ? await getStudentTaskHistory(taskId, student.user_id) : [];
  const latest = history[0] || null;
  const questions = task.kind === 'quiz' && task.is_open && !task.is_submission_closed && !task.completed_at
    ? await getLearningQuizQuestions(taskId) : [];
  const state = learningTaskState(task);
  return <StudentDashboardShell student={student} activeSection="tasks">
    <div className="ryst-content rl-student-tasks">
      <Link className="rl-task-back" href="/student/tasks">← All learning tasks</Link>
      <header className="rl-student-heading"><span className="rl-student-kicker">{task.kind} activity</span>
        <h1>{task.title}</h1><span className={'rl-task-badge is-' + state}>{LEARNING_STATE_LABELS[state]}</span>
      </header>
      {search?.submitted === '1' ? <p className="rl-task-success" role="status">Your work was submitted.</p> : null}
      {search?.updated === '1' ? <p className="rl-task-success" role="status">Activity status updated.</p> : null}
      <section className="rl-task-panel">
        <h2>Activity details</h2>
        <p className="rl-calendar-muted">Opens <TaskTime value={task.release_at} /></p>
        {task.due_at ? <p className="rl-calendar-muted">Due <TaskTime value={task.due_at} /></p> : null}
        {task.status === 'cancelled' ? <p className="rl-task-notice">This activity has been cancelled.</p>
          : !task.is_open ? <p className="rl-task-notice">This activity will be available when it opens.</p> : <>
          <p className="rl-task-text">{task.instructions}</p>
          {task.is_submission_closed ? <p className="rl-task-notice">The deadline has passed. You can still review the task details.</p> : null}
          {task.kind === 'collaboration' ? <div className="rl-task-feedback">
            <strong>{team.length ? 'Team ' + team[0].group_number : 'Waiting for a team'}</strong>
            <p className="rl-task-text">{team.length ? team.map((member) => member.name || 'Student').join(' · ')
              : 'Your administrator will pair you with students in your track.'}</p>
            {team.length ? <small>One teammate can submit or revise the shared project for everyone.</small> : null}
          </div> : null}
          {task.suggested_minutes ? <p className="rl-calendar-muted">Suggested viewing time · {task.suggested_minutes} minutes</p> : null}
          {task.resources?.length ? <div className="rl-task-resources"><h3>Resources</h3>{task.resources.map((resource, index) =>
            <a key={index} href={resource.url} target="_blank" rel="noopener noreferrer">{resource.label} ↗</a>)}</div> : null}
          {task.text_alternative ? <details className="rl-task-feedback"><summary>Text alternative</summary><p className="rl-task-text">{task.text_alternative}</p></details> : null}
          {task.reflection ? <div className="rl-task-feedback"><strong>Your reflection</strong><p className="rl-task-text">{task.reflection}</p></div> : null}
          {task.completed_at && task.submission_mode === 'complete' ? <div className="rl-task-feedback">
            <strong>{task.review_state === 'reviewed' ? (task.completion_reviewer ? 'Marked by ' + task.completion_reviewer : 'Review') : 'Awaiting review'}</strong>
            {task.review_state === 'reviewed' ? <>
              {task.completion_score != null ? <p className="rl-task-text"><strong>Mark · {Number(task.completion_score)}%</strong></p> : null}
              {task.completion_feedback ? <p className="rl-task-text">{task.completion_feedback}</p> : null}
              {task.completion_reviewed_at ? <small>Reviewed {formatTaskMoment(task.completion_reviewed_at, task.time_zone)}</small> : null}
            </> : <p className="rl-task-text">Your mark and feedback will appear here after review.</p>}
          </div> : null}
          {!task.is_submission_closed && task.kind === 'quiz' && !task.completed_at
            ? questions.length ? <LearningQuizForm taskId={taskId} questions={questions} /> : <p className="rl-task-notice">Quiz questions are being prepared.</p>
            : !task.is_submission_closed && task.kind !== 'quiz' && task.submission_mode === 'complete' && !task.review_started && state !== 'reviewed'
              ? <CompletionForm taskId={taskId} completed={Boolean(task.completed_at)} video={task.kind === 'video'} /> : null}
        </>}
      </section>
      {history.length ? <section className="rl-task-panel"><h2>Submission history</h2>
        {history.map((item) => <article className="rl-task-history" key={item.id}>
          <div className="rl-task-card-top"><strong>Version {item.version}</strong><span className={'rl-task-badge is-' + item.review_state}>{LEARNING_STATE_LABELS[item.review_state]}</span></div>
          <small>{formatTaskMoment(item.submitted_at, task.time_zone)}</small>
          {item.response_text ? <p className="rl-task-text">{item.response_text}</p> : null}
          {item.response_url ? <a href={item.response_url} target="_blank" rel="noopener noreferrer">Open submitted link ↗</a> : null}
          {item.feedback ? <div className="rl-task-feedback"><strong>{item.reviewer_name ? (item.review_state === 'returned' ? 'Returned by ' : 'Marked by ') + item.reviewer_name : 'Feedback'}</strong><p className="rl-task-text">{item.feedback}</p>
            {item.score != null ? <p>Mark · {Number(item.score)}%</p> : null}</div> : null}
        </article>)}
      </section> : null}
      {task.is_open && !task.is_submission_closed && task.submission_mode === 'submit' && (task.kind !== 'collaboration' || team.length >= 2)
        && (!latest || latest.review_state === 'returned') ? (
        <section className="rl-task-panel"><h2>{latest ? 'Revise your work' : 'Submit your work'}</h2>
          <SubmissionForm taskId={taskId} previous={latest ? { response_text: latest.response_text, response_url: latest.response_url } : null} />
        </section>
      ) : null}
    </div>
  </StudentDashboardShell>;
}
