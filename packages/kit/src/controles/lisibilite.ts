/**
 * Ce qu'une correction d'alias de couleur fait perdre de contraste (P58, 9.2). Pour chaque correction qui change le rendu, la variable se
 * compare aux autres couleurs opaques de son dossier, dans chaque mode, avec les valeurs d'aujourd'hui puis avec toutes les corrections de la
 * même carte (`cartesDAlias.ts`). Une paire à 4,5 ou plus avant et à moins de 3 après marque la ligne : elle arrive décochée et « Tout
 * cocher » la laisse décochée.
 *
 * Le fait `contrastes` du constat est le JSON `{ <identifiant de la correction>: LigneMoinsLisible }`, avec la pire paire de la ligne.
 */
import { atteintLeSeuil, contraste, contrasteTronque } from '../emplois/contraste.js';
import { SEUILS_PAR_USAGE } from '../referentiel/contraste.js';
import { PROFONDEUR_D_ALIAS, versOctet, versRgb8 } from '../emplois/couleur.js';
import { collectionParCle, fractionDeLOpacite, variableParCle, type CatalogueDeReference, type CollectionDuCatalogue, type ValeurDeMode, type VariableDuCatalogue } from './catalogue.js';
import { regrouperLesCartesDAlias } from './cartesDAlias.js';
import type { Constat, Correction } from './constat.js';
import { modeDuDossier } from './modeDuDossier.js';
import { memeRenduDAlias } from './pairesDeGroupes.js';
import { lireUneCouleur, type CouleurDeStyle } from './styles.js';

/** Une paire sous ce contraste après la correction, alors qu'elle atteignait `CONTRASTE_LISIBLE` avant, marque la ligne. */
export const CONTRASTE_PERDU = SEUILS_PAR_USAGE.nonTexte;
export const CONTRASTE_LISIBLE = SEUILS_PAR_USAGE.texte;

export interface LigneMoinsLisible {
  /** La clé de l'autre variable de la pire paire. */
  readonly cle: string;
  readonly avant: number;
  readonly apres: number;
  /** Le mode de la paire ; les modes d'une autre collection qui changent son rendu le suivent. */
  readonly mode: string;
}

const GENRES: readonly unknown[] = ['alias-attendu', 'alias-entre-groupes', 'mode-croise'];

/** Les lignes moins lisibles que le fait `contrastes` porte, par identifiant de correction. */
export function lireLesContrastes(constat: Constat): Readonly<Record<string, LigneMoinsLisible>> {
  return typeof constat.faits.contrastes === 'string' ? JSON.parse(constat.faits.contrastes) as Record<string, LigneMoinsLisible> : {};
}

/** Les modes de chaque collection qu'une résolution lit ; une collection absente de la table n'a qu'un mode. */
type Contexte = ReadonlyMap<string, string>;
/** Les cibles que les corrections d'une carte écrivent, par `variable\nmode`. */
type Ecrites = ReadonlyMap<string, string>;

const cleDeLigne = (variable: string, mode: string): string => `${variable}\n${mode}`;

function couleurResolue(catalogue: CatalogueDeReference, variable: VariableDuCatalogue, contexte: Contexte, ecrites: Ecrites, profondeur = 0): CouleurDeStyle | undefined {
  if (profondeur > PROFONDEUR_D_ALIAS) return undefined;
  const collection = collectionParCle(catalogue, variable.collection);
  const mode = contexte.get(variable.collection) ?? collection?.modeParDefaut ?? collection?.modes[0]?.id;
  if (mode === undefined) return undefined;
  const lue = variable.valeurs?.[mode];
  const cibleEcrite = ecrites.get(cleDeLigne(variable.cle, mode));
  const entree: ValeurDeMode | undefined = cibleEcrite === undefined ? lue
    : { alias: cibleEcrite, ...(lue && 'alias' in lue && lue.opacite ? { opacite: lue.opacite } : {}) };
  if (!entree) return undefined;
  const opacite = entree.opacite === undefined ? 1 : fractionDeLOpacite(catalogue, entree.opacite, (autre) => contexte.get(autre.cle) ?? autre.modeParDefaut) ?? undefined;
  if (opacite === undefined) return undefined;
  if ('valeur' in entree) return lireUneCouleur(entree.valeur, opacite);
  const cible = variableParCle(catalogue, entree.alias);
  const couleur = cible && couleurResolue(catalogue, cible, contexte, ecrites, profondeur + 1);
  return couleur && { ...couleur, a: (couleur.a ?? 1) * opacite };
}

const opaque = (couleur: CouleurDeStyle | undefined): couleur is CouleurDeStyle => couleur !== undefined && versOctet(couleur.a ?? 1) === 255;

/** Les collections que les alias de ces variables atteignent, avant et après les corrections. */
function collectionsAtteintes(catalogue: CatalogueDeReference, variables: readonly VariableDuCatalogue[], ecrites: Ecrites): CollectionDuCatalogue[] {
  const vues = new Set<string>();
  const collections = new Map<string, CollectionDuCatalogue>();
  const suivre = (cle: string): void => {
    const variable = variableParCle(catalogue, cle);
    if (!variable || vues.has(cle)) return;
    vues.add(cle);
    const collection = collectionParCle(catalogue, variable.collection);
    if (collection) collections.set(collection.cle, collection);
    for (const [mode, entree] of Object.entries(variable.valeurs ?? {})) {
      if ('alias' in entree) suivre(entree.alias);
      const cible = ecrites.get(cleDeLigne(cle, mode));
      if (cible !== undefined) suivre(cible);
    }
  };
  for (const variable of variables) suivre(variable.cle);
  return [...collections.values()];
}

