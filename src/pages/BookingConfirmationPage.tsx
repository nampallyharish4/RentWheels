import React, { useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useBookingStore } from '../store/bookingStore';
import { CheckCircle, MapPin, CalendarDays } from 'lucide-react';
import { format } from 'date-fns';
import Button from '../components/ui/Button';
import Card, { CardContent, CardHeader } from '../components/ui/Card';
import VehicleImage from '../components/vehicles/VehicleImage';
import { formatDailyRate } from '../utils/vehicleDisplay';

const BookingConfirmationPage: React.FC = () => {
  const { bookingId } = useParams<{ bookingId: string }>();
  const {
    selectedBookingDetails,
    fetchBookingWithVehicleDetails,
    isDetailsLoading,
    error,
  } = useBookingStore();

  useEffect(() => {
    if (bookingId) {
      fetchBookingWithVehicleDetails(bookingId);
    }
    window.scrollTo(0, 0);
  }, [bookingId, fetchBookingWithVehicleDetails]);

  if (isDetailsLoading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F7F7F8] flex flex-col justify-center items-center p-4">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600" />
        <p className="mt-4 text-sm text-secondary-600">
          Loading your booking details...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F7F7F8] flex flex-col justify-center items-center p-4 text-center">
        <h2 className="font-display text-2xl font-bold uppercase text-red-600 mb-3">
          Error Loading Booking
        </h2>
        <p className="text-secondary-600 mb-6 max-w-md">{error}</p>
        <Link to="/dashboard">
          <Button variant="primary">Go to Dashboard</Button>
        </Link>
      </div>
    );
  }

  if (!selectedBookingDetails) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F7F7F8] flex flex-col justify-center items-center p-4 text-center">
        <h2 className="font-display text-2xl font-bold uppercase text-secondary-900 mb-3">
          Booking Not Found
        </h2>
        <p className="text-secondary-600 mb-6 max-w-md">
          We couldn&apos;t find details for this booking. It may have been
          cancelled or the reference ID is incorrect.
        </p>
        <Link to="/dashboard">
          <Button variant="primary">Go to Dashboard</Button>
        </Link>
      </div>
    );
  }

  const {
    vehicle,
    startDate,
    endDate,
    totalPrice,
    status,
    pickupAddress,
    dropoffAddress,
    id: actualBookingId,
  } = selectedBookingDetails;

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F7F7F8] py-10 px-4 flex items-center justify-center">
      <Card className="max-w-2xl w-full overflow-hidden">
        <CardHeader className="bg-secondary-900 text-white p-7 text-center border-b-0">
          <div className="mx-auto w-14 h-14 rounded-sm bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center mb-4">
            <CheckCircle size={32} className="text-emerald-400" />
          </div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary-400 mb-1">
            Reservation Reference
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight text-white">
            Booking Confirmed
          </h1>
          <p className="mt-1.5 text-sm text-secondary-300">
            Your reservation is recorded. View full itinerary and status below.
          </p>
        </CardHeader>

        <CardContent className="p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-secondary-200">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-secondary-500">
                Booking ID
              </p>
              <p className="text-sm font-mono text-secondary-900 break-all mt-0.5">
                {actualBookingId}
              </p>
            </div>
            <span
              className={`self-start sm:self-center px-2.5 py-1 rounded-sm text-xs font-bold uppercase tracking-wider ${
                status === 'confirmed'
                  ? 'bg-emerald-100 text-emerald-800'
                  : status === 'cancelled'
                    ? 'bg-red-100 text-red-800'
                    : 'bg-secondary-100 text-secondary-800'
              }`}
            >
              {status}
            </span>
          </div>

          {vehicle && (
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 pb-4 border-b border-secondary-200">
              <VehicleImage
                src={vehicle.imageUrl}
                alt={`${vehicle.make} ${vehicle.model}`}
                className="w-full sm:w-44 h-28 object-cover rounded-sm border border-secondary-200 flex-shrink-0"
              />
              <div className="flex-grow">
                <p className="text-xs font-semibold uppercase tracking-wider text-secondary-500">
                  Vehicle
                </p>
                <p className="font-display text-2xl font-bold uppercase text-secondary-900">
                  {vehicle.make} {vehicle.model}
                </p>
                <p className="text-sm text-secondary-600 mt-0.5">
                  {[vehicle.year, vehicle.location].filter(Boolean).join(' · ')}
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-secondary-700">
            <div className="flex items-start gap-2.5">
              <CalendarDays
                size={18}
                className="text-primary-600 mt-0.5 flex-shrink-0"
              />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-secondary-500">
                  Pick-up Date
                </p>
                <p className="font-medium text-secondary-900 mt-0.5">
                  {format(new Date(startDate), 'EEE, MMM dd, yyyy')}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <CalendarDays
                size={18}
                className="text-primary-600 mt-0.5 flex-shrink-0"
              />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-secondary-500">
                  Drop-off Date
                </p>
                <p className="font-medium text-secondary-900 mt-0.5">
                  {format(new Date(endDate), 'EEE, MMM dd, yyyy')}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <MapPin
                size={18}
                className="text-primary-600 mt-0.5 flex-shrink-0"
              />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-secondary-500">
                  Pickup Location
                </p>
                <p className="font-medium text-secondary-900 mt-0.5">
                  {pickupAddress}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <MapPin
                size={18}
                className="text-primary-600 mt-0.5 flex-shrink-0"
              />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-secondary-500">
                  Drop-off Location
                </p>
                <p className="font-medium text-secondary-900 mt-0.5">
                  {dropoffAddress}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-sm border border-secondary-200 bg-[#F7F7F8] p-4 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-secondary-600">
              Total Price
            </span>
            <span className="font-display text-3xl font-bold text-primary-600 tabular-nums">
              {formatDailyRate(totalPrice)}
            </span>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row justify-center gap-3">
            <Link to="/dashboard" className="w-full sm:w-auto">
              <Button variant="primary" fullWidth>
                View My Bookings
              </Button>
            </Link>
            <Link to="/vehicles" className="w-full sm:w-auto">
              <Button variant="outline" fullWidth>
                Explore More Vehicles
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default BookingConfirmationPage;
