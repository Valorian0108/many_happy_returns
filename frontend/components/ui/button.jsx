import * as React from "react";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Slot } from "radix-ui";

/* v6 brutalist key: square, ink outline, straight-down hard edge, presses
   straight down. Orange is the one loud hue and carries ink text (5.2:1).
   Focus ring comes from the global :focus-visible rule in globals.css. */
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-none border-[3px] border-[var(--ink)] font-heading text-base font-semibold leading-tight select-none shadow-[0_5px_0_var(--ink)] transition-[box-shadow,transform] duration-100 hover:translate-y-[2px] hover:shadow-[0_3px_0_var(--ink)] active:translate-y-[5px] active:shadow-none disabled:pointer-events-none disabled:bg-[var(--field)] disabled:text-[var(--ink-soft)] disabled:opacity-55 disabled:shadow-none disabled:hover:translate-y-0 disabled:hover:shadow-none [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-[var(--orange)] text-[var(--ink)]",
        plain: "bg-[var(--surface)] text-[var(--ink)]",
        amber: "bg-[var(--amber)] text-[var(--ink)]",
        destructive: "bg-[var(--cherry-dark)] text-[var(--surface)]",
      },
      size: {
        default: "h-10 px-4",
        sm: "h-8 px-3 text-sm",
        lg: "h-12 px-6",
        wide: "h-10 w-full px-4",
        icon: "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}) {
  const Comp = asChild ? Slot.Root : "button";

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
