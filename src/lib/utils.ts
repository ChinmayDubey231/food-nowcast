import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Teach tailwind-merge the FoodPulse type scale, so `text-body` is treated as a
// font size and not mistaken for a colour (which would drop `text-default-font`).
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        { text: ["caption", "caption-bold", "body", "body-bold", "heading-1", "heading-2", "heading-3", "metric"] },
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
