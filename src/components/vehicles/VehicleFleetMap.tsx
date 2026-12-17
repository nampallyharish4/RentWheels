import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Link } from 'react-router-dom';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  ArrowUpRight,
  Compass,
  Loader2,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import type { Vehicle } from '../../types';
import VehicleImage from './VehicleImage';
import {
  computeMapBounds,
  distributeVehicleCoordinates,
  getUniqueUnresolvedLocations,
  isMapsQuotaError,
  normalizeLocationKey,
  summarizeFleetMapStatus,
  type MappedVehiclePin,
  type ResolvedLocation,
} from '../../utils/fleetMapUtils';
import {
  formatDailyRate,
  formatVehicleSubtitle,
  getVehicleStatusBadge,
} from '../../utils/vehicleDisplay';

interface VehicleFleetMapProps {
  vehicles: Vehicle[];
  selectedVehicleId: string | null;
  hoveredVehicleId: string | null;
  onSelectVehicle: (vehicleId: string | null) => void;
  onHoverVehicle: (vehicleId: string | null) => void;
  availabilityView: 'available' | 'all';
  onAvailabilityViewChange: (mode: 'available' | 'all') => void;
}

const DEFAULT_INDIA_CENTER = { lat: 20.5937, lng: 78.9629 };
const DEFAULT_INDIA_ZOOM = 5;
const ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];

