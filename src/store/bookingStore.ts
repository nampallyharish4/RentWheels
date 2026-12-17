import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import { useAuthStore } from './authStore';
import type {
  Booking,
  BookingFormData,
  PaymentFormData,
  Vehicle,
  UserProfile,
} from '../types/index';
import {
  calculateBookingCost,
  isValidUuid,
  normalizeCatalogVehicleId,
} from '../utils/vehicleDisplay';
import {
  BookingConflictError,
  doBookingRangesOverlap,
  findConflictingBookings,
  formatSlotDateRange,
  getActiveVehicleBookings,
  isBookingConflictError,
  isReusableOwnPendingDraft,
  type VehicleBookingSlot,
} from '../utils/bookingDates';

// Define the expected structure of the raw data from the ownerBookings select query
// Use snake_case for properties matching the Supabase response
interface RawOwnerBookingData {
  id: string;
  vehicle_id: string;
  user_id: string;
  start_date: string; // Assuming date strings from DB
  end_date: string; // Assuming date strings from DB
  total_price: number;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
  pickup_address: string;
  dropoff_address: string;
  payment_id: string | null; // Assuming payment_id exists
  created_at: string; // Assuming date strings from DB
  updated_at: string; // Assuming date strings from DB
  owner_decision: 'pending' | 'accepted' | 'rejected' | null; // Snake_case from DB
  // Nested data from joins
  vehicle: {
    // Structure matching the select clause for vehicle
    id: string;
    make: string;
    model: string;
    year: number;
    daily_rate: number; // Snake_case from DB
    type: 'car' | 'bike'; // Assuming type exists in Vehicle
    category: string; // Assuming category exists in Vehicle
    description: string; // Assuming description exists in Vehicle
    image_url: string; // Snake_case from DB
    available: boolean; // Assuming available exists in Vehicle
    owner_id: string; // Snake_case from DB
    location: string; // Assuming location exists in Vehicle
    created_at: string; // Assuming date strings
    updated_at: string; // Assuming date strings
  } | null; // Vehicle can be null if not joined or not found
  user: {
    // Structure matching the select clause for user profile
    id: string;
    full_name: string | null; // Snake_case from DB
    // Add other profile fields if selected in the query and needed
    first_name: string | null; // Assuming these exist and are selected
    last_name: string | null;
    phone: string | null;
    avatar_url: string | null; // Snake_case from DB
    email: string;
    created_at: string; // Assuming date strings
    updated_at: string; // Assuming date strings
  } | null; // User can be null if not joined or not found
}

// Interface for combined booking and vehicle details for owner view
// Extends Booking and adds customer (user) details, and provides full vehicle details
// Omit vehicle from base Booking as the join fetches more fields than Pick allows
export interface BookingWithVehicleDetails extends Omit<Booking, 'vehicle'> {
  vehicle?: Partial<Vehicle>; // Include full vehicle details fetched by the join
  customer?: Partial<UserProfile>; // Customer (user) details fetched by the join
  ownerDecision?: 'pending' | 'accepted' | 'rejected' | null; // Allow null explicitly here too
}

interface BookingState {
  bookings: Booking[]; // User's own bookings (using the base Booking type)
  ownerBookings: BookingWithVehicleDetails[]; // Bookings for owner's vehicles (using the extended type)
  currentBooking: BookingWithVehicleDetails | null; // Use extended type for current booking details
  selectedBookingDetails: BookingWithVehicleDetails | null; // For confirmation page
  vehicleBookedSlots: VehicleBookingSlot[];
  isVehicleSlotsLoading: boolean;
  isLoading: boolean;
  isDetailsLoading: boolean;
  error: string | null;

  // Booking form data for the flow
  bookingFormData: BookingFormData | null;
  paymentFormData: PaymentFormData | null;
  vehicleId: string | null;

  // Booking actions
  fetchUserBookings: () => Promise<void>;
  fetchVehicleBookedSlots: (vehicleId: string) => Promise<VehicleBookingSlot[]>;
  fetchBookingById: (id: string) => Promise<void>;
  fetchBookingWithVehicleDetails: (bookingId: string) => Promise<void>; // New action
  createBooking: (
    booking: BookingFormData,
    vehicleId: string,
    dailyRate: number
  ) => Promise<string>;
  updateBooking: (id: string, booking: Partial<Booking>) => Promise<void>;
  cancelBooking: (id: string) => Promise<void>;

