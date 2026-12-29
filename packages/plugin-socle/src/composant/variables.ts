/**
 * Résolution des variables Figma en noms de tokens : module commun aux deux
 * commandes du plugin. Principe fondamental : on résout les noms, jamais les
 * valeurs, pour préserver la chaîne d'alias du design system.
 */
import { fractionDOpaciteDeFigma, isTokenReference, joinTokenPath, prefixeDeCollection } from '@ucm-kit/core/format';

import { creerMemoireDeRessources, type MemoireDeRessources } from './analyse/ressources';
import type { EtatEcrit } from './analyse/faits';

import {
  noterLesParties,
  noterSansNode,
  phraseDe,
  pointDe,
  pousserNote,
  sujet,
} from './contract/localisation';
import type { PointACorriger } from './contract/localisation';

/** Le texte d'un champ copié ; vide quand le champ n'est pas acquis. */
function textDe(etat: EtatEcrit<string> | undefined): string {
  return etat?.etat === 'acquis' ? etat.valeur : '';
}

/**
 * Extrait tous les alias de variable d'une liaison, qu'elle soit simple
 * (ex. itemSpacing) ou multiple (ex. fills, qui est un tableau).
 */
export function variableAliases(value: unknown): VariableAlias[] {
  const candidates = Array.isArray(value) ? value : [value];
  return candidates.filter((candidate): candidate is VariableAlias => {
    return Boolean(
      candidate &&
        typeof candidate === 'object' &&
        'type' in candidate &&
        candidate.type === 'VARIABLE_ALIAS' &&
        'id' in candidate &&
        typeof candidate.id === 'string',
    );
  });
}

/** Le premier alias d'une liaison, ou null s'il n'y en a aucun. */
export function firstVariableAlias(value: unknown): VariableAlias | null {
  return variableAliases(value)[0] ?? null;
}

/**
 * Une couleur composée (`VariableComposedColor`, mise à jour 139 de l'API) :
 * `{ color, opacity }`, que Figma rend dans `valuesByMode` et que
 * `@figma/plugin-typings` 1.138.0 ne déclare pas. La couleur est un alias ou une
 * couleur brute, l'opacité un alias (vers une variable FLOAT) ou un nombre de 0
 * à 100.
 */
export type CouleurComposee = {
  couleur: { alias: VariableAlias } | { rgba: { r: number; g: number; b: number; a: number } };
  /** Un nombre sort en fraction, ramenée dans [0, 1]. */
  opacite: { alias: VariableAlias } | { fraction: number };
};

/**
 * Lit une couleur composée, seule porte de cette forme. Rend null quand la valeur
 * n'a pas la forme, quand un des deux membres est invalide (opacité non finie,
 * couleur sans canal) ou quand aucun des deux n'est un alias : une couleur brute
 * avec un nombre est une couleur ordinaire, que Figma ne rend pas sous cette
 * forme. Un alias simple n'est pas une couleur composée : `firstVariableAlias` et
 * cette fonction se partagent les cas.
 */
export function couleurComposee(value: unknown): CouleurComposee | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const { color, opacity } = value as { color?: unknown; opacity?: unknown };

  let couleur: CouleurComposee['couleur'] | null = null;
  const aliasDeLaCouleur = Array.isArray(color) ? null : firstVariableAlias(color);
  if (aliasDeLaCouleur) couleur = { alias: aliasDeLaCouleur };
  else if (color && typeof color === 'object' && !Array.isArray(color)) {
    const { r, g, b, a } = color as { r?: unknown; g?: unknown; b?: unknown; a?: unknown };
    const canal = (valeur: unknown): valeur is number => typeof valeur === 'number' && Number.isFinite(valeur);
    if (canal(r) && canal(g) && canal(b) && (a === undefined || canal(a))) couleur = { rgba: { r, g, b, a: a ?? 1 } };
  }
  if (!couleur) return null;

  let opacite: CouleurComposee['opacite'] | null = null;
  const aliasDeLOpacite = Array.isArray(opacity) ? null : firstVariableAlias(opacity);
  if (aliasDeLOpacite) opacite = { alias: aliasDeLOpacite };
  else {
    const fraction = fractionDOpaciteDeFigma(opacity);
    if (fraction !== null) opacite = { fraction };
  }
  if (!opacite) return null;

  return 'alias' in couleur || 'alias' in opacite ? { couleur, opacite } : null;
}

