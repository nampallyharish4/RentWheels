import React, { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Mail, ArrowLeft, CheckCircle, AlertCircle } from 'lucide-react';
import Card, {
  CardContent,
  CardHeader,
  CardFooter,
} from '../components/ui/Card';
import Button from '../components/ui/Button';
import { useAuthStore } from '../store/authStore';
import { classifyAuthError } from '../utils/authErrors';

const VerifyEmailPage: React.FC = () => {
  const { user, resendConfirmationEmail } = useAuthStore();
  const [isResending, setIsResending] = useState(false);
  const [status, setStatus] = useState<{
    success?: string;
    error?: string;
  }>({});

  if (!user) {
    return <Navigate to="/signup" replace />;
  }

  if (user.emailConfirmed) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleResend = async () => {
    setIsResending(true);
    setStatus({});
    try {
      await resendConfirmationEmail(user.email);
      setStatus({
        success: `Verification email resent to ${user.email}. Please check your inbox and spam folder.`,
      });
    } catch (err: unknown) {
      setStatus({
        error: classifyAuthError(err).message,
      });
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F7F7F8] flex items-center justify-center p-4 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="mx-auto w-14 h-14 bg-secondary-900 rounded-sm flex items-center justify-center mb-4">
            <Mail className="h-7 w-7 text-primary-500" />
          </div>
          <h1 className="font-display text-4xl font-bold uppercase tracking-tight text-secondary-900 mb-1">
            Check Your Email
          </h1>
          <p className="text-sm text-secondary-600">
            We&apos;ve sent a verification link to <strong>{user.email}</strong>
          </p>
        </div>

        <Card className="bg-white">
          <CardHeader>
            <h2 className="text-lg font-bold text-secondary-900">
              Verify Your Email
            </h2>
            <p className="text-secondary-500 text-xs mt-0.5">
              Please open your email inbox and click the confirmation link to
              activate your account
            </p>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="bg-secondary-50 border border-secondary-200 rounded-sm p-4">
              <p className="text-sm text-secondary-700">
                If you don&apos;t see the email in your inbox, check your spam
                folder or resend the link below.
              </p>
            </div>

            {status.success && (
              <div className="p-3 bg-green-50 border border-green-200 rounded-sm flex items-start gap-2 text-green-800 text-sm">
                <CheckCircle size={16} className="flex-shrink-0 mt-0.5" />
                <span>{status.success}</span>
              </div>
            )}

            {status.error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-sm flex items-start gap-2 text-red-700 text-sm">
                <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
                <span>{status.error}</span>
              </div>
            )}

            <Button
              type="button"
              variant="primary"
              fullWidth
              isLoading={isResending}
              onClick={handleResend}
            >
              Resend Verification Email
            </Button>
          </CardContent>

          <CardFooter className="text-center">
            <Link
              to="/login"
              className="inline-flex items-center text-sm font-medium text-secondary-700 hover:text-primary-600 transition-colors"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Sign In
            </Link>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
};

export default VerifyEmailPage;
