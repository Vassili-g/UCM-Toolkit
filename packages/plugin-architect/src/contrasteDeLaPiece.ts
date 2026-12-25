/**
 * Ce que l'analyse de l'hôte dit des repeints de ses occurrences, au format que le contraste du kit lit (P41, lot 3.4).
 *
 * Le jugement est celui du socle (`jugerLesCouleursDesPieces`) : il relève les occurrences de la pièce, les variantes que chacune atteint
 * et les adresses qu'elle repeint (calque, champ, indice). Ce fichier traduit ces adresses en identifiants de calques des variantes de
 * la pièce, et la signature d'une peinture en la peinture qu'elle désigne ; il ne juge aucune couleur ni aucun contraste. Une variable
 * liée se retrouve par son identifiant Figma, car le catalogue range les variables par clé.
 *
 * L'hôte autour de l'occurrence (`fond`) se lit dans le relevé de l'hôte (`fondsDesOccurrences`) : la variante de l'hôte qui porte
 * l'instance, avec ses modes. Un relevé de l'hôte absent, incomplet ou refusé ne donne aucun fond, et un fond interne transparent reste
 * indéterminé.
 */
import {
  DOSSIER_DES_COMPOSANTS_UCM, type EmplacementIncertain, type FondDeLOccurrence, type OccurrenceDeContraste, type PoseDeLOccurrence, type ReleveDeComposant,
  type RepeintDeLOccurrence,
} from '@ucm-kit/core/controles';
import type { ResultatInterne } from 'ucm-plugin-socle/src/composant/analyse/resultat';
import { cleDuCalque, jugerLesCouleursDesPieces } from 'ucm-plugin-socle/src/composant/contract/jugementDesCouleurs';

/** La clé du catalogue d'une variable désignée par son identifiant Figma ; `undefined` quand la lecture échoue. */
export type ResolutionDeVariable = (identifiant: string) => Promise<string | undefined>;

/** L'identifiant Figma de la variable et l'opacité que porte la signature `lie:<id>@<opacité>`. Une signature sans opacité vaut 1. */
function lieeDe(signature: string): { identifiant: string; opacite: number } {
  const corps = signature.slice('lie:'.length);
  const arobase = corps.lastIndexOf('@');
  return arobase < 0 ? { identifiant: corps, opacite: 1 } : { identifiant: corps.slice(0, arobase), opacite: Number(corps.slice(arobase + 1)) };
}

/** La peinture qu'une signature de `releveDesPeintures` désigne. Une variable que la lecture ne retrouve pas reste d'un type que le moteur ne mesure pas. */
function poseDe(signature: string, cles: ReadonlyMap<string, string | undefined>): PoseDeLOccurrence {
  if (signature === 'retiree') return { genre: 'retiree' };
  if (signature.startsWith('lie:')) {
    const { identifiant, opacite } = lieeDe(signature);
    const cle = cles.get(identifiant);
    return cle === undefined ? { genre: 'autre', type: 'VARIABLE_ILLISIBLE' } : { genre: 'liee', variable: cle, opacite };
  }
  const libre = /^libre:([^,]+),([^,]+),([^@]+)@(.+)$/.exec(signature);
  if (libre) return { genre: 'libre', couleur: { r: Number(libre[1]), g: Number(libre[2]), b: Number(libre[3]) }, opacite: Number(libre[4]) };
  return { genre: 'autre', type: signature.startsWith('type:') ? signature.slice('type:'.length) : signature };
}

/**
 * Les occurrences de la pièce dans `interneDeLHote`, restreintes aux variantes `variantes` (identifiants des variantes de son maître) :
 * leurs variantes atteintes, leurs repeints et leurs emplacements illisibles, aux identifiants des calques du maître. Un résultat sans
 * pièce, comme celui d'un double de test, n'en a aucune.
 */
