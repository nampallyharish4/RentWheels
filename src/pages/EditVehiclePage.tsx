import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import Button from '../components/ui/Button';
import Card, { CardContent, CardHeader } from '../components/ui/Card';
import { useVehicleStore } from '../store/vehicleStore';
import { useAuthStore } from '../store/authStore';
import type { Vehicle } from '../types';
import SuccessModal from '../components/ui/SuccessModal';
import VehicleImage from '../components/vehicles/VehicleImage';
import { normalizeCatalogVehicleId } from '../utils/vehicleDisplay';

const ToggleSwitch: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}> = ({ checked, onChange, label }) => {
  return (
    <label className="inline-flex items-center cursor-pointer select-none">
      <div className="relative">
        <input
          type="checkbox"
          className="sr-only"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <div
          className={`block w-12 h-6 rounded-sm transition-colors duration-200 ${
            checked ? 'bg-emerald-600' : 'bg-secondary-300'
          }`}
        />
        <div
          className={`absolute left-1 top-1 bg-white w-4 h-4 rounded-sm shadow-xs transition-transform duration-200 ${
            checked ? 'translate-x-6' : ''
          }`}
        />
      </div>
      <span className="ml-3 text-sm font-medium text-secondary-800">
        {label}
      </span>
    </label>
  );
};

interface EditVehicleFormData {
  make: string;
  model: string;
  year: string;
  price: string;
  category: string;
  description: string;
  imageUrl: string;
  location: string;
  available: boolean;
  type: 'car' | 'bike';
}

const vehicleCategories: string[] = [
  'sedan',
  'suv',
  'luxury',
  'compact',
  'pickup',
  'minivan',
  'convertible',
  'electric',
];

const fieldClass =
  'mt-1.5 block w-full rounded-sm border border-secondary-300 bg-white px-3.5 py-2.5 text-sm text-secondary-900 placeholder:text-secondary-400 focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-600/20';

const labelClass =
  'block text-xs font-semibold uppercase tracking-wider text-secondary-700';

