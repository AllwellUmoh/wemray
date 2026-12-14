const TIME_ZONE = 'Africa/Lagos';

function partsInLagos(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date).filter((part) => part.type !== 'literal').map((part) => [part.type, part.value]));
}

export function toLagosDateTimeInput(value) {
  if (!value) return '';
  const parts = partsInLagos(value);
  if (!parts) return '';
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

export function parseLagosDateTimeInput(value) {
  const localValue = String(value || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(localValue)) return null;
  const date = new Date(`${localValue}:00+01:00`);
  if (Number.isNaN(date.getTime()) || toLagosDateTimeInput(date) !== localValue) return null;
  return date;
}

export function formatLagosDateTime(value) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-NG', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: TIME_ZONE,
  }).format(date);
}

export function getQuizWindowState(quiz, now = Date.now()) {
  if (quiz.status !== 'published') return quiz.status;
  const opensAt = quiz.opens_at ? new Date(quiz.opens_at).getTime() : null;
  const closesAt = quiz.closes_at ? new Date(quiz.closes_at).getTime() : null;
  if (opensAt !== null && opensAt > now) return 'scheduled';
  if (closesAt !== null && closesAt <= now) return 'ended';
  return 'open';
}