/**
 * Le chemin canonique d'un token, partagé avec UCM Architect par le
 * socle : les deux plugins le calculent par la même fonction.
 */
export { joinTokenPath, prefixeDeCollection };

/**
 * Le constat d'une variable dont le token n'a qu'un segment, comme `Brand` dans
 * la collection `Brand`. `tokens.json` l'accepte, mais un contrat ne peut pas
 * citer `{brand}`. Décision du mainteneur : avertir, sans changer le nom publié.
 */
export function constatDuTokenDUnSeulMot(nom: string, chemin: string): { manque: string; action: string } | null {
  if (isTokenReference(`{${chemin}}`)) return null;
  return {
    manque: `son token « ${chemin} » n'a qu'un seul mot, et un composant ne peut pas l'utiliser.`,
    action: `Ajoutez un mot au nom de la variable, par exemple « ${nom}/default », puis réexportez.`,
  };
}

/**
 * Interface minimale dont dépendent les modules d'extraction : résoudre un
 * alias en nom de token, rien d'autre. Les modules la demandent plutôt que la
 * classe concrète, si bien qu'un test peut fournir un résolveur littéral :
 * c'est ce qui rend l'extraction vérifiable hors du runtime Figma.
 */
export type TokenResolver = Pick<VariableNameResolver, 'resolve'>;

/**
 * Premier emplacement où une variable est rencontrée. Le résolveur le garde
 * dans son warning pour que le designer sache quelle liaison réassigner.
 */
export type TokenUsage = {
  nodeName: string;
  field: string;
  /**
   * Le node du calque nommé, quand il y en a un.
   *
   * Optionnel, et l'exception a un nom : un style de texte passe aussi par ici,
   * et un style n'est pas un node. Un message qui cite un calque sans porter
   * son id est celui que l'interface réafficherait sans lien : d'où la loi qui
   * compte ces cas à la sortie du moteur.
   */
  nodeId?: string;
};

/**
 * Pousse un message qui nomme un calque, et le fait mener à ce calque.
 *
 * Les messages de ce module ont pour sujet une variable, qui n'est pas un node.
 * Plusieurs nomment ensuite le calque où la variable est reliée, et c'est là
 * que le designer agit : le clic doit y mener. Quand l'appelant n'a pas de node
 * (un style de texte passe aussi par ici), l'absence est déclarée plutôt que
 * laissée à deviner.
 */
function pousserVersLeCalque(
  point: PointACorriger,
  usage: TokenUsage | undefined,
  warnings: string[] | undefined,
): void {
  if (!warnings) return;
  if (usage?.nodeId) {
    pousserNote(warnings, point, sujet('Layer', { id: usage.nodeId, name: usage.nodeName }));
    return;
  }
  const message = phraseDe(point);
  warnings.push(message);
  noterLesParties(warnings, point);
  if (usage) noterSansNode(warnings, message, 'nom-publie');
}

/** Une variable écartée, et celle qui occupe déjà tout ou partie de son chemin. */
export type AmbiguousVariable = {
  name: string;
  owner: string;
  /** Chemin que la variable écartée aurait dû occuper. */
  path: string;
  /** Chemin réellement détenu par la première variable. */
  ownerPath: string;
  kind: 'same-path' | 'leaf-group';
};

/**
 * Index canonique des variables locales, partagé par les deux commandes.
 *
 * `normalizeName()` est volontairement à plusieurs entrées pour une sortie :
 * « Foo Bar », « foo-bar » et « Foo  Bar » donnent le même token. Deux
 * variables Figma distinctes peuvent donc se disputer un nom, y compris
 * depuis deux collections différentes (« Brand Tokens » et « brand-tokens »).
 * Une seule peut occuper le chemin ; les autres sont `ambiguous`.
 */
export type VariableIndex = {
  /** Chemin canonique des variables non ambiguës. */
  pathById: Map<string, string>;
  /** La variable qui détient chaque chemin, dans l'ordre de découverte. */
  variableByPath: Map<string, Variable>;
  /** Variables écartées, par id : leur nom appartient déjà à une autre. */
  ambiguous: Map<string, AmbiguousVariable>;
};

