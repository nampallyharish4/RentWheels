import React, { useEffect, useState } from 'react';
import { Car } from 'lucide-react';

interface VehicleImageProps {
  src?: string | null;
  alt: string;
  className?: string;
}

const VehicleImage: React.FC<VehicleImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
}) => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (!src || hasError) {
    return (
      <div
        className="w-full h-full bg-[#F2F3F5] flex flex-col items-center justify-center text-secondary-400 px-4 text-center"
        role="img"
        aria-label={alt}
      >
        <Car size={36} strokeWidth={1.5} className="mb-2 text-secondary-500" />
        <span className="text-xs font-medium uppercase tracking-wider text-secondary-500">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
};

export default VehicleImage;
