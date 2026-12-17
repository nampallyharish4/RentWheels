import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BookingConflictError,
  doBookingRangesOverlap,
  findConflictingBookings,
  findNextAvailableDateRange,
  formatSlotDateRange,
  getActiveVehicleBookings,
  isBookingConflictError,
  isReusableOwnPendingDraft,
  toCalendarDateKey,
  type VehicleBookingSlot,
} from './bookingDates.ts';

test('toCalendarDateKey normalizes ISO timestamps and YYYY-MM-DD strings without timezone drift', () => {
  assert.equal(toCalendarDateKey('2026-12-17'), '2026-12-17');
  assert.equal(toCalendarDateKey('2026-12-17T00:00:00+00:00'), '2026-12-17');
  assert.equal(toCalendarDateKey('2026-12-17T23:59:59.000Z'), '2026-12-17');
  assert.equal(toCalendarDateKey(''), null);
});

test('doBookingRangesOverlap handles overlapping, same-day, and seamless back-to-back handoffs', () => {
  // Overlapping ranges
  assert.equal(
    doBookingRangesOverlap('2026-12-17', '2026-12-19', '2026-12-18', '2026-12-20'),
    true
  );
  // Identical ranges
  assert.equal(
    doBookingRangesOverlap('2026-12-17', '2026-12-18', '2026-12-17', '2026-12-18'),
    true
  );
  // Same-day single-day rental overlaps rental starting on that day
  assert.equal(
    doBookingRangesOverlap('2026-12-17', '2026-12-17', '2026-12-17', '2026-12-18'),
    true
  );
  // Back-to-back handoff: previous booking drops off Dec 18, next picks up Dec 18
  assert.equal(
    doBookingRangesOverlap('2026-12-17', '2026-12-18', '2026-12-18', '2026-12-19'),
    false
  );
  // Clearly disjoint ranges
  assert.equal(
    doBookingRangesOverlap('2026-12-17', '2026-12-18', '2026-12-20', '2026-12-22'),
    false
  );
});

test('findConflictingBookings ignores cancelled, rejected, and own unpaid pending drafts', () => {
  const slots: VehicleBookingSlot[] = [
    {
      id: 'b-cancelled',
      userId: 'user-2',
      startDate: '2026-12-17',
      endDate: '2026-12-18',
      status: 'cancelled',
      ownerDecision: 'pending',
      paymentId: null,
    },
    {
      id: 'b-rejected',
      userId: 'user-2',
      startDate: '2026-12-17',
      endDate: '2026-12-18',
      status: 'pending',
      ownerDecision: 'rejected',
      paymentId: null,
    },
    {
      id: 'b-own-draft',
      userId: 'user-1',
      startDate: '2026-12-17',
      endDate: '2026-12-18',
      status: 'pending',
      ownerDecision: 'pending',
      paymentId: null,
    },
    {
      id: 'b-confirmed',
      userId: 'user-1',
      startDate: '2026-12-20',
      endDate: '2026-12-22',
      status: 'confirmed',
      ownerDecision: 'accepted',
      paymentId: 'pay-1',
    },
  ];

  assert.equal(isReusableOwnPendingDraft(slots[2], 'user-1'), true);
  assert.equal(isReusableOwnPendingDraft(slots[3], 'user-1'), false);

  assert.deepEqual(
    findConflictingBookings('2026-12-17', '2026-12-18', slots, 'user-1'),
    []
  );
  assert.deepEqual(
    findConflictingBookings('2026-12-21', '2026-12-23', slots, 'user-1').map(
      (s) => s.id
    ),
    ['b-confirmed']
  );

  // Another user's unpaid pending checkout still counts as reserved for user-3
  assert.deepEqual(
    findConflictingBookings('2026-12-17', '2026-12-18', slots, 'user-3').map(
      (s) => s.id
    ),
    ['b-own-draft']
  );

  assert.deepEqual(
    getActiveVehicleBookings(slots, 'user-1').map((s) => s.id),
    ['b-confirmed']
  );
});

test('findNextAvailableDateRange skips already booked dates cleanly', () => {
  const slots: VehicleBookingSlot[] = [
    {
      id: 'b1',
      userId: 'user-1',
      startDate: '2026-12-17',
      endDate: '2026-12-19',
      status: 'confirmed',
      ownerDecision: 'accepted',
      paymentId: 'pay-1',
    },
    {
      id: 'b2',
      userId: 'user-2',
      startDate: '2026-12-19',
      endDate: '2026-12-20',
      status: 'confirmed',
      ownerDecision: 'pending',
      paymentId: 'pay-2',
    },
  ];

  const next = findNextAvailableDateRange(slots, '2026-12-17', 1, 'user-1');
  assert.deepEqual(next, {
    startDate: '2026-12-20',
    endDate: '2026-12-21',
  });
});

test('BookingConflictError detection and range formatting work reliably', () => {
  const err = new BookingConflictError('Conflict!');
  assert.equal(isBookingConflictError(err), true);
  assert.equal(
    isBookingConflictError(
      new Error('This vehicle is already booked for some of the selected dates.')
    ),
    true
  );
  assert.equal(isBookingConflictError(new Error('Network failure')), false);
  assert.equal(
    formatSlotDateRange('2026-12-17T00:00:00Z', '2026-12-19T00:00:00Z'),
    'Dec 17, 2026 – Dec 19, 2026'
  );
});
