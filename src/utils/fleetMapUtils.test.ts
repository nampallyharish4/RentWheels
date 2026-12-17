import test from 'node:test';
import assert from 'node:assert/strict';
import type { Vehicle } from '../types';
import {
  computeMapBounds,
  distributeVehicleCoordinates,
  getUniqueUnresolvedLocations,
  isMapsQuotaError,
  normalizeLocationKey,
  summarizeFleetMapStatus,
  type ResolvedLocation,
} from './fleetMapUtils';

function makeVehicle(overrides: Partial<Vehicle> = {}): Vehicle {
  return {
    id: 'veh-1',
    make: 'Toyota',
    model: 'Camry',
    year: 2023,
    dailyRate: 4000,
    type: 'car',
    category: 'sedan',
    description: 'Sedan',
    imageUrl: '/images/vehicles/toyota-camry.jpg',
    available: true,
    ownerId: 'owner-1',
    location: 'Mumbai, Maharashtra',
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
    ...overrides,
  };
}

test('normalizeLocationKey trims and collapses whitespace case-insensitively', () => {
  assert.equal(
    normalizeLocationKey('  Mumbai,   Maharashtra '),
    'mumbai, maharashtra'
  );
});

test('getUniqueUnresolvedLocations deduplicates and skips cached/failed queries', () => {
  const cache: Record<string, ResolvedLocation | null> = {
    'mumbai, maharashtra': {
      query: 'Mumbai, Maharashtra',
      normalizedKey: 'mumbai, maharashtra',
      lat: 19.076,
      lng: 72.8777,
    },
  };
  const failed = { 'delhi, ncr': true };

  const pending = getUniqueUnresolvedLocations(
    [
      'Mumbai, Maharashtra',
      'Chennai, Tamil Nadu',
      '  chennai,   tamil nadu ',
      'Delhi, NCR',
      'Pune, Maharashtra',
      '',
    ],
    cache,
    failed
  );

  assert.deepEqual(pending, ['Chennai, Tamil Nadu', 'Pune, Maharashtra']);
});

test('distributeVehicleCoordinates keeps singletons exact and separates colocated vehicles', () => {
  const vehicles = [
    makeVehicle({ id: 'v1', location: 'Mumbai, Maharashtra' }),
    makeVehicle({ id: 'v2', location: 'Mumbai, Maharashtra', available: false }),
    makeVehicle({ id: 'v3', location: 'Pune, Maharashtra' }),
  ];

  const cache: Record<string, ResolvedLocation | null> = {
    'mumbai, maharashtra': {
      query: 'Mumbai, Maharashtra',
      normalizedKey: 'mumbai, maharashtra',
      lat: 19.076,
      lng: 72.8777,
      formattedAddress: 'Mumbai, Maharashtra, India',
    },
    'pune, maharashtra': {
      query: 'Pune, Maharashtra',
      normalizedKey: 'pune, maharashtra',
      lat: 18.5204,
      lng: 73.8567,
      formattedAddress: 'Pune, Maharashtra, India',
    },
  };

  const pins = distributeVehicleCoordinates(vehicles, cache);
  assert.equal(pins.length, 3);

  const punePin = pins.find((p) => p.vehicle.id === 'v3');
  assert.ok(punePin);
  assert.equal(punePin.isClusteredOffset, false);
  assert.deepEqual(punePin.position, { lat: 18.5204, lng: 73.8567 });

  const mumbaiPins = pins.filter((p) => p.vehicle.id !== 'v3');
  assert.equal(mumbaiPins.length, 2);
  assert.ok(mumbaiPins.every((p) => p.isClusteredOffset));
  assert.notDeepEqual(mumbaiPins[0].position, mumbaiPins[1].position);
});

test('computeMapBounds returns null when empty and spans points otherwise', () => {
  assert.equal(computeMapBounds([]), null);
  const bounds = computeMapBounds([
    { lat: 19.076, lng: 72.8777 },
    { lat: 28.6139, lng: 77.209 },
    { lat: 13.0827, lng: 80.2707 },
  ]);
  assert.deepEqual(bounds, {
    north: 28.6139,
    south: 13.0827,
    east: 80.2707,
    west: 72.8777,
  });
});

test('summarizeFleetMapStatus counts availability and unique pickup hubs', () => {
  const summary = summarizeFleetMapStatus(
    [
      makeVehicle({ id: '1', available: true, location: 'Mumbai, Maharashtra' }),
      makeVehicle({ id: '2', available: false, location: 'mumbai,  maharashtra' }),
      makeVehicle({ id: '3', available: true, location: 'Pune, Maharashtra' }),
    ],
    3
  );

  assert.deepEqual(summary, {
    totalVehicles: 3,
    availableCount: 2,
    unavailableCount: 1,
    uniqueLocationsCount: 2,
    mappedCount: 3,
  });
});

test('isMapsQuotaError detects quota strings without false positives', () => {
  assert.equal(isMapsQuotaError(new Error('429 RESOURCE_EXHAUSTED')), true);
  assert.equal(isMapsQuotaError('Google Maps API error: OverQuotaMapError'), true);
  assert.equal(isMapsQuotaError('OVER_QUERY_LIMIT'), true);
  assert.equal(isMapsQuotaError(new Error('Zero results found')), false);
  assert.equal(isMapsQuotaError(null), false);
});
