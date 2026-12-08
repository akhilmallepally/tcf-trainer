import { randomInt } from "crypto";

export interface ThemePoolEntry {
  category: string;
  subAngles: string[];
}

export interface SelectedTheme {
  category: string;
  subAngle: string;
}

export const TCF_THEMES: ThemePoolEntry[] = [
  {
    category: "logement",
    subAngles: [
      "la colocation intergénérationnelle entre étudiants et seniors",
      "l'encadrement des loyers dans les grandes métropoles",
      "la rénovation énergétique obligatoire des logements anciens",
      "la régulation des locations touristiques de courte durée",
      "l'habitat participatif et les espaces communs en immeuble",
      "l'accès au premier logement pour les jeunes actifs",
    ],
  },
  {
    category: "transports urbains",
    subAngles: [
      "la gratuité totale des transports en commun municipaux",
      "la piétonnisation des centres-villes historiques",
      "le remplacement des places de stationnement par des pistes cyclables",
      "les zones à faibles émissions (ZFE) et l'équité sociale",
      "le développement du covoiturage quotidien domicile-travail",
      "le retour des trains de nuit régionaux face aux vols courts",
    ],
  },
  {
    category: "consommation responsable",
    subAngles: [
      "la lutte contre la mode jetable (fast fashion) et l'affichage environnemental",
      "le retour de la consigne en verre et des achats en vrac",
      "l'indice de réparabilité et le droit à la réparation des appareils",
      "les circuits courts agricoles et paniers hebdomadaires de producteurs",
      "l'essor de la seconde main et du réemploi en entreprise",
      "l'encadrement de la publicité pour les produits très polluants",
    ],
  },
  {
    category: "éducation et formation",
    subAngles: [
      "la formation professionnelle continue tout au long de la carrière",
      "la place des écrans et tablettes dans les écoles primaires",
      "l'évaluation par compétences plutôt que par notes chiffrées",
      "la reconversion professionnelle vers les métiers manuels",
      "l'apprentissage immersif des langues étrangères dès le plus jeune âge",
      "la reconnaissance de l'engagement étudiant dans le cursus universitaire",
    ],
  },
  {
    category: "santé et bien-être",
    subAngles: [
      "la télémédecine pour lutter contre les déserts médicaux",
      "la prévention de l'épuisement professionnel (burn-out) en entreprise",
      "l'alimentation durable et végétarienne dans les cantines scolaires",
      "le sport sur ordonnance financé par les collectivités",
      "la déconnexion numérique pour préserver la qualité du sommeil",
      "la prise en charge de la santé mentale chez les jeunes adultes",
    ],
  },
  {
    category: "culture et patrimoine",
    subAngles: [
      "la gratuité des musées nationaux pour élargir les publics",
      "le soutien financier aux festivals locaux et scènes indépendantes",
      "la préservation et reconversion du patrimoine industriel ou rural",
      "les bibliothèques municipales transformées en tiers-lieux citoyens",
      "la sauvegarde des cinémas de quartier face aux plateformes de streaming",
      "la valorisation des langues et cultures régionales dans l'espace public",
    ],
  },
  {
    category: "monde du travail",
    subAngles: [
      "l'adoption de la semaine de quatre jours sans baisse de salaire",
      "le droit effectif à la déconnexion en dehors des horaires ouvrés",
      "l'équilibre entre télétravail hybride et cohésion d'équipe",
      "la transparence des grilles salariales lors du recrutement",
      "le mentorat croisé entre salariés expérimentés et jeunes recrues",
      "la création d'espaces de coworking publics dans les petites villes",
    ],
  },
  {
    category: "environnement et énergie",
    subAngles: [
      "la création d'îlots de fraîcheur végétalisés face aux canicules urbaines",
      "la sobriété énergétique dans les bâtiments publics et commerces",
      "le déploiement de coopératives citoyennes d'énergie solaire",
      "la gestion équitable de l'eau lors des sécheresses estivales",
      "la généralisation du compostage et du tri des biodéchets urbains",
      "la protection de la biodiversité nocturne et réduction de l'éclairage public",
    ],
  },
  {
    category: "relations sociales et voisinage",
    subAngles: [
      "les jardins partagés comme lieu de lien social en quartier dense",
      "les réseaux d'entraide entre voisins pour les courses et le bricolage",
      "la médiation autour des nuisances sonores en copropriété",
      "la lutte contre l'isolement des personnes âgées en ville",
      "l'organisation d'événements de quartier sans budget commercial",
      "les plateformes locales d'échange de compétences sans argent",
    ],
  },
  {
    category: "numérique et intelligence artificielle",
    subAngles: [
      "l'usage de l'intelligence artificielle générative dans la création artistique",
      "la dématérialisation totale des démarches administratives publiques",
      "la protection des données personnelles face aux objets connectés",
      "la lutte contre la désinformation sur les réseaux sociaux",
      "l'automatisation du service client au détriment du contact humain",
      "la souveraineté numérique et le choix de logiciels libres dans les écoles",
    ],
  },
  {
    category: "tourisme et loisirs",
    subAngles: [
      "la mise en place de quotas pour réguler le surtourisme sur les sites fragiles",
      "le tourisme lent (slow travel) en train et à vélo dans sa propre région",
      "l'étalement des vacances pour désengorger les zones côtières",
      "l'ouverture des équipements sportifs scolaires aux habitants le week-end",
      "l'hébergement chez l'habitant et la découverte des savoir-faire locaux",
      "le prix accessible des loisirs culturels et sportifs pour les familles",
    ],
  },
  {
    category: "vie associative",
    subAngles: [
      "le renouvellement du bénévolat associatif chez les jeunes actifs",
      "les budgets participatifs municipaux pour financer des projets citoyens",
      "les recycleries et ateliers d'autoréparation gérés par des associations",
      "le tutorat scolaire associatif dans les quartiers populaires",
      "l'accueil et l'intégration linguistique des nouveaux arrivants par le tissu associatif",
      "le congé d'engagement bénévole accordé par les employeurs",
    ],
  },
];

function randomIndex(max: number): number {
  if (max <= 1) return 0;
  return randomInt(0, max);
}

/**
 * Picks a randomized TCF theme category + sub-angle, avoiding recently used topics
 * and optionally excluding already-selected categories (e.g., across Full Exam tasks).
 */
export function pickRandomTheme(
  recentTopics: string[] = [],
  excludeCategories: Set<string> = new Set()
): SelectedTheme {
  const normalizedRecent = recentTopics.map((t) => t.toLowerCase());

  const notExcluded = TCF_THEMES.filter((t) => !excludeCategories.has(t.category));
  const categoryPool = notExcluded.length > 0 ? notExcluded : TCF_THEMES;

  const nonRecentCategories = categoryPool.filter(
    (t) =>
      !normalizedRecent.some(
        (recent) =>
          recent.includes(t.category.toLowerCase()) ||
          t.subAngles.some((angle) => recent.includes(angle.slice(0, 18).toLowerCase()))
      )
  );
  const finalCategories = nonRecentCategories.length > 0 ? nonRecentCategories : categoryPool;

  const chosen = finalCategories[randomIndex(finalCategories.length)];
  const nonRecentAngles = chosen.subAngles.filter(
    (angle) =>
      !normalizedRecent.some((recent) => recent.includes(angle.slice(0, 18).toLowerCase()))
  );
  const anglePool = nonRecentAngles.length > 0 ? nonRecentAngles : chosen.subAngles;
  const subAngle = anglePool[randomIndex(anglePool.length)];

  return {
    category: chosen.category,
    subAngle,
  };
}
