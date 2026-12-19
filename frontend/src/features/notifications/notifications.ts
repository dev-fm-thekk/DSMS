import { useQuery } from '@tanstack/react-query';
import { school } from '@/lib/api';
import { useTenant } from '@/features/tenant/TenantContext';

export interface AppNotification {
  id: string;
  channel: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, string> | null;
  status: string;
  readAt: string | null;
  createdAt: string;
}

/** How many unread messages there are (up to 50, shown as "50+"). Checked every minute and when the tab is opened again. */
export function useUnreadCount(): number {
  const { slug } = useTenant();
  const q = useQuery({
    queryKey: [slug, 'notifications', 'unread'],
    queryFn: () =>
      school(slug).get<{ data: AppNotification[] }>('/notifications', {
        unreadOnly: true,
        channel: 'in_app',
        limit: 50,
      }),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
  return q.data?.data.length ?? 0;
}

/** Where tapping a message should go, from what it carries. Staff and learners have different screens for the same thing. */
export function destination(n: AppNotification, slug: string, staff: boolean): string | null {
  const d = n.data ?? {};
  const base = `/t/${slug}`;
  if (d.vehicleId && staff) return `${base}/fleet/${d.vehicleId}`;
  if (d.disruptionId && staff) return `${base}/disruptions`;
  if (d.invoiceId) return `${base}/billing/invoices/${d.invoiceId}`;
  if (d.enrollmentId && staff) return `${base}/enrollments/${d.enrollmentId}`;
  if (d.enquiryId && staff) return `${base}/enquiries`;
  if (d.learnerId && staff) return `${base}/learners/${d.learnerId}`;
  if (n.type.startsWith('lesson') || d.lessonId)
    return staff ? `${base}/schedule` : `${base}/lessons`;
  if (n.type.startsWith('payment') || n.type === 'invoice_issued')
    return staff ? `${base}/billing` : `${base}/bills`;
  return null;
}
