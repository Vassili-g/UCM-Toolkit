/**
 * C20 : le remplaçant de l'alias d'un token de `components` qui vise une primitive.
 *
 * Un token de dimension de `components` vise `layout`. Quand il vise une primitive, la règle écrite lui donne pour remplaçant le token de
 * `layout` de la famille de sa propriété (`gap*` et `padding*` pour `sizing`, `radius*` pour `radius`, `border*` pour `stroke`) dont la valeur
 * résolue égale celle de la primitive. Un seul candidat fait le remplaçant ; zéro ou plusieurs n'en font aucun. `width` et `height` vont aussi vers
 * `sizing`. Une valeur hors de l'échelle de `sizing` leur reste propre, mais un token de `components` ne vise jamais une primitive : elle s'écrit en dur
 * dans le token (`valeurHorsEchelle`, par exemple `640`). Un token du cran final (`Composant/Size/sm`) est une longueur du composant : même famille
 * et même valeur propre que `width` et `height` (`dimensionDuToken`).
 * Toute autre propriété n'a aucune famille de `layout`, donc aucun remplaçant.
 *
 * Une seule fonction calcule le remplaçant (`remplacantDeLAlias`). Deux lecteurs l'appellent : la carte C20 du fichier du composant
 * (`couche.ts`), qui nomme le remplaçant sans rien écrire (les tokens de la library sont distants), et `controlerLesAliasDesComposants`, la règle
 * du mode Tokens d'Architect, qui propose la correction dans le fichier de la library.
 */
import { ciblesAdmises, REGISTRE_PROPRIETES_COMPOSANT } from '../referentiel/architecture.js';
import type { SegmentReconnu } from '../referentiel/grammaire.js';
import { formeReconnue, termeReconnu } from '../referentiel/reconnaissance.js';
import { candidatDeLongueur, classerLesCandidats, familleLueEnEntier, indexDeLongueurs } from './candidatsDeLongueur.js';
import { cheminDansLaCollection, collectionParCle, variableDuCatalogue, type CatalogueDeReference, type VariableDuCatalogue } from './catalogue.js';
import type { Constat } from './constat.js';
import { familleDeLaProprieteDeToken, TAILLES_LIBRES, type FamilleDeLayout } from './corrections.js';
import { estUneTailleDuComposant, proprieteDuNom, tokensDuComposant } from './nommage.js';
import type { ReleveDeComposant } from './releve.js';

/** La propriété du token : celle que la lecture du kit lui donne, sinon son dernier segment tel que la grammaire le lit (`proprieteDuNom`). */
export function proprieteDuToken(nom: string, lecture?: readonly SegmentReconnu[]): string {
  return lecture?.find((segment) => segment.role === 'propriete')?.terme ?? proprieteDuNom(nom);
}

/**
 * Ce que le nom d'un token de `components` dit de sa dimension : la famille de `layout` dont il prend un remplaçant (`undefined` : aucune), et si sa
 * valeur hors échelle lui reste propre (`libre`). Les quatre lecteurs de ce fichier passent ici, avec ou sans la lecture du composant.
 * Une propriété explicite décide ; un token du cran final (`estUneTailleDuComposant`) est une longueur de `sizing`, libre comme `width` ; tout autre
 * dernier segment (`dense`) ne désigne aucune famille.
 */
export function dimensionDuToken(nom: string, lecture?: readonly SegmentReconnu[]): { famille: FamilleDeLayout | undefined; libre: boolean } {
  if (estUneTailleDuComposant(nom, lecture)) return { famille: 'sizing', libre: true };
  const propriete = proprieteDuToken(nom, lecture);
  return { famille: familleDeLaProprieteDeToken(propriete), libre: TAILLES_LIBRES.has(propriete.toLowerCase().split('-')[0]) };
}

/** La collection de library qui range la variable, quand l'inventaire des libraries activées la connaît. */
const collectionDeLibrary = (catalogue: CatalogueDeReference, variable: VariableDuCatalogue) =>
  catalogue.librariesActives?.collections.find((collection) => collection.cle === variable.collection);

/** Une variable que le fichier lit dans une library : marquée distante, ou rangée dans une collection de library activée. */
export function estDistante(catalogue: CatalogueDeReference, variable: VariableDuCatalogue): boolean {
  return variable.distante === true || collectionDeLibrary(catalogue, variable) !== undefined;
}

/** Le nom de la library du token, quand l'inventaire des libraries activées le donne. */
export const libraryDuToken = (catalogue: CatalogueDeReference, variable: VariableDuCatalogue): string | undefined => collectionDeLibrary(catalogue, variable)?.library;

/** Le chemin de la variable dans sa collection, tel que la carte le nomme (`Sizing/5`). */
export const cheminDuRemplacant = (catalogue: CatalogueDeReference, variable: VariableDuCatalogue): string => cheminDansLaCollection(variable, catalogue).join('/');

