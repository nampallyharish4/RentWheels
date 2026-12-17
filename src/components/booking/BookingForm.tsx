import React, { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, MapPin } from 'lucide-react';
import Card, { CardContent, CardHeader } from '../ui/Card';
import Button from '../ui/Button';
import Input from '../ui/Input';
import SearchableLocationSelect from '../ui/SearchableLocationSelect';
import VehicleImage from '../vehicles/VehicleImage';
import { useBookingStore } from '../../store/bookingStore';
import { useVehicleStore } from '../../store/vehicleStore';
import { format, addDays } from 'date-fns';
import type { BookingFormData } from '../../types';
import {
  calculateBookingCost,
  formatDailyRate,
} from '../../utils/vehicleDisplay';

interface BookingFormProps {
  onSubmit: (data: BookingFormData) => void;
  dailyRate: number;
  defaultStartDate: string;
  defaultEndDate: string;
  isSubmitting?: boolean;
}

// List of locations
const locations = [
  'Banjara Hills',
  'Dilsukhnagar',
  'Koti',
  'Punjagutta',
  'Begumpet',
  'Jubilee Hills',
  'Mehdipatnam',
  'Ameerpet',
  'Abids',
  'A C Guards',
  'Abids Road',
  'Adarsh Nagar',
  'Adikmet',
  'Afzal Gunj',
  'Aghapura',
  'Ahmed Nagar',
  'Akbar Road',
  'Aliabad',
  'Amberpet',
  'Ameerpet X Road',
  'Anand Nagar Colony',
  'Ashok Nagar',
  'Asif Nagar',
  'Attapur',
  'Attapur Ring Road',
  'Auto Nagar',
  'Azamabad',
  'Bachpally',
  'Badi Chowdi',
  'Bagh Amberpet',
  'Bagh Lingampally',
  'Bahadurpura',
  'Bahadurpally',
  'Bairamalguda',
  'Bakaram',
  'Bala Nagar',
  'Balapur',
  'Balkampet',
  'Bandlaguda',
  'Bank Street',
  'Bansilal Pet',
  'Bansilalpet',
  'Bapuji Nagar',
  'Barkas',
  'Barkatpura',
  'Basheer Bagh',
  'Bazar Ghat',
  'Begum Bazaar',
  'Bhagya Nagar Colony',
  'Bharat Nagar',
  'BHEL',
  'Bholakpur',
  'BK Guda',
  'Boggulakunta',
  'Bollaram',
  'Borabanda',
  'Boyiguda',
  'Chaderghat',
  'Chaitanyapuri',
  'Champapet',
  'Chanchalguda',
  'Chanda Nagar',
  'Chandrayanagutta',
  'Chappal Bazaar',
  'Chapel Road',
  'Char Kaman',
  'Charminar',
  'Chatta Bazar',
  'Chikkadpalli',
  'Chilakalguda',
  'Chintal',
  'Chintal Basti',
  'Chintalkunta',
  'Chirag Ali Lane',
  'Chudi Bazaar',
  'D D Colony',
  'Dabeerpura',
  'Dabeerpura North',
  'Darus Salam',
  'Darulshifa',
  'Defence Colony',
  'Dharam Karan Road',
  'Diamond Point',
  'Dilshad Nagar',
  'Dilsukhnagar Main Road',
  'Domalguda',
  'Doodh Bowli',
  'Dwarkapuri Colony',
  'ECIL',
  'Edi Bazar North',
  'Erragadda',
  'Erramanzil',
  'Erramanzil Colony',
  'Esamiya Bazaar',
  'Falaknuma',
  'Fateh Darwaza',
  'Fateh Maidan',
  'Fathenagar',
  'Feelkhana',
  'Ferozguda',
  'Film Nagar',
  'Gachibowli',
  'Gaddi Annaram',
  'Gagan Mahal',
  'Gaghan Pahad',
  'Gandhi Nagar',
  'Gandhipet',
  'Gandhipet Road',
  'General Bazaar',
  'Ghansi Bazaar',
  'Golconda',
  'Golconda X Roads',
  'Gosha Mahal',
  'Gowliguda',
  'Gowliguda Chaman',
  'Greenlands',
  'Gudimalkapur',
  'Gudimalkapur New Po',
  'Gulzar House',
  'Gun Foundry',
  'Hafizpet',
  'Hakimpet',
  'Hanuman Tekdi',
  'Haribowli',
  'Hastinapuram',
  'Hayat Nagar',
  'Hitech City',
  'Hill Fort',
  'Hill Fort Road',
  'Himayat Nagar',
  'Himayat Sagar',
  'Hmt Road',
  'Humayun Nagar',
  'Hussaini Alam',
  'Hyder Nagar',
  'Hyderguda',
  'Ibrahim Bagh',
  'Ibrahimpatnam',
  'Inder Bagh',
  'Indira Park',
  'Jagadgiri Gutta',
  'Jagdish Market',
  'Jahanuma',
  'Jam Bagh',
  'Jamia Osmania',
  'Jawahar Nagar',
  'Jawaharlal Nehru Road',
  'Jeedimetla',
  'Kachiguda',
  'Kachiguda X Road',
  'Kakatiya Nagar',
  'Kalasiguda',
  'Kali Khabar',
  'Kali Kaman',
  'Kalyan Nagar',
  'Kamala Nagar',
  'Kamala Puri Colony',
  'Kamla Nagar',
  'Kanchan Bagh',
  'Karmanghat',
  'Karwan',
  'Katedan',
  'Kavadiguda',
  'Kesav Giri',
  'Khairatabad',
  'King Koti',
  'Kishan Bagh',
  'Kishan Gunj',
  'Kompally',
  'Kondapur',
  'Kothaguda',
  'Kothapet',
  'Kukatpally Housing Board Colony',
  'Krishna Nagar',
  'Kukatpally',
  'Kummari Guda',
  'Kundan Bagh',
  'LB Nagar',
  'LB Stadium',
  'Laad Bazaar',
  'Lakdikapul',
  'Lal Darwaza',
  'Langer House',
  'Liberty',
  'Lingampalli',
  'Lingampally',
  'Lower Tank Bund Road',
  'Machili Kaman',
  'Madannapet',
  'Madhapur',
  'Madhura Nagar',
  'Madina Colony',
  'Madinaguda',
  'Mahankali Street',
  'Maharaj Gunj',
  'Mahatma Gandhi Road',
  'Malakpet',
  'Mallapur',
  'Mallepally',
  'Mangalhat',
  'Mansoorabad X Road',
  'Maruti Colony',
  'Maruthi Nagar',
  'Masab Tank',
  'Meerpet',
  'Mehboob Ganj',
  'Minister Road',
  'Mir Alam Mandi',
  'Miyapur',
  'Moghalpura',
  'Moinabad',
  'Monda Market',
  'Moosabowli',
  'Moosapet',
  'Moosarambagh',
  'Moti Nagar',
  'Mozamjahi Market',
  'Murad Nagar',
  'Musheerabad',
  'Mylargadda',
  'Nagarjuna Hills',
  'Nagarjuna Sagar Road',
  'Nagole',
  'Nallagutta',
  'Nallakunta',
  'Namalagundu',
  'Nampally',
  'Nampally Station Road',
  'Narayanguda',
  'Nayapul Road',
  'Necklace Road',
  'Nehru Nagar',
  'New Boyiguda',
  'New Malakpet',
  'New Nagole',
  'New Nallakunta',
  'New Osmangunj',
  'Nimboliadda',
  'Nizam Shahi Road',
  'Nizampet',
  'Nizampet Road',
  'Noorkhan Bazaar',
  'Old Boyiguda',
  'Old Malakpet',
  'Old Topkhana',
  'Osman Shahi',
  'Osmangunj',
  'Osmania University',
  'P&T Colony',
  'Padma Rao Nagar',
  'Pan Bazar',
  'Panjagutta',
  'Paradise',
  'Paradise Circle',
  'Patancheru',
  'Patel Market',
  'Pathargatti',
  'Penderghast Road',
  'Pragathi Nagar',
  'Prakash Nagar',
  'Prasanth Nagar',
  'Purana Pul',
  'Purani Haveli',
  'Putlibowli',
  'Quthbullapur',
  'RR District',
  'Raj Bhavan Road',
  'Rajendra Nagar',
  'Ram Nagar',
  'Ram Nagar Cross Road',
  'Ramachandra Puram',
  'Ramakrishnapuram',
  'Ramakrishnapuram Road',
  'Ramanthapur',
  'Ramgopalpet',
  'Ramkote',
  'Ramnagar Gundu',
  'Ranga Reddy Nagar',
  'Rani Gunj',
  'Rashtrapathi Road',
  'Rasoolpura',
  'Red Hills',
  'Regimental Bazaar',
  'Rethibowli',
  'Risala Bazar',
  'RTC Colony',
  'RTC X Road',
  'S R Nagar',
  'Sagar Road',
  'Saidabad',
  'Saifabad',
  'Saleem Nagar',
  'Sanath Nagar',
  'Santosh Nagar',
  'Saroor Nagar',
  'Secretariat',
  'Sitaram Bagh',
  'Serilingampally',
  'Shah Ali Banda',
  'Shahpur Nagar',
  'Shaikpet',
  'Shamshabad',
  'Shamsher Gunj',
  'Shanker Mutt',
  'Shanti Nagar',
  'Shapur Nagar',
  'Shivaji Nagar',
  'Shivam Road',
  'Shivarampally',
  'Siddarth Nagar',
  'Siddiamber Bazaar',
  'Sindhi Colony',
  'Sitaphal Mandi',
  'Somajiguda',
  'Somajiguda Circle',
  'Sri Krishna Nagar',
  'Sri Nagar',
  'Srinagar Colony',
  'Srinagar Colony Main Road',
  'Srinivasa Nagar',
  'Sultan Bazaar',
  'Talab Katta',
  'Tank Bund',
  'Tank Bund Road',
  'Tara Nagar',
  'Tarnaka',
  'Tilak Nagar',
  'Tilak Road',
  'Toli Chowki',
  'Troop Bazaar',
  'Uppuguda',
  'Vanasthalipuram',
  'Vasavi Nagar',
  'Vengal Rao Nagar',
  'Venkatapuram',
  'Vidya Nagar',
  'Vijaya Nagar Colony',
  'Vikas Nagar',
  'Vinayakarao Nagar',
  'Vittalwadi',
  'Warasiguda',
  'Yakutpura',
  'Yellareddyguda',
  'Yusuf Bazar',
  'Yousufguda',
  'Zamistanpur',
];

