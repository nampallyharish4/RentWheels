import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User,
  Phone,
  Image as ImageIcon,
  AlertCircle,
  CheckCircle,
  ArrowLeft,
} from 'lucide-react';
import Input from '../components/ui/Input';
import Card, { CardContent, CardHeader } from '../components/ui/Card';
import { useAuthStore } from '../store/authStore';
import Button from '../components/ui/Button';

const EditProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { user, profile, updateProfile } = useAuthStore();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [formData, setFormData] = useState({
    full_name: profile?.full_name || '',
    phone_number: profile?.phone_number || '',
    avatar_url: profile?.avatar_url || '',
  });

  useEffect(() => {
    if (!user || !profile) {
      navigate('/login');
    }
  }, [user, profile, navigate]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    if (error) setError('');
    if (successMessage) setSuccessMessage('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    setSuccessMessage('');

    try {
      if (!profile?.id) {
        throw new Error('User profile not loaded.');
      }
      await updateProfile({
        id: profile.id,
        ...formData,
      });
      setSuccessMessage('Profile updated successfully.');
    } catch (err) {
      setError('Failed to update profile. Please try again.');
      console.error('Profile update error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  if (!user || !profile) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F7F7F8] flex justify-center items-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600" />
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F7F7F8] py-8 px-4">
      <div className="container mx-auto max-w-2xl">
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
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary-600 mb-1">
              Account Settings
            </p>
            <h1 className="font-display text-3xl font-bold uppercase tracking-tight text-secondary-900">
              Edit Profile
            </h1>
            <p className="text-sm text-secondary-600 mt-1">
              Update your contact details and account information.
            </p>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-5">
              <Input
                id="full_name"
                name="full_name"
                label="Full Name"
                value={formData.full_name}
                onChange={handleInputChange}
                placeholder="Enter your full name"
                leftIcon={<User size={16} />}
                required
              />

              <Input
                id="phone_number"
                name="phone_number"
                label="Phone Number"
                value={formData.phone_number}
                onChange={handleInputChange}
                placeholder="Enter your phone number"
                leftIcon={<Phone size={16} />}
                type="tel"
              />

              <Input
                id="avatar_url"
                name="avatar_url"
                label="Profile Picture URL"
                value={formData.avatar_url}
                onChange={handleInputChange}
                placeholder="https://example.com/avatar.jpg"
                leftIcon={<ImageIcon size={16} />}
              />

              {error && (
                <div className="flex items-start gap-2 rounded-sm border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  <AlertCircle size={16} className="mt-0.5 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {successMessage && (
                <div className="flex items-start gap-2 rounded-sm border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                  <CheckCircle size={16} className="mt-0.5 flex-shrink-0" />
                  <span>{successMessage}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-secondary-200">
                <Link to="/dashboard">
                  <Button type="button" variant="outline">
                    Back to Dashboard
                  </Button>
                </Link>
                <Button type="submit" isLoading={isLoading}>
                  {isLoading ? 'Updating...' : 'Update Profile'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default EditProfilePage;
