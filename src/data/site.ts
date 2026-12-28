// Site-wide settings. All figures on the site are labelled sample data until
// the real pipeline is connected.
export const site = {
  name: "FoodPulse",
  description:
    "A daily estimate of India's food inflation, published before the official number and scored against it every month.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://food-nowcast.vercel.app",
  sampleDataUntil: "16 Jan 2027",
  githubUrl: "https://github.com/ChinmayDubey231/food-nowcast",
  author: "Chinmay Dubey",
};

export const pages = [
  { href: "/", label: "Home" },
  { href: "/track-record", label: "Track record" },
  { href: "/drivers", label: "Drivers" },
  { href: "/method", label: "Method" },
  { href: "/data-health", label: "Data health" },
] as const;

/**
 * The Drivers waterfall, left to right: one item (its slug) or one group of items.json (its
 * group). Every other item adds up to "Other items", and the nowcast bar comes last. The chart has
 * room for six. Used when the site reads pipeline-data/.
 */
export const driversWaterfall: ({ label: string; slug: string } | { label: string; group: string })[] = [
  { label: "Tomato", slug: "tomato" },
  { label: "Onion", slug: "onion" },
  { label: "Milk", slug: "milk" },
  { label: "Cereals", group: "cereals" },
  { label: "Edible oils", group: "oils-fats" },
  { label: "Pulses", group: "pulses" },
];

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}
