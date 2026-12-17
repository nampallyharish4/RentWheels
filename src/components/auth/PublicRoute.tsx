import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';

const PublicRoute: React.FC = () => {
  const { profile, isInitialized } = useAuthStore();
  const location = useLocation();

  // Wait only for initial auth check so active form submissions don't unmount <Outlet />
  if (!isInitialized) {
    return null;
  }

  if (profile) {
    // Redirect to the page they were trying to access, or dashboard as fallback
    const from = location.state?.from?.pathname || '/dashboard';
    return <Navigate to={from} replace />;
  }

  return <Outlet />;
};

export default PublicRoute;
