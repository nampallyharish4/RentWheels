import React, { forwardRef } from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  error?: string;
  labelClassName?: string;
  fullWidth?: boolean;
}

const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      leftIcon,
      rightIcon,
      error,
      className = '',
      labelClassName = '',
      fullWidth: _fullWidth,
      ...props
    },
    ref
  ) => {
    void _fullWidth;
    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={props.id}
            className={`block text-xs font-semibold uppercase tracking-wider text-secondary-600 mb-1.5 ${labelClassName}`}
          >
            {label}
          </label>
        )}
        <div className="relative">
          {leftIcon && (
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-secondary-400">
              {leftIcon}
            </div>
          )}
          <input
            ref={ref}
            className={`
              block w-full rounded-sm border border-secondary-300 bg-white py-2.5 text-sm text-secondary-900 placeholder:text-secondary-400 transition-colors duration-150
              focus:outline-none focus:border-secondary-900 focus:ring-1 focus:ring-primary-600
              ${leftIcon ? 'pl-10' : 'pl-3.5'}
              ${rightIcon ? 'pr-10' : 'pr-3.5'}
              ${error ? 'border-red-500 ring-1 ring-red-500' : ''}
              ${className}
            `}
            {...props}
          />
          {rightIcon && (
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-secondary-400">
              {rightIcon}
            </div>
          )}
        </div>
        {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
      </div>
    );
  }
);

Input.displayName = 'Input';

export default Input;
