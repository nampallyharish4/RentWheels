import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVehiclesSearchUrl,
  calculateBookingCost,
  deriveVehicleSpecs,
  filterCatalogVehicles,
  formatDailyRate,
  formatVehicleSubtitle,
  getVehicleStatusBadge,
  isValidUuid,
  normalizeCatalogVehicleId,
  parseVehicleFilterSearchParams,
} from './vehicleDisplay.ts';

test('getVehicleStatusBadge returns ELECTRIC, NEW, AVAILABLE, or UNAVAILABLE cleanly', () => {
  assert.equal(
    getVehicleStatusBadge({ available: false, category: 'electric', year: 2024 }),
    'UNAVAILABLE'
  );
  assert.equal(
    getVehicleStatusBadge({ available: true, category: 'electric', year: 2023 }),
    'ELECTRIC'
  );
  assert.equal(
    getVehicleStatusBadge({ available: true, category: 'suv', year: 2023 }),
    'NEW'
  );
  assert.equal(
    getVehicleStatusBadge({ available: true, category: 'sedan', year: 2022 }),
    'AVAILABLE'
  );
});

test('formatVehicleSubtitle renders crisp 1-line category, transmission, and seat summary', () => {
  assert.equal(
    formatVehicleSubtitle({ category: 'sedan', type: 'car' }),
    'Sedan · Automatic · 5 Seats'
  );
  assert.equal(
    formatVehicleSubtitle({ category: 'suv', type: 'car' }),
    'SUV · Automatic · 5 Seats'
  );
  assert.equal(
    formatVehicleSubtitle({ category: 'compact', type: 'car' }),
    'Compact · Manual · 5 Seats'
  );
  assert.equal(
    formatVehicleSubtitle({ category: 'cruiser', type: 'bike' }),
    'Cruiser · Manual · 2 Seats'
  );
});

test('formatDailyRate formats INR currency cleanly with en-IN grouping', () => {
  assert.equal(formatDailyRate(2500), '₹2,500');
  assert.equal(formatDailyRate(8000), '₹8,000');
  assert.equal(formatDailyRate(12500), '₹12,500');
});

test('buildVehiclesSearchUrl and parseVehicleFilterSearchParams round-trip search criteria', () => {
  const url = buildVehiclesSearchUrl({
    location: 'Mumbai',
    startDate: '2026-12-20',
    endDate: '2026-12-24',
    category: 'SUV',
  });

  assert.equal(
    url,
    '/vehicles?location=Mumbai&startDate=2026-12-20&endDate=2026-12-24&category=suv'
  );

  const parsed = parseVehicleFilterSearchParams(url.split('?')[1]);
  assert.deepEqual(parsed, {
    location: 'Mumbai',
    startDate: '2026-12-20',
    endDate: '2026-12-24',
    category: 'suv',
  });
});

test('filterCatalogVehicles filters by location, category, search query, and rate range', () => {
  const sample = [
    {
      id: '1',
      make: 'Toyota',
      model: 'Camry',
      dailyRate: 4000,
      category: 'sedan',
      type: 'car',
      location: 'Mumbai, Maharashtra',
      available: true,
    },
    {
      id: '2',
      make: 'Honda',
      model: 'CR-V',
      dailyRate: 5500,
      category: 'suv',
      type: 'car',
      location: 'Delhi, NCR',
      available: true,
    },
  ];

  assert.equal(
    filterCatalogVehicles(sample, { location: 'Mumbai', available: true }).length,
    1
  );
  assert.equal(
    filterCatalogVehicles(sample, { category: 'suv', priceMin: 5000 }).length,
    1
  );
  assert.equal(
    filterCatalogVehicles(sample, { searchQuery: 'camry' })[0].id,
    '1'
  );
});

test('normalizeCatalogVehicleId maps legacy veh-1..veh-5 IDs to deterministic UUIDs and validates UUIDs', () => {
  assert.equal(
    normalizeCatalogVehicleId('veh-4'),
    '00000000-0000-4000-8000-000000000104'
  );
  assert.equal(
    normalizeCatalogVehicleId(' VEH-1 '),
    '00000000-0000-4000-8000-000000000101'
  );
  const realUuid = '00000000-0000-4000-8000-000000000104';
  assert.equal(normalizeCatalogVehicleId(realUuid), realUuid);
  assert.equal(isValidUuid(realUuid), true);
  assert.equal(isValidUuid('veh-4'), false);
  assert.equal(isValidUuid(null), false);
});

test('calculateBookingCost computes days, total price, same-day minimum, and validation errors', () => {
  const multiDay = calculateBookingCost('2026-12-20', '2026-12-23', 2500);
  assert.deepEqual(multiDay, {
    days: 3,
    dailyRate: 2500,
    totalPrice: 7500,
    isValidRange: true,
    errorMessage: null,
  });

  const sameDay = calculateBookingCost('2026-12-20', '2026-12-20', 3000);
  assert.deepEqual(sameDay, {
    days: 1,
    dailyRate: 3000,
    totalPrice: 3000,
    isValidRange: true,
    errorMessage: null,
  });

  const invalidOrder = calculateBookingCost('2026-12-24', '2026-12-20', 2500);
  assert.equal(invalidOrder.isValidRange, false);
  assert.equal(invalidOrder.days, 0);
  assert.ok(invalidOrder.errorMessage);
});

test('deriveVehicleSpecs returns accurate fuel, transmission, seats, and doors by category and type', () => {
  assert.deepEqual(deriveVehicleSpecs({ category: 'electric', type: 'car' }), {
    fuelType: 'Electric',
    transmission: 'Automatic',
    seats: '5',
    doors: '4',
  });
  assert.deepEqual(deriveVehicleSpecs({ category: 'compact', type: 'car' }), {
    fuelType: 'Petrol',
    transmission: 'Manual',
    seats: '5',
    doors: '4',
  });
  assert.deepEqual(deriveVehicleSpecs({ category: 'minivan', type: 'car' }), {
    fuelType: 'Petrol',
    transmission: 'Automatic',
    seats: '7',
    doors: '4',
  });
  assert.deepEqual(deriveVehicleSpecs({ category: 'cruiser', type: 'bike' }), {
    fuelType: 'Petrol',
    transmission: 'Manual',
    seats: '2',
    doors: 'N/A',
  });
});

