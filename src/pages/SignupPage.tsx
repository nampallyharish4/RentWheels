import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, User, AlertCircle } from 'lucide-react';
import Card, {
  CardContent,
  CardHeader,
  CardFooter,
} from '../components/ui/Card';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import { useAuthStore } from '../store/authStore';
import SuccessModal from '../components/ui/SuccessModal';
import { classifyAuthError } from '../utils/authErrors';

const SignupPage = () => {
  const navigate = useNavigate();
  const { signup } = useAuthStore();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [nextRoute, setNextRoute] = useState('/verify-email');
  const [userEmail, setUserEmail] = useState('');
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    full_name: '',
  });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    if (error) setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      setIsLoading(false);
      return;
    }

    if (formData.password.length < 8) {
      setError('Password must be at least 8 characters long');
      setIsLoading(false);
      return;
    }

    try {
      const target = await signup(
        formData.email,
        formData.password,
        formData.full_name
      );

      setUserEmail(formData.email.trim());
      setNextRoute(target === '/dashboard' ? '/dashboard' : '/verify-email');
      setShowModal(true);
    } catch (err: unknown) {
      setError(classifyAuthError(err).message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setFormData({
      email: '',
      password: '',
      confirmPassword: '',
      full_name: '',
    });
    navigate(nextRoute);
  };

  const isAutoConfirmed = nextRoute === '/dashboard';

  return (
    <>
      <div className="min-h-[calc(100vh-4rem)] bg-[#F7F7F8] flex items-center justify-center p-4 py-12">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-600 mb-1.5">
              Join RentWheels
            </p>
            <h1 className="font-display text-4xl font-bold uppercase tracking-tight text-secondary-900 mb-1">
              Create Account
            </h1>
            <p className="text-sm text-secondary-600">
              Start booking or listing vehicles in minutes
            </p>
          </div>

          <Card className="bg-white">
            <CardHeader>
              <h2 className="text-lg font-bold text-secondary-900">Sign Up</h2>
              <p className="text-secondary-500 text-xs mt-0.5">
                Fill in your details to create an account
              </p>
            </CardHeader>

            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <Input
                  id="full_name"
                  name="full_name"
                  type="text"
                  label="Full Name"
                  placeholder="Enter your full name"
                  value={formData.full_name}
                  onChange={handleInputChange}
                  leftIcon={<User size={16} className="text-primary-600" />}
                  required
                  autoComplete="name"
                />

                <Input
                  id="email"
                  name="email"
                  type="email"
                  label="Email Address"
                  placeholder="Enter your email"
                  value={formData.email}
                  onChange={handleInputChange}
                  leftIcon={<Mail size={16} className="text-primary-600" />}
                  required
                  autoComplete="email"
                />

                <Input
                  id="password"
                  name="password"
                  type="password"
                  label="Password"
                  placeholder="Create a password (min 8 chars)"
                  value={formData.password}
                  onChange={handleInputChange}
                  leftIcon={<Lock size={16} className="text-primary-600" />}
                  required
                  autoComplete="new-password"
                />

                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  label="Confirm Password"
                  placeholder="Confirm your password"
                  value={formData.confirmPassword}
                  onChange={handleInputChange}
                  leftIcon={<Lock size={16} className="text-primary-600" />}
                  required
                  autoComplete="new-password"
                />

                {error && (
                  <div className="flex items-start gap-2 text-red-700 text-sm bg-red-50 border border-red-200 p-3 rounded-sm">
                    <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  isLoading={isLoading}
                >
                  {isLoading ? 'Creating Account...' : 'Create Account'}
                </Button>
              </form>
            </CardContent>

            <CardFooter className="text-center">
              <p className="text-sm text-secondary-600">
                Already have an account?{' '}
                <Link
                  to="/login"
                  className="font-semibold text-primary-600 hover:text-primary-700 transition-colors"
                >
                  Sign in
                </Link>
              </p>
            </CardFooter>
          </Card>
        </div>
      </div>

      <SuccessModal
        isOpen={showModal}
        onClose={handleCloseModal}
        title={isAutoConfirmed ? 'Account Created!' : 'Verify Your Email'}
        message={
          isAutoConfirmed
            ? `Welcome to RentWheels, ${userEmail}! Your account is active and ready.`
            : `We've sent a verification email to ${userEmail}. Please check your inbox and click the confirmation link before signing in.`
        }
      />
    </>
  );
};

export default SignupPage;