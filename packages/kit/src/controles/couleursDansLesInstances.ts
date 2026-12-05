/**
 * Les couleurs qu'un composant peint dans une instance de pièce ou de dépendance (P22, 8.3 ; forme 15.0, §2.8, D3 ; F20).
 *
 * Le relevé d'Architect apparie chaque calque de l'instance à son calque dans le maître du composant placé, après échange de glyphe
 * (`correspondancesDeLaDependance` du socle), et garde les emplacements que `peintureDInstanceChangee` juge changés. Le kit juge ensuite
 * la peinture posée : en dur, ou liée hors des tokens du composant hôte, elle reçoit un constat C88 ; liée à un token de l'hôte, non.
 * Une peinture inchangée ne reçoit rien, sauf dans une icône certaine, qui prend un token de l'hôte (règle Q-M, P38), sinon C92. Le relevé
 * garde aussi l'emplacement inchangé d'un tracé d'icône sous une pièce posée (P41, décision 8) : le layer est alors l'instance de la pièce,
 * non l'icône, et le tracé reçoit C92 comme une icône posée dans le variant. Le glyphe
 * échangé se compare à un maître peint en noir libre : le tracé qui garde le token du composant posé (`instanceDe.nom`, le nom du jeu) est
 * changé pour le relevé, mais reçoit C92 comme avec le glyphe par défaut. Le token d'un autre composant reste un C88.
 *
 * Une couleur liée que C80, C19 ou C20 jugent déjà sur la surcharge de l'instance ne reçoit pas de second constat. Sans dossier désigné
 * (F17), aucun constat : le fichier libre vient avec P31.
 *
 * Avec un catalogue, chaque C92 reçoit le token de l'hôte du variant (P41, décision 9) : une correction de liaison quand un seul token
 * convient, sinon une question. Les candidats sont ceux de `candidatsDeCouleur` (rôle, valeurs d'axe, élément). Le rôle `icon` passe
 * avant `foreground`. Un `foreground` ne se corrige que si chaque texte visible de la même occurrence l'emploie aussi : une icône qui prend
 * un token que le texte voisin n'a pas changerait la relation entre eux, et le designer choisit. L'occurrence d'un tracé sous une pièce
 * posée est cette instance (les calques lus sous elle, `dansInstances`) ; celle d'une icône posée dans le variant est le variant.
 */