  // Booking flow actions
  setBookingFormData: (data: BookingFormData) => void;
  setPaymentFormData: (data: PaymentFormData) => void;
  setVehicleId: (id: string) => void;
  clearBookingFlow: () => void;

  // Payment actions
  processPayment: () => Promise<string>;

  // Owner actions
  fetchOwnerBookings: () => Promise<void>;
  setOwnerBookings: (
    updater:
      | BookingWithVehicleDetails[]
      | ((prev: BookingWithVehicleDetails[]) => BookingWithVehicleDetails[])
  ) => void;
  acceptBooking: (bookingId: string) => Promise<void>;
  rejectBooking: (bookingId: string) => Promise<void>;
  decideBooking: (bookingId: string, action: 'accept' | 'reject') => Promise<void>;
  applyRealtimeBookingUpdate: (
    bookingId: string,
    status: Booking['status'],
    ownerDecision: 'pending' | 'accepted' | 'rejected'
  ) => void;
}

export const useBookingStore = create<BookingState>((set, get) => ({
  bookings: [],
  ownerBookings: [],
  currentBooking: null,
  selectedBookingDetails: null,
  vehicleBookedSlots: [],
  isVehicleSlotsLoading: false,
  isLoading: false,
  isDetailsLoading: false,
  error: null,
  bookingFormData: null,
  paymentFormData: null,
  vehicleId: null,

  fetchUserBookings: async () => {
    try {
      const userId = useAuthStore.getState().profile?.id;
      if (!userId)
        throw new Error('User not authenticated or profile not loaded');

      set({ isLoading: true, error: null });
      console.log('[fetchUserBookings] Fetching for user:', userId);

      const { data, error } = await supabase
        .from('bookings')
        .select(
          `
          *,
          vehicle:vehicles (
            make,
            model,
            year,
            image_url
          )
        `
        )
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      console.log('[fetchUserBookings] Raw data from Supabase:', data);
      if (error) {
        console.error('[fetchUserBookings] Supabase error:', error);
        throw error;
      }

      // Format user bookings - these use the base Booking type
      // The select for user bookings only fetches a Pick of vehicle data
      const formattedBookings = (data as Array<Record<string, unknown>>).map((b) => {
        const vehicle = b.vehicle as Record<string, unknown> | undefined;
        return {
        id: b.id as string,
        vehicleId: b.vehicle_id as string,
        userId: b.user_id as string,
        startDate: b.start_date as string,
        endDate: b.end_date as string,
        totalPrice: b.total_price as number,
        status: b.status as Booking['status'],
        pickupAddress: b.pickup_address as string,
        dropoffAddress: b.dropoff_address as string,
        paymentId: (b.payment_id as string | null) ?? null,
        createdAt: b.created_at as string,
        updatedAt: b.updated_at as string,
        ownerDecision:
          ((b.owner_decision ?? b.ownerDecision) as Booking['ownerDecision']) ??
          'pending',
        vehicle: vehicle
          ? {
              make: vehicle.make as string,
              model: vehicle.model as string,
              year: vehicle.year as number,
              imageUrl: vehicle.image_url as string,
            }
          : undefined,
      };
      });

      console.log('[fetchUserBookings] Formatted bookings:', formattedBookings);
      set({ bookings: formattedBookings }); // No cast needed if mapping is correct
    } catch (error) {
      console.error('[fetchUserBookings] Catch error:', error);
      set({ error: (error as Error).message });
    } finally {
      set({ isLoading: false });
    }
  },

  fetchVehicleBookedSlots: async (vehicleId: string) => {
    const normalizedVehicleId = normalizeCatalogVehicleId(vehicleId);
    if (!isValidUuid(normalizedVehicleId)) {
      set({ vehicleBookedSlots: [], isVehicleSlotsLoading: false });
      return [];
    }

    set({ isVehicleSlotsLoading: true });
    try {
      const currentUserId = useAuthStore.getState().profile?.id ?? null;
      const { data, error } = await supabase
        .from('bookings')
        .select('id, user_id, start_date, end_date, status, owner_decision, payment_id')
        .eq('vehicle_id', normalizedVehicleId)
        .neq('status', 'cancelled');

      if (error) {
        set({ vehicleBookedSlots: [] });
        return [];
      }

      const rawSlots: VehicleBookingSlot[] = ((data ?? []) as Array<
        Record<string, unknown>
      >).map((row) => ({
        id: String(row.id),
        userId: String(row.user_id),
        startDate: String(row.start_date),
        endDate: String(row.end_date),
        status: String(row.status || 'pending'),
        ownerDecision:
          (row.owner_decision as string | null | undefined) ?? 'pending',
        paymentId: (row.payment_id as string | null | undefined) ?? null,
      }));

      const activeSlots = getActiveVehicleBookings(rawSlots, currentUserId, {
        includeOwnUnpaidDrafts: false,
      });
      set({ vehicleBookedSlots: activeSlots });
      return activeSlots;
    } finally {
      set({ isVehicleSlotsLoading: false });
    }
  },

  fetchBookingById: async (id) => {
    try {
      set({ isLoading: true, error: null });

      const { data, error } = await supabase
        .from('bookings')
        .select(
          `
          *,
          vehicle:vehicles (*),
          user:profiles(*)
          `
        )
        .eq('id', id)
        .single();

      if (error) throw error;

      // Use the common formatBookingResponse helper
      // This helper expects RawOwnerBookingData structure (with nested vehicle/user)
      const formattedBooking = formatBookingResponse(
        data as RawOwnerBookingData
      );
      set({ currentBooking: formattedBooking });
    } catch (error) {
      set({ error: (error as Error).message });
    } finally {
      set({ isLoading: false });
    }
  },

  fetchBookingWithVehicleDetails: async (bookingId) => {
    try {
      const sameBooking = get().selectedBookingDetails?.id === bookingId;
      set({
        isDetailsLoading: true,
        error: null,
        selectedBookingDetails: sameBooking ? get().selectedBookingDetails : null,
      });

      // Fetch booking details with nested vehicle and user for full context
      const { data: bookingData, error: bookingError } = await supabase
        .from('bookings')
        .select(
          `
          *,
          vehicle:vehicles (*),
          user:profiles(*)
          `
        )
        .eq('id', bookingId)
        .single();

      if (bookingError) throw bookingError;
      if (!bookingData) throw new Error('Booking not found.');

      // Use the common formatBookingResponse helper to format the fetched data
      const formattedBookingDetails = formatBookingResponse(
        bookingData as RawOwnerBookingData
      );

      set({
        selectedBookingDetails: formattedBookingDetails,
        isDetailsLoading: false,
      });
    } catch (error) {
      console.error('Error fetching booking with vehicle details:', error);
      set({ error: (error as Error).message, isDetailsLoading: false });
    }
  },

  createBooking: async (booking, vehicleId, dailyRate) => {
    try {
      const profileId = useAuthStore.getState().profile?.id;
      if (!profileId)
        throw new Error('User not authenticated or profile not loaded');

      const normalizedVehicleId = normalizeCatalogVehicleId(vehicleId);
      if (!isValidUuid(normalizedVehicleId)) {
        throw new Error(
          'Invalid vehicle selection. Please choose a vehicle from the fleet catalog.'
        );
      }

      const cost = calculateBookingCost(
        booking.startDate,
        booking.endDate,
        dailyRate
      );
      if (!cost.isValidRange) {
        throw new BookingConflictError(
          cost.errorMessage || 'Please enter valid booking dates.'
        );
      }

      set({ isLoading: true, error: null });

      // --- Booking Conflict Check ---
      const { data: existingRows, error: conflictError } = await supabase
        .from('bookings')
        .select('id, user_id, start_date, end_date, status, owner_decision, payment_id')
        .eq('vehicle_id', normalizedVehicleId)
        .neq('status', 'cancelled');

      if (conflictError) {
        console.error('[createBooking] Conflict check error:', conflictError);
        throw conflictError;
      }

      const allSlots: VehicleBookingSlot[] = ((existingRows ?? []) as Array<
        Record<string, unknown>
      >).map((row) => ({
        id: String(row.id),
        userId: String(row.user_id),
        startDate: String(row.start_date),
        endDate: String(row.end_date),
        status: String(row.status || 'pending'),
        ownerDecision:
          (row.owner_decision as string | null | undefined) ?? 'pending',
        paymentId: (row.payment_id as string | null | undefined) ?? null,
      }));

      const conflicts = findConflictingBookings(
        booking.startDate,
        booking.endDate,
        allSlots,
        profileId
      );

      if (conflicts.length > 0) {
        const conflictSummary = formatSlotDateRange(
          conflicts[0].startDate,
          conflicts[0].endDate
        );
        set({
          vehicleBookedSlots: getActiveVehicleBookings(allSlots, profileId),
        });
        throw new BookingConflictError(
          `This vehicle is already booked for ${conflictSummary}. Please select different dates.`,
          conflicts
        );
      }
      // --- End Booking Conflict Check ---

      const totalPrice = cost.totalPrice;

      // Reuse an overlapping unpaid pending checkout draft belonging to the same user
      const reusableDraft = allSlots.find(
        (slot) =>
          isReusableOwnPendingDraft(slot, profileId) &&
          doBookingRangesOverlap(
            booking.startDate,
            booking.endDate,
            slot.startDate,
            slot.endDate
          )
      );

      if (reusableDraft) {
        const { data: updatedDraft, error: updateDraftError } = await supabase
          .from('bookings')
          .update({
            start_date: booking.startDate,
            end_date: booking.endDate,
            total_price: totalPrice,
            pickup_address: booking.pickupAddress,
            dropoff_address: booking.dropoffAddress,
            owner_decision: 'pending',
          })
          .eq('id', reusableDraft.id)
          .select()
          .single();

        if (!updateDraftError && updatedDraft?.id) {
          void get().fetchUserBookings();
          return updatedDraft.id as string;
        }
      }

      // Create booking
      const bookingData = {
        vehicle_id: normalizedVehicleId,
        user_id: profileId,
        start_date: booking.startDate,
        end_date: booking.endDate,
        total_price: totalPrice,
        status: 'pending',
        owner_decision: 'pending',
        pickup_address: booking.pickupAddress,
        dropoff_address: booking.dropoffAddress,
      };

      const { data, error } = await supabase
        .from('bookings')
        .insert([bookingData])
        .select()
        .single();

      if (error) {
        console.error('[createBooking] Supabase insert error:', error);
        throw error;
      }

      if (data) {
        void get().fetchUserBookings();
        return data.id;
      }
      throw new Error('Booking creation failed.');
    } catch (error) {
      if (!isBookingConflictError(error)) {
        console.error('[createBooking] Unexpected error:', error);
      }
      set({ error: (error as Error).message });
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  updateBooking: async (id, booking) => {
    try {
      set({ isLoading: true, error: null });
      const updatePayload: Record<string, unknown> = {};
      if (booking.status !== undefined) updatePayload.status = booking.status;
      if (booking.ownerDecision !== undefined) {
        updatePayload.owner_decision = booking.ownerDecision;
      }
      if (booking.paymentId !== undefined) {
        updatePayload.payment_id = booking.paymentId;
      }
      if (booking.startDate !== undefined) {
        updatePayload.start_date = booking.startDate;
      }
      if (booking.endDate !== undefined) {
        updatePayload.end_date = booking.endDate;
      }
      if (booking.totalPrice !== undefined) {
        updatePayload.total_price = booking.totalPrice;
      }
      if (booking.pickupAddress !== undefined) {
        updatePayload.pickup_address = booking.pickupAddress;
      }
      if (booking.dropoffAddress !== undefined) {
        updatePayload.dropoff_address = booking.dropoffAddress;
      }

      const { error } = await supabase
        .from('bookings')
        .update(updatePayload)
        .eq('id', id)
        .select();

      if (error) {
        console.error('[updateBooking] Supabase update error:', error);
        throw error;
      }

      // Optionally update the state with the modified booking
      // For simplicity, we might refetch bookings after important updates
      // get().fetchUserBookings(); // Removed redundant fetch
      // get().fetchOwnerBookings(); // Removed redundant fetch
    } catch (error) {
      console.error('[updateBooking] Catch error:', error);
      set({ error: (error as Error).message });
      throw error; // Re-throw to be caught by the component
    } finally {
      set({ isLoading: false });
    }
  },

  cancelBooking: async (id) => {
    try {
      set({ isLoading: true, error: null });

      // Explicitly exclude ownerDecision, though it should not be present for a cancel
      const { error } = await supabase // Removed unused 'data'
        .from('bookings')
        .update({ status: 'cancelled' })
        .eq('id', id);

      if (error) {
        console.error('[cancelBooking] Supabase update error:', error);
        throw error;
      }

      // Refetch bookings to update the UI
      get().fetchUserBookings();
    } catch (error) {
      console.error('[cancelBooking] Catch error:', error);
      set({ error: (error as Error).message });
      // Optionally re-throw the error if the component needs to handle it
      // throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  setBookingFormData: (data) => set({ bookingFormData: data }),
  setPaymentFormData: (data) => set({ paymentFormData: data }),
  setVehicleId: (id) => set({ vehicleId: normalizeCatalogVehicleId(id) }),
  clearBookingFlow: () =>
    set({ bookingFormData: null, paymentFormData: null, vehicleId: null }),

  processPayment: async () => {
    try {
      const { bookingFormData, vehicleId, paymentFormData } = get();
      const profile = useAuthStore.getState().profile;

      if (!bookingFormData || !vehicleId || !paymentFormData || !profile)
        throw new Error(
          'Booking or payment data missing. Please restart the booking process.'
        );

      const normalizedVehicleId = normalizeCatalogVehicleId(vehicleId);
      if (!isValidUuid(normalizedVehicleId)) {
        throw new Error(
          'Invalid vehicle selection. Please select a vehicle from the catalog.'
        );
      }

      set({ isLoading: true, error: null });

      // Simulate payment processing delay
      await new Promise((resolve) => setTimeout(resolve, 1500));

      // Fetch vehicle daily rate to calculate total price accurately
      const { data: vehicleData, error: vehicleError } = await supabase
        .from('vehicles')
        .select('daily_rate')
        .eq('id', normalizedVehicleId)
        .single();

      if (vehicleError) {
        console.error(
          '[processPayment] Error fetching vehicle daily rate:',
          vehicleError
        );
        throw vehicleError;
      }

      if (!vehicleData) {
        throw new Error('Vehicle not found for payment processing.');
      }

      const bookingId = await get().createBooking(
        bookingFormData,
        normalizedVehicleId,
        vehicleData.daily_rate
      );

      // Clear booking flow data after successful booking
      get().clearBookingFlow();

      return bookingId; // Return the created booking ID
    } catch (error) {
      console.error('[processPayment] Catch error:', error);
      set({ error: (error as Error).message });
      throw error; // Re-throw to be caught by the component
    } finally {
      set({ isLoading: false });
    }
  },

  fetchOwnerBookings: async () => {
    try {
      const userId = useAuthStore.getState().profile?.id;
      if (!userId) throw new Error('User not authenticated');

      set({ isLoading: true, error: null });

      // Fetch vehicles owned by the user
      const { data: userVehicles, error: vehiclesError } = await supabase
        .from('vehicles')
        .select('id')
        .eq('owner_id', userId);

      if (vehiclesError) throw vehiclesError;

      const userVehicleIds = userVehicles.map((vehicle) => vehicle.id);

      console.log('[fetchOwnerBookings] User ID:', userId);
      console.log('[fetchOwnerBookings] Owned Vehicle IDs:', userVehicleIds);

      if (userVehicleIds.length === 0) {
        set({ ownerBookings: [] }); // No vehicles, no owner bookings
        return;
      }

      // Fetch bookings for these vehicles where the user is NOT the booker
      const { data: ownerBookingsData, error: ownerBookingsError } =
        await supabase
          .from('bookings')
          .select(
            `
          *,
          vehicle:vehicles (*),
          user:profiles(*)
        `
          )
          .in('vehicle_id', userVehicleIds)
          .neq('user_id', userId) // Exclude bookings made by the owner for their own vehicle
          .order('created_at', { ascending: false });

      console.log(
        '[fetchOwnerBookings] Raw data from Supabase:',
        ownerBookingsData
      );

      if (ownerBookingsError) throw ownerBookingsError;

      const formattedOwnerBookings = (
        ownerBookingsData as RawOwnerBookingData[]
      ).map(formatBookingResponse);
      set({ ownerBookings: formattedOwnerBookings });
    } catch (error) {
      console.error('[fetchOwnerBookings] Error:', error);
      set({ error: (error as Error).message });
    } finally {
      set({ isLoading: false });
    }
  },

  setOwnerBookings: (updater) =>
    set((state) => ({
      ownerBookings:
        typeof updater === 'function'
          ? updater(state.ownerBookings)
          : updater,
    })),

  acceptBooking: async (bookingId) => {
    await get().decideBooking(bookingId, 'accept');
  },

  rejectBooking: async (bookingId) => {
    await get().decideBooking(bookingId, 'reject');
  },

  decideBooking: async (bookingId, action) => {
    try {
      set({ isLoading: true, error: null });
      const { submitOwnerBookingDecision } = await import('../lib/realtimeClient');
      const updated = await submitOwnerBookingDecision(bookingId, action);
      get().applyRealtimeBookingUpdate(
        bookingId,
        updated.status,
        updated.ownerDecision
      );
    } catch (error) {
      console.error(`[decideBooking] Failed to ${action}:`, error);
      set({ error: (error as Error).message });
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  applyRealtimeBookingUpdate: (bookingId, status, ownerDecision) => {
    set((state) => ({
      bookings: state.bookings.map((b) =>
        b.id === bookingId ? { ...b, status, ownerDecision } : b
      ),
      ownerBookings: state.ownerBookings.map((b) =>
        b.id === bookingId ? { ...b, status, ownerDecision } : b
      ),
      currentBooking:
        state.currentBooking?.id === bookingId
          ? { ...state.currentBooking, status, ownerDecision }
          : state.currentBooking,
      selectedBookingDetails:
        state.selectedBookingDetails?.id === bookingId
          ? { ...state.selectedBookingDetails, status, ownerDecision }
          : state.selectedBookingDetails,
    }));
  },
}));

// Helper function to format booking response
function formatBookingResponse(
  booking: RawOwnerBookingData
): BookingWithVehicleDetails {
  // Map Supabase snake_case to camelCase
  const baseBooking: Booking = {
    // Use Booking type for the base mapping
    id: booking.id,
    vehicleId: booking.vehicle_id,
    userId: booking.user_id,
    startDate: booking.start_date, // Assuming these are strings/ISO dates from DB
    endDate: booking.end_date, // Assuming these are strings/ISO dates from DB
    totalPrice: booking.total_price,
    status: booking.status,
    pickupAddress: booking.pickup_address,
    dropoffAddress: booking.dropoff_address,
    paymentId: booking.payment_id, // Assuming payment_id exists and is snake_case
    createdAt: booking.created_at, // Assuming these are strings/ISO dates from DB
    updatedAt: booking.updated_at, // Assuming these are strings/ISO dates from DB
    ownerDecision: booking.owner_decision ?? 'pending',
  };

  // Build the detailed booking including vehicle and customer
  const detailedBooking: BookingWithVehicleDetails = {
    ...baseBooking,
    // Map nested vehicle details from snake_case to camelCase using the Vehicle type
    vehicle: booking.vehicle
      ? {
          id: booking.vehicle.id,
          make: booking.vehicle.make,
          model: booking.vehicle.model,
          year: booking.vehicle.year,
          dailyRate: booking.vehicle.daily_rate, // Correctly map snake_case to camelCase
          type: booking.vehicle.type,
          category: booking.vehicle.category,
          description: booking.vehicle.description,
          imageUrl: booking.vehicle.image_url, // Correctly map snake_case to camelCase
          available: booking.vehicle.available,
          ownerId: booking.vehicle.owner_id, // Correctly map snake_case to camelCase
          location: booking.vehicle.location,
          createdAt: booking.vehicle.created_at, // Assuming strings
          updatedAt: booking.vehicle.updated_at, // Assuming strings
        }
      : undefined,
    // Map nested user (customer) details from snake_case to camelCase using the UserProfile type
    customer: booking.user
      ? {
          id: booking.user.id,
          firstName: booking.user.first_name, // Correctly map snake_case to camelCase
          lastName: booking.user.last_name, // Correctly map snake_case to camelCase
          phone: booking.user.phone,
          avatarUrl: booking.user.avatar_url, // Correctly map snake_case to camelCase
          email: booking.user.email,
          createdAt: booking.user.created_at,
          updatedAt: booking.user.updated_at,
        }
      : undefined,
  };

  return detailedBooking;
}
