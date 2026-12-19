import { describe, expect, it } from 'vitest';
import { destination, type AppNotification } from './notifications';

const note = (type: string, data: Record<string, string> | null = null): AppNotification => ({
  id: 'n1',
  channel: 'in_app',
  type,
  title: 't',
  body: 'b',
  data,
  status: 'sent',
  readAt: null,
  createdAt: '2026-12-19T10:00:00Z',
});

describe('where a message opens', () => {
  it('opens the car for a breakdown, for staff', () => {
    expect(
      destination(
        note('vehicle_breakdown_reported', { vehicleId: 'v1', disruptionId: 'd1' }),
        'fg',
        true,
      ),
    ).toBe('/t/fg/fleet/v1');
  });
  it('does not send a learner to a staff screen', () => {
    expect(
      destination(note('lesson_cancelled', { lessonId: 'l1', learnerId: 'x' }), 'fg', false),
    ).toBe('/t/fg/lessons');
    expect(destination(note('lesson_cancelled', { lessonId: 'l1' }), 'fg', true)).toBe(
      '/t/fg/schedule',
    );
  });
  it('opens an invoice for anyone who can see it', () => {
    expect(destination(note('invoice_issued', { invoiceId: 'i1' }), 'fg', false)).toBe(
      '/t/fg/billing/invoices/i1',
    );
  });
  it('sends payment messages to bills (learner) or billing (staff) when there is no invoice', () => {
    expect(destination(note('payment_due'), 'fg', false)).toBe('/t/fg/bills');
    expect(destination(note('payment_due'), 'fg', true)).toBe('/t/fg/billing');
  });
  it('stays on the inbox when there is nowhere to go', () => {
    expect(destination(note('review_request'), 'fg', true)).toBeNull();
  });
});
