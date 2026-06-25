'use client';

import { forwardRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { HiOutlineEye, HiOutlineEyeSlash } from 'react-icons/hi2';
import { cn } from '@/lib/utils';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: ReactNode;
  error?: string;
  helperText?: string;
  /** Ikon kecil di kiri input (mis. ikon amplop untuk email). */
  leftIcon?: ReactNode;
  /** Tombol mata untuk toggle show/hide pada field password. */
  showPasswordToggle?: boolean;
}

const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, label, error, helperText, id, type, leftIcon, showPasswordToggle, ...rest },
  ref,
) {
  const inputId =
    id ?? (typeof label === 'string' ? label.toLowerCase().replace(/\s+/g, '-') : undefined);
  const [revealPwd, setRevealPwd] = useState(false);

  const isPassword = type === 'password';
  const resolvedType = isPassword && showPasswordToggle ? (revealPwd ? 'text' : 'password') : type;

  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-semibold text-[var(--text-primary)]">
          {label}
        </label>
      )}

      <div className="relative flex items-center">
        {leftIcon && (
          <span className="absolute left-3 flex items-center justify-center text-[var(--text-muted)] pointer-events-none w-4 h-4">
            {leftIcon}
          </span>
        )}

        <input
          ref={ref}
          id={inputId}
          type={resolvedType}
          aria-invalid={!!error}
          className={cn(
            'w-full py-2.5 rounded-lg text-sm bg-white',
            'text-[var(--text-primary)] placeholder-[var(--text-muted)]',
            'border transition-all duration-200',
            'focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-offset-[var(--bg-base)]',
            error
              ? 'border-[var(--status-error)] focus:ring-[var(--status-error)]/30 focus:border-[var(--status-error)]'
              : 'border-[var(--border-default)] focus:border-[var(--primary)] focus:ring-[var(--primary)]/20 hover:border-[var(--border-focus)]',
            leftIcon ? 'pl-10' : 'pl-4',
            isPassword && showPasswordToggle ? 'pr-11' : 'pr-4',
            className,
          )}
          {...rest}
        />

        {isPassword && showPasswordToggle && (
          <button
            type="button"
            tabIndex={-1}
            aria-label={revealPwd ? 'Sembunyikan password' : 'Tampilkan password'}
            onClick={() => setRevealPwd((v) => !v)}
            className="absolute right-3 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors cursor-pointer w-4 h-4"
          >
            {revealPwd ? (
              <HiOutlineEyeSlash className="w-4 h-4" />
            ) : (
              <HiOutlineEye className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

      {error ? (
        <p className="text-xs text-[var(--status-error)]">{error}</p>
      ) : helperText ? (
        <p className="text-xs text-[var(--text-muted)]">{helperText}</p>
      ) : null}
    </div>
  );
});

export default Input;
