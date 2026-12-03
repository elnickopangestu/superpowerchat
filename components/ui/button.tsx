import { forwardRef } from "react";
import { cn } from "@/lib/utils";

type Variant = "default" | "outline" | "ghost" | "secondary" | "destructive" | "gold";
type Size = "sm" | "md" | "lg";

const variantClasses: Record<Variant, string> = {
  default: "bg-primary text-on-primary hover:bg-primary-hover active:bg-primary-pressed",
  outline: "border border-border-strong bg-transparent text-ink hover:bg-surface-sunken",
  ghost: "text-ink-muted hover:bg-surface-sunken hover:text-ink",
  secondary: "bg-surface-raised text-ink hover:bg-surface-sunken",
  destructive: "border border-danger bg-danger-soft text-danger",
  gold: "bg-accent text-on-accent hover:bg-accent-hover",
};

const sizeClasses: Record<Size, string> = {
  sm: "h-9 px-4 text-[13px]",
  md: "h-11 px-5 text-sm",
  lg: "h-[52px] px-6 text-[15px]",
};

export function buttonClasses(variant: Variant = "default", size: Size = "md") {
  return cn(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-bold transition-[background-color,transform] duration-150 ease-out active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40",
    variantClasses[variant],
    sizeClasses[size]
  );
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "md", ...props }, ref) => (
    <button ref={ref} className={cn(buttonClasses(variant, size), className)} {...props} />
  )
);
Button.displayName = "Button";
