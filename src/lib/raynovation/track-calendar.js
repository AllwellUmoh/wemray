// A track can have successive calendars. Prefer the running calendar, then the
// next published one, then the most recently finished one.
export function studentTrackCalendarSql(trackParameter) {
  return `(
    select chosen.id from raynovation_cohorts chosen
    where chosen.track_key = ${trackParameter} and chosen.status = 'published'
    order by
      case
        when (now() at time zone chosen.time_zone)::date >= chosen.start_date
          and (now() at time zone chosen.time_zone)::date < chosen.start_date + chosen.duration_weeks * 7 then 0
        when (now() at time zone chosen.time_zone)::date < chosen.start_date then 1
        else 2
      end,
      case when (now() at time zone chosen.time_zone)::date < chosen.start_date then chosen.start_date end asc,
      chosen.start_date desc, chosen.id desc
    limit 1
  )`;
}

export function isWeekday(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return false;
  const day = new Date(date + 'T00:00:00Z');
  return !Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === date
    && day.getUTCDay() >= 1 && day.getUTCDay() <= 5;
}

export function certificateReadiness({ classCount, attendedCount, taskCount, completedCount, ended }) {
  const attendanceMet = classCount > 0 && attendedCount * 10 >= classCount * 9;
  const tasksMet = taskCount > 0 && completedCount === taskCount;
  return {
    attendancePercent: classCount ? Math.round(attendedCount / classCount * 1000) / 10 : 0,
    attendanceMet, tasksMet, eligible: Boolean(ended && attendanceMet && tasksMet),
  };
}

export function parseLearningQuiz(raw, required = true) {
  let questions;
  try { questions = JSON.parse(raw || '[]'); } catch { return null; }
  if (!Array.isArray(questions) || questions.length > 30 || (required && !questions.length)) return null;
  const normalized = questions.map((item) => ({
    question: String(item?.question || '').trim(),
    options: Array.isArray(item?.options) ? item.options.map((option) => String(option).trim()) : [],
    correct: item?.correct,
  }));
  if (normalized.some((item) => !item.question || item.question.length > 500
    || item.options.length < 2 || item.options.length > 6
    || item.options.some((option) => !option || option.length > 300)
    || new Set(item.options).size !== item.options.length
    || !Number.isInteger(item.correct) || item.correct < 0 || item.correct >= item.options.length)) return null;
  return normalized;
}

export function gradeLearningQuiz(questions, answers) {
  if (!Array.isArray(questions) || !questions.length || !Array.isArray(answers)
    || answers.length !== questions.length || answers.some((answer, i) =>
      !Number.isInteger(answer) || answer < 0 || answer >= questions[i].options.length)) return null;
  const correct = questions.filter((question, index) => question.correct === answers[index]).length;
  return { correct, total: questions.length, score: Math.round(correct / questions.length * 10000) / 100 };
}
