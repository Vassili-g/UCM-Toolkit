/**
 * Les couleurs qu'un composant peint dans une instance de pièce ou de dépendance (P22, 8.3 ; forme 15.0, §2.8, D3 ; F20).
 *
 * Le relevé d'Architect apparie chaque calque de l'instance à son calque dans le maître du composant placé, après échange de glyphe
 * (`correspondancesDeLaDependance` du socle), et garde les emplacements que `peintureDInstanceChangee` juge changés. Le kit juge ensuite
 * la peinture posée : en dur, ou liée hors des tokens du composant hôte, elle reçoit un constat C88 ; liée à un token de l'hôte, non.
 * Une peinture inchangée ne reçoit rien, sauf dans une icône certaine, qui prend un token de l'hôte (règle Q-M, P38), sinon C92. Le relevé
 * garde aussi les emplacements d'un tracé d'icône sous une pièce posée (P41, décision 8), avec le nom du composant de l'icône (`icone`) : le
 * layer est alors l'instance de la pièce, non l'icône, et le tracé reçoit C92 comme une icône posée dans le variant. Le glyphe
 * échangé se compare à un maître peint en noir libre : le tracé qui garde le token du composant de l'icône (`instanceDe.nom` de l'icône posée
 * dans le variant, `icone` de l'emplacement sous une pièce ; le nom du jeu) est changé pour le relevé, mais reçoit C92 comme avec le glyphe par défaut, à
 * l'une et l'autre profondeur. Le token d'un autre composant reste un C88. Un C92, avec ou sans correction, retire le C66 `couleur-sans-variable` du même tracé (12.17, `sansLesConstatsDesIconesCorrigees`).
 *
 * Un C88 ou un C92 dont la peinture est liée à un token est `gardable` : le contrat publie ce token comme une couleur réelle (la feuille de
 * l'occurrence, `renvoisDesPieces.ts`), donc le designer peut dire qu'il le garde. Une peinture en dur n'entre jamais dans le contrat : pas de geste.
 *
 * Une couleur liée que C80, C19 ou C20 jugent déjà sur la surcharge de l'instance ne reçoit pas de second constat. Sans dossier désigné
 * (F17), aucun constat, sauf en structure libre (P46, 5.15-F2) : une ligne que le designer a répondue « Couleur de {composant} » (icône : nom du
 * layer ; pièce : nom du composant placé, `cleDeLaPiecePlacee`) se juge alors, avec les tokens du composant analysé (`tokensDuComposant`) pour
 * seuls tokens attendus. Une ligne à « Sa couleur » ou sans réponse ne donne rien. Le token proposé est celui du composant qui porte la
 * couleur du texte du variant (`proposeurLibreDuTokenDeLHote`) ; ces constats ne sont jamais `gardable`, la réponse « Sa couleur » remplace Garder.
 *
 * Avec un catalogue, chaque C92 reçoit le token de l'hôte du variant (P41, décision 9) : une correction de liaison quand un seul token
 * convient, sinon une question. Les candidats sont ceux de `candidatsDeCouleur` (rôle, valeurs d'axe, élément). Le rôle `icon` passe
 * avant `foreground`. Un `foreground` ne se corrige que si chaque texte visible de la même occurrence l'emploie aussi : une icône qui prend
 * un token que le texte voisin n'a pas changerait la relation entre eux, et le designer choisit. L'occurrence d'un tracé sous une pièce
 * posée est cette instance (les calques lus sous elle, `dansInstances`) ; celle d'une icône posée dans le variant est le variant.
 *
 * Le calque peint est un fait du constat (`faits.surcharge`) : Sélectionner vise le tracé, non l'instance. Les verdicts de l'hôte (`apercus`)
 * font taire le C92 d'une peinture d'icône que chaque occurrence repeint (D2), à l'adresse du calque peint, du champ et de l'indice : le
 * maître de la pièce garde la couleur d'aperçu de l'icône, que l'hôte n'affiche jamais. La réponse du designer à une question C92 se construit avec `emplacementDUnC92` et `correctionDeCouleurDIcone`,
 * comme la proposition.
 */
