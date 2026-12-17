import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Layout from './components/layout/Layout';
import HomePage from './pages/HomePage';
import VehiclesPage from './pages/VehiclesPage';
import VehicleDetailsPage from './pages/VehicleDetailsPage';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import VerifyEmailPage from './pages/VerifyEmailPage';
import BookingPage from './pages/BookingPage';
import PaymentPage from './pages/PaymentPage';
import BookingConfirmationPage from './pages/BookingConfirmationPage';
import BookingDetailsPage from './pages/BookingDetailsPage';
import DashboardPage from './pages/DashboardPage';
import VehicleListPage from './pages/VehicleListPage';
import AddVehiclePage from './pages/AddVehiclePage';
import EditVehiclePage from './pages/EditVehiclePage';
import EditProfilePage from './pages/EditProfilePage';
import { useAuthStore } from './store/authStore';
import { supabase } from './lib/supabase';
import { realtimeClient } from './lib/realtimeClient';
import PublicRoute from './components/auth/PublicRoute';

function App() {
  const { loadProfile } = useAuthStore();
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    loadProfile();

    const authApi = supabase.auth as unknown as {
      onAuthStateChange?: (
        cb: (event: string, session: { user?: { id?: string } } | null) => void
      ) => { data?: { subscription?: { unsubscribe?: () => void } } };
    };

    const subscription =
      typeof authApi.onAuthStateChange === 'function'
        ? authApi.onAuthStateChange((event, session) => {
            const currentUserId = useAuthStore.getState().user?.id;
            const nextUserId = session?.user?.id ?? null;

            if (event === 'SIGNED_OUT') {
              realtimeClient.disconnect();
              void loadProfile();
            } else if (
              nextUserId &&
              (nextUserId !== currentUserId || event === 'TOKEN_REFRESHED')
            ) {
              void loadProfile();
              void realtimeClient.refreshAuth();
            }
          })?.data?.subscription
        : undefined;

    const handleStorageChange = (e: StorageEvent) => {
      if (
        !e.key ||
        e.key.includes('auth-token') ||
        e.key === 'auth-store' ||
        e.key.includes('rentwheels_mock_db')
      ) {
        void loadProfile();
        void realtimeClient.refreshAuth();
      }
    };
    window.addEventListener('storage', handleStorageChange);

    return () => {
      subscription?.unsubscribe?.();
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [loadProfile]);

  useEffect(() => {
    const handleQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    };
  }, []);

  return (
    <Router>
      {mapsQuotaExceeded && (
        <div
          role="alert"
          className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm"
        >
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="vehicles" element={<VehiclesPage />} />
          <Route path="vehicles/:id" element={<VehicleDetailsPage />} />

          {/* Auth routes - only accessible when not logged in */}
          <Route element={<PublicRoute />}>
            <Route path="login" element={<LoginPage />} />
            <Route path="signup" element={<SignupPage />} />
          </Route>

          {/* Verify email route - accessible after signup */}
          <Route path="verify-email" element={<VerifyEmailPage />} />
          <Route path="book-vehicle/:vehicleId" element={<BookingPage />} />
          <Route
            path="booking-details/:bookingId"
            element={<BookingDetailsPage />}
          />
          <Route path="booking/payment/:bookingId" element={<PaymentPage />} />
          <Route
            path="booking/confirmation/:bookingId"
            element={<BookingConfirmationPage />}
          />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="profile" element={<EditProfilePage />} />
          <Route path="vehicles/list" element={<VehicleListPage />} />
          <Route path="vehicles/add" element={<AddVehiclePage />} />
          <Route path="vehicles/edit/:id" element={<EditVehiclePage />} />
        </Route>
      </Routes>
    </Router>
  );
}

export default App;
