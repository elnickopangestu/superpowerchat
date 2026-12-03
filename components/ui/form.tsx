import { forwardRef } from "react";
import { cn } from "@/lib/utils";

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        "h-12 w-full rounded-sm border border-border-strong bg-surface-sunken px-4 text-sm md:text-[15px] text-ink placeholder:text-ink-subtle hover:border-ink-muted focus:border-accent focus:outline-none focus:shadow-focus disabled:opacity-40",
        className
      )}
      {...props}
    />
  )
);
Input.displayName = "Input";

export const Textarea = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        "min-h-[96px] w-full rounded-sm border border-border-strong bg-surface-sunken px-4 py-3 text-sm md:text-[15px] text-ink placeholder:text-ink-subtle hover:border-ink-muted focus:border-accent focus:outline-none focus:shadow-focus",
        className
      )}
      {...props}
    />
  )
);
Textarea.displayName = "Textarea";

export const Select = forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        "h-12 w-full rounded-sm border border-border-strong bg-surface-sunken px-4 text-sm md:text-[15px] text-ink focus:border-accent focus:outline-none focus:shadow-focus",
        className
      )}
      {...props}
    />
  )
);
Select.displayName = "Select";

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("mb-2 block text-[13px] font-semibold text-ink", className)} {...props} />;
}

export function Badge({
  className,
  tone = "default",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: "default" | "blue" | "gold" | "green" | "red" | "amber" | "slate" }) {
  const tones: Record<string, string> = {
    default: "bg-primary-soft text-primary-ink",
    blue: "bg-accent-soft text-accent-ink",
    gold: "bg-warning-soft text-warning",
    green: "bg-success-soft text-success",
    red: "bg-danger-soft text-danger",
    amber: "bg-warning-soft text-warning",
    slate: "bg-surface-sunken text-ink",
  };
  return (
    <span
      className={cn(
        "inline-flex h-[22px] items-center gap-1 whitespace-nowrap rounded-full px-2 text-[11px] font-bold uppercase tracking-[0.04em]",
        tones[tone],
        className
      )}
      {...props}
    />
  );
}
