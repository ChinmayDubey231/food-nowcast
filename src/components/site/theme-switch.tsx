"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Monitor, Moon, Sun } from "lucide-react";

import { cn } from "@/lib/utils";

const modes = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Monitor },
] as const;

function useMounted() {
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  return mounted;
}

/** Icon-only Light / Dark / System switch for the desktop header. */
export function ThemeSwitch({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();
  const current = mounted ? theme : undefined;

  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      className={cn(
        "flex items-center gap-0.5 rounded-full border border-solid border-neutral-border bg-card p-[3px]",
        className,
      )}
    >
      {modes.map(({ value, label, Icon }) => {
        const checked = current === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={label}
            title={label}
            onClick={() => setTheme(value)}
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-full transition-colors",
              checked ? "bg-brand-600 text-white" : "text-subtext-color hover:bg-neutral-100 hover:text-default-font",
            )}
          >
            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}

/** Labelled Light / Dark / System control for the phone menu. */
export function ThemeChoice() {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();
  const current = mounted ? theme : undefined;

  return (
    <div className="flex w-full flex-col gap-2 px-1.5 pb-1">
      <span id="fp-theme-label" className="pl-2 text-caption text-subtext-color">
        Theme
      </span>
      <div
        role="radiogroup"
        aria-labelledby="fp-theme-label"
        className="flex w-full items-center gap-1 rounded-[14px] bg-neutral-100 p-1"
      >
        {modes.map(({ value, label, Icon }) => {
          const checked = current === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={checked}
              onClick={() => setTheme(value)}
              className={cn(
                "flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-[11px] text-body transition-colors",
                checked
                  ? "bg-card text-body-bold text-default-font shadow-[0_1px_3px_rgba(15,36,24,0.18)]"
                  : "text-subtext-color hover:text-default-font",
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
