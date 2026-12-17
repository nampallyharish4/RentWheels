export type AnalyticsScope = 'owner' | 'renter' | 'all';
export type AnalyticsWindowMonths = 6 | 12;

export interface AnalyticsBookingInput {
  id: string;
  startDate?: string;
  createdAt?: string;
  totalPrice: number;
  status: string;
}

export interface MonthlyRevenuePoint {
  monthKey: string;
  monthLabel: string;
  fullMonthLabel: string;
  earnings: number;
  pendingAmount: number;
  totalVolume: number;
  bookingsCount: number;
  confirmedCount: number;
  completedCount: number;
  pendingCount: number;
  cancelledCount: number;
  successfulCount: number;
}

export interface RevenueAnalyticsSummary {
  totalEarnings: number;
  totalPendingAmount: number;
  totalBookings: number;
  successfulBookings: number;
  pendingBookings: number;
  cancelledBookings: number;
  averageBookingValue: number;
  fulfillmentRatePct: number;
  peakMonthLabel: string | null;
  peakMonthEarnings: number;
}

export interface MonthlyRevenueReport {
  points: MonthlyRevenuePoint[];
  summary: RevenueAnalyticsSummary;
}

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const FULL_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function extractYearMonth(
  dateStr?: string
): { year: number; monthIndex: number } | null {
  if (!dateStr) return null;
  const trimmed = dateStr.trim();
  const isoPrefix = /^(\d{4})-(\d{2})/.exec(trimmed);
  if (isoPrefix) {
    const year = Number(isoPrefix[1]);
    const month = Number(isoPrefix[2]);
    if (
      Number.isInteger(year) &&
      Number.isInteger(month) &&
      month >= 1 &&
      month <= 12
    ) {
      return { year, monthIndex: month - 1 };
    }
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return {
    year: parsed.getUTCFullYear(),
    monthIndex: parsed.getUTCMonth(),
  };
}

function toMonthKey(year: number, monthIndex: number): string {
  const paddedMonth = String(monthIndex + 1).padStart(2, '0');
  return `${year}-${paddedMonth}`;
}

function addMonths(
  year: number,
  monthIndex: number,
  delta: number
): { year: number; monthIndex: number } {
  const totalMonths = year * 12 + monthIndex + delta;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonthIndex = ((totalMonths % 12) + 12) % 12;
  return { year: targetYear, monthIndex: targetMonthIndex };
}

export function dedupeBookingsById<T extends { id: string }>(
  primary: T[],
  secondary: T[]
): T[] {
  const seen = new Set<string>();
  const combined: T[] = [];

  for (const item of primary) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      combined.push(item);
    }
  }
  for (const item of secondary) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      combined.push(item);
    }
  }

  return combined;
}

export function resolveAnalyticsAnchorDate(
  bookings: AnalyticsBookingInput[],
  now: Date = new Date()
): Date {
  const currentYear = now.getUTCFullYear();
  const currentMonthIndex = now.getUTCMonth();
  const currentSerial = currentYear * 12 + currentMonthIndex;
  const maxFutureSerial = currentSerial + 6;

  let latestSerial = currentSerial;

  for (const booking of bookings) {
    const ym =
      extractYearMonth(booking.startDate) ?? extractYearMonth(booking.createdAt);
    if (!ym) continue;
    const serial = ym.year * 12 + ym.monthIndex;
    if (serial > latestSerial && serial <= maxFutureSerial) {
      latestSerial = serial;
    }
  }

  if (latestSerial === currentSerial) {
    return now;
  }

  const targetYear = Math.floor(latestSerial / 12);
  const targetMonthIndex = latestSerial % 12;
  return new Date(Date.UTC(targetYear, targetMonthIndex, 15));
}

export function formatCompactInr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  if (safe === 0) return '₹0';
  if (safe >= 100000) {
    const lakhs = safe / 100000;
    const formatted = lakhs >= 10 ? lakhs.toFixed(0) : lakhs.toFixed(1).replace(/\.0$/, '');
    return `₹${formatted}L`;
  }
  if (safe >= 1000) {
    const thousands = safe / 1000;
    const formatted =
      thousands >= 10 ? thousands.toFixed(0) : thousands.toFixed(1).replace(/\.0$/, '');
    return `₹${formatted}K`;
  }
  return `₹${safe.toLocaleString('en-IN')}`;
}

