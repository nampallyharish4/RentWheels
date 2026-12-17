import React, { useEffect, useState, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useBookingStore } from '../store/bookingStore';
import { useAuthStore } from '../store/authStore';
import {
  MapPin,
  CalendarDays,
  XCircle,
  Info,
  AlertTriangle,
  CreditCard,
  ArrowLeft,
  MessageSquare,
  CheckCircle,
} from 'lucide-react';
import { format, differenceInHours, differenceInMilliseconds } from 'date-fns';
import Button from '../components/ui/Button';
import type { ButtonVariant } from '../components/ui/Button';
import Card, {
  CardContent,
  CardHeader,
  CardFooter,
} from '../components/ui/Card';
import ConfirmationModal from '../components/ui/ConfirmationModal';
import BookingChatModal from '../components/dashboard/BookingChatModal';
import VehicleImage from '../components/vehicles/VehicleImage';
import { formatDailyRate } from '../utils/vehicleDisplay';
import { canOwnerDecideBooking } from '../utils/bookingMessaging';
import { realtimeClient } from '../lib/realtimeClient';

interface BookingDetailsMemo {
  isCancellable: boolean;
  hoursUntilStart: number;
  countdownText: string;
  cancelButtonVariant: ButtonVariant;
}

const BookingDetailsPage: React.FC = () => {
  const { bookingId } = useParams<{ bookingId: string }>();
  const navigate = useNavigate();
  const { user, profile } = useAuthStore();
  const {
    selectedBookingDetails,
    fetchBookingWithVehicleDetails,
    isLoading,
    error,
    cancelBooking,
    decideBooking,
    applyRealtimeBookingUpdate,
  } = useBookingStore();

  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isDeciding, setIsDeciding] = useState<'accept' | 'reject' | null>(null);
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (bookingId) {
      fetchBookingWithVehicleDetails(bookingId);
    }
    window.scrollTo(0, 0);
  }, [bookingId, fetchBookingWithVehicleDetails, user, navigate]);

  useEffect(() => {
    if (!user || !bookingId) return;
    const unsubscribe = realtimeClient.subscribe((event) => {
      if (event.type === 'booking:updated' && event.bookingId === bookingId) {
        applyRealtimeBookingUpdate(
          event.bookingId,
          event.status,
          event.ownerDecision
        );
      }
    });
    return () => {
      unsubscribe();
    };
  }, [user, bookingId, applyRealtimeBookingUpdate]);

  const handleOpenCancelModal = () => {
    setCancelError(null);
    setIsCancelModalOpen(true);
  };

  const handleConfirmCancelBooking = async () => {
    if (selectedBookingDetails?.id) {
      try {
        await cancelBooking(selectedBookingDetails.id);
        if (bookingId) fetchBookingWithVehicleDetails(bookingId);
        setIsCancelModalOpen(false);
      } catch (err) {
        setCancelError((err as Error).message || 'Failed to cancel booking.');
      }
    }
  };

  const { isCancellable, countdownText, cancelButtonVariant } =
    useMemo((): BookingDetailsMemo => {
      if (!selectedBookingDetails) {
        return {
          isCancellable: false,
          hoursUntilStart: 0,
          countdownText: '',
          cancelButtonVariant: 'danger',
        };
      }

      const startDateObj = new Date(selectedBookingDetails.startDate);
      if (Number.isNaN(startDateObj.getTime())) {
        return {
          isCancellable: false,
          hoursUntilStart: 0,
          countdownText: '',
          cancelButtonVariant: 'danger',
        };
      }

      const currentHoursUntilStart = differenceInHours(startDateObj, now);
      const currentIsCancellable =
        (selectedBookingDetails.status.toLowerCase() === 'pending' ||
          selectedBookingDetails.status.toLowerCase() === 'confirmed') &&
        currentHoursUntilStart > 24;

      let currentCountdownText = '';
      if (currentIsCancellable) {
        const diffMs = differenceInMilliseconds(startDateObj, now);
        const totalSeconds = Math.max(0, Math.floor(diffMs / 1000));
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;
        currentCountdownText = ` (${hours}h ${minutes}m ${seconds}s left)`;
      }

      const currentCancelButtonVariant: ButtonVariant =
        currentIsCancellable && currentHoursUntilStart > 48
          ? 'dangerOutline'
          : 'danger';

      return {
        isCancellable: currentIsCancellable,
        hoursUntilStart: currentHoursUntilStart,
        countdownText: currentCountdownText,
        cancelButtonVariant: currentCancelButtonVariant,
      };
    }, [selectedBookingDetails, now]);

  if (isLoading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F7F7F8] flex flex-col justify-center items-center p-4">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600" />
        <p className="mt-4 text-sm text-secondary-600">
          Loading booking details...
        </p>
      </div>
    );
  }

  if (error && !selectedBookingDetails) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F7F7F8] flex flex-col justify-center items-center p-4 text-center">
        <AlertTriangle size={44} className="text-red-500 mb-3" />
        <h2 className="font-display text-2xl font-bold uppercase text-red-600 mb-3">
          Error Loading Booking
        </h2>
        <p className="text-secondary-600 mb-6">{error}</p>
        <Link to="/dashboard">
          <Button variant="primary">Back to Dashboard</Button>
        </Link>
      </div>
    );
  }

  if (!selectedBookingDetails) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F7F7F8] flex flex-col justify-center items-center p-4 text-center">
        <Info size={44} className="text-secondary-400 mb-3" />
        <h2 className="font-display text-2xl font-bold uppercase text-secondary-900 mb-3">
          Booking Not Found
        </h2>
        <p className="text-secondary-600 mb-6 max-w-md">
          The requested booking could not be found. It might have been cancelled
          or the ID is incorrect.
        </p>
        <Link to="/dashboard">
          <Button variant="primary">Back to Dashboard</Button>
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
    userId: bookingUserId,
  } = selectedBookingDetails;

  const isRenter = user?.id === bookingUserId;
  const isOwner = Boolean(
    user?.id &&
      selectedBookingDetails.vehicle?.ownerId &&
      user.id === selectedBookingDetails.vehicle.ownerId
  );

  if (!isRenter && !isOwner) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F7F7F8] flex flex-col justify-center items-center p-4 text-center">
        <AlertTriangle size={44} className="text-red-500 mb-3" />
        <h2 className="font-display text-2xl font-bold uppercase text-red-600 mb-3">
          Access Denied
        </h2>
        <p className="text-secondary-600 mb-6">
          You do not have permission to view this booking.
        </p>
        <Link to="/dashboard">
          <Button variant="primary">Back to Dashboard</Button>
        </Link>
      </div>
    );
  }

  const canDecide = canOwnerDecideBooking({
    isOwnerView: isOwner,
    status: selectedBookingDetails.status,
    ownerDecision: selectedBookingDetails.ownerDecision,
  });

  const handleOwnerDecision = async (action: 'accept' | 'reject') => {
    setIsDeciding(action);
    setDecisionError(null);
    try {
      await decideBooking(actualBookingId, action);
      if (bookingId) fetchBookingWithVehicleDetails(bookingId);
    } catch (err) {
      setDecisionError((err as Error).message || `Failed to ${action} booking.`);
    } finally {
      setIsDeciding(null);
    }
  };

  const statusLower = status.toLowerCase();
  const statusStyles: Record<string, string> = {
    confirmed: 'bg-emerald-100 text-emerald-800',
    completed: 'bg-secondary-900 text-white',
    cancelled: 'bg-red-100 text-red-800',
    pending: 'bg-amber-100 text-amber-800',
  };

  const handleProceedToPayment = () => {
    navigate(`/booking/payment/${bookingId}`);
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F7F7F8] py-8 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="mb-4">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-secondary-600 hover:text-primary-600 transition-colors"
          >
            <ArrowLeft size={14} />
            Back to Dashboard
          </Link>
        </div>

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-3">
                  <h1 className="font-display text-3xl font-bold uppercase tracking-tight text-secondary-900">
                    Booking Details
                  </h1>
                  <span
                    className={`px-2.5 py-0.5 rounded-sm text-xs font-bold uppercase tracking-wider ${
                      statusStyles[statusLower] ||
                      'bg-secondary-100 text-secondary-800'
                    }`}
                  >
                    {statusLower === 'confirmed' &&
                    selectedBookingDetails.ownerDecision === 'accepted'
                      ? 'Confirmed · Accepted by Owner'
                      : statusLower === 'confirmed' &&
                          selectedBookingDetails.ownerDecision === 'pending'
                        ? 'Paid · Awaiting Owner'
                        : status}
                  </span>
                </div>
                <p className="text-xs font-mono text-secondary-500 mt-1 break-all">
                  ID: {actualBookingId}
                </p>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-6 space-y-6">
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-sm text-sm flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {vehicle && (
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 pb-6 border-b border-secondary-200">
                <VehicleImage
                  src={vehicle.imageUrl}
                  alt={`${vehicle.make} ${vehicle.model}`}
                  className="w-full sm:w-48 h-32 object-cover rounded-sm border border-secondary-200 flex-shrink-0"
                />
                <div className="flex-grow">
                  <p className="text-xs font-semibold uppercase tracking-wider text-secondary-500">
                    Vehicle Information
                  </p>
                  <p className="font-display text-2xl font-bold uppercase text-secondary-900 mt-0.5">
                    {vehicle.make} {vehicle.model}
                  </p>
                  <p className="text-sm text-secondary-600 mt-0.5">
                    {[vehicle.year, selectedBookingDetails.vehicle?.location]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  {vehicle.id && (
                    <Link
                      to={`/vehicles/${vehicle.id}`}
                      className="inline-block text-xs font-semibold uppercase tracking-wider text-primary-600 hover:text-primary-700 mt-2"
                    >
                      View Vehicle Page &rarr;
                    </Link>
                  )}
                </div>
              </div>
            )}

            <div>
              <h2 className="font-display text-lg font-bold uppercase tracking-wide text-secondary-900 mb-3">
                Rental Period & Price
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-secondary-700">
                <div className="flex items-start gap-2.5">
                  <CalendarDays
                    size={18}
                    className="text-primary-600 mt-0.5 flex-shrink-0"
                  />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-secondary-500">
                      Start Date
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
                      End Date
                    </p>
                    <p className="font-medium text-secondary-900 mt-0.5">
                      {format(new Date(endDate), 'EEE, MMM dd, yyyy')}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4 rounded-sm border border-secondary-200 bg-[#F7F7F8] p-4 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-secondary-600">
                  Total Price
                </span>
                <span className="font-display text-2xl font-bold text-primary-600 tabular-nums">
                  {formatDailyRate(totalPrice)}
                </span>
              </div>
            </div>

            <div className="pt-4 border-t border-secondary-200">
              <h2 className="font-display text-lg font-bold uppercase tracking-wide text-secondary-900 mb-3">
                Pickup & Drop-off
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-secondary-700">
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
                      {pickupAddress || 'Not specified'}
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
                      {dropoffAddress || 'Not specified'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>

          <CardFooter className="p-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <Link to="/dashboard">
                <Button variant="outline">Back to Dashboard</Button>
              </Link>
              <Button
                variant="outline"
                onClick={() => setIsChatOpen(true)}
                leftIcon={<MessageSquare size={16} />}
              >
                Message {isOwner ? 'Renter' : 'Owner'}
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {decisionError && (
                <span className="text-xs text-red-600 font-medium">
                  {decisionError}
                </span>
              )}

              {canDecide && (
                <>
                  <Button
                    variant="success"
                    onClick={() => handleOwnerDecision('accept')}
                    disabled={isDeciding !== null}
                    leftIcon={<CheckCircle size={16} />}
                  >
                    {isDeciding === 'accept' ? 'Accepting...' : 'Accept Booking'}
                  </Button>
                  <Button
                    variant="dangerOutline"
                    onClick={() => handleOwnerDecision('reject')}
                    disabled={isDeciding !== null}
                    leftIcon={<XCircle size={16} />}
                  >
                    {isDeciding === 'reject' ? 'Rejecting...' : 'Reject'}
                  </Button>
                </>
              )}

              {isRenter && isCancellable && statusLower !== 'cancelled' && (
                <Button
                  variant={cancelButtonVariant}
                  onClick={handleOpenCancelModal}
                  leftIcon={<XCircle size={16} />}
                >
                  Cancel Booking{countdownText}
                </Button>
              )}

              {isRenter && statusLower === 'pending' && (
                <Button
                  variant="primary"
                  onClick={handleProceedToPayment}
                  leftIcon={<CreditCard size={18} />}
                >
                  Proceed to Payment
                </Button>
              )}
            </div>
          </CardFooter>
        </Card>
      </div>

      <ConfirmationModal
        isOpen={isCancelModalOpen}
        onClose={() => setIsCancelModalOpen(false)}
        onConfirm={handleConfirmCancelBooking}
        title="Confirm Booking Cancellation"
        message={
          cancelError
            ? `Error: ${cancelError}`
            : `Are you sure you want to cancel this booking${
                selectedBookingDetails?.vehicle
                  ? ` for ${selectedBookingDetails.vehicle.make} ${selectedBookingDetails.vehicle.model}`
                  : ''
              }? This action cannot be undone.`
        }
        confirmText="Yes, Cancel Booking"
        cancelText="No, Keep Booking"
      />

      {user && (
        <BookingChatModal
          isOpen={isChatOpen}
          onClose={() => setIsChatOpen(false)}
          booking={selectedBookingDetails}
          currentUserId={user.id}
          currentUserName={
            profile?.full_name || user.email?.split('@')[0] || 'User'
          }
          isOwnerView={isOwner}
        />
      )}
    </div>
  );
};

export default BookingDetailsPage;
