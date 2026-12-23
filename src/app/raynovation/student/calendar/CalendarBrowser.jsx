'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { CalendarDays, Clock3, ListChecks, UserRound } from 'lucide-react';
import JoinClassForm from '../JoinClassForm';
import TaskTime from '../tasks/TaskTime';
import CalendarTaskToggle from './CalendarTaskToggle';
import {
  addCalendarDays, calendarMonthStart, calendarWeekStart, formatCalendarDate,
  formatCalendarTime, moveCalendarMonth, todayInTimeZone,
} from '@/lib/raynovation/learning-calendar';

function dateLabel(date) {
  return formatCalendarDate(date, { weekday: 'short', day: 'numeric', month: 'short' });
}

function classTime(session) {
  const nextDay = session.end_date !== session.session_date ? ' (next day)' : '';
  return formatCalendarTime(session.start_time) + ' – ' + formatCalendarTime(session.end_time) + nextDay;
}

function SessionDialog({ session, timeZone, onClose }) {
  const ref = useRef(null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!session) return;
    const timer = window.setInterval(() => setNow(Date.now()), 15000);
    return () => window.clearInterval(timer);
  }, [session]);
  const live = session && new Date(session.starts_at).getTime() <= now && new Date(session.ends_at).getTime() > now;
  useEffect(() => {
    const dialog = ref.current;
    if (session && dialog && !dialog.open) dialog.showModal();
  }, [session]);
  return (
    <dialog className="rl-session-dialog" ref={ref} aria-labelledby="rl-dialog-title" onClose={onClose} onClick={(event) => {
      if (event.target === event.currentTarget) event.currentTarget.close();
    }}>
      {session ? <div className="rl-dialog-content">
        <button className="rl-dialog-close" type="button" onClick={() => ref.current?.close()} aria-label="Close class details">×</button>
        <span className={'rl-calendar-badge' + (session.status === 'cancelled' ? ' is-cancelled' : '')}>
          {session.status === 'cancelled' ? 'Cancelled class' : live ? 'Class is live' : session.rescheduled ? 'Rescheduled class' : 'Class'}
        </span>
        <h2 id="rl-dialog-title">{session.title}</h2>
        <div className="rl-session-facts">
          <p><CalendarDays size={17} aria-hidden="true" /> {formatCalendarDate(session.session_date)}</p>
          <p><Clock3 size={17} aria-hidden="true" /> {classTime(session)} · {timeZone}</p>
          {session.facilitator ? <p><UserRound size={17} aria-hidden="true" /> {session.facilitator}</p> : null}
        </div>
        {session.rescheduled ? <p className="rl-rescheduled-note">Previously {formatCalendarDate(session.previous_date, { day: 'numeric', month: 'short', year: 'numeric' })} at {formatCalendarTime(session.previous_time)}.</p> : null}
        {session.description ? <p className="rl-dialog-description">{session.description}</p> : null}
        {session.attended ? <p className="rl-task-success">Attendance recorded</p> : null}
        {session.status === 'scheduled' && live && session.has_join_link ? <JoinClassForm sessionId={session.id} />
          : session.status === 'scheduled' && !session.has_join_link ? <p className="rl-calendar-muted">The meeting link has not been added yet.</p>
          : session.status === 'scheduled' ? <p className="rl-calendar-muted">The join button is available while the class is live.</p> : null}
      </div> : null}
    </dialog>
  );
}

function SessionRow({ session, onOpen, showDate = false }) {
  return (
    <button type="button" className="rl-session-row" onClick={() => onOpen(session)}>
      <span className={'rl-session-mark' + (session.status === 'cancelled' ? ' is-cancelled' : '')}><CalendarDays size={20} aria-hidden="true" /></span>
      <span className="rl-session-row-copy">
        <strong>{session.title}</strong>
        <small>{showDate ? dateLabel(session.session_date) + ' · ' : ''}{classTime(session)}</small>
      </span>
      <span className={'rl-calendar-badge' + (session.status === 'cancelled' ? ' is-cancelled' : '')}>
        {session.status === 'cancelled' ? 'Cancelled' : session.rescheduled ? 'Rescheduled' : 'Class'}
      </span>
    </button>
  );
}

