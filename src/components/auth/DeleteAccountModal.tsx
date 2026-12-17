import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Button from '../ui/Button';
import { useAuthStore } from '../../store/authStore';

interface DeleteAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const DeleteAccountModal: React.FC<DeleteAccountModalProps> = ({
  isOpen,
  onClose,
}) => {
  const navigate = useNavigate();
  const { deleteAccount } = useAuthStore();
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleDeleteAccount = async () => {
    try {
      setIsDeleting(true);
      setError(null);
      await deleteAccount();
      navigate('/');
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex min-h-screen items-center justify-center p-4">
        <div
          className="fixed inset-0 bg-secondary-950/60 backdrop-blur-xs transition-opacity"
          onClick={onClose}
        />

        <div
          role="dialog"
          aria-modal="true"
          className="relative z-10 overflow-hidden rounded-sm bg-white border border-secondary-200 p-6 shadow-card-hover w-full max-w-lg"
        >
          <div className="sm:flex sm:items-start gap-4">
            <div className="mx-auto flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-sm bg-red-50 border border-red-200 sm:mx-0">
              <AlertTriangle className="h-5 w-5 text-red-600" />
            </div>
            <div className="mt-3 text-center sm:mt-0 sm:text-left">
              <h3 className="text-lg font-bold text-secondary-900">
                Delete Account
              </h3>
              <p className="mt-2 text-sm text-secondary-600 leading-relaxed">
                Are you sure you want to delete your account? This action cannot
                be undone. All your data will be permanently removed.
              </p>

              {error && (
                <div className="mt-3 rounded-sm border border-red-200 bg-red-50 p-3">
                  <p className="text-sm text-red-700">{error}</p>
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
            <Button onClick={onClose} variant="outline" disabled={isDeleting}>
              Cancel
            </Button>
            <Button
              onClick={handleDeleteAccount}
              isLoading={isDeleting}
              variant="danger"
            >
              Delete Account
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DeleteAccountModal;