import { joinTokenPath } from '../format/chemins-de-tokens.js';
import type { SorteDImbrique } from '../referentiel/composition.js';
import type { CatalogueDeReference, VariableDuCatalogue } from './catalogue.js';
import type { Constat, Correction, Question } from './constat.js';
import { estUneIconeCertaine, estUnTraceDeLIcone } from '../referentiel/layers.js';
import { combinaisonDesModesParDefaut, combinaisonDuLayer, couleurDeLiaison } from './accessibilite.js';
import { couleursDeLaPieceSansHote, proprietaireDesTokens, type ContexteDHote } from './contexteDHote.js';
import { candidatsDeCouleur } from './corrections.js';
import { estDansLeDossier, type CouleurDePieceJugee } from './couleursDesPieces.js';
import { cleDeLaPiecePlacee } from './fonctionDuComposant.js';
import { memeCouleur as memeCouleurResolue } from './gardeDuDessin.js';
import { axesDuReleve, candidatsLibresParEtapes, estDuComposant, estUnTokenDuComposantHote, tenueParLaDependance, tokensDuComposant } from './nommage.js';
import {
  couleurAGarder, layersVisiblesDuVariant, peintureVisible, type LayerLu, type LiaisonLue, type PeintureDInstance, type PeintureEtLiaison, type PeintureLue, type ReleveDeComposant, type VariantLu,
} from './releve.js';

/** Une instance de pièce ou de dépendance voit ses couleurs comparées au maître du composant placé ; un détail garde les siennes sans que l'hôte en réponde. */
export function instanceAComparerAuMaitre(sorte: SorteDImbrique | undefined): boolean {
  return sorte === 'dependance' || sorte === 'piece-interne';
}

/** Une pièce posée : ses tracés d'icône gardent leur peinture inchangée dans le relevé, et reçoivent C92 (P41, décision 8). Une dépendance garde ses couleurs. */
function instanceEstUnePieceInterne(sorte: SorteDImbrique | undefined): boolean {
  return sorte === 'piece-interne';
}

const memeCouleur = (gauche: PeintureLue, droite: PeintureLue): boolean =>
  gauche.type === droite.type && peintureVisible(gauche) === peintureVisible(droite) && gauche.opacite === droite.opacite
  && gauche.couleur?.r === droite.couleur?.r && gauche.couleur?.g === droite.couleur?.g && gauche.couleur?.b === droite.couleur?.b && gauche.couleur?.a === droite.couleur?.a;

/**
 * Vrai quand l'hôte a changé cette peinture de l'instance. Une peinture que le designer ne voit pas, qui n'est pas unie ou dont la liaison ne
 * se lit pas ne prouve rien. Une liaison pareille des deux côtés ne change pas, même si sa couleur résolue diffère par mode. Une liaison
 * retirée ou posée se prouve à couleur égale. Deux peintures libres de même couleur ne prouvent pas que l'hôte a peint.
 */
export function peintureDInstanceChangee(posee: PeintureEtLiaison, attendue: PeintureEtLiaison | null): boolean {
  if (posee.peinture.type !== 'SOLID' || !peintureVisible(posee.peinture)) return false;
  if (posee.liaison?.illisible || attendue?.liaison?.illisible) return false;
  if (posee.liaison && attendue?.liaison) return posee.liaison.variable.id !== attendue.liaison.variable.id;
  if (posee.liaison || attendue?.liaison) return true;
  return attendue === null || !memeCouleur(posee.peinture, attendue.peinture);
}

/**
 * L'état d'un emplacement : `changee` quand `peintureDInstanceChangee` le dit ; `inchangee` quand la peinture posée est unie, visible et à
 * liaison lisible sans être changée ; `inconnue` sinon (peinture masquée, non unie, liaison illisible).
 */
