import {
  BarChart3,
  Banknote,
  CalendarDays,
  TriangleAlert,
  CalendarOff,
  Car,
  ClipboardList,
  Contact,
  FileSignature,
  GraduationCap,
  Home,
  IdCard,
  Settings,
  UserCog,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { Experience } from '@/lib/permissions';

export interface NavItem {
  to: string; // relative to /t/:slug
  label: string;
  icon: LucideIcon;
  /** the permission needed to see it; none = everyone */
  needs?: string;
  end?: boolean;
}

/** The desk: only what the person's role may use. */
export const STAFF_NAV: NavItem[] = [
  { to: '', label: 'Home', icon: Home, end: true },
  { to: 'enquiries', label: 'Enquiries', icon: Contact, needs: 'enquiry:read' },
  { to: 'learners', label: 'Learners', icon: Users, needs: 'learner:read' },
  { to: 'enrollments', label: 'Enrollments', icon: FileSignature, needs: 'enrollment:read' },
  { to: 'schedule', label: 'Schedule', icon: CalendarDays, needs: 'schedule:read' },
  { to: 'leave', label: 'Leave', icon: CalendarOff, needs: 'leave:read' },
  { to: 'disruptions', label: 'Disruptions', icon: TriangleAlert, needs: 'disruption:manage' },
  { to: 'licensing', label: 'Licences', icon: IdCard, needs: 'licence:read' },
  { to: 'billing', label: 'Billing', icon: Banknote, needs: 'invoice:read' },
  { to: 'fleet', label: 'Vehicles', icon: Car, needs: 'fleet:read' },
  { to: 'instructors', label: 'Instructors', icon: GraduationCap, needs: 'instructor:read' },
  { to: 'payroll', label: 'Payroll', icon: Wallet, needs: 'payroll:manage' },
  { to: 'reports', label: 'Reports', icon: BarChart3, needs: 'report:view' },
  { to: 'settings', label: 'Settings', icon: Settings, needs: 'settings:manage' },
];

/** Phones: the few things each person does every day. */
export const MOBILE_TABS: Record<Exclude<Experience, 'staff'>, NavItem[]> = {
  instructor: [
    { to: '', label: 'Today', icon: CalendarDays, end: true },
    { to: 'learners', label: 'Learners', icon: Users },
    { to: 'leave', label: 'Leave', icon: CalendarOff },
    { to: 'pay', label: 'My pay', icon: Wallet },
    { to: 'profile', label: 'Me', icon: UserCog },
  ],
  learner: [
    { to: '', label: 'Home', icon: Home, end: true },
    { to: 'lessons', label: 'Lessons', icon: CalendarDays },
    { to: 'bills', label: 'Bills', icon: Banknote },
    { to: 'practice', label: 'Practice', icon: ClipboardList },
    { to: 'profile', label: 'Me', icon: UserCog },
  ],
  guardian: [
    { to: '', label: 'Home', icon: Home, end: true },
    { to: 'lessons', label: 'Lessons', icon: CalendarDays },
    { to: 'bills', label: 'Bills', icon: Banknote },
    { to: 'profile', label: 'Me', icon: UserCog },
  ],
};
