import { ChevronDown } from "lucide-react";
import { TextLink } from "@/app/components/common/AppLink";
import { TextBlocks } from "@/app/components/experience/TextBlocks";
import type { JSX, ReactNode } from "react";
import type { AiSkillDTO, ProjectAiDTO } from "@/server/services/project-ai";

function Block({ title, children }: { title: string; children: ReactNode }): JSX.Element {
  return (
    <div className="flex flex-col gap-4 border-t border-line py-8 md:flex-row md:gap-14">
      <h4 className="font-display text-[20px] font-bold leading-tight tracking-[-0.01em] md:w-[220px] md:shrink-0">{title}</h4>
      <div className="min-w-0 flex-1 text-[17px] leading-[1.7] text-slate">{children}</div>
    </div>
  );
}

const textClass = "max-w-[64ch] text-[17px] [&>ul:first-child]:mt-0";
const commandClass = "break-words font-mono text-[15px] font-medium text-ink";

/**
 * How a project was built with AI, under its card on /projets. Edited from the admin ("IA" button of a project).
 * Title and introduction show, the rest unfolds (native <details>: no script, the text stays in the page).
 * Empty fields are left out, and nothing shows when all of them are empty.
 */
export function AiSection({ ai, projectTitle }: { ai: ProjectAiDTO; projectTitle: string }): JSX.Element | null {
  const { intro, method, guardrails, mistake, guidelinesUrl, skills }: ProjectAiDTO = ai;
  const hasDetail = Boolean(method || guardrails || mistake || guidelinesUrl || skills.length > 0);
  if (!intro && !hasDetail) return null;
  const titleId = `ia-${ai.projectId}-titre`;

  return (
    <section id={`ia-${ai.projectId}`} aria-labelledby={titleId} className="flex scroll-mt-8 flex-col gap-6">
      <div className="flex flex-col gap-3">
        <h3 id={titleId} className="font-display text-[clamp(24px,2.8vw,32px)] font-bold leading-[1.1] tracking-[-0.02em]">
          Travailler avec l&apos;IA
        </h3>
        {intro && <p className="max-w-[58ch] whitespace-pre-line text-[19px] leading-[1.65] text-slate">{intro}</p>}
      </div>

      {hasDetail && (
        <details className="group">
          <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 border-b-2 border-mint font-display text-[17px] font-semibold text-ink transition-colors duration-150 hover:text-mint [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">Voir le détail</span>
            <span className="hidden group-open:inline">Masquer le détail</span> <span className="sr-only">de la section IA de {projectTitle}</span>
            <ChevronDown size={20} aria-hidden="true" className="transition-transform duration-150 group-open:rotate-180" />
          </summary>

          <div className="mt-8 border-b border-line">
            {method && (
              <Block title="La méthode">
                <TextBlocks text={method} className={textClass} />
              </Block>
            )}
            {skills.length > 0 && (
              <Block title="Les skills utilisées">
                <ul aria-label={`Skills utilisées sur ${projectTitle}`} className="flex flex-col">
                  {skills.map(({ skill, title, description, url }: AiSkillDTO, index: number) => (
                    <li key={index} className="grid gap-x-8 gap-y-1 border-t border-line py-5 first:border-t-0 first:pt-0 sm:grid-cols-[190px_minmax(0,1fr)]">
                      <span className="flex min-w-0 flex-col items-start gap-1">
                        <span className="font-display text-[17px] font-semibold leading-snug text-ink">{title}</span>
                        {url ? (
                          <TextLink href={url} newTab className={commandClass}>
                            {skill}
                          </TextLink>
                        ) : (
                          <span className={commandClass}>{skill}</span>
                        )}
                      </span>
                      <span className="min-w-0 break-words">{description}</span>
                    </li>
                  ))}
                </ul>
              </Block>
            )}
            {guardrails && (
              <Block title="Les garde-fous">
                <TextBlocks text={guardrails} className={textClass} />
              </Block>
            )}
            {mistake && (
              <Block title="Un exemple d'erreur">
                <TextBlocks text={mistake} className={textClass} />
              </Block>
            )}
          </div>

          {guidelinesUrl && (
            <p className="pt-6">
              <TextLink href={guidelinesUrl} newTab variant="underline">
                Lire les consignes données à l&apos;IA
              </TextLink>
            </p>
          )}
        </details>
      )}
    </section>
  );
}
