/**
 * Les contrôles d'un fichier hors UCM comme fonction pure d'une entrée sérialisable : les genres physiques de C63, les alias que les règles
 * de la Configuration attendent, les couleurs transparentes, les couleurs confondues d'un dossier, les paires de groupes, les modes croisés, C95 et C96 des styles, les jeux de
 * styles et les espaces, dans cet ordre ; puis ce que les corrections d'alias changent à l'écran et les dossiers de composants à proposer. Le Worker de l'interface les exécute (`atelier.ts`) ; le sandbox les exécute lui-même quand le Worker ne répond pas
 * (`controlesDistants.ts`). Les deux voies appellent `controlerHorsUcm`, donc elles rendent les mêmes constats, dans le même ordre.
 *
 * Le sandbox garde ce qui lit Figma (le catalogue, les styles, les règles et les choix rangés dans le fichier) et passe le résultat ici. Les
 * corrections d'une réponse du designer (`corrigerLaQuestionDAlias`) et Ignorer restent dans le sandbox : elles ne portent que sur un constat.
 *
 * L'entrée ne porte que des objets simples, sans fonction ni `Map`, que `structuredClone` copie sans perte. Les constats rendus aussi.
 * `constatsDesStylesLus` sert aussi à la lecture d'un fichier UCM : C95 et C96 se jugent d'une seule façon.
 *
 * Le module n'importe ni `figma`, ni le journal `src/lecture.ts`, ni le socle d'interface : il tient dans le bundle du Worker.
 */
import {
  controlerLesAliasAttendus, controlerLesCouleursConfondues, controlerLesCouleursTransparentes, controlerLesEspaces, controlerLesGenresPhysiques, controlerLesJeuxDeStyles, controlerLesModesCroises,
  controlerLesPairesDeGroupes, controlerLesStyles, dossiersDeComposantsAProposer, poserLesEffetsDAlias, styleADesChampsEnDur, styleADesLiaisonsAJuger,
  type CatalogueDeReference, type ChoixDePaire, type ChoixDesJeux, type Constat, type DossierDeComposants, type DossierDeComposantsPropose, type RegleDAlias, type StyleLocalLu,
} from '@ucm-kit/core/controles';

export interface EntreeHorsUcm {
  /** Le catalogue du fichier ; `null` quand la lecture n'aboutit pas : ni genre, ni alias, ni couleur, ni paire, ni espace ne se jugent alors. */
  readonly catalogue: CatalogueDeReference | null;
  /** Les règles d'alias que le designer a cochées. */
  readonly regles: readonly RegleDAlias[];
  /** Les choix du designer sur les paires de groupes. */
  readonly paires: readonly ChoixDePaire[];
  /** Les choix sur les jeux de styles et les textes des variables ; `null` quand ils ne se lisent pas : ni jeu ni espace ne se juge. */
  readonly jeux: ChoixDesJeux | null;
  /** Les styles locaux de texte et d'effet, lus une fois pour les jeux et pour C95 et C96. */
  readonly styles: readonly StyleLocalLu[];
  /** Les dossiers de composants que le designer a cochés : leurs défauts se réunissent dans une carte. Absents ou vides, aucun composant. */
  readonly dossiers?: readonly DossierDeComposants[];
}

/** Les phases du journal que ces contrôles remplissent : les noms que 3.6 a donnés aux étapes de `lire-structure`. */
export type PhaseHorsUcm = 'structure-genres' | 'structure-alias' | 'structure-jeux' | 'structure-paires' | 'structure-styles';

/** Début et fin d'une étape, en millisecondes depuis 1970 : le journal du mode Tokens les range. */
export interface EtapeMesuree {
  readonly phase: PhaseHorsUcm;
  readonly debut: number;
  readonly fin: number;
}

export interface ConstatsHorsUcm {
  readonly constats: readonly Constat[];
  /** Une entrée par étape menée, dans l'ordre : une étape sans objet (pas de catalogue, pas de choix de jeux) n'y figure pas. */
  readonly heures: readonly EtapeMesuree[];
  /** Les dossiers que le designer peut cocher comme dossiers de composants. */
  readonly dossiersProposes: readonly DossierDeComposantsPropose[];
}

/** C95 et C96 des styles `styles` ; aucun constat quand aucun style n'a de champ en dur ni de liaison à juger. */
export function constatsDesStylesLus(styles: readonly StyleLocalLu[], catalogue: CatalogueDeReference | null, architecture: 'ucm' | 'libre', choixDesJeux?: ChoixDesJeux): Constat[] {
  if (!styles.some((style) => styleADesChampsEnDur(style) || styleADesLiaisonsAJuger(style, catalogue))) return [];
  return controlerLesStyles({ styles, catalogue, architecture, ...(choixDesJeux ? { choixDesJeux } : {}) });
}

/** Les constats d'un fichier hors UCM sur `entree`, avec les heures de chaque étape lues sur `horloge`. */
export function controlerHorsUcm(entree: EntreeHorsUcm, horloge: () => number = Date.now): ConstatsHorsUcm {
  const { catalogue, regles, paires, jeux, styles, dossiers = [] } = entree;
  const heures: EtapeMesuree[] = [];
  const mesurer = <T>(phase: PhaseHorsUcm, travail: () => T): T => {
    const debut = horloge();
    const rendu = travail();
    heures.push({ phase, debut, fin: horloge() });
    return rendu;
  };
  const genres = catalogue ? mesurer('structure-genres', () => controlerLesGenresPhysiques(catalogue)) : [];
  const alias = catalogue ? mesurer('structure-alias', () => controlerLesAliasAttendus(catalogue, regles, paires)) : [];
  const couleurs = catalogue ? mesurer('structure-jeux', () => [
    ...controlerLesCouleursTransparentes(catalogue, jeux ?? undefined, { gardes: true }), ...controlerLesCouleursConfondues(catalogue, jeux ?? undefined, { gardes: true }),
  ]) : [];
  // Un mode croisé ne redit pas ce qu'un autre genre d'alias juge : il passe après les paires, dans leur étape.
  const groupes = catalogue ? mesurer('structure-paires', () => {
    const paireParPaire = controlerLesPairesDeGroupes(catalogue, paires, { gardes: true });
    return [...paireParPaire, ...controlerLesModesCroises(catalogue, [...genres, ...alias, ...paireParPaire])];
  }) : [];
  const constats = [
    ...genres, ...alias, ...couleurs, ...groupes,
    ...mesurer('structure-styles', () => constatsDesStylesLus(styles, catalogue, 'libre', jeux ?? undefined)),
    ...(jeux === null ? [] : mesurer('structure-jeux', () => controlerLesJeuxDeStyles(styles, jeux, 'libre', { gardes: true, catalogue }))),
    ...(jeux === null || catalogue === null ? [] : mesurer('structure-jeux', () => controlerLesEspaces(catalogue, jeux, { gardes: true }))),
  ];
  // Les effets se calculent avec les corrections d'un même défaut appliquées ensemble : ils passent après tous les contrôles.
  if (catalogue) mesurer('structure-alias', () => {
    poserLesEffetsDAlias(catalogue, constats, dossiers, undefined, paires);
  });
  return { constats, heures, dossiersProposes: catalogue ? dossiersDeComposantsAProposer(catalogue) : [] };
}
