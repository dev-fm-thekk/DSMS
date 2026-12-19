import { Bell } from 'lucide-react';
import { Link } from 'react-router';
import { useTenant } from '@/features/tenant/TenantContext';
import { useUnreadCount } from './notifications';

/** The bell in the top bar: a red count of unread messages, and a link to the inbox. */
export function NotificationBell() {
  const { slug } = useTenant();
  const unread = useUnreadCount();
  return (
    <Link
      to={`/t/${slug}/notifications`}
      aria-label={
        unread > 0 ? `Messages, ${unread >= 50 ? '50 or more' : unread} unread` : 'Messages'
      }
      title="Messages"
      className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100"
    >
      <Bell className="size-5" />
      {unread > 0 && (
        <span className="absolute right-0.5 top-0.5 min-w-4 rounded-full bg-red-600 px-1 text-center text-[10px] font-semibold leading-4 text-white">
          {unread >= 50 ? '50+' : unread}
        </span>
      )}
    </Link>
  );
}
