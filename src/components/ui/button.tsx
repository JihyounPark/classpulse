// Adapted from the shadcn/ui Button pattern for native buttons.
import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
const buttonVariants = cva(
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed [&_svg]:size-5",
  {
    variants: {
      variant: {
        default: "bg-[#3165C4] text-white hover:bg-[#224F9E]",
        ghost: "hover:bg-blue-500/10",
        outline: "border border-[var(--line)] hover:bg-blue-500/10",
      },
    },
    defaultVariants: { variant: "default" },
  },
);
export function Button({
  variant,
  className,
  type = "button",
  ...props
}: ComponentProps<"button"> & VariantProps<typeof buttonVariants>) {
  return (
    <button
      type={type}
      data-slot="button"
      className={twMerge(clsx(buttonVariants({ variant }), className))}
      {...props}
    />
  );
}
