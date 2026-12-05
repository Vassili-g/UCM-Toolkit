/**
 * Ce que l'analyse de l'hôte dit des repeints de ses occurrences, au format que le contraste du kit lit (P41, lot 3.4).
 *
 * Le jugement est celui du socle (`jugerLesCouleursDesPieces`) : il relève les occurrences de la pièce, les variantes que chacune atteint
 * et les emplacements qu'elle repeint, par chemin publié. Ce fichier traduit ces emplacements en identifiants de calques des variantes de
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
import { jugerLesCouleursDesPieces } from 'ucm-plugin-socle/src/composant/contract/jugementDesCouleurs';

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

  // Le chemin publié d'un calque le retrouve dans la variante, mais plusieurs calques peuvent le partager : une instance d'icône et ce qu'elle
  // contient n'ont qu'un chemin. Les calques d'un chemin se rendent dans l'ordre de la lecture du maître, un parent avant ses enfants.
  const calquesParChemin = new Map<string, Map<string, string[]>>();
  const calquesDe = (variante: string, chemin: readonly string[]): string[] => {
    let index = calquesParChemin.get(variante);
    if (!index) {
      index = new Map();
      for (const [id, publie] of jugement.cheminsParVariante.get(variante) ?? []) index.set(JSON.stringify(publie), [...(index.get(JSON.stringify(publie)) ?? []), id]);
      calquesParChemin.set(variante, index);
    }
    return index.get(JSON.stringify(chemin)) ?? [];
  };
  // Les calques du maître qui portent une couleur à ce chemin et ce champ : le jugement les nomme avec chaque couleur qu'il juge.
  const porteurs = new Map<string, Set<string>>();
  for (const { variant, chemin, champ, noeuds } of [...jugement.couleurs, ...jugement.tenues]) {
    const cle = JSON.stringify([variant, chemin, champ]);
    porteurs.set(cle, new Set([...(porteurs.get(cle) ?? []), ...noeuds]));
  }
  /**
   * Le ou les calques que le repeint d'un emplacement atteint. Un chemin partagé ne distribue pas la peinture à tous ses calques : elle va à
   * ceux qui portent une couleur dans le maître, sinon au dernier, le plus profond. L'instance qui contient l'icône n'en prend pas la couleur.
   */
  const calquesPeints = (variante: string, chemin: readonly string[], champ: string): string[] => {
    const membres = calquesDe(variante, chemin);
    if (membres.length <= 1) return membres;
    const qui = porteurs.get(JSON.stringify([variante, chemin, champ]));
    const portent = membres.filter((id) => qui?.has(id));
    return portent.length > 0 ? portent : [membres[membres.length - 1]];
  };

  return concernees.map(({ instance, atteintes, repeints, incertains }): OccurrenceDeContraste => {
    const gardees = atteintes.filter((id) => variantes.has(id));
    const poses: RepeintDeLOccurrence[] = [];
    const inconnus: EmplacementIncertain[] = [];
    for (const variante of gardees) {
      for (const { chemin, champ, indice, signature } of repeints) {
        for (const calque of calquesPeints(variante, chemin, champ)) poses.push({ variante, calque, champ, indice, pose: poseDe(signature, cles) });
      }
      for (const { chemin, champ, indice } of incertains) {
        for (const calque of calquesPeints(variante, chemin, champ)) inconnus.push({ variante, calque, champ, indice });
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
  const complet = lecture.layersNonLus === 0 && !lecture.manquees.some(({ layer }) => layer === undefined);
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
