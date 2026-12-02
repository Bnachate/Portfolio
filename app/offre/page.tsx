import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Eye } from "lucide-react";
import { getCurrentUser } from "@/server/auth";
import { getCachedPublicHero } from "@/server/cache";
import { OFFER, OFFER_PATH, OFFER_PUBLIC, type OfferBlock, type OfferStep } from "@/app/config/offer";
import { SiteHeader } from "@/app/components/site/SiteHeader";
import { SiteFooter } from "@/app/components/site/SiteFooter";
import { ArrowIcon, Section } from "@/app/components/site/ui";
import { ButtonLink } from "@/app/components/common/Button";
import type { JSX, ReactNode } from "react";

export const dynamic = "force-dynamic";

// A draft has nothing to do in search results
export const metadata: Metadata = {
  title: "Offre cabinets d'avocats",
  description: OFFER.lead,
  alternates: { canonical: OFFER_PATH },
  ...(OFFER_PUBLIC ? {} : { robots: { index: false, follow: false } }),
};

function SectionTitle({ id, children }: { id: string; children: ReactNode }): JSX.Element {
  return (
    <h2 id={id} className="font-display text-[clamp(28px,4vw,40px)] font-bold leading-tight tracking-[-0.02em]">
      {children}
    </h2>
  );
}

function BlockGrid({ blocks, columns }: { blocks: OfferBlock[]; columns: string }): JSX.Element {
  return (
    <ul className={`grid gap-5 ${columns}`}>
      {blocks.map((block: OfferBlock) => (
        <li key={block.title} className="rounded-2xl border border-line bg-white p-6">
          <h3 className="font-display text-xl font-bold">{block.title}</h3>
          <p className="mt-3 text-[17px] leading-[1.65] text-slate">{block.text}</p>
        </li>
      ))}
    </ul>
  );
}

/**
 * Freelance offer for law firms. Draft for now: while OFFER_PUBLIC is false, only a logged-in
 * admin sees it (the session is checked on the server) and visitors get the 404 page.
 */
export default async function OfferPage(): Promise<JSX.Element> {
  if (!OFFER_PUBLIC && !(await getCurrentUser())) notFound();
  const hero = await getCachedPublicHero();

  return (
    <div className="min-h-screen">
      {!OFFER_PUBLIC && (
        <p className="flex items-center justify-center gap-2 bg-mint-pale px-4 py-3 text-center font-display text-base text-ink">
          <Eye size={18} aria-hidden="true" className="shrink-0" />
          Brouillon : cette page n&apos;est visible que par vous (administrateur).
        </p>
      )}
      <SiteHeader />
      <main>
        <Section className="pt-[72px]">
          <div className="flex flex-col gap-6">
            <p className="font-mono text-sm uppercase tracking-[0.08em] text-mint">{OFFER.eyebrow}</p>
            <h1 className="max-w-[18ch] font-display text-[clamp(44px,6.5vw,76px)] font-bold leading-[1] tracking-[-0.035em]">{OFFER.title}</h1>
            <p className="max-w-[62ch] text-[21px] leading-[1.6] text-slate">{OFFER.lead}</p>
            <div className="flex flex-wrap gap-3">
              <ButtonLink href="/contact" variant="primary" size="lg">
                {OFFER.cta}
                <ArrowIcon />
              </ButtonLink>
              <ButtonLink href="#prix" variant="outline" size="lg">
                Voir le prix
              </ButtonLink>
            </div>
          </div>
        </Section>

        <Section className="pt-20" aria-labelledby="constat">
          <div className="flex flex-col gap-8">
            <SectionTitle id="constat">Ce qui vous coûte des clients aujourd&apos;hui</SectionTitle>
            <BlockGrid blocks={OFFER.problems} columns="sm:grid-cols-2" />
          </div>
        </Section>

        <Section className="pt-20" aria-labelledby="livrables">
          <div className="flex flex-col gap-8">
            <SectionTitle id="livrables">Ce que je mets en place</SectionTitle>
            <BlockGrid blocks={OFFER.deliverables} columns="lg:grid-cols-3" />
          </div>
        </Section>

        <Section className="pt-20" aria-labelledby="parcours">
          <div className="flex flex-col gap-8">
            <SectionTitle id="parcours">Le parcours d&apos;un nouveau client, sans effort de votre part</SectionTitle>
            <ol className="border-t border-line">
              {OFFER.journey.map((step: OfferStep, index: number) => (
                <li key={step.title} className="grid gap-2 border-b border-line py-6 sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-8">
                  <p className="font-mono text-sm text-mint">
                    {String(index + 1).padStart(2, "0")} · {step.when}
                  </p>
                  <div>
                    <h3 className="font-display text-xl font-bold">{step.title}</h3>
                    <p className="mt-2 max-w-[64ch] text-[17px] leading-[1.65] text-slate">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="rounded-2xl bg-mist p-6">
              <p className="font-display text-lg font-bold">Ce que vous voyez : un tableau de suivi de toutes vos demandes</p>
              <ol aria-label="Étapes du tableau de suivi" className="mt-4 flex flex-wrap items-center gap-2">
                {OFFER.pipeline.map((stage: string, index: number) => (
                  <li key={stage} className="flex items-center gap-2">
                    <span className="rounded bg-white px-3 py-1.5 font-display text-base">{stage}</span>
                    {index < OFFER.pipeline.length - 1 && <span aria-hidden="true" className="text-slate">→</span>}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </Section>

        <Section className="pt-20" aria-labelledby="engagements">
          <div className="flex flex-col gap-8">
            <SectionTitle id="engagements">Mes engagements</SectionTitle>
            <BlockGrid blocks={OFFER.commitments} columns="lg:grid-cols-3" />
          </div>
        </Section>

        <section id="prix" aria-labelledby="prix-titre" className="mt-24 bg-ink px-[clamp(20px,6vw,80px)] py-16 text-on-ink">
          <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-10 md:flex-row md:items-start md:justify-between">
            <div className="flex flex-col gap-4">
              <h2 id="prix-titre" className="font-display text-[clamp(28px,4vw,40px)] font-bold leading-tight">
                Un prix fixe
              </h2>
              <p className="font-display text-[56px] font-bold leading-none text-mint-light">{OFFER.price.amount}</p>
              <ul className="flex flex-col gap-2 text-[17px] text-on-ink-soft">
                {OFFER.price.details.map((detail: string) => (
                  <li key={detail} className="flex gap-2">
                    <span aria-hidden="true" className="text-mint-light">—</span>
                    {detail}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex max-w-[46ch] flex-col gap-6">
              <h2 className="font-display text-2xl font-bold">Qui suis-je ?</h2>
              <p className="text-[17px] leading-[1.7] text-on-ink-soft">{OFFER.about}</p>
              <ButtonLink href="/contact" variant="mint" size="lg" className="self-start">
                {OFFER.cta}
                <ArrowIcon />
              </ButtonLink>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter links={hero} />
    </div>
  );
}
