import { beforeEach, describe, expect, it, vi } from 'vitest';

const order: string[] = [];
vi.mock('./api', () => ({
  api: { post: vi.fn() },
  setExpiryHandler: vi.fn(),
  renewSession: vi.fn(async (slug: string | null) => {
    order.push(`renew:${slug}`);
    return slug !== 'nowhere';
  }),
}));
vi.mock('./query', () => ({ queryClient: { clear: vi.fn(() => order.push('clear')) } }));
vi.mock('@/pwa/caches', () => ({ wipeApiCaches: vi.fn(async () => void order.push('wipe')) }));

import { bootstrap, switchSchool } from './auth';
import { lastSlug } from './session';

beforeEach(() => {
  order.length = 0;
  localStorage.clear();
});

describe('switching school', () => {
  it("throws away the old school's cached data BEFORE asking for the new session", async () => {
    // clearing afterwards wiped the new school's first requests half way and left the page loading forever
    expect(await switchSchool('firstgear')).toBe(true);
    expect(order).toEqual(['clear', 'wipe', 'renew:firstgear']);
    expect(lastSlug()).toBe('firstgear');
  });

  it('remembers nothing when the school cannot be opened', async () => {
    expect(await switchSchool('nowhere')).toBe(false);
    expect(lastSlug()).toBeNull();
  });
});

describe('first load', () => {
  it('uses the school in the address, not the one used last', async () => {
    localStorage.setItem('dsms.lastSlug', 'roadstar');
    window.history.pushState({}, '', '/t/firstgear/learners');
    await bootstrap();
    expect(order[0]).toBe('renew:firstgear');
  });
});
