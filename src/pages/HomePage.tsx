import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Car,
  ArrowRight,
  MapPin,
  Calendar,
  KeyRound,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  ArrowDown,
} from 'lucide-react';
import Button from '../components/ui/Button';
import FleetCarousel from '../components/vehicles/FleetCarousel';
import FeedbackSection from '../components/feedback/FeedbackSection';
import { useVehicleStore } from '../store/vehicleStore';
import { useAuthStore } from '../store/authStore';
import { DEFAULT_CATALOG_VEHICLES } from '../data/defaultVehicles';
import { buildVehiclesSearchUrl } from '../utils/vehicleDisplay';
import heroDarkCoupe from '../assets/images/hero_dark_coupe_1797489778194.jpg';
import studioFordMustang from '../assets/images/studio_ford_mustang_1797489777488.jpg';
import studioMahindraThar from '../assets/images/studio_mahindra_thar_1797489777924.jpg';

const HERO_SLIDES = [
  {
    id: 'slide-1',
    image: heroDarkCoupe,
    title: 'Executive Sport Sedan',
    subtitle: 'Automatic · Turbocharged · Instant City Pickup',
    tag: 'FEATURED EDITION',
  },
  {
    id: 'slide-2',
    image: studioFordMustang,
    title: 'Ford Mustang GT',
    subtitle: 'Luxury Coupe · Automatic · Bangalore',
    tag: 'PERFORMANCE',
  },
  {
    id: 'slide-3',
    image: studioMahindraThar,
    title: 'Mahindra Thar 4x4',
    subtitle: 'Adventure SUV · Automatic · Pune',
    tag: 'ALL-TERRAIN',
  },
];

