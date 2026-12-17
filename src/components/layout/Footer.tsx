import React from 'react';
import { Link } from 'react-router-dom';
import {
  Car,
  Facebook,
  Twitter,
  Instagram,
  Mail,
  PhoneCall,
  MapPin,
} from 'lucide-react';

const Footer: React.FC = () => {
  return (
    <footer className="bg-secondary-950 text-white border-t border-secondary-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="space-y-4">
            <Link to="/" className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center bg-secondary-900 border border-secondary-800 rounded-sm">
                <Car className="h-4 w-4 text-primary-500" />
              </span>
              <span className="font-display text-xl font-bold uppercase tracking-tight text-white">
                RentWheels
              </span>
            </Link>
            <p className="text-secondary-400 text-sm leading-relaxed">
              Your vehicle rental service. Find the right ride for every drive,
              anytime, anywhere.
            </p>
            <div className="flex space-x-4">
              <a
                href="#"
                aria-label="Facebook"
                className="text-secondary-400 hover:text-primary-500 transition-colors"
              >
                <Facebook size={18} />
              </a>
              <a
                href="#"
                aria-label="Twitter"
                className="text-secondary-400 hover:text-primary-500 transition-colors"
              >
                <Twitter size={18} />
              </a>
              <a
                href="#"
                aria-label="Instagram"
                className="text-secondary-400 hover:text-primary-500 transition-colors"
              >
                <Instagram size={18} />
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-white mb-4">
              Quick Links
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link
                  to="/"
                  className="text-secondary-400 hover:text-primary-500 transition-colors"
                >
                  Home
                </Link>
              </li>
              <li>
                <Link
                  to="/vehicles"
                  className="text-secondary-400 hover:text-primary-500 transition-colors"
                >
                  Vehicles
                </Link>
              </li>
              <li>
                <Link
                  to="/vehicles/add"
                  className="text-secondary-400 hover:text-primary-500 transition-colors"
                >
                  List Your Vehicle
                </Link>
              </li>
              <li>
                <Link
                  to="/login"
                  className="text-secondary-400 hover:text-primary-500 transition-colors"
                >
                  Sign In
                </Link>
              </li>
            </ul>
          </div>

          {/* Vehicle Categories */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-white mb-4">
              Vehicle Categories
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link
                  to="/vehicles?category=sedan"
                  className="text-secondary-400 hover:text-primary-500 transition-colors"
                >
                  Sedans
                </Link>
              </li>
              <li>
                <Link
                  to="/vehicles?category=suv"
                  className="text-secondary-400 hover:text-primary-500 transition-colors"
                >
                  SUVs
                </Link>
              </li>
              <li>
                <Link
                  to="/vehicles?category=luxury"
                  className="text-secondary-400 hover:text-primary-500 transition-colors"
                >
                  Luxury
                </Link>
              </li>
              <li>
                <Link
                  to="/vehicles?category=electric"
                  className="text-secondary-400 hover:text-primary-500 transition-colors"
                >
                  Electric
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact Info */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-white mb-4">
              Contact Us
            </h3>
            <ul className="space-y-3 text-sm">
              <li className="flex items-start">
                <MapPin
                  size={16}
                  className="text-primary-500 mr-2.5 mt-0.5 flex-shrink-0"
                />
                <span className="text-secondary-400">
                  JNTUH University College of Engineering, Agraharam
                </span>
              </li>
              <li className="flex items-center">
                <PhoneCall
                  size={16}
                  className="text-primary-500 mr-2.5 flex-shrink-0"
                />
                <span className="text-secondary-400">+919876543210</span>
              </li>
              <li className="flex items-center">
                <Mail
                  size={16}
                  className="text-primary-500 mr-2.5 flex-shrink-0"
                />
                <span className="text-secondary-400">info@rentwheels.com</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-secondary-800 mt-10 pt-6">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-secondary-500 text-xs uppercase tracking-wider">
              &copy; {new Date().getFullYear()} RentWheels. All rights reserved.
            </p>
            <p className="text-secondary-500 text-xs">
              Built for urban commutes and open-highway journeys.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
