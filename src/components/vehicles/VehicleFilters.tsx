import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router-dom';
import { Search, Filter, MapPin, X } from 'lucide-react';
import Input from '../ui/Input';
import Button from '../ui/Button';
import Card from '../ui/Card';
import { useVehicleStore } from '../../store/vehicleStore';
import type { CategoryType } from '../../types';

interface FiltersFormData {
  searchQuery: string;
  location: string;
  category: CategoryType | '';
  priceMin: string;
  priceMax: string;
  type: 'car' | 'bike' | 'all' | '';
  availability: 'available' | 'all' | 'unavailable';
}

function getAvailabilityValue(
  available: boolean | undefined
): FiltersFormData['availability'] {
  if (available === undefined) return 'all';
  return available ? 'available' : 'unavailable';
}

const VehicleFilters: React.FC = () => {
  const { filters, setFilters, clearFilters } = useVehicleStore();
  const [, setSearchParams] = useSearchParams();

  const { register, handleSubmit, reset } = useForm<FiltersFormData>({
    defaultValues: {
      searchQuery: filters.searchQuery || '',
      location: filters.location || '',
      category: filters.category || '',
      priceMin: filters.priceMin?.toString() || '',
      priceMax: filters.priceMax?.toString() || '',
      type: filters.type || '',
      availability: getAvailabilityValue(filters.available),
    },
  });

  useEffect(() => {
    reset({
      searchQuery: filters.searchQuery || '',
      location: filters.location || '',
      category: filters.category || '',
      priceMin: filters.priceMin?.toString() || '',
      priceMax: filters.priceMax?.toString() || '',
      type: filters.type || '',
      availability: getAvailabilityValue(filters.available),
    });
  }, [filters, reset]);

  const hasActiveFilters = Boolean(
    filters.searchQuery ||
      filters.location ||
      filters.category ||
      filters.priceMin !== undefined ||
      filters.priceMax !== undefined ||
      filters.available !== true ||
      (filters.type && filters.type !== 'all')
  );

  const onSubmit = (data: FiltersFormData) => {
    const newFilters = {
      searchQuery: data.searchQuery.trim() || undefined,
      location: data.location.trim() || undefined,
      category: (data.category || undefined) as CategoryType | undefined,
      priceMin: data.priceMin ? parseInt(data.priceMin, 10) : undefined,
      priceMax: data.priceMax ? parseInt(data.priceMax, 10) : undefined,
      available:
        data.availability === 'all'
          ? undefined
          : data.availability === 'available',
      type: data.type === '' ? undefined : data.type,
    };

    const nextParams = new URLSearchParams();
    if (newFilters.location) nextParams.set('location', newFilters.location);
    if (newFilters.category) nextParams.set('category', newFilters.category);
    if (newFilters.type && newFilters.type !== 'all') {
      nextParams.set('type', newFilters.type);
    }
    setSearchParams(nextParams, { replace: true });
    setFilters(newFilters);
  };

  const handleClearFilters = () => {
    setSearchParams({}, { replace: true });
    clearFilters();
    reset({
      searchQuery: '',
      location: '',
      category: '',
      priceMin: '',
      priceMax: '',
      type: '',
      availability: 'available',
    });
  };

  return (
    <Card className="p-5 sticky top-20">
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-secondary-200">
        <h2 className="text-sm font-bold uppercase tracking-wider text-secondary-900 flex items-center">
          <Filter size={16} className="mr-2 text-primary-600" />
          Filters
        </h2>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={handleClearFilters}
            className="text-xs font-semibold uppercase tracking-wider text-primary-600 hover:text-primary-700 flex items-center"
          >
            <X size={14} className="mr-1" />
            Clear
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <Input
            placeholder="Search by make or model"
            leftIcon={<Search size={16} />}
            {...register('searchQuery')}
            fullWidth
          />
        </div>

        <div>
          <Input
            placeholder="Location"
            leftIcon={<MapPin size={16} />}
            {...register('location')}
            fullWidth
          />
        </div>

        <div>
          <label
            htmlFor="filter-availability"
            className="block text-xs font-semibold uppercase tracking-wider text-secondary-600 mb-1.5"
          >
            Availability
          </label>
          <select
            id="filter-availability"
            className="w-full rounded-sm border border-secondary-300 py-2.5 px-3 bg-white text-sm text-secondary-900 focus:outline-none focus:border-secondary-900 focus:ring-1 focus:ring-primary-600"
            {...register('availability')}
          >
            <option value="available">Available Now</option>
            <option value="all">All Live Fleet</option>
            <option value="unavailable">Currently Unavailable</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-type"
            className="block text-xs font-semibold uppercase tracking-wider text-secondary-600 mb-1.5"
          >
            Vehicle Type
          </label>
          <select
            id="filter-type"
            className="w-full rounded-sm border border-secondary-300 py-2.5 px-3 bg-white text-sm text-secondary-900 focus:outline-none focus:border-secondary-900 focus:ring-1 focus:ring-primary-600"
            {...register('type')}
          >
            <option value="">All Types</option>
            <option value="car">Car</option>
            <option value="bike">Bike</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-category"
            className="block text-xs font-semibold uppercase tracking-wider text-secondary-600 mb-1.5"
          >
            Vehicle Category
          </label>
          <select
            id="filter-category"
            className="w-full rounded-sm border border-secondary-300 py-2.5 px-3 bg-white text-sm text-secondary-900 focus:outline-none focus:border-secondary-900 focus:ring-1 focus:ring-primary-600"
            {...register('category')}
          >
            <option value="">All Categories</option>
            <option value="sedan">Sedan</option>
            <option value="suv">SUV</option>
            <option value="luxury">Luxury</option>
            <option value="compact">Compact</option>
            <option value="pickup">Pickup</option>
            <option value="minivan">Minivan</option>
            <option value="convertible">Convertible</option>
            <option value="electric">Electric</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-secondary-600 mb-1.5">
            Price Range (per day)
          </label>
          <div className="grid grid-cols-2 gap-2">
            <Input
              placeholder="Min"
              type="number"
              min="0"
              {...register('priceMin')}
            />
            <Input
              placeholder="Max"
              type="number"
              min="0"
              {...register('priceMax')}
            />
          </div>
        </div>

        <Button type="submit" fullWidth>
          Apply Filters
        </Button>
      </form>
    </Card>
  );
};

export default VehicleFilters;
