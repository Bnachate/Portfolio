/**
 * Freelance offer page (/offre): fixed texts, like `content.ts`.
 * While OFFER_PUBLIC is false the page is a draft: only a logged-in admin can open it, visitors
 * get the 404 page, and it stays out of the navigation, the sitemap and search results.
 */
export const OFFER_PUBLIC = false;

export const OFFER_PATH = "/offre";

export type OfferBlock = { title: string; text: string };
export type OfferStep = { when: string; title: string; text: string };

export const OFFER = {
  eyebrow: "Offre cabinets d'avocats · Île-de-France",
  title: "Votre cabinet ne perd plus aucun client",
  lead: "Un site moderne, la prise de rendez-vous en ligne et le suivi automatique de chaque demande, jusqu'à la convention d'honoraires signée. Un prix fixe, livré en 2 à 3 semaines.",

  problems: [
    { title: "Des demandes qui se perdent", text: "Un appel manqué, un e-mail resté sans réponse : le client part chez le confrère qui a répondu le premier." },
    { title: "Des rendez-vous oubliés", text: "Chaque rendez-vous manqué, c'est une heure de votre agenda perdue." },
    { title: "Des conventions qui traînent", text: "Le client hésite, personne ne le relance, et le dossier ne s'ouvre jamais." },
    { title: "Un site qui ne travaille pas", text: "Daté, peu lisible sur mobile, il ne transforme pas les visites en rendez-vous." },
  ] satisfies OfferBlock[],

  deliverables: [
    {
      title: "Un site vitrine clair",
      text: "Accueil, domaines d'intervention, équipe, honoraires et contact. Rapide, lisible sur mobile, bien référencé localement, avec des textes conformes aux règles de communication de la profession, que vous validez.",
    },
    {
      title: "La prise de rendez-vous en ligne",
      text: "Le client choisit un créneau et décrit son besoin en quelques questions (type de dossier, urgence). Vous arrivez au premier rendez-vous en connaissant déjà le contexte.",
    },
    {
      title: "Le suivi automatique des demandes",
      text: "Chaque demande crée une fiche client, les confirmations, rappels et relances partent seuls, et la convention d'honoraires est préparée pour que vous n'ayez plus qu'à la relire. Si vous avez déjà un logiciel de cabinet, je m'y connecte quand c'est possible.",
    },
  ] satisfies OfferBlock[],

  journey: [
    { when: "Jour J", title: "La demande arrive", text: "Le client réserve un créneau en ligne : sa fiche est créée et le rendez-vous s'ajoute à votre agenda." },
    { when: "Aussitôt", title: "La confirmation part", text: "Date, lieu ou lien visio, documents à apporter et tarif de la première consultation." },
    { when: "La veille", title: "Le rappel", text: "Par e-mail ou SMS, avec un lien pour déplacer ou annuler." },
    { when: "Après le rendez-vous", title: "La convention", text: "Un brouillon est préparé à partir de votre modèle. Vous le relisez, l'ajustez et l'envoyez en un clic pour signature électronique." },
    { when: "Sans réponse", title: "Les relances", text: "Deux relances courtoises, puis une alerte pour que vous rappeliez vous-même au bon moment. Tout s'arrête dès que le client signe ou répond." },
  ] satisfies OfferStep[],

  pipeline: ["Nouvelle demande", "Rendez-vous fixé", "Rendez-vous fait", "Convention envoyée", "Signée"],

  commitments: [
    { title: "Secret professionnel", text: "Des outils hébergés en Europe, le strict minimum de données dans les formulaires, et aucun détail du dossier dans les e-mails automatiques." },
    { title: "Vous gardez la main", text: "Rien ne part sans votre accord quand il s'agit de vos honoraires, et vous pouvez suspendre les relances d'un client à tout moment." },
    { title: "Vous restez autonome", text: "Vous êtes propriétaire du site et des outils. Je vous montre comment les utiliser, sans dépendre de moi au quotidien." },
  ] satisfies OfferBlock[],

  price: {
    amount: "1 500 €",
    details: [
      "Prix fixe, sans devis à rallonge",
      "30 % d'acompte à la commande, le solde à la livraison",
      "Livré en 2 à 3 semaines",
      "Abonnements des outils (agenda, e-mails, signature) à votre nom, selon vos besoins",
    ],
  },

  about:
    "Je suis développeur full-stack depuis 6 ans. Avant le code, j'ai travaillé dans le marketing digital, sur des projets de CRM et de marketing automation. Ce double regard me permet de construire un site qui ne se contente pas d'être beau : il vous amène des clients et vous fait gagner du temps.",

  cta: "Parler de votre cabinet",
};