export function etatDeLaPeintureDInstance(posee: PeintureEtLiaison, attendue: PeintureEtLiaison | null): 'changee' | 'inchangee' | 'inconnue' {
  if (peintureDInstanceChangee(posee, attendue)) return 'changee';
  if (posee.peinture.type !== 'SOLID' || !peintureVisible(posee.peinture) || posee.liaison?.illisible || attendue?.liaison?.illisible) return 'inconnue';
  return 'inchangee';
}

/**
 * Les peintures qu'un champ d'un calque doit tenir dans une instance de dépendance (P22, 12.15). Un glyphe échangé se compare d'abord au maître de son
 * nouveau composant (`attendues`), peint sans variable. Mais quand chaque peinture liée du calque porte, au même indice, la variable que le maître de la
 * dépendance pose à cet emplacement (`origines`, le calque du glyphe qu'il remplace), la dépendance tient cette liaison : le champ se compare à ses
 * peintures. Une peinture libre, ou liée à une autre variable, laisse la comparaison au maître du nouveau glyphe. Sans `origines`, rien ne change.
 */
export function peinturesAttenduesDeLaDependance(
  posees: readonly PeintureEtLiaison[], attendues: readonly PeintureEtLiaison[], origines: readonly PeintureEtLiaison[] | null,
): readonly PeintureEtLiaison[] {
  if (origines === null) return attendues;
  const liees = posees.filter(({ liaison }) => liaison && !liaison.illisible);
  if (liees.length === 0) return attendues;
  const tenues = liees.every(({ peinture, liaison }) => origines.some((origine) => origine.peinture.indice === peinture.indice
    && origine.liaison && !origine.liaison.illisible && origine.liaison.variable.id === liaison?.variable.id));
  return tenues ? origines : attendues;
}

/**
 * Sous une pièce posée, le relevé garde le tracé d'une icône, changé ou non, avec le nom du composant de l'icône : le kit le juge comme
 * une icône. Un relevé sans ce nom ne garde que l'emplacement inchangé. Une dépendance qui n'est pas une icône garde ses couleurs.
 */
function estUnTraceSousUnePiece(layer: LayerLu, emplacement: PeintureDInstance): boolean {
  return !estUneIconeCertaine(layer) && instanceEstUnePieceInterne(layer.sorte) && (emplacement.inchangee === true || emplacement.icone !== undefined)
    && estUnTraceDeLIcone(emplacement.calque, true);
}

/**
 * Vrai quand l'emplacement d'une instance appartient à une icône : le layer est une icône certaine, ou le calque est le tracé d'une icône
 * posée dans une pièce. C88 et C92 le jugent, jamais C87 : un tracé d'icône ne reçoit pas deux cartes pour la même peinture.
 */
export function emplacementDUneIcone(layer: LayerLu, emplacement: PeintureDInstance): boolean {
  return estUneIconeCertaine(layer) || estUnTraceSousUnePiece(layer, emplacement);
}

/**
 * Une surcharge liée que `couche.ts` et `mapping.ts` jugent déjà : même calque, même champ, même indice. Une liaison que
 * `tenueParLaDependance` attribue à la dépendance (glyphe échangé, tracé qui garde le token de l'icône) est ignorée par ces contrôles :
 * personne ne la juge, C92 la reprend.
 */
function dejaJugee(layer: LayerLu, { calque, champ, indice }: PeintureDInstance): boolean {
  return layer.liaisons.some((liaison) => (liaison.surcharge?.id ?? layer.id) === calque.id && liaison.champ === champ && liaison.indice === indice
    && !tenueParLaDependance(layer, liaison, liaison.variable.nom));
}

/**
 * Les constats C88 d'un relevé, et C92 pour une icône certaine qui garde la couleur de son maître : un par variant, layer d'instance, calque peint, champ et indice. Le propriétaire des tokens est l'hôte, pour
 * les layers de ses variants comme pour ceux de ses pièces. Une pièce n'a pas de variant dans le constat, comme C87.
 *
 * Un relevé de pièce interne analysée seule n'a pas de propriétaire : sans contexte d'hôte établi, aucun constat. Avec lui, le
 * propriétaire est l'hôte du contexte, non le nom de la pièce (P41, lot 2.2).
 *
 * `verdicts` sont ceux que le jugement de l'hôte rend pour les variantes de pièce : une peinture qu'une icône tient de son composant, liée ou
 * libre, avec un verdict `apercu` à l'adresse du calque peint (calque, champ, indice), est repeinte par chaque occurrence, et son C92 se tait.
 */
