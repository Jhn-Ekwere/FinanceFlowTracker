import * as React from 'react';
import { cn } from '@/lib/utils';

const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, value, onChange, onFocus, ...props }, ref) => {
    const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
      if (type === 'number' && (e.currentTarget.value === '0' || e.currentTarget.value === '0.00')) {
        e.currentTarget.select();
      }
      onFocus?.(e);
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (type === 'number') {
        const raw = e.target.value;
        if (/^0\d+/.test(raw)) {
          e.target.value = raw.replace(/^0+(?=\d)/, '');
        }
      }
      onChange?.(e);
    };

    const displayValue =
      type === 'number' && typeof value === 'number' && value === 0 ? '' : value;

    return (
      <input
        type={type}
        value={displayValue}
        placeholder={type === 'number' && props.placeholder === undefined ? '0' : props.placeholder}
        onFocus={handleFocus}
        onChange={handleChange}
        className={cn(
          'flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm shadow-2xs transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:border-ring disabled:cursor-not-allowed disabled:opacity-50',
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';

export { Input };
