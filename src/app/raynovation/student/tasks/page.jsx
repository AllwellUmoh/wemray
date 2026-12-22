import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ListChecks } from 'lucide-react';
import { requireRaynovationStudent } from '@/lib/raynovation/student-auth';
import { listStudentLearningTasks, formatTaskMoment } from '@/lib/raynovation/learning-tasks-data';
import { LEARNING_KINDS, LEARNING_STATE_LABELS, learningTaskState } from '@/lib/raynovation/learning-tasks';
import StudentDashboardShell from '../StudentDashboardShell';
import StudentTaskRowMenu from './StudentTaskRowMenu';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Learning Tasks | Raynovation' };

export default async function StudentTasksPage({ searchParams }) {
  const { student } = await requireRaynovationStudent();
  if (student.must_change_password) redirect('/student/change-password');
  const [tasks, search] = await Promise.all([listStudentLearningTasks(student), searchParams]);
  const kind = LEARNING_KINDS.includes(search?.kind) ? search.kind : '';
  const state = Object.hasOwn(LEARNING_STATE_LABELS, search?.state) ? search.state : '';
  const weeks = [...new Set(tasks.map((task) => task.week_number))].sort((a, b) => a - b);
  const week = weeks.includes(Number(search?.week)) ? Number(search.week) : null;
  const filtered = tasks.filter((task) => (!kind || task.kind === kind) && (!state || learningTaskState(task) === state) && (week === null || task.week_number === week));
  return <StudentDashboardShell student={student} activeSection="tasks">
    <div className="ryst-content rl-student-tasks">
      <header className="rl-student-heading"><span className="rl-student-kicker"><ListChecks size={16} aria-hidden="true" /> Your learning</span>
        <h1>Learning tasks</h1><p>Watch, practise and submit your work for your cohort.</p>
      </header>
      <section className="rl-task-panel">
        <form className="rl-task-filters" method="get">
          <label><span>Activity type</span><select name="kind" defaultValue={kind}>
            <option value="">All types</option>{LEARNING_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
          </select></label>
          <label><span>Status</span><select name="state" defaultValue={state}>
            <option value="">All statuses</option>{Object.entries(LEARNING_STATE_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
          <label><span>Week</span><select name="week" defaultValue={week ?? ''}>
            <option value="">All weeks</option>{weeks.map((w) => <option key={w} value={w}>{w > 0 ? 'Week ' + w : 'Before cohort'}</option>)}
          </select></label>
          <button type="submit" className="rl-task-filter-button">Filter</button>
        </form>
        <div className="rl-task-table" role="table" aria-label="Learning tasks">
          <div className="rl-task-table-head" role="row">
            <span role="columnheader">Task</span><span role="columnheader">Activity details</span><span role="columnheader"><span className="rl-task-visually-hidden">Task options</span></span>
          </div>
          {filtered.length ? filtered.map((task) => {
            const taskState = learningTaskState(task);
            return <div className="rl-task-row" role="row" key={task.id}>
              <div className="rl-task-row-title" role="cell">
                <Link href={'/student/tasks/' + task.id}>{task.title}</Link>
                <small>{task.week_number > 0 ? 'Week ' + task.week_number : 'Before cohort'}</small>
              </div>
              <div className="rl-task-row-details" role="cell">
                <span className="rl-task-kind">{task.kind}</span>
                <span className="rl-task-row-date">{task.due_at ? 'Due ' + formatTaskMoment(task.due_at, task.time_zone) : 'Opens ' + formatTaskMoment(task.release_at, task.time_zone)}</span>
                <span className={'rl-task-badge is-' + taskState}>{LEARNING_STATE_LABELS[taskState]}</span>
              </div>
              <div className="rl-task-row-menu" role="cell"><StudentTaskRowMenu taskId={task.id} taskTitle={task.title} /></div>
            </div>;
          }) : <p className="rl-calendar-muted rl-task-empty">{tasks.length ? 'No activities match these filters.' : 'Your published learning activities will appear here when your cohort is ready.'}</p>}
        </div>
      </section>
    </div>
  </StudentDashboardShell>;
}
