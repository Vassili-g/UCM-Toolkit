/**
 * Les couleurs d'un dossier qui deviennent toutes identiques dans un mode, C63 `couleurs-confondues`, en structure libre et sans déclaration :
 * un texte et son fond ont alors la même couleur, et le texte ne se voit pas. Un dossier se juge quand toutes ses couleurs, opaques, sont égales dans une
 * combinaison de modes, et que deux d'entre elles atteignent 4,5:1 dans une autre. Les scopes de Figma doivent admettre ces deux couleurs en texte et en
 * fond (`sensDeLaPaire`). Aucun nom ne se juge. Un dossier peut répéter une couleur exprès (`repos` et `inactif`) : le constat est à vérifier et se garde.
 *
 * Le même défaut passe d'une collection à l'autre par les alias. Seul le dossier du bout de la chaîne reçoit le constat : un dossier dont un autre dossier
 * confondu cite au moins deux variables se tait. Les dossiers d'un même parent, confondus dans les mêmes modes, partagent un constat.
 *
 * `combinaisons` les nomme, une par ligne (`sombre + neutre`), sans les collections dont le mode ne change rien. Une exception range un dossier et une de ces combinaisons :
 * un dossier gardé dans un mode se juge encore dans les autres.
 */
import { contraste } from '../emplois/contraste.js';
import { hexaDeFigma, versRgb8 } from '../emplois/couleur.js';
import { collectionParCle, variableParCle, type CatalogueDeReference, type CollectionDuCatalogue, type VariableDuCatalogue } from './catalogue.js';
import type { Constat } from './constat.js';
import { SANS_CHOIX_DE_JEUX, type ChoixDesJeux } from './jeuxDeStyles.js';
import { collectionsAtteintes, contextesDuMode, dossiersDeCouleurs, estLisible, lecteurDeCouleurs, nombreDeContextesDuMode, opaque, sensDeLaPaire, type ContexteNomme } from './lisibilite.js';
import { cheminDe, FAIT_GARDE } from './pairesDeGroupes.js';

/** Au-delà, le dossier n'est pas jugé : chaque combinaison lit toutes ses couleurs. */
const COMBINAISONS_AU_PLUS = 256;

interface DossierConfondu {
  readonly chemin: string;
  readonly variables: readonly VariableDuCatalogue[];
  /** Les noms des combinaisons où les couleurs se confondent, et la couleur de chacune. */
  readonly modes: ReadonlyMap<string, string>;
}

/** Toutes les combinaisons de modes que les couleurs du dossier atteignent ; `null` quand elles sont trop nombreuses. */
function combinaisons(collection: CollectionDuCatalogue, atteintes: readonly CollectionDuCatalogue[]): ContexteNomme[] | null {
  // Les modes de même nom s'associent : seules les combinaisons énumérées comptent, pas le produit des modes.
  if (collection.modes.reduce((somme, mode) => somme + nombreDeContextesDuMode(collection, mode, atteintes), 0) > COMBINAISONS_AU_PLUS) return null;
  return collection.modes.flatMap((mode) => contextesDuMode(collection, mode, atteintes));
}

/** Les collections dont le mode change le résultat : changer un seul de leurs modes sort une combinaison des confondues, ou aucune autre ne s'y compare. */
function collectionsQuiDecident(atteintes: readonly CollectionDuCatalogue[], tous: readonly ContexteNomme[], confondus: ReadonlySet<ContexteNomme>): CollectionDuCatalogue[] {
  const neDifferentQuePar = (a: ContexteNomme, b: ContexteNomme, cle: string): boolean => a !== b && atteintes.every((collection) => collection.cle === cle || a.contexte.get(collection.cle) === b.contexte.get(collection.cle));
  return atteintes.filter(({ cle, modes }) => modes.length > 1 && [...confondus].some((confondu) => {
    const voisins = tous.filter((autre) => neDifferentQuePar(confondu, autre, cle));
    return voisins.length === 0 || voisins.some((voisin) => !confondus.has(voisin));
  }));
}

function lireUnDossier(catalogue: CatalogueDeReference, variables: readonly VariableDuCatalogue[], tous: readonly ContexteNomme[], atteintes: readonly CollectionDuCatalogue[], lire: ReturnType<typeof lecteurDeCouleurs>): DossierConfondu | null {
  const paires = variables.flatMap((a, rang) => variables.slice(rang + 1).filter((b) => sensDeLaPaire(a, b) !== null).map((b) => [a, b] as const));
  if (paires.length === 0) return null;
  const couleurs = new Map<ContexteNomme, string>();
  let lisible = false;
  for (const entree of tous) {
    const lues = variables.map((variable) => lire(variable, entree.contexte));
    if (lues.every(opaque)) {
      const hexas = new Set(lues.map((couleur) => hexaDeFigma(couleur)));
      if (hexas.size === 1) { couleurs.set(entree, [...hexas][0]!); continue; }
    }
    lisible ||= paires.some(([a, b]) => {
      const [dessus, dessous] = [lire(a, entree.contexte), lire(b, entree.contexte)];
      return opaque(dessus) && opaque(dessous) && estLisible(contraste(versRgb8(dessus), versRgb8(dessous)));
    });
  }
  if (couleurs.size === 0 || !lisible) return null;
  const decident = collectionsQuiDecident(atteintes, tous, new Set(couleurs.keys()));
  const modes = new Map<string, string>();
  for (const [{ contexte }, couleur] of couleurs) {
    const noms = decident.flatMap(({ cle, modes: candidats }) => candidats.find(({ id }) => id === contexte.get(cle))?.nom ?? []);
    const nom = [...new Set(noms)].join(' + ');
    modes.set(nom, modes.has(nom) && modes.get(nom) !== couleur ? '' : couleur);
  }
  return { chemin: cheminDe(catalogue, variables[0]!).split('/').slice(0, -1).join('/'), variables, modes };
}

