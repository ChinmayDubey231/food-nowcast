import { cn } from "@/lib/utils";

/** White (or dark) rounded card used across the site. */
export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <section
      className={cn(
        "flex w-full flex-col items-start gap-3 rounded-2xl border border-solid border-neutral-border bg-card px-5 py-5",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function CardTitle({ title, note }: { title: string; note?: string }) {
  return (
    <div className="flex flex-col items-start">
      <h2 className="text-heading-3 text-default-font">{title}</h2>
      {note && <p className="text-caption text-subtext-color">{note}</p>}
    </div>
  );
}

type Tone = "up" | "down" | "good" | "muted";
const toneClass: Record<Tone, string> = {
  up: "text-error-500",
  down: "text-down",
  good: "text-brand-700",
  muted: "text-subtext-color",
};

/**
 * One figure with a label above and a change line below. The figure steps down a size when the
 * card is narrow (four cards to a row on a tablet, two on the smallest phones), so the longest one,
 * an 11-character mandi price such as "₹72,533/qtl", still fits: it is 182px wide in text-metric
 * and 122px in text-heading-2.
 */
export function StatCard({
  label,
  value,
  change,
  tone = "muted",
}: {
  label: string;
  value: string;
  change: string;
  tone?: Tone;
}) {
  return (
    <div className="@container flex flex-col items-start gap-1.5 rounded-2xl border border-solid border-neutral-border bg-card px-5 py-4 mobile:px-3.5">
      <span className="text-body text-subtext-color">{label}</span>
      {/* The phone size holds only from 124px, where text-heading-3 takes over: mobile: rules come
          after container rules in the CSS, so an unlimited one would win over it. */}
      <span className="text-metric text-default-font mobile:@min-[124px]:text-heading-2 @max-[186px]:text-heading-2 @max-[124px]:text-heading-3">
        {value}
      </span>
      <span className={cn("text-body-bold", toneClass[tone])}>{change}</span>
    </div>
  );
}

/** Legend entry: a short line or a square swatch, then a label. */
export function LegendItem({
  label,
  swatchClass,
  shape = "line",
}: {
  label: string;
  swatchClass: string;
  shape?: "line" | "square";
}) {
  return (
    <span className="flex items-center gap-1.5">
      <span
        aria-hidden="true"
        className={cn(shape === "line" ? "h-0.5 w-4" : "h-3 w-3 rounded-sm", "flex-none", swatchClass)}
      />
      <span className="text-caption text-subtext-color">{label}</span>
    </span>
  );
}

/** Labelled horizontal bar, e.g. average error in percentage points. */
export function MeterRow({
  label,
  value,
  percent,
  barClass,
}: {
  label: string;
  value: string;
  percent: number;
  barClass: string;
}) {
  return (
    <div className="flex w-full flex-col gap-1">
      <div className="flex w-full items-center justify-between">
        <span className="text-body text-default-font">{label}</span>
        <span className="text-body-bold text-default-font">{value}</span>
      </div>
      <div className="h-2 w-full rounded-full bg-neutral-100">
        <div className={cn("h-full rounded-full", barClass)} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

/** Pill-shaped option group (30D / 60D / 1Y). Display only until the charts are wired to data. */
export function RangeTabs({ options, selected }: { options: string[]; selected: string }) {
  return (
    <div role="group" aria-label="Range" className="flex items-center rounded-full bg-neutral-100 p-[3px]">
      {options.map((o) => (
        <span
          key={o}
          aria-current={o === selected ? "true" : undefined}
          className={cn(
            "rounded-full px-3.5 py-1.5 text-caption text-default-font",
            o === selected && "bg-card text-caption-bold",
          )}
        >
          {o}
        </span>
      ))}
    </div>
  );
}
