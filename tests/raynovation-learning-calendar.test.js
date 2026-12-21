import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addCalendarDays, calendarWeekStart, formatCalendarTime, isCalendarTime,
  isCalendarTimeZone, isDateOnly, makeCalendarSessions, moveCalendarMonth,
} from '../src/lib/raynovation/learning-calendar.js';

test('date navigation handles week, month and year boundaries', () => {
  assert.equal(calendarWeekStart('2027-01-03'), '2026-12-28');
  assert.equal(addCalendarDays('2028-02-28', 1), '2028-02-29');
  assert.equal(moveCalendarMonth('2026-12-31', 1), '2027-01-01');
  assert.equal(isDateOnly('2027-02-29'), false);
  assert.equal(isDateOnly('2028-02-29'), true);
});

test('six-week outline generates Monday and Thursday classes', () => {
  const sessions = makeCalendarSessions({
    startDate: '2027-02-01', weeks: 6, mondayTime: '10:00', thursdayTime: '15:00',
    durationMinutes: 120, useDigitalOutline: true,
  });
  assert.equal(sessions.length, 12);
  assert.equal(sessions[0].date, '2027-02-01');
  assert.equal(sessions[1].date, '2027-02-04');
  assert.equal(sessions[11].date, '2027-03-11');
  assert.equal(sessions[0].title, 'Introduction to Digital Marketing');
  assert.equal(sessions[11].title, 'Campaign Integration & Project Presentations');
  assert.equal(sessions[1].startTime, '15:00');
  assert.ok(sessions.every((session) => session.durationMinutes === 120));
});

test('class times and timezones are validated and displayed', () => {
  assert.equal(isCalendarTime('23:59'), true);
  assert.equal(isCalendarTime('24:00'), false);
  assert.equal(isCalendarTimeZone('Africa/Lagos'), true);
  assert.equal(isCalendarTimeZone('Not/AZone'), false);
  assert.equal(formatCalendarTime('00:15'), '12:15 AM');
  assert.equal(formatCalendarTime('13:30'), '1:30 PM');
});
