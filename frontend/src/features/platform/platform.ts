import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export interface School {
  id: string;
  slug: string;
  name: string;
  status: string;
  plan_code: string;
  plan_name: string;
  trial_ends_at: string | null;
  suspended_reason: string | null;
  created_at: string;
  vehicles: number | null;
  instructors: number | null;
  active_learners: number | null;
  max_vehicles: number | null;
  max_instructors: number | null;
  max_active_learners: number | null;
}

export interface Plan {
  id: string;
  code: string;
  name: string;
  monthly_price_paise: number | null;
  max_vehicles: number | null;
  max_instructors: number | null;
  max_active_learners: number | null;
  features: Record<string, boolean>;
  is_public: boolean;
  sort_order: number;
}

export interface AuditRow {
  id: string;
  tenant_id: string | null;
  tenant_name: string | null;
  actor_user_id: string | null;
  actor_name: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  changes: Record<string, unknown> | null;
  created_at: string;
}

/** What a plan can switch on or off, in words an operator reads. */
export const FEATURES: [key: string, label: string][] = [
  ['payroll', 'Instructor payroll'],
  ['guardian_portal', 'Parent portal'],
  ['report_sharing', 'Shareable reports'],
  ['push_sms', 'Push and text reminders'],
];

export const STATUSES: [value: string, label: string][] = [
  ['trialing', 'On trial'],
  ['active', 'Active'],
  ['past_due', 'Payment overdue'],
  ['suspended', 'Suspended'],
  ['cancelled', 'Closed'],
];

/** Every school, however many pages the server splits them into. */
export function useSchools() {
  return useQuery({
    queryKey: ['platform', 'tenants'],
    queryFn: async () => {
      const all: School[] = [];
      let cursor: string | undefined;
      for (let page = 0; page < 30; page++) {
        const r = await api.get<{ data: School[]; nextCursor: string | null }>(
          '/platform/tenants',
          { limit: 100, cursor },
        );
        all.push(...r.data);
        if (!r.nextCursor) break;
        cursor = r.nextCursor;
      }
      return all;
    },
  });
}

export function usePlans() {
  return useQuery({
    queryKey: ['platform', 'plans'],
    queryFn: async () => (await api.get<{ data: Plan[] }>('/platform/plans')).data,
  });
}

/** Whole days from now to a date: negative once it has passed. */
export const daysUntil = (iso: string): number =>
  Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000);
