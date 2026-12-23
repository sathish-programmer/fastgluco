// Local-time date helpers for <input type="date" | "datetime-local">.
// Never use toISOString().split('T')[0] for "today": that is the UTC date, which in IST is
// still yesterday until 05:30 local time.

const pad = (n: number) => String(n).padStart(2, '0');

/** "YYYY-MM-DD" in the device's local time zone. */
export const toLocalDateStr = (d: Date = new Date()): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** "YYYY-MM-DDTHH:mm" in the device's local time zone (value format for datetime-local). */
export const toLocalDateTimeInputValue = (d: Date = new Date()): string =>
  `${toLocalDateStr(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** Local "YYYY-MM-DD" for `days` days before today. */
export const localDateStrDaysAgo = (days: number): string => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return toLocalDateStr(d);
};
