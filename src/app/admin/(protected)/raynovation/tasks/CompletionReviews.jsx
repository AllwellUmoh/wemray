import { formatTaskMoment } from '@/lib/raynovation/learning-tasks-data';
import { CompletionReviewForm } from './TaskForms';

export default function CompletionReviews({ task, completions, selected }) {
  return <section className="rl-panel" id="reviews">
    <h2>{task.kind === 'quiz' ? 'Quiz responses' : 'Completed tasks'}</h2>
    <p className="rl-muted">Save your written feedback first. Students see it when you publish the mark.</p>
    {completions.map((item) => <details key={item.student_user_id} className="rl-month-group rl-review-row"
      id={'work-' + item.student_user_id} open={selected === item.student_user_id || completions.length === 1}>
      <summary>{item.name || item.email} · {item.review_state === 'reviewed' ? Number(item.score) + '%' : 'Needs review'}</summary>
      <p className="rl-muted">{item.email} · {formatTaskMoment(item.completed_at, task.time_zone)}</p>
      {item.question_snapshot ? <ol>{item.question_snapshot.map((q, index) => <li key={index}>
        <strong>{q.question}</strong><p>Student answer · {q.options[item.answers[index]]}</p>
        <p className="rl-muted">Answer key · {q.options[q.correct]}</p>
      </li>)}</ol> : <p className="rl-task-text">{item.reflection || 'No reflection provided.'}</p>}
      <CompletionReviewForm taskId={task.id} completion={item} />
    </details>)}
    {!completions.length ? <p className="rl-muted">No completed work yet.</p> : null}
  </section>;
}
