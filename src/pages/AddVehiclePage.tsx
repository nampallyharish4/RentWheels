import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import Button from '../components/ui/Button';
import Card, { CardContent, CardHeader } from '../components/ui/Card';
import { useVehicleStore } from '../store/vehicleStore';
import { useAuthStore } from '../store/authStore';
import SuccessModal from '../components/ui/SuccessModal';
import VehicleImage from '../components/vehicles/VehicleImage';

interface VehicleFormData {
  make: string;
  model: string;
  year: string;
  price: string;
  location: string;
  imageUrl: string;
  description: string;
  available: boolean;
  type: 'car' | 'bike' | '';
  category: string;
}

const initialFormData: VehicleFormData = {
  make: '',
  model: '',
  year: new Date().getFullYear().toString(),
  price: '',
  location: '',
  imageUrl: '/images/vehicles/camry.jpg',
  description: '',
  available: true,
  type: 'car',
  category: 'sedan',
};

const vehicleCategories = [
  'sedan',
  'suv',
  'compact',
  'luxury',
  'electric',
  'pickup',
  'minivan',
  'convertible',
];

const presetPhotos = [
  { label: 'Sedan', url: '/images/vehicles/camry.jpg' },
  { label: 'SUV', url: '/images/vehicles/crv.jpg' },
  { label: 'Electric', url: '/images/vehicles/model3.jpg' },
  { label: 'Compact', url: '/images/vehicles/civic.jpg' },
  { label: 'Luxury', url: '/images/vehicles/mustang.jpg' },
];

const fieldClass =
  'mt-1.5 block w-full rounded-sm border border-secondary-300 bg-white px-3.5 py-2.5 text-sm text-secondary-900 placeholder:text-secondary-400 focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-600/20';

const labelClass =
  'block text-xs font-semibold uppercase tracking-wider text-secondary-700';

