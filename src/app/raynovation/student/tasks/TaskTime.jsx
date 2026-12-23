'use client';

import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};
const getZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const serverZone = () => 'Africa/Lagos';

export default function TaskTime({ value }) {
  const zone = useSyncExternalStore(subscribe, getZone, serverZone);
  const date = new Date(value);
  const format = timeZone => new Intl.DateTimeFormat('en-GB', {
    timeZone, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(date);
  return <time dateTime={date.toISOString()}>
    {format('Africa/Lagos')} WAT{zone && zone !== 'Africa/Lagos' ? ' · ' + format(zone) + ' local' : ''}
  </time>;
}
