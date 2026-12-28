"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Menu, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { isActive, pages, site } from "@/data/site";
import { LogoMark } from "./logo";
import { ThemeChoice, ThemeSwitch } from "./theme-switch";

/** The tag beside the logo: "sample" with the sample files, "practice" with practice nowcasts, null with live data. */
export type DataTag = "sample" | "practice" | null;

/**
 * Header for every page.
 * - Wider than 900px: logo, data tag, page tabs and theme switch on one row.
 * - 600 to 900px: the page tabs move onto their own row.
 * - Below 600px: logo, data tag and a menu button. The menu holds the pages and the theme choice.
 */
export function SiteHeader({ tag }: { tag: DataTag }) {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();
  const [open, setOpen] = React.useState(false);
  const panelId = React.useId();

  // Close the menu after navigating, and on Escape.
  React.useEffect(() => setOpen(false), [pathname]);
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="flex w-full max-w-[1280px] flex-col gap-3">
      <div className="flex w-full flex-wrap items-center gap-3">
        <Link href="/" className="flex items-center gap-2.5 rounded-lg" aria-label="FoodPulse home">
          <LogoMark />
          <span className="text-[20px] font-semibold leading-7 tracking-[-0.02em] text-default-font">
            {site.name}
          </span>
        </Link>

        {/* With no tag, the spacer keeps the tabs and theme switch on the right. */}
        {tag ? <DataTagPill tag={tag} /> : <span className="mr-auto" />}

        <nav
          aria-label="Main"
          className="order-last flex w-full items-center gap-1 overflow-x-auto rounded-full border border-solid border-neutral-border bg-card p-1 min-[900px]:order-none min-[900px]:w-auto max-[599px]:hidden"
        >
          {pages.map((p) => {
            const active = isActive(pathname, p.href);
            return (
              <Link
                key={p.href}
                href={p.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-1 items-center justify-center whitespace-nowrap rounded-full px-4 py-2 text-body transition-colors min-[900px]:flex-none",
                  active ? "bg-brand-600 text-body-bold text-white" : "text-default-font hover:bg-neutral-100",
                )}
              >
                {p.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2 min-[900px]:ml-0">
          <ThemeSwitch className="max-[599px]:hidden" />
          <button
            type="button"
            className="hidden h-11 w-11 items-center justify-center rounded-full border border-solid border-neutral-border bg-card text-default-font max-[599px]:flex"
            aria-expanded={open}
            aria-controls={panelId}
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X className="h-[18px] w-[18px]" /> : <Menu className="h-[18px] w-[18px]" />}
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={panelId}
            key="menu"
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -6 }}
            transition={{ duration: reduceMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="w-full rounded-[20px] border border-solid border-neutral-border bg-card p-2 shadow-[0_18px_40px_-24px_rgba(15,36,24,0.45)] min-[600px]:hidden"
          >
            <nav aria-label="Main" className="flex flex-col gap-0.5">
              {pages.map((p) => {
                const active = isActive(pathname, p.href);
                return (
                  <Link
                    key={p.href}
                    href={p.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-12 items-center justify-between rounded-[14px] px-3.5 text-[17px] leading-6",
                      active ? "bg-good-bg font-medium text-good-strong" : "text-default-font hover:bg-neutral-100",
                    )}
                  >
                    {p.label}
                    {active && <span className="h-2 w-2 rounded-full bg-brand-600" aria-hidden="true" />}
                  </Link>
                );
              })}
            </nav>
            <div className="my-2 h-px w-full bg-neutral-border" />
            <ThemeChoice />
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

const TAGS = {
  sample: { label: "Sample", tip: `Sample data until ${site.sampleDataUntil}` },
  practice: { label: "Practice", tip: "Practice nowcasts, not published" },
} as const;

/**
 * Small "Sample" or "Practice" tag. Hover or focus says what the figures are. Below 600px the tip
 * lines up with the tag's right edge: from its left edge it would run past a 320px screen, and
 * even hidden it would make the page scroll sideways.
 */
function DataTagPill({ tag }: { tag: NonNullable<DataTag> }) {
  const tipId = React.useId();
  return (
    <span className="group relative mr-auto min-[900px]:mr-auto">
      <button
        type="button"
        aria-describedby={tipId}
        className="flex items-center rounded-full bg-warning-100 px-2.5 py-1 text-caption-bold text-warning-800"
      >
        {TAGS[tag].label}
      </button>
      <span
        id={tipId}
        role="tooltip"
        className="pointer-events-none absolute left-0 top-[calc(100%+6px)] max-[599px]:left-auto max-[599px]:right-0 z-20 whitespace-nowrap rounded-lg bg-[#16201a] px-2.5 py-1.5 text-caption text-white opacity-0 shadow-md transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 dark:bg-[#e4eae5] dark:text-[#16201a]"
      >
        {TAGS[tag].tip}
      </span>
    </span>
  );
}