export function BookingForm({
  onSubmit,
  dailyRate,
  defaultStartDate,
  defaultEndDate,
  isSubmitting = false,
}: BookingFormProps) {
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
    control,
  } = useForm<BookingFormData>({
    defaultValues: {
      startDate: defaultStartDate,
      endDate: defaultEndDate,
      pickupAddress: '',
      dropoffAddress: '',
    },
  });

  const today = format(new Date(), 'yyyy-MM-dd');
  const startDate = watch('startDate');
  const endDate = watch('endDate');

  const cost = useMemo(
    () => calculateBookingCost(startDate, endDate, dailyRate),
    [startDate, endDate, dailyRate]
  );

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          label="Start Date"
          id="startDate"
          type="date"
          min={today}
          {...register('startDate', { required: 'Start date is required' })}
          error={errors.startDate?.message}
        />

        <Input
          label="End Date"
          id="endDate"
          type="date"
          min={startDate || today}
          {...register('endDate', { required: 'End date is required' })}
          error={errors.endDate?.message}
        />
      </div>

      {!cost.isValidRange && cost.errorMessage && (
        <div className="flex items-start gap-2 rounded-sm border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle size={16} className="mt-0.5 flex-shrink-0" />
          <span>{cost.errorMessage}</span>
        </div>
      )}

      <SearchableLocationSelect
        label="Pickup Address"
        id="pickupAddress"
        options={locations}
        placeholder="Enter pickup location"
        name="pickupAddress"
        control={control}
        error={errors.pickupAddress?.message}
      />

      <SearchableLocationSelect
        label="Drop-off Address"
        id="dropoffAddress"
        options={locations}
        placeholder="Enter drop-off location"
        name="dropoffAddress"
        control={control}
        error={errors.dropoffAddress?.message}
      />

      {cost.isValidRange && (
        <div className="rounded-sm border border-secondary-200 bg-[#F7F7F8] p-4 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-secondary-500">
            Rental Cost Summary
          </p>
          <div className="flex items-center justify-between text-sm text-secondary-700">
            <span>
              {formatDailyRate(cost.dailyRate)} × {cost.days}{' '}
              {cost.days === 1 ? 'day' : 'days'}
            </span>
            <span className="font-medium tabular-nums">
              {formatDailyRate(cost.totalPrice)}
            </span>
          </div>
          <div className="flex items-center justify-between border-t border-secondary-200 pt-2">
            <span className="text-sm font-bold uppercase tracking-wide text-secondary-900">
              Total Estimated Cost
            </span>
            <span className="font-display text-2xl font-bold text-primary-600 tabular-nums">
              {formatDailyRate(cost.totalPrice)}
            </span>
          </div>
        </div>
      )}

      <Button
        type="submit"
        size="lg"
        isLoading={isSubmitting}
        disabled={isSubmitting || !cost.isValidRange}
        fullWidth
      >
        {isSubmitting ? 'Creating Booking...' : 'Proceed to Payment'}
      </Button>
    </form>
  );
}