export function constatsDesCouleursDInstance(
  releve: ReleveDeComposant, dossier: string | undefined, hote?: ContexteDHote, catalogue?: CatalogueDeReference, verdicts: readonly CouleurDePieceJugee[] = [],
): Constat[] {
  const reponses = dossier === undefined && catalogue?.architecture === 'libre' ? catalogue.fonctionDuComposant?.couleursDesPieces : undefined;
  const libre = reponses !== undefined && Object.values(reponses).includes('composant');
  if ((dossier === undefined && !libre) || couleursDeLaPieceSansHote(releve, hote)) return [];
  const proprietaire = proprietaireDesTokens(releve, hote);
  // En structure libre, les tokens du composant sont ceux que la Configuration lui donne ; un token de l'icône est du composant qu'elle place.
  const clesDeLHote = libre ? new Set(tokensDuComposant(releve.jeu.nom === proprietaire ? releve : { ...releve, jeu: { ...releve.jeu, nom: proprietaire } }, catalogue!, { types: ['COLOR'] }).map(({ variable }) => variable.cle)) : undefined;
  const proposeur = catalogue ? (libre ? proposeurLibreDuTokenDeLHote(releve, proprietaire, catalogue) : proposeurDuTokenDeLHote(releve, proprietaire, catalogue)) : undefined;
  // Un aperçu se désigne par le calque peint, le champ et l'indice : un autre tracé de la même icône, ou une autre peinture du même calque, garde son C92.
  const apercus = new Set(verdicts.flatMap(({ verdict, variant, noeuds, champ, indice }) => (verdict === 'apercu' && indice !== undefined ? noeuds.map((noeud) => JSON.stringify([variant, noeud, champ, indice])) : [])));
  const constats: Constat[] = [];
  const juger = (variant: VariantDeLHote, piece: string | null): void => {
    for (const layer of variant.layers ?? []) {
      for (const emplacement of layer.peinturesDInstance ?? []) {
        const changee = peintureDInstanceChangee(emplacement.posee, emplacement.attendue);
        const icone = estUneIconeCertaine(layer);
        const traceSousUnePiece = estUnTraceSousUnePiece(layer, emplacement);
        const composantDeLIcone = icone ? layer.instanceDe?.nom : traceSousUnePiece ? emplacement.icone : undefined;
        if (!changee && !(emplacement.inchangee && (icone || traceSousUnePiece))) continue;
        // Une pièce posée dans le maître d'une pièce (`piece`) répond par le nom de la pièce, une icône ou une pièce de l'hôte par sa ligne.
        if (libre && reponses![piece ?? cleDeLaPiecePlacee(layer) ?? ''] !== 'composant') continue;
        const { liaison } = emplacement.posee;
        const token = liaison ? joinTokenPath(liaison.variable.collection, liaison.variable.nom) : null;
        const duComposant = (nom: string): boolean => (libre ? estDuComposant(liaison!.variable.nom, nom) || estDuComposant(liaison!.variable.nom, nom.split('/')[0]) : estUnTokenDuComposantHote(token!, nom, dossier));
        if (token !== null && ((libre ? clesDeLHote!.has(liaison!.variable.cle) : estUnTokenDuComposantHote(token, proprietaire, dossier)) || dejaJugee(layer, emplacement))) continue;
        const code = changee && !(token !== null && composantDeLIcone !== undefined && duComposant(composantDeLIcone)) ? 'C88' : 'C92';
        if (code === 'C92' && apercus.has(JSON.stringify([variant.id, emplacement.calque.id, emplacement.champ, emplacement.indice]))) continue;
        const origine = token === null ? 'en-dur' : dossier !== undefined && estDansLeDossier(token, dossier) ? 'autre-composant' : 'hors-composant';
        const id = identifiantDeLEmplacement(code, variant, layer, emplacement);
        constats.push({
          id,
          code, type: 'corriger', famille: 'liaisons', variants: piece === null ? [variant.id] : [], layers: [layer.id],
          faits: {
            ...(piece === null ? {} : { piece }), hote: proprietaire, variante: variant.nom, instance: layer.nom,
            ...(layer.instanceDe ? { composant: layer.instanceDe.nom } : {}), ...(traceSousUnePiece ? { sousInstance: 1, ...(composantDeLIcone === undefined ? {} : { icone: composantDeLIcone }) } : {}),
            calque: emplacement.calque.nom, champ: emplacement.champ, indice: emplacement.indice, origine, ...(token === null ? {} : { token }),
            ...(code === 'C92' ? { surcharge: emplacement.calque.id } : {}),
            ...(libre ? { declaree: 1 } : {}),
          },
          ...(token === null || libre ? {} : { gardable: true as const }),
          ...(proposeur && (code === 'C92' || libre) ? uniquementLaCorrection(proposeur(id, variant, layer, emplacement, piece), code === 'C92') : {}),
        });
      }
    }
  };
  for (const variant of releve.variants) juger(variant, null);
  for (const piece of releve.wrappers ?? []) for (const variant of piece.variants) juger(variant, piece.nom);
  return constats;
}

