import React from 'react';
import Button from './Button';

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
}

const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-secondary-950/60 backdrop-blur-xs flex justify-center items-center z-50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="bg-white border border-secondary-200 rounded-sm shadow-card-hover p-6 max-w-md w-full"
      >
        <h2 className="text-xl font-bold text-secondary-900 mb-3">{title}</h2>
        <p className="text-sm text-secondary-600 mb-6 whitespace-pre-wrap leading-relaxed">
          {message}
        </p>
        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={onClose}>
            {cancelText}
          </Button>
          <Button variant="danger" onClick={onConfirm}>
            {confirmText}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmationModal;
