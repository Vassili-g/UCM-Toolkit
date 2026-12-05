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
 * Une peinture libre (un SOLID visible sans variable) du maître se juge de la même façon, à son indice dans la pile du champ : son « token »
 * est la signature de sa couleur (`releveDesPeintures`). Une occurrence la remplace quand sa pile porte à cet indice une autre peinture,
 * ou aucune peinture visible. Un champ que l'occurrence n'a pas lu en entier laisse l'emplacement sans verdict. Le contrat ne publie
 * jamais une peinture libre (Q1 de P41) : l'aperçu comme l'anomalie y restent absents, et l'Exporter garde son diagnostic de couleur
 * non transmise.
 *
 * Sans dossier désigné (fichier libre, F17), aucun token n'est du composant et une anomalie ne se distingue pas d'une couleur réelle :
 * seul le remplacement compte, les autres emplacements se publient telles quelles. Une peinture libre n'y reçoit aucun jugement.
 *
 * Une icône posée garde la couleur de son composant, et une occurrence peut la repeindre. Son verdict (`tenues`) suit la même règle, à
 * l'emplacement de l'instance de l'icône, hors de la feuille, de `couleurs` et du contrat.
 *
 * `assemblageDesPieces.ts` appelle ce jugement.
 */
import { aplatir } from './renvoisDesPieces';
import { verdictDeLaCouleur, type VerdictDeCouleur } from '@ucm-kit/core/controles';
import { axesAtteignables } from '@ucm-kit/core/lecteurs/navigateur';
import type { ResultatInterne } from '../analyse/resultat';
import type { PublishedNodePaths } from './extractLayout';
import { couleursTenuesDeLaFeuille, releveDesPeintures, type ReleveDesPeintures, type VariantColor, type VariantStrokeColor, type VariantTokenLeaves } from './extractSlotTokens';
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
  /** Nom nu du token, sans accolades. Pour une peinture libre, la signature de sa couleur (`libre:r,g,b@opacité`). */
  token: string;
  /** Une peinture libre du maître, sans variable : seule elle porte `indice`. */
  enDur?: true;
  /** Rang de la peinture libre dans `fills` ou `strokes` du calque. */
  indice?: number;
  verdict: Verdict;
  /** Les identifiants des calques de la variante qui portent la couleur à ce chemin : Architect les retrouve dans son relevé. */
  noeuds: string[];
};

export type JugementDesCouleurs = {
  couleurs: JugementDUneCouleur[];
  /**
   * Les couleurs qu'une dépendance garde de son composant (une icône posée garde la sienne), jugées à l'emplacement de l'instance de la
   * dépendance par le même `verdictDeLaCouleur`. Le contrat ne les publie pas, et `couleurs` ne les contient pas : leur `token` est
   * l'identifiant Figma de la variable, que personne ne résout. Un verdict `apercu` dit que chaque occurrence repeint l'icône.
   */
  tenues: JugementDUneCouleur[];
  /** Les feuilles des variantes de chaque pièce citée, sans les couleurs d'aperçu. Une variante intacte garde sa feuille d'origine. */
  feuilles: Map<ComponentNode, VariantTokenLeaves>;
  /** Les calques dont chaque peinture libre est jugée d'aperçu, `nodeId|champ` : leur perte de couleur non transmise ne se publie pas. */
  apercusEnDur: Set<string>;
  /** Les occurrences de pièce de l'hôte, avec ce que chacune repeint : Architect en tire le contraste de toutes les variantes de la pièce. */
  occurrences: OccurrenceJugee[];
  /** Le chemin publié de chaque calque, par variante des pièces citées (`nodeId` de la variante) : il relie un repeint au calque du maître. */
  cheminsParVariante: Map<string, PublishedNodePaths>;
};

/** Un emplacement de peinture d'un calque publié : le chemin, le champ et le rang dans la pile du champ. */
export type EmplacementDePeinture = { chemin: string[]; champ: Champ; indice: number };

/**
 * Une occurrence de pièce et ce qu'elle repeint (P41, lot 3.4). `signature` est celle de `releveDesPeintures` : `lie:<id de la variable>@opacité`,
 * `libre:r,g,b@opacité`, `type:<type>`, ou `retiree` pour une peinture que l'occurrence a retirée ou masquée. Seuls les emplacements où la
 * peinture de l'occurrence diffère de celle de la variante qu'elle cite s'y trouvent ; la convention d'UCM les étend à toutes ses `atteintes`.
 */