/**
 * Retire le C66 `couleur-hors-premier-plan` dont chaque layer porte un C92 avec correction : la liaison de C92 remplace la couleur que
 * C66 signale. Un C66 `couleur-hors-premier-plan` dont un layer n'a pas de C92 corrigeable reste entier (F4 : la question de C92 ne le retire pas).
 *
 * Retire le C66 `couleur-sans-variable` dont chaque layer porte un C92, avec ou sans correction (12.17) : C92 juge la peinture de l'icône
 * posée, et le tracé n'a qu'une carte. Un C66 dont un layer n'a pas de C92 reste entier.
 *
 * Retire le C49 d'une icône dont chaque layer porte un C92 avec correction (R-3). La couleur que le C49 mesure est celle de l'aperçu de
 * l'icône, que la liaison de C92 remplace par le premier plan de l'hôte : après Appliquer, la relecture mesure ce premier plan et rend un
 * C49 s'il échoue encore. Un C49 dont un layer n'a pas de C92 corrigeable garde tous ses layers, parce que son rapport est le pire du groupe.
 */
export function sansLesConstatsDesIconesCorrigees(constats: readonly Constat[]): Constat[] {
  const corriges = new Set(constats.flatMap((constat) => (constat.code === 'C92' && constat.correction && typeof constat.faits.surcharge === 'string' ? [constat.faits.surcharge] : [])));
  const layersCorriges = new Set(constats.flatMap((constat) => (constat.code === 'C92' && constat.correction ? constat.layers : [])));
  const layersJuges = new Set(constats.flatMap((constat) => (constat.code === 'C92' ? constat.layers : [])));
  if (corriges.size === 0 && layersJuges.size === 0) return [...constats];
  const couvert = (constat: Constat, ensemble: ReadonlySet<string>): boolean => constat.layers.length > 0 && constat.layers.every((layer) => ensemble.has(layer));
  return constats.filter((constat) => !(
    (constat.code === 'C49' && constat.faits.usage === 'icone' && couvert(constat, corriges))
    || (constat.code === 'C66' && constat.faits.motif === 'couleur-sans-variable' && couvert(constat, layersJuges))
    || (constat.code === 'C66' && constat.faits.motif === 'couleur-hors-premier-plan' && couvert(constat, layersCorriges))));
}

/** C88 n'a pas de réponse à une question de token : seule sa correction exacte reste. C92 garde l'une ou l'autre. */
const uniquementLaCorrection = (proposition: { correction: Correction } | { question: Question } | Record<string, never>, avecQuestion: boolean): { correction: Correction } | { question: Question } | Record<string, never> =>
  'question' in proposition && !avecQuestion ? {} : proposition;

