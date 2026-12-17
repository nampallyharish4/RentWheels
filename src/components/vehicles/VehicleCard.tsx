import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, ArrowUpRight } from 'lucide-react';
import Card, { CardContent } from '../ui/Card';
import Button from '../ui/Button';
import VehicleImage from './VehicleImage';
import type { Vehicle } from '../../types';
import {
  formatDailyRate,
  formatVehicleSubtitle,
  getVehicleStatusBadge,
  type FleetStatusBadge,
} from '../../utils/vehicleDisplay';

interface VehicleCardProps {
  vehicle: Vehicle;
  isSelected?: boolean;
  onFocusMap?: (vehicle: Vehicle) => void;
  onHoverChange?: (hovered: boolean) => void;
}

const BADGE_STYLES: Record<FleetStatusBadge, string> = {
  AVAILABLE: 'bg-secondary-100 text-secondary-800 border-secondary-300',
  NEW: 'bg-secondary-900 text-white border-secondary-900',
  ELECTRIC: 'bg-primary-50 text-primary-700 border-primary-300',
  UNAVAILABLE: 'bg-red-50 text-red-700 border-red-200',
};

const VehicleCard: React.FC<VehicleCardProps> = ({
  vehicle,
  isSelected = false,
  onFocusMap,
  onHoverChange,
}) => {
  const { id, make, model, imageUrl, dailyRate, location } = vehicle;
  const badge = getVehicleStatusBadge(vehicle);
  const subtitle = formatVehicleSubtitle(vehicle);

  return (
    <Card
      hoverable
      className={`group h-full flex flex-col transition-all ${
        isSelected ? 'border-primary-600 ring-1 ring-primary-600 shadow-md' : ''
      }`}
      onMouseEnter={() => onHoverChange?.(true)}
      onMouseLeave={() => onHoverChange?.(false)}
    >
      <Link
        to={`/vehicles/${id}`}
        className="block aspect-[4/3] w-full bg-[#FAFAFB] border-b border-secondary-100 overflow-hidden"
      >
        <VehicleImage
          src={imageUrl}
          alt={`${make} ${model}`}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </Link>

      <CardContent className="p-4 flex-1 flex flex-col">
        <div className="mb-2">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-base font-bold text-secondary-900 truncate">
              {make} {model}
            </h3>
            <span
              className={`flex-shrink-0 inline-block px-1.5 py-0.5 border text-[10px] font-bold uppercase tracking-wider leading-none ${BADGE_STYLES[badge]}`}
            >
              {badge}
            </span>
          </div>
          <p className="text-xs text-secondary-500 mt-1 truncate">{subtitle}</p>
        </div>

        <div className="flex items-center justify-between gap-2 text-secondary-600 text-xs mb-4">
          <div className="flex items-center min-w-0">
            <MapPin
              size={14}
              className="mr-1.5 text-primary-600 flex-shrink-0"
            />
            <span className="truncate">{location}</span>
          </div>
          {onFocusMap && (
            <button
              type="button"
              onClick={() => onFocusMap(vehicle)}
              className="flex-shrink-0 text-[11px] font-bold uppercase tracking-wider text-primary-600 hover:text-primary-700 hover:underline"
            >
              {isSelected ? 'On Map' : 'Show on Map'}
            </button>
          )}
        </div>

        <div className="mt-auto pt-3 border-t border-secondary-100 flex items-center justify-between gap-3">
          <p className="tabular-nums">
            <span className="text-lg font-bold text-secondary-900">
              {formatDailyRate(dailyRate)}
            </span>
            <span className="text-xs font-normal text-secondary-500">
              {' '}
              / day
            </span>
          </p>

          <Link to={`/vehicles/${id}`}>
            <Button
              variant="secondary"
              size="sm"
              rightIcon={<ArrowUpRight size={14} />}
            >
              View Details
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
};

export default VehicleCard;
