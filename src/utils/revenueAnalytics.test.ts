import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMonthlyRevenueReport,
  dedupeBookingsById,
  formatCompactInr,
  resolveAnalyticsAnchorDate,
  type AnalyticsBookingInput,
} from './revenueAnalytics';

describe('buildMonthlyRevenueReport', () => {
  const referenceDate = new Date('2026-12-15T00:00:00Z');

  it('builds 6 contiguous zero-filled monthly buckets ending at reference month', () => {
    const report = buildMonthlyRevenueReport([], {
      months: 6,
      referenceDate,
    });

    assert.equal(report.points.length, 6);
    assert.deepEqual(
      report.points.map((p) => p.monthKey),
      ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']
    );
    assert.equal(report.summary.totalEarnings, 0);
    assert.equal(report.summary.totalBookings, 0);
    assert.equal(report.summary.averageBookingValue, 0);
    assert.equal(report.summary.peakMonthLabel, null);
  });

  it('rolls over year boundaries accurately for a 12-month window', () => {
    const report = buildMonthlyRevenueReport([], {
      months: 12,
      referenceDate: new Date('2026-03-10T00:00:00Z'),
    });

    assert.equal(report.points.length, 12);
    assert.equal(report.points[0].monthKey, '2025-04');
    assert.equal(report.points[11].monthKey, '2026-03');
  });

  it('aggregates confirmed/completed earnings, tracks pending separately, and excludes cancelled revenue', () => {
    const bookings: AnalyticsBookingInput[] = [
      {
        id: 'b1',
        startDate: '2026-10-05',
        totalPrice: 5000,
        status: 'completed',
      },
      {
        id: 'b2',
        startDate: '2026-10-20',
        totalPrice: 3500,
        status: 'confirmed',
      },
      {
        id: 'b3',
        startDate: '2026-10-28',
        totalPrice: 9000,
        status: 'cancelled',
      },
      {
        id: 'b4',
        startDate: '2026-12-01',
        totalPrice: 4200,
        status: 'pending',
      },
      {
        id: 'b5',
        startDate: '2026-12-12',
        totalPrice: 7800,
        status: 'confirmed',
      },
      {
        id: 'b6-outside-window',
        startDate: '2026-01-15',
        totalPrice: 12000,
        status: 'completed',
      },
    ];

    const report = buildMonthlyRevenueReport(bookings, {
      months: 6,
      referenceDate,
    });

    const oct = report.points.find((p) => p.monthKey === '2026-10');
    assert.ok(oct);
    assert.equal(oct.earnings, 8500);
    assert.equal(oct.pendingAmount, 0);
    assert.equal(oct.bookingsCount, 3);
    assert.equal(oct.completedCount, 1);
    assert.equal(oct.confirmedCount, 1);
    assert.equal(oct.cancelledCount, 1);
    assert.equal(oct.successfulCount, 2);

    const dec = report.points.find((p) => p.monthKey === '2026-12');
    assert.ok(dec);
    assert.equal(dec.earnings, 7800);
    assert.equal(dec.pendingAmount, 4200);
    assert.equal(dec.totalVolume, 12000);
    assert.equal(dec.bookingsCount, 2);
    assert.equal(dec.pendingCount, 1);
    assert.equal(dec.successfulCount, 1);

    assert.equal(report.summary.totalEarnings, 16300);
    assert.equal(report.summary.totalPendingAmount, 4200);
    assert.equal(report.summary.totalBookings, 5);
    assert.equal(report.summary.successfulBookings, 3);
    assert.equal(report.summary.pendingBookings, 1);
    assert.equal(report.summary.cancelledBookings, 1);
    assert.equal(report.summary.averageBookingValue, 5125);
    assert.equal(report.summary.fulfillmentRatePct, 80);
    assert.equal(report.summary.peakMonthLabel, 'December 2026');
    assert.equal(report.summary.peakMonthEarnings, 12000);
  });

  it('uses UTC date prefix extraction so day-1 bookings do not drift across timezones', () => {
    const report = buildMonthlyRevenueReport(
      [
        {
          id: 'b-tz',
          startDate: '2026-11-01',
          totalPrice: 2500,
          status: 'confirmed',
        },
      ],
      { months: 6, referenceDate }
    );

    const nov = report.points.find((p) => p.monthKey === '2026-11');
    assert.ok(nov);
    assert.equal(nov.earnings, 2500);
    assert.equal(nov.bookingsCount, 1);
  });
});

describe('resolveAnalyticsAnchorDate', () => {
  it('advances anchor month when a booking is scheduled in the near future', () => {
    const now = new Date('2026-12-17T08:00:00Z');
    const anchor = resolveAnalyticsAnchorDate(
      [
        {
          id: 'future-1',
          startDate: '2027-01-10',
          totalPrice: 3000,
          status: 'pending',
        },
      ],
      now
    );

    assert.equal(anchor.getUTCFullYear(), 2027);
    assert.equal(anchor.getUTCMonth(), 0);
  });

  it('ignores dates unreasonably far in the future', () => {
    const now = new Date('2026-12-17T08:00:00Z');
    const anchor = resolveAnalyticsAnchorDate(
      [
        {
          id: 'far-future',
          startDate: '2029-05-01',
          totalPrice: 3000,
          status: 'pending',
        },
      ],
      now
    );

    assert.equal(anchor.getUTCFullYear(), 2026);
    assert.equal(anchor.getUTCMonth(), 11);
  });
});

describe('dedupeBookingsById', () => {
  it('combines booking lists without duplicate IDs', () => {
    const result = dedupeBookingsById(
      [
        { id: '1', totalPrice: 1000, status: 'confirmed' },
        { id: '2', totalPrice: 2000, status: 'pending' },
      ],
      [
        { id: '2', totalPrice: 2000, status: 'pending' },
        { id: '3', totalPrice: 3000, status: 'completed' },
      ]
    );

    assert.deepEqual(
      result.map((b) => b.id),
      ['1', '2', '3']
    );
  });
});

describe('formatCompactInr', () => {
  it('formats zero, hundreds, thousands, and lakhs concisely in INR', () => {
    assert.equal(formatCompactInr(0), '₹0');
    assert.equal(formatCompactInr(750), '₹750');
    assert.equal(formatCompactInr(2500), '₹2.5K');
    assert.equal(formatCompactInr(18000), '₹18K');
    assert.equal(formatCompactInr(125000), '₹1.3L');
  });
});
