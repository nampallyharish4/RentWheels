import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, TrendingUp } from 'lucide-react';
import type { Booking } from '../../types/index';
import type { BookingWithVehicleDetails } from '../../store/bookingStore';
import Button from '../ui/Button';
import { formatDailyRate } from '../../utils/vehicleDisplay';
import {
  buildMonthlyRevenueReport,
  dedupeBookingsById,
  formatCompactInr,
  resolveAnalyticsAnchorDate,
  type AnalyticsScope,
  type AnalyticsWindowMonths,
  type MonthlyRevenuePoint,
} from '../../utils/revenueAnalytics';

interface RevenueAnalyticsChartProps {
  ownerBookings: BookingWithVehicleDetails[];
  userBookings: Booking[];
  isLoading?: boolean;
}

interface TooltipPayloadEntry {
  payload?: MonthlyRevenuePoint;
}

interface CustomRevenueTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  scope: AnalyticsScope;
}

const SCOPE_OPTIONS: Array<{ value: AnalyticsScope; label: string }> = [
  { value: 'owner', label: 'Owner Earnings' },
  { value: 'renter', label: 'My Trips' },
  { value: 'all', label: 'All Activity' },
];

const WINDOW_OPTIONS: Array<{ value: AnalyticsWindowMonths; label: string }> = [
  { value: 6, label: '6M' },
  { value: 12, label: '12M' },
];

