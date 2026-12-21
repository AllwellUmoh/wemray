import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAPSTONE_RUBRIC, calculateRubricScore, digitalMarketingActivities, learningTaskState,
} from '../src/lib/raynovation/learning-tasks.js';

test('Digital Marketing drafts cover six weeks of non-class activities and projects', () => {
  const activities = digitalMarketingActivities('2027-02-01');
  assert.equal(activities.length, 30);
  assert.equal(new Set(activities.map((item) => item.key)).size, 30);
  assert.equal(activities.filter((item) => item.kind === 'video').length, 12);
  const projects = activities.filter((item) => item.mode === 'submit');
  assert.equal(projects.length, 6);
  assert.equal(projects[0].dueDate, '2027-02-07');
  assert.equal(projects[5].dueDate, '2027-03-14');
  assert.deepEqual(projects[5].rubric, CAPSTONE_RUBRIC);
  assert.ok(activities.filter((item) => item.kind === 'video').every((item) => item.mode === 'complete'));
});

test('rubric scores use weights and reject incomplete or out-of-range scores', () => {
  assert.equal(calculateRubricScore(CAPSTONE_RUBRIC, [100, 50, 80, 80, 80, 80]), 78);
  assert.equal(calculateRubricScore(CAPSTONE_RUBRIC, [100, 50, 80, 80, 80, null]), null);
  assert.equal(calculateRubricScore([{ label: 'Work', weight: 90 }], [90]), null);
  assert.equal(calculateRubricScore([{ label: 'Work', weight: 100 }], [101]), null);
});

test('task states distinguish cancellation, reviews, completion and overdue work', () => {
  assert.equal(learningTaskState({ status: 'cancelled', review_state: 'reviewed' }), 'cancelled');
  assert.equal(learningTaskState({ review_state: 'returned', is_overdue: true }), 'returned');
  assert.equal(learningTaskState({ completed_at: '2027-02-02' }), 'complete');
  assert.equal(learningTaskState({ is_open: false }), 'upcoming');
  assert.equal(learningTaskState({ is_open: true, is_overdue: true }), 'overdue');
  assert.equal(learningTaskState({ is_open: true }), 'open');
});
