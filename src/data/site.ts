// Site-wide settings. All figures on the site are labelled sample data until
// the real pipeline is connected.
export const site = {
  name: "FoodPulse",
  description:
    "A daily estimate of India's food inflation, published before the official number and scored against it every month.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://food-nowcast.vercel.app",
  sampleDataUntil: "16 Mar 2027",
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

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}
