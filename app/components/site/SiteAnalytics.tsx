"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";
import type { JSX } from "react";

// The admin panel and the login page are not part of the portfolio audience
const PRIVATE_PATHS = ["/admin", "/auth"];

// Owner opt-out: opening any page with ?notrack=1 marks this browser, ?notrack=0 clears it
const OPT_OUT_PARAM = "notrack";
const OPT_OUT_KEY = "va-disable";

/** Drops page views of private pages; every other event is sent unchanged. */
export function excludePrivatePages(event: BeforeSendEvent): BeforeSendEvent | null {
  const { pathname } = new URL(event.url);
  return PRIVATE_PATHS.some((path: string) => pathname === path || pathname.startsWith(`${path}/`)) ? null : event;
}

/** Saves the choice carried by ?notrack= in this browser, then tells whether its visits are excluded. */
function isOwnerBrowser(url: string): boolean {
  const flag = new URL(url).searchParams.get(OPT_OUT_PARAM);
  try {
    if (flag === "1") localStorage.setItem(OPT_OUT_KEY, "1");
    if (flag === "0") localStorage.removeItem(OPT_OUT_KEY);
    return localStorage.getItem(OPT_OUT_KEY) === "1";
  } catch {
    // Storage blocked (private browsing, disabled site data): only the ?notrack=1 visit itself is dropped
    return flag === "1";
  }
}

/** Analytics filter: the owner's own browsers and the private pages are never counted. */
export function filterAnalyticsEvent(event: BeforeSendEvent): BeforeSendEvent | null {
  return isOwnerBrowser(event.url) ? null : excludePrivatePages(event);
}

/**
 * Vercel Web Analytics: cookieless page views. The script and its endpoint are served by the site
 * itself (/_vercel/insights/*), so the CSP needs no change. Rendered by the layout on Vercel only.
 */
export function SiteAnalytics(): JSX.Element {
  return <Analytics beforeSend={filterAnalyticsEvent} />;
}