export type OccurrenceJugee = {
  /** Clé de l'entrée de `pieces`. */
  piece: string;
  /** Identifiant de l'instance posée. */
  instance: string;
  /** `nodeId` de la variante que l'instance cite. */
  variant: string;
  /** Les `nodeId` des variantes que l'occurrence peut montrer, celle qu'elle cite comprise. */
  atteintes: string[];
  repeints: Array<EmplacementDePeinture & { signature: string }>;
  /** Les emplacements dont l'occurrence n'a pas lu le champ en entier. */
  incertains: EmplacementDePeinture[];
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

const cleDeLaPeinture = (chemin: readonly string[], champ: Champ, indice: number): string => `${cleDe(chemin, champ)}|${indice}|libre`;

/** Les peintures d'une feuille par emplacement : la signature de chaque peinture visible, et les champs que la lecture a rendus en entier. */
function pilesDe(releve: ReleveDesPeintures, chemins: PublishedNodePaths): { piles: Map<string, string>; lus: Set<string> } {
  const piles = new Map<string, string>();
  const lus = new Set<string>();
  for (const cle of releve.lus) {
    const [id, champ] = cle.split('|');
    const chemin = chemins.get(id);
    if (chemin) lus.add(cleDe(chemin, champ as Champ));
  }
  for (const { nodeId, champ, indice, visible, signature } of releve.peintures) {
    const chemin = chemins.get(nodeId);
    if (chemin) piles.set(cleDeLaPeinture(chemin, champ, indice), visible ? signature : RETIREE);
  }
  return { piles, lus };
}

/** La peinture que l'occurrence a retirée ou masquée : distincte d'un champ qu'elle n'a pas lu. */
const RETIREE = 'retiree';

const memeEnsemble = (gauche: ReadonlySet<string>, droite: ReadonlySet<string>): boolean => gauche.size === droite.size && [...gauche].every((token) => droite.has(token));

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
  /** Les emplacements de peinture libre dont l'occurrence n'a pas lu le champ : aucun verdict ne se prouve. */
  incertains: ReadonlySet<string>;
  /** Les peintures que l'occurrence pose à un emplacement indexé (`cleDeLaPeinture`) : la signature, ou `RETIREE`. */
  poses: ReadonlyMap<string, string>;
};

/** L'emplacement qu'une clé de `cleDeLaPeinture` désigne. */
function emplacementDeLaCle(cle: string): EmplacementDePeinture {
  const sansSuffixe = cle.slice(0, -'|libre'.length);
  const rangDeLIndice = sansSuffixe.lastIndexOf('|');
  const jusquAuChamp = sansSuffixe.slice(0, rangDeLIndice);
  const rangDuChamp = jusquAuChamp.lastIndexOf('|');
  return { chemin: JSON.parse(jusquAuChamp.slice(0, rangDuChamp)) as string[], champ: jusquAuChamp.slice(rangDuChamp + 1) as Champ, indice: Number(sansSuffixe.slice(rangDeLIndice + 1)) };
}