export function buildMonthlyRevenueReport(
  bookings: AnalyticsBookingInput[],
  options: {
    months?: AnalyticsWindowMonths;
    referenceDate?: Date;
  } = {}
): MonthlyRevenueReport {
  const months = options.months ?? 6;
  const referenceDate = options.referenceDate ?? new Date();

  const endYear = referenceDate.getUTCFullYear();
  const endMonthIndex = referenceDate.getUTCMonth();

  const points: MonthlyRevenuePoint[] = [];
  const pointByKey = new Map<string, MonthlyRevenuePoint>();

  for (let offset = -(months - 1); offset <= 0; offset += 1) {
    const { year, monthIndex } = addMonths(endYear, endMonthIndex, offset);
    const monthKey = toMonthKey(year, monthIndex);
    const shortYear = String(year).slice(-2);
    const point: MonthlyRevenuePoint = {
      monthKey,
      monthLabel: `${SHORT_MONTHS[monthIndex]} '${shortYear}`,
      fullMonthLabel: `${FULL_MONTHS[monthIndex]} ${year}`,
      earnings: 0,
      pendingAmount: 0,
      totalVolume: 0,
      bookingsCount: 0,
      confirmedCount: 0,
      completedCount: 0,
      pendingCount: 0,
      cancelledCount: 0,
      successfulCount: 0,
    };
    points.push(point);
    pointByKey.set(monthKey, point);
  }

  for (const booking of bookings) {
    const ym =
      extractYearMonth(booking.startDate) ?? extractYearMonth(booking.createdAt);
    if (!ym) continue;

    const bucket = pointByKey.get(toMonthKey(ym.year, ym.monthIndex));
    if (!bucket) continue;

    const rawPrice = Number(booking.totalPrice);
    const price = Number.isFinite(rawPrice) ? Math.max(0, Math.round(rawPrice)) : 0;
    const status = (booking.status || '').toLowerCase();

    bucket.bookingsCount += 1;

    if (status === 'confirmed') {
      bucket.confirmedCount += 1;
      bucket.successfulCount += 1;
      bucket.earnings += price;
      bucket.totalVolume += price;
    } else if (status === 'completed') {
      bucket.completedCount += 1;
      bucket.successfulCount += 1;
      bucket.earnings += price;
      bucket.totalVolume += price;
    } else if (status === 'pending') {
      bucket.pendingCount += 1;
      bucket.pendingAmount += price;
      bucket.totalVolume += price;
    } else if (status === 'cancelled') {
      bucket.cancelledCount += 1;
    }
  }

  let totalEarnings = 0;
  let totalPendingAmount = 0;
  let totalBookings = 0;
  let successfulBookings = 0;
  let pendingBookings = 0;
  let cancelledBookings = 0;
  let peakMonthLabel: string | null = null;
  let peakMonthEarnings = 0;

  for (const point of points) {
    totalEarnings += point.earnings;
    totalPendingAmount += point.pendingAmount;
    totalBookings += point.bookingsCount;
    successfulBookings += point.successfulCount;
    pendingBookings += point.pendingCount;
    cancelledBookings += point.cancelledCount;

    if (point.totalVolume > peakMonthEarnings) {
      peakMonthEarnings = point.totalVolume;
      peakMonthLabel = point.fullMonthLabel;
    }
  }

  const nonCancelledBookings = successfulBookings + pendingBookings;
  const averageBookingValue =
    nonCancelledBookings > 0
      ? Math.round((totalEarnings + totalPendingAmount) / nonCancelledBookings)
      : 0;
  const fulfillmentRatePct =
    totalBookings > 0
      ? Math.round((nonCancelledBookings / totalBookings) * 100)
      : 0;

  return {
    points,
    summary: {
      totalEarnings,
      totalPendingAmount,
      totalBookings,
      successfulBookings,
      pendingBookings,
      cancelledBookings,
      averageBookingValue,
      fulfillmentRatePct,
      peakMonthLabel,
      peakMonthEarnings,
    },
  };
}