/**
 * Construit l'index sans rien signaler : ce sont les commandes qui décident
 * de quoi avertir. L'export tokens les signale toutes (il exporte tout) ;
 * l'export composant ne signale que celles qu'un calque lie réellement, sinon
 * chaque contrat traînerait les défauts de nommage du fichier entier.
 */
export function indexVariables(
  variables: Variable[],
  collectionById: Map<string, VariableCollection>,
): VariableIndex {
  const calcul = indexVariablesParEtapes(variables, collectionById);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

/** Même index de collisions, interruptible entre variables et ancêtres de chemin. */
export function* indexVariablesParEtapes(variables: Variable[], collectionById: Map<string, VariableCollection>): Generator<void, VariableIndex> {
  const pathById = new Map<string, string>();
  const variableByPath = new Map<string, Variable>();
  const ambiguous = new Map<string, AmbiguousVariable>();
  /**
   * Chemins déjà occupés par un groupe : chaque ancêtre d'une variable insérée,
   * associé au chemin complet de la première variable qui l'a créé, celle que
   * le diagnostic doit citer.
   *
   * L'index existe pour le coût. Sans lui, reconnaître un groupe suppose de
   * balayer toutes les variables déjà vues, pour chacune des suivantes : sur un
   * design system de plusieurs milliers de variables, ce balayage gèle l'UI du
   * plugin le temps de l'export.
   */
  const groupOwnerByPath = new Map<string, string>();

  for (const variable of variables) {
    yield;
    const collection = collectionById.get(variable.variableCollectionId);
    const path = joinTokenPath(collection?.name ?? '', variable.name);
    const segments = path.split('.').filter(Boolean);
    const ancestors: string[] = [];
    let current = '';
    for (let depth = 0; depth < segments.length - 1; depth += 1) {
      yield;
      current = current ? `${current}.${segments[depth]}` : segments[depth];
      ancestors.push(current);
    }
    let ancestorOccupe: string | undefined;
    for (const ancestor of ancestors) {
      yield;
      if (!variableByPath.has(ancestor)) continue;
      ancestorOccupe = ancestor;
      break;
    }
    const occupiedPath =
      // Collision exacte : deux variables donnent la même feuille.
      (variableByPath.has(path) ? path : null)
      // Une feuille existante ne peut pas devenir le parent d'un groupe.
      ?? ancestorOccupe
      // Une nouvelle feuille ne peut pas remplacer le groupe implicite d'une
      // variable déjà rencontrée plus profondément.
      ?? groupOwnerByPath.get(path)
      ?? null;

    if (occupiedPath) {
      const owner = variableByPath.get(occupiedPath);
      // `occupiedPath` vient nécessairement des clés de `variableByPath`.
      if (!owner) continue;
      ambiguous.set(variable.id, {
        name: variable.name,
        owner: owner.name,
        path,
        ownerPath: occupiedPath,
        kind: occupiedPath === path ? 'same-path' : 'leaf-group',
      });
      continue;
    }
    variableByPath.set(path, variable);
    pathById.set(variable.id, path);
    // Le premier occupant d'un groupe reste le sien : ne jamais l'écraser.
    for (const ancestor of ancestors) {
      yield;
      if (!groupOwnerByPath.has(ancestor)) groupOwnerByPath.set(ancestor, path);
    }
  }

  return { pathById, variableByPath, ambiguous };
}

/** Les collisions de l'index, formulées pour l'export tokens. */
export function collisionWarnings(index: VariableIndex): PointACorriger[] {
  return Array.from(index.ambiguous.values(), (entry) => {
    if (entry.kind === 'same-path') {
      return pointDe(`Variables « ${entry.owner} » et « ${entry.name} »`, {
        famille: 'fichier',
        manque: `leurs noms donnent le même token « ${entry.path} ».`,
        impact: `Le développeur n'aura pas « ${entry.name} ».`,
        action: `Renommez l'une des deux, puis réexportez.`,
      });
    }
    return pointDe(
      `Variables « ${entry.owner} » (« ${entry.ownerPath} ») et « ${entry.name} » `
        + `(« ${entry.path} »)`,
      {
        famille: 'fichier',
        manque: 'le nom de l’une est aussi le dossier de l’autre dans le fichier de tokens.',
        impact: `Le développeur n'aura pas « ${entry.name} ».`,
        action: `Dans la fenêtre Variables de Figma, renommez une des deux variables ou déplacez-la dans un autre dossier. Actualisez ensuite dans le plugin.`,
      },
    );
  });
}

/**
 * La collision d'une variable absente de l'index avec une variable indexée :
 * même chemin, ou l'un des deux chemins sert de groupe à l'autre. Le résolveur
 * ne l'appelle qu'une fois par variable de library, grâce à son cache.
 */
function collisionAvecLIndex(index: VariableIndex, variableId: string, nom: string, chemin: string): AmbiguousVariable | null {
  const meme = index.variableByPath.get(chemin);
  if (meme && meme.id !== variableId) return { name: nom, owner: meme.name, path: chemin, ownerPath: chemin, kind: 'same-path' };
  for (const [cheminIndexe, proprietaire] of index.variableByPath) {
    if (proprietaire.id === variableId) continue;
    if (chemin.startsWith(`${cheminIndexe}.`) || cheminIndexe.startsWith(`${chemin}.`)) {
      return { name: nom, owner: proprietaire.name, path: chemin, ownerPath: cheminIndexe, kind: 'leaf-group' };
    }
  }
  return null;
}

/** Ce dont le résolveur a besoin pour ne jamais écrire une référence trompeuse. */
export type ResolverOptions = {
  /** Index des variables locales. Absent, le résolveur interroge l'API pour tout. */
  index?: VariableIndex;
  /** Avertissements du contrat en cours ; une variable ambiguë n'y est nommée qu'une fois. */
  warnings?: string[];
  /** La mémoire de ressources de la demande d'analyse, partagée avec le relevé ; sans elle, le résolveur garde la sienne. */
  ressources?: MemoireDeRessources;
};

/**
 * Résout des ids de variables Figma en noms de tokens canoniques, avec cache.
 * Le cache évite de rappeler l'API Figma pour un même id (un composant lie
 * souvent la même variable des dizaines de fois).
 *
 * Avec un `index`, le résolveur sert les variables locales de mémoire (plus
 * rapide qu'un aller-retour par id) et refuse celles dont le nom appartient
 * déjà à une autre : écrire `{brand.foo-bar}` pour un calque lié à la variable
 * écartée désignerait la valeur de sa rivale, et la couleur fausse traverserait
 * tous les garde-fous, le token existant bien. Les variables d'une bibliothèque
 * partagée ne sont pas dans l'index et restent résolues par l'API ; celle qui
 * tombe sur le chemin d'une locale, ou sur un de ses groupes, est refusée.
 */
export class VariableNameResolver {
  private readonly namesByVariableId = new Map<string, Promise<string | null>>();
  /** Variables et collections lues par l'API : une lecture par identifiant, refus compris, pour la durée de ce résolveur ou de la demande qui lui prête la sienne. */
  private readonly ressources: MemoireDeRessources;

  constructor(private readonly options: ResolverOptions = {}) {
    this.ressources = options.ressources ?? creerMemoireDeRessources({
      lectures: () => figma.variables,
      champsDeVariable: ['name', 'variableCollectionId'],
      champsDeCollection: ['name'],
    });
  }

  /** Résout un alias (ou null) en nom de token (ou null). */
  resolve(
    alias: VariableAlias | null | undefined,
    usage?: TokenUsage,
  ): Promise<string | null> {
    return alias ? this.resolveById(alias.id, usage) : Promise.resolve(null);
  }

  /** Résout un id de variable en nom de token, avec mise en cache. */
  resolveById(variableId: string, usage?: TokenUsage): Promise<string | null> {
    const cached = this.namesByVariableId.get(variableId);
    if (cached) return cached;

    const pending = this.loadName(variableId, usage);
    this.namesByVariableId.set(variableId, pending);
    return pending;
  }

  /** Retrouve le chemin d'une variable : par l'index si possible, sinon par l'API. */
  private async loadName(variableId: string, usage?: TokenUsage): Promise<string | null> {
    const { index, warnings } = this.options;
    const location = usage
      ? ` sur le layer « ${usage.nodeName} » (${usage.field})`
      : '';

    const ambiguous = index?.ambiguous.get(variableId);
    if (ambiguous) {
      this.signalerLaCollision(ambiguous, location, usage);
      return null;
    }

    const known = index?.pathById.get(variableId);
    if (known) return this.tokenPourLeContrat(index?.variableByPath.get(known)?.name ?? known, known, usage);

    const lue = await this.ressources.variable(variableId);
    if (lue.etat.etat !== 'acquis') {
      // Le sujet est la variable, qui n'est pas un node ; mais le message nomme
      // le calque où elle est reliée, et c'est là que le designer agit. Le clic
      // y mène quand l'appelant a passé le node : un style de texte n'en a pas.
      pousserVersLeCalque(
        pointDe(`Variable introuvable${location}`, {
          famille: 'variables',
          manque: `le plugin ne peut pas lire la variable liée.`,
          impact: `Le développeur n'aura pas cette valeur.`,
          action: `Reliez de nouveau une variable existante, puis réexportez.`,
        }),
        usage,
        warnings,
      );
      return null;
    }

    const variable = lue.etat.valeur;
    const variableName = textDe(variable.name);
    const collectionId = textDe(variable.variableCollectionId);
    const collectionName = await this.getCollectionName(collectionId);
    if (!collectionName) {
      if (warnings) {
        pousserVersLeCalque(pointDe(`Variable « ${variableName} »${location}`, {
          famille: 'variables',
          manque: `sa collection est introuvable.`,
          impact: `Le développeur n'aura pas cette valeur.`,
          action: `Republiez la library ou reliez une variable locale, puis réexportez.`,
        }), usage, warnings);
      }
      return null;
    }
    const chemin = joinTokenPath(collectionName, variableName);
    // L'index ne tient que les variables locales : une variable de library qui
    // tombe sur un chemin local citerait la valeur de la locale. Un token d'un
    // seul mot garde son propre point, que rend `tokenPourLeContrat`.
    const collision = index && !constatDuTokenDUnSeulMot(variableName, chemin)
      ? collisionAvecLIndex(index, variableId, variableName, chemin)
      : null;
    if (collision) {
      this.signalerLaCollision(collision, location, usage);
      return null;
    }
    return this.tokenPourLeContrat(variableName, chemin, usage);
  }

  private signalerLaCollision(ambiguous: AmbiguousVariable, location: string, usage?: TokenUsage): void {
    const { warnings } = this.options;
    if (!warnings) return;
    pousserVersLeCalque(pointDe(`Variable « ${ambiguous.name} »`, ambiguous.kind === 'same-path'
      ? {
        famille: 'fichier',
        manque: `son nom donne le même token « ${ambiguous.path} » que la variable `
          + `« ${ambiguous.owner} ».`,
        impact: `Le développeur n'aura pas cette valeur${location}.`,
        action: `Renommez l'une des deux, puis réexportez.`,
      }
      : {
        famille: 'fichier',
        manque: `son token « ${ambiguous.path} » et le token « ${ambiguous.ownerPath} » de la `
          + `variable « ${ambiguous.owner} » ne peuvent pas coexister : l'un sert de groupe `
          + `à l'autre.`,
        impact: `Le développeur n'aura pas cette valeur${location}.`,
        action: `Dans la fenêtre Variables de Figma, renommez une des deux variables ou déplacez-la dans un autre dossier. Actualisez ensuite dans le plugin.`,
      }), usage, warnings);
  }

  /** Le chemin, ou null avec un point quand un contrat ne peut pas le citer. */
  private tokenPourLeContrat(nom: string, chemin: string, usage?: TokenUsage): string | null {
    const constat = constatDuTokenDUnSeulMot(nom, chemin);
    if (!constat) return chemin;
    const { warnings } = this.options;
    if (warnings) {
      const location = usage ? ` sur le layer « ${usage.nodeName} » (${usage.field})` : '';
      pousserVersLeCalque(pointDe(`Variable « ${nom} »`, {
        famille: 'fichier',
        ...constat,
        impact: `Le développeur n'aura pas cette valeur${location}.`,
      }), usage, warnings);
    }
    return null;
  }

  /** Nom d'une collection ; null si elle ne se lit pas ou n'a pas de nom. */
  private async getCollectionName(collectionId: string): Promise<string | null> {
    const lue = await this.ressources.collection(collectionId);
    return lue.etat.etat === 'acquis' ? textDe(lue.etat.valeur.name) || null : null;
  }
}
