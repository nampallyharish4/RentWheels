import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ArrowUpRight } from 'lucide-react';
import type { Vehicle } from '../../types';
import VehicleImage from './VehicleImage';
import {
  formatDailyRate,
  formatVehicleSubtitle,
  getVehicleStatusBadge,
  type FleetStatusBadge,
} from '../../utils/vehicleDisplay';

interface FleetCarouselProps {
  vehicles: Vehicle[];
  isLoading?: boolean;
}

const BADGE_STYLES: Record<FleetStatusBadge, string> = {
  AVAILABLE: 'bg-secondary-100 text-secondary-800 border-secondary-300',
  NEW: 'bg-secondary-900 text-white border-secondary-900',
  ELECTRIC: 'bg-primary-50 text-primary-700 border-primary-300',
  UNAVAILABLE: 'bg-red-50 text-red-700 border-red-200',
};

const FleetCarousel: React.FC<FleetCarouselProps> = ({
  vehicles,
  isLoading = false,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const dragState = useRef({
    isDown: false,
    startX: 0,
    scrollLeft: 0,
    moved: false,
  });
  const [isDragging, setIsDragging] = useState(false);

  const scrollByStep = (direction: -1 | 1) => {
    const container = trackRef.current;
    if (!container) return;
    const step = Math.max(container.clientWidth * 0.72, 280);
    container.scrollBy({
      left: direction * step,
      behavior: 'smooth',
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const container = trackRef.current;
    if (!container || e.button !== 0) return;
    dragState.current = {
      isDown: true,
      startX: e.clientX,
      scrollLeft: container.scrollLeft,
      moved: false,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const container = trackRef.current;
    if (!container || !dragState.current.isDown) return;
    const deltaX = e.clientX - dragState.current.startX;
    if (Math.abs(deltaX) > 6) {
      dragState.current.moved = true;
    }
    container.scrollLeft = dragState.current.scrollLeft - deltaX;
  };

  const stopDragging = () => {
    if (!dragState.current.isDown) return;
    dragState.current.isDown = false;
    setIsDragging(false);
    window.setTimeout(() => {
      dragState.current.moved = false;
    }, 50);
  };

  const handleCardClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (dragState.current.moved) {
      e.preventDefault();
    }
  };

  return (
    <section
      id="our-fleet"
      className="py-16 md:py-20 bg-[#F7F7F8] border-b border-secondary-200 scroll-mt-16"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-600 mb-1.5">
              Ready to Drive
            </p>
            <h2 className="font-display text-3xl md:text-4xl font-bold uppercase tracking-tight text-secondary-900">
              OUR FLEET
            </h2>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-auto">
            <div className="flex items-center border border-secondary-300 bg-white">
              <button
                type="button"
                onClick={() => scrollByStep(-1)}
                aria-label="Scroll fleet left"
                className="p-2 text-secondary-700 hover:bg-secondary-900 hover:text-white transition-colors duration-150 border-r border-secondary-300"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                onClick={() => scrollByStep(1)}
                aria-label="Scroll fleet right"
                className="p-2 text-secondary-700 hover:bg-secondary-900 hover:text-white transition-colors duration-150"
              >
                <ChevronRight size={18} />
              </button>
            </div>

            <Link
              to="/vehicles"
              className="inline-flex items-center text-xs md:text-sm font-bold uppercase tracking-[0.12em] text-secondary-900 hover:text-primary-600 transition-colors pl-2 whitespace-nowrap"
            >
              VIEW ALL
              <ChevronRight size={16} className="ml-1 text-primary-600" />
            </Link>
          </div>
        </div>

        {isLoading ? (
          <div className="flex justify-center items-center py-20">
            <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-primary-600" />
          </div>
        ) : (
          <div
            ref={trackRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={stopDragging}
            onPointerLeave={stopDragging}
            onPointerCancel={stopDragging}
            className={`flex gap-5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2 ${
              isDragging ? 'cursor-grabbing select-none' : 'cursor-grab'
            }`}
          >
            {vehicles.map((vehicle) => {
              const badge = getVehicleStatusBadge(vehicle);
              const subtitle = formatVehicleSubtitle(vehicle);

              return (
                <Link
                  key={vehicle.id}
                  to={`/vehicles/${vehicle.id}`}
                  onClick={handleCardClick}
                  draggable={false}
                  className="group w-[82%] sm:w-[46%] lg:w-[calc((100%-3.75rem)/4.24)] flex-shrink-0 snap-start bg-white border border-secondary-200 rounded-sm overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-1 hover:border-secondary-900 hover:shadow-card-hover"
                >
                  <div className="aspect-[4/3] w-full bg-[#FAFAFB] border-b border-secondary-100 overflow-hidden">
                    <VehicleImage
                      src={vehicle.imageUrl}
                      alt={`${vehicle.make} ${vehicle.model}`}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-base font-bold text-secondary-900 leading-snug truncate">
                          {vehicle.make} {vehicle.model}
                        </h3>
                        <span
                          className={`flex-shrink-0 inline-block px-1.5 py-0.5 border text-[10px] font-bold uppercase tracking-wider leading-none ${BADGE_STYLES[badge]}`}
                        >
                          {badge}
                        </span>
                      </div>

                      <p className="text-xs text-secondary-500 mt-1 truncate">
                        {subtitle}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-secondary-100 flex items-center justify-between">
                      <p className="tabular-nums">
                        <span className="text-lg font-bold text-secondary-900">
                          {formatDailyRate(vehicle.dailyRate)}
                        </span>
                        <span className="text-xs font-medium text-secondary-500">
                          {' '}
                          / day
                        </span>
                      </p>
                      <ArrowUpRight
                        size={16}
                        className="text-secondary-400 group-hover:text-primary-600 transition-colors"
                      />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};

export default FleetCarousel;