/** Un variant de l'hôte ou d'une de ses pièces : ce que le jugement et la recherche du token lisent. */
type VariantDeLHote = VariantLu | NonNullable<ReleveDeComposant['wrappers']>[number]['variants'][number];

const identifiantDeLEmplacement = (code: 'C88' | 'C92', variant: VariantDeLHote, layer: LayerLu, emplacement: PeintureDInstance): string =>
  `${code}:${variant.id}:${layer.id}:${emplacement.calque.id}:${emplacement.champ}:${emplacement.indice}`;

/** Le variant, le layer et l'emplacement qu'un C92 juge. */
export interface EmplacementDeC92 {
  readonly variant: VariantDeLHote;
  readonly layer: LayerLu;
  readonly emplacement: PeintureDInstance;
}

/**
 * L'emplacement que C92 juge, retrouvé dans le relevé par l'identifiant du constat, y compris pour le maître d'une pièce (variants vides
 * dans le constat). `undefined` pour un autre code, ou quand le relevé ne porte plus l'emplacement.
 */
export function emplacementDUnC92(releve: ReleveDeComposant, constat: Pick<Constat, 'id' | 'code'>): EmplacementDeC92 | undefined {
  if (constat.code !== 'C92') return undefined;
  const variants: VariantDeLHote[] = [...releve.variants, ...(releve.wrappers ?? []).flatMap((piece) => piece.variants)];
  for (const variant of variants) {
    for (const layer of variant.layers ?? []) {
      for (const emplacement of layer.peinturesDInstance ?? []) {
        if (identifiantDeLEmplacement('C92', variant, layer, emplacement) === constat.id) return { variant, layer, emplacement };
      }
    }
  }
  return undefined;
}

/**
 * La correction de C92 qui lie le tracé de l'icône à `apres` : le calque peint par son identifiant Figma (la chaîne des instances), le champ,
 * l'indice, la variable encore liée (`cible.variable`, `avant`) et les valeurs d'axe du variant. La proposition du kit et la réponse du
 * designer à la question la construisent ici ; seule leur `regle` diffère.
 */
export function correctionDeCouleurDIcone({ variant, emplacement }: EmplacementDeC92, id: string, apres: { readonly cle: string; readonly nom: string }, regle: string): Correction {
  const { liaison } = emplacement.posee;
  const avant = liaison ? liaison.variable.nom : null;
  return {
    id, sorte: 'liaison',
    cible: { layer: emplacement.calque.id, champ: emplacement.champ, indice: emplacement.indice, ...(liaison ? { variable: liaison.variable.cle } : {}) },
    avant, apres: { cle: apres.cle, nom: apres.nom },
    aRelire: { ...(liaison ? {} : couleurAGarder(emplacement.posee.peinture)), axes: { ...variant.valeurs }, regle, avant },
  };
}

/** Les rôles de token que C92 propose, dans l'ordre : la couleur de l'icône d'abord, la couleur de premier plan sinon. */
const ROLES_PROPOSES = ['icon', 'foreground'] as const;

const epuiser = <T>(calcul: Generator<void, T>): T => {
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
};

/** Un token de `components` que la correction peut lier : présent, ou connu du catalogue sans que ses valeurs soient chargées (la liaison se fait par clé). */
const proposable = (variable: VariableDuCatalogue): boolean => variable.etat === 'presente' || variable.etat === 'non-chargee';

/** Vrai quand chaque peinture visible du texte, sur le calque ou sur une plage, est liée à ce token. Une liaison illisible ne prouve rien. */
function texteSuitLeToken(texte: LayerLu, candidat: VariableDuCatalogue): boolean {
  const suit = (peintures: readonly PeintureLue[], liaisons: readonly LiaisonLue[], surPlage: boolean): boolean => peintures
    .filter((peinture) => peinture.champ === 'fills' && peintureVisible(peinture))
    .every((peinture) => liaisons.some((liaison) => !liaison.surcharge && !liaison.illisible && liaison.champ === 'fills' && liaison.indice === peinture.indice
      && (surPlage || liaison.plage === undefined) && liaison.variable.cle === candidat.cle));
  return suit(texte.peintures, texte.liaisons, false) && (texte.texte?.plages ?? []).every((plage) => suit(plage.peintures, plage.liaisons, true));
}

