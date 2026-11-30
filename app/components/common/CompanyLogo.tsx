"use client";

import { useState } from "react";
import { cn } from "./utils";
import type { JSX } from "react";

export type CompanyLogoSize = "sm" | "md" | "lg";

const SIZES: Record<CompanyLogoSize, string> = {
  sm: "h-8 w-8 rounded-md text-xs",
  md: "h-12 w-12 rounded-lg text-base",
  lg: "h-16 w-16 rounded-xl text-xl",
};

/** "Octelio Conseil" -> "OC", "Weborama" -> "W". */
export function companyInitials(name: string): string {
  return name
    .split(/[\s\-–&.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word: string) => word.charAt(0).toLocaleUpperCase("fr"))
    .join("");
}

/**
 * Square logo of an employer, or its initials when it has none or the image fails to load.
 * Decorative: the company name is always written next to it.
 * White background, so the logo stays readable on the ink hover of the experience cards.
 */
export function CompanyLogo({
  name,
  logoUrl,
  size = "md",
  className,
}: {
  name: string;
  logoUrl: string | null;
  size?: CompanyLogoSize;
  className?: string;
}): JSX.Element {
  // The URL that failed: a new URL (fixed in the admin) is tried again
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(logoUrl) && logoUrl !== failedUrl;

  return (
    <span
      aria-hidden="true"
      data-testid="company-logo"
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden border border-line bg-white font-display font-bold tracking-[-0.02em] text-ink",
        SIZES[size],
        className,
      )}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- small logo, any http(s) URL from the admin
        <img src={logoUrl ?? undefined} alt="" className="h-full w-full object-contain" onError={() => setFailedUrl(logoUrl)} />
      ) : (
        companyInitials(name)
      )}
    </span>
  );
}
