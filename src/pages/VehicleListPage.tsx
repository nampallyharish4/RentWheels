import React, { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useVehicleStore } from '../store/vehicleStore';
import { useAuthStore } from '../store/authStore';
import Button from '../components/ui/Button';
import {
  Car,
  Plus,
  AlertTriangle,
  Edit,
  Trash2,
  ArrowLeft,
} from 'lucide-react';
import type { Vehicle } from '../types';
import Card, { CardContent } from '../components/ui/Card';
import ConfirmationModal from '../components/ui/ConfirmationModal';
import VehicleImage from '../components/vehicles/VehicleImage';
import { formatDailyRate } from '../utils/vehicleDisplay';

const VehicleListPage: React.FC = () => {
  const { user, profile } = useAuthStore();
  const {
    userListedVehicles,
    fetchUserListedVehicles,
    isLoading,
    error: storeError,
    deleteVehicle,
  } = useVehicleStore();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [vehicleToDelete, setVehicleToDelete] = useState<Vehicle | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  const ownerId = profile?.id || user?.id;

  useEffect(() => {
    if (ownerId) {
      fetchUserListedVehicles(ownerId);
    }
  }, [ownerId, fetchUserListedVehicles]);

  useEffect(() => {
    if (storeError) {
      setPageError(storeError);
    }
  }, [storeError]);

  if (!ownerId) {
    return <Navigate to="/login" replace />;
  }

  const openDeleteModal = (vehicle: Vehicle) => {
    setVehicleToDelete(vehicle);
    setPageError(null);
    setIsModalOpen(true);
  };

  const closeDeleteModal = () => {
    setVehicleToDelete(null);
    setIsModalOpen(false);
  };

  const confirmDeleteVehicle = async () => {
    if (vehicleToDelete) {
      try {
        await deleteVehicle(vehicleToDelete.id);
        closeDeleteModal();
      } catch (err) {
        setPageError((err as Error).message || 'Failed to delete the vehicle.');
      }
    }
  };

  const availableVehicles = userListedVehicles.filter((v) => v.available);
  const unavailableVehicles = userListedVehicles.filter((v) => !v.available);

  const renderListedVehicleCard = (vehicle: Vehicle) => (
    <Card key={vehicle.id} className="overflow-hidden flex flex-col h-full">
      <Link
        to={`/vehicles/${vehicle.id}`}
        className="relative block bg-[#FAFAFB] border-b border-secondary-200"
      >
        <VehicleImage
          src={vehicle.imageUrl}
          alt={`${vehicle.make} ${vehicle.model}`}
          className="w-full h-48 object-cover hover:opacity-95 transition-opacity"
        />
        <span
          className={`absolute top-2.5 right-2.5 px-2 py-0.5 rounded-sm text-[11px] font-bold uppercase tracking-wider ${
            vehicle.available
              ? 'bg-emerald-600 text-white'
              : 'bg-red-600 text-white'
          }`}
        >
          {vehicle.available ? 'Available' : 'Unavailable'}
        </span>
      </Link>

      <CardContent className="p-4 flex-grow flex flex-col justify-between">
        <div>
          <Link
            to={`/vehicles/${vehicle.id}`}
            className="block hover:text-primary-600 transition-colors"
          >
            <h3
              className="font-display text-xl font-bold uppercase tracking-tight text-secondary-900 truncate"
              title={`${vehicle.make} ${vehicle.model}`}
            >
              {vehicle.make} {vehicle.model}
            </h3>
          </Link>
          <p className="text-xs text-secondary-500 mt-0.5 truncate">
            {vehicle.year} · {vehicle.category} · {vehicle.location}
          </p>
          <p className="font-display text-2xl font-bold text-primary-600 mt-2 tabular-nums">
            {formatDailyRate(vehicle.dailyRate)}
            <span className="text-xs font-sans font-normal text-secondary-500">
              {' '}
              / day
            </span>
          </p>
        </div>

        <div className="mt-4 pt-3 border-t border-secondary-200 flex gap-2">
          <Link to={`/vehicles/edit/${vehicle.id}`} className="flex-1">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Edit size={14} />}
              fullWidth
            >
              Edit
            </Button>
          </Link>
          <Button
            variant="dangerOutline"
            size="sm"
            leftIcon={<Trash2 size={14} />}
            onClick={() => openDeleteModal(vehicle)}
            className="flex-1"
          >
            Delete
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  if (isLoading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F7F7F8] flex flex-col justify-center items-center p-4">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600 mb-4" />
        <p className="text-sm text-secondary-600">
          Loading your listed vehicles...
        </p>
      </div>
    );
  }

  if (pageError && !isModalOpen) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F7F7F8] flex flex-col justify-center items-center p-4 text-center">
        <AlertTriangle size={44} className="mx-auto text-red-500 mb-3" />
        <p className="text-red-700 mb-4">Error: {pageError}</p>
        <Button
          onClick={() => {
            setPageError(null);
            fetchUserListedVehicles(ownerId);
          }}
        >
          Try Again
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F7F7F8] py-8">
      <div className="container mx-auto max-w-7xl px-4">
        <div className="mb-4">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-secondary-600 hover:text-primary-600 transition-colors"
          >
            <ArrowLeft size={14} />
            Back to Dashboard
          </Link>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary-600 mb-1">
              Fleet Management
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight text-secondary-900">
              My Listed Vehicles{' '}
              <span className="text-secondary-400 tabular-nums">
                ({userListedVehicles.length})
              </span>
            </h1>
          </div>
          <Link to="/vehicles/add">
            <Button leftIcon={<Plus size={16} />}>List New Vehicle</Button>
          </Link>
        </div>

        {userListedVehicles.length === 0 && !isLoading && (
          <Card>
            <CardContent className="p-12 text-center">
              <Car size={48} className="mx-auto text-secondary-300 mb-4" />
              <h2 className="font-display text-2xl font-bold uppercase text-secondary-900 mb-2">
                No Vehicles Listed Yet
              </h2>
              <p className="text-sm text-secondary-600 max-w-md mx-auto mb-6">
                Start earning by sharing your car or bike. Add your first
                vehicle to make it bookable in the catalog.
              </p>
              <Link to="/vehicles/add">
                <Button size="lg" leftIcon={<Plus size={16} />}>
                  List Your First Vehicle
                </Button>
              </Link>
            </CardContent>
          </Card>
        )}

        {availableVehicles.length > 0 && (
          <div className="mb-10">
            <h2 className="font-display text-xl font-bold uppercase tracking-wide text-secondary-900 mb-4">
              Available Vehicles ({availableVehicles.length})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {availableVehicles.map(renderListedVehicleCard)}
            </div>
          </div>
        )}

        {unavailableVehicles.length > 0 && (
          <div className="mb-8">
            <h2 className="font-display text-xl font-bold uppercase tracking-wide text-secondary-900 mb-4">
              Unavailable Vehicles ({unavailableVehicles.length})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {unavailableVehicles.map(renderListedVehicleCard)}
            </div>
          </div>
        )}

        <ConfirmationModal
          isOpen={isModalOpen}
          onClose={closeDeleteModal}
          onConfirm={confirmDeleteVehicle}
          title="Confirm Deletion"
          message={
            `Are you sure you want to remove ${vehicleToDelete?.make} ${vehicleToDelete?.model} from your fleet? This action cannot be undone.` +
            (pageError && isModalOpen ? `\n\nError: ${pageError}` : '')
          }
          confirmText="Delete Vehicle"
          cancelText="Cancel"
        />
      </div>
    </div>
  );
};

export default VehicleListPage;
