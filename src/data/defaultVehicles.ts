import type { Vehicle, CategoryType } from '../types';

export const DEMO_OWNER_IDS = {
  primary: '00000000-0000-4000-8000-000000000001',
  partner: '00000000-0000-4000-8000-000000000002',
} as const;

export const DEFAULT_CATALOG_VEHICLES: Vehicle[] = [
  {
    id: '00000000-0000-4000-8000-000000000101',
    make: 'Toyota',
    model: 'Camry',
    year: 2022,
    dailyRate: 4000,
    category: 'sedan',
    type: 'car',
    description:
      'Comfortable and fuel-efficient midsize sedan ideal for city commutes and highway road trips.',
    imageUrl: '/images/vehicles/toyota-camry.jpg',
    available: true,
    ownerId: DEMO_OWNER_IDS.primary,
    location: 'Mumbai, Maharashtra',
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
  },
  {
    id: '00000000-0000-4000-8000-000000000102',
    make: 'Honda',
    model: 'CR-V',
    year: 2021,
    dailyRate: 5500,
    category: 'suv',
    type: 'car',
    description:
      'Spacious SUV with generous cargo room and smooth handling for family trips.',
    imageUrl: '/images/vehicles/honda-crv.jpg',
    available: true,
    ownerId: DEMO_OWNER_IDS.primary,
    location: 'Delhi, NCR',
    createdAt: '2025-01-02T00:00:00.000Z',
    updatedAt: '2025-01-02T00:00:00.000Z',
  },
  {
    id: '00000000-0000-4000-8000-000000000103',
    make: 'Ford',
    model: 'Mustang',
    year: 2023,
    dailyRate: 8000,
    category: 'luxury',
    type: 'car',
    description:
      'Iconic performance coupe delivering an exhilarating driving experience.',
    imageUrl: '/images/vehicles/ford-mustang.jpg',
    available: true,
    ownerId: DEMO_OWNER_IDS.partner,
    location: 'Bangalore, Karnataka',
    createdAt: '2025-01-03T00:00:00.000Z',
    updatedAt: '2025-01-03T00:00:00.000Z',
  },
  {
    id: '00000000-0000-4000-8000-000000000104',
    make: 'Maruti Suzuki',
    model: 'Swift',
    year: 2022,
    dailyRate: 3000,
    category: 'compact',
    type: 'car',
    description:
      'Agile hatchback perfect for navigating busy city streets with ease.',
    imageUrl: '/images/vehicles/suzuki-swift.jpg',
    available: true,
    ownerId: DEMO_OWNER_IDS.partner,
    location: 'Chennai, Tamil Nadu',
    createdAt: '2025-01-04T00:00:00.000Z',
    updatedAt: '2025-01-04T00:00:00.000Z',
  },
  {
    id: '00000000-0000-4000-8000-000000000105',
    make: 'Mahindra',
    model: 'Thar',
    year: 2023,
    dailyRate: 6000,
    category: 'suv',
    type: 'car',
    description:
      'Rugged 4x4 adventure SUV built for weekend getaways and off-road trails.',
    imageUrl: '/images/vehicles/mahindra-thar.jpg',
    available: true,
    ownerId: DEMO_OWNER_IDS.primary,
    location: 'Pune, Maharashtra',
    createdAt: '2025-01-05T00:00:00.000Z',
    updatedAt: '2025-01-05T00:00:00.000Z',
  },
];

export interface CatalogFilterCriteria {
  category?: CategoryType;
  priceMin?: number;
  priceMax?: number;
  location?: string;
  searchQuery?: string;
  available?: boolean;
  type?: 'car' | 'bike' | 'all';
}

export function filterCatalogVehicles(
  vehicles: Vehicle[],
  filters: CatalogFilterCriteria = {}
): Vehicle[] {
  return vehicles.filter((v) => {
    if (filters.available !== undefined && v.available !== filters.available) {
      return false;
    }
    if (filters.category && v.category.toLowerCase() !== filters.category.toLowerCase()) {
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
