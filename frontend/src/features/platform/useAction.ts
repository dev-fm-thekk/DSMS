import { useMutation } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { errorText, queryClient } from '@/lib/query';
import { toast } from '@/lib/toast';

/**
 * A change on the platform side: sends `body` to `path`, shows a message, and refreshes what the platform pages show.
 * Errors come back as a plain sentence (which field is wrong, which address is taken).
 */
export function usePlatformSend<B = unknown>(opts: {
  success: string;
  method?: 'post' | 'patch' | 'put';
  /** a fixed address, or one built from what is being sent */
  path: string | ((vars: B) => string);
  /** what to send; by default the whole variable */
  body?: (vars: B) => unknown;
}) {
  return useMutation({
    mutationFn: (vars: B) => {
      const path = typeof opts.path === 'function' ? opts.path(vars) : opts.path;
      const body = opts.body ? opts.body(vars) : vars;
      const m = opts.method ?? 'post';
      return m === 'patch'
        ? api.patch(path, body)
        : m === 'put'
          ? api.put(path, body)
          : api.post(path, body);
    },
    onSuccess: async () => {
      toast.ok(opts.success);
      await queryClient.invalidateQueries({ queryKey: ['platform'] });
    },
    onError: (e) => toast.fail(errorText(e)),
  });
}
