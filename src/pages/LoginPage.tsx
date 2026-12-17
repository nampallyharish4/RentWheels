import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, AlertCircle, CheckCircle } from 'lucide-react';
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

const LoginPage = () => {
  const navigate = useNavigate();
  const { login, resendConfirmationEmail } = useAuthStore();
  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [error, setError] = useState('');
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [resendSuccess, setResendSuccess] = useState('');
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showIncorrectPasswordModal, setShowIncorrectPasswordModal] =
    useState(false);
  const [showAccountNotExistModal, setShowAccountNotExistModal] =
    useState(false);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    if (error) setError('');
    if (needsConfirmation) setNeedsConfirmation(false);
    if (resendSuccess) setResendSuccess('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    setNeedsConfirmation(false);
    setResendSuccess('');

    try {
      await login(formData.email, formData.password);
      setShowSuccessModal(true);
    } catch (err: unknown) {
      const classified = classifyAuthError(err);

      if (classified.kind === 'invalid_credentials') {
        setShowIncorrectPasswordModal(true);
      } else if (classified.kind === 'user_not_found') {
        setShowAccountNotExistModal(true);
      } else if (classified.kind === 'email_not_confirmed') {
        setNeedsConfirmation(true);
        setError(classified.message);
      } else {
        setError(classified.message);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    setIsResending(true);
    setResendSuccess('');
    try {
      await resendConfirmationEmail(formData.email);
      setResendSuccess(
        `Confirmation email sent to ${formData.email.trim()}. Please check your inbox and spam folder.`
      );
    } catch (err: unknown) {
      const classified = classifyAuthError(err);
      setError(classified.message);
    } finally {
      setIsResending(false);
    }
  };

  const handleCloseSuccessModal = () => {
    setShowSuccessModal(false);
    navigate('/dashboard');
  };

  return (
    <>
      <div className="min-h-[calc(100vh-4rem)] bg-[#F7F7F8] flex items-center justify-center p-4 py-12">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-600 mb-1.5">
              RentWheels Account
            </p>
            <h1 className="font-display text-4xl font-bold uppercase tracking-tight text-secondary-900 mb-1">
              Welcome Back
            </h1>
            <p className="text-sm text-secondary-600">
              Sign in to manage bookings and listed vehicles
            </p>
          </div>

          <Card className="bg-white">
            <CardHeader>
              <h2 className="text-lg font-bold text-secondary-900">Sign In</h2>
              <p className="text-secondary-500 text-xs mt-0.5">
                Please enter your credentials
              </p>
            </CardHeader>

            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-5">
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
                  placeholder="Enter your password"
                  value={formData.password}
                  onChange={handleInputChange}
                  leftIcon={<Lock size={16} className="text-primary-600" />}
                  required
                  autoComplete="current-password"
                />

                {error && (
                  <div className="bg-red-50 border border-red-200 rounded-sm p-3.5 space-y-2.5">
                    <div className="flex items-start gap-2 text-red-700 text-sm">
                      <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </div>
                    {needsConfirmation && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        fullWidth
                        isLoading={isResending}
                        onClick={handleResendConfirmation}
                      >
                        Resend Confirmation Email
                      </Button>
                    )}
                  </div>
                )}

                {resendSuccess && (
                  <div className="bg-green-50 border border-green-200 rounded-sm p-3 flex items-start gap-2 text-green-800 text-sm">
                    <CheckCircle size={16} className="flex-shrink-0 mt-0.5" />
                    <span>{resendSuccess}</span>
                  </div>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  isLoading={isLoading}
                >
                  {isLoading ? 'Signing in...' : 'Sign In'}
                </Button>
              </form>
            </CardContent>

            <CardFooter className="text-center">
              <p className="text-sm text-secondary-600">
                Don&apos;t have an account?{' '}
                <Link
                  to="/signup"
                  className="font-semibold text-primary-600 hover:text-primary-700 transition-colors"
                >
                  Sign up
                </Link>
              </p>
            </CardFooter>
          </Card>
        </div>
      </div>

      <SuccessModal
        isOpen={showSuccessModal}
        onClose={handleCloseSuccessModal}
        title="Login Successful!"
        message="Welcome back! You have successfully logged in to your account."
      />

      <SuccessModal
        isOpen={showIncorrectPasswordModal}
        onClose={() => setShowIncorrectPasswordModal(false)}
        title="Invalid Credentials"
        message="The email or password you entered is incorrect. Please try again or create a new account."
        error
      />

      <SuccessModal
        isOpen={showAccountNotExistModal}
        onClose={() => setShowAccountNotExistModal(false)}
        title="Account Doesn't Exist"
        message="No account found with this email address. Please check your email or sign up."
        error
      />
    </>
  );
};

export default LoginPage;