const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { featuredVehicles, fetchFeaturedVehicles, isLoading } =
    useVehicleStore();
  const { profile } = useAuthStore();

  const [activeSlide, setActiveSlide] = useState(0);
  const [searchLocation, setSearchLocation] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const todayIso = new Date().toISOString().split('T')[0];

  useEffect(() => {
    fetchFeaturedVehicles();
  }, [fetchFeaturedVehicles]);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5500);

    return () => window.clearInterval(timer);
  }, []);

  const vehiclesToDisplay =
    featuredVehicles.length > 0 ? featuredVehicles : DEFAULT_CATALOG_VEHICLES;

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    navigate(
      buildVehiclesSearchUrl({
        location: searchLocation,
        startDate,
        endDate,
      })
    );
  };

  const handlePrevSlide = () => {
    setActiveSlide((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  };

  const handleNextSlide = () => {
    setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length);
  };

  return (
    <>
      {/* Dark Charcoal Hero + Smooth Search Seam */}
      <section className="relative bg-secondary-900 text-white">
        <div
          className="absolute inset-0 pointer-events-none opacity-40"
          style={{
            background:
              'radial-gradient(circle at 75% 35%, rgba(234, 67, 18, 0.22), transparent 55%)',
          }}
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-20 md:pt-14 md:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary-400">
                <span className="h-0.5 w-6 bg-primary-500" />
                <span>Self-Drive Cars &amp; Bikes</span>
              </div>

              <h1
                className="font-display font-bold uppercase tracking-tight leading-[0.98] text-white"
                style={{ fontSize: 'clamp(2.5rem, 4.8vw, 4.25rem)' }}
              >
                Find Your Perfect Ride,{' '}
                <span className="text-primary-500">Anytime, Anywhere.</span>
              </h1>

              <p className="text-base md:text-lg text-secondary-300 max-w-xl leading-relaxed">
                Discover the freedom of the open road with transparent daily
                rates, verified vehicles, and effortless city pickup.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link to="/vehicles">
                  <Button
                    size="lg"
                    variant="primary"
                    rightIcon={<ArrowRight size={18} />}
                  >
                    Browse Vehicles
                  </Button>
                </Link>

                {!profile ? (
                  <Link to="/signup">
                    <Button
                      variant="outline"
                      size="lg"
                      className="border-secondary-600 text-white hover:bg-secondary-800 hover:border-white hover:text-white"
                    >
                      Create Account
                    </Button>
                  </Link>
                ) : (
                  <a href="#our-fleet">
                    <Button
                      variant="outline"
                      size="lg"
                      rightIcon={<ArrowDown size={16} />}
                      className="border-secondary-600 text-white hover:bg-secondary-800 hover:border-white hover:text-white"
                    >
                      Explore Fleet
                    </Button>
                  </a>
                )}

                {!profile && (
                  <a
                    href="#our-fleet"
                    className="inline-flex items-center text-xs font-bold uppercase tracking-[0.15em] text-secondary-300 hover:text-primary-400 transition-colors ml-1 py-2"
                  >
                    Explore Fleet
                    <ArrowDown size={14} className="ml-1.5" />
                  </a>
                )}
              </div>
            </div>

            {/* Hero Showcase Carousel */}
            <div className="lg:col-span-6">
              <div className="relative bg-secondary-950 border border-secondary-700/80 rounded-sm overflow-hidden shadow-2xl">
                <div className="relative aspect-[16/10] w-full overflow-hidden">
                  {HERO_SLIDES.map((slide, index) => {
                    const isActive = index === activeSlide;
                    return (
                      <div
                        key={slide.id}
                        aria-hidden={!isActive}
                        className={`absolute inset-0 transition-all duration-500 ease-out ${
                          isActive
                            ? 'opacity-100 translate-x-0 scale-100 z-10'
                            : 'opacity-0 translate-x-4 scale-[1.02] z-0 pointer-events-none'
                        }`}
                      >
                        <img
                          src={slide.image}
                          alt={slide.title}
                          className="w-full h-full object-cover object-center"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-secondary-950/90 via-secondary-950/20 to-transparent" />
                        <div className="absolute bottom-4 left-4 right-16">
                          <span className="inline-block px-2 py-0.5 bg-primary-600 text-white text-[10px] font-bold uppercase tracking-[0.16em] mb-1.5">
                            {slide.tag}
                          </span>
                          <p className="font-display text-xl sm:text-2xl font-bold uppercase tracking-tight text-white">
                            {slide.title}
                          </p>
                          <p className="text-xs text-secondary-300 mt-0.5">
                            {slide.subtitle}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Slide Controls */}
                <div className="flex items-center justify-between px-4 py-2.5 bg-secondary-950 border-t border-secondary-800">
                  <div className="flex items-center gap-2">
                    {HERO_SLIDES.map((slide, index) => (
                      <button
                        key={slide.id}
                        type="button"
                        aria-label={`Show hero slide ${index + 1}`}
                        onClick={() => setActiveSlide(index)}
                        className={`h-1.5 transition-all duration-200 ${
                          index === activeSlide
                            ? 'w-8 bg-primary-500'
                            : 'w-3 bg-secondary-700 hover:bg-secondary-500'
                        }`}
                      />
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold tabular-nums text-secondary-400 mr-1">
                      0{activeSlide + 1} / 0{HERO_SLIDES.length}
                    </span>
                    <button
                      type="button"
                      onClick={handlePrevSlide}
                      aria-label="Previous hero slide"
                      className="p-1.5 border border-secondary-700 text-secondary-200 hover:border-white hover:text-white transition-colors"
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={handleNextSlide}
                      aria-label="Next hero slide"
                      className="p-1.5 border border-secondary-700 text-secondary-200 hover:border-white hover:text-white transition-colors"
                    >
                      <ChevronRight size={15} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Transition gradient strip into light canvas */}
        <div className="h-12 bg-gradient-to-b from-secondary-900 to-[#F7F7F8]" />
      </section>

      {/* Functional Search Bar Bridging Hero & Light Content */}
      <div className="bg-[#F7F7F8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative -mt-20 z-30 pb-10">
          <div className="bg-white border border-secondary-200 rounded-sm shadow-card-hover p-5 md:p-6">
            <form
              onSubmit={handleSearchSubmit}
              className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end"
            >
              <div>
                <label
                  htmlFor="hero-search-location"
                  className="block text-xs font-semibold uppercase tracking-wider text-secondary-600 mb-1.5"
                >
                  Location
                </label>
                <div className="relative">
                  <MapPin
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-400 pointer-events-none"
                    size={16}
                  />
                  <input
                    id="hero-search-location"
                    type="text"
                    value={searchLocation}
                    onChange={(e) => setSearchLocation(e.target.value)}
                    placeholder="Mumbai, Delhi, Bangalore..."
                    className="w-full h-11 pl-9 pr-3 border border-secondary-300 rounded-sm text-sm text-secondary-900 placeholder:text-secondary-400 focus:outline-none focus:border-secondary-900 focus:ring-1 focus:ring-primary-600"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="hero-pickup-date"
                  className="block text-xs font-semibold uppercase tracking-wider text-secondary-600 mb-1.5"
                >
                  Pick-up Date
                </label>
                <div className="relative">
                  <Calendar
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-400 pointer-events-none"
                    size={16}
                  />
                  <input
                    id="hero-pickup-date"
                    type="date"
                    min={todayIso}
                    value={startDate}
                    onChange={(e) => {
                      const nextStart = e.target.value;
                      setStartDate(nextStart);
                      if (endDate && nextStart && endDate < nextStart) {
                        setEndDate(nextStart);
                      }
                    }}
                    className="w-full h-11 pl-9 pr-3 border border-secondary-300 rounded-sm text-sm text-secondary-900 focus:outline-none focus:border-secondary-900 focus:ring-1 focus:ring-primary-600"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="hero-dropoff-date"
                  className="block text-xs font-semibold uppercase tracking-wider text-secondary-600 mb-1.5"
                >
                  Drop-off Date
                </label>
                <div className="relative">
                  <Calendar
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-400 pointer-events-none"
                    size={16}
                  />
                  <input
                    id="hero-dropoff-date"
                    type="date"
                    min={startDate || todayIso}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full h-11 pl-9 pr-3 border border-secondary-300 rounded-sm text-sm text-secondary-900 focus:outline-none focus:border-secondary-900 focus:ring-1 focus:ring-primary-600"
                  />
                </div>
              </div>

              <div>
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  className="h-11 uppercase tracking-wider text-xs"
                >
                  Search Vehicles
                </Button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Section 6: Fleet Horizontal Carousel Section */}
      <FleetCarousel vehicles={vehiclesToDisplay} isLoading={isLoading} />

      {/* Why Choose RentWheels Band */}
      <section className="py-16 md:py-20 bg-white border-b border-secondary-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-600 mb-1.5">
                The RentWheels Standard
              </p>
              <h2 className="font-display text-3xl md:text-4xl font-bold uppercase tracking-tight text-secondary-900">
                Why Choose Us
              </h2>
            </div>
            <p className="text-sm text-secondary-600 max-w-md">
              Built for reliability from booking to key handover with zero hidden
              fees.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 bg-[#F7F7F8] border border-secondary-200 rounded-sm">
              <div className="flex items-center justify-between mb-5">
                <span className="font-display text-2xl font-bold text-secondary-300">
                  01
                </span>
                <span className="p-2.5 bg-white border border-secondary-200 text-primary-600">
                  <Car size={20} />
                </span>
              </div>
              <h3 className="text-lg font-bold text-secondary-900 mb-2">
                Wide Selection
              </h3>
              <p className="text-sm text-secondary-600 leading-relaxed">
                Choose from city hatchbacks, executive sedans, rugged SUVs, and
                two-wheelers inspected before every trip.
              </p>
            </div>

            <div className="p-6 bg-[#F7F7F8] border border-secondary-200 rounded-sm">
              <div className="flex items-center justify-between mb-5">
                <span className="font-display text-2xl font-bold text-secondary-300">
                  02
                </span>
                <span className="p-2.5 bg-white border border-secondary-200 text-primary-600">
                  <KeyRound size={20} />
                </span>
              </div>
              <h3 className="text-lg font-bold text-secondary-900 mb-2">
                Easy Online Booking
              </h3>
              <p className="text-sm text-secondary-600 leading-relaxed">
                Pick your location, dates, and pickup point online in under two
                minutes with instant confirmation.
              </p>
            </div>

            <div className="p-6 bg-[#F7F7F8] border border-secondary-200 rounded-sm">
              <div className="flex items-center justify-between mb-5">
                <span className="font-display text-2xl font-bold text-secondary-300">
                  03
                </span>
                <span className="p-2.5 bg-white border border-secondary-200 text-primary-600">
                  <ShieldCheck size={20} />
                </span>
              </div>
              <h3 className="text-lg font-bold text-secondary-900 mb-2">
                Transparent Rates
              </h3>
              <p className="text-sm text-secondary-600 leading-relaxed">
                Clear per-day pricing in INR with insurance coverage and flexible
                cancellation options included.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Customer Feedback Section */}
      <FeedbackSection />

      {/* Charcoal Call to Action */}
      <section className="py-16 md:py-20 bg-secondary-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-400 mb-2">
              Start Your Journey
            </p>
            <h2 className="font-display text-3xl md:text-4xl font-bold uppercase tracking-tight mb-3">
              Ready to Hit the Road?
            </h2>
            <p className="text-sm md:text-base text-secondary-300">
              Browse available rides nearby or list your own vehicle to earn on
              every trip.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link to="/vehicles">
              <Button size="lg" variant="primary" rightIcon={<ArrowRight size={18} />}>
                Browse Vehicles
              </Button>
            </Link>
            <Link to={profile ? '/vehicles/add' : '/signup'}>
              <Button
                size="lg"
                variant="outline"
                className="border-secondary-600 text-white hover:bg-secondary-800 hover:border-white hover:text-white"
              >
                {profile ? 'List Your Vehicle' : 'Create Account'}
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </>
  );
};

export default HomePage;
