import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './api';

/**
 * Every school-level query key starts with the school's address, so one school's data can never be shown for
 * another, and switching school clears everything.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // a "no" from the API will not change by asking again; a network blip might
      retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
    },
  },
});

export const errorText = (e: unknown): string => (e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Something went wrong.');
