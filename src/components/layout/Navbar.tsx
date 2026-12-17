import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Car, Menu, X, LogIn, User, LogOut } from 'lucide-react';
import Button from '../ui/Button';
import { useAuthStore } from '../../store/authStore';
import SuccessModal from '../ui/SuccessModal';

const Navbar: React.FC = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const location = useLocation();
  const profile = useAuthStore((state) => state.profile);
  const logout = useAuthStore((state) => state.logout);
  const [showSignoutModal, setShowSignoutModal] = useState(false);

  const isActive = (path: string) => location.pathname === path;

  const navLinks = [
    { name: 'Home', path: '/' },
    { name: 'Vehicles', path: '/vehicles' },
  ];

  const handleLogout = async () => {
    await logout();
    setShowSignoutModal(true);
    setIsMenuOpen(false);
  };

  return (
    <nav className="bg-white/95 backdrop-blur-sm border-b border-secondary-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex-shrink-0 flex items-center">
            <Link to="/" className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center bg-secondary-900 text-white rounded-sm">
                <Car className="h-5 w-5 text-primary-500" />
              </span>
              <span className="font-display text-2xl font-bold uppercase tracking-tight text-secondary-900">
                RentWheels
              </span>
            </Link>
          </div>

          {/* Desktop navigation */}
          <div className="hidden md:flex md:items-center md:gap-8">
            <div className="flex items-center gap-6">
              {navLinks.map((link) => (
                <Link
                  key={link.path}
                  to={link.path}
                  className={`py-1 text-sm font-semibold uppercase tracking-wider border-b-2 transition-colors duration-150 whitespace-nowrap shrink-0 ${
                    isActive(link.path)
                      ? 'text-secondary-900 border-primary-600'
                      : 'text-secondary-500 border-transparent hover:text-secondary-900'
                  }`}
                >
                  {link.name}
                </Link>
              ))}
            </div>

            {profile ? (
              <div className="flex items-center gap-3 pl-4 border-l border-secondary-200">
                <Link to="/dashboard">
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<User size={16} />}
                    className="whitespace-nowrap shrink-0"
                  >
                    Dashboard
                  </Button>
                </Link>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={handleLogout}
                  leftIcon={<LogOut size={16} />}
                  className="whitespace-nowrap shrink-0"
                >
                  Sign Out
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-3 pl-4 border-l border-secondary-200">
                <Link to="/login">
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<LogIn size={16} />}
                    className="whitespace-nowrap shrink-0"
                  >
                    Sign In
                  </Button>
                </Link>
                <Link to="/signup">
                  <Button
                    variant="primary"
                    size="sm"
                    className="whitespace-nowrap shrink-0"
                  >
                    Sign Up
                  </Button>
                </Link>
              </div>
            )}
          </div>

          {/* Mobile menu button */}
          <div className="md:hidden flex items-center">
            <button
              type="button"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="inline-flex items-center justify-center p-2 rounded-sm text-secondary-700 hover:text-secondary-900 hover:bg-secondary-100 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-primary-600"
            >
              <span className="sr-only">Open main menu</span>
              {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      {isMenuOpen && (
        <div className="md:hidden bg-white border-t border-secondary-200 animate-fade-in">
          <div className="px-4 py-3 space-y-1">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className={`block px-3 py-2.5 text-sm font-semibold uppercase tracking-wider border-l-2 ${
                  isActive(link.path)
                    ? 'text-secondary-900 border-primary-600 bg-secondary-50'
                    : 'text-secondary-600 border-transparent hover:text-secondary-900 hover:bg-secondary-50'
                }`}
                onClick={() => setIsMenuOpen(false)}
              >
                {link.name}
              </Link>
            ))}

            <div className="pt-2 mt-2 border-t border-secondary-100 space-y-1">
              {profile ? (
                <>
                  <Link
                    to="/dashboard"
                    className="flex items-center px-3 py-2.5 text-sm font-semibold text-secondary-700 hover:text-secondary-900 hover:bg-secondary-50"
                    onClick={() => setIsMenuOpen(false)}
                  >
                    <User size={18} className="mr-2.5 text-primary-600" />
                    Dashboard
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center px-3 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50"
                  >
                    <LogOut size={18} className="mr-2.5" />
                    Sign Out
                  </button>
                </>
              ) : (
                <div className="flex gap-2 pt-1">
                  <Link
                    to="/login"
                    className="flex-1"
                    onClick={() => setIsMenuOpen(false)}
                  >
                    <Button variant="outline" fullWidth size="sm">
                      Sign In
                    </Button>
                  </Link>
                  <Link
                    to="/signup"
                    className="flex-1"
                    onClick={() => setIsMenuOpen(false)}
                  >
                    <Button variant="primary" fullWidth size="sm">
                      Sign Up
                    </Button>
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      <SuccessModal
        isOpen={showSignoutModal}
        onClose={() => setShowSignoutModal(false)}
        title="Signed Out"
        message="You have successfully signed out."
      />
    </nav>
  );
};

export default Navbar;
