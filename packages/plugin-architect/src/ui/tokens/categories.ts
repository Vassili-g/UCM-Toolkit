/** Les cartes du mode Tokens, classées sans DOM dans les douze catégories du sommaire. */
import type { Bilan, GroupeVue, QuestionVue } from '../../messages/nomenclature';
import { rangerLesAlias } from '@ucm-kit/core/controles';
import type { Constat, Correction } from '../../messages/commun';
import type { DossiersDeComposantsLus } from '../../messages/structure';
import { demandeLesDossiers } from '../structure/dossiersDeComposants';
import {
  GROUPES, lireLesConstats, lireLesCorrections,
  type CarteDeCrans, type CarteDeModes, type CarteDeScopes, type CarteDeVariables,
  type ConstatAFaire, type GroupeDeCarte, type GroupeDeConstat, type Noms, estUneQuestionDeStructure } from '../structure/lecture';
import { TEXTES } from '../textes';
import { TEXTES_TOKENS } from '../textes/tokens';
import { lireLesStylesParEcran } from '../structure/stylesParEcran';
import { TEXTES_STYLES } from '../textes/stylesEnDur';
import { categorieDuStyle, grouperLesStylesEnDur, type CategorieDeStyle } from '../structure/stylesEnDur';
import type { CarteDeStyleLie } from '../structure/stylesLies';

export type IdDeCategorie = 'noms' | GroupeDeCarte | CategorieDeStyle;
type CorrectionDeStructure = CarteDeVariables | CarteDeCrans | CarteDeModes | CarteDeScopes | CarteDeStyleLie;

export type CarteDeCategorie =
  | { readonly sorte: 'nom-publie'; readonly sorteDeNom: 'caracteres' | 'forme'; readonly nom: string; readonly publie: string; readonly estUneQuestion: false }
  | { readonly sorte: 'renommage'; readonly groupe: GroupeVue; readonly estUneQuestion: false }
  | { readonly sorte: 'question-de-nom'; readonly question: QuestionVue; readonly estUneQuestion: true }
  | { readonly sorte: 'constat'; readonly constat: ConstatAFaire; readonly estUneQuestion: boolean }
  | { readonly sorte: 'correction'; readonly correction: CorrectionDeStructure; readonly estUneQuestion: false }
  /** La question des dossiers de composants, une fois par fichier. */
  | { readonly sorte: 'dossiers-de-composants'; readonly estUneQuestion: true }
  /** Une carte d'alias d'un fichier en structure libre : un défaut, ou ceux d'un composant. */
  | { readonly sorte: 'alias'; readonly id: string; readonly estUneQuestion: boolean }
  /** La question unique des styles de texte rangés par écran. */
  | { readonly sorte: 'styles-par-ecran'; readonly estUneQuestion: true }
  /** Un style local dont des champs sont en dur (C95) : sa carte vient du constat. */
  | { readonly sorte: 'style'; readonly constat: Constat; readonly estUneQuestion: false };

export interface DefinitionDeCategorie {
  readonly id: IdDeCategorie;
  readonly libelle: string;
  readonly signe: string;
  readonly famille: 'rubrique-tokens';
}

export interface CategorieDeTokens extends DefinitionDeCategorie {
  readonly cartes: readonly CarteDeCategorie[];
  /** Le nombre de cartes, même quand une carte regroupe plusieurs corrections. */
  readonly nombre: number;
  readonly tenue: boolean;
}

const STRUCTURE: Readonly<Record<GroupeDeConstat, { readonly libelle: string; readonly signe: string }>> = {
  manquantes: { libelle: TEXTES.groupeVariablesManquantes, signe: 'a-creer' },
  crans: { libelle: TEXTES.groupeCrans, signe: 'cran' },
  alias: { libelle: TEXTES.groupeAlias, signe: 'rompue' },
  modes: { libelle: TEXTES.groupeModes, signe: 'mode' },
  valeurs: { libelle: TEXTES.groupeValeurs, signe: 'valeurs' },
  couches: { libelle: TEXTES.groupeCouches, signe: 'couches' },
  types: { libelle: TEXTES.groupeTypes, signe: 'types' },
  rangement: { libelle: TEXTES.groupeRangement, signe: 'rangement' },
  scopes: { libelle: TEXTES.groupeScopes, signe: 'scope' },
};

/** Les deux catégories des styles locaux (C95 et C96), communes aux structures UCM et libre. */
export const CATEGORIES_DE_STYLES: readonly (DefinitionDeCategorie & { readonly id: CategorieDeStyle })[] = [
  { id: 'textes', libelle: TEXTES_STYLES.categorieTextes, signe: 'text-style', famille: 'rubrique-tokens' },
  { id: 'ombres', libelle: TEXTES_STYLES.categorieOmbres, signe: 'usage-effet', famille: 'rubrique-tokens' },
];

/** Les groupes que remplissent les genres de C63 qu'un fichier hors UCM produit : alias vers une variable absente (Alias), valeur absente dans un mode (Modes), couleur transparente (Valeurs). */
const GROUPES_HORS_UCM: readonly GroupeDeConstat[] = ['alias', 'modes', 'valeurs'];