/** Un contexte par combinaison de modes : la collection de la variable prend `mode`, les autres le mode de même nom, sinon chacun des leurs. */
function contextesDuMode(collection: CollectionDuCatalogue, mode: { id: string; nom: string }, autres: readonly CollectionDuCatalogue[]): { contexte: Contexte; etiquette: string }[] {
  let contextes: { modes: [string, string][]; noms: string[] }[] = [{ modes: [[collection.cle, mode.id]], noms: [mode.nom] }];
  for (const autre of autres) {
    if (autre.cle === collection.cle || autre.modes.length < 2) continue;
    const meme = autre.modes.find(({ id }) => id === mode.id) ?? modeDuDossier(autre.modes, mode.nom);
    const prises = meme ? [meme] : autre.modes;
    contextes = contextes.flatMap(({ modes, noms }) => prises.map((pris) => ({ modes: [...modes, [autre.cle, pris.id] as [string, string]], noms: meme ? noms : [...noms, pris.nom] })));
  }
  return contextes.map(({ modes, noms }) => ({ contexte: new Map(modes), etiquette: noms.join(', ') }));
}

const dossierDe = (variable: VariableDuCatalogue): string => variable.nom.split('/').slice(0, -1).join('/');

/** La pire paire de la ligne ; `undefined` quand aucune paire lisible avant ne passe sous le seuil. */
function pirePaire(catalogue: CatalogueDeReference, variable: VariableDuCatalogue, mode: string, voisines: readonly VariableDuCatalogue[], ecrites: Ecrites): LigneMoinsLisible | undefined {
  const collection = collectionParCle(catalogue, variable.collection);
  const lu = collection?.modes.find(({ id }) => id === mode);
  if (!collection || !lu) return undefined;
  const autres = collectionsAtteintes(catalogue, [variable, ...voisines], ecrites);
  let pire: (LigneMoinsLisible & { exact: number }) | undefined;
  for (const { contexte, etiquette } of contextesDuMode(collection, lu, autres)) {
    const avant = couleurResolue(catalogue, variable, contexte, new Map());
    const apres = couleurResolue(catalogue, variable, contexte, ecrites);
    if (!opaque(avant) || !opaque(apres)) continue;
    for (const voisine of voisines) {
      const autreAvant = couleurResolue(catalogue, voisine, contexte, new Map());
      const autreApres = couleurResolue(catalogue, voisine, contexte, ecrites);
      if (!opaque(autreAvant) || !opaque(autreApres)) continue;
      const lisible = contraste(versRgb8(avant), versRgb8(autreAvant));
      const perdu = contraste(versRgb8(apres), versRgb8(autreApres));
      if (atteintLeSeuil(lisible, CONTRASTE_LISIBLE) && !atteintLeSeuil(perdu, CONTRASTE_PERDU) && (!pire || perdu < pire.exact)) {
        pire = { cle: voisine.cle, avant: contrasteTronque(lisible, 1), apres: contrasteTronque(perdu, 1), mode: etiquette, exact: perdu };
      }
    }
  }
  if (!pire) return undefined;
  const { exact: _exact, ...ligne } = pire;
  return ligne;
}

/** Pose le fait `contrastes` des constats d'alias dont une correction fait perdre un contraste. Les autres n'en portent aucun. */
export function signalerLesContrastes(catalogue: CatalogueDeReference, constats: readonly Constat[]): void {
  if (catalogue.architecture !== 'libre') return;
  const cartes = new Set(regrouperLesCartesDAlias(constats.filter((constat) => GENRES.includes(constat.faits.genre))).values());
  const dossiers = new Map<string, VariableDuCatalogue[]>();
  const cleDeDossier = (variable: VariableDuCatalogue): string => JSON.stringify([variable.collection, dossierDe(variable)]);
  for (const variable of catalogue.variables) {
    if (variable.etat !== 'presente' || variable.type !== 'COLOR') continue;
    const cle = cleDeDossier(variable);
    const dossier = dossiers.get(cle);
    if (dossier) dossier.push(variable); else dossiers.set(cle, [variable]);
  }
  for (const carte of cartes) {
    const corrections = carte.flatMap((constat) => (constat.corrections ?? []).map((correction) => ({ constat, correction })));
    const ecrites = new Map(corrections.flatMap(({ correction }: { correction: Correction }) => (correction.cible.variable && correction.cible.mode && correction.apres.cle
      ? [[cleDeLigne(correction.cible.variable, correction.cible.mode), correction.apres.cle] as const] : [])));
    for (const constat of carte) {
      delete constat.faits.contrastes;
      const lignes: Record<string, LigneMoinsLisible> = {};
      for (const correction of constat.corrections ?? []) {
        const variable = variableParCle(catalogue, String(correction.cible.variable));
        const cible = variableParCle(catalogue, String(correction.apres.cle));
        const mode = correction.cible.mode;
        if (!variable || !cible || mode === undefined || variable.type !== 'COLOR' || memeRenduDAlias(catalogue, variable, mode, cible)) continue;
        const voisines = (dossiers.get(cleDeDossier(variable)) ?? []).filter((voisine) => voisine.cle !== variable.cle);
        const ligne = pirePaire(catalogue, variable, mode, voisines, ecrites);
        if (ligne) lignes[correction.id] = ligne;
      }
      if (Object.keys(lignes).length > 0) constat.faits.contrastes = JSON.stringify(lignes);
    }
  }
}
