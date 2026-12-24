// Local civil dates are never parsed as UTC instants. Count calendar nights, including DST changes.
export type Stay = { start: string; end: string };
export const emptyStay: Stay = { start: '', end: '' };
const pad = (value: number) => String(value).padStart(2, '0');
export function dayKey(d: Date) {
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}
export function localDay(key: string) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}
export function offset(key: string, n: number) {
  const d = localDay(key);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}
export function nights(s: Stay) {
  if (!s.start || !s.end) return 0;
  return Math.round((localDay(s.end).getTime() - localDay(s.start).getTime()) / 86400000);
}
export function validStay(s: Stay, blocked: string[], today = dayKey(new Date())) {
  if (
    !s.start ||
    !s.end ||
    s.start <= today ||
    s.end > offset(today, 90) ||
    s.end <= s.start ||
    dayKey(localDay(s.start)) !== s.start ||
    dayKey(localDay(s.end)) !== s.end
  )
    return false;
  return !blocked.some((day) => day >= s.start && day < s.end);
}
export function chooseDate(
  s: Stay,
  key: string,
  blocked: string[],
  today = dayKey(new Date()),
): Stay | null {
  if (key <= today || key > offset(today, 90)) return null;
  if (!s.start || s.end || key <= s.start)
    return blocked.includes(key) || key === offset(today, 90) ? null : { start: key, end: '' };
  const result = { start: s.start, end: key };
  return validStay(result, blocked, today) ? result : null;
}
export function sampleBlocks(id: string, today = dayKey(new Date())) {
  const delta = id === 'demo-fernando' ? 0 : 3;
  return [4, 5, 11, 14, 15, 16, 24, 34, 35, 43, 51, 54, 55, 63, 71, 72, 73, 81, 86].map((n) =>
    offset(today, n + delta),
  );
}
export const shortDate = (key: string) =>
  localDay(key).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

// The elapsed hours of an overnight stay vary when clocks change.
// A legacy single-night record may also be only twelve hours long.
export function bookedNights(start: string | number | Date, end: string | number | Date) {
  const a = new Date(start),
    b = new Date(end);
  if (!(b.getTime() > a.getTime())) return 0;
  return Math.max(1, nights({ start: dayKey(a), end: dayKey(b) }));
}