const EditVehiclePage: React.FC = () => {
  const { id: rawVehicleId } = useParams<{ id: string }>();
  const vehicleId = rawVehicleId ? normalizeCatalogVehicleId(rawVehicleId) : '';
  const navigate = useNavigate();
  const { fetchVehicleById, selectedVehicle, updateVehicle, isLoading } =
    useVehicleStore();
  const { profile } = useAuthStore();

  const [formData, setFormData] = useState<EditVehicleFormData | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [pageMessage, setPageMessage] = useState<string | null>(null);
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);

  useEffect(() => {
    if (vehicleId) {
      fetchVehicleById(vehicleId);
    } else {
      navigate('/vehicles/list');
    }
  }, [vehicleId, fetchVehicleById, navigate]);

  useEffect(() => {
    if (selectedVehicle && selectedVehicle.id === vehicleId) {
      if (!profile || selectedVehicle.ownerId !== profile.id) {
        setPageMessage('You are not authorized to edit this vehicle.');
        return;
      }
      setFormData({
        make: selectedVehicle.make,
        model: selectedVehicle.model,
        year: selectedVehicle.year.toString(),
        price: selectedVehicle.dailyRate.toString(),
        category: selectedVehicle.category,
        description: selectedVehicle.description,
        imageUrl: selectedVehicle.imageUrl,
        location: selectedVehicle.location,
        available: selectedVehicle.available,
        type: selectedVehicle.type,
      });
      setPageMessage(null);
    }
  }, [selectedVehicle, vehicleId, profile]);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    if (!formData) return;
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value,
    });
    if (submitError) setSubmitError(null);
  };

  const handleAvailableToggle = (checked: boolean) => {
    if (!formData) return;
    setFormData({
      ...formData,
      available: checked,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !formData ||
      !vehicleId ||
      !profile ||
      selectedVehicle?.ownerId !== profile.id
    ) {
      setSubmitError(
        'Form data is missing or you are not authorized to edit this vehicle.'
      );
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      if (
        !formData.make.trim() ||
        !formData.model.trim() ||
        !formData.year ||
        !formData.price ||
        !formData.imageUrl.trim() ||
        !formData.location.trim() ||
        !formData.category ||
        !formData.type
      ) {
        setSubmitError('Please fill in all required fields (*).');
        setIsSubmitting(false);
        return;
      }

      const vehicleUpdateData: Partial<Vehicle> = {
        make: formData.make.trim(),
        model: formData.model.trim(),
        year: parseInt(formData.year, 10),
        dailyRate: parseFloat(formData.price),
        category: formData.category,
        description: formData.description.trim(),
        imageUrl: formData.imageUrl.trim(),
        location: formData.location.trim(),
        available: formData.available,
        type: formData.type,
      };

      await updateVehicle(vehicleId, vehicleUpdateData);
      setIsSuccessModalOpen(true);
    } catch (error) {
      console.error('Failed to update vehicle:', error);
      setSubmitError(
        (error as Error).message || 'An unexpected error occurred.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSuccessModalClose = () => {
    setIsSuccessModalOpen(false);
    navigate('/vehicles/list');
  };

  if (isLoading && !formData && !pageMessage) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F7F7F8] flex flex-col items-center justify-center p-4">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600 mb-3" />
        <p className="text-sm text-secondary-600">Loading vehicle details...</p>
      </div>
    );
  }

  if (pageMessage) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F7F7F8] flex flex-col items-center justify-center p-4 text-center">
        <p className="text-red-600 font-medium mb-4">{pageMessage}</p>
        <Link to="/vehicles/list">
          <Button variant="outline">Back to My Listed Vehicles</Button>
        </Link>
      </div>
    );
  }

  if (!formData) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F7F7F8] flex flex-col items-center justify-center p-4 text-center">
        <p className="text-secondary-600 mb-4">
          Vehicle not found or unavailable.
        </p>
        <Link to="/vehicles/list">
          <Button variant="outline">Back to My Listed Vehicles</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F7F7F8] py-8 px-4">
      <div className="container mx-auto max-w-3xl">
        <div className="mb-4">
          <Link
            to="/vehicles/list"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-secondary-600 hover:text-primary-600 transition-colors"
          >
            <ArrowLeft size={14} />
            Back to My Listed Vehicles
          </Link>
        </div>

        <Card>
          <CardHeader>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary-600 mb-1">
              Fleet Update
            </p>
            <h1 className="font-display text-3xl font-bold uppercase tracking-tight text-secondary-900">
              Edit Vehicle Details
            </h1>
            <p className="text-sm text-secondary-600 mt-1">
              Update pricing, specifications, or availability for your vehicle.
            </p>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="make" className={labelClass}>
                    Make *
                  </label>
                  <input
                    type="text"
                    name="make"
                    id="make"
                    value={formData.make}
                    onChange={handleChange}
                    className={fieldClass}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="model" className={labelClass}>
                    Model *
                  </label>
                  <input
                    type="text"
                    name="model"
                    id="model"
                    value={formData.model}
                    onChange={handleChange}
                    className={fieldClass}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="year" className={labelClass}>
                    Year *
                  </label>
                  <input
                    type="number"
                    name="year"
                    id="year"
                    value={formData.year}
                    onChange={handleChange}
                    className={`${fieldClass} tabular-nums`}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="price" className={labelClass}>
                    Price per Day (₹) *
                  </label>
                  <input
                    type="number"
                    name="price"
                    id="price"
                    value={formData.price}
                    onChange={handleChange}
                    className={`${fieldClass} tabular-nums`}
                    step="50"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="type" className={labelClass}>
                    Type *
                  </label>
                  <select
                    id="type"
                    name="type"
                    value={formData.type}
                    onChange={handleChange}
                    className={fieldClass}
                    required
                  >
                    <option value="car">Car</option>
                    <option value="bike">Bike</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="category" className={labelClass}>
                    Category *
                  </label>
                  <select
                    id="category"
                    name="category"
                    value={formData.category}
                    onChange={handleChange}
                    className={fieldClass}
                    required
                  >
                    {vehicleCategories.map((category) => (
                      <option key={category} value={category}>
                        {category.charAt(0).toUpperCase() + category.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label htmlFor="location" className={labelClass}>
                    Location (City, State) *
                  </label>
                  <input
                    type="text"
                    name="location"
                    id="location"
                    value={formData.location}
                    onChange={handleChange}
                    className={fieldClass}
                    required
                  />
                </div>

                <div className="md:col-span-2 space-y-2.5">
                  <label htmlFor="imageUrl" className={labelClass}>
                    Image Path or URL *
                  </label>
                  <input
                    type="text"
                    name="imageUrl"
                    id="imageUrl"
                    value={formData.imageUrl}
                    onChange={handleChange}
                    className={fieldClass}
                    required
                  />
                  {formData.imageUrl && (
                    <div className="rounded-sm border border-secondary-200 bg-[#FAFAFB] overflow-hidden max-w-xs">
                      <VehicleImage
                        src={formData.imageUrl}
                        alt={`${formData.make} ${formData.model}`}
                        className="w-full h-36 object-cover"
                      />
                    </div>
                  )}
                </div>

                <div className="md:col-span-2">
                  <label htmlFor="description" className={labelClass}>
                    Detailed Description
                  </label>
                  <textarea
                    name="description"
                    id="description"
                    rows={3}
                    value={formData.description}
                    onChange={handleChange}
                    className={fieldClass}
                  />
                </div>

                <div className="md:col-span-2">
                  <ToggleSwitch
                    label="Available for rent"
                    checked={formData.available}
                    onChange={handleAvailableToggle}
                  />
                </div>
              </div>

              {submitError && (
                <div className="p-3 bg-red-50 text-red-700 border border-red-200 rounded-sm text-sm flex items-start gap-2">
                  <AlertCircle size={16} className="mt-0.5 flex-shrink-0" />
                  <span>{submitError}</span>
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-3 pt-2 border-t border-secondary-200">
                <Link to="/vehicles/list">
                  <Button type="button" variant="outline">
                    Cancel
                  </Button>
                </Link>
                <Button type="submit" isLoading={isSubmitting}>
                  Save Changes
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <SuccessModal
          isOpen={isSuccessModalOpen}
          onClose={handleSuccessModalClose}
          title="Vehicle Updated!"
          message="Your vehicle listing has been updated cleanly."
        />
      </div>
    </div>
  );
};

export default EditVehiclePage;
