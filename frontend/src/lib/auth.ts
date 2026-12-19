import type { AuthSession, MembershipSummary, TenantSession } from '@dsms/shared';
import { api, renewSession, setExpiryHandler } from './api';
import { queryClient } from './query';
import { lastSlug, rememberSlug, useSession } from './session';
import { wipeApiCaches } from '@/pwa/caches';

let booted: Promise<void> | null = null;

/** The school named in the page address (/t/firstgear/...), if any. */
const slugInAddress = (): string | null =>
  /^\/t\/([^/]+)/.exec(window.location.pathname)?.[1] ?? null;

/**
 * On page load: try to get back in with the refresh cookie (first with the last-used school, then without it).
 * Runs once, however many times React asks (in development it renders everything twice).
 */
export function bootstrap(): Promise<void> {
  booted ??= (async () => {
    const slug = slugInAddress() ?? lastSlug();
    const withSchool = slug ? await renewSession(slug) : false;
    const ok = withSchool || (await renewSession(null));
    if (slug && !withSchool) rememberSlug(null); // a school the person no longer belongs to (or that is gone): forget it
    if (!ok) useSession.getState().setAnonymous();
  })();
  return booted;
}

const adopt = (s: AuthSession) =>
  useSession
    .getState()
    .signIn({ accessToken: s.accessToken, user: s.user, memberships: s.memberships });

export async function loginWithPassword(email: string, password: string): Promise<AuthSession> {
  const s = await api.post<AuthSession>('/auth/login', { email, password });
  adopt(s);
  return s;
}

export const requestOtp = (phone: string) =>
  api.post<{ message: string }>('/auth/otp/request', { phone });

export async function verifyOtp(phone: string, code: string): Promise<AuthSession> {
  const s = await api.post<AuthSession>('/auth/otp/verify', { phone, code });
  adopt(s);
  return s;
}

/** Choose a school right after signing in (the person's token has no school yet). */
export async function openSchool(slug: string): Promise<void> {
  const t = await api.post<TenantSession>('/auth/select-tenant', { slug });
  queryClient.clear();
  useSession.getState().setTenantToken({ accessToken: t.accessToken, tenant: t.tenant });
  rememberSlug(slug);
}

/** Move to another school the person belongs to. Everything cached for the old one is thrown away. */
export async function switchSchool(slug: string): Promise<boolean> {
  // Throw away the old school's cached data BEFORE asking for the new session. The moment the new session is stored the
  // screen starts loading the new school; clearing afterwards would wipe those requests half way and leave the page
  // waiting forever.
  queryClient.clear();
  await wipeApiCaches();
  const ok = await renewSession(slug);
  if (ok) rememberSlug(slug);
  return ok;
}

export async function logout(): Promise<void> {
  try {
    await api.post('/auth/logout', {});
  } catch {
    /* signing out must work even when the network does not */
  }
  forget();
  await wipeApiCaches();
}

/** Drop everything held for this person. */
export function forget(): void {
  queryClient.clear();
  rememberSlug(null);
  useSession.getState().setAnonymous();
}

// when the session cannot be renewed any more, go to the sign-in screen
setExpiryHandler(() => {
  forget();
});

/** A brand-new school: the owner is signed in straight away and lands in the new school. */
export async function signupSchool(input: object): Promise<string> {
  const s = await api.post<AuthSession & { tenant?: MembershipSummary }>('/public/signup', input);
  if (!s.tenant)
    throw new Error('The school was created but you were not signed in. Please sign in.');
  queryClient.clear();
  useSession.getState().signIn({
    accessToken: s.accessToken,
    user: s.user,
    memberships: s.memberships,
    tenant: s.tenant,
  });
  rememberSlug(s.tenant.slug);
  return s.tenant.slug;
}
