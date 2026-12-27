import * as React from 'react';
import { cn } from '@/lib/cn';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, id, label, hint, error, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;
    const hintId = hint ? `${inputId}-hint` : undefined;
    const errorId = error ? `${inputId}-error` : undefined;
    const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

    return (
      <div className="flex w-full flex-col gap-1.5">
        {label ? (
          <label htmlFor={inputId} className="text-sm font-bold text-[#000000]">
            {label}
          </label>
        ) : null}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            'min-h-[44px] w-full rounded-lg border bg-[#FFFFFF] px-3.5 py-2.5 text-base text-[#000000] placeholder:text-[#595959]',
            'transition-colors duration-[var(--orbyze-motion-fast)]',
            error
              ? 'border-2 border-[#000000] bg-[#F2F2F2]'
              : 'border-[#D9D9D9] hover:border-[#595959] focus:border-[#000000]',
            'disabled:cursor-not-allowed disabled:bg-[#F2F2F2] disabled:text-[#595959]',
            className,
          )}
          {...props}
        />
        {hint && !error ? (
          <p id={hintId} className="text-xs text-[#595959]">
            {hint}
          </p>
        ) : null}
        {error ? (
          <p
            id={errorId}
            role="alert"
            className="font-mono-label text-xs font-medium text-[#000000]"
          >
            Erro: {error}
          </p>
        ) : null}
      </div>
    );
  },
);
Input.displayName = 'Input';
