import { clsx } from "clsx";
import type { ButtonHTMLAttributes, ReactNode } from "react";

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  children: ReactNode;
  selected?: boolean;
}

export function IconButton({
  label,
  children,
  className,
  selected = false,
  ...buttonProps
}: IconButtonProps) {
  return (
    <button
      aria-label={label}
      aria-pressed={selected}
      className={clsx("icon-button", className)}
      type="button"
      {...buttonProps}
    >
      {children}
    </button>
  );
}