/**
 * Le token de `layout` qui remplace l'alias de `token` vers la primitive `cible`, ou `undefined`. Un token qui n'est pas une dimension, une cible
 * qui n'est pas une primitive, une propriété sans famille de `layout`, une valeur illisible, zéro ou plusieurs candidats : aucun remplaçant.
 * Les valeurs se comparent à `EGALITE_EN_PIXELS` près, dans tous les modes de chaque variable (`candidatsDeLongueur`).
 */
export function remplacantDeLAlias(
  catalogue: CatalogueDeReference, token: VariableDuCatalogue, cible: VariableDuCatalogue, lecture?: readonly SegmentReconnu[],
): VariableDuCatalogue | undefined {
  if (token.type !== 'FLOAT' || cible.type !== 'FLOAT') return undefined;
  if (collectionParCle(catalogue, token.collection)?.role !== 'components' || collectionParCle(catalogue, cible.collection)?.role !== 'primitives') return undefined;
  const { famille } = dimensionDuToken(token.nom, lecture);
  if (famille === undefined) return undefined;
  const valeur = candidatDeLongueur(catalogue, cible).exacte;
  if (valeur === undefined) return undefined;
  const { exacts } = classerLesCandidats(indexDeLongueurs(catalogue).get(famille) ?? [], valeur);
  return exacts.length === 1 ? exacts[0] : undefined;
}

/**
 * La valeur en pixels de la primitive que vise `token`, quand `token` est un `width` ou un `height` de `components` et qu'aucun cran de `sizing` ne porte
 * cette valeur : une taille propre au composant, que le token écrit en dur au lieu de viser la primitive. Une échelle de `sizing` vide, partiellement chargée
 * ou dont un cran ne se résout pas ne prouve rien : `undefined` (`familleLueEnEntier`).
 */
export function valeurHorsEchelle(catalogue: CatalogueDeReference, token: VariableDuCatalogue, cible: VariableDuCatalogue, lecture?: readonly SegmentReconnu[]): number | undefined {
  if (token.type !== 'FLOAT' || cible.type !== 'FLOAT' || collectionParCle(catalogue, token.collection)?.role !== 'components') return undefined;
  if (collectionParCle(catalogue, cible.collection)?.role !== 'primitives') return undefined;
  if (!dimensionDuToken(token.nom, lecture).libre) return undefined;
  const valeur = candidatDeLongueur(catalogue, cible).exacte;
  const echelle = indexDeLongueurs(catalogue).get('sizing') ?? [];
  if (valeur === undefined || echelle.length === 0 || !familleLueEnEntier(catalogue, 'sizing')) return undefined;
  return classerLesCandidats(echelle, valeur).exacts.length === 0 ? valeur : undefined;
}

/** Un token de dimension de `components` porte une propriété du registre, une propriété d'une famille de `layout` (`gap-rows`) ou le cran final d'une taille. */
const estUneDimensionDeComposant = (nom: string): boolean =>
  dimensionDuToken(nom).famille !== undefined || termeReconnu(REGISTRE_PROPRIETES_COMPOSANT, proprieteDuToken(nom)) !== undefined;

/**
 * Vrai quand le mode Tokens d'Architect, qui lit le nom du token sans les axes du composant, proposera la même correction que la carte du
 * fichier du composant : le token passe sa garde (`estUneDimensionDeComposant`) et son remplaçant ou sa valeur en dur sans lecture sont ceux
 * que la carte nomme. Un cran personnalisé (`Composant/Size/Compact`) ne se lit qu'avec les axes : la carte garde son remplaçant, mais le
 * mode Tokens n'en propose aucun.
 */
export function leModeTokensCorrigera(
  catalogue: CatalogueDeReference, token: VariableDuCatalogue, cible: VariableDuCatalogue, remplacant: VariableDuCatalogue | undefined, enDur: number | undefined,
): boolean {
  if (!estUneDimensionDeComposant(token.nom)) return false;
  const sansLecture = remplacantDeLAlias(catalogue, token, cible);
  if (sansLecture) return sansLecture.cle === remplacant?.cle;
  return enDur !== undefined && valeurHorsEchelle(catalogue, token, cible) === enDur;
}

/**
 * Les clés des variables de `layout` à charger pour que `remplacantDeLAlias` lise leurs valeurs : celles des familles de `layout` que demandent les tokens
 * de dimension de `components` liés par le relevé. Les valeurs du token lié ne sont pas encore chargées, donc la clé de chaque variable de cette
 * famille de `layout` se demande, que le token vise une primitive ou non.
 */
