import {
  canCancel,
  isFinalStatus,
  nextStatuses,
  previousStatus,
} from './orders.js';

describe('order status flow', () => {
  it('moves forward through the documented flow', () => {
    expect(nextStatuses('AWAITING_APPROVAL')).toEqual(['PICKING', 'REJECTED']);
    expect(nextStatuses('PICKING')).toEqual(['IN_TRANSIT']);
    expect(nextStatuses('IN_TRANSIT')).toEqual(['DELIVERED', 'RETURNED']);
    expect(nextStatuses('DELIVERED')).toEqual([]);
  });

  it('undoes one step only between non-final statuses', () => {
    expect(previousStatus('IN_TRANSIT')).toBe('PICKING');
    expect(previousStatus('PICKING')).toBe('AWAITING_APPROVAL');
    expect(previousStatus('AWAITING_APPROVAL')).toBeNull();
    expect(previousStatus('DELIVERED')).toBeNull();
    expect(previousStatus('CANCELLED')).toBeNull();
  });

  it('cancels only non-final statuses', () => {
    expect(canCancel('IN_TRANSIT')).toBe(true);
    expect(isFinalStatus('RETURNED')).toBe(true);
    expect(canCancel('REJECTED')).toBe(false);
  });
});
