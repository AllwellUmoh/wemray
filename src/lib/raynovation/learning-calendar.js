const DIGITAL_MARKETING_CLASSES = [
  ['Introduction to Digital Marketing', 'Explore digital channels, media types and the customer journey.'],
  ['Audience Research & Basic Marketing Strategy', 'Develop an audience profile and a measurable marketing objective.'],
  ['Social Media Management Essentials', 'Choose platforms and improve a sample business profile.'],
  ['Social Media Strategy & Content Planning', 'Build a weekly content calendar around business goals.'],
  ['Copywriting Fundamentals', 'Write audience-focused hooks, benefits and calls to action.'],
  ['Practical Copywriting Across Digital Channels', 'Adapt and edit copy for social, email and advertising.'],
  ['Content Marketing & Storytelling', 'Turn audience questions into useful content ideas.'],
  ['Content Distribution, Repurposing & AI-Assisted Workflows', 'Adapt one idea across channels and review the results.'],
  ['Introduction to Digital Advertising & Meta Ads', 'Plan a mock campaign without spending on ads.'],
  ['Lead Generation & Conversion Basics', 'Map a lead journey and respectful follow-up.'],
  ['SEO Fundamentals & Digital Marketing Measurement', 'Review search visibility, metrics and improvement opportunities.'],
  ['Campaign Integration & Project Presentations', 'Present an integrated campaign and receive feedback.'],
];

export function isDateOnly(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isCalendarId(value) {
  return /^[1-9]\d{0,17}$/.test(value || '');
}

export function addCalendarDays(value, amount) {
  const date = new Date(value + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

export function calendarWeekStart(value) {
  const day = new Date(value + 'T00:00:00Z').getUTCDay();
  return addCalendarDays(value, -((day + 6) % 7));
}

export function calendarMonthStart(value) {
  return value.slice(0, 7) + '-01';
}

export function moveCalendarMonth(value, amount) {
  const date = new Date(calendarMonthStart(value) + 'T00:00:00Z');
  date.setUTCMonth(date.getUTCMonth() + amount);
  return date.toISOString().slice(0, 10);
}

export function formatCalendarDate(value, options = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) {
  return new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(new Date(value + 'T00:00:00Z'));
}

export function formatCalendarTime(value) {
  if (!isCalendarTime(value)) return '';
  const [hour, minute] = value.split(':').map(Number);
  return (hour % 12 || 12) + ':' + String(minute).padStart(2, '0') + (hour < 12 ? ' AM' : ' PM');
}

export function todayInTimeZone(timeZone) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const part = (type) => parts.find((item) => item.type === type)?.value;
  return part('year') + '-' + part('month') + '-' + part('day');
}

export function isCalendarTimeZone(value) {
  if (!value || value.length > 100) return false;
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: value }).format();
    return true;
  } catch {
    return false;
  }
}

export function isCalendarTime(value) {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value || '');
}

export function makeCalendarSessions({ startDate, weeks, mondayTime, thursdayTime, durationMinutes, useDigitalOutline }) {
  const sessions = [];
  for (let week = 0; week < weeks; week += 1) {
    for (const [dayOffset, dayName, startTime] of [[0, 'Monday', mondayTime], [3, 'Thursday', thursdayTime]]) {
      const outline = useDigitalOutline ? DIGITAL_MARKETING_CLASSES[sessions.length] : null;
      sessions.push({
        date: addCalendarDays(startDate, week * 7 + dayOffset),
        startTime,
        durationMinutes,
        title: outline?.[0] || ('Week ' + (week + 1) + ' ' + dayName + ' class'),
        description: outline?.[1] || '',
      });
    }
  }
  return sessions;
}
