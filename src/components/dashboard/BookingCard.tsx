import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import {
  Clock,
  CheckCircle,
  XCircle,
  Car,
  MapPin,
  Trash2,
  MessageSquare,
} from 'lucide-react';
import Card, { CardContent } from '../ui/Card';
import type { Booking } from '../../types';
import Button from '../ui/Button';
import VehicleImage from '../vehicles/VehicleImage';
import { useBookingStore } from '../../store/bookingStore';
import { formatDailyRate } from '../../utils/vehicleDisplay';
import {
  canOwnerDecideBooking,
  isOwnerConfirmedBooking,
} from '../../utils/bookingMessaging';

interface BookingCardProps {
  booking: Booking;
  isOwnerView?: boolean;
  onAction?: (bookingId: string, action: 'accept' | 'reject') => Promise<void>;
  onMessageClick: (bookingId: string) => void;
  unreadCount?: number;
}

const BookingCard: React.FC<BookingCardProps> = ({
  booking,
  isOwnerView,
  onAction,
  onMessageClick,
  unreadCount = 0,
}) => {
  const [isAccepting, setIsAccepting] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'confirmed':
        return 'bg-emerald-600 text-white';
      case 'completed':
        return 'bg-secondary-900 text-white';
      case 'cancelled':
        return 'bg-red-600 text-white';
      case 'pending':
        return 'bg-amber-500 text-secondary-950';
      default:
        return 'bg-secondary-700 text-white';
    }
  };

  const ownerConfirmed = isOwnerConfirmedBooking({
    status: booking.status,
    ownerDecision: booking.ownerDecision,
  });

  const canDecide = canOwnerDecideBooking({
    isOwnerView,
    status: booking.status,
    ownerDecision: booking.ownerDecision,
  });

  const getTimelineSteps = (status: string) => {
    const steps = [
      {
        title: booking.paymentId ? 'Booking & Payment Placed' : 'Booking Placed',
        completed: true,
        icon: <Clock className="h-3.5 w-3.5" />,
      },
      {
        title: ownerConfirmed ? 'Accepted by Owner' : 'Owner Confirmation',
        completed: ownerConfirmed,
        icon: <CheckCircle className="h-3.5 w-3.5" />,
      },
      {
        title: 'Ride Started',
        completed: ['completed'].includes(status.toLowerCase()),
        icon: <Car className="h-3.5 w-3.5" />,
      },
      {
        title: 'Ride Completed',
        completed: ['completed'].includes(status.toLowerCase()),
        icon: <CheckCircle className="h-3.5 w-3.5" />,
      },
    ];

    if (status.toLowerCase() === 'cancelled') {
      steps[1].completed = false;
      steps[1].title =
        booking.ownerDecision === 'rejected'
          ? 'Declined by Owner'
          : 'Booking Cancelled';
      steps[1].icon = <XCircle className="h-3.5 w-3.5 text-red-600" />;
    }

    return steps;
  };

  const timelineSteps = getTimelineSteps(booking.status);
  const { isLoading: storeIsLoading, cancelBooking } = useBookingStore();

  const handleAccept = async () => {
    if (onAction) {
      setIsAccepting(true);
      setActionError(null);
      try {
        await onAction(booking.id, 'accept');
      } catch (error) {
        console.error('Error accepting booking:', error);
        setActionError('Failed to accept booking.');
      } finally {
        setIsAccepting(false);
      }
    }
  };

  const handleReject = async () => {
    if (onAction) {
      setIsRejecting(true);
      setActionError(null);
      try {
        await onAction(booking.id, 'reject');
      } catch (error) {
        console.error('Error rejecting booking:', error);
        setActionError('Failed to reject booking.');
      } finally {
        setIsRejecting(false);
      }
    }
  };

  const handleCancel = () => {
    cancelBooking(booking.id);
  };

  const isActionInProgress = isAccepting || isRejecting || storeIsLoading;

  return (
    <Card className="overflow-hidden flex flex-col">
      <div className="relative bg-[#FAFAFB] border-b border-secondary-200">
        <VehicleImage
          src={booking.vehicle?.imageUrl}
          alt={`${booking.vehicle?.make || 'Vehicle'} ${booking.vehicle?.model || ''}`}
          className="w-full h-48 object-cover"
        />
        <span
          className={`absolute top-2.5 right-2.5 px-2 py-0.5 rounded-sm text-[11px] font-bold uppercase tracking-wider ${getStatusColor(
            booking.status
          )}`}
        >
          {booking.status === 'confirmed' && booking.ownerDecision === 'accepted'
            ? 'Confirmed · Accepted'
            : booking.status === 'confirmed' && booking.ownerDecision === 'pending'
              ? 'Paid · Awaiting Owner'
              : booking.status}
        </span>
      </div>

      <CardContent className="p-4 flex-1 flex flex-col justify-between">
        <div>
          {actionError && (
            <div className="bg-red-50 border border-red-200 text-red-700 p-2 text-xs rounded-sm mb-3">
              {actionError}
            </div>
          )}

          <div className="flex items-start justify-between gap-2 mb-2">
            <h3 className="font-display text-xl font-bold uppercase tracking-tight text-secondary-900">
              {booking.vehicle?.make} {booking.vehicle?.model}
            </h3>
            <span className="text-sm font-bold text-primary-600 tabular-nums whitespace-nowrap">
              {formatDailyRate(booking.totalPrice)}
            </span>
          </div>

          <div className="space-y-1 text-xs text-secondary-600 mb-4">
            <div className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-primary-600 flex-shrink-0" />
              <span className="truncate">From: {booking.pickupAddress}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-secondary-400 flex-shrink-0" />
              <span className="truncate">To: {booking.dropoffAddress}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-secondary-400 flex-shrink-0" />
              <span>
                {format(new Date(booking.startDate), 'MMM dd, yyyy')} –{' '}
                {format(new Date(booking.endDate), 'MMM dd, yyyy')}
              </span>
            </div>
          </div>

          {/* Timeline */}
          <div className="relative pl-1 mb-4">
            <div className="absolute left-3.5 top-2 bottom-2 w-px bg-secondary-200" />
            {timelineSteps.map((step, index) => (
              <div
                key={index}
                className="relative pl-7 pb-3 last:pb-0 flex items-center"
              >
                <div
                  className={`absolute left-1 w-5 h-5 rounded-sm flex items-center justify-center ${
                    step.completed
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-secondary-100 text-secondary-500'
                  }`}
                >
                  {step.completed ? (
                    <CheckCircle className="h-3 w-3" />
                  ) : (
                    step.icon
                  )}
                </div>
                <p
                  className={`text-xs font-medium ${
                    step.title === 'Booking Cancelled'
                      ? 'text-red-600'
                      : step.completed
                        ? 'text-secondary-900'
                        : 'text-secondary-500'
                  }`}
                >
                  {step.title}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Action buttons */}
        <div className="pt-3 border-t border-secondary-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onMessageClick(booking.id)}
              leftIcon={<MessageSquare size={13} />}
            >
              Message{unreadCount > 0 ? ` (${unreadCount})` : ''}
            </Button>
            <Link
              to={`/booking-details/${booking.id}`}
              className="text-xs font-semibold uppercase tracking-wider text-primary-600 hover:text-primary-700 px-1.5 py-1"
            >
              Details
            </Link>
          </div>

          <div className="flex flex-wrap gap-2">
            {isOwnerView
              ? canDecide && (
                  <>
                    <Button
                      variant="success"
                      size="sm"
                      onClick={handleAccept}
                      disabled={isActionInProgress}
                    >
                      {isAccepting ? 'Accepting...' : 'Accept'}
                    </Button>
                    <Button
                      variant="dangerOutline"
                      size="sm"
                      onClick={handleReject}
                      disabled={isActionInProgress}
                    >
                      {isRejecting ? 'Rejecting...' : 'Reject'}
                    </Button>
                  </>
                )
              : booking.status !== 'completed' &&
                booking.status !== 'cancelled' && (
                  <Button
                    variant="dangerOutline"
                    size="sm"
                    onClick={handleCancel}
                    disabled={isActionInProgress}
                    leftIcon={<Trash2 size={13} />}
                  >
                    Cancel
                  </Button>
                )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default BookingCard;
