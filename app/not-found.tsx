import type { Metadata } from "next";
import { getCachedPublicHero } from "@/server/cache";
import { SiteHeader } from "@/app/components/site/SiteHeader";
import { SiteFooter } from "@/app/components/site/SiteFooter";
import { ArrowIcon, Section } from "@/app/components/site/ui";
import { ButtonLink } from "@/app/components/common/Button";
import { TextLink } from "@/app/components/common/AppLink";
import type { JSX } from "react";

export const metadata: Metadata = {
  title: "Page introuvable",
  robots: { index: false, follow: true },
};

type Suggestion = { href: string; label: string };

const SUGGESTIONS: Suggestion[] = [
  { href: "/projets", label: "Les projets" },
  { href: "/experience", label: "Le parcours" },
  { href: "/competences", label: "Les compétences" },
  { href: "/contact", label: "Le formulaire de contact" },
];

/**
 * Shown for unknown URLs and every notFound() (unknown employer, invalid project id),
 * with the 404 status. Same header and footer as the rest of the site.
 */
export default async function NotFound(): Promise<JSX.Element> {
  // The footer links are not worth an error page of their own: fall back to no links if the database fails
  const hero = await getCachedPublicHero().catch(() => null);

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main>
        <Section className="pt-[72px]">
          <div className="flex flex-col gap-6">
            <p className="font-mono text-sm text-slate">Erreur 404</p>
            <h1 className="font-display text-[clamp(48px,7vw,80px)] font-bold leading-[0.98] tracking-[-0.035em]">Page introuvable</h1>
            <p className="max-w-[60ch] text-[21px] leading-[1.6] text-slate">
              Cette adresse ne mène à aucune page du site. Le lien est peut-être ancien, ou l&apos;adresse contient une faute de frappe.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <ButtonLink href="/" size="lg">
                Retour à l&apos;accueil
                <ArrowIcon />
              </ButtonLink>
            </div>
          </div>
        </Section>

        <Section className="pt-16">
          <nav aria-label="Pages du site" className="border-t border-line pt-8">
            <h2 className="mb-4 font-display text-[22px] font-bold">Vous cherchiez peut-être</h2>
            <ul className="flex flex-col gap-3 text-[17px]">
              {SUGGESTIONS.map(({ href, label }: Suggestion) => (
                <li key={href}>
                  <TextLink href={href} variant="underline">
                    {label}
                  </TextLink>
                </li>
              ))}
            </ul>
          </nav>
        </Section>
      </main>
      {hero && <SiteFooter links={hero} />}
    </div>
  );
}
