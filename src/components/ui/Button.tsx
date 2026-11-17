import React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[8px] font-medium transition-[color,background-color,border-color,box-shadow,transform] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-500)] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 min-h-[44px] px-4 py-2 text-sm cursor-pointer active:translate-y-[0.5px]",
  {
    variants: {
      variant: {
        primary:
          "bg-[var(--navy-900)] text-white hover:bg-[var(--navy-700)] shadow-sm",
        accent:
          "bg-[var(--gold-500)] text-[var(--navy-900)] font-semibold hover:bg-[#d6b15e] shadow-sm",
        secondary:
          "bg-white text-[var(--navy-900)] border border-[var(--navy-900)] hover:bg-[var(--bg-subtle)]",
        ghost:
          "bg-transparent text-[var(--navy-900)] hover:bg-[var(--bg-subtle)]",
        "ghost-dark":
          "bg-transparent text-white hover:bg-white/10",
        destructive:
          "bg-[var(--danger-600)] text-white hover:bg-[#a93226] shadow-sm",
      },
      size: {
        default: "min-h-[44px] px-4 py-2 text-sm",
        sm: "min-h-[40px] px-3 py-1.5 text-sm",
        lg: "min-h-[48px] px-6 py-3 text-base",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    );
  }
);

Button.displayName = "Button";
