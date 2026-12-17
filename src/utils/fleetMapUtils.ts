import type { Vehicle } from '../types';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface ResolvedLocation {
  query: string;
  normalizedKey: string;
  lat: number;
  lng: number;
  formattedAddress?: string;
  displayName?: string;
}

export interface MappedVehiclePin {
  vehicle: Vehicle;
  position: LatLngPoint;
  resolvedAddress: string;
  isClusteredOffset: boolean;
  zIndex: number;
}

export interface MapBoundsLiteral {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface FleetMapSummary {
  totalVehicles: number;
  availableCount: number;
  unavailableCount: number;
  uniqueLocationsCount: number;
  mappedCount: number;
}

export function normalizeLocationKey(location: string): string {
  return location.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function getUniqueUnresolvedLocations(
  locations: string[],
  resolvedCache: Record<string, ResolvedLocation | null>,
  failedKeys: Record<string, boolean>
): string[] {
  const seen: Record<string, boolean> = {};
  const pending: string[] = [];

  for (const raw of locations) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = normalizeLocationKey(trimmed);
    if (seen[key]) continue;
    seen[key] = true;

    if (
      Object.prototype.hasOwnProperty.call(resolvedCache, key) ||
      failedKeys[key]
    ) {
      continue;
    }
    pending.push(trimmed);
  }

  return pending;
}

export function distributeVehicleCoordinates(
  vehicles: Vehicle[],
  resolvedCache: Record<string, ResolvedLocation | null>
): MappedVehiclePin[] {
  const groupedByKey: Record<string, Vehicle[]> = {};

  for (const vehicle of vehicles) {
    const key = normalizeLocationKey(vehicle.location || '');
    if (!key) continue;
    const resolved = resolvedCache[key];
    if (!resolved) continue;
    if (!groupedByKey[key]) {
      groupedByKey[key] = [];
    }
    groupedByKey[key].push(vehicle);
  }

  const rawPins: MappedVehiclePin[] = [];

  for (const key of Object.keys(groupedByKey)) {
    const group = groupedByKey[key];
    const base = resolvedCache[key];
    if (!base) continue;

    const count = group.length;
    group.forEach((vehicle, index) => {
      if (count === 1) {
        rawPins.push({
          vehicle,
          position: { lat: base.lat, lng: base.lng },
          resolvedAddress: base.formattedAddress || vehicle.location,
          isClusteredOffset: false,
          zIndex: 0,
        });
        return;
      }

      // Arrange co-located vehicles in a small readable ring (~400m radius)
      const angle = (2 * Math.PI * index) / count;
      const radiusLat = 0.0038;
      const cosLat = Math.max(0.25, Math.cos((base.lat * Math.PI) / 180));
      const radiusLng = radiusLat / cosLat;

      rawPins.push({
        vehicle,
        position: {
          lat: Number((base.lat + Math.sin(angle) * radiusLat).toFixed(6)),
          lng: Number((base.lng + Math.cos(angle) * radiusLng).toFixed(6)),
        },
        resolvedAddress: base.formattedAddress || vehicle.location,
        isClusteredOffset: true,
        zIndex: 0,
      });
    });
  }

  // Sort southern pins higher so overlapping markers layer naturally
  rawPins.sort((a, b) => b.position.lat - a.position.lat);

  return rawPins.map((pin, idx) => ({
    ...pin,
    zIndex: idx + 1,
  }));
}

export function computeMapBounds(
  points: LatLngPoint[]
): MapBoundsLiteral | null {
  if (points.length === 0) return null;

  let north = -90;
  let south = 90;
  let east = -180;
  let west = 180;

  for (const pt of points) {
    if (pt.lat > north) north = pt.lat;
    if (pt.lat < south) south = pt.lat;
    if (pt.lng > east) east = pt.lng;
    if (pt.lng < west) west = pt.lng;
  }

  return { north, south, east, west };
}

export function summarizeFleetMapStatus(
  vehicles: Vehicle[],
  mappedCount: number
): FleetMapSummary {
  const uniqueLocations: Record<string, boolean> = {};
  let availableCount = 0;
  let unavailableCount = 0;

  for (const vehicle of vehicles) {
    if (vehicle.available) {
      availableCount += 1;
    } else {
      unavailableCount += 1;
    }
    const key = normalizeLocationKey(vehicle.location || '');
    if (key) {
      uniqueLocations[key] = true;
    }
  }

  return {
    totalVehicles: vehicles.length,
    availableCount,
    unavailableCount,
    uniqueLocationsCount: Object.keys(uniqueLocations).length,
    mappedCount,
  };
}

export function isMapsQuotaError(error: unknown): boolean {
  const msg =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === 'string'
        ? error
        : JSON.stringify(error ?? '');

  const normalized = msg.toUpperCase();
  return (
    normalized.includes('OVERQUOTAMAPERROR') ||
    normalized.includes('QUOTAEXCEEDEDERROR') ||
    normalized.includes('RESOURCE_EXHAUSTED') ||
    normalized.includes('OVER_QUERY_LIMIT') ||
    /\b429\b/.test(normalized)
  );
}
