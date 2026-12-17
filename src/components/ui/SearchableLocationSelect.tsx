import React, { useState, useRef, useEffect } from 'react';
import { useController, UseControllerProps, FieldValues } from 'react-hook-form';
import { XCircle } from 'lucide-react';

interface SearchableLocationSelectProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  options: string[];
  placeholder?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  control: UseControllerProps<FieldValues>['control'];
  name: UseControllerProps<FieldValues>['name'];
}

const SearchableLocationSelect: React.FC<SearchableLocationSelectProps> = ({
  label,
  options,
  placeholder,
  error,
  leftIcon,
  id,
  control,
  name,
  ...props
}) => {
  const { field } = useController({
    name,
    control,
    defaultValue: '',
  });

  const [filteredOptions, setFilteredOptions] = useState<string[]>(options);
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (field.value) {
      setFilteredOptions(
        options.filter((option) =>
          option.toLowerCase().includes(field.value.toLowerCase())
        )
      );
    } else {
      setFilteredOptions(options);
    }
  }, [field.value, options]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [containerRef]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    field.onChange(e.target.value);
    setIsOpen(true);
  };

  const handleOptionClick = (option: string) => {
    field.onChange(option);
    setIsOpen(false);
  };

  return (
    <div className="relative w-full" ref={containerRef}>
      {label && (
        <label
          htmlFor={id}
          className="block text-xs font-semibold uppercase tracking-wider text-secondary-600 mb-1.5"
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
          ref={field.ref}
          id={id}
          type="text"
          className={`
            block w-full rounded-sm border bg-white py-2.5 text-sm text-secondary-900 placeholder:text-secondary-400 transition-colors duration-150
            focus:outline-none focus:border-secondary-900 focus:ring-1 focus:ring-primary-600
            ${leftIcon ? 'pl-10' : 'pl-3.5'}
            pr-10
            ${error ? 'border-red-500 ring-1 ring-red-500' : 'border-secondary-300'}
            disabled:bg-secondary-50 disabled:text-secondary-500 disabled:cursor-not-allowed
          `}
          placeholder={placeholder}
          value={field.value}
          onChange={handleInputChange}
          onBlur={field.onBlur}
          onFocus={() => setIsOpen(true)}
          autoComplete="off"
          {...props}
        />
        {field.value && (
          <button
            type="button"
            aria-label={`Clear ${label || 'selection'}`}
            className="absolute inset-y-0 right-0 pr-3 flex items-center text-secondary-400 hover:text-secondary-700"
            onClick={() => field.onChange('')}
          >
            <XCircle size={16} />
          </button>
        )}
      </div>
      {isOpen && filteredOptions.length > 0 && (
        <ul className="absolute z-20 mt-1 w-full bg-white border border-secondary-200 shadow-card-hover max-h-56 rounded-sm py-1 text-sm overflow-auto focus:outline-none">
          {filteredOptions.map((option) => (
            <li key={option}>
              <button
                type="button"
                className="w-full text-left px-3.5 py-2 text-secondary-800 hover:bg-secondary-100 hover:text-secondary-900 transition-colors"
                onClick={() => handleOptionClick(option)}
              >
                {option}
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
    </div>
  );
};

export default SearchableLocationSelect;
