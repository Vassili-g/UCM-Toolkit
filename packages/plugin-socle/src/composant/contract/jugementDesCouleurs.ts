/**
 * Le jugement des couleurs d'une pièce (forme 15.0, §2.7, décision D2 ; F13 à F15, F17, F18).
 *
 * Une pièce se décrit en entier dans le contrat de l'hôte, mais ses couleurs ne sont pas toutes à elle : le maître d'une pièce porte
 * souvent des couleurs d'aperçu (un gris posé pour dessiner), que chaque occurrence repeint. Le jugement porte sur l'emplacement d'une
 * couleur dans une variante : le chemin du calque publié, le champ (`fills` ou `strokes`) et le token. La feuille d'une variante n'ordonne
 * pas les peintures empilées sur un calque, donc l'indice d'une peinture se lit par son token.
 *
 * - réelle : le token est du composant hôte (`estUnTokenDuComposantHote`, dossier des composants désigné) ;
 * - aperçu : le token n'est pas du composant, au moins une occurrence peut montrer la variante, et chacune repeint l'emplacement ;
 * - anomalie : tout autre cas. Une anomalie se publie comme une couleur réelle, sans diagnostic : seul Architect la signale (case 8.2,
 *   C87).
 *
 * Le verdict d'un emplacement est celui du kit (`verdictDeLaCouleur`) : ce fichier relève les occurrences, leurs variantes atteintes et
 * leurs repeints, et Architect appelle ce même jugement sur l'analyse qu'il retient (`sandbox/analyse.ts`).
 *
 * Une occurrence peut montrer une variante quand elle la cite, ou quand elle l'atteint par l'axe d'états de la pièce ou par un axe que
 * son propriétaire expose à ce slot (§2.12, étape 6). Elle repeint un emplacement quand sa feuille y diffère de celle de la variante
 * qu'elle cite : la convention d'UCM étend cette valeur imposée à toutes les variantes qu'elle atteint (§2.12, étape 5). Une occurrence
 * qui atteint la variante sans repeindre l'emplacement laisse voir la couleur du maître : la variante publie sa couleur (A21).
 *
 * Sans dossier désigné (fichier libre, F17), aucun token n'est du composant et une anomalie ne se distingue pas d'une couleur réelle :
 * seul le remplacement compte, les autres emplacements se publient comme en 14.0.
 *
 * Le jugement ne vaut que pour le contrat 15.0 interne : `assemblageDesPieces.ts` l'appelle, la 14.0 publiée n'y passe pas.
 */
import { verdictDeLaCouleur, type VerdictDeCouleur } from '@ucm-kit/core/controles';
import { axesAtteignables } from '@ucm-kit/core/lecteurs/navigateur';
import type { ResultatInterne } from '../analyse/resultat';
import type { PublishedNodePaths } from './extractLayout';
import type { VariantColor, VariantStrokeColor, VariantTokenLeaves } from './extractSlotTokens';
import type { RenvoiDePiece } from './renvoisDesPieces';

type Analyse = ResultatInterne;
type Champ = 'fills' | 'strokes';

export type Verdict = VerdictDeCouleur;

export type OptionsDeJugement = {
  /** Chemin du dossier des composants (`components` dans un fichier UCM). Absent : fichier libre sans dossier désigné. */
  dossierDesComposants?: string;
};

/** Le verdict d'une couleur d'une variante de pièce, à un emplacement. */
export type JugementDUneCouleur = {
  /** Clé de l'entrée de `pieces`. */
  piece: string;
  /** `nodeId` de la variante. */
  variant: string;
  /** Chemin du calque publié qui porte la peinture. */
  chemin: string[];
  champ: Champ;
  /** Nom nu du token, sans accolades. */
  token: string;
  verdict: Verdict;
  /** Les identifiants des calques de la variante qui portent la couleur à ce chemin : Architect les retrouve dans son relevé. */
  noeuds: string[];
};

export type JugementDesCouleurs = {
  couleurs: JugementDUneCouleur[];
  /** Les feuilles des variantes de chaque pièce citée, sans les couleurs d'aperçu. Une variante intacte garde sa feuille d'origine. */
  feuilles: Map<ComponentNode, VariantTokenLeaves>;
};

/** Une occurrence de pièce, avec le propriétaire qui la pose. */
type Occurrence = { renvoi: RenvoiDePiece; proprietaire: Analyse; cible: Analyse };

