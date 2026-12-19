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

/** Fields the screens call something else than their code name. */
const FIELD_WORDS: Record<string, string> = {
  phone: 'Mobile number',
  altPhone: 'Other phone',
  line1: 'House, street',
  pincode: 'PIN code',
};

/** "emergencyContactPhone" -> "Emergency contact phone"; "guardian.fullName" -> "Full name". */
const fieldLabel = (path: string): string => {
  const last =
    path
      .split('.')
      .filter((s) => !/^\d+$/.test(s))
      .pop() ?? '';
  if (FIELD_WORDS[last]) return FIELD_WORDS[last];
  const words = last.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : '';
};

/** Zod's own wording is for programmers; say the common ones in plain words. */
const plainIssue = (message: string): string => {
  const min = /(?:>=|at least )(\d+) character/.exec(message);
  if (/^Too small/.test(message) && min) return `must be at least ${min[1]} characters`;
  const max = /(?:<=|at most )(\d+) character/.exec(message);
  if (/^Too big/.test(message) && max) return `must be at most ${max[1]} characters`;
  if (/^Invalid input: expected \w+, received (undefined|null)/.test(message)) return 'is needed';
  if (/^Invalid input/.test(message)) return 'is not valid';
  const plain = message.replace(/[.!\s]+$/, '');
  return plain.charAt(0).toLowerCase() + plain.slice(1);
};

/** The reasons behind a "not valid" answer: "Phone: enter a valid mobile number. Date of birth: is needed." */
export const issueText = (details: unknown): string | null => {
  const issues = (details as { issues?: { path?: string; message?: string }[] } | null)?.issues;
  if (!Array.isArray(issues) || issues.length === 0) return null;
  const parts = issues
    .slice(0, 3)
    .map((i) => {
      const label = fieldLabel(i.path ?? '');
      const why = plainIssue(i.message ?? '');
      return label
        ? `${label} ${why.startsWith('must') || why.startsWith('is ') ? why : `: ${why}`}`
        : why;
    })
    .map((s) => s.replace(/ : /g, ': '));
  return parts.join('. ') + (issues.length > 3 ? ` (and ${issues.length - 3} more)` : '') + '.';
};

export const errorText = (e: unknown): string => {
  if (e instanceof ApiError) {
    if (e.code === 'VALIDATION_ERROR') return issueText(e.details) ?? e.message;
    return e.message;
  }
  return e instanceof Error ? e.message : 'Something went wrong.';
};
