import { getCachedPublicHero, findCachedProject } from "@/server/cache";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { MAX_ID } from "@/server/http";
import { CASE_STUDIES_ENABLED } from "@/app/config/content";
import { SiteHeader } from "@/app/components/site/SiteHeader";
import { SiteFooter } from "@/app/components/site/SiteFooter";
import { Section, TileLink } from "@/app/components/site/ui";
import { TextLink } from "@/app/components/common/AppLink";
import { TagList } from "@/app/components/common/Tag";
import { toBulletPoints, toTextBlocks, type TextBlock } from "@/app/components/site/data";
import { TextBlocks } from "@/app/components/experience/TextBlocks";
import { ImageWithFallback } from "@/app/components/common/ImageWithFallback";
import type { ProjectDTO } from "@/server/services/projects";
import { GitHubIcon } from "@/app/components/common/BrandIcons";
import type { JSX } from "react";
import type { TagDTO } from "@/server/services/tags";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

// Only positive integer ids reach the database
async function loadProject(rawId: string): Promise<ProjectDTO | null> {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0 || id > MAX_ID) return null;
  return findCachedProject(id);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  if (!CASE_STUDIES_ENABLED) return {};
  const project = await loadProject((await params).id);
  if (!project) return { title: "Projet introuvable" };
  return {
    title: project.title,
    // The intro paragraph, not the "• " lines that follow it
    description: (toTextBlocks(project.description).find((block: TextBlock) => block.type === "paragraph")?.text ?? project.title).slice(0, 160),
    alternates: { canonical: `/projets/${project.id}` },
  };
}

function CaseSection({ title, children }: { title: string; children: React.ReactNode }): JSX.Element {
  return (
    <section className="flex flex-wrap gap-x-[72px] gap-y-6">
      <h2 className="min-w-0 flex-[1_1_260px] font-display text-[32px] font-bold leading-[1.1] tracking-[-0.02em]">{title}</h2>
      <div className="min-w-0 max-w-[64ch] flex-[2_1_480px]">{children}</div>
    </section>
  );
}

export default async function ProjectPage({ params }: Props): Promise<JSX.Element> {
  // Case studies are being written: send visitors to the home page meanwhile (temporary redirect)
  if (!CASE_STUDIES_ENABLED) redirect("/");
  const [project, hero] = await Promise.all([loadProject((await params).id), getCachedPublicHero()]);
  if (!project) notFound();

  const achievements: string[] = project.achievements ? toBulletPoints(project.achievements) : [];
  const stack = project.tags.slice(0, 3).map((tag: TagDTO) => tag.name).join(", ");

  return (
    <div className="min-h-screen">
      <SiteHeader current="projets" />
      <main>
        <Section className="pt-14">
          <div className="flex flex-col gap-7">
            <nav aria-label="Fil d'Ariane" className="flex flex-wrap gap-2 font-display text-[15px] font-medium text-slate">
              <TextLink href="/projets">
                Projets
              </TextLink>
              <span aria-hidden="true">/</span>
              <span aria-current="page" className="text-ink">
                {project.title}
              </span>
            </nav>
            <h1 className="max-w-[18ch] font-display text-[clamp(40px,6vw,72px)] font-bold leading-none tracking-[-0.035em] text-balance">
              {project.title}
            </h1>
            <TextBlocks text={project.description} list="rules" className="max-w-[60ch] text-[21px] leading-[1.6]" />
          </div>
        </Section>

        <Section className="pt-12">
          <dl className="flex flex-wrap gap-x-14 gap-y-6 border-y border-line py-7 font-display">
            {/* Case study fields are optional: an empty one is left out */}
            {project.kind && (
              <div className="flex min-w-0 flex-col gap-1.5">
                <dt className="text-[15px] text-slate">Type</dt>
                <dd className="text-lg font-semibold">{project.kind}</dd>
              </div>
            )}
            {project.role && (
              <div className="flex min-w-0 flex-col gap-1.5">
                <dt className="text-[15px] text-slate">Rôle</dt>
                <dd className="text-lg font-semibold">{project.role}</dd>
              </div>
            )}
            {stack && (
              <div className="flex min-w-0 flex-col gap-1.5">
                <dt className="text-[15px] text-slate">Stack</dt>
                <dd className="text-lg font-semibold">{stack}</dd>
              </div>
            )}
            {(project.githubUrl || project.demoUrl) && (
              <div className="flex min-w-0 flex-col gap-1.5">
                <dt className="text-[15px] text-slate">Liens</dt>
                <dd className="flex flex-wrap gap-x-5 text-lg font-semibold">
                  {project.githubUrl && (
                    <TextLink variant="underline" href={project.githubUrl} newTab className="inline-flex items-center gap-2">
                      <GitHubIcon />
                      Code source
                    </TextLink>
                  )}
                  {project.demoUrl && (
                    <TextLink variant="underline" href={project.demoUrl} newTab>
                      Démo en ligne
                    </TextLink>
                  )}
                </dd>
              </div>
            )}
          </dl>
        </Section>

        <Section className="pt-12">
          <ImageWithFallback
            src={project.projectImageUrl}
            alt={`Capture d'écran de ${project.title}`}
            width={2240}
            height={1120}
            sizes="(min-width: 1240px) 1120px, 100vw"
            priority
            className="aspect-[2/1] max-h-[520px] w-full rounded-2xl border border-line bg-mist object-cover"
          />
        </Section>

        <Section className="pt-[88px]">
          <div className="flex flex-col gap-20">
            {project.context && (
              <CaseSection title="Contexte">
                <p className="whitespace-pre-line text-[19px] leading-[1.7] text-slate">{project.context}</p>
              </CaseSection>
            )}
            {achievements.length > 0 && (
              <CaseSection title="Ce que j'ai fait">
                <ul className="flex flex-col text-[19px] leading-[1.65]">
                  {achievements.map((achievement: string, index: number) => (
                    <li key={`${index}-${achievement}`} className="border-t border-line py-4">
                      {achievement}
                    </li>
                  ))}
                </ul>
              </CaseSection>
            )}
            {project.tags.length > 0 && (
              <CaseSection title="Technologies">
                <TagList names={project.tags.map((tag: TagDTO) => tag.name)} label="Technologies" />
              </CaseSection>
            )}
            {project.results && (
              <CaseSection title="Résultats">
                <p className="whitespace-pre-line text-[19px] leading-[1.7] text-slate">{project.results}</p>
              </CaseSection>
            )}
          </div>
        </Section>

        <Section className="pt-24">
          <nav aria-label="Pages suivantes" className="flex flex-wrap gap-5">
            <TileLink href="/projets" className="flex min-w-0 flex-[1_1_320px] flex-col gap-2 px-8 py-7">
              <span className="font-display text-[15px]">Toutes les études de cas</span>
              <span className="font-display text-2xl font-bold tracking-[-0.01em]">Retour aux projets</span>
            </TileLink>
            <TileLink href="/experience" className="flex min-w-0 flex-[1_1_320px] flex-col gap-2 px-8 py-7 text-right">
              <span className="font-display text-[15px]">Parcours</span>
              <span className="font-display text-2xl font-bold tracking-[-0.01em]">Voir mes expériences</span>
            </TileLink>
          </nav>
        </Section>
      </main>
      <SiteFooter links={hero} />
    </div>
  );
}