import { joinTokenPath } from '../format/chemins-de-tokens.js';
import type { SorteDImbrique } from '../referentiel/composition.js';
import type { CatalogueDeReference, VariableDuCatalogue } from './catalogue.js';
import type { Constat, Correction, Question } from './constat.js';
import { estUneIconeCertaine, estUnTraceDeLIcone } from '../referentiel/layers.js';
import { couleursDeLaPieceSansHote, proprietaireDesTokens, type ContexteDHote } from './contexteDHote.js';
import { candidatsDeCouleur } from './corrections.js';
import { estDansLeDossier } from './couleursDesPieces.js';
import { axesDuReleve, estUnTokenDuComposantHote, tokensDuComposant } from './nommage.js';
import {
  layersVisiblesDuVariant, peintureVisible, type LayerLu, type LiaisonLue, type PeintureDInstance, type PeintureEtLiaison, type PeintureLue, type ReleveDeComposant, type VariantLu,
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

/** Une surcharge liée que `couche.ts` et `mapping.ts` jugent déjà : même calque, même champ, même indice. */
function dejaJugee(layer: LayerLu, { calque, champ, indice }: PeintureDInstance): boolean {
  return layer.liaisons.some((liaison) => (liaison.surcharge?.id ?? layer.id) === calque.id && liaison.champ === champ && liaison.indice === indice);
}

/**
 * Les constats C88 d'un relevé, et C92 pour une icône certaine qui garde la couleur de son maître : un par variant, layer d'instance, calque peint, champ et indice. Le propriétaire des tokens est l'hôte, pour
 * les layers de ses variants comme pour ceux de ses pièces. Une pièce n'a pas de variant dans le constat, comme C87.
 *
 * Un relevé de pièce interne analysée seule n'a pas de propriétaire : sans contexte d'hôte établi, aucun constat. Avec lui, le
 * propriétaire est l'hôte du contexte, non le nom de la pièce (P41, lot 2.2).
 */
export function constatsDesCouleursDInstance(releve: ReleveDeComposant, dossier: string | undefined, hote?: ContexteDHote, catalogue?: CatalogueDeReference): Constat[] {
  if (dossier === undefined || couleursDeLaPieceSansHote(releve, hote)) return [];
  const proprietaire = proprietaireDesTokens(releve, hote);
  const proposeur = catalogue ? proposeurDuTokenDeLHote(releve, proprietaire, catalogue) : undefined;
  const constats: Constat[] = [];
  const juger = (variant: VariantDeLHote, piece: string | null): void => {
    for (const layer of variant.layers ?? []) {
      for (const emplacement of layer.peinturesDInstance ?? []) {
        const changee = peintureDInstanceChangee(emplacement.posee, emplacement.attendue);
        const icone = estUneIconeCertaine(layer);
        // Sous une pièce posée, le relevé ne garde l'emplacement inchangé que d'un tracé d'icône : le kit le juge comme une icône. Une dépendance
        // qui n'est pas une icône garde ses couleurs.
        const traceSousUnePiece = emplacement.inchangee === true && !icone && instanceEstUnePieceInterne(layer.sorte) && estUnTraceDeLIcone(emplacement.calque, true);
        if (!changee && !(emplacement.inchangee && (icone || traceSousUnePiece))) continue;
        const { liaison } = emplacement.posee;
        const token = liaison ? joinTokenPath(liaison.variable.collection, liaison.variable.nom) : null;
        if (token !== null && (estUnTokenDuComposantHote(token, proprietaire, dossier) || dejaJugee(layer, emplacement))) continue;
        const code = changee && !(icone && token !== null && layer.instanceDe && estUnTokenDuComposantHote(token, layer.instanceDe.nom, dossier)) ? 'C88' : 'C92';
        const origine = token === null ? 'en-dur' : estDansLeDossier(token, dossier) ? 'autre-composant' : 'hors-composant';
        const id = `${code}:${variant.id}:${layer.id}:${emplacement.calque.id}:${emplacement.champ}:${emplacement.indice}`;
        constats.push({
          id,
          code, type: 'corriger', famille: 'liaisons', variants: piece === null ? [variant.id] : [], layers: [layer.id],
          faits: {
            ...(piece === null ? {} : { piece }), hote: proprietaire, variante: variant.nom, instance: layer.nom,
            ...(layer.instanceDe ? { composant: layer.instanceDe.nom } : {}), ...(traceSousUnePiece ? { sousInstance: 1 } : {}),
            calque: emplacement.calque.nom, champ: emplacement.champ, indice: emplacement.indice, origine, ...(token === null ? {} : { token }),
          },
          ...(code === 'C92' && proposeur ? proposeur(id, variant, layer, emplacement, piece) : {}),
        });
      }
    }
  };
  for (const variant of releve.variants) juger(variant, null);
  for (const piece of releve.wrappers ?? []) for (const variant of piece.variants) juger(variant, piece.nom);
  return constats;
}

/** Un variant de l'hôte ou d'une de ses pièces : ce que le jugement et la recherche du token lisent. */
type VariantDeLHote = VariantLu | NonNullable<ReleveDeComposant['wrappers']>[number]['variants'][number];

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
 * Le token de l'hôte que C92 propose pour une icône posée. Les candidats se cherchent dans l'hôte (le propriétaire des tokens), avec les
 * valeurs d'axe du variant jugé et le nom du layer qui porte l'instance. La correction vise le calque exact de C92 par son identifiant
 * Figma, qui garde la chaîne des instances (`I<instance>;<instance imbriquée>;<calque>`), avec la liaison lue pour `avant`.
 */
function proposeurDuTokenDeLHote(releve: ReleveDeComposant, proprietaire: string, catalogue: CatalogueDeReference) {
  const deLHote: ReleveDeComposant = proprietaire === releve.jeu.nom ? releve : { ...releve, jeu: { ...releve.jeu, nom: proprietaire } };
  const axes = axesDuReleve(deLHote, catalogue);
  const tokens = tokensDuComposant(deLHote, catalogue);
  const candidatsParVariant = new Map<string, readonly (readonly VariableDuCatalogue[])[]>();
  const textesParOccurrence = new Map<string, LayerLu[]>();
  const candidatsDe = (variant: VariantDeLHote, layer: LayerLu, piece: string | null): readonly (readonly VariableDuCatalogue[])[] => {
    const cle = `${piece ?? ''}\u0000${variant.id}\u0000${layer.nom}`;
    let connus = candidatsParVariant.get(cle);
    if (!connus) {
      connus = ROLES_PROPOSES.map((role) => epuiser(candidatsDeCouleur(axes, tokens, variant, layer, [role])).filter(proposable));
      candidatsParVariant.set(cle, connus);
    }
    return connus;
  };
  /**
   * Les textes visibles de l'occurrence de l'icône. `sousInstance` : l'identifiant du layer de la pièce posée qui porte le tracé, dont les
   * textes sont les calques lus sous elle ; `null` pour une icône posée dans le variant, dont les textes sont ceux des layers du variant.
   */
  const textesDe = (variant: VariantDeLHote, piece: string | null, sousInstance: string | null): LayerLu[] => {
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
  return (id: string, variant: VariantDeLHote, layer: LayerLu, emplacement: PeintureDInstance, piece: string | null): { correction: Correction } | { question: Question } => {
    const [icones, premiersPlans] = candidatsDe(variant, layer, piece);
    const role = icones.length > 0 ? 'icon' : 'foreground';
    const candidats = role === 'icon' ? icones : premiersPlans;
    const question = (): { question: Question } => ({ question: { id, candidats: candidats.map(({ cle, nom }) => ({ cle, nom })) } });
    if (candidats.length !== 1) return question();
    const [candidat] = candidats;
    const sousInstance = emplacement.inchangee === true && !estUneIconeCertaine(layer) ? layer.id : null;
    if (role === 'foreground' && !textesDe(variant, piece, sousInstance).every((texte) => texteSuitLeToken(texte, candidat))) return question();
    const { liaison } = emplacement.posee;
    const avant = liaison ? liaison.variable.nom : null;
    return { correction: {
      id, sorte: 'liaison',
      cible: { layer: emplacement.calque.id, champ: emplacement.champ, indice: emplacement.indice, ...(liaison ? { variable: liaison.variable.cle } : {}) },
      avant, apres: { cle: candidat.cle, nom: candidat.nom },
      aRelire: {
        axes: { ...variant.valeurs },
        regle: role === 'icon' ? 'Une icône posée prend le token d’icône de l’hôte pour ce variant.' : 'Une icône posée prend le token de premier plan de l’hôte, que le texte du variant emploie aussi.',
        avant,
      },
    } };
  };
}