/** Les textes des calques lus sous une instance : ceux dont la chaîne de parents mène au layer de l'instance. Un calque dont le parent manque n'en descend pas. */
function textesSousLInstance(calques: readonly LayerLu[], instance: string): LayerLu[] {
  const parId = new Map(calques.map((calque) => [calque.id, calque]));
  const descend = (calque: LayerLu): boolean => {
    const vus = new Set<string>();
    for (let courant: LayerLu | undefined = calque; courant && !vus.has(courant.id); courant = courant.parent === null ? undefined : parId.get(courant.parent)) {
      if (courant.parent === instance) return true;
      vus.add(courant.id);
    }
    return false;
  };
  return calques.filter((calque) => calque.type === 'TEXT' && calque.visible && descend(calque));
}

/**
 * Les textes visibles de l'occurrence d'une icône, mémorisés. `sousInstance` : l'identifiant du layer de la pièce posée qui porte le tracé,
 * dont les textes sont les calques lus sous elle ; `null` pour une icône posée dans le variant, dont les textes sont ceux des layers du variant.
 */
function lecteurDesTextes() {
  const textesParOccurrence = new Map<string, LayerLu[]>();
  return (variant: VariantDeLHote, piece: string | null, sousInstance: string | null): LayerLu[] => {
    const cle = `${piece ?? ''}\u0000${variant.id}\u0000${sousInstance ?? ''}`;
    let textes = textesParOccurrence.get(cle);
    if (!textes) {
      textes = sousInstance === null
        ? layersVisiblesDuVariant({ ...variant, layers: variant.layers ?? [], modesEffectifs: variant.modesEffectifs ?? {} }).filter((layer) => layer.type === 'TEXT')
        : textesSousLInstance(variant.dansInstances ?? [], sousInstance);
      textesParOccurrence.set(cle, textes);
    }
    return textes;
  };
}

/** Les peintures unies visibles d'un texte, sur le calque ou sur ses plages. */
function peinturesDuTexte(texte: LayerLu): PeintureLue[] {
  const pleines = (peintures: readonly PeintureLue[]): PeintureLue[] => peintures.filter((peinture) => peinture.champ === 'fills' && peinture.type === 'SOLID' && peintureVisible(peinture) && peinture.couleur !== undefined);
  return [...pleines(texte.peintures), ...(texte.texte?.plages ?? []).flatMap((plage) => pleines(plage.peintures))];
}

/**
 * En structure libre, le token que C92 ou C88 propose pour une icône ou une pièce répondue « Couleur de {composant} » (P46, 5.15-F2) : un token
 * de couleur du composant que le variant admet (`candidatsLibresParEtapes`) et dont la couleur, lue dans les modes du texte, est celle d'un texte
 * visible de l'occurrence. Un seul candidat donne la correction ; plusieurs, une question ; aucun, ni l'une ni l'autre. Sans texte visible, aucun
 * candidat : la couleur du texte est le seul repère que le designer a donné.
 */
