import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

// shadcn/ui Button, with the variants the FoodPulse designs use.
const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full font-sans text-body-bold transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        // Green filled button
        default: "bg-brand-600 text-white hover:bg-brand-500",
        // White pill on the dark green hero and footer (white in both themes)
        light: "bg-white text-[#16201a] hover:bg-[#eef1ec]",
        // Outlined pill on the dark green hero
        outlineLight: "border border-solid border-white/30 bg-transparent text-white hover:bg-white/15",
        // Card-coloured pill with a border
        outline: "border border-solid border-neutral-border bg-card text-default-font hover:bg-neutral-100",
        // Text-only green link
        link: "rounded-md px-0 text-brand-700 underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4",
        lg: "h-12 px-6",
        icon: "h-11 w-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot : "button";
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}

export { Button, buttonVariants };
