import React, { useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import BookingForm from '../components/booking/BookingForm';
import { useVehicleStore } from '../store/vehicleStore';
import { useAuthStore } from '../store/authStore';
import { useBookingStore } from '../store/bookingStore';
import { normalizeCatalogVehicleId } from '../utils/vehicleDisplay';

const BookingPage: React.FC = () => {
  const { vehicleId } = useParams<{ vehicleId: string }>();
  const navigate = useNavigate();
  const { profile } = useAuthStore();
  const { fetchVehicleById } = useVehicleStore();
  const { setVehicleId } = useBookingStore();

  const normalizedId = vehicleId ? normalizeCatalogVehicleId(vehicleId) : '';

  useEffect(() => {
    if (!profile) {
      navigate('/login');
      return;
    }

    if (normalizedId) {
      fetchVehicleById(normalizedId);
      setVehicleId(normalizedId);
    }
  }, [normalizedId, profile, navigate, fetchVehicleById, setVehicleId]);

  return (
    <div className="min-h-screen bg-[#F7F7F8] py-8">
      <div className="container mx-auto max-w-2xl px-4">
        <div className="mb-4">
          <Link
            to={normalizedId ? `/vehicles/${normalizedId}` : '/vehicles'}
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-secondary-600 hover:text-primary-600 transition-colors"
          >
            <ArrowLeft size={14} />
            Back to Vehicle
          </Link>
        </div>

        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary-600 mb-1">
            Reservation
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight text-secondary-900">
            Book Your Vehicle
          </h1>
        </div>

        <BookingForm />
      </div>
    </div>
  );
};

export default BookingPage;