const CATEGORIES: readonly DefinitionDeCategorie[] = [
  { id: 'noms', libelle: TEXTES_TOKENS.categorieNoms, signe: 'nom', famille: 'rubrique-tokens' },
  ...GROUPES.map((id) => ({ id, ...STRUCTURE[id], famille: 'rubrique-tokens' as const })),
  ...CATEGORIES_DE_STYLES,
];

/** Les catégories d'un fichier hors UCM : celles des genres physiques de C63 (Alias, Modes, Valeurs), puis les styles. Ces catégories ne paraissent qu'avec une carte. */
const CATEGORIES_HORS_UCM: readonly DefinitionDeCategorie[] = [
  ...CATEGORIES.filter(({ id }) => id === 'noms'),
  ...GROUPES_HORS_UCM.map((id) => ({ id, ...STRUCTURE[id], famille: 'rubrique-tokens' as const })),
  ...CATEGORIES_DE_STYLES,
];

export interface DonneesDesCategories {
  readonly nomenclature: (Pick<Bilan, 'groupes' | 'questions'> & Partial<Pick<Bilan, 'nomsPublies' | 'ecriture'>>) | null;
  /** Les constats visibles, après retrait des ignorés par le sandbox. */
  readonly constats: readonly Constat[];
  readonly corrections: readonly Correction[];
  readonly noms: Noms;
  readonly partielle: boolean;
  /** Vrai hors UCM : le sommaire ne garde que les catégories que les constats de ce fichier remplissent. */
  readonly horsUcm?: boolean;
  /** Les dossiers de composants d'un fichier en structure libre : sans réponse, ils posent leur question. */
  readonly dossiersDeComposants?: DossiersDeComposantsLus;
}

/**
 * Reprend les cartes et regroupements des lecteurs existants, sans changer les objets reçus.
 * Les questions précèdent les autres cartes de leur catégorie. Une lecture partielle ne déclare aucune catégorie tenue.
 */
export function lireLesCategories({ nomenclature, constats, corrections, noms, partielle, horsUcm = false, dossiersDeComposants }: DonneesDesCategories): readonly CategorieDeTokens[] {
  const parCategorie = new Map<IdDeCategorie, CarteDeCategorie[]>(CATEGORIES.map(({ id }) => [id, []]));
  const ajouter = (id: IdDeCategorie, carte: CarteDeCategorie): void => { parCategorie.get(id)!.push(carte); };
  for (const question of nomenclature?.questions ?? []) ajouter('noms', { sorte: 'question-de-nom', question, estUneQuestion: true });
  for (const groupe of nomenclature?.groupes ?? []) ajouter('noms', { sorte: 'renommage', groupe, estUneQuestion: false });
  if (nomenclature?.ecriture?.signalerNomsPublies) for (const nom of nomenclature.nomsPublies ?? []) ajouter('noms', { ...nom, sorte: 'nom-publie', sorteDeNom: nom.sorte, estUneQuestion: false });

  const questions = new Set(constats.filter(estUneQuestionDeStructure).map(({ id }) => id));
  for (const [constat] of grouperLesStylesEnDur(constats)) ajouter(categorieDuStyle(constat), { sorte: 'style', constat, estUneQuestion: false });
  for (const _question of lireLesStylesParEcran(constats)) ajouter('textes', { sorte: 'styles-par-ecran', estUneQuestion: true });
  if (demandeLesDossiers(dossiersDeComposants, constats)) ajouter('alias', { sorte: 'dossiers-de-composants', estUneQuestion: true });
  for (const { id, defauts } of rangerLesAlias(constats, dossiersDeComposants?.choisis ?? [])) ajouter('alias', { sorte: 'alias', id, estUneQuestion: defauts.some(({ etat }) => etat === 'question') });
  for (const constat of lireLesConstats(constats, noms)) {
    ajouter(constat.groupe, { sorte: 'constat', constat, estUneQuestion: questions.has(constat.id) });
  }
  const lues = lireLesCorrections(corrections, noms, constats);
  for (const correction of lues.variables) ajouter('manquantes', { sorte: 'correction', correction, estUneQuestion: false });
  for (const correction of lues.crans) ajouter('crans', { sorte: 'correction', correction, estUneQuestion: false });
  for (const correction of lues.modes) ajouter(correction.groupe ?? 'modes', { sorte: 'correction', correction, estUneQuestion: false });
  for (const correction of lues.scopes) ajouter('scopes', { sorte: 'correction', correction, estUneQuestion: false });
  for (const correction of lues.styles) ajouter(correction.categorie, { sorte: 'correction', correction, estUneQuestion: false });

  const definitions = horsUcm ? CATEGORIES_HORS_UCM.filter(({ id }) => !GROUPES_HORS_UCM.some((groupe) => groupe === id) || parCategorie.get(id)!.length > 0) : CATEGORIES;
  return definitions.map((definition) => {
    const cartes = parCategorie.get(definition.id)!;
    const ordonnees = [...cartes.filter(({ estUneQuestion }) => estUneQuestion), ...cartes.filter(({ estUneQuestion }) => !estUneQuestion)];
    return { ...definition, cartes: ordonnees, nombre: cartes.length, tenue: !partielle && cartes.length === 0 };
  });
}
