import type { Metadata } from "next";
import { getCachedPublicHero } from "@/server/cache";
import { AI_GUARDRAILS, AI_METHOD, AI_MISTAKE, AI_STEPS, REPO_URL, type AiStep } from "@/app/config/ai";
import { SiteHeader } from "@/app/components/site/SiteHeader";
import { SiteFooter } from "@/app/components/site/SiteFooter";
import { PageTitle, Section } from "@/app/components/site/ui";
import { TextLink } from "@/app/components/common/AppLink";
import { ButtonLink } from "@/app/components/common/Button";
import { GitHubIcon } from "@/app/components/common/BrandIcons";
import type { JSX, ReactNode } from "react";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Travailler avec l'IA",
  description: "Comment Brahim Nachate a construit ce site avec Claude Code : les skills utilisées, les garde-fous et ce qui reste décidé à la main.",
  alternates: { canonical: "/ia" },
};

function Block({ title, children }: { title: string; children: ReactNode }): JSX.Element {
  return (
    <section className="flex flex-col gap-4 border-t border-line py-10 md:flex-row md:gap-14">
      <h2 className="font-display text-[22px] font-bold leading-tight tracking-[-0.01em] md:w-[260px] md:shrink-0">{title}</h2>
      <div className="flex min-w-0 flex-1 flex-col gap-4 text-[17px] leading-[1.7] text-slate">{children}</div>
    </section>
  );
}

const commandClass = "font-mono text-[15px] font-medium text-ink";

export default async function AiPage(): Promise<JSX.Element> {
  const hero = await getCachedPublicHero();

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main>
        <PageTitle title="Travailler avec l'IA" lead="Comment ce site a été construit avec une IA, avec quelles commandes, et ce que je garde en main." />

        <Section className="pt-16">
          <div className="border-b border-line">
            <Block title="La méthode">
              {AI_METHOD.map((paragraph: string) => (
                <p key={paragraph} className="max-w-[64ch]">
                  {paragraph}
                </p>
              ))}
            </Block>

            <Block title="Les skills utilisées">
              <ul aria-label="Skills utilisées" className="flex flex-col">
                {AI_STEPS.map(({ need, command, skill, text }: AiStep) => (
                  <li key={command} className="grid gap-x-8 gap-y-1 border-t border-line py-5 first:border-t-0 first:pt-0 sm:grid-cols-[190px_minmax(0,1fr)]">
                    <span className="flex flex-col items-start gap-1">
                      <span className="font-display text-[17px] font-semibold leading-snug text-ink">{need}</span>
                      {skill ? (
                        <TextLink href={`${REPO_URL}/blob/main/.claude/skills/${skill}/SKILL.md`} newTab className={commandClass}>
                          {command}
                        </TextLink>
                      ) : (
                        <span className={commandClass}>{command}</span>
                      )}
                    </span>
                    <span>{text}</span>
                  </li>
                ))}
              </ul>
            </Block>

            <Block title="Les garde-fous">
              <ul className="flex max-w-[64ch] list-disc flex-col gap-2 pl-5">
                {AI_GUARDRAILS.map((rule: string) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
            </Block>

            <Block title="Un exemple d'erreur">
              <p className="max-w-[64ch]">{AI_MISTAKE}</p>
            </Block>
          </div>

          <div className="flex flex-wrap items-center gap-5 pt-10">
            <ButtonLink href={REPO_URL} newTab size="lg">
              <GitHubIcon />
              Voir le dépôt sur GitHub
            </ButtonLink>
            <TextLink href={`${REPO_URL}/blob/main/CLAUDE.md`} newTab variant="underline" className="self-center">
              Lire les consignes données à l&apos;IA
            </TextLink>
          </div>
        </Section>
      </main>
      <SiteFooter links={hero} />
    </div>
  );
}