const AddVehiclePage: React.FC = () => {
  const { createVehicle } = useVehicleStore();
  const { profile } = useAuthStore();
  const navigate = useNavigate();
  const [formData, setFormData] = useState<VehicleFormData>(initialFormData);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);
  const [newlyCreatedVehicleId, setNewlyCreatedVehicleId] = useState<
    string | null
  >(null);

  if (!profile) {
    return <Navigate to="/login" replace />;
  }

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    const { name, value, type } = e.target;
    const val =
      type === 'checkbox' ? (e.target as HTMLInputElement).checked : value;
    setFormData((prev) => ({
      ...prev,
      [name]: val,
    }));
    if (submitError) setSubmitError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
        !formData.type ||
        !formData.category
      ) {
        setSubmitError('Please fill in all required fields (*).');
        setIsSubmitting(false);
        return;
      }

      const vehicleDataForStore = {
        make: formData.make.trim(),
        model: formData.model.trim(),
        year: parseInt(formData.year, 10),
        dailyRate: parseFloat(formData.price),
        ownerId: profile.id,
        category: formData.category,
        type: (formData.type === 'bike' ? 'bike' : 'car') as 'car' | 'bike',
        location: formData.location.trim(),
        imageUrl: formData.imageUrl.trim(),
        description: formData.description.trim(),
        available: formData.available,
      };

      const newVehicleId = await createVehicle(vehicleDataForStore);
      setNewlyCreatedVehicleId(newVehicleId);
      setIsSuccessModalOpen(true);
    } catch (error) {
      console.error('Failed to list vehicle:', error);
      setSubmitError(
        (error as Error).message || 'Failed to list vehicle. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSuccessModalClose = () => {
    setIsSuccessModalOpen(false);
    setFormData(initialFormData);
    if (newlyCreatedVehicleId) {
      navigate(`/vehicles/${newlyCreatedVehicleId}`);
    } else {
      navigate('/vehicles/list');
    }
  };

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
              Host Onboarding
            </p>
            <h1 className="font-display text-3xl font-bold uppercase tracking-tight text-secondary-900">
              List Your Vehicle
            </h1>
            <p className="text-sm text-secondary-600 mt-1">
              Provide accurate specifications and pricing to attract renters.
            </p>
          </CardHeader>

          <CardContent>
            {submitError && (
              <div className="mb-5 p-3 bg-red-50 text-red-700 border border-red-200 rounded-sm text-sm flex items-start gap-2">
                <AlertCircle size={16} className="mt-0.5 flex-shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="make" className={labelClass}>
                    Make <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="make"
                    id="make"
                    value={formData.make}
                    onChange={handleChange}
                    required
                    placeholder="e.g., Toyota"
                    className={fieldClass}
                  />
                </div>

                <div>
                  <label htmlFor="model" className={labelClass}>
                    Model <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="model"
                    id="model"
                    value={formData.model}
                    onChange={handleChange}
                    required
                    placeholder="e.g., Camry"
                    className={fieldClass}
                  />
                </div>

                <div>
                  <label htmlFor="year" className={labelClass}>
                    Year <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    name="year"
                    id="year"
                    value={formData.year}
                    onChange={handleChange}
                    required
                    min="1980"
                    max={new Date().getFullYear() + 1}
                    className={`${fieldClass} tabular-nums`}
                    placeholder="e.g., 2024"
                  />
                </div>

                <div>
                  <label htmlFor="price" className={labelClass}>
                    Price per Day (₹) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    name="price"
                    id="price"
                    value={formData.price}
                    onChange={handleChange}
                    required
                    min="100"
                    step="50"
                    className={`${fieldClass} tabular-nums`}
                    placeholder="e.g., 2500"
                  />
                </div>

                <div>
                  <label htmlFor="type" className={labelClass}>
                    Vehicle Type <span className="text-red-500">*</span>
                  </label>
                  <select
                    name="type"
                    id="type"
                    value={formData.type}
                    onChange={handleChange}
                    required
                    className={fieldClass}
                  >
                    <option value="">Select Type</option>
                    <option value="car">Car</option>
                    <option value="bike">Bike</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="category" className={labelClass}>
                    Category <span className="text-red-500">*</span>
                  </label>
                  <select
                    name="category"
                    id="category"
                    value={formData.category}
                    onChange={handleChange}
                    required
                    className={fieldClass}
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
                    Location (City, State) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="location"
                    id="location"
                    value={formData.location}
                    onChange={handleChange}
                    required
                    className={fieldClass}
                    placeholder="e.g., Hyderabad, Telangana"
                  />
                </div>

                <div className="md:col-span-2 space-y-2.5">
                  <label htmlFor="imageUrl" className={labelClass}>
                    Image Path or URL <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="imageUrl"
                    id="imageUrl"
                    value={formData.imageUrl}
                    onChange={handleChange}
                    required
                    className={fieldClass}
                    placeholder="/images/vehicles/camry.jpg or https://..."
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-secondary-500">
                      Studio presets:
                    </span>
                    {presetPhotos.map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() =>
                          setFormData((prev) => ({
                            ...prev,
                            imageUrl: preset.url,
                          }))
                        }
                        className={`px-2.5 py-1 rounded-sm border text-xs font-medium transition-colors ${
                          formData.imageUrl === preset.url
                            ? 'border-primary-600 bg-primary-50 text-primary-700'
                            : 'border-secondary-200 bg-white text-secondary-700 hover:border-secondary-300'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  {formData.imageUrl && (
                    <div className="rounded-sm border border-secondary-200 bg-[#FAFAFB] overflow-hidden max-w-xs">
                      <VehicleImage
                        src={formData.imageUrl}
                        alt="Vehicle preview"
                        className="w-full h-36 object-cover"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="description" className={labelClass}>
                  Detailed Description
                </label>
                <textarea
                  name="description"
                  id="description"
                  rows={4}
                  value={formData.description}
                  onChange={handleChange}
                  className={fieldClass}
                  placeholder="Describe your vehicle's features, condition, and pickup notes for renters..."
                />
              </div>

              <div className="flex items-center gap-2.5">
                <input
                  id="available"
                  name="available"
                  type="checkbox"
                  checked={formData.available}
                  onChange={handleChange}
                  className="h-4 w-4 rounded-sm border-secondary-300 text-primary-600 focus:ring-primary-600"
                />
                <label
                  htmlFor="available"
                  className="text-sm font-medium text-secondary-700"
                >
                  Available for rent immediately
                </label>
              </div>

              <div className="flex flex-wrap justify-end gap-3 pt-2 border-t border-secondary-200">
                <Link to="/vehicles/list">
                  <Button type="button" variant="outline">
                    Cancel
                  </Button>
                </Link>
                <Button type="submit" isLoading={isSubmitting}>
                  {isSubmitting ? 'Listing Vehicle...' : 'List My Vehicle'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <SuccessModal
          isOpen={isSuccessModalOpen}
          onClose={handleSuccessModalClose}
          title="Vehicle Listed!"
          message="Your vehicle has been added to the catalog and is ready for renters to discover."
        />
      </div>
    </div>
  );
};

export default AddVehiclePage;
