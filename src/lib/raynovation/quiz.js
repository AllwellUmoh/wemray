export function normalizeShortAnswer(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .trim()
    .toLocaleLowerCase('en')
    .replace(/\s+/g, ' ')
    .replace(/[.!?]+$/g, '');
}

export function isRaynovationQuizAnswerCorrect(questionType, correctAnswer, submittedAnswer) {
  if (submittedAnswer === null || submittedAnswer === undefined) return false;

  if (questionType === 'single_choice') {
    return typeof submittedAnswer === 'string' && submittedAnswer === correctAnswer;
  }
  if (questionType === 'true_false') {
    return typeof submittedAnswer === 'boolean' && submittedAnswer === correctAnswer;
  }
  if (questionType === 'multi_select') {
    if (!Array.isArray(submittedAnswer) || !Array.isArray(correctAnswer)) return false;
    const submitted = [...new Set(submittedAnswer)].sort();
    const correct = [...new Set(correctAnswer)].sort();
    return submitted.length === correct.length && submitted.every((value, index) => value === correct[index]);
  }
  if (questionType === 'short_answer') {
    if (typeof submittedAnswer !== 'string' || !Array.isArray(correctAnswer)) return false;
    const normalized = normalizeShortAnswer(submittedAnswer);
    return normalized.length > 0 && correctAnswer.some((accepted) => normalizeShortAnswer(accepted) === normalized);
  }
  return false;
}

export function validateRaynovationQuizAnswer(question, answer) {
  if (answer === null) return { valid: true, value: null };
  if (question.question_type === 'single_choice') {
    const validIds = new Set((question.options || []).map((option) => option.id));
    return typeof answer === 'string' && validIds.has(answer)
      ? { valid: true, value: answer }
      : { valid: false };
  }
  if (question.question_type === 'true_false') {
    return typeof answer === 'boolean' ? { valid: true, value: answer } : { valid: false };
  }
  if (question.question_type === 'multi_select') {
    const validIds = new Set((question.options || []).map((option) => option.id));
    const isValid = Array.isArray(answer) && answer.length <= validIds.size &&
      answer.every((value) => typeof value === 'string' && validIds.has(value));
    return isValid ? { valid: true, value: [...new Set(answer)] } : { valid: false };
  }
  if (question.question_type === 'short_answer') {
    return typeof answer === 'string' && answer.length <= 256
      ? { valid: true, value: answer.trim() }
      : { valid: false };
  }
  return { valid: false };
}

export async function finalizeRaynovationQuizAttempt(client, attemptId, studentUserId) {
  const attemptResult = await client.query(
    `select id, quiz_id, student_user_id, status, expires_at
     from raynovation_quiz_attempts
     where id = $1 and student_user_id = $2
     for update`,
    [attemptId, studentUserId],
  );
  const attempt = attemptResult.rows[0];
  if (!attempt) return null;
  if (attempt.status !== 'in_progress') return attempt;

  const rows = await client.query(
    `select q.id, q.question_type, q.correct_answer, q.points, r.answer
     from raynovation_quiz_attempt_questions aq
     join raynovation_quiz_questions q
       on q.id = aq.question_id and q.quiz_id = aq.quiz_id
     left join raynovation_quiz_responses r
       on r.question_id = q.id and r.attempt_id = $1 and r.quiz_id = q.quiz_id
     where aq.attempt_id = $1 and aq.quiz_id = $2
     order by aq.position`,
    [attempt.id, attempt.quiz_id],
  );

  let score = 0;
  for (const question of rows.rows) {
    if (question.answer === null || question.answer === undefined) continue;
    const correct = isRaynovationQuizAnswerCorrect(
      question.question_type,
      question.correct_answer,
      question.answer,
    );
    const points = correct ? question.points : 0;
    score += points;
    await client.query(
      `update raynovation_quiz_responses
       set is_correct = $3, points_awarded = $4
       where attempt_id = $1 and question_id = $2`,
      [attempt.id, question.id, correct, points],
    );
  }

  const submitted = await client.query(
    `update raynovation_quiz_attempts
     set status = case when expires_at <= now() then 'expired' else 'submitted' end,
         submitted_at = now(), score = $2
     where id = $1 and status = 'in_progress'
     returning id, quiz_id, student_user_id, status, started_at, expires_at, submitted_at, score, possible_score`,
    [attempt.id, score],
  );
  return submitted.rows[0] || attempt;
}

