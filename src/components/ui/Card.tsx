import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  hoverable?: boolean;
}

const Card: React.FC<CardProps> = ({
  children,
  className = '',
  hoverable = false,
}) => {
  return (
    <div
      className={`bg-white rounded-sm shadow-card border border-secondary-200 overflow-hidden ${
        hoverable
          ? 'transition-all duration-200 hover:-translate-y-1 hover:border-secondary-900 hover:shadow-card-hover'
          : ''
      } ${className}`}
    >
      {children}
    </div>
  );
};

export const CardHeader: React.FC<CardProps> = ({
  children,
  className = '',
}) => {
  return (
    <div className={`px-6 py-4 border-b border-secondary-200 ${className}`}>
      {children}
    </div>
  );
};

export const CardContent: React.FC<CardProps> = ({
  children,
  className = '',
}) => {
  return <div className={`px-6 py-4 ${className}`}>{children}</div>;
};

export const CardFooter: React.FC<CardProps> = ({
  children,
  className = '',
}) => {
  return (
    <div
      className={`px-6 py-4 bg-secondary-50 border-t border-secondary-200 ${className}`}
    >
      {children}
    </div>
  );
};

export default Card;
