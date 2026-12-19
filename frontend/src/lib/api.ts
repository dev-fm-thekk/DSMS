import type { RefreshResponse } from '@dsms/shared';
import { useSession } from './session';

/** What the API answers when something is wrong: a stable code for the program, a sentence for the person. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
    readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type Query = Record<string, string | number | boolean | null | undefined>;
export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Query;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export const BASE = '/api/v1';

const withQuery = (path: string, query?: Query): string => {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {}))
    if (v !== undefined && v !== null && v !== '') params.set(k, String(v));
  const qs = params.toString();
  return `${BASE}${path}${qs ? `?${qs}` : ''}`;
};

let onExpired: () => void = () => {};
/** Called when the session cannot be renewed (the person must sign in again). Set once at start-up. */
export const setExpiryHandler = (fn: () => void): void => {
  onExpired = fn;
};

let renewing: { key: string; promise: Promise<boolean> } | null = null;

async function doRenew(slug: string | null): Promise<boolean> {
  try {
    const res = await fetch(`${BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(slug ? { slug } : {}),
    });
    if (!res.ok) return false;
    const r = (await res.json()) as RefreshResponse;
    useSession.getState().signIn({
      accessToken: r.accessToken,
      user: r.user,
      memberships: r.memberships,
      tenant: r.tenant ?? null,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Get a new access token from the refresh cookie, for one school (`slug`), for no school (`null`), or, when left out,
 * for the school the person is in now.
 *
 * Only ONE renewal runs at a time: the refresh cookie is single-use, so two at once would look like a stolen cookie and
 * sign the person out everywhere. A caller asking for the same school while one is running shares its answer; a caller
 * asking for a different school waits its turn. An answer is never reused once it has finished.
 */
export async function renewSession(slug?: string | null): Promise<boolean> {
  const wanted = slug === undefined ? (useSession.getState().tenant?.slug ?? null) : slug;
  const key = wanted ?? '';
  while (renewing && renewing.key !== key) await renewing.promise;
  if (renewing) return renewing.promise;
  const promise: Promise<boolean> = doRenew(wanted).finally(() => {
    if (renewing?.promise === promise) renewing = null;
  });
  renewing = { key, promise };
  return promise;
}

async function toError(res: Response): Promise<ApiError> {
  let body: { error?: { code?: string; message?: string; details?: unknown; requestId?: string } } =
    {};
  try {
    body = await res.json();
  } catch {
    /* not JSON: a proxy error page, say */
  }
  const e = body.error;
  return new ApiError(
    res.status,
    e?.code ?? (res.status >= 500 ? 'INTERNAL' : 'ERROR'),
    e?.message ??
      (res.status >= 500
        ? 'Something went wrong on our side. Please try again.'
        : `The request failed (${res.status}).`),
    e?.details,
    e?.requestId,
  );
}

async function send(path: string, o: RequestOptions): Promise<Response> {
  const token = useSession.getState().accessToken;
  const hasBody = o.body !== undefined;
  const isForm = typeof FormData !== 'undefined' && o.body instanceof FormData;
  const isRaw = typeof Blob !== 'undefined' && o.body instanceof Blob;
  return fetch(withQuery(path, o.query), {
    method: o.method ?? (hasBody ? 'POST' : 'GET'),
    credentials: 'include',
    signal: o.signal,
    headers: {
      ...(hasBody && !isForm && !isRaw ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...o.headers,
    },
    body: !hasBody ? undefined : isForm || isRaw ? (o.body as BodyInit) : JSON.stringify(o.body),
  });
}

/** A request with the access token, renewed once if it has just run out. */
async function authed(path: string, o: RequestOptions): Promise<Response> {
  let res = await send(path, o);
  const sessionCall = path.startsWith('/auth/');
  if (res.status === 401 && !sessionCall && useSession.getState().status === 'signed_in') {
    if (await renewSession()) res = await send(path, o);
    else {
      onExpired();
    }
  }
  return res;
}

export async function request<T>(path: string, o: RequestOptions = {}): Promise<T> {
  const res = await authed(path, o);
  if (!res.ok) throw await toError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** A file from the API (a PDF, say) as an address the browser can open. The caller should revoke it when done. */
export async function fileUrl(path: string, query?: Query): Promise<string> {
  const res = await authed(path, { query });
  if (!res.ok) throw await toError(res);
  return URL.createObjectURL(await res.blob());
}

export const api = {
  get: <T>(path: string, query?: Query, signal?: AbortSignal) =>
    request<T>(path, { query, signal }),
  post: <T>(path: string, body: unknown = {}, o: RequestOptions = {}) =>
    request<T>(path, { ...o, method: 'POST', body }),
  patch: <T>(path: string, body: unknown, o: RequestOptions = {}) =>
    request<T>(path, { ...o, method: 'PATCH', body }),
  put: <T>(path: string, body: unknown) => request<T>(path, { method: 'PUT', body }),
  del: <T = void>(path: string) => request<T>(path, { method: 'DELETE' }),
};

/** Paths inside one school: `school('firstgear').get('/invoices')`. */
export const school = (slug: string) => ({
  get: <T>(path: string, query?: Query, signal?: AbortSignal) =>
    api.get<T>(`/t/${slug}${path}`, query, signal),
  post: <T>(path: string, body: unknown = {}, o: RequestOptions = {}) =>
    api.post<T>(`/t/${slug}${path}`, body, o),
  patch: <T>(path: string, body: unknown, o?: RequestOptions) =>
    api.patch<T>(`/t/${slug}${path}`, body, o),
  put: <T>(path: string, body: unknown) => api.put<T>(`/t/${slug}${path}`, body),
  del: <T = void>(path: string) => api.del<T>(`/t/${slug}${path}`),
  fileUrl: (path: string, query?: Query) => fileUrl(`/t/${slug}${path}`, query),
});
