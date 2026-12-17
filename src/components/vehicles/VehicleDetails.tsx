import React from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { format } from 'date-fns';
import {
  MapPin,
  Calendar,
  Info,
  Car,
  Zap,
  Check,
  X,
  ArrowLeft,
} from 'lucide-react';
import Card, { CardContent, CardHeader } from '../ui/Card';
import Button from '../ui/Button';
import VehicleImage from './VehicleImage';
import { useVehicleStore } from '../../store/vehicleStore';
import { useAuthStore } from '../../store/authStore';
import { useBookingStore } from '../../store/bookingStore';
import {
  deriveVehicleSpecs,
  formatDailyRate,
  getVehicleStatusBadge,
} from '../../utils/vehicleDisplay';

const VehicleDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { selectedVehicle, isLoading, error, fetchVehicleById } =
    useVehicleStore();
  const { profile } = useAuthStore();
  const { setVehicleId } = useBookingStore();

  React.useEffect(() => {
    if (id) {
      fetchVehicleById(id);
    }
  }, [id, fetchVehicleById]);

  if (isLoading) {
    return (
      <div className="container mx-auto max-w-6xl px-4 py-12 flex justify-center items-center min-h-[420px]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto max-w-2xl px-4 py-8">
        <Card>
          <CardContent className="py-10 text-center">
            <div className="text-red-500 mb-3">
              <X size={44} className="mx-auto" />
            </div>
            <h2 className="font-display text-2xl font-bold uppercase text-secondary-900 mb-2">
              Error Loading Vehicle
            </h2>
            <p className="text-secondary-600 mb-5">{error}</p>
            <Button variant="outline" onClick={() => navigate(-1)}>
              Go Back
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!selectedVehicle) {
    return (
      <div className="container mx-auto max-w-2xl px-4 py-8">
        <Card>
          <CardContent className="py-10 text-center">
            <div className="text-secondary-400 mb-3">
              <Car size={44} className="mx-auto" />
            </div>
            <h2 className="font-display text-2xl font-bold uppercase text-secondary-900 mb-2">
              Vehicle Not Found
            </h2>
            <p className="text-secondary-600 mb-5">
              The vehicle you&apos;re looking for could not be found.
            </p>
            <Button variant="outline" onClick={() => navigate('/vehicles')}>
              Browse Vehicles
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (selectedVehicle && profile && selectedVehicle.ownerId === profile.id) {
    return (
      <div className="container mx-auto max-w-2xl px-4 py-8">
        <Card>
          <CardContent className="py-10 text-center">
            <div className="text-secondary-400 mb-3">
              <Info size={44} className="mx-auto" />
            </div>
            <h2 className="font-display text-2xl font-bold uppercase text-secondary-900 mb-2">
              This Is Your Vehicle
            </h2>
            <p className="text-secondary-600 mb-6">
              You cannot book your own listed vehicle. Manage its availability
              and pricing from your fleet dashboard.
            </p>
            <div className="flex flex-wrap gap-3 justify-center">
              <Button variant="outline" onClick={() => navigate('/vehicles')}>
                Browse Other Vehicles
              </Button>
              <Button onClick={() => navigate('/vehicles/list')}>
                Manage My Vehicles
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const {
    make,
    model,
    year,
    category,
    type,
    dailyRate,
    description,
    imageUrl,
    location,
    available,
    createdAt,
  } = selectedVehicle;

  const specs = deriveVehicleSpecs({ category, type });
  const statusLabel = getVehicleStatusBadge({ available, category, year });

  const handleRentVehicle = () => {
    if (!profile) {
      navigate('/login');
      return;
    }

    if (selectedVehicle.ownerId === profile.id) {
      return;
    }

    const targetVehicleId = selectedVehicle.id;
    setVehicleId(targetVehicleId);
    navigate(`/book-vehicle/${targetVehicleId}`);
  };

  return (
    <div className="container mx-auto max-w-6xl px-4 py-4 sm:py-6">
      <div className="mb-5">
        <Link
          to="/vehicles"
          className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-secondary-600 hover:text-primary-600 transition-colors"
        >
          <ArrowLeft size={14} />
          Back to Fleet
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
        {/* Vehicle Image and Primary Info */}
        <div className="lg:col-span-2 space-y-6">
          <div className="relative rounded-sm border border-secondary-200 bg-white overflow-hidden shadow-card">
            <VehicleImage
              src={imageUrl}
              alt={`${make} ${model}`}
              className="w-full h-[300px] sm:h-[400px] object-cover"
            />
            {!available && (
              <div className="absolute inset-0 bg-secondary-950/70 flex items-center justify-center">
                <span className="text-white text-lg font-display font-bold uppercase tracking-wider bg-red-600 px-5 py-2 rounded-sm">
                  Currently Unavailable
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-start justify-between gap-3 mb-2">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-secondary-500">
                    {year} · {category} · {specs.transmission}
                  </p>
                  <span
                    className={`px-2 py-0.5 rounded-sm text-[11px] font-bold tracking-wider uppercase ${
                      statusLabel === 'ELECTRIC'
                        ? 'bg-emerald-600 text-white'
                        : statusLabel === 'UNAVAILABLE'
                          ? 'bg-red-600 text-white'
                          : 'bg-secondary-900 text-white'
                    }`}
                  >
                    {statusLabel}
                  </span>
                </div>

                <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight text-secondary-900 mb-4">
                  {make} {model}
                </h1>

                <div className="space-y-2.5 text-sm text-secondary-600">
                  <div className="flex items-center">
                    <MapPin
                      size={16}
                      className="mr-2 text-primary-600 flex-shrink-0"
                    />
                    <span>{location}</span>
                  </div>
                  <div className="flex items-center">
                    <Calendar
                      size={16}
                      className="mr-2 text-secondary-400 flex-shrink-0"
                    />
                    <span>
                      Listed on {format(new Date(createdAt), 'MMM dd, yyyy')}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6 flex flex-col h-full justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-secondary-500 mb-1">
                    Daily Rental Rate
                  </p>
                  <div className="flex items-baseline gap-1.5 mb-5">
                    <span className="font-display text-4xl font-bold text-primary-600 tabular-nums">
                      {formatDailyRate(dailyRate)}
                    </span>
                    <span className="text-sm text-secondary-500">/ day</span>
                  </div>

                  <div className="space-y-2.5 text-sm text-secondary-700 mb-6">
                    <div className="flex items-center">
                      <Check
                        size={16}
                        className="mr-2 text-emerald-600 flex-shrink-0"
                      />
                      <span>Free cancellation up to 24h before pickup</span>
                    </div>
                    <div className="flex items-center">
                      <Check
                        size={16}
                        className="mr-2 text-emerald-600 flex-shrink-0"
                      />
                      <span>Comprehensive insurance included</span>
                    </div>
                    <div className="flex items-center">
                      <Check
                        size={16}
                        className="mr-2 text-emerald-600 flex-shrink-0"
                      />
                      <span>24/7 roadside assistance</span>
                    </div>
                  </div>
                </div>

                <Button
                  onClick={handleRentVehicle}
                  disabled={!available}
                  fullWidth
                  size="lg"
                >
                  {available ? 'Rent This Vehicle' : 'Currently Unavailable'}
                </Button>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <h2 className="font-display text-xl font-bold uppercase tracking-wide text-secondary-900 flex items-center">
                <Info size={18} className="mr-2 text-primary-600" />
                About This Vehicle
              </h2>
            </CardHeader>
            <CardContent>
              <p className="text-secondary-700 leading-relaxed whitespace-pre-line">
                {description ||
                  `Well-maintained ${year} ${make} ${model} available for daily and multi-day rentals in ${location}.`}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Features and Specifications */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <h2 className="font-display text-xl font-bold uppercase tracking-wide text-secondary-900 flex items-center">
                <Car size={18} className="mr-2 text-primary-600" />
                Specifications
              </h2>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs uppercase tracking-wider text-secondary-500">
                    Make
                  </p>
                  <p className="font-semibold text-secondary-900 mt-0.5">
                    {make}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-secondary-500">
                    Model
                  </p>
                  <p className="font-semibold text-secondary-900 mt-0.5">
                    {model}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-secondary-500">
                    Year
                  </p>
                  <p className="font-semibold text-secondary-900 mt-0.5 tabular-nums">
                    {year}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-secondary-500">
                    Category
                  </p>
                  <p className="font-semibold text-secondary-900 mt-0.5 capitalize">
                    {category}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-secondary-500">
                    Fuel Type
                  </p>
                  <p className="font-semibold text-secondary-900 mt-0.5">
                    {specs.fuelType}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-secondary-500">
                    Transmission
                  </p>
                  <p className="font-semibold text-secondary-900 mt-0.5">
                    {specs.transmission}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-secondary-500">
                    Seats
                  </p>
                  <p className="font-semibold text-secondary-900 mt-0.5 tabular-nums">
                    {specs.seats}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-secondary-500">
                    Doors
                  </p>
                  <p className="font-semibold text-secondary-900 mt-0.5 tabular-nums">
                    {specs.doors}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <h2 className="font-display text-xl font-bold uppercase tracking-wide text-secondary-900 flex items-center">
                <Zap size={18} className="mr-2 text-primary-600" />
                Included Features
              </h2>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2.5 text-sm text-secondary-700">
                {(type === 'bike'
                  ? [
                      'Dual-Channel ABS',
                      'Digital Instrument Cluster',
                      'LED Headlamp & Tail Lamp',
                      'USB Charging Port',
                      'Complimentary Helmet',
                      '24/7 Roadside Support',
                    ]
                  : [
                      'Air Conditioning',
                      'Power Steering',
                      'Bluetooth Connectivity',
                      'USB Charging Ports',
                      'Navigation System',
                      'Backup Camera',
                    ]
                ).map((feature) => (
                  <li key={feature} className="flex items-center">
                    <Check
                      size={16}
                      className="mr-2 text-emerald-600 flex-shrink-0"
                    />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default VehicleDetails;
