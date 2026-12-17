import React, { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  Car,
  Plus,
  User,
  Clock,
  CheckCircle,
  Users,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import Card, { CardContent, CardHeader } from '../ui/Card';
import Button from '../ui/Button';
import { useAuthStore } from '../../store/authStore';
import { useBookingStore } from '../../store/bookingStore';
import { useVehicleStore } from '../../store/vehicleStore';
import { format } from 'date-fns';
import DeleteAccountModal from '../auth/DeleteAccountModal';
import EditProfileModal from '../auth/EditProfileModal';
import BookingCard from './BookingCard';
import BookingChatModal from './BookingChatModal';
import RevenueAnalyticsChart from './RevenueAnalyticsChart';
import { realtimeClient } from '../../lib/realtimeClient';

const Dashboard: React.FC = () => {
  const { profile } = useAuthStore();
  const {
    bookings: userBookings,
    ownerBookings,
    fetchUserBookings,
    fetchOwnerBookings,
    isLoading: bookingsLoading,
    decideBooking,
    applyRealtimeBookingUpdate,
  } = useBookingStore();
  const { userListedVehicles, fetchUserListedVehicles } = useVehicleStore();
  const [activeTab, setActiveTab] = useState<'bookings' | 'orders'>('bookings');
  const [isDeleteAccountModalOpen, setIsDeleteAccountModalOpen] =
    useState(false);
  const [isEditProfileModalOpen, setIsEditProfileModalOpen] = useState(false);
  const [chatTarget, setChatTarget] = useState<{
    bookingId: string;
    isOwnerView: boolean;
  } | null>(null);
  const [unreadCountByBooking, setUnreadCountByBooking] = useState<
    Record<string, number>
  >({});
  const [showCancelled, setShowCancelled] = useState(false);
  const [showCancelledOrders, setShowCancelledOrders] = useState(false);

  useEffect(() => {
    if (profile) {
      fetchUserBookings();
      fetchOwnerBookings();
      fetchUserListedVehicles(profile.id);
    }
  }, [profile, fetchUserBookings, fetchOwnerBookings, fetchUserListedVehicles]);

  useEffect(() => {
    if (!profile) return;

    const unsubscribe = realtimeClient.subscribe((event) => {
      if (event.type === 'booking:updated') {
        applyRealtimeBookingUpdate(
          event.bookingId,
          event.status,
          event.ownerDecision
        );
      } else if (
        event.type === 'message:created' &&
        event.message.senderId !== profile.id &&
        event.bookingId !== chatTarget?.bookingId
      ) {
        setUnreadCountByBooking((prev) => ({
          ...prev,
          [event.bookingId]: (prev[event.bookingId] || 0) + 1,
        }));
      }
    });

    return () => {
      unsubscribe();
    };
  }, [profile, chatTarget?.bookingId, applyRealtimeBookingUpdate]);

  const handleBookingAction = async (
    bookingId: string,
    action: 'accept' | 'reject'
  ) => {
    try {
      await decideBooking(bookingId, action);
      fetchUserBookings();
      fetchOwnerBookings();
    } catch (error) {
      console.error(`Failed to ${action} booking:`, error);
      fetchOwnerBookings();
      throw error;
    }
  };

  const openChatModal = (bookingId: string, isOwnerView: boolean) => {
    setChatTarget({ bookingId, isOwnerView });
    setUnreadCountByBooking((prev) => {
      if (!prev[bookingId]) return prev;
      const next = { ...prev };
      delete next[bookingId];
      return next;
    });
  };

  const closeChatModal = () => {
    setChatTarget(null);
  };

  if (!profile) {
    return <Navigate to="/login" replace />;
  }

  const activeBookings = userBookings.filter(
    (booking) => booking.status === 'pending' || booking.status === 'confirmed'
  );
  const completedTrips = userBookings.filter(
    (booking) => booking.status === 'completed'
  );
  const cancelledBookings = userBookings.filter(
    (booking) => booking.status === 'cancelled'
  );

  const availableListedVehicles = userListedVehicles.filter(
    (vehicle) => vehicle.available
  );

  const activeOrders = ownerBookings.filter(
    (booking) => booking.status === 'pending' || booking.status === 'confirmed'
  );
  const cancelledOrders = ownerBookings.filter(
    (booking) => booking.status === 'cancelled'
  );

  const activeChatBooking = chatTarget
    ? chatTarget.isOwnerView
      ? ownerBookings.find((b) => b.id === chatTarget.bookingId) || null
      : userBookings.find((b) => b.id === chatTarget.bookingId) || null
    : null;

  const isSelfBookedChat = Boolean(
    chatTarget &&
      ownerBookings.some((b) => b.id === chatTarget.bookingId) &&
      userBookings.some((b) => b.id === chatTarget.bookingId)
  );

  return (
    <div className="container mx-auto max-w-6xl px-4 py-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary-600 mb-1">
            Account Overview
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight text-secondary-900">
            Dashboard
          </h1>
          <p className="text-sm text-secondary-600 mt-1">
            Welcome back, {profile.full_name || profile.email.split('@')[0]}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/vehicles/add">
            <Button variant="outline" size="sm" leftIcon={<Plus size={15} />}>
              List a Vehicle
            </Button>
          </Link>
          <Link to="/vehicles/list">
            <Button variant="outline" size="sm" leftIcon={<Car size={15} />}>
              My Listed Vehicles
            </Button>
          </Link>
          <Link to="/vehicles">
            <Button size="sm" leftIcon={<Car size={15} />}>
              Rent a Vehicle
            </Button>
          </Link>
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6 sm:mb-8">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-secondary-500">
                Active Bookings
              </span>
              <Clock className="h-4 w-4 text-primary-600" />
            </div>
            <p className="font-display text-3xl font-bold text-secondary-900 mt-2 tabular-nums">
              {activeBookings.length}
            </p>
            <p className="text-xs text-secondary-500 mt-1">
              {cancelledBookings.length} cancelled
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-secondary-500">
                Completed Trips
              </span>
              <CheckCircle className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="font-display text-3xl font-bold text-secondary-900 mt-2 tabular-nums">
              {completedTrips.length}
            </p>
            <p className="text-xs text-secondary-500 mt-1">
              Past completed rentals
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-secondary-500">
                Vehicle Requests
              </span>
              <Users className="h-4 w-4 text-primary-600" />
            </div>
            <p className="font-display text-3xl font-bold text-secondary-900 mt-2 tabular-nums">
              {ownerBookings.length}
            </p>
            <p className="text-xs text-secondary-500 mt-1">
              {activeOrders.length} active requests
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-secondary-500">
                Listed Vehicles
              </span>
              <Car className="h-4 w-4 text-secondary-700" />
            </div>
            <p className="font-display text-3xl font-bold text-secondary-900 mt-2 tabular-nums">
              {availableListedVehicles.length}
              <span className="text-lg text-secondary-400 font-normal">
                {' '}
                / {userListedVehicles.length}
              </span>
            </p>
            <p className="text-xs text-secondary-500 mt-1">
              Available in your fleet
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Revenue & Booking Analytics */}
      <RevenueAnalyticsChart
        ownerBookings={ownerBookings}
        userBookings={userBookings}
        isLoading={bookingsLoading}
      />

      {/* Tabs */}
      <div className="mb-6 border-b border-secondary-200">
        <div className="flex gap-6">
          <button
            type="button"
            className={`py-3 px-1 border-b-2 text-xs font-bold uppercase tracking-wider transition-colors ${
              activeTab === 'bookings'
                ? 'border-primary-600 text-secondary-900'
                : 'border-transparent text-secondary-500 hover:text-secondary-800'
            }`}
            onClick={() => setActiveTab('bookings')}
          >
            My Bookings ({activeBookings.length})
          </button>
          <button
            type="button"
            className={`py-3 px-1 border-b-2 text-xs font-bold uppercase tracking-wider transition-colors ${
              activeTab === 'orders'
                ? 'border-primary-600 text-secondary-900'
                : 'border-transparent text-secondary-500 hover:text-secondary-800'
            }`}
            onClick={() => setActiveTab('orders')}
          >
            Vehicle Requests ({activeOrders.length})
          </button>
        </div>
      </div>

      {activeTab === 'bookings' && (
        <>
          <div>
            <h2 className="font-display text-xl font-bold uppercase tracking-wide text-secondary-900 mb-4">
              Active Bookings
            </h2>
            {bookingsLoading ? (
              <p className="text-sm text-secondary-600">Loading bookings...</p>
            ) : activeBookings.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {activeBookings.map((booking) => (
                  <BookingCard
                    key={booking.id}
                    booking={booking}
                    onAction={handleBookingAction}
                    onMessageClick={(id) => openChatModal(id, false)}
                    unreadCount={unreadCountByBooking[booking.id] || 0}
                  />
                ))}
              </div>
            ) : (
              <Card>
                <CardContent className="py-10 text-center">
                  <p className="text-sm text-secondary-600 mb-4">
                    You have no upcoming bookings yet.
                  </p>
                  <Link to="/vehicles">
                    <Button size="sm">Browse Vehicles</Button>
                  </Link>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Cancelled Bookings Accordion */}
          <div className="mt-8 bg-white border border-secondary-200 rounded-sm p-4">
            <button
              type="button"
              className="flex items-center justify-between w-full text-left"
              onClick={() => setShowCancelled((prev) => !prev)}
            >
              <div className="flex items-center gap-3">
                <h3 className="font-display text-lg font-bold uppercase tracking-wide text-secondary-900">
                  Cancelled Bookings
                </h3>
                <span className="px-2 py-0.5 rounded-sm bg-red-100 text-red-800 text-xs font-bold tabular-nums">
                  {cancelledBookings.length}
                </span>
              </div>
              {showCancelled ? (
                <ChevronUp size={18} className="text-secondary-600" />
              ) : (
                <ChevronDown size={18} className="text-secondary-600" />
              )}
            </button>

            {showCancelled && (
              <div className="mt-5">
                {cancelledBookings.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {cancelledBookings.map((booking) => (
                      <BookingCard
                        key={booking.id}
                        booking={booking}
                        onAction={handleBookingAction}
                        onMessageClick={(id) => openChatModal(id, false)}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-secondary-500">
                    You have no cancelled bookings.
                  </p>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {activeTab === 'orders' && (
        <>
          <div>
            <h2 className="font-display text-xl font-bold uppercase tracking-wide text-secondary-900 mb-4">
              Vehicle Requests
            </h2>
            {bookingsLoading ? (
              <p className="text-sm text-secondary-600">Loading orders...</p>
            ) : activeOrders.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {activeOrders.map((booking) => (
                  <BookingCard
                    key={booking.id}
                    booking={booking}
                    isOwnerView={true}
                    onAction={handleBookingAction}
                    onMessageClick={(id) => openChatModal(id, true)}
                    unreadCount={unreadCountByBooking[booking.id] || 0}
                  />
                ))}
              </div>
            ) : (
              <Card>
                <CardContent className="py-10 text-center">
                  <p className="text-sm text-secondary-600 mb-4">
                    No active booking requests for your listed vehicles.
                  </p>
                  <Link to="/vehicles/add">
                    <Button variant="outline" size="sm">
                      List a Vehicle
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Cancelled Orders Accordion */}
          <div className="mt-8 bg-white border border-secondary-200 rounded-sm p-4">
            <button
              type="button"
              className="flex items-center justify-between w-full text-left"
              onClick={() => setShowCancelledOrders((prev) => !prev)}
            >
              <div className="flex items-center gap-3">
                <h3 className="font-display text-lg font-bold uppercase tracking-wide text-secondary-900">
                  Cancelled Requests
                </h3>
                <span className="px-2 py-0.5 rounded-sm bg-red-100 text-red-800 text-xs font-bold tabular-nums">
                  {cancelledOrders.length}
                </span>
              </div>
              {showCancelledOrders ? (
                <ChevronUp size={18} className="text-secondary-600" />
              ) : (
                <ChevronDown size={18} className="text-secondary-600" />
              )}
            </button>

            {showCancelledOrders && (
              <div className="mt-5">
                {cancelledOrders.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {cancelledOrders.map((booking) => (
                      <BookingCard
                        key={booking.id}
                        booking={booking}
                        isOwnerView={true}
                        onAction={handleBookingAction}
                        onMessageClick={(id) => openChatModal(id, true)}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-secondary-500">
                    You have no cancelled vehicle requests.
                  </p>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {/* Profile Section */}
      <div className="mt-8">
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold uppercase tracking-wide text-secondary-900 flex items-center">
                <User size={18} className="mr-2 text-primary-600" />
                Profile Information
              </h2>
              <Link
                to="/profile"
                className="text-xs font-semibold uppercase tracking-wider text-primary-600 hover:text-primary-700"
              >
                Open Full Profile &rarr;
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 text-sm">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-secondary-500">
                  Email
                </p>
                <p className="font-medium text-secondary-900 mt-1 break-all">
                  {profile.email}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-secondary-500">
                  Name
                </p>
                <p className="font-medium text-secondary-900 mt-1">
                  {profile.full_name || 'Not provided'}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-secondary-500">
                  Member Since
                </p>
                <p className="font-medium text-secondary-900 mt-1">
                  {profile.created_at
                    ? format(new Date(profile.created_at), 'MMMM dd, yyyy')
                    : 'Not available'}
                </p>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-secondary-200 flex flex-wrap justify-end gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsEditProfileModalOpen(true)}
              >
                Edit Profile
              </Button>
              <Button
                variant="dangerOutline"
                size="sm"
                onClick={() => setIsDeleteAccountModalOpen(true)}
              >
                Delete Account
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <EditProfileModal
        isOpen={isEditProfileModalOpen}
        onClose={() => setIsEditProfileModalOpen(false)}
        currentProfile={profile}
      />

      <DeleteAccountModal
        isOpen={isDeleteAccountModalOpen}
        onClose={() => setIsDeleteAccountModalOpen(false)}
      />

      <BookingChatModal
        isOpen={Boolean(chatTarget)}
        onClose={closeChatModal}
        booking={activeChatBooking}
        currentUserId={profile.id}
        currentUserName={profile.full_name || profile.email.split('@')[0]}
        isOwnerView={Boolean(chatTarget?.isOwnerView)}
        isSelfBooking={isSelfBookedChat}
      />
    </div>
  );
};

export default Dashboard;
