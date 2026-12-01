import React from "react";
import { AlertCircle, Phone } from "lucide-react";
import { cn, extractEthiopianLocalDigits } from "../lib/utils";

interface PhoneInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (localDigits: string) => void;
  helperText?: string;
  error?: string;
  disabled?: boolean;
  required?: boolean;
}

export const PhoneInput: React.FC<PhoneInputProps> = ({
  id,
  label,
  value,
  onChange,
  helperText,
  error,
  disabled = false,
  required = true,
}) => {
  const errorId = `${id}-error`;
  const helperId = `${id}-helper`;

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block text-sm font-medium text-[var(--navy-900)]"
      >
        {label}
        {required ? (
          <span className="ml-1 text-[var(--danger-600)]" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>

      <div
        className={cn(
          "flex min-h-[44px] w-full overflow-hidden rounded-[8px] border bg-white transition-colors duration-150 focus-within:ring-2 focus-within:ring-[var(--gold-500)] focus-within:ring-offset-1",
          error ? "border-[var(--danger-600)]" : "border-[var(--border)]"
        )}
      >
        <span
          className="inline-flex shrink-0 items-center gap-1.5 border-r border-[var(--border)] bg-[var(--bg-subtle)] px-3 text-sm font-semibold text-[var(--navy-900)] tabular-nums"
          aria-hidden="true"
        >
          <Phone className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <span>+251</span>
        </span>
        <input
          id={id}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          disabled={disabled}
          value={value}
          onChange={(e) => onChange(extractEthiopianLocalDigits(e.target.value))}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : helperText ? helperId : undefined}
          placeholder="911 234 567"
          className="w-full min-w-0 bg-transparent px-3 py-2 text-base text-[var(--text)] placeholder:text-[var(--text-muted)]/70 tabular-nums focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
        />
      </div>

      {error ? (
        <p
          id={errorId}
          role="alert"
          className="flex items-start gap-1.5 text-sm font-medium text-[var(--danger-600)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : helperText ? (
        <p id={helperId} className="text-sm text-[var(--text-muted)]">
          {helperText}
        </p>
      ) : null}
    </div>
  );
};