/** Les tokens qu'une feuille pose à chaque emplacement (chemin et champ). */
type Emplacements = Map<string, Set<string>>;

const cleDe = (chemin: readonly string[], champ: Champ): string => `${JSON.stringify(chemin)}|${champ}`;

const COTES: ReadonlyArray<readonly [Champ, (feuille: VariantTokenLeaves) => ReadonlyArray<VariantColor | VariantStrokeColor>]> = [
  ['fills', (feuille) => feuille.paints],
  ['strokes', (feuille) => feuille.strokes],
];

function emplacementsDe(feuille: VariantTokenLeaves, chemins: PublishedNodePaths): Emplacements {
  const emplacements: Emplacements = new Map();
  for (const [champ, couleursDe] of COTES) {
    for (const couleur of couleursDe(feuille)) {
      for (const id of couleur.nodeIds ?? []) {
        const chemin = chemins.get(id);
        if (!chemin) continue;
        const cle = cleDe(chemin, champ);
        emplacements.set(cle, (emplacements.get(cle) ?? new Set()).add(couleur.token));
      }
    }
  }
  return emplacements;
}

const memeEnsemble = (gauche: ReadonlySet<string>, droite: ReadonlySet<string>): boolean => gauche.size === droite.size && [...gauche].every((token) => droite.has(token));

/** Les renvois d'une liste et, sous eux, leurs renvois intérieurs. */
const aplatir = (renvois: readonly RenvoiDePiece[]): RenvoiDePiece[] => renvois.flatMap((renvoi) => [renvoi, ...aplatir(renvoi.pieces)]);

/** Les occurrences de pièce de toutes les analyses, avec leur propriétaire : l'analyse du variant qui pose le slot, ou celle de la pièce qui contient le renvoi. */
function occurrencesDe(analyses: readonly Analyse[], hote: Analyse): Occurrence[] {
  const analyseDeLaVariante = new Map<string, Analyse>();
  for (const analyse of analyses) {
    for (const { component } of analyse.pourLaPublication.matrix.variants) analyseDeLaVariante.set(component.id, analyse);
  }
  const occurrences: Occurrence[] = [];
  const ranger = (renvois: readonly RenvoiDePiece[], proprietaire: Analyse) => {
    for (const renvoi of renvois) {
      const cible = analyseDeLaVariante.get(renvoi.variant);
      if (cible && cible !== hote) occurrences.push({ renvoi, proprietaire, cible });
      ranger(renvoi.pieces, cible ?? proprietaire);
    }
  };
  for (const analyse of analyses) {
    for (const renvois of analyse.pourLaPublication.renvoisDesPieces.values()) ranger(renvois, analyse);
  }
  return occurrences;
}

/**
 * Les `nodeId` des variantes de la pièce que cette occurrence peut montrer : celle qu'elle cite, et chaque variante qui ne diffère de
 * la sienne que par un axe atteignable, à une valeur que cet axe prend (§2.12, étape 6).
 */
export function variantesAtteintes(occurrence: Occurrence): Set<string> {
  const { matrix } = occurrence.cible.pourLaPublication;
  const depart = matrix.variants.find(({ component }) => component.id === occurrence.renvoi.variant);
  const atteintes = new Set<string>([occurrence.renvoi.variant]);
  if (!depart) return atteintes;
  const { cible, proprietaire, renvoi } = occurrence;
  // Les axes que le propriétaire expose à ce slot et l'axe d'états : la lecture du point 14 de la validation, une seule.
  const axes = axesAtteignables(
    { props: proprietaire.props },
    { structure: { variantAxes: matrix.axes }, props: cible.props, stateModel: cible.stateModel ?? undefined },
    renvoi.slotPath,
  );
  for (const { component, values } of matrix.variants) {
    const atteignable = matrix.axes.every((axe) => values[axe] === depart.values[axe] || axes.get(axe)?.includes(values[axe]));
    if (atteignable) atteintes.add(component.id);
  }
  return atteintes;
}

type Jugee = {
  occurrence: Occurrence;
  atteintes: ReadonlySet<string>;
  /** Les emplacements où la feuille de l'occurrence diffère de celle de la variante citée, avec les tokens que l'occurrence y pose. */
  repeints: ReadonlyMap<string, ReadonlySet<string>>;
};

