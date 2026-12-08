/**
 * Les objets qu'un constat de Palettes cite, en données du kit : une palette et son intensité, une variable, un thème, une collection,
 * une couleur. Les noms de palettes, de variables et de thèmes ne se traduisent pas : `fr.ts` et `en.ts` appellent les mêmes fonctions et
 * ne changent que les phrases. La mise en forme des mentions appartient au kit (`mentions.ts`) et au socle.
 */
import { mentionDeCollection, mentionDeMode, mentionDePalette, mentionDeValeurEnDur, mentionDeVariable, type EncartDeMesure, type Mention } from '@ucm-kit/core/referentiel';
import { ecrireHexa, type Intensite, type Mode, type Profil, type Promesse } from 'ucm-couleur';

/** La collection des variables de rôle (`surface/foreground`, `ring`) : le nom qu'elle porte dans le fichier. */
const COLLECTION_DES_ROLES = 'Theme';
const COLLECTION_DES_INTENSITES = 'Intensity';

const NOM_DU_MODE: Readonly<Record<Mode, string>> = { light: 'Light', dark: 'Dark' };
const NOM_DE_L_INTENSITE: Readonly<Record<Profil, 'Soft' | 'Vivid'>> = { soft: 'Soft', vivid: 'Vivid' };

/** Un thème Light ou Dark, cité par la mention d'un mode du kit. */
export const themeCite = (mode: Mode): Mention =>
  mentionDeMode([{ collection: COLLECTION_DES_ROLES, mode: NOM_DU_MODE[mode], modesDeLaCollection: 2, changeLeResultat: true }])!;

/** Une variable de rôle ou de fond, sans sa collection : la ligne Où cite le thème à côté. */
export const variableCitee = (chemin: string): Mention => mentionDeVariable(COLLECTION_DES_ROLES, chemin, { sansCollection: true });

/** L'intensité Soft ou Vivid d'une palette dont le nom n'est pas connu. */
export const intensiteCitee = (profil: Profil): Mention =>
  mentionDeMode([{ collection: COLLECTION_DES_INTENSITES, mode: NOM_DE_L_INTENSITE[profil], modesDeLaCollection: 2, changeLeResultat: true }])!;

/** Une palette par son nom, avec son intensité quand la ligne la porte (`unique` : la palette n'en a qu'une, rien à dire). */
export const paletteCitee = (nom: string, intensite?: Intensite): Mention =>
  mentionDePalette(nom, intensite === undefined || intensite === 'unique' ? {} : { intensite: NOM_DE_L_INTENSITE[intensite] });

/** Une couleur écrite en hexadécimal. */
export const couleurCitee = (hexa: string): Mention => mentionDeValeurEnDur(hexa);

export const collectionCitee = (nom: string): Mention => mentionDeCollection(nom);

const hexaMinuscule = (couleur: Promesse['premier']['couleur']): string => ecrireHexa(couleur).toLowerCase();

/** Ce qu'un groupe de promesses ajoute à son message : les objets de la ligne Où (palette, thème, les deux variables) et l'encart de mesure. */
export function carteDuGroupe(
  groupe: { readonly mode: Mode; readonly resultats: readonly Promesse[] },
  nom: string,
  variables: readonly [string, string],
  mesure: { readonly ratio: (valeur: number) => string; readonly seuil: string; readonly titres: TitresDeMesure },
): { readonly objets: readonly Mention[]; readonly mesure: EncartDeMesure } {
  return {
    objets: [paletteCitee(nom), themeCite(groupe.mode), ...variables.map(variableCitee)],
    mesure: mesureDeGroupe(groupe.resultats, nom, mesure),
  };
}

/** Les mots de l'encart de mesure : la langue du plugin les donne. */
export interface TitresDeMesure {
  readonly gauche: string;
  readonly apercu: string;
  readonly contraste: string;
  readonly seuil: string;
}

/**
 * L'encart de mesure d'un groupe de promesses : une ligne par intensité, la palette et son intensité à gauche, la couleur du
 * premier membre sur celle du second, le contraste écrit par la langue (`ratio`), l'état de la promesse.
 */
export function mesureDeGroupe(
  resultats: readonly Promesse[],
  nom: string,
  { ratio, seuil, titres }: { readonly ratio: (valeur: number) => string; readonly seuil: string; readonly titres: TitresDeMesure },
): EncartDeMesure {
  return {
    forme: 'mesure',
    seuil,
    titres,
    lignes: resultats.map((promesse) => ({
      gauche: paletteCitee(nom, promesse.profil),
      fond: hexaMinuscule(promesse.second.couleur),
      encre: hexaMinuscule(promesse.premier.couleur),
      ratio: ratio(promesse.contraste),
      tenu: promesse.verdict === 'tenue',
    })),
  };
}