const BookingFormComponent: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { selectedVehicle } = useVehicleStore();
  const { setBookingFormData, vehicleId, createBooking } = useBookingStore();

  const [isBookingLoading, setIsBookingLoading] = React.useState(false);
  const [bookingError, setBookingError] = React.useState<string | null>(null);

  const defaultStartDate =
    searchParams.get('startDate') || format(new Date(), 'yyyy-MM-dd');
  const defaultEndDate =
    searchParams.get('endDate') || format(addDays(new Date(), 1), 'yyyy-MM-dd');

  const onSubmit = async (data: BookingFormData) => {
    const resolvedVehicleId = vehicleId || selectedVehicle?.id;
    if (!selectedVehicle || !resolvedVehicleId) {
      navigate('/vehicles');
      return;
    }

    setBookingFormData(data);
    setIsBookingLoading(true);
    setBookingError(null);

    try {
      const bookingId = await createBooking(
        data,
        resolvedVehicleId,
        selectedVehicle.dailyRate
      );
      navigate(`/booking/payment/${bookingId}`);
    } catch (error) {
      console.error('Failed to create booking', error);
      setBookingError((error as Error).message);
    } finally {
      setIsBookingLoading(false);
    }
  };

  if (!selectedVehicle) {
    return (
      <div className="flex justify-center items-center min-h-[360px]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600" />
      </div>
    );
  }

  return (
    <Card>
      <CardHeader className="bg-secondary-50/70">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <VehicleImage
            src={selectedVehicle.imageUrl}
            alt={`${selectedVehicle.make} ${selectedVehicle.model}`}
            className="w-full sm:w-28 h-20 object-cover rounded-sm border border-secondary-200 flex-shrink-0"
          />
          <div className="flex-1 min-w-0">
            <h2 className="font-display text-2xl font-bold uppercase tracking-tight text-secondary-900 truncate">
              {selectedVehicle.make} {selectedVehicle.model} ({selectedVehicle.year})
            </h2>
            <p className="text-xs text-secondary-600 flex items-center gap-1 mt-0.5">
              <MapPin size={13} className="text-primary-600 flex-shrink-0" />
              <span className="truncate">{selectedVehicle.location}</span>
            </p>
            <p className="text-sm font-bold text-primary-600 mt-1 tabular-nums">
              {formatDailyRate(selectedVehicle.dailyRate)}{' '}
              <span className="text-xs font-normal text-secondary-500">
                / day
              </span>
            </p>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {bookingError && (
          <div className="flex items-start gap-2 rounded-sm border border-red-200 bg-red-50 p-3 text-sm text-red-700 mb-5">
            <AlertCircle size={16} className="mt-0.5 flex-shrink-0" />
            <span>{bookingError}</span>
          </div>
        )}

        <BookingForm
          onSubmit={onSubmit}
          dailyRate={selectedVehicle.dailyRate}
          defaultStartDate={defaultStartDate}
          defaultEndDate={defaultEndDate}
          isSubmitting={isBookingLoading}
        />
      </CardContent>
    </Card>
  );
};

export default BookingFormComponent;
