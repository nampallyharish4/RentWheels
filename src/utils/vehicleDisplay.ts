import type { CategoryType } from '../types';

export type FleetStatusBadge = 'ELECTRIC' | 'NEW' | 'AVAILABLE' | 'UNAVAILABLE';

export interface VehicleBadgeInput {
  available: boolean;
  category?: string;
  year?: number;
}

export interface VehicleSubtitleInput {
  category?: string;
  type?: 'car' | 'bike' | string;
}

export interface VehicleFilterQueryParams {
  location?: string;
  category?: CategoryType;
  type?: 'car' | 'bike' | 'all';
  startDate?: string;
  endDate?: string;
}

const VALID_CATEGORIES = new Set<CategoryType>([
  'sedan',
  'suv',
  'luxury',
  'compact',
  'pickup',
  'minivan',
  'convertible',
  'electric',
]);

export const LEGACY_CATALOG_VEHICLE_ID_MAP: Record<string, string> = {
  'veh-1': '00000000-0000-4000-8000-000000000101',
  'veh-2': '00000000-0000-4000-8000-000000000102',
  'veh-3': '00000000-0000-4000-8000-000000000103',
  'veh-4': '00000000-0000-4000-8000-000000000104',
  'veh-5': '00000000-0000-4000-8000-000000000105',
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function normalizeCatalogVehicleId(id: string): string {
  const trimmed = id.trim();
  const mapped = LEGACY_CATALOG_VEHICLE_ID_MAP[trimmed.toLowerCase()];
  return mapped ?? trimmed;
}

export function isValidUuid(id: string | null | undefined): boolean {
  if (!id) return false;
  return UUID_REGEX.test(id.trim());
}

export function getVehicleStatusBadge(
  vehicle: VehicleBadgeInput
): FleetStatusBadge {
  if (!vehicle.available) {
    return 'UNAVAILABLE';
  }
  if ((vehicle.category || '').toLowerCase() === 'electric') {
    return 'ELECTRIC';
  }
  if ((vehicle.year ?? 0) >= 2023) {
    return 'NEW';
  }
  return 'AVAILABLE';
}

export function formatVehicleSubtitle(vehicle: VehicleSubtitleInput): string {
  const rawCategory = (vehicle.category || 'sedan').trim().toLowerCase();
  const categoryLabel =
    rawCategory === 'suv'
      ? 'SUV'
      : rawCategory.charAt(0).toUpperCase() + rawCategory.slice(1);

  if (vehicle.type === 'bike') {
    return `${categoryLabel} · Manual · 2 Seats`;
  }

  const transmission =
    rawCategory === 'compact' || rawCategory === 'hatchback'
      ? 'Manual'
      : 'Automatic';

  const seats =
    rawCategory === 'minivan'
      ? '7 Seats'
      : rawCategory === 'convertible' || rawCategory === 'coupe'
        ? '4 Seats'
        : '5 Seats';

  return `${categoryLabel} · ${transmission} · ${seats}`;
}

export function formatDailyRate(dailyRate: number): string {
  const safeRate = Number.isFinite(dailyRate) ? Math.max(0, Math.round(dailyRate)) : 0;
  return `₹${safeRate.toLocaleString('en-IN')}`;
}

export function buildVehiclesSearchUrl(params: {
  location?: string;
  startDate?: string;
  endDate?: string;
  category?: string;
  type?: string;
}): string {
  const searchParams = new URLSearchParams();

  const location = params.location?.trim();
  if (location) searchParams.set('location', location);
  if (params.startDate?.trim()) searchParams.set('startDate', params.startDate.trim());
  if (params.endDate?.trim()) searchParams.set('endDate', params.endDate.trim());
  if (params.category?.trim()) searchParams.set('category', params.category.trim().toLowerCase());
  if (params.type?.trim()) searchParams.set('type', params.type.trim().toLowerCase());

  const qs = searchParams.toString();
  return qs ? `/vehicles?${qs}` : '/vehicles';
}

export function parseVehicleFilterSearchParams(
  search: string
): VehicleFilterQueryParams {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const result: VehicleFilterQueryParams = {};

  const location = params.get('location')?.trim();
  if (location) result.location = location;

  const categoryRaw = params.get('category')?.trim().toLowerCase() as CategoryType | undefined;
  if (categoryRaw && VALID_CATEGORIES.has(categoryRaw)) {
    result.category = categoryRaw;
  }

  const typeRaw = params.get('type')?.trim().toLowerCase();
  if (typeRaw === 'car' || typeRaw === 'bike' || typeRaw === 'all') {
    result.type = typeRaw;
  }

  const startDate = params.get('startDate')?.trim();
  if (startDate) result.startDate = startDate;

  const endDate = params.get('endDate')?.trim();
  if (endDate) result.endDate = endDate;

  return result;
}

export interface CatalogFilterCriteria {
  category?: CategoryType;
  priceMin?: number;
  priceMax?: number;
  location?: string;
  searchQuery?: string;
  available?: boolean;
  type?: 'car' | 'bike' | 'all';
}

export function filterCatalogVehicles<
  T extends {
    make: string;
    model: string;
    dailyRate: number;
    category: string;
    type: string;
    location: string;
    available: boolean;
  },
>(vehicles: T[], filters: CatalogFilterCriteria = {}): T[] {
  return vehicles.filter((v) => {
    if (filters.available !== undefined && v.available !== filters.available) {
      return false;
    }
    if (
      filters.category &&
      v.category.toLowerCase() !== filters.category.toLowerCase()
    ) {
      return false;
    }
    if (filters.type && filters.type !== 'all' && v.type !== filters.type) {
      return false;
    }
    if (
      filters.location &&
      !v.location.toLowerCase().includes(filters.location.trim().toLowerCase())
    ) {
      return false;
    }
    if (filters.priceMin !== undefined && v.dailyRate < filters.priceMin) {
      return false;
    }
    if (filters.priceMax !== undefined && v.dailyRate > filters.priceMax) {
      return false;
    }
    if (filters.searchQuery) {
      const q = filters.searchQuery.trim().toLowerCase();
      if (
        !v.make.toLowerCase().includes(q) &&
        !v.model.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });
}

export interface BookingCostSummary {
  days: number;
  dailyRate: number;
  totalPrice: number;
  isValidRange: boolean;
  errorMessage: string | null;
}

export function calculateBookingCost(
  startDate: string,
  endDate: string,
  dailyRate: number
): BookingCostSummary {
  const safeRate = Number.isFinite(dailyRate) ? Math.max(0, dailyRate) : 0;
  if (!startDate || !endDate) {
    return {
      days: 0,
      dailyRate: safeRate,
      totalPrice: 0,
      isValidRange: false,
      errorMessage: 'Please select both pick-up and drop-off dates.',
    };
  }

  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return {
      days: 0,
      dailyRate: safeRate,
      totalPrice: 0,
      isValidRange: false,
      errorMessage: 'Please enter valid calendar dates.',
    };
  }

  const diffDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return {
      days: 0,
      dailyRate: safeRate,
      totalPrice: 0,
      isValidRange: false,
      errorMessage: 'Drop-off date must be on or after the pick-up date.',
    };
  }

  const billedDays = Math.max(1, diffDays);
  return {
    days: billedDays,
    dailyRate: safeRate,
    totalPrice: billedDays * safeRate,
    isValidRange: true,
    errorMessage: null,
  };
}

export interface DerivedVehicleSpecs {
  fuelType: string;
  transmission: string;
  seats: string;
  doors: string;
}

export function deriveVehicleSpecs(vehicle: {
  category?: string;
  type?: 'car' | 'bike' | string;
}): DerivedVehicleSpecs {
  const rawCategory = (vehicle.category || 'sedan').trim().toLowerCase();
  if (vehicle.type === 'bike') {
    return {
      fuelType: rawCategory === 'electric' ? 'Electric' : 'Petrol',
      transmission: 'Manual',
      seats: '2',
      doors: 'N/A',
    };
  }

  return {
    fuelType: rawCategory === 'electric' ? 'Electric' : 'Petrol',
    transmission:
      rawCategory === 'compact' || rawCategory === 'hatchback'
        ? 'Manual'
        : 'Automatic',
    seats:
      rawCategory === 'minivan'
        ? '7'
        : rawCategory === 'convertible' || rawCategory === 'coupe'
          ? '4'
          : '5',
    doors: rawCategory === 'convertible' || rawCategory === 'coupe' ? '2' : '4',
  };
}
