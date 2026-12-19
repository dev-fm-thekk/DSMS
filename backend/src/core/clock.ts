/**
 * "What time is it?" for rules that depend on the moment (a lesson can only be started close to its time).
 * Tests set a fixed moment so they can walk through a lesson booked months ahead; it is refused in production.
 */
let fixed: Date | null = null;

export const now = (): Date => (fixed ? new Date(fixed) : new Date());

export function setNowForTests(moment: Date | null): void {
  if (process.env.NODE_ENV === 'production')
    throw new Error('The clock cannot be set in production.');
  fixed = moment;
}