function proposeurLibreDuTokenDeLHote(releve: ReleveDeComposant, proprietaire: string, catalogue: CatalogueDeReference) {
  const deLHote: ReleveDeComposant = proprietaire === releve.jeu.nom ? releve : { ...releve, jeu: { ...releve.jeu, nom: proprietaire } };
  const tokens = tokensDuComposant(deLHote, catalogue, { types: ['COLOR'] });
  const textesDe = lecteurDesTextes();
  return (id: string, variant: VariantDeLHote, layer: LayerLu, emplacement: PeintureDInstance, piece: string | null): { correction: Correction } | { question: Question } | Record<string, never> => {
    const lu: VariantLu = { ...variant, layers: variant.layers ?? [], modesEffectifs: variant.modesEffectifs ?? {} } as VariantLu;
    // Le texte qui sert de repère est celui du variant ; seul le tracé d'une icône sous une pièce posée prend celui de cette pièce, comme C92 en structure UCM.
    const textes = textesDe(variant, piece, estUnTraceSousUnePiece(layer, emplacement) ? layer.id : null);
    const candidats = epuiser(candidatsLibresParEtapes(tokens, 'COLOR', variant)).map(({ variable }) => variable).filter((variable) => {
      if (variable.etat !== 'presente') return false;
      return textes.some((texte) => {
        const couleur = couleurDeLiaison(catalogue, lu, combinaisonDuLayer(lu, texte, combinaisonDesModesParDefaut(catalogue), catalogue), variable.cle);
        return couleur !== 'mode-illisible' && peinturesDuTexte(texte).some((peinture) => memeCouleurResolue(couleur, peinture.couleur!, peinture.opacite));
      });
    });
    if (candidats.length === 0) return {};
    if (candidats.length > 1) return { question: { id, candidats: candidats.map(({ cle, nom }) => ({ cle, nom })) } };
    return { correction: correctionDeCouleurDIcone({ variant, layer, emplacement }, id, candidats[0], `Vous avez choisi que ${estUneIconeCertaine(layer) ? 'cette icône' : 'ce composant placé'} prenne la couleur de ${proprietaire}. Le token garde la couleur du texte du variant.`) };
  };
}

/**
 * Le token de l'hôte que C92 propose pour une icône posée. Les candidats se cherchent dans l'hôte (le propriétaire des tokens), avec les
 * valeurs d'axe du variant jugé et le nom du layer qui porte l'instance. La correction vise le calque exact de C92 par son identifiant
 * Figma, qui garde la chaîne des instances (`I<instance>;<instance imbriquée>;<calque>`), avec la liaison lue pour `avant`.
 */
function proposeurDuTokenDeLHote(releve: ReleveDeComposant, proprietaire: string, catalogue: CatalogueDeReference) {
  const deLHote: ReleveDeComposant = proprietaire === releve.jeu.nom ? releve : { ...releve, jeu: { ...releve.jeu, nom: proprietaire } };
  const axes = axesDuReleve(deLHote, catalogue);
  const tokens = tokensDuComposant(deLHote, catalogue);
  const candidatsParVariant = new Map<string, readonly (readonly VariableDuCatalogue[])[]>();
  const candidatsDe = (variant: VariantDeLHote, layer: LayerLu, piece: string | null): readonly (readonly VariableDuCatalogue[])[] => {
    const cle = `${piece ?? ''}\u0000${variant.id}\u0000${layer.nom}`;
    let connus = candidatsParVariant.get(cle);
    if (!connus) {
      connus = ROLES_PROPOSES.map((role) => epuiser(candidatsDeCouleur(axes, tokens, variant, layer, [role])).filter(proposable));
      candidatsParVariant.set(cle, connus);
    }
    return connus;
  };
  const textesDe = lecteurDesTextes();
  return (id: string, variant: VariantDeLHote, layer: LayerLu, emplacement: PeintureDInstance, piece: string | null): { correction: Correction } | { question: Question } => {
    const [icones, premiersPlans] = candidatsDe(variant, layer, piece);
    const role = icones.length > 0 ? 'icon' : 'foreground';
    const candidats = role === 'icon' ? icones : premiersPlans;
    const question = (): { question: Question } => ({ question: { id, candidats: candidats.map(({ cle, nom }) => ({ cle, nom })) } });
    if (candidats.length !== 1) return question();
    const [candidat] = candidats;
    const sousInstance = estUneIconeCertaine(layer) ? null : layer.id;
    if (role === 'foreground' && !textesDe(variant, piece, sousInstance).every((texte) => texteSuitLeToken(texte, candidat))) return question();
    return { correction: correctionDeCouleurDIcone(
      { variant, layer, emplacement }, id, candidat,
      role === 'icon' ? 'Une icône posée prend le token d’icône de l’hôte pour ce variant.' : 'Une icône posée prend le token de premier plan de l’hôte, que le texte du variant emploie aussi.',
    ) };
  };
}
