import { create } from 'zustand';
import type { MembershipSummary, UserSummary } from '@dsms/shared';

/**
 * Who is signed in. The access token lives only in memory (never in storage): a reload gets a new one from the
 * refresh cookie, which the page cannot read. Only the last-used school's address is remembered locally.
 */
export type SessionStatus = 'booting' | 'anonymous' | 'signed_in';

export interface SessionState {
  status: SessionStatus;
  accessToken: string | null;
  user: UserSummary | null;
  memberships: MembershipSummary[];
  /** the school the token belongs to; null while only the person is known (just after sign-in, before choosing) */
  tenant: MembershipSummary | null;
  signIn(v: {
    accessToken: string;
    user: UserSummary;
    memberships: MembershipSummary[];
    tenant?: MembershipSummary | null;
  }): void;
  setTenantToken(v: { accessToken: string; tenant: MembershipSummary }): void;
  setAnonymous(): void;
}

const LAST_SLUG = 'dsms.lastSlug';
export const lastSlug = (): string | null => {
  try {
    return localStorage.getItem(LAST_SLUG);
  } catch {
    return null;
  }
};
export const rememberSlug = (slug: string | null): void => {
  try {
    if (slug) localStorage.setItem(LAST_SLUG, slug);
    else localStorage.removeItem(LAST_SLUG);
  } catch {
    /* private mode: nothing to remember */
  }
};

export const useSession = create<SessionState>((set) => ({
  status: 'booting',
  accessToken: null,
  user: null,
  memberships: [],
  tenant: null,
  signIn: ({ accessToken, user, memberships, tenant }) =>
    set({ status: 'signed_in', accessToken, user, memberships, tenant: tenant ?? null }),
  setTenantToken: ({ accessToken, tenant }) => set({ accessToken, tenant }),
  setAnonymous: () =>
    set({ status: 'anonymous', accessToken: null, user: null, memberships: [], tenant: null }),
}));
