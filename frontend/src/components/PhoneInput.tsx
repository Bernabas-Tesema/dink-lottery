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
  variant?: "default" | "landing";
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
  variant = "landing",
}) => {
  const errorId = `${id}-error`;
  const helperId = `${id}-helper`;
  const isLanding = variant === "landing";

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className={cn(
          "block text-sm font-medium",
          isLanding ? "text-[var(--k-text)]" : "text-[var(--navy-900)]"
        )}
      >
        {label}
        {required ? (
          <span
            className={cn(
              "ml-1",
              isLanding ? "text-[var(--k-pink)]" : "text-[var(--danger-600)]"
            )}
            aria-hidden="true"
          >
            *
          </span>
        ) : null}
      </label>

      <div
        className={cn(
          "flex min-h-[44px] w-full overflow-hidden border transition-colors duration-150 focus-within:ring-2",
          isLanding
            ? cn(
                "rounded-[12px] bg-[var(--k-bg2)] focus-within:ring-[var(--k-pink)]",
                error ? "border-[var(--danger-600)]" : "border-[var(--k-line)]"
              )
            : cn(
                "rounded-[8px] bg-white focus-within:ring-[var(--gold-500)] focus-within:ring-offset-1",
                error ? "border-[var(--danger-600)]" : "border-[var(--border)]"
              )
        )}
      >
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 border-r px-3 text-sm font-semibold tabular-nums",
            isLanding
              ? "border-[var(--k-line)] bg-[var(--k-panel)] text-[var(--k-text)]"
              : "border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--navy-900)]"
          )}
          aria-hidden="true"
        >
          <Phone
            className={cn(
              "h-3.5 w-3.5",
              isLanding ? "text-[var(--k-muted)]" : "text-[var(--text-muted)]"
            )}
          />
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
          className={cn(
            "w-full min-w-0 bg-transparent px-3 py-2 text-base tabular-nums focus:outline-none disabled:cursor-not-allowed disabled:opacity-60",
            isLanding
              ? "text-[var(--k-text)] placeholder:text-[var(--k-muted)]/70"
              : "text-[var(--text)] placeholder:text-[var(--text-muted)]/70"
          )}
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
        <p
          id={helperId}
          className={cn(
            "text-sm",
            isLanding ? "text-[var(--k-muted)]" : "text-[var(--text-muted)]"
          )}
        >
          {helperText}
        </p>
      ) : null}
    </div>
  );
};