export function clesDesVariablesDeLayoutDesAliasDeComposant(releve: ReleveDeComposant, catalogue: CatalogueDeReference): string[] {
  const familles = new Set<string>();
  const vus = new Set<string>();
  // La famille d'un cran personnalisé (`Jauge/Size/Compact`) ne se lit que dans la lecture du composant : `dimensionDuToken` reste la seule source.
  const lectures = new Map(tokensDuComposant(releve, catalogue).map((token) => [token.variable.cle, token.lecture]));
  for (const variant of releve.variants) {
    for (const layer of variant.layers) {
      for (const liaison of layer.liaisons) {
        if (liaison.provenance === 'composant-principal' || liaison.provenance === 'style' || vus.has(liaison.variable.cle)) continue;
        vus.add(liaison.variable.cle);
        const variable = variableDuCatalogue(catalogue, liaison.variable.cle);
        if (variable === 'absente' || variable.type !== 'FLOAT' || collectionParCle(catalogue, variable.collection)?.role !== 'components') continue;
        const { famille } = dimensionDuToken(variable.nom, lectures.get(variable.cle));
        if (famille !== undefined) familles.add(famille);
      }
    }
  }
  if (familles.size === 0) return [];
  return catalogue.variables
    .filter((variable) => variable.type === 'FLOAT' && variable.etat === 'non-chargee' && collectionParCle(catalogue, variable.collection)?.role === 'layout'
      && familles.has(formeReconnue(cheminDansLaCollection(variable, catalogue)[0] ?? '')))
    .map(({ cle }) => cle);
}

/**
 * Les alias que les tokens de dimension de `components`, locaux au fichier, posent vers une collection que leur rôle n'admet pas : un constat
 * C20 par mode concerné. Avec un remplaçant, la correction `alias-de-mode` le pose ; sans remplaçant, le constat reste sans correction.
 * Le fichier de la library est le seul où cette correction s'écrit : un token distant ne se juge pas ici. Une propriété qui n'est pas une dimension
 * (`font-size`) ne se juge pas non plus.
 */
export function controlerLesAliasDesComposants(catalogue: CatalogueDeReference): Constat[] {
  const admises = ciblesAdmises('components', 'dimension');
  const constats: Constat[] = [];
  for (const variable of catalogue.variables) {
    if (variable.etat !== 'presente' || variable.type !== 'FLOAT' || estDistante(catalogue, variable)) continue;
    const collection = collectionParCle(catalogue, variable.collection);
    if (collection?.role !== 'components' || !estUneDimensionDeComposant(variable.nom)) continue;
    for (const mode of collection.modes) {
      const valeur = variable.valeurs?.[mode.id];
      if (!valeur || !('alias' in valeur)) continue;
      const cible = variableDuCatalogue(catalogue, valeur.alias);
      if (cible === 'absente') continue;
      const couche = collectionParCle(catalogue, cible.collection);
      if (!couche?.role || admises.includes(couche.role)) continue;
      const remplacant = remplacantDeLAlias(catalogue, variable, cible);
      const enDur = remplacant ? undefined : valeurHorsEchelle(catalogue, variable, cible);
      // Les valeurs en pixels de la primitive visée et du remplaçant : la carte les montre côte à côte pour que le designer les compare.
      const valeurAvant = candidatDeLongueur(catalogue, cible).exacte;
      const valeurApres = remplacant ? candidatDeLongueur(catalogue, remplacant).exacte : undefined;
      const id = `C20:${variable.cle}:${mode.id}:alias`;
      const constat: Constat = {
        id, code: 'C20', type: 'corriger', famille: 'liaisons', variants: [], layers: [],
        faits: {
          // `variable` : le nom que l'écriture du mode Tokens compare à celui de la variable avant d'écrire ; sans lui, elle saute la correction.
          genre: 'alias-de-composant', token: variable.nom, variable: variable.nom, cle: variable.cle, couche: couche.nom, admises: admises.join(','), cible: cible.nom, mode: mode.nom, idDuMode: mode.id,
          ...(remplacant ? { remplacant: cheminDuRemplacant(catalogue, remplacant) } : {}),
          ...(enDur === undefined ? {} : { enDur }),
          ...(valeurAvant === undefined ? {} : { valeurAvant }),
          ...(valeurApres === undefined ? enDur === undefined ? {} : { valeurApres: enDur } : { valeurApres }),
        },
      };
      if (remplacant) {
        constat.correction = {
          id, sorte: 'alias-de-mode', cible: { variable: variable.cle, mode: mode.id }, avant: valeur.alias,
          apres: { cle: remplacant.cle, nom: remplacant.nom },
          aRelire: { axes: { mode: mode.nom }, regle: 'Le token de layout de même valeur, dans la famille de layout de la propriété du token.', avant: valeur.alias },
        };
      } else if (enDur !== undefined) {
        // Sans `apres.cle`, l'écriture pose la valeur `apres.valeur` dans le mode au lieu d'un alias.
        constat.correction = {
          id, sorte: 'alias-de-mode', cible: { variable: variable.cle, mode: mode.id }, avant: valeur.alias,
          apres: { nom: `${enDur} px`, valeur: enDur },
          aRelire: { axes: { mode: mode.nom }, regle: 'Un width ou un height hors de l’échelle de sizing garde sa valeur, écrite dans le token.', avant: valeur.alias },
        };
      }
      constats.push(constat);
    }
  }
  return constats;
}
