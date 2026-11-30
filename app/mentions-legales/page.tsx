import type { Metadata } from "next";
import { getCachedPublicHero } from "@/server/cache";
import { CONTACT_RETENTION_MONTHS } from "@/app/config/content";
import { SITE } from "@/app/config/site";
import { SiteHeader } from "@/app/components/site/SiteHeader";
import { SiteFooter } from "@/app/components/site/SiteFooter";
import { PageTitle, Section } from "@/app/components/site/ui";
import { TextLink } from "@/app/components/common/AppLink";
import type { JSX, ReactNode } from "react";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Mentions légales",
  description: "Éditeur, hébergeur et traitement des données personnelles du site de Brahim Nachate.",
  alternates: { canonical: "/mentions-legales" },
};

// Date of the last change of this text, shown at the bottom of the page
const LAST_UPDATED = "30 novembre 2026";

function Block({ title, children }: { title: string; children: ReactNode }): JSX.Element {
  return (
    <section className="flex flex-col gap-4 border-t border-line py-10 md:flex-row md:gap-14">
      <h2 className="font-display text-[22px] font-bold leading-tight tracking-[-0.01em] md:w-[260px] md:shrink-0">{title}</h2>
      <div className="flex max-w-[64ch] flex-col gap-4 text-[17px] leading-[1.7] text-slate">{children}</div>
    </section>
  );
}

const contactLink = (
  <TextLink href="/contact" variant="inline">
    formulaire de contact
  </TextLink>
);

/**
 * Legal notice (LCEN, art. 6) and privacy information (GDPR, art. 13).
 * Keep it in step with what the code does: retention periods come from the services,
 * and the email notice only appears when notifications are switched on.
 */
export default async function LegalNoticePage(): Promise<JSX.Element> {
  const hero = await getCachedPublicHero();
  // Contact notifications go through Resend only when it is configured (server/services/notifications.ts)
  const emailNotifications = Boolean(process.env.RESEND_API_KEY);

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main>
        <PageTitle title="Mentions légales" lead="Qui édite ce site, qui l'héberge, et ce que deviennent les données que vous y laissez." />

        <Section className="pt-16">
          <div className="border-b border-line">
            <Block title="Éditeur">
              <p>
                Ce site est le portfolio personnel de {SITE.name}, particulier, qui en est l&apos;éditeur et le directeur de la publication.
              </p>
              <p>Pour toute question, écrivez-moi via le {contactLink}.</p>
            </Block>

            <Block title="Hébergement">
              <p>
                Le site est hébergé par Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis (
                <TextLink href="https://vercel.com" variant="inline" newTab>
                  vercel.com
                </TextLink>
                ).
              </p>
              <p>
                Sa base de données est hébergée par Neon (
                <TextLink href="https://neon.com" variant="inline" newTab>
                  neon.com
                </TextLink>
                ).
              </p>
            </Block>

            <Block title="Données personnelles">
              <p>
                Le responsable du traitement est {SITE.name}. Seules les données nécessaires sont collectées, et aucune n&apos;est vendue,
                cédée ou utilisée à des fins publicitaires.
              </p>
              <p>
                <strong className="font-semibold text-ink">Formulaire de contact.</strong> Votre nom, votre adresse e-mail, le sujet et votre
                message sont enregistrés pour vous répondre (base légale : votre demande). Ils sont supprimés automatiquement au bout de{" "}
                {CONTACT_RETENTION_MONTHS} mois.
                {emailNotifications && " Chaque message m'est aussi transmis par e-mail via le service Resend."}
              </p>
              <p>
                <strong className="font-semibold text-ink">Protection contre les abus.</strong> Pour limiter les envois répétés, une empreinte
                irréversible de votre adresse IP est conservée au plus 24 heures. L&apos;adresse elle-même n&apos;est jamais enregistrée.
              </p>
              <p>
                <strong className="font-semibold text-ink">Mesure d&apos;audience.</strong> Le site utilise Vercel Web Analytics, qui compte les
                pages vues sans cookie et sans identifier les visiteurs.
              </p>
              <p>
                <strong className="font-semibold text-ink">Cookies.</strong> Aucun cookie de suivi n&apos;est déposé. Le seul cookie du site sert
                à la connexion de l&apos;administrateur.
              </p>
              <p>
                Vous pouvez demander l&apos;accès à vos données, leur rectification ou leur effacement via le {contactLink}. Si vous estimez
                que vos droits ne sont pas respectés, vous pouvez adresser une réclamation à la{" "}
                <TextLink href="https://www.cnil.fr/fr/plaintes" variant="inline" newTab>
                  CNIL
                </TextLink>
                .
              </p>
            </Block>

            <Block title="Propriété intellectuelle">
              <p>Les textes et visuels de ce site appartiennent à {SITE.name}, sauf mention contraire. Merci de ne pas les reproduire sans accord.</p>
            </Block>
          </div>
          <p className="pt-8 font-mono text-sm text-slate">Dernière mise à jour : {LAST_UPDATED}</p>
        </Section>
      </main>
      <SiteFooter links={hero} />
    </div>
  );
}