/** Les variables que des variables citent, directement ou par une chaîne d'alias. */
function variablesCitees(catalogue: CatalogueDeReference, variables: readonly VariableDuCatalogue[]): Set<string> {
  const citees = new Set<string>();
  const suivre = (variable: VariableDuCatalogue | undefined): void => {
    for (const entree of Object.values(variable?.valeurs ?? {})) {
      if (!('alias' in entree) || citees.has(entree.alias)) continue;
      citees.add(entree.alias);
      suivre(variableParCle(catalogue, entree.alias));
    }
  };
  variables.forEach(suivre);
  return citees;
}

/** Retire un dossier dont un autre dossier confondu cite au moins deux variables : le constat de cet autre dossier dit déjà le défaut. */
function boutsDeChaine(catalogue: CatalogueDeReference, dossiers: readonly DossierConfondu[]): DossierConfondu[] {
  const citees = new Map(dossiers.map((dossier) => [dossier, variablesCitees(catalogue, dossier.variables)]));
  return dossiers.filter((dossier) => !dossiers.some((autre) => autre !== dossier && dossier.variables.filter(({ cle }) => citees.get(autre)!.has(cle)).length >= 2));
}

function constatDesDossiers(dossiers: readonly DossierConfondu[], modes: readonly string[], gardee: boolean): Constat {
  const variables = dossiers.flatMap((dossier) => dossier.variables);
  const couleurs = new Set(dossiers.flatMap((dossier) => modes.map((mode) => dossier.modes.get(mode)!)));
  return {
    id: `C63:couleurs-confondues:${JSON.stringify([variables[0]!.collection, ...dossiers.map(({ chemin }) => chemin)])}${gardee ? ':garde' : ''}`,
    code: 'C63', type: 'verifier', famille: 'liaisons', variants: [], layers: [],
    faits: {
      genre: 'couleurs-confondues', dossiers: dossiers.map(({ chemin }) => chemin).join('\n'), nombreDeDossiers: dossiers.length,
      nombre: variables.length, cles: variables.map(({ cle }) => cle).join('\n'), combinaisons: modes.join('\n'), nombreDeCombinaisons: modes.length,
      ...(couleurs.size === 1 && !couleurs.has('') ? { couleur: [...couleurs][0]! } : {}), ...(gardee ? FAIT_GARDE : {}),
    },
  };
}

/** Avec `gardes`, un dossier gardé est rendu aussi, dans un constat marqué `garde: 'oui'`. */
export function controlerLesCouleursConfondues(catalogue: CatalogueDeReference, choix: ChoixDesJeux = SANS_CHOIX_DE_JEUX, options: { readonly gardes?: boolean } = {}): Constat[] {
  if (catalogue.architecture !== 'libre') return [];
  const contextes = new Map<string, ContexteNomme[] | null>();
  const lire = lecteurDeCouleurs(catalogue, new Map());
  const confondus: DossierConfondu[] = [];
  for (const duDossier of dossiersDeCouleurs(catalogue).values()) {
    const variables = duDossier.filter(({ distante }) => distante !== true);
    const collection = variables[0] && collectionParCle(catalogue, variables[0].collection);
    if (variables.length < 2 || !collection || collection.etat !== 'lue') continue;
    const atteintes = collectionsAtteintes(catalogue, variables, new Map());
    const cle = JSON.stringify([collection.cle, ...atteintes.map((atteinte) => atteinte.cle).sort()]);
    if (!contextes.has(cle)) contextes.set(cle, combinaisons(collection, atteintes));
    const tous = contextes.get(cle);
    const lu = tous ? lireUnDossier(catalogue, variables, tous, atteintes, lire) : null;
    if (lu) confondus.push(lu);
  }
  const estGarde = (chemin: string, mode: string): boolean => choix.exceptions.some((exception) => 'confondues' in exception && exception.confondues === chemin && exception.mode === mode);
  const groupes = new Map<string, { dossiers: DossierConfondu[]; modes: string[]; gardee: boolean }>();
  for (const dossier of boutsDeChaine(catalogue, confondus)) {
    for (const gardee of options.gardes ? [false, true] : [false]) {
      const modes = [...dossier.modes.keys()].filter((mode) => estGarde(dossier.chemin, mode) === gardee);
      if (modes.length === 0) continue;
      const parent = dossier.chemin.split('/').slice(0, -1).join('/') || dossier.chemin;
      const cle = JSON.stringify([gardee, dossier.variables[0]!.collection, parent, ...modes]);
      const groupe = groupes.get(cle) ?? { dossiers: [], modes, gardee };
      groupe.dossiers.push(dossier);
      groupes.set(cle, groupe);
    }
  }
  return [...groupes.values()].map(({ dossiers, modes, gardee }) => constatDesDossiers(dossiers, modes, gardee));
}