function jugerUneOccurrence(occurrence: Occurrence): Jugee {
  const { renvoi, cible } = occurrence;
  const { matrix, extracted } = cible.pourLaPublication;
  const citee = matrix.variants.find(({ component }) => component.id === renvoi.variant)?.component;
  const maitre = citee ? emplacementsDe(extracted.vuesEn15.get(citee)?.feuille ?? { paints: [], strokes: [] }, extracted.cheminsEn15.get(citee) ?? new Map()) : new Map();
  const posee = emplacementsDe(renvoi.feuille, renvoi.chemins);
  const repeints = new Map<string, ReadonlySet<string>>();
  for (const cle of new Set([...maitre.keys(), ...posee.keys()])) {
    const pose = posee.get(cle) ?? new Set<string>();
    if (!memeEnsemble(maitre.get(cle) ?? new Set(), pose)) repeints.set(cle, pose);
  }
  return { occurrence, atteintes: variantesAtteintes(occurrence), repeints };
}

/**
 * Juge les couleurs de chaque pièce que l'hôte pose, sur toutes les variantes de son set, et rend les feuilles sans les couleurs
 * d'aperçu. Une couleur dont le calque n'a pas de chemin publié reste dans la feuille, sans verdict.
 */
export function jugerLesCouleursDesPieces(hote: Analyse, options: OptionsDeJugement = {}): JugementDesCouleurs {
  const { dossierDesComposants } = options;
  const nomDeLHote = hote.pourLaPublication.componentSet.name;
  const analyses = [hote, ...hote.pourLaPublication.pieces.values()];
  const occurrences = occurrencesDe(analyses, hote);
  const parCible = new Map<Analyse, Jugee[]>();
  const cles = new Map<Analyse, string>();
  for (const occurrence of occurrences) {
    parCible.set(occurrence.cible, [...(parCible.get(occurrence.cible) ?? []), jugerUneOccurrence(occurrence)]);
    cles.set(occurrence.cible, occurrence.renvoi.piece);
  }

  const couleurs: JugementDUneCouleur[] = [];
  const feuilles = new Map<ComponentNode, VariantTokenLeaves>();
  for (const [piece, jugees] of parCible) {
    const { matrix, extracted } = piece.pourLaPublication;
    const cle = cles.get(piece) as string;
    for (const { component } of matrix.variants) {
      const feuille = extracted.vuesEn15.get(component)?.feuille;
      const chemins = extracted.cheminsEn15.get(component);
      if (!feuille || !chemins) continue;
      const montrent = jugees.filter(({ atteintes }) => atteintes.has(component.id));
      const jugements = new Map<string, JugementDUneCouleur>();
      const verdict = (chemin: readonly string[], champ: Champ, token: string, noeud: string): Verdict => {
        const clef = `${cleDe(chemin, champ)}|${token}`;
        const connu = jugements.get(clef);
        if (connu) {
          if (!connu.noeuds.includes(noeud)) connu.noeuds.push(noeud);
          return connu.verdict;
        }
        const rendu = verdictDeLaCouleur({ token, hote: nomDeLHote, dossier: dossierDesComposants, emplacement: cleDe(chemin, champ), affichantes: montrent });
        const jugement: JugementDUneCouleur = { piece: cle, variant: component.id, chemin: [...chemin], champ, token, verdict: rendu, noeuds: [noeud] };
        jugements.set(clef, jugement);
        couleurs.push(jugement);
        return rendu;
      };
      const garder = <T extends VariantColor>(champ: Champ, liste: readonly T[]): T[] => liste.flatMap((couleur) => {
        if (!couleur.nodeIds) return [couleur];
        const gardes = couleur.nodeIds.filter((id) => {
          const chemin = chemins.get(id);
          return !chemin || verdict(chemin, champ, couleur.token, id) !== 'apercu';
        });
        if (gardes.length === couleur.nodeIds.length) return [couleur];
        return gardes.length === 0 ? [] : [{ ...couleur, nodeIds: gardes }];
      });
      const paints = garder('fills', feuille.paints);
      const strokes = garder('strokes', feuille.strokes);
      const intacte = paints.length === feuille.paints.length && strokes.length === feuille.strokes.length
        && paints.every((couleur, rang) => couleur === feuille.paints[rang]) && strokes.every((couleur, rang) => couleur === feuille.strokes[rang]);
      feuilles.set(component, intacte ? feuille : { paints, strokes });
    }
  }
  return { couleurs, feuilles };
}