function jugerUneOccurrence(occurrence: Occurrence): Jugee {
  const { renvoi, cible } = occurrence;
  const { matrix, extracted } = cible.pourLaPublication;
  const citee = matrix.variants.find(({ component }) => component.id === renvoi.variant)?.component;
  const maitre = citee ? emplacementsDe(extracted.vuesParVariant.get(citee)?.feuille ?? { paints: [], strokes: [] }, extracted.cheminsParVariant.get(citee) ?? new Map()) : new Map();
  const posee = emplacementsDe(renvoi.feuille, renvoi.chemins);
  const repeints = new Map<string, ReadonlySet<string>>();
  for (const cle of new Set([...maitre.keys(), ...posee.keys()])) {
    const pose = posee.get(cle) ?? new Set<string>();
    if (!memeEnsemble(maitre.get(cle) ?? new Set(), pose)) repeints.set(cle, pose);
  }
  const incertains = new Set<string>();
  const poses = new Map<string, string>();
  const feuilleDuMaitre = citee ? extracted.vuesParVariant.get(citee)?.feuille : undefined;
  if (feuilleDuMaitre) {
    const cheminsDuMaitre = extracted.cheminsParVariant.get(citee as ComponentNode) ?? new Map();
    const duMaitre = pilesDe(releveDesPeintures(feuilleDuMaitre), cheminsDuMaitre);
    const dePose = pilesDe(releveDesPeintures(renvoi.feuille), renvoi.chemins);
    for (const cle of new Set([...duMaitre.piles.keys(), ...dePose.piles.keys()])) {
      const champ = cle.split('|').slice(0, -2).join('|');
      if (!dePose.lus.has(champ)) { incertains.add(cle); continue; }
      const pose = dePose.piles.get(cle) ?? RETIREE;
      if ((duMaitre.piles.get(cle) ?? RETIREE) !== pose) { repeints.set(cle, new Set([pose])); poses.set(cle, pose); }
    }
  }
  return { occurrence, atteintes: variantesAtteintes(occurrence), repeints, incertains, poses };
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
  const tenues: JugementDUneCouleur[] = [];
  const feuilles = new Map<ComponentNode, VariantTokenLeaves>();
  const peintures = new Map<string, { libres: number; apercus: number }>();
  for (const [piece, jugees] of parCible) {
    const { matrix, extracted } = piece.pourLaPublication;
    const cle = cles.get(piece) as string;
    for (const { component } of matrix.variants) {
      const feuille = extracted.vuesParVariant.get(component)?.feuille;
      const chemins = extracted.cheminsParVariant.get(component);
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
      if (dossierDesComposants !== undefined) {
        const relevee = pilesDe(releveDesPeintures(feuille), chemins);
        const libres = releveDesPeintures(feuille).peintures.filter(({ libre }) => libre);
        for (const { nodeId, champ, indice, signature } of libres) {
          const chemin = chemins.get(nodeId);
          if (!chemin || !relevee.lus.has(cleDe(chemin, champ))) continue;
          const emplacement = cleDeLaPeinture(chemin, champ, indice);
          const calque = peintures.get(`${nodeId}|${champ}`) ?? { libres: 0, apercus: 0 };
          peintures.set(`${nodeId}|${champ}`, calque);
          calque.libres += 1;
          if (montrent.some(({ incertains }) => incertains.has(emplacement))) continue;
          const clef = `${emplacement}|${signature}`;
          const connu = jugements.get(clef);
          if (connu) { if (!connu.noeuds.includes(nodeId)) connu.noeuds.push(nodeId); if (connu.verdict === 'apercu') calque.apercus += 1; continue; }
          const rendu = verdictDeLaCouleur({ token: signature, hote: nomDeLHote, dossier: dossierDesComposants, emplacement, affichantes: montrent });
          const jugement: JugementDUneCouleur = { piece: cle, variant: component.id, chemin: [...chemin], champ, token: signature, enDur: true, indice, verdict: rendu, noeuds: [nodeId] };
          jugements.set(clef, jugement);
          couleurs.push(jugement);
          if (rendu === 'apercu') calque.apercus += 1;
        }
      }
      for (const { variable, nodeIds } of couleursTenuesDeLaFeuille(feuille)) {
        for (const id of nodeIds) {
          const chemin = chemins.get(id);
          if (!chemin) continue;
          const connu = tenues.find((jugement) => jugement.variant === component.id && jugement.token === variable && jugement.champ === 'fills' && JSON.stringify(jugement.chemin) === JSON.stringify(chemin));
          if (connu) { if (!connu.noeuds.includes(id)) connu.noeuds.push(id); continue; }
          const rendu = verdictDeLaCouleur({ token: variable, hote: nomDeLHote, dossier: dossierDesComposants, emplacement: cleDe(chemin, 'fills'), affichantes: montrent });
          tenues.push({ piece: cle, variant: component.id, chemin: [...chemin], champ: 'fills', token: variable, verdict: rendu, noeuds: [id] });
        }
      }
      const paints = garder('fills', feuille.paints);
      const strokes = garder('strokes', feuille.strokes);
      const intacte = paints.length === feuille.paints.length && strokes.length === feuille.strokes.length
        && paints.every((couleur, rang) => couleur === feuille.paints[rang]) && strokes.every((couleur, rang) => couleur === feuille.strokes[rang]);
      feuilles.set(component, intacte ? feuille : { paints, strokes });
    }
  }
  const apercusEnDur = new Set([...peintures].filter(([, { libres, apercus }]) => libres === apercus).map(([cle]) => cle));
  const occurrencesJugees: OccurrenceJugee[] = [...parCible.values()].flat().map(({ occurrence, atteintes, incertains, poses }) => ({
    piece: occurrence.renvoi.piece, instance: occurrence.renvoi.nodeId, variant: occurrence.renvoi.variant, atteintes: [...atteintes],
    repeints: [...poses].map(([cle, signature]) => ({ ...emplacementDeLaCle(cle), signature })),
    incertains: [...incertains].map(emplacementDeLaCle),
  }));
  const cheminsParVariante = new Map<string, PublishedNodePaths>();
  for (const piece of parCible.keys()) {
    for (const { component } of piece.pourLaPublication.matrix.variants) {
      const chemins = piece.pourLaPublication.extracted.cheminsParVariant.get(component);
      if (chemins) cheminsParVariante.set(component.id, chemins);
    }
  }
  return { couleurs, tenues, feuilles, apercusEnDur, occurrences: occurrencesJugees, cheminsParVariante };
}
