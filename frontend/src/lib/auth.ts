import type { AuthSession, TenantSession } from '@dsms/shared';
import { api, renewSession, setExpiryHandler } from './api';
import { queryClient } from './query';
import { lastSlug, rememberSlug, useSession } from './session';
import { wipeApiCaches } from '@/pwa/caches';

let booted: Promise<void> | null = null;

/**
 * On page load: try to get back in with the refresh cookie (first with the last-used school, then without it).
 * Runs once, however many times React asks (in development it renders everything twice).
 */
export function bootstrap(): Promise<void> {
  booted ??= (async () => {
    const slug = lastSlug();
    const withSchool = slug ? await renewSession(slug) : false;
    const ok = withSchool || (await renewSession(null));
    if (slug && !withSchool) rememberSlug(null); // a school the person no longer belongs to (or that is gone): forget it
    if (!ok) useSession.getState().setAnonymous();
  })();
  return booted;
}

const adopt = (s: AuthSession) => useSession.getState().signIn({ accessToken: s.accessToken, user: s.user, memberships: s.memberships });

export async function loginWithPassword(email: string, password: string): Promise<AuthSession> {
  const s = await api.post<AuthSession>('/auth/login', { email, password });
  adopt(s);
  return s;
}

export const requestOtp = (phone: string) => api.post<{ message: string }>('/auth/otp/request', { phone });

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
  const ok = await renewSession(slug);
  if (ok) {
    queryClient.clear();
    await wipeApiCaches();
    rememberSlug(slug);
  }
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
