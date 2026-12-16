import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
dayjs.extend(relativeTime);

export function ago(ts) {
  const d = dayjs(ts); const diff = dayjs().diff(d, 'second');
  if (diff < 45) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  if (diff < 7 * 86400) return `${Math.floor(diff / 86400)}d`;
  return d.format('D MMM');
}
export const clock = (ts) => dayjs(ts).format('h:mm A');
export const eventDate = (ts) => dayjs(ts).format('ddd, D MMM · h:mm A');
export const dayLabel = (ts) => {
  const d = dayjs(ts);
  if (d.isSame(dayjs(), 'day')) return 'Today';
  if (d.isSame(dayjs().subtract(1, 'day'), 'day')) return 'Yesterday';
  return d.format('ddd, D MMM');
};
export { dayjs };
