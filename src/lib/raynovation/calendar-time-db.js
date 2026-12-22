import { CalendarInputError } from './learning-errors.js';

export async function calendarStart(client, date, time, zone) {
  const result = await client.query(`
    select (($1::date + $2::time) at time zone $3) as starts_at,
           (((($1::date + $2::time) at time zone $3) at time zone $3) = ($1::date + $2::time)) as valid
  `, [date, time, zone]);
  if (!result.rows[0].valid) throw new CalendarInputError('That local time does not exist in the selected timezone. Choose another time.');
  return result.rows[0].starts_at;
}
