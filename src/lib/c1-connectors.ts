import { C1ConnectorItem, ConnectorCategory } from "./types";

export const CONNECTOR_CATEGORIES: ConnectorCategory[] = [
  "Opposition",
  "Cause",
  "Conséquence",
  "Concession",
  "Nuance",
];

export const C1_CONNECTORS: C1ConnectorItem[] = [
  // Opposition
  {
    id: "opp-en-revanche",
    expression: "En revanche",
    category: "Opposition",
    register: "C1",
    grammarNote: "Introduces a balanced contrast without aggression (prefer over 'par contre' in formal writing).",
    example: "Le télétravail réduit les trajets ; en revanche, il peut accentuer l'isolement professionnel.",
    aliases: ["en revanche"],
  },
  {
    id: "opp-a-linverse",
    expression: "À l'inverse",
    category: "Opposition",
    register: "C1",
    grammarNote: "Marks a direct reversal between two phenomena or arguments.",
    example: "À l'inverse des générations précédentes, les jeunes privilégient la flexibilité.",
    aliases: ["à l'inverse", "a l'inverse"],
  },
  {
    id: "opp-tandis-que",
    expression: "Tandis que",
    category: "Opposition",
    register: "C1",
    grammarNote: "Followed by the indicative; contrasts two simultaneous facts or tendencies.",
    example: "Les métropoles attirent les capitaux, tandis que les zones rurales peinent à retenir les services.",
    aliases: ["tandis que", "tandis qu'"],
  },
  {
    id: "opp-alors-que",
    expression: "Alors que",
    category: "Opposition",
    register: "C1",
    grammarNote: "Followed by the indicative; highlights a striking contrast.",
    example: "Les loyers flambent, alors que les salaires stagnent depuis plusieurs années.",
    aliases: ["alors que", "alors qu'"],
  },
  {
    id: "opp-au-contraire",
    expression: "Bien au contraire",
    category: "Opposition",
    register: "C1",
    grammarNote: "Strengthens a refutation in argumentative tasks (Tâche 3).",
    example: "Loin de nuire à la productivité, cette mesure la stimule, bien au contraire.",
    aliases: ["bien au contraire", "au contraire"],
  },
  {
    id: "opp-a-loppose",
    expression: "À l'opposé",
    category: "Opposition",
    register: "C1+",
    grammarNote: "Formal marker to introduce an antithetical position.",
    example: "À l'opposé de cette vision utilitariste, certains défendent une approche culturelle.",
    aliases: ["à l'opposé", "a l'oppose"],
  },

  // Cause
  {
    id: "cause-etant-donne-que",
    expression: "Étant donné que",
    category: "Cause",
    register: "C1",
    grammarNote: "Followed by the indicative; ideal at the beginning of a sentence to establish a premise.",
    example: "Étant donné que les ressources s'épuisent, une transition énergétique s'impose.",
    aliases: ["étant donné que", "etant donne que", "étant donné qu'", "étant donné"],
  },
  {
    id: "cause-dans-la-mesure-ou",
    expression: "Dans la mesure où",
    category: "Cause",
    register: "C1+",
    grammarNote: "Expresses both cause and condition; very prized by TCF C1 examiners.",
    example: "Cette réforme est pertinente dans la mesure où elle protège les plus vulnérables.",
    aliases: ["dans la mesure où", "dans la mesure ou"],
  },
  {
    id: "cause-du-fait-que",
    expression: "Du fait que",
    category: "Cause",
    register: "C1",
    grammarNote: "Indicative for an established fact; subjunctive if hypothetical.",
    example: "Du fait que le coût de la vie augmente, les ménages revoient leurs priorités.",
    aliases: ["du fait que", "du fait qu'", "du fait de"],
  },
  {
    id: "cause-faute-de",
    expression: "Faute de",
    category: "Cause",
    register: "C1",
    grammarNote: "Followed by a noun (without article) or infinitive; expresses a lack causing an issue.",
    example: "Faute de moyens suffisants, le projet municipal a dû être reporté.",
    aliases: ["faute de", "faute d'"],
  },
  {
    id: "cause-sous-pretexte-que",
    expression: "Sous prétexte que",
    category: "Cause",
    register: "C1+",
    grammarNote: "Denounces a dubious or contested justification (great for Tâche 2 roleplay pushback).",
    example: "On ne peut pas réduire la qualité sous prétexte que les délais sont courts.",
    aliases: ["sous prétexte que", "sous pretexte que", "sous prétexte qu'"],
  },
  {
    id: "cause-en-raison-de",
    expression: "En raison de",
    category: "Cause",
    register: "C1",
    grammarNote: "Followed by a noun phrase; neutral, formal causal link.",
    example: "En raison de la saturation des transports, de nombreux usagers optent pour le vélo.",
    aliases: ["en raison de", "en raison d'", "en raison des", "en raison du"],
  },

  // Conséquence
  {
    id: "cons-par-consequent",
    expression: "Par conséquent",
    category: "Conséquence",
    register: "C1",
    grammarNote: "Clean logical consequence linking premise to conclusion.",
    example: "Les critères sont plus exigeants ; par conséquent, une préparation ciblée s'avère indispensable.",
    aliases: ["par conséquent", "par consequent"],
  },
  {
    id: "cons-des-lors",
    expression: "Dès lors",
    category: "Conséquence",
    register: "C1+",
    grammarNote: "Elegant C1 marker meaning 'from that point on / consequently'.",
    example: "Dès lors, il devient urgent de repenser nos modes de consommation.",
    aliases: ["dès lors", "des lors"],
  },
  {
    id: "cons-de-ce-fait",
    expression: "De ce fait",
    category: "Conséquence",
    register: "C1",
    grammarNote: "Refers directly back to the preceding clause.",
    example: "Le quartier s'est gentrifié ; de ce fait, de nombreux artisans ont dû partir.",
    aliases: ["de ce fait"],
  },
  {
    id: "cons-de-sorte-que",
    expression: "De sorte que",
    category: "Conséquence",
    register: "C1",
    grammarNote: "Indicative = realized result; subjunctive = intended goal.",
    example: "Les horaires ont été assouplis, de sorte que chacun concilie mieux vie privée et emploi.",
    aliases: ["de sorte que", "de sorte qu'"],
  },
  {
    id: "cons-il-en-decoule-que",
    expression: "Il en découle que",
    category: "Conséquence",
    register: "C1+",
    grammarNote: "Impersonal academic structure ideal for Tâche 3 synthèse.",
    example: "Il en découle que l'éducation numérique doit accompagner toute politique d'équipement.",
    aliases: ["il en découle que", "il en decoule que"],
  },
  {
    id: "cons-si-bien-que",
    expression: "Si bien que",
    category: "Conséquence",
    register: "C1",
    grammarNote: "Followed by the indicative; expresses a natural consequence.",
    example: "L'offre culturelle s'est diversifiée, si bien que la fréquentation a doublé.",
    aliases: ["si bien que", "si bien qu'"],
  },

  // Concession
  {
    id: "conc-bien-que",
    expression: "Bien que + subjonctif",
    category: "Concession",
    register: "C1",
    grammarNote: "ALWAYS takes the subjunctive! Essential proof of C1 morphosyntax.",
    example: "Bien que cette solution soit coûteuse à court terme, elle s'avère rentable à long terme.",
    aliases: ["bien que", "bien qu'"],
  },
  {
    id: "conc-neanmoins",
    expression: "Néanmoins",
    category: "Concession",
    register: "C1",
    grammarNote: "Formal equivalent of 'pourtant'; strong pivot into an antithesis.",
    example: "L'automatisation accroît l'efficacité ; néanmoins, elle soulève de graves enjeux éthiques.",
    aliases: ["néanmoins", "neanmoins"],
  },
  {
    id: "conc-toutefois",
    expression: "Toutefois",
    category: "Concession",
    register: "C1",
    grammarNote: "Introduces a measured restriction or exception.",
    example: "Cette initiative est louable ; toutefois, son application reste inégale.",
    aliases: ["toutefois"],
  },
  {
    id: "conc-en-depit-de",
    expression: "En dépit de",
    category: "Concession",
    register: "C1+",
    grammarNote: "Formal synonym of 'malgré', followed by a noun phrase.",
    example: "En dépit des réticences initiales, le dispositif a été largement adopté.",
    aliases: ["en dépit de", "en depit de", "en dépit d'", "en dépit des", "en dépit du"],
  },
  {
    id: "conc-certes-mais",
    expression: "Certes ... mais",
    category: "Concession",
    register: "C1",
    grammarNote: "Two-step rhetorical concession: acknowledge opponent's point, then pivot.",
    example: "Certes, l'intelligence artificielle facilite la recherche, mais elle exige un esprit critique accru.",
    aliases: ["certes"],
  },
  {
    id: "conc-il-nen-demeure-pas-moins",
    expression: "Il n'en demeure pas moins que",
    category: "Concession",
    register: "C1+",
    grammarNote: "High-impact C1 synthesis formula after conceding a point.",
    example: "Il n'en demeure pas moins que l'accès équitable aux soins reste prioritaire.",
    aliases: [
      "il n'en demeure pas moins que",
      "il n'en demeure pas moins",
      "il n'en reste pas moins que",
    ],
  },
  {
    id: "conc-quoique",
    expression: "Quoique + subjonctif",
    category: "Concession",
    register: "C1+",
    grammarNote: "Single word (do not confuse with 'quoi que'); requires the subjunctive.",
    example: "Quoique l'argument paraisse séduisant, il néglige les contraintes budgétaires.",
    aliases: ["quoique", "quoiqu'"],
  },

  // Nuance
  {
    id: "nuan-dans-une-certaine-mesure",
    expression: "Dans une certaine mesure",
    category: "Nuance",
    register: "C1",
    grammarNote: "Prevents overgeneralization; shows balanced C1 critical judgment.",
    example: "Dans une certaine mesure, la régulation freine l'innovation, mais elle protège les usagers.",
    aliases: ["dans une certaine mesure"],
  },
  {
    id: "nuan-pour-autant",
    expression: "Pour autant",
    category: "Nuance",
    register: "C1+",
    grammarNote: "Usually in negative or interrogative clauses ('sans pour autant', 'pas pour autant').",
    example: "La numérisation évolue vite, sans pour autant supprimer le besoin de contact humain.",
    aliases: ["pour autant", "sans pour autant"],
  },
  {
    id: "nuan-a-vrai-dire",
    expression: "À vrai dire",
    category: "Nuance",
    register: "C1",
    grammarNote: "Natural spoken and semi-formal nuance marker for Tâche 1/2/3.",
    example: "À vrai dire, la réalité est bien plus complexe que ne le laisse entendre ce débat.",
    aliases: ["à vrai dire", "a vrai dire"],
  },
  {
    id: "nuan-il-convient-de-nuancer",
    expression: "Il convient de nuancer",
    category: "Nuance",
    register: "C1+",
    grammarNote: "Signature C1 academic phrasing for Tâche 3.",
    example: "Il convient de nuancer ce constat selon le contexte socio-économique.",
    aliases: ["il convient de nuancer", "il convient de", "nuancer"],
  },
  {
    id: "nuan-tout-porte-a-croire",
    expression: "Tout porte à croire que",
    category: "Nuance",
    register: "C1+",
    grammarNote: "Cautious epistemic framing followed by the indicative.",
    example: "Tout porte à croire que les mobilités douces continueront de progresser.",
    aliases: ["tout porte à croire", "tout porte a croire"],
  },
  {
    id: "nuan-a-plus-forte-raison",
    expression: "À plus forte raison",
    category: "Nuance",
    register: "C1+",
    grammarNote: "Adds graded emphasis ('all the more so').",
    example: "La maîtrise d'une langue exige de la régularité, à plus forte raison au niveau C1.",
    aliases: ["à plus forte raison", "a plus forte raison"],
  },
];

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’']/g, "'")
    .trim();
}

/**
 * Matches Gemini-detected connectors and raw student text against the C1 Vault cheat sheet.
 */
export function detectMatchedConnectorIds(
  c1ConnectorsUsed: string[],
  rawText?: string
): string[] {
  const normalizedUsed = c1ConnectorsUsed.map(normalizeText);
  const normalizedRaw = rawText ? normalizeText(rawText) : "";

  const matched = new Set<string>();
  for (const item of C1_CONNECTORS) {
    const normalizedAliases = item.aliases.map(normalizeText);
    const inUsedList = normalizedUsed.some((used) =>
      normalizedAliases.some((alias) => used.includes(alias) || alias.includes(used))
    );
    const inRawText = normalizedRaw
      ? normalizedAliases.some((alias) => {
          const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          const regex = new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9'])`, "i");
          return regex.test(normalizedRaw);
        })
      : false;

    if (inUsedList || inRawText) {
      matched.add(item.id);
    }
  }
  return Array.from(matched);
}