const FleetMapContent: React.FC<VehicleFleetMapProps> = ({
  vehicles,
  selectedVehicleId,
  hoveredVehicleId,
  onSelectVehicle,
  onHoverVehicle,
  availabilityView,
  onAvailabilityViewChange,
}) => {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const apiStatus = useApiLoadingStatus();

  const resolvedCacheRef = useRef<Record<string, ResolvedLocation | null>>({});
  const inFlightRef = useRef<Record<string, Promise<ResolvedLocation | null>>>(
    {}
  );
  const failedKeysRef = useRef<Record<string, boolean>>({});
  const latestLocationsRef = useRef<string[]>([]);
  const markerRefs = useRef<
    Record<string, google.maps.marker.AdvancedMarkerElement | null>
  >({});

  const [resolvedCache, setResolvedCache] = useState<
    Record<string, ResolvedLocation | null>
  >({});
  const [isResolving, setIsResolving] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [manualRetryNonce, setManualRetryNonce] = useState(0);

  latestLocationsRef.current = vehicles.map((v) => v.location || '');

  const locationsKey = useMemo(() => {
    const keys: string[] = [];
    const seen: Record<string, boolean> = {};
    for (const v of vehicles) {
      const normalized = normalizeLocationKey(v.location || '');
      if (normalized && !seen[normalized]) {
        seen[normalized] = true;
        keys.push(normalized);
      }
    }
    keys.sort();
    return keys.join('|');
  }, [vehicles]);

  useEffect(() => {
    if (!placesLib || !locationsKey) return;

    const pendingQueries = getUniqueUnresolvedLocations(
      latestLocationsRef.current,
      resolvedCacheRef.current,
      failedKeysRef.current
    );

    if (pendingQueries.length === 0) return;

    let cancelled = false;
    setIsResolving(true);
    setLookupError(null);

    const resolveSingleLocation = (
      query: string
    ): Promise<ResolvedLocation | null> => {
      const key = normalizeLocationKey(query);
      if (inFlightRef.current[key]) {
        return inFlightRef.current[key];
      }

      const promise = placesLib.Place.searchByText({
        textQuery: query,
        fields: ['id', 'displayName', 'formattedAddress', 'location'],
        language: 'en-US',
        region: 'in',
        maxResultCount: 1,
      })
        .then(({ places }) => {
          const topPlace = places?.[0];
          const loc = topPlace?.location;
          if (!loc) {
            resolvedCacheRef.current[key] = null;
            return null;
          }
          const resolved: ResolvedLocation = {
            query,
            normalizedKey: key,
            lat: loc.lat(),
            lng: loc.lng(),
            formattedAddress: topPlace.formattedAddress ?? undefined,
            displayName: topPlace.displayName ?? undefined,
          };
          resolvedCacheRef.current[key] = resolved;
          return resolved;
        })
        .catch((err: unknown) => {
          failedKeysRef.current[key] = true;
          if (isMapsQuotaError(err)) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
          throw err;
        })
        .finally(() => {
          delete inFlightRef.current[key];
        });

      inFlightRef.current[key] = promise;
      return promise;
    };

    Promise.allSettled(
      pendingQueries.map((query) => resolveSingleLocation(query))
    )
      .then((results) => {
        if (cancelled) return;
        const rejectedCount = results.filter(
          (r) => r.status === 'rejected'
        ).length;
        if (rejectedCount > 0) {
          setLookupError(
            'Unable to resolve one or more vehicle pickup locations right now.'
          );
        }
        setResolvedCache({ ...resolvedCacheRef.current });
      })
      .finally(() => {
        if (!cancelled) {
          setIsResolving(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [placesLib, locationsKey, manualRetryNonce]);

  const pins = useMemo(
    () => distributeVehicleCoordinates(vehicles, resolvedCache),
    [vehicles, resolvedCache]
  );

  const pinsSignature = useMemo(
    () =>
      pins
        .map(
          (p) =>
            `${p.vehicle.id}:${p.position.lat.toFixed(4)},${p.position.lng.toFixed(4)}`
        )
        .join('|'),
    [pins]
  );

  const fitFleetViewport = useCallback(() => {
    if (!map) return;
    if (pins.length === 0) {
      map.setCenter(DEFAULT_INDIA_CENTER);
      map.setZoom(DEFAULT_INDIA_ZOOM);
      return;
    }
    if (pins.length === 1) {
      map.panTo(pins[0].position);
      map.setZoom(12);
      return;
    }
    const bounds = computeMapBounds(pins.map((p) => p.position));
    if (bounds) {
      map.fitBounds(bounds, 24);
    }
  }, [map, pins]);

  // Fit bounds when resolved vehicle pin set changes
  useEffect(() => {
    if (!map || !pinsSignature) return;
    fitFleetViewport();
  }, [map, pinsSignature, fitFleetViewport]);

  // Smoothly pan to focused vehicle when selected from map or fleet cards
  useEffect(() => {
    if (!map || !selectedVehicleId) return;
    const match = pins.find((p) => p.vehicle.id === selectedVehicleId);
    if (!match) return;
    map.panTo(match.position);
    const currentZoom = map.getZoom();
    if (currentZoom !== undefined && currentZoom < 10) {
      map.setZoom(11);
    }
  }, [map, selectedVehicleId, pins]);

  const activePin: MappedVehiclePin | null = useMemo(() => {
    if (!selectedVehicleId) return null;
    return pins.find((p) => p.vehicle.id === selectedVehicleId) ?? null;
  }, [pins, selectedVehicleId]);

  const summary = useMemo(
    () => summarizeFleetMapStatus(vehicles, pins.length),
    [vehicles, pins.length]
  );

  const handleRetryLookup = () => {
    failedKeysRef.current = {};
    setLookupError(null);
    setManualRetryNonce((n) => n + 1);
  };

  const setMarkerRef = useCallback(
    (
      vehicleId: string,
      marker: google.maps.marker.AdvancedMarkerElement | null
    ) => {
      if (marker) {
        markerRefs.current[vehicleId] = marker;
      } else {
        delete markerRefs.current[vehicleId];
      }
    },
    []
  );

  const activeMarkerElement = activePin
    ? markerRefs.current[activePin.vehicle.id] ?? null
    : null;

  const isMapFailed =
    apiStatus === APILoadingStatus.FAILED ||
    apiStatus === APILoadingStatus.AUTH_FAILURE;

  return (
    <section
      aria-label="Live fleet pickup map"
      className="bg-white border border-secondary-200 rounded-sm overflow-hidden mb-7"
    >
      {/* Map Header Bar */}
      <div className="px-4 py-3.5 sm:px-5 border-b border-secondary-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span
              className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse"
              aria-hidden="true"
            />
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-secondary-900">
              Live Pickup Locations &amp; Availability
            </h2>
            {isResolving && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-secondary-500">
                <Loader2 size={12} className="animate-spin text-primary-600" />
                Locating fleet
              </span>
            )}
          </div>
          <p className="text-xs text-secondary-600 mt-1">
            {summary.totalVehicles === 0
              ? 'No matching vehicles in current filter.'
              : `${summary.availableCount} available · ${summary.unavailableCount} unavailable across ${summary.uniqueLocationsCount} ${summary.uniqueLocationsCount === 1 ? 'city' : 'cities'}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Fleet availability map mode"
            className="inline-flex border border-secondary-300 rounded-sm overflow-hidden bg-secondary-50"
          >
            <button
              type="button"
              onClick={() => onAvailabilityViewChange('available')}
              aria-pressed={availabilityView === 'available'}
              className={`px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition-colors ${
                availabilityView === 'available'
                  ? 'bg-secondary-900 text-white'
                  : 'text-secondary-700 hover:bg-secondary-100'
              }`}
            >
              Available Now
            </button>
            <button
              type="button"
              onClick={() => onAvailabilityViewChange('all')}
              aria-pressed={availabilityView === 'all'}
              className={`px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider border-l border-secondary-300 transition-colors ${
                availabilityView === 'all'
                  ? 'bg-secondary-900 text-white'
                  : 'text-secondary-700 hover:bg-secondary-100'
              }`}
            >
              All Live Fleet
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onSelectVehicle(null);
              fitFleetViewport();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-secondary-300 rounded-sm text-[11px] font-bold uppercase tracking-wider text-secondary-800 hover:border-secondary-900 hover:bg-secondary-50 transition-colors"
          >
            <Compass size={13} className="text-primary-600" />
            Fit All
          </button>
        </div>
      </div>

      {/* Inline non-blocking error banner if lookup fails */}
      {lookupError && (
        <div className="px-4 py-2.5 bg-amber-50 border-b border-amber-200 flex items-center justify-between gap-3 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <AlertTriangle size={14} className="text-amber-700 flex-shrink-0" />
            <span>{lookupError}</span>
          </div>
          <button
            type="button"
            onClick={handleRetryLookup}
            className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-[11px] text-amber-950 hover:underline flex-shrink-0"
          >
            <RefreshCw size={12} />
            Retry
          </button>
        </div>
      )}

      {/* Map Canvas Container — explicit fixed height to prevent collapse */}
      <div
        data-testid="fleet-map-container"
        className="relative w-full h-[320px] sm:h-[380px] lg:h-[420px] bg-secondary-100"
      >
        {isMapFailed ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-secondary-50">
            <MapPin size={32} className="text-secondary-400 mb-2" />
            <p className="text-sm font-bold text-secondary-900">
              Interactive map could not be loaded
            </p>
            <p className="text-xs text-secondary-600 mt-1 max-w-sm">
              Check your network connection or Maps configuration. You can still
              browse all pickup hubs in the fleet list below.
            </p>
          </div>
        ) : (
          <GoogleMap
            mapId="DEMO_MAP_ID"
            internalUsageAttributionIds={ATTRIBUTION_IDS}
            defaultCenter={DEFAULT_INDIA_CENTER}
            defaultZoom={DEFAULT_INDIA_ZOOM}
            gestureHandling="cooperative"
            mapTypeControl={false}
            streetViewControl={false}
            fullscreenControl={true}
            className="w-full h-full"
            onClick={() => onSelectVehicle(null)}
          >
            {pins.map((pin) => {
              const isSelected = selectedVehicleId === pin.vehicle.id;
              const isHovered = hoveredVehicleId === pin.vehicle.id;
              const priorityZ = isSelected
                ? 1000
                : isHovered
                  ? 999
                  : pin.zIndex;

              return (
                <AdvancedMarker
                  key={pin.vehicle.id}
                  ref={(marker) => setMarkerRef(pin.vehicle.id, marker)}
                  position={pin.position}
                  zIndex={priorityZ}
                  title={`${pin.vehicle.make} ${pin.vehicle.model} — ${pin.vehicle.location} (${pin.vehicle.available ? 'Available' : 'Unavailable'})`}
                  onClick={() => onSelectVehicle(pin.vehicle.id)}
                  onMouseEnter={() => onHoverVehicle(pin.vehicle.id)}
                  onMouseLeave={() => onHoverVehicle(null)}
                >
                  <div
                    className={`cursor-pointer select-none transition-transform duration-150 ${
                      isSelected || isHovered ? 'scale-110' : 'hover:scale-105'
                    }`}
                  >
                    <div
                      className={`px-1.5 py-0.5 rounded-sm border shadow-md flex items-center gap-1 text-[10px] font-bold tracking-tight whitespace-nowrap ${
                        isSelected
                          ? 'bg-primary-600 text-white border-white ring-2 ring-secondary-900 px-2 py-1 text-[11px]'
                          : pin.vehicle.available
                            ? 'bg-secondary-900 text-white border-secondary-700'
                            : 'bg-secondary-200 text-secondary-700 border-secondary-400'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                          isSelected
                            ? 'bg-white'
                            : pin.vehicle.available
                              ? 'bg-emerald-400'
                              : 'bg-red-500'
                        }`}
                      />
                      <span className="tabular-nums">
                        {formatDailyRate(pin.vehicle.dailyRate)}
                      </span>
                    </div>
                    <div
                      className={`w-2 h-2 rotate-45 mx-auto -mt-1 border-r border-b ${
                        isSelected
                          ? 'bg-primary-600 border-white'
                          : pin.vehicle.available
                            ? 'bg-secondary-900 border-secondary-700'
                            : 'bg-secondary-200 border-secondary-400'
                      }`}
                    />
                  </div>
                </AdvancedMarker>
              );
            })}

            {activePin && activeMarkerElement && (
              <InfoWindow
                anchor={activeMarkerElement}
                pixelOffset={[0, -6]}
                maxWidth={270}
                headerContent={
                  <div className="flex items-center gap-2 pr-2">
                    <span className="text-sm font-bold text-secondary-900 leading-tight">
                      {activePin.vehicle.make} {activePin.vehicle.model} (
                      {activePin.vehicle.year})
                    </span>
                    <span
                      className={`flex-shrink-0 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
                        activePin.vehicle.available
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-red-50 text-red-700 border-red-200'
                      }`}
                    >
                      {getVehicleStatusBadge(activePin.vehicle)}
                    </span>
                  </div>
                }
                onCloseClick={() => onSelectVehicle(null)}
              >
                <div className="w-[228px] text-secondary-900 pt-1">
                  <div className="h-24 w-full bg-[#FAFAFB] border border-secondary-200 rounded-sm overflow-hidden mb-2">
                    <VehicleImage
                      src={activePin.vehicle.imageUrl}
                      alt={`${activePin.vehicle.make} ${activePin.vehicle.model}`}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <p className="text-[11px] text-secondary-500 mb-1">
                    {formatVehicleSubtitle(activePin.vehicle)}
                  </p>

                  <p className="text-xs text-secondary-700 flex items-center gap-1 mb-2">
                    <MapPin
                      size={12}
                      className="text-primary-600 flex-shrink-0"
                    />
                    <span className="truncate">
                      {activePin.vehicle.location}
                    </span>
                  </p>

                  <div className="pt-2 border-t border-secondary-200 flex items-center justify-between gap-2">
                    <div className="tabular-nums">
                      <span className="text-sm font-bold text-secondary-900">
                        {formatDailyRate(activePin.vehicle.dailyRate)}
                      </span>
                      <span className="text-[11px] text-secondary-500">
                        {' '}
                        / day
                      </span>
                    </div>

                    <Link
                      to={`/vehicles/${activePin.vehicle.id}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-secondary-900 text-white text-[11px] font-bold uppercase tracking-wider rounded-sm hover:bg-primary-600 transition-colors"
                    >
                      Details
                      <ArrowUpRight size={12} />
                    </Link>
                  </div>
                </div>
              </InfoWindow>
            )}
          </GoogleMap>
        )}

        {/* Map Legend Overlay — positioned top-left to keep Google logo & attribution unobstructed */}
        <div className="pointer-events-none absolute top-3 left-3 bg-white/95 backdrop-blur-sm border border-secondary-200 rounded-sm px-2.5 py-1.5 shadow-sm flex items-center gap-3 text-[11px] font-semibold text-secondary-800">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            Available
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-red-500" />
            Unavailable
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-primary-600" />
            Selected
          </span>
        </div>
      </div>

      {/* Pickup Hub Quick-Jump Bar */}
      {vehicles.length > 0 && (
        <div className="px-4 py-2.5 bg-[#FAFAFB] border-t border-secondary-200 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-secondary-500 mr-1">
            Pickup Hubs:
          </span>
          {vehicles.map((vehicle) => {
            const isSelected = selectedVehicleId === vehicle.id;
            return (
              <button
                key={vehicle.id}
                type="button"
                onClick={() => onSelectVehicle(vehicle.id)}
                onMouseEnter={() => onHoverVehicle(vehicle.id)}
                onMouseLeave={() => onHoverVehicle(null)}
                aria-pressed={isSelected}
                className={`flex-shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 border rounded-sm text-xs font-medium transition-colors ${
                  isSelected
                    ? 'bg-secondary-900 text-white border-secondary-900'
                    : 'bg-white text-secondary-800 border-secondary-300 hover:border-primary-600'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    vehicle.available ? 'bg-emerald-500' : 'bg-red-500'
                  }`}
                />
                <span>
                  {vehicle.make} {vehicle.model}
                </span>
                <span
                  className={`text-[11px] ${
                    isSelected ? 'text-secondary-300' : 'text-secondary-500'
                  }`}
                >
                  ({vehicle.location.split(',')[0]})
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};

const VehicleFleetMap: React.FC<VehicleFleetMapProps> = (props) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

  if (!apiKey) {
    return (
      <section
        aria-label="Live fleet pickup map"
        className="bg-white border border-secondary-200 rounded-sm p-6 mb-7 text-center"
      >
        <MapPin size={28} className="mx-auto text-secondary-400 mb-2" />
        <h2 className="text-sm font-bold uppercase tracking-wider text-secondary-900">
          Pickup Map Unavailable
        </h2>
        <p className="text-xs text-secondary-600 mt-1">
          Google Maps API key is not configured for this environment.
        </p>
      </section>
    );
  }

  return (
    <APIProvider
      apiKey={apiKey}
      libraries={['places', 'marker']}
      language="en"
      region="IN"
    >
      <FleetMapContent {...props} />
    </APIProvider>
  );
};

export default VehicleFleetMap;
