'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  addCalendarDays, calendarMonthStart, calendarWeekStart, formatCalendarDate,
  formatCalendarTime, moveCalendarMonth, todayInTimeZone,
} from '@/lib/raynovation/learning-calendar';

export default function AdminCalendarBoard({ cohortId, cohortSlug, sessions, activities = [], initialDate, timeZone,
  calendarPath = '/admin/raynovation/calendar', tasksPath = '/admin/raynovation/tasks' }) {
  const [selected, setSelected] = useState(initialDate);
  const [month, setMonth] = useState(calendarMonthStart(initialDate));
  const byDate = useMemo(() => {
    const map = new Map();
    for (const session of sessions) {
      if (!map.has(session.session_date)) map.set(session.session_date, []);
      map.get(session.session_date).push({ ...session, itemType: 'class' });
    }
    for (const activity of activities) {
      if (!map.has(activity.calendar_date)) map.set(activity.calendar_date, []);
      map.get(activity.calendar_date).push({ ...activity, itemType: 'activity' });
    }
    return map;
  }, [sessions, activities]);
  const firstDay = calendarWeekStart(month);
  const lastDay = addCalendarDays(moveCalendarMonth(month, 1), -1);
  const dayCount = Math.ceil((Math.round((new Date(lastDay + 'T00:00:00Z') - new Date(firstDay + 'T00:00:00Z')) / 86400000) + 1) / 7) * 7;
  const days = Array.from({ length: dayCount }, (_, index) => addCalendarDays(firstDay, index));
  const selectedItems = byDate.get(selected) || [];
  const base = calendarPath + '/' + cohortSlug + '/sessions/';

  function goTo(day) {
    setSelected(day);
    setMonth(calendarMonthStart(day));
  }
  function move(amount) {
    const next = moveCalendarMonth(month, amount);
    setMonth(next);
    setSelected(next);
  }

  return (
    <div className="rl-admin-calendar">
      <div className="rl-admin-calendar-bar">
        <button type="button" onClick={() => move(-1)} aria-label="Previous month">‹</button>
        <h3>{formatCalendarDate(month, { month: 'long', year: 'numeric' })}</h3>
        <button type="button" onClick={() => move(1)} aria-label="Next month">›</button>
        <button type="button" onClick={() => goTo(todayInTimeZone(timeZone))}>Today</button>
      </div>
      <div className="rl-admin-calendar-grid">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => <span className="rl-admin-day-name" key={day}>{day}</span>)}
        {days.map((day) => {
          const items = byDate.get(day) || [];
          return (
            <div key={day} className={'rl-admin-calendar-day' + (day.slice(0, 7) !== month.slice(0, 7) ? ' is-outside' : '')}>
              <button type="button" aria-pressed={selected === day}
                aria-label={formatCalendarDate(day) + ', ' + items.length + ' items'} onClick={() => goTo(day)}>
                {Number(day.slice(-2))}{items.length ? <i aria-hidden="true" /> : null}
              </button>
              <div className="rl-admin-day-events">
                {items.map((item) => item.itemType === 'activity'
                  ? <Link key={'activity-' + item.id} className="is-activity" href={tasksPath + '/' + item.id}>{item.kind} · {item.title}{item.status === 'draft' ? ' (draft)' : ''}</Link>
                  : <Link key={'class-' + item.id} className={item.status === 'cancelled' ? 'is-cancelled' : ''}
                    href={base + item.id}>{formatCalendarTime(item.start_time)} · {item.title}</Link>)}
              </div>
            </div>
          );
        })}
      </div>
      <div className="rl-admin-day-heading">
        <strong>{formatCalendarDate(selected)}</strong>
        <div className="rl-form-actions">
          <Link className="rl-button" href={base + 'new?date=' + selected}>Add class</Link>
          <Link className="rl-outline-button" href={tasksPath + '/new?cohort=' + cohortId + '&date=' + selected}>Add activity</Link>
        </div>
      </div>
      {selectedItems.length ? <div className="rl-list">
        {selectedItems.map((item) => (
          <Link className="rl-list-link" key={item.itemType + '-' + item.id}
            href={item.itemType === 'activity' ? tasksPath + '/' + item.id : base + item.id}>
            <span><strong>{item.title}</strong><small>{item.itemType === 'activity' ? item.kind : formatCalendarTime(item.start_time) + ' · ' + item.duration_minutes + ' min'}</small></span>
            <span className={'rl-pill rl-' + item.status}>{item.status}</span>
          </Link>
        ))}
      </div> : <p className="rl-muted">No classes or activities on this date.</p>}
    </div>
  );
}
