import { describe, expect, it } from 'vitest';
import { ApiError } from './api';
import { errorText, issueText } from './query';

const bad = (issues: { path: string; message: string }[]) =>
  new ApiError(422, 'VALIDATION_ERROR', 'The request is not valid.', { in: 'body', issues });

describe('errorText', () => {
  it('names the field that is wrong', () => {
    expect(errorText(bad([{ path: 'phone', message: 'Enter a valid mobile number.' }]))).toBe(
      'Mobile number: enter a valid mobile number.',
    );
  });

  it('turns camelCase paths into words and drops list positions', () => {
    expect(
      errorText(
        bad([
          {
            path: 'guardian.fullName',
            message: 'Too small: expected string to have >=2 characters',
          },
        ]),
      ),
    ).toBe('Full name must be at least 2 characters.');
    expect(issueText({ issues: [{ path: 'items.0.amount', message: 'Invalid input' }] })).toBe(
      'Amount is not valid.',
    );
  });

  it('says what is missing and caps the list', () => {
    const many = ['a', 'b', 'c', 'd'].map((p) => ({
      path: p,
      message: 'Invalid input: expected string, received undefined',
    }));
    expect(errorText(bad(many))).toBe('A is needed. B is needed. C is needed (and 1 more).');
  });

  it('falls back to the server sentence when there are no reasons', () => {
    expect(errorText(new ApiError(422, 'VALIDATION_ERROR', 'The request is not valid.'))).toBe(
      'The request is not valid.',
    );
    expect(errorText(new ApiError(409, 'CONFLICT', 'Already there.'))).toBe('Already there.');
    expect(errorText(null)).toBe('Something went wrong.');
  });
});