export async function occurrencesDeContraste(
  interneDeLHote: Pick<ResultatInterne, 'pourLaPublication'>, variantes: ReadonlySet<string>, resoudre: ResolutionDeVariable,
): Promise<OccurrenceDeContraste[]> {
  if (!interneDeLHote.pourLaPublication?.pieces?.size) return [];
  const jugement = jugerLesCouleursDesPieces(interneDeLHote as ResultatInterne, { dossierDesComposants: DOSSIER_DES_COMPOSANTS_UCM });
  const concernees = jugement.occurrences.filter(({ atteintes }) => atteintes.some((id) => variantes.has(id)));
  const identifiants = new Set(concernees.flatMap(({ repeints }) => repeints.map(({ signature }) => signature).filter((signature) => signature.startsWith('lie:')).map((signature) => lieeDe(signature).identifiant)));
  const cles = new Map<string, string | undefined>();
  for (const identifiant of identifiants) cles.set(identifiant, await resoudre(identifiant).catch((): undefined => undefined));

  // Le calque d'une adresse se retrouve dans la variante par son chemin publié et sa position dans ce chemin : une instance d'icône et ce qu'elle
  // contient partagent un chemin, mais jamais une adresse. Aucune peinture ne se distribue à un calque voisin.
  const calquesDe = (variante: string, chemin: readonly string[], suffixe: string): string[] => jugement.calquesParAdresse.get(variante)?.get(cleDuCalque(chemin, suffixe)) ?? [];

  // Le chemin publié suit l'ordre des calques visibles : une variante qui ajoute ou retire un calque décale ceux qui suivent. Le repeint d'une
  // occurrence ne passe à une autre variante que pour le calque de même type et de même nom que celui qu'elle a repeint dans la variante citée ;
  // un calque dont l'identité ne se lit pas reste incertain.
  const memeCalque = (citee: string, variante: string, chemin: readonly string[], suffixe: string, calque: string): boolean | undefined => {
    if (variante === citee) return true;
    const attendues = calquesDe(citee, chemin, suffixe).map((id) => jugement.identitesDesCalques.get(id));
    const lue = jugement.identitesDesCalques.get(calque);
    return lue === undefined || attendues.length === 0 || attendues.includes(undefined) ? undefined : attendues.includes(lue);
  };

  return concernees.map(({ instance, variant, atteintes, repeints, incertains }): OccurrenceDeContraste => {
    const gardees = atteintes.filter((id) => variantes.has(id));
    const poses: RepeintDeLOccurrence[] = [];
    const inconnus: EmplacementIncertain[] = [];
    for (const variante of gardees) {
      for (const { chemin, suffixe, champ, indice, signature } of repeints) {
        for (const calque of calquesDe(variante, chemin, suffixe)) {
          const meme = memeCalque(variant, variante, chemin, suffixe, calque);
          if (meme === true) poses.push({ variante, calque, champ, indice, pose: poseDe(signature, cles) });
          else if (meme === undefined) inconnus.push({ variante, calque, champ, indice });
        }
      }
      for (const { chemin, suffixe, champ, indice } of incertains) {
        for (const calque of calquesDe(variante, chemin, suffixe)) {
          if (memeCalque(variant, variante, chemin, suffixe, calque) !== false) inconnus.push({ variante, calque, champ, indice });
        }
      }
    }
    return { instance, atteintes: gardees, repeints: poses, incertains: inconnus };
  });
}

/**
 * Le fond que le relevé de l'hôte donne à chaque instance qu'il pose : la variante de l'hôte qui contient le calque de l'instance, avec ses
 * layers et ses modes. `undefined` quand rien ne prouve ce fond : une instance qui n'est pas un calque de l'hôte (une pièce posée sous une
 * autre), un variant non lu, un budget de layers épuisé, ou une lecture manquée sur un calque du variant ou sur une collection. Le moteur
 * remonte ensuite la chaîne des fonds jusqu'à la première couche opaque.
 */
export function fondsDesOccurrences(releveDeLHote: ReleveDeComposant): (instance: string) => FondDeLOccurrence | undefined {
  const { lecture } = releveDeLHote;
  // Les propriétés du composant ne peignent aucun calque et ne choisissent aucun mode : leur lecture manquée ne retire aucun fond.
  const complet = lecture.layersNonLus === 0 && !lecture.manquees.some(({ layer, champ }) => layer === undefined && champ !== 'componentPropertyDefinitions');
  const parInstance = new Map<string, FondDeLOccurrence>();
  if (complet) {
    for (const variant of releveDeLHote.variants) {
      if (lecture.variantsNonLus.includes(variant.id)) continue;
      const ids = new Set(variant.layers.map(({ id }) => id));
      if (lecture.manquees.some(({ layer }) => layer !== undefined && (ids.has(layer) || layer === variant.id))) continue;
      for (const layer of variant.layers) {
        if (layer.type === 'INSTANCE') parInstance.set(layer.id, { instance: layer.id, layers: variant.layers, modesEffectifs: variant.modesEffectifs });
      }
    }
  }
  return (instance) => parInstance.get(instance);
}

/** Les occurrences avec le fond que `fondDe` leur donne ; une occurrence sans fond prouvé reste telle quelle. */
export function avecLeFondDeLHote(occurrences: readonly OccurrenceDeContraste[], fondDe: (instance: string) => FondDeLOccurrence | undefined): OccurrenceDeContraste[] {
  return occurrences.map((occurrence) => {
    const fond = fondDe(occurrence.instance);
    return fond ? { ...occurrence, fond } : occurrence;
  });
}