const CustomRevenueTooltip: React.FC<CustomRevenueTooltipProps> = ({
  active,
  payload,
  scope,
}) => {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;

  const realizedLabel =
    scope === 'renter' ? 'Confirmed Spend' : 'Confirmed Earnings';

  return (
    <div className="min-w-[216px] rounded-sm border border-secondary-300 bg-secondary-900 p-3 text-white shadow-lg">
      <p className="font-display text-sm font-bold uppercase tracking-wider text-white border-b border-white/15 pb-1.5 mb-2">
        {point.fullMonthLabel}
      </p>
      <div className="space-y-1.5 text-xs">
        <div className="flex items-center justify-between gap-4">
          <span className="text-secondary-300 flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-sm bg-[#EA4312]" />
            {realizedLabel}
          </span>
          <span className="font-semibold tabular-nums text-white">
            {formatDailyRate(point.earnings)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-secondary-300 flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-sm bg-[#FDBA74]" />
            Pending Value
          </span>
          <span className="font-semibold tabular-nums text-white">
            {formatDailyRate(point.pendingAmount)}
          </span>
        </div>
        <div className="border-t border-white/15 pt-1.5 mt-1.5 space-y-1">
          <div className="flex items-center justify-between gap-4">
            <span className="text-secondary-300">Total Bookings</span>
            <span className="font-semibold tabular-nums text-white">
              {point.bookingsCount}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 text-[11px] text-secondary-300">
            <span>Confirmed / Completed</span>
            <span className="tabular-nums text-emerald-400 font-semibold">
              {point.successfulCount}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 text-[11px] text-secondary-300">
            <span>Pending</span>
            <span className="tabular-nums text-amber-300 font-semibold">
              {point.pendingCount}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 text-[11px] text-secondary-300">
            <span>Cancelled</span>
            <span className="tabular-nums text-rose-400 font-semibold">
              {point.cancelledCount}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

const RevenueAnalyticsChart: React.FC<RevenueAnalyticsChartProps> = ({
  ownerBookings,
  userBookings,
  isLoading = false,
}) => {
  const [selectedScope, setSelectedScope] = useState<AnalyticsScope | null>(null);
  const [windowMonths, setWindowMonths] = useState<AnalyticsWindowMonths>(6);

  const resolvedScope: AnalyticsScope = useMemo(() => {
    if (selectedScope) return selectedScope;
    if (ownerBookings.length > 0) return 'owner';
    if (userBookings.length > 0) return 'renter';
    return 'owner';
  }, [selectedScope, ownerBookings.length, userBookings.length]);

  const activeBookings = useMemo(() => {
    if (resolvedScope === 'owner') return ownerBookings;
    if (resolvedScope === 'renter') return userBookings;
    return dedupeBookingsById<Booking | BookingWithVehicleDetails>(
      ownerBookings,
      userBookings
    );
  }, [resolvedScope, ownerBookings, userBookings]);

  const report = useMemo(() => {
    const anchorDate = resolveAnalyticsAnchorDate(activeBookings);
    return buildMonthlyRevenueReport(activeBookings, {
      months: windowMonths,
      referenceDate: anchorDate,
    });
  }, [activeBookings, windowMonths]);

  const { points, summary } = report;

  const scopeSubtitle =
    resolvedScope === 'owner'
      ? 'Monthly rental income and incoming requests on your listed vehicles'
      : resolvedScope === 'renter'
        ? 'Monthly trip spend and booking activity across your personal rentals'
        : 'Combined monthly rental value and booking trends across your account';

  const primaryRevenueHeading =
    resolvedScope === 'renter' ? 'Confirmed Spend' : 'Confirmed Earnings';

  return (
    <section
      aria-label="Monthly Revenue and Booking Analytics"
      className="mb-8 bg-white rounded-sm border border-secondary-200 shadow-card overflow-hidden"
    >
      {/* Header Toolbar */}
      <div className="px-5 sm:px-6 py-4 border-b border-secondary-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary-600 flex items-center gap-1.5">
            <TrendingUp className="h-3.5 w-3.5" />
            Revenue &amp; Booking Analytics
          </p>
          <h2 className="font-display text-2xl font-bold uppercase tracking-tight text-secondary-900 mt-0.5">
            Monthly Performance
          </h2>
          <p className="text-xs text-secondary-600 mt-0.5">{scopeSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Scope Segmented Control */}
          <div
            role="group"
            aria-label="Analytics dataset view"
            className="inline-flex rounded-sm border border-secondary-300 bg-[#F7F7F8] p-0.5"
          >
            {SCOPE_OPTIONS.map((option) => {
              const isActive = resolvedScope === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setSelectedScope(option.value)}
                  className={`px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold uppercase tracking-wider whitespace-nowrap rounded-sm transition-colors ${
                    isActive
                      ? 'bg-secondary-900 text-white'
                      : 'text-secondary-600 hover:text-secondary-900'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          {/* Time Window Segmented Control */}
          <div
            role="group"
            aria-label="Timeframe months"
            className="inline-flex rounded-sm border border-secondary-300 bg-[#F7F7F8] p-0.5"
          >
            {WINDOW_OPTIONS.map((option) => {
              const isActive = windowMonths === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setWindowMonths(option.value)}
                  className={`px-2 sm:px-2.5 py-1.5 text-[11px] sm:text-xs font-bold uppercase tracking-wider whitespace-nowrap rounded-sm transition-colors ${
                    isActive
                      ? 'bg-primary-600 text-white'
                      : 'text-secondary-600 hover:text-secondary-900'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Summary KPI Hairline Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px border-b border-secondary-200 bg-secondary-200">
        <div className="bg-[#F7F7F8] px-5 py-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary-500">
            {primaryRevenueHeading}
          </p>
          <p
            data-testid="analytics-total-earnings"
            className="font-display text-2xl font-bold text-secondary-900 mt-1 tabular-nums"
          >
            {formatDailyRate(summary.totalEarnings)}
          </p>
          <p className="text-[11px] text-secondary-500 mt-0.5 tabular-nums">
            {formatDailyRate(summary.totalPendingAmount)} pending approval
          </p>
        </div>

        <div className="bg-[#F7F7F8] px-5 py-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary-500">
            Total Bookings
          </p>
          <p
            data-testid="analytics-total-bookings"
            className="font-display text-2xl font-bold text-secondary-900 mt-1 tabular-nums"
          >
            {summary.totalBookings}
          </p>
          <p className="text-[11px] text-secondary-500 mt-0.5 tabular-nums">
            {summary.successfulBookings} confirmed · {summary.cancelledBookings} cancelled
          </p>
        </div>

        <div className="bg-[#F7F7F8] px-5 py-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary-500">
            Avg. Booking Value
          </p>
          <p className="font-display text-2xl font-bold text-secondary-900 mt-1 tabular-nums">
            {formatDailyRate(summary.averageBookingValue)}
          </p>
          <p className="text-[11px] text-secondary-500 mt-0.5 tabular-nums">
            {summary.fulfillmentRatePct}% active fulfillment
          </p>
        </div>

        <div className="bg-[#F7F7F8] px-5 py-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary-500">
            Peak Month
          </p>
          <p className="font-display text-2xl font-bold text-secondary-900 mt-1 tabular-nums">
            {summary.peakMonthEarnings > 0
              ? formatDailyRate(summary.peakMonthEarnings)
              : '₹0'}
          </p>
          <p className="text-[11px] text-secondary-500 mt-0.5 truncate">
            {summary.peakMonthLabel ?? 'No activity in range'}
          </p>
        </div>
      </div>

      {/* Chart Area */}
      <div className="px-4 sm:px-6 py-5">
        {isLoading && activeBookings.length === 0 ? (
          <div
            className="h-[300px] w-full flex flex-col justify-end gap-3 p-4 bg-[#F7F7F8] rounded-sm animate-pulse"
            aria-label="Loading analytics chart"
          >
            <div className="grid grid-cols-6 gap-4 items-end h-48">
              <div className="bg-secondary-200 rounded-sm h-16" />
              <div className="bg-secondary-200 rounded-sm h-28" />
              <div className="bg-secondary-200 rounded-sm h-20" />
              <div className="bg-secondary-200 rounded-sm h-36" />
              <div className="bg-secondary-200 rounded-sm h-24" />
              <div className="bg-secondary-200 rounded-sm h-44" />
            </div>
            <div className="h-3 bg-secondary-200 rounded-sm w-full" />
          </div>
        ) : summary.totalBookings === 0 ? (
          <div className="h-[280px] flex flex-col items-center justify-center text-center px-4 bg-[#F7F7F8]/70 border border-dashed border-secondary-200 rounded-sm">
            <div className="h-11 w-11 rounded-sm bg-white border border-secondary-200 flex items-center justify-center text-secondary-500 mb-3">
              <BarChart3 className="h-5 w-5" />
            </div>
            <h3 className="font-display text-lg font-bold uppercase tracking-wide text-secondary-900">
              {resolvedScope === 'owner'
                ? 'No Owner Rental Requests Yet'
                : 'No Bookings Recorded In This Window'}
            </h3>
            <p className="text-sm text-secondary-600 max-w-md mt-1 mb-4">
              {resolvedScope === 'owner'
                ? 'List a vehicle to start receiving booking requests and track your monthly earnings here.'
                : 'Complete a vehicle reservation to visualize monthly booking volume and spend trends.'}
            </p>
            <Link to={resolvedScope === 'owner' ? '/vehicles/add' : '/vehicles'}>
              <Button size="sm">
                {resolvedScope === 'owner' ? 'List a Vehicle' : 'Browse Vehicles'}
              </Button>
            </Link>
          </div>
        ) : (
          <div
            className="h-[300px] sm:h-[320px] w-full min-w-0"
            data-testid="revenue-analytics-chart"
          >
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <ComposedChart
                data={points}
                margin={{ top: 10, right: 8, left: 0, bottom: 4 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#E4E4E7"
                />
                <XAxis
                  dataKey="monthLabel"
                  tick={{ fill: '#52525B', fontSize: 12 }}
                  axisLine={{ stroke: '#E4E4E7' }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="revenue"
                  tickFormatter={formatCompactInr}
                  tick={{ fill: '#52525B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={58}
                />
                <YAxis
                  yAxisId="bookings"
                  orientation="right"
                  allowDecimals={false}
                  tick={{ fill: '#52525B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={34}
                />
                <Tooltip
                  content={<CustomRevenueTooltip scope={resolvedScope} />}
                  cursor={{ fill: 'rgba(17, 19, 21, 0.04)' }}
                />
                <Legend
                  wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }}
                />
                <Bar
                  yAxisId="revenue"
                  dataKey="earnings"
                  stackId="revenue"
                  name={
                    resolvedScope === 'renter'
                      ? 'Confirmed Spend (₹)'
                      : 'Confirmed Earnings (₹)'
                  }
                  fill="#EA4312"
                  radius={[0, 0, 0, 0]}
                  maxBarSize={38}
                />
                <Bar
                  yAxisId="revenue"
                  dataKey="pendingAmount"
                  stackId="revenue"
                  name="Pending Value (₹)"
                  fill="#FDBA74"
                  radius={[2, 2, 0, 0]}
                  maxBarSize={38}
                />
                <Line
                  yAxisId="bookings"
                  type="monotone"
                  dataKey="bookingsCount"
                  name="Total Bookings"
                  stroke="#111315"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#111315', strokeWidth: 0 }}
                  activeDot={{
                    r: 5,
                    fill: '#EA4312',
                    stroke: '#111315',
                    strokeWidth: 1.5,
                  }}
                />
                <Line
                  yAxisId="bookings"
                  type="monotone"
                  dataKey="successfulCount"
                  name="Confirmed / Completed"
                  stroke="#059669"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  dot={{ r: 2.5, fill: '#059669', strokeWidth: 0 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
};

export default RevenueAnalyticsChart;
