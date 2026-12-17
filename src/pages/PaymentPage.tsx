import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  CreditCard,
  Calendar,
  Lock,
  Smartphone,
  Wallet,
  ArrowLeft,
  AlertCircle,
} from 'lucide-react';
import { format } from 'date-fns';
import Button from '../components/ui/Button';
import Card, { CardContent, CardHeader } from '../components/ui/Card';
import { useAuthStore } from '../store/authStore';
import { useBookingStore } from '../store/bookingStore';
import { supabase } from '../lib/supabase';
import { formatDailyRate } from '../utils/vehicleDisplay';

type PaymentMethod = 'credit' | 'debit' | 'upi';

const PaymentPage: React.FC = () => {
  const { bookingId } = useParams<{ bookingId: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const {
    selectedBookingDetails,
    fetchBookingWithVehicleDetails,
    isDetailsLoading: bookingLoading,
  } = useBookingStore();

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('credit');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    cardNumber: '',
    cardName: '',
    expiryDate: '',
    cvv: '',
    upiId: '',
  });

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (bookingId) {
      fetchBookingWithVehicleDetails(bookingId);
    }
  }, [bookingId, user, navigate, fetchBookingWithVehicleDetails]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    if (error) setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingId) {
      setError('Booking reference is missing.');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      const amountToPay = selectedBookingDetails?.totalPrice ?? 0;
      const transactionId = `RW-${Date.now().toString(36).toUpperCase()}`;

      const { data: paymentRow, error: paymentError } = await supabase
        .from('payments')
        .insert([
          {
            booking_id: bookingId,
            amount: amountToPay,
            status: 'completed',
            payment_method: paymentMethod,
            transaction_id: transactionId,
          },
        ])
        .select('id')
        .single();

      if (paymentError) {
        throw paymentError;
      }

      const { error: bookingUpdateError } = await supabase
        .from('bookings')
        .update({
          status: 'confirmed',
          payment_id: paymentRow?.id ?? null,
        })
        .eq('id', bookingId);

      if (bookingUpdateError) {
        throw bookingUpdateError;
      }

      navigate(`/booking/confirmation/${bookingId}`);
    } catch (err) {
      console.error('Payment processing error:', err);
      setError(
        (err as Error).message || 'Payment failed. Please verify details and retry.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const inputClass =
    'block w-full rounded-sm border border-secondary-300 bg-white px-3.5 py-2.5 text-sm text-secondary-900 placeholder:text-secondary-400 focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-600/20';

  const renderCardForm = () => (
    <div className="space-y-4">
      <div>
        <label
          htmlFor="cardNumber"
          className="block text-xs font-semibold uppercase tracking-wider text-secondary-700 mb-1.5"
        >
          Card Number
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <CreditCard className="h-4 w-4 text-secondary-400" />
          </div>
          <input
            type="text"
            id="cardNumber"
            name="cardNumber"
            value={formData.cardNumber}
            onChange={handleInputChange}
            placeholder="1234 5678 9012 3456"
            className={`${inputClass} pl-10 tabular-nums`}
            required
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="cardName"
          className="block text-xs font-semibold uppercase tracking-wider text-secondary-700 mb-1.5"
        >
          Card Holder Name
        </label>
        <input
          type="text"
          id="cardName"
          name="cardName"
          value={formData.cardName}
          onChange={handleInputChange}
          placeholder="Full name on card"
          className={inputClass}
          required
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="expiryDate"
            className="block text-xs font-semibold uppercase tracking-wider text-secondary-700 mb-1.5"
          >
            Expiry Date
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Calendar className="h-4 w-4 text-secondary-400" />
            </div>
            <input
              type="text"
              id="expiryDate"
              name="expiryDate"
              value={formData.expiryDate}
              onChange={handleInputChange}
              placeholder="MM/YY"
              className={`${inputClass} pl-10 tabular-nums`}
              required
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="cvv"
            className="block text-xs font-semibold uppercase tracking-wider text-secondary-700 mb-1.5"
          >
            CVV
          </label>
          <input
            type="password"
            id="cvv"
            name="cvv"
            value={formData.cvv}
            onChange={handleInputChange}
            placeholder="•••"
            maxLength={4}
            className={`${inputClass} tabular-nums`}
            required
          />
        </div>
      </div>
    </div>
  );

  const renderUPIForm = () => (
    <div>
      <label
        htmlFor="upiId"
        className="block text-xs font-semibold uppercase tracking-wider text-secondary-700 mb-1.5"
      >
        UPI ID
      </label>
      <div className="relative">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <Smartphone className="h-4 w-4 text-secondary-400" />
        </div>
        <input
          type="text"
          id="upiId"
          name="upiId"
          value={formData.upiId}
          onChange={handleInputChange}
          placeholder="username@upi"
          className={`${inputClass} pl-10`}
          required
        />
      </div>
      <p className="mt-1.5 text-xs text-secondary-500">
        Enter your UPI ID to confirm payment instantly.
      </p>
    </div>
  );

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F7F7F8] py-8 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="mb-4">
          <Link
            to={bookingId ? `/booking-details/${bookingId}` : '/dashboard'}
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-secondary-600 hover:text-primary-600 transition-colors"
          >
            <ArrowLeft size={14} />
            Back to Booking
          </Link>
        </div>

        <Card>
          <CardHeader className="bg-secondary-900 text-white border-b-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary-400">
                  Checkout
                </p>
                <h1 className="font-display text-3xl font-bold uppercase tracking-tight text-white">
                  Payment Details
                </h1>
              </div>
              <div className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-secondary-300">
                <Lock size={14} className="text-primary-400" />
                <span>Secure Checkout</span>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-6">
            {bookingLoading && !selectedBookingDetails ? (
              <div className="py-6 flex justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary-600" />
              </div>
            ) : selectedBookingDetails ? (
              <div className="rounded-sm border border-secondary-200 bg-[#F7F7F8] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-secondary-500">
                    Booking Summary
                  </p>
                  <p className="font-display text-xl font-bold uppercase text-secondary-900 mt-0.5">
                    {selectedBookingDetails.vehicle?.make}{' '}
                    {selectedBookingDetails.vehicle?.model}
                  </p>
                  <p className="text-xs text-secondary-600 mt-0.5">
                    {format(
                      new Date(selectedBookingDetails.startDate),
                      'MMM dd, yyyy'
                    )}{' '}
                    –{' '}
                    {format(
                      new Date(selectedBookingDetails.endDate),
                      'MMM dd, yyyy'
                    )}
                  </p>
                </div>
                <div className="sm:text-right">
                  <p className="text-xs font-semibold uppercase tracking-wider text-secondary-500">
                    Amount Due
                  </p>
                  <p className="font-display text-3xl font-bold text-primary-600 tabular-nums">
                    {formatDailyRate(selectedBookingDetails.totalPrice)}
                  </p>
                </div>
              </div>
            ) : null}

            {/* Payment Method Selection */}
            <div>
              <p className="block text-xs font-semibold uppercase tracking-wider text-secondary-700 mb-2.5">
                Select Payment Method
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('credit')}
                  className={`flex items-center justify-center p-3.5 rounded-sm border text-sm font-semibold transition-colors ${
                    paymentMethod === 'credit'
                      ? 'border-primary-600 bg-primary-50 text-secondary-900'
                      : 'border-secondary-200 bg-white text-secondary-700 hover:border-secondary-300'
                  }`}
                >
                  <CreditCard className="h-4 w-4 mr-2 text-primary-600" />
                  <span>Credit Card</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('debit')}
                  className={`flex items-center justify-center p-3.5 rounded-sm border text-sm font-semibold transition-colors ${
                    paymentMethod === 'debit'
                      ? 'border-primary-600 bg-primary-50 text-secondary-900'
                      : 'border-secondary-200 bg-white text-secondary-700 hover:border-secondary-300'
                  }`}
                >
                  <Wallet className="h-4 w-4 mr-2 text-primary-600" />
                  <span>Debit Card</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('upi')}
                  className={`flex items-center justify-center p-3.5 rounded-sm border text-sm font-semibold transition-colors ${
                    paymentMethod === 'upi'
                      ? 'border-primary-600 bg-primary-50 text-secondary-900'
                      : 'border-secondary-200 bg-white text-secondary-700 hover:border-secondary-300'
                  }`}
                >
                  <Smartphone className="h-4 w-4 mr-2 text-primary-600" />
                  <span>UPI</span>
                </button>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-sm border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle size={16} className="mt-0.5 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              {paymentMethod === 'upi' ? renderUPIForm() : renderCardForm()}

              <div className="pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  isLoading={isProcessing}
                >
                  {isProcessing
                    ? 'Processing Payment...'
                    : selectedBookingDetails
                      ? `Pay ${formatDailyRate(selectedBookingDetails.totalPrice)}`
                      : 'Confirm Payment'}
                </Button>
              </div>
            </form>

            <p className="text-center text-xs text-secondary-500">
              Encrypted checkout · Instant booking confirmation
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default PaymentPage;
