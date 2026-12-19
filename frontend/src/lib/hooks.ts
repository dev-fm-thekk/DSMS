import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { school } from '@/lib/api';
import { errorText } from '@/lib/query';
import { toast } from '@/lib/toast';
import { useTenant } from '@/features/tenant/TenantContext';

type Query = Record<string, string | number | boolean | null | undefined>;
export interface Page<T> {
  data: T[];
  nextCursor: string | null;
}

/** A list the API pages with a cursor: `rows` is everything loaded so far, `more()` loads the next page. */
export function useSchoolList<T>(
  key: readonly unknown[],
  path: string,
  query: Query = {},
  opts: { enabled?: boolean } = {},
) {
  const { slug } = useTenant();
  const q = useInfiniteQuery({
    queryKey: [slug, ...key, query],
    queryFn: ({ pageParam, signal }) =>
      school(slug).get<Page<T>>(path, { ...query, cursor: pageParam ?? undefined }, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    enabled: opts.enabled ?? true,
  });
  return {
    query: q,
    rows: q.data?.pages.flatMap((p) => p.data) ?? [],
    hasMore: !!q.hasNextPage,
    more: () => void q.fetchNextPage(),
    loadingMore: q.isFetchingNextPage,
  };
}

/**
 * A change: `run({ method: 'post', path: '/enquiries', body })`. On success the school's cached lists are refreshed
 * (everything under the keys in `refresh`, or the whole school when none are given) and a message is shown.
 */
export function useSchoolAction<R = unknown>(
  opts: { success?: string; refresh?: readonly (readonly unknown[])[] } = {},
) {
  const { slug } = useTenant();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (a: {
      method?: 'post' | 'patch' | 'put' | 'del';
      path: string;
      body?: unknown;
      query?: Query;
      raw?: Blob;
      headers?: Record<string, string>;
    }) => {
      const api = school(slug);
      if (a.method === 'patch') return api.patch<R>(a.path, a.body, { headers: a.headers });
      if (a.method === 'put') return api.put<R>(a.path, a.body);
      if (a.method === 'del') return api.del<R>(a.path);
      return api.post<R>(a.path, a.raw ?? a.body ?? {}, {
        query: a.query,
        headers: { ...(a.raw ? { 'content-type': a.raw.type } : {}), ...a.headers },
      });
    },
    onSuccess: async () => {
      if (opts.success) toast.ok(opts.success);
      if (opts.refresh)
        await Promise.all(
          opts.refresh.map((k) => qc.invalidateQueries({ queryKey: [slug, ...k] })),
        );
      else await qc.invalidateQueries({ queryKey: [slug] });
    },
    onError: (e) => toast.fail(errorText(e)),
  });
}
