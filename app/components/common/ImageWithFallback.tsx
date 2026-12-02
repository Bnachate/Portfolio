"use client";
import Image from "next/image";
import { useState } from "react";
import { cn } from "./utils";
import type { JSX } from "react";

export type ImageWithFallbackProps = {
  src: string;
  alt: string;
  className?: string;
  /** Intrinsic size in pixels: it gives the ratio and reserves the space; CSS classes set the displayed size. */
  width: number;
  height: number;
  /** Displayed width (`sizes` attribute), used to pick the right file of an optimized image. */
  sizes?: string;
  /** Loads the image right away instead of lazily: for the main image above the fold. */
  priority?: boolean;
};

/**
 * Only paths of this site (`/projects/x.jpg`) go through the Next.js image optimizer. Admin URLs may
 * point to any https host, and allowing them all in `images.remotePatterns` would turn the
 * optimizer into an open image proxy: those are loaded as they are.
 */
export function isOptimizable(src: string): boolean {
  return src.startsWith("/") && !src.startsWith("//") && !src.startsWith("/\\");
}

/** Image that shows a placeholder when it fails to load, and tries again when its URL changes. */
export function ImageWithFallback({ src, alt, className, width, height, sizes, priority = false }: ImageWithFallbackProps): JSX.Element {
  // The source that failed: a new `src` (URL fixed in the admin) is tried again
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src || failedSrc === src) {
    return (
      <div role="img" aria-label={`${alt} (image indisponible)`} data-original-url={src} className={cn("flex items-center justify-center overflow-hidden bg-mist", className)}>
        <svg width="88" height="88" viewBox="0 0 88 88" fill="none" stroke="currentColor" strokeWidth="3.7" strokeLinejoin="round" className="max-h-full max-w-full text-slate opacity-60" aria-hidden="true">
          <rect x="16" y="16" width="56" height="56" rx="6" />
          <path d="m16 58 16-18 32 32" />
          <circle cx="53" cy="35" r="7" />
        </svg>
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      sizes={sizes}
      priority={priority}
      unoptimized={!isOptimizable(src)}
      className={className}
      onError={() => setFailedSrc(src)}
    />
  );
}
