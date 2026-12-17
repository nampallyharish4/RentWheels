import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Car, Calendar, LayoutGrid, Map as MapIcon } from 'lucide-react';
import VehicleCard from '../components/vehicles/VehicleCard';
import VehicleFilters from '../components/vehicles/VehicleFilters';
import VehicleFleetMap from '../components/vehicles/VehicleFleetMap';
import { useVehicleStore } from '../store/vehicleStore';
import { supabase } from '../lib/supabase';
import { parseVehicleFilterSearchParams } from '../utils/vehicleDisplay';
import type { Vehicle } from '../types';

const VehiclesPage: React.FC = () => {
  const { vehicles, filters, setFilters, clearFilters, fetchVehicles, isLoading, error } =
    useVehicleStore();
  const [searchParams] = useSearchParams();

  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(
    null
  );
  const [hoveredVehicleId, setHoveredVehicleId] = useState<string | null>(null);
  const [showMap, setShowMap] = useState(true);
  const mapSectionRef = useRef<HTMLDivElement>(null);

  const searchKey = searchParams.toString();
  const queryFilters = parseVehicleFilterSearchParams(searchKey);

  useEffect(() => {
    const parsed = parseVehicleFilterSearchParams(searchKey);
    if (parsed.location || parsed.category || parsed.type) {
      setFilters({
        available: true,
        location: parsed.location,
        category: parsed.category,
        type: parsed.type,
      });
    } else {
      clearFilters();
    }
  }, [searchKey, setFilters, clearFilters]);

  // Live Supabase fleet availability updates while viewing /vehicles
  useEffect(() => {
    const client = supabase as unknown as {
      channel?: typeof supabase.channel;
      removeChannel?: typeof supabase.removeChannel;
    };

    const channel =
      typeof client.channel === 'function'
        ? client
            .channel('vehicles-live-availability')
            .on(
              'postgres_changes',
              { event: '*', schema: 'public', table: 'vehicles' },
              () => {
                void fetchVehicles();
              }
            )
            .subscribe()
        : null;

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void fetchVehicles();
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      if (channel && typeof client.removeChannel === 'function') {
        void client.removeChannel(channel);
      }
    };
  }, [fetchVehicles]);

  // Clear stale selection if filters remove the selected vehicle
  useEffect(() => {
    if (
      selectedVehicleId &&
      !vehicles.some((v) => v.id === selectedVehicleId)
    ) {
      setSelectedVehicleId(null);
    }
  }, [vehicles, selectedVehicleId]);

  const availabilityView: 'available' | 'all' =
    filters.available === undefined ? 'all' : 'available';

  const handleAvailabilityViewChange = useCallback(
    (mode: 'available' | 'all') => {
      setFilters({
        available: mode === 'available' ? true : undefined,
      });
    },
    [setFilters]
  );

  const handleFocusVehicleOnMap = useCallback((vehicle: Vehicle) => {
    setShowMap(true);
    setSelectedVehicleId(vehicle.id);
    mapSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
    });
  }, []);

  return (
    <div className="bg-[#F7F7F8] min-h-screen py-10">
      <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 pb-6 border-b border-secondary-200 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-600 mb-1.5">
              RentWheels Fleet
            </p>
            <h1 className="font-display text-3xl md:text-4xl font-bold uppercase tracking-tight text-secondary-900">
              Available Vehicles
            </h1>
            <p className="text-sm text-secondary-600 mt-1">
              Browse verified cars and bikes ready for immediate booking.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {(queryFilters.startDate || queryFilters.endDate) && (
              <div className="inline-flex items-center gap-2 px-3 py-2 bg-white border border-secondary-200 rounded-sm text-xs font-semibold text-secondary-800">
                <Calendar size={14} className="text-primary-600" />
                <span>
                  Dates: {queryFilters.startDate || 'Flexible'} —{' '}
                  {queryFilters.endDate || 'Flexible'}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowMap((prev) => !prev)}
              aria-pressed={showMap}
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-secondary-300 rounded-sm text-xs font-bold uppercase tracking-wider text-secondary-900 hover:border-secondary-900 transition-colors"
            >
              {showMap ? (
                <>
                  <LayoutGrid size={14} className="text-primary-600" />
                  Hide Map
                </>
              ) : (
                <>
                  <MapIcon size={14} className="text-primary-600" />
                  Show Pickup Map
                </>
              )}
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-start gap-8">
          <div className="w-full md:w-1/4">
            <VehicleFilters />
          </div>

          <div className="w-full md:w-3/4">
            {showMap && (
              <div ref={mapSectionRef}>
                <VehicleFleetMap
                  vehicles={vehicles}
                  selectedVehicleId={selectedVehicleId}
                  hoveredVehicleId={hoveredVehicleId}
                  onSelectVehicle={setSelectedVehicleId}
                  onHoverVehicle={setHoveredVehicleId}
                  availabilityView={availabilityView}
                  onAvailabilityViewChange={handleAvailabilityViewChange}
                />
              </div>
            )}

            {isLoading ? (
              <div className="flex justify-center items-center py-20">
                <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-primary-600" />
              </div>
            ) : error ? (
              <div className="bg-red-50 border border-red-200 rounded-sm p-6 text-center">
                <p className="text-sm font-medium text-red-700">
                  Error loading vehicles: {error}
                </p>
              </div>
            ) : vehicles.length === 0 ? (
              <div className="bg-white border border-secondary-200 rounded-sm p-10 text-center">
                <Car size={44} className="mx-auto text-secondary-300 mb-4" />
                <h2 className="text-lg font-bold text-secondary-900 mb-2">
                  No Vehicles Found
                </h2>
                <p className="text-sm text-secondary-600 max-w-md mx-auto">
                  We couldn&apos;t find any vehicles matching your search
                  criteria. Try adjusting your filters or clearing your search.
                </p>
              </div>
            ) : (
              <>
                <p className="text-xs font-semibold uppercase tracking-wider text-secondary-500 mb-5">
                  {vehicles.length}{' '}
                  {vehicles.length === 1 ? 'vehicle' : 'vehicles'}{' '}
                  {availabilityView === 'available' ? 'available' : 'listed'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                  {vehicles.map((vehicle) => (
                    <VehicleCard
                      key={vehicle.id}
                      vehicle={vehicle}
                      isSelected={selectedVehicleId === vehicle.id}
                      onFocusMap={handleFocusVehicleOnMap}
                      onHoverChange={(hovered) =>
                        setHoveredVehicleId(hovered ? vehicle.id : null)
                      }
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default VehiclesPage;
