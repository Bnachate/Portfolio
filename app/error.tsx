"use client";

import { SiteHeader } from "@/app/components/site/SiteHeader";
import { Section } from "@/app/components/site/ui";
import { Button, ButtonLink } from "@/app/components/common/Button";
import type { JSX } from "react";

/** Shown when a page fails to render (database down...). No footer: its links come from the database. */
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }): JSX.Element {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main>
        <Section className="pt-[72px]">
          <div className="flex flex-col gap-6">
            <h1 className="font-display text-[clamp(48px,7vw,80px)] font-bold leading-[0.98] tracking-[-0.035em]">Une erreur est survenue</h1>
            <p className="max-w-[60ch] text-[21px] leading-[1.6] text-slate">
              Cette page n&apos;a pas pu s&apos;afficher. Le problème est sans doute temporaire : réessayez dans un instant.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Button size="lg" onClick={retry}>
                Réessayer
              </Button>
              <ButtonLink href="/" size="lg" variant="outline">
                Retour à l&apos;accueil
              </ButtonLink>
            </div>
          </div>
        </Section>
      </main>
    </div>
  );
}
