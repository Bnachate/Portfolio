import { AI_GUARDRAILS, AI_LEAD, AI_METHOD, AI_MISTAKE, AI_SECTION_ID, AI_STEPS, REPO_URL, type AiStep } from "@/app/config/ai";
import { TextLink } from "@/app/components/common/AppLink";
import type { JSX, ReactNode } from "react";

function Block({ title, children }: { title: string; children: ReactNode }): JSX.Element {
  return (
    <div className="flex flex-col gap-4 border-t border-line py-8 md:flex-row md:gap-14">
      <h4 className="font-display text-[20px] font-bold leading-tight tracking-[-0.01em] md:w-[220px] md:shrink-0">{title}</h4>
      <div className="flex min-w-0 flex-1 flex-col gap-4 text-[17px] leading-[1.7] text-slate">{children}</div>
    </div>
  );
}

const commandClass = "font-mono text-[15px] font-medium text-ink";

/** How this very site was built with AI: shown under its project, on /projets. Texts in app/config/ai.ts. */
export function AiSection(): JSX.Element {
  return (
    <section id={AI_SECTION_ID} aria-labelledby={`${AI_SECTION_ID}-title`} className="flex scroll-mt-8 flex-col gap-8">
      <div className="flex flex-col gap-3">
        <h3 id={`${AI_SECTION_ID}-title`} className="font-display text-[clamp(24px,2.8vw,32px)] font-bold leading-[1.1] tracking-[-0.02em]">
          Travailler avec l&apos;IA
        </h3>
        <p className="max-w-[58ch] text-[19px] leading-[1.65] text-slate">{AI_LEAD}</p>
      </div>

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

      <TextLink href={`${REPO_URL}/blob/main/CLAUDE.md`} newTab variant="underline">
        Lire les consignes données à l&apos;IA
      </TextLink>
    </section>
  );
}
