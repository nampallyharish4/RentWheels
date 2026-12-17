import React from 'react';
import { CheckCircle, X, Mail } from 'lucide-react';
import Button from './Button';

interface SuccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  message: string;
  error?: boolean;
}

const SuccessModal: React.FC<SuccessModalProps> = ({
  isOpen,
  onClose,
  title,
  message,
  error = false,
}) => {
  if (!isOpen) return null;

  // Check if this is an email verification modal
  const isEmailVerification = title.toLowerCase().includes('verify') || title.toLowerCase().includes('email');

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex min-h-screen items-center justify-center px-4 py-8">
        <div
          className="fixed inset-0 bg-secondary-950/60 backdrop-blur-xs transition-opacity"
          onClick={onClose}
        />

        <div
          role="dialog"
          aria-modal="true"
          className="relative z-10 w-full max-w-sm rounded-sm bg-white border border-secondary-200 p-6 shadow-card-hover"
        >
          <button
            type="button"
            className="absolute right-3 top-3 rounded-sm p-1 text-secondary-400 hover:text-secondary-900 hover:bg-secondary-100 focus:outline-none focus:ring-2 focus:ring-primary-600"
            onClick={onClose}
          >
            <span className="sr-only">Close</span>
            <X className="h-5 w-5" />
          </button>

          <div className="text-center">
            <div
              className={`mx-auto flex h-12 w-12 items-center justify-center rounded-sm ${
                error
                  ? 'bg-red-50 border border-red-200'
                  : isEmailVerification
                    ? 'bg-secondary-100 border border-secondary-200'
                    : 'bg-emerald-50 border border-emerald-200'
              }`}
            >
              {error ? (
                <X className="h-6 w-6 text-red-600" />
              ) : isEmailVerification ? (
                <Mail className="h-6 w-6 text-primary-600" />
              ) : (
                <CheckCircle className="h-6 w-6 text-emerald-600" />
              )}
            </div>
            <h3
              className={`mt-4 text-lg font-bold ${
                error ? 'text-red-700' : 'text-secondary-900'
              }`}
            >
              {title}
            </h3>
            <p className="mt-2 text-sm text-secondary-600">{message}</p>
          </div>

          <div className="mt-6">
            <Button
              onClick={onClose}
              variant={error ? 'danger' : 'primary'}
              fullWidth
            >
              {isEmailVerification ? 'Continue to Sign In' : 'Got it!'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SuccessModal;