import { describe, expect, it } from 'vitest';
import { experienceFor } from './permissions';

describe('experienceFor', () => {
  it('sends owners, managers and the office to the staff desk', () => {
    expect(experienceFor(['owner'])).toBe('staff');
    expect(experienceFor(['office_staff'])).toBe('staff');
  });
  it('gives instructors their own day view and learners the phone view', () => {
    expect(experienceFor(['instructor'])).toBe('instructor');
    expect(experienceFor(['learner'])).toBe('learner');
    expect(experienceFor(['guardian'])).toBe('guardian');
  });
  it('prefers the staff view when someone is both staff and instructor', () => {
    expect(experienceFor(['manager', 'instructor'])).toBe('staff');
  });
});
