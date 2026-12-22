import test from 'node:test';
import assert from 'node:assert/strict';
import { RAYNOVATION_GENERAL_QUIZ } from '../src/data/raynovation-general-quiz.js';
import {
  isRaynovationQuizAnswerCorrect,
  normalizeShortAnswer,
} from '../src/lib/raynovation/quiz.js';
import { validateRaynovationQuestionBank } from '../src/lib/raynovation/quiz-import.js';

function exportQuestions(questions = RAYNOVATION_GENERAL_QUIZ.questions) {
  return questions.map((question) => ({
    number: question.number,
    subject: question.subject,
    type: question.type,
    prompt: question.prompt,
    options: question.options.map(([id, label]) => ({ id, label })),
    answer: question.answer,
  }));
}

test('starter bank has 200 questions balanced across all subjects and formats', () => {
  const result = validateRaynovationQuestionBank(exportQuestions());
  assert.equal(result.valid, true);
  assert.equal(result.questions.length, 200);
  assert.deepEqual(result.questions.map((question) => question.number), Array.from({ length: 200 }, (_, index) => index + 1));
  const subjects = result.questions.reduce((counts, question) => {
    counts[question.subject] = (counts[question.subject] || 0) + 1;
    return counts;
  }, {});
  assert.deepEqual(subjects, {
    computer: 50, maths: 50, english: 50, problem_solving: 50,
  });
});

test('question import rejects unbalanced subjects and incorrect answer IDs', () => {
  const unbalanced = exportQuestions();
  unbalanced[0].subject = 'maths';
  assert.equal(validateRaynovationQuestionBank(unbalanced).valid, false);

  const invalidAnswer = exportQuestions();
  invalidAnswer[0].answer = 'missing-option';
  assert.equal(validateRaynovationQuestionBank(invalidAnswer).valid, false);
});

test('server grading handles each question format', () => {
  assert.equal(isRaynovationQuizAnswerCorrect('single_choice', 'b', 'b'), true);
  assert.equal(isRaynovationQuizAnswerCorrect('true_false', false, false), true);
  assert.equal(isRaynovationQuizAnswerCorrect('multi_select', ['a', 'c'], ['c', 'a']), true);
  assert.equal(isRaynovationQuizAnswerCorrect('multi_select', ['a', 'c'], ['a']), false);
  assert.equal(isRaynovationQuizAnswerCorrect('short_answer', ['central processing unit'], 'Central   Processing Unit.'), true);
});

test('short answers normalize case, spacing, and ending punctuation', () => {
  assert.equal(normalizeShortAnswer('  CTRL+C!  '), 'ctrl+c');
});
