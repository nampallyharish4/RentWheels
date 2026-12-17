import type { Booking } from '../types';

export interface VehicleBookingSlot {
  id: string;
  userId: string;
  startDate: string;
  endDate: string;
  status: Booking['status'] | string;
  ownerDecision?: Booking['ownerDecision'] | string | null;
  paymentId?: string | null;
}

export class BookingConflictError extends Error {
  conflictingRanges: VehicleBookingSlot[];

  constructor(message: string, conflictingRanges: VehicleBookingSlot[] = []) {
    super(message);
    this.name = 'BookingConflictError';
    this.conflictingRanges = conflictingRanges;
  }
}

export function isBookingConflictError(error: unknown): boolean {
  if (error instanceof BookingConflictError) return true;
  if (error instanceof Error) {
    return (
      error.name === 'BookingConflictError' ||
      error.message.toLowerCase().includes('already booked')
    );
  }
  return false;
}

/**
 * Extracts a normalized YYYY-MM-DD calendar date string without timezone shifts.
 */
export function toCalendarDateKey(input: string | Date): string | null {
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return null;
    const y = input.getFullYear();
    const m = String(input.getMonth() + 1).padStart(2, '0');
    const d = String(input.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  const trimmed = String(input || '').trim();
  if (!trimmed) return null;

  const isoPrefix = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
  if (isoPrefix) {
    return isoPrefix[1];
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  const y = parsed.getUTCFullYear();
  const m = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const d = String(parsed.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function calendarKeyToDayNumber(dateKey: string): number | null {
  const match = dateKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const utcMs = Date.UTC(year, month, day);
  return Math.floor(utcMs / (1000 * 60 * 60 * 24));
}

export function dayNumberToCalendarKey(dayNum: number): string {
  const d = new Date(dayNum * 1000 * 60 * 60 * 24);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addCalendarDays(dateKey: string, daysToAdd: number): string {
  const dayNum = calendarKeyToDayNumber(dateKey);
  if (dayNum === null) return dateKey;
  return dayNumberToCalendarKey(dayNum + daysToAdd);
}

/**
 * Normalizes a rental range into a half-open [startDay, exclusiveEndDay) interval
 * matching RentWheels billing semantics (where Dec 17 -> Dec 18 = 1 day, and same-day = 1 day).
 */
function toHalfOpenOccupancyInterval(
  startInput: string | Date,
  endInput: string | Date
): [number, number] | null {
  const startKey = toCalendarDateKey(startInput);
  const endKey = toCalendarDateKey(endInput);
  if (!startKey || !endKey) return null;

  const startDay = calendarKeyToDayNumber(startKey);
  const endDay = calendarKeyToDayNumber(endKey);
  if (startDay === null || endDay === null) return null;

  const exclusiveEnd = Math.max(startDay + 1, endDay);
  return [startDay, exclusiveEnd];
}

export function doBookingRangesOverlap(
  aStart: string | Date,
  aEnd: string | Date,
  bStart: string | Date,
  bEnd: string | Date
): boolean {
  const intervalA = toHalfOpenOccupancyInterval(aStart, aEnd);
  const intervalB = toHalfOpenOccupancyInterval(bStart, bEnd);
  if (!intervalA || !intervalB) return false;

  const [a0, a1] = intervalA;
  const [b0, b1] = intervalB;
  return a0 < b1 && b0 < a1;
}

export function isInactiveOrRejectedBooking(slot: {
  status?: string | null;
  ownerDecision?: string | null;
}): boolean {
  const status = String(slot.status || '').toLowerCase();
  const decision = String(slot.ownerDecision || '').toLowerCase();
  return status === 'cancelled' || decision === 'rejected';
}

/**
 * Determines whether an existing booking slot is an unpaid draft created by the
 * same user that can be safely updated/reused instead of causing a conflict.
 */
export function isReusableOwnPendingDraft(
  slot: VehicleBookingSlot,
  currentUserId?: string | null
): boolean {
  if (!currentUserId || slot.userId !== currentUserId) return false;
  if (isInactiveOrRejectedBooking(slot)) return false;
  const status = String(slot.status || '').toLowerCase();
  return status === 'pending' && !slot.paymentId;
}

export function getActiveVehicleBookings(
  slots: VehicleBookingSlot[],
  currentUserId?: string | null,
  options: { includeOwnUnpaidDrafts?: boolean } = {}
): VehicleBookingSlot[] {
  const includeDrafts = options.includeOwnUnpaidDrafts ?? false;
  return slots
    .filter((slot) => {
      if (isInactiveOrRejectedBooking(slot)) return false;
      if (!includeDrafts && isReusableOwnPendingDraft(slot, currentUserId)) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      const aKey = toCalendarDateKey(a.startDate) || '';
      const bKey = toCalendarDateKey(b.startDate) || '';
      return aKey.localeCompare(bKey);
    });
}

export function findConflictingBookings(
  startDate: string,
  endDate: string,
  slots: VehicleBookingSlot[],
  currentUserId?: string | null
): VehicleBookingSlot[] {
  const active = getActiveVehicleBookings(slots, currentUserId, {
    includeOwnUnpaidDrafts: false,
  });

  return active.filter((slot) =>
    doBookingRangesOverlap(startDate, endDate, slot.startDate, slot.endDate)
  );
}

export function findNextAvailableDateRange(
  slots: VehicleBookingSlot[],
  minStartDate: string,
  durationDays = 1,
  currentUserId?: string | null
): { startDate: string; endDate: string } {
  const normalizedMin = toCalendarDateKey(minStartDate) || toCalendarDateKey(new Date())!;
  const safeDuration = Math.max(1, Math.round(durationDays));
  const startDayNum = calendarKeyToDayNumber(normalizedMin);
  if (startDayNum === null) {
    return {
      startDate: normalizedMin,
      endDate: addCalendarDays(normalizedMin, safeDuration),
    };
  }

  for (let offset = 0; offset < 365; offset++) {
    const candidateStart = dayNumberToCalendarKey(startDayNum + offset);
    const candidateEnd = dayNumberToCalendarKey(startDayNum + offset + safeDuration);
    const conflicts = findConflictingBookings(
      candidateStart,
      candidateEnd,
      slots,
      currentUserId
    );
    if (conflicts.length === 0) {
      return { startDate: candidateStart, endDate: candidateEnd };
    }
  }

  return {
    startDate: normalizedMin,
    endDate: addCalendarDays(normalizedMin, safeDuration),
  };
}

export function formatSlotDateRange(startDate: string, endDate: string): string {
  const startKey = toCalendarDateKey(startDate);
  const endKey = toCalendarDateKey(endDate);
  if (!startKey || !endKey) return `${startDate} – ${endDate}`;

  const fmt = (key: string) => {
    const [y, m, d] = key.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    });
  };

  return startKey === endKey ? fmt(startKey) : `${fmt(startKey)} – ${fmt(endKey)}`;
}
