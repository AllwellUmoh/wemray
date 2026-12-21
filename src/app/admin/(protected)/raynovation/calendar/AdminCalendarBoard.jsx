'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  addCalendarDays, calendarMonthStart, calendarWeekStart, formatCalendarDate,
  formatCalendarTime, moveCalendarMonth, todayInTimeZone,
} from '@/lib/raynovation/learning-calendar';

export default function AdminCalendarBoard({ cohortId, sessions, initialDate, timeZone }) {
  const [selected, setSelected] = useState(initialDate);
  const [month, setMonth] = useState(calendarMonthStart(initialDate));
  const byDate = useMemo(() => {
    const map = new Map();
    for (const session of sessions) {
      if (!map.has(session.session_date)) map.set(session.session_date, []);
      map.get(session.session_date).push(session);
    }
    return map;
  }, [sessions]);
  const firstDay = calendarWeekStart(month);
  const lastDay = addCalendarDays(moveCalendarMonth(month, 1), -1);
  const dayCount = Math.ceil((Math.round((new Date(lastDay + 'T00:00:00Z') - new Date(firstDay + 'T00:00:00Z')) / 86400000) + 1) / 7) * 7;
  const days = Array.from({ length: dayCount }, (_, index) => addCalendarDays(firstDay, index));
  const selectedClasses = byDate.get(selected) || [];
  const base = '/admin/raynovation/calendar/' + cohortId + '/sessions/';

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
                aria-label={formatCalendarDate(day) + ', ' + items.length + ' classes'} onClick={() => goTo(day)}>
                {Number(day.slice(-2))}{items.length ? <i aria-hidden="true" /> : null}
              </button>
              <div className="rl-admin-day-events">
                {items.map((item) => <Link key={item.id} className={item.status === 'cancelled' ? 'is-cancelled' : ''}
                  href={base + item.id}>{formatCalendarTime(item.start_time)} · {item.title}</Link>)}
              </div>
            </div>
          );
        })}
      </div>
      <div className="rl-admin-day-heading">
        <strong>{formatCalendarDate(selected)}</strong>
        <Link className="rl-button" href={base + 'new?date=' + selected}>Add class on this day</Link>
      </div>
      {selectedClasses.length ? <div className="rl-list">
        {selectedClasses.map((item) => (
          <Link className="rl-list-link" key={item.id} href={base + item.id}>
            <span><strong>{item.title}</strong><small>{formatCalendarTime(item.start_time)} · {item.duration_minutes} min</small></span>
            <span className={'rl-pill rl-' + item.status}>{item.status}</span>
          </Link>
        ))}
      </div> : <p className="rl-muted">No classes on this date.</p>}
    </div>
  );
}
