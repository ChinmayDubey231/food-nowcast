import Link from "next/link";

import { Button } from "@/components/ui/button";
import { pages, site } from "@/data/site";
import { LogoMark } from "./logo";

const dataLinks = [
  { label: "Latest nowcast as JSON", href: "/api/nowcast" },
  { label: "DoCA retail prices", href: "https://fcainfoweb.nic.in/" },
  { label: "Agmarknet mandi prices", href: "https://agmarknet.gov.in/" },
  { label: "MoSPI CPI", href: "https://www.mospi.gov.in/" },
];

const projectLinks = [
  { label: "Source code on GitHub", href: site.githubUrl },
  { label: "Every nowcast, in Git", href: `${site.githubUrl}/tree/main/pipeline-data` },
];

const linkClass = "text-body text-[#b9cbbe] transition-colors hover:text-white";

/** Footer on every page. Dark green in both themes. */
export function SiteFooter() {
  return (
    <footer className="site-footer flex w-full max-w-[1280px] flex-col gap-8 rounded-[28px] bg-hero px-10 py-10 mobile:gap-6 mobile:rounded-[22px] mobile:px-5 mobile:py-7">
      <div className="flex w-full flex-wrap items-start gap-x-6 gap-y-8">
        {/* Shrinks only when its row is narrower than 320px, as on the smallest phones. */}
        <div className="flex shrink grow basis-[320px] flex-col items-start gap-4">
          <div className="flex items-center gap-2.5">
            <LogoMark />
            <span className="text-heading-3 text-white">{site.name}</span>
          </div>
          <p className="max-w-[360px] text-body text-[#b9cbbe]">{site.description}</p>
          <Button asChild variant="light">
            <Link href="/track-record">See every month&apos;s score</Link>
          </Button>
        </div>

        <FooterColumn title="Pages" className="basis-[120px]">
          {pages.map((p) => (
            <Link key={p.href} href={p.href} className={linkClass}>
              {p.label}
            </Link>
          ))}
        </FooterColumn>

        <FooterColumn title="Data" className="basis-[170px]">
          {dataLinks.map((l) => (
            <a key={l.label} href={l.href} className={linkClass} {...external(l.href)}>
              {l.label}
            </a>
          ))}
        </FooterColumn>

        <FooterColumn title="Project" className="basis-[170px]">
          {projectLinks.map((l) => (
            <a key={l.label} href={l.href} className={linkClass} {...external(l.href)}>
              {l.label}
            </a>
          ))}
          <span className="text-body text-[#b9cbbe]">Built by {site.author}</span>
        </FooterColumn>
      </div>

      <div className="flex w-full flex-col gap-2 border-t border-solid border-[#24402f] pt-6">
        <p className="text-caption text-[#94ab9b]">
          FoodPulse is an independent estimate, not an official statistic, and is not affiliated with MoSPI or the
          Government of India. Official CPI figures are published by MoSPI.
        </p>
        <p className="text-caption text-[#94ab9b]">© {new Date().getFullYear()} {site.author}</p>
      </div>
    </footer>
  );
}

function FooterColumn({
  title,
  className,
  children,
}: {
  title: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <nav aria-label={title} className={`flex flex-col items-start gap-2.5 ${className ?? ""}`}>
      <span className="text-body-bold text-white">{title}</span>
      {children}
    </nav>
  );
}

function external(href: string) {
  return href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {};
}