function ActivityRow({ activity, showDate = false }) {
  return <div className="rl-activity-entry"><Link className="rl-session-row rl-activity-row" href={'/student/tasks/' + activity.id}>
    <span className="rl-session-mark"><ListChecks size={20} aria-hidden="true" /></span>
    <span className="rl-session-row-copy"><strong>{activity.title}</strong>
      <small>{showDate ? dateLabel(activity.calendar_date) + ' · ' : ''}Due <TaskTime value={activity.due_at} /></small></span>
    <span className={'rl-calendar-badge' + (activity.status === 'cancelled' ? ' is-cancelled' : '')}>{activity.status === 'cancelled' ? 'Cancelled' : activity.completed ? 'Completed' : activity.closed ? 'Closed' : activity.kind === 'quiz' ? 'Quiz' : 'Activity'}</span>
  </Link><CalendarTaskToggle activity={activity} /></div>;
}

export default function CalendarBrowser({ sessions, activities = [], timeZone, today, startDate = null, pilotStart = null }) {
  const initialDate = pilotStart && (today < pilotStart || today >= addCalendarDays(pilotStart, 7)) ? pilotStart : startDate && today < startDate ? startDate : today;
  const [view, setView] = useState('week');
  const [anchor, setAnchor] = useState(initialDate);
  const [selected, setSelected] = useState(initialDate);
  const [active, setActive] = useState(null);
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

  const weekStart = calendarWeekStart(anchor);
  const monthStart = calendarMonthStart(anchor);
  const gridStart = view === 'month' ? calendarWeekStart(monthStart) : weekStart;
  const monthEnd = addCalendarDays(moveCalendarMonth(monthStart, 1), -1);
  const gridLength = view === 'month'
    ? Math.ceil((Math.round((new Date(monthEnd + 'T00:00:00Z') - new Date(gridStart + 'T00:00:00Z')) / 86400000) + 1) / 7) * 7
    : 7;
  const days = Array.from({ length: gridLength }, (_, index) => addCalendarDays(gridStart, index));
  const selectedItems = byDate.get(selected) || [];
  const agendaItems = useMemo(() => [
    ...sessions.map((s) => ({ ...s, itemType: 'class', date: s.session_date })),
    ...activities.map((a) => ({ ...a, itemType: 'activity', date: a.calendar_date })),
  ].sort((a, b) => a.date.localeCompare(b.date)), [sessions, activities]);
  const nextClass = sessions.find((session) => session.future && session.status === 'scheduled');

  function move(direction) {
    const next = view === 'month' ? moveCalendarMonth(anchor, direction) : addCalendarDays(anchor, direction * 7);
    setAnchor(next);
    setSelected(next);
  }
  function goToday() {
    const current = todayInTimeZone(timeZone);
    setAnchor(current);
    setSelected(current);
    if (view === 'agenda') setView('week');
  }
  function selectDay(day) {
    setSelected(day);
    if (view === 'month' && day.slice(0, 7) !== anchor.slice(0, 7)) setAnchor(day);
  }
  function jumpToNextClass() {
    if (!nextClass) return;
    setView('week');
    setAnchor(nextClass.session_date);
    setSelected(nextClass.session_date);
  }
  const rangeTitle = view === 'month'
    ? formatCalendarDate(monthStart, { month: 'long', year: 'numeric' })
    : dateLabel(weekStart) + ' – ' + dateLabel(addCalendarDays(weekStart, 6));

  return (
    <div className="rl-calendar-browser">
      <div className="rl-calendar-toolbar">
        <div className="rl-calendar-views" aria-label="Calendar view">
          {['week', 'month', 'agenda'].map((item) => (
            <button type="button" key={item} aria-pressed={view === item} onClick={() => { setAnchor(selected); setView(item); }}>{item}</button>
          ))}
        </div>
        <div className="rl-calendar-shortcuts">
          <button className="rl-today-button" type="button" onClick={goToday}>Today</button>
          {pilotStart ? <button className="rl-today-button" type="button" onClick={() => {
            setView('week'); setAnchor(pilotStart); setSelected(pilotStart);
          }}>Pilot week</button> : null}
          {nextClass ? <button className="rl-today-button" type="button" onClick={jumpToNextClass}>Next class</button> : null}
        </div>
      </div>
      {view !== 'agenda' ? <>
        <div className="rl-calendar-range">
          <button type="button" onClick={() => move(-1)} aria-label={'Previous ' + view}>‹</button>
          <h2>{rangeTitle}</h2>
          <button type="button" onClick={() => move(1)} aria-label={'Next ' + view}>›</button>
        </div>
        <div className={'rl-calendar-grid rl-calendar-' + view}>
          {days.map((day) => {
            const items = byDate.get(day) || [];
            const outside = view === 'month' && day.slice(0, 7) !== anchor.slice(0, 7);
            return (
              <div className={'rl-calendar-cell' + (outside ? ' is-outside' : '')} key={day}>
                <button type="button" className="rl-day-button" aria-pressed={day === selected}
                  aria-label={formatCalendarDate(day) + ', ' + items.length + ' items'} onClick={() => selectDay(day)}>
                  <span>{formatCalendarDate(day, { weekday: 'short' })}</span>
                  <strong className={day === today ? 'is-today' : ''}>{Number(day.slice(-2))}</strong>
                  {items.length ? <i aria-hidden="true" /> : null}
                </button>
                <div className="rl-cell-events">
                  {items.slice(0, view === 'month' ? 2 : 20).map((session) => session.itemType === 'activity' ? (
                    <Link className={'rl-cell-event is-activity' + (session.status === 'cancelled' ? ' is-cancelled' : '')} key={'activity-' + (session.occurrence_key || session.id)} href={'/student/tasks/' + session.id}>
                      <small>{session.status === 'cancelled' ? 'Cancelled' : session.closed ? 'Closed' : session.kind}</small><strong>{session.title}</strong>
                    </Link>
                  ) : (
                    <button type="button" className={'rl-cell-event' + (session.status === 'cancelled' ? ' is-cancelled' : '')}
                      key={'class-' + session.id} onClick={() => setActive(session)}>
                      <small>{session.rescheduled && session.status !== 'cancelled' ? 'Moved · ' : ''}{formatCalendarTime(session.start_time)}</small><strong>{session.title}</strong>
                    </button>
                  ))}
                  {items.length > 2 && view === 'month' ? <button className="rl-more-events" type="button" onClick={() => selectDay(day)}>+{items.length - 2} more</button> : null}
                </div>
              </div>
            );
          })}
        </div>
        <section className="rl-day-agenda">
          <h2>{formatCalendarDate(selected)}</h2>
          {selectedItems.length ? selectedItems.map((item) => item.itemType === 'activity'
            ? <ActivityRow key={'activity-' + (item.occurrence_key || item.id)} activity={item} />
            : <SessionRow key={'class-' + item.id} session={item} onOpen={setActive} />)
            : <p className="rl-calendar-muted">No classes or learning activities scheduled for this day.</p>}
        </section>
      </> : <section className="rl-day-agenda">
        <h2>All classes and activities</h2>
        {agendaItems.length ? agendaItems.map((item) => item.itemType === 'activity'
          ? <ActivityRow key={'activity-' + (item.occurrence_key || item.id)} activity={item} showDate />
          : <SessionRow key={'class-' + item.id} session={item} onOpen={setActive} showDate />)
          : <p className="rl-calendar-muted">No classes or activities have been published yet.</p>}
      </section>}
      <SessionDialog session={active} timeZone={timeZone} onClose={() => setActive(null)} />
    </div>
  );
}
