/**
 * Ce que l'onglet Corrections montre des constats : des cartes, une par règle
 * que plusieurs corrections partagent, rangées sous quatre intertitres. Le
 * calcul ne touche pas au DOM. Une carte réunit les corrections qui changent
 * le même segment (`info` devient `success`), qui lient un texte sans fond,
 * qui lient une taille de la même famille, ou que le constat range sous un
 * même modèle de variant ; les autres corrections ont chacune leur carte.
 *
 * Les noms de variables s'affichent sans le préfixe du composant
 * (`alert/colors/...` devient `colors/...`), comme la vue Composant les montre.
 */
import { politiqueDuChoixIcone } from 'ucm-plugin-socle/src/composant/template/modele';
import { TEXTES_DES_CONSTATS } from '@ucm-kit/core/controles';
import type { Mention } from '@ucm-kit/core/referentiel';

import { natureDe } from '../../composant';
import { lireLaMentionDuLayer } from '../../mentionsDesConstats';
import type { Constat, Correction } from '../../messages/commun';
import { layersASelectionner, morceauxAvecMentions, phraseAplatie, type MorceauDeTexte, type ContexteDAFaire } from '../ignores/modele';
import { mentionDesVariants, mentionDuModeNomme, mentionDUneVariante, mentionDuLayerNomme } from '../mentions';
import { citationDeMention } from '../textes/commun';
import { TEXTES } from '../textes';
import { pairesDuNom, type MorceauDeLieu, type PaireDeVariant } from '../composant/variants';
import { composantDeLaReponse } from '../questions/modele';

const T = TEXTES.correctionsDuComposant;

/** Un texte dont les mots entre accents graves sont des chemins. */
const morceauxCites = (texte: string): Morceau[] => texte.split('`').map((partie, rang): Morceau => (rang % 2 === 1 ? { chemin: partie } : partie)).filter((partie) => partie !== '');

/** Du texte, un variant écrit comme Figma le nomme, un chemin dans une phrase, ou les puces des paires d'un lieu. */
export type Morceau = MorceauDeLieu | MorceauDeTexte;

export type SectionDeCorrections = 'liaisons' | 'tailles' | 'regles' | 'noms';

/** L'ordre des intertitres. */
export const SECTIONS: readonly SectionDeCorrections[] = ['liaisons', 'tailles', 'regles', 'noms'];

export interface LigneDeCarte {
  readonly id: string;
  /** Le constat qui propose la correction ; `null` pour une liaison que la préparation propose. */
  readonly constat: Constat | null;
  readonly correction: Correction;
  /** Le nom d'avant, sans préfixe du composant ; un texte comme « couleur en dur » quand rien n'était lié. */
  readonly avant: string;
  /** Les paires du variant de la ligne, pour une valeur en dur lue dans un seul variant ; vide sinon. Le diff les montre sous la valeur en dur. */
  readonly variant: readonly PaireDeVariant[];
  readonly apres: string;
  /** Les rangs de segment à marquer, de chaque côté. */
  readonly marquesAvant: readonly number[];
  readonly marquesApres: readonly number[];
  /** Vrai quand `avant` dit une absence : la carte l'écrit en texte, pas en chemin. */
  readonly absence?: true;
  /** Vrai quand `avant` dit une valeur écrite dans le layer (aucune variable liée) : la carte la montre comme valeur en dur. */
  readonly enDur?: true;
}

/** Une liaison préparée dont la variable n'est pas dans la library publiée : le layer et le variant s'écrivent comme Figma les nomme. */
export interface LigneEnAttente {
  readonly variable: string;
  /** Le nom du layer, ou `null` quand la lecture du composant ne le connaît pas. */
  readonly layer: string | null;
  readonly variant: string | null;
  /** Vrai quand deux variables publiées portent ce chemin à la casse près : la ligne le dit à la place de « pas encore publiée ». */
  readonly ambigue?: true;
}

/**
 * Une ligne d'une carte de tailles : un layer, les variants où il porte la même valeur en dur, et le token du composant qui la vaut.
 * La case de la ligne coche toutes ses corrections.
 */
export interface GroupeDeTaille {
  readonly cle: string;
  readonly layer: string;
  /** Le nombre de variants où le layer porte cette valeur. */
  readonly fois: number;
  readonly champ: string;
  /** La valeur lue en dur, en pixels ; `null` quand le constat ne la donne pas. */
  readonly valeur: number | null;
  /** Le token, sans préfixe du composant. */
  readonly apres: string;
  readonly collection: string | null;
  readonly valeurApres: number | null;
  readonly ids: readonly string[];
}

/** D'où vient une carte : des constats, d'un modèle de variant qu'on copie, ou des liaisons d'une préparation. */
export type OrigineDeCarte = 'constats' | 'modele' | 'preparation';

export interface CarteDeCorrections {
  readonly cle: string;
  readonly origine: OrigineDeCarte;
  readonly section: SectionDeCorrections;
  readonly jetons: readonly [string, string] | null;
  readonly phrase: readonly Morceau[];
  readonly meta: readonly Morceau[];
  readonly lignes: readonly LigneDeCarte[];
  /** Les layers que le clic sélectionne dans Figma. */
  readonly layers: readonly string[];
  /** Les constats de la carte : « Ne plus proposer » range leur proposition. */
  readonly constats: readonly Constat[];
  /** Ce que la carte relit : la propriété et la règle. */
  readonly faits: ReadonlyArray<{ readonly etiquette: string; readonly valeur: string; readonly morceaux?: readonly Morceau[] }>;
  /** Les liaisons sans case, sous les lignes cochables ; vide hors d'une carte de préparation. */
  readonly attente: readonly LigneEnAttente[];
  /** Les lignes d'une carte de tailles, une par layer et par valeur ; absent hors d'une carte de tailles. */
  readonly groupes?: readonly GroupeDeTaille[];
  /** Vrai quand toutes les lignes disent la même liaison : l'écran en montre une, dont la case coche toutes les corrections. */
  readonly uneLigne?: true;
  /** Le lot de la carte est écrit : elle reste dans le panneau, sans case ni Appliquer, jusqu'à la prochaine analyse. */
  readonly appliquee?: true;
  /** La correction vient d'une réponse : la carte de la question la porte, et ses lignes arrivent cochées. */
  readonly reponse?: true;
}

export interface ContexteDeCartes {
  readonly composant: string;
  readonly variants: ReadonlyArray<{ readonly id: string; readonly nom: string }>;
  /** Le nom d'un layer par son identifiant, quand la vue Composant le connaît. */
  readonly layers: ReadonlyMap<string, string>;
  /** Le nom de la library de tokens choisie dans la Configuration, `null` quand aucune ne l'est. */
  readonly library?: string | null;
  /** Tous les constats visibles, pour compter les cas d'un modèle qui sont des questions. */
  readonly constats: readonly Constat[];
  /** Les liaisons du variant que la vue lit : la carte d'un modèle à proposer (C81) en tire ses layers. */
  readonly liaisons?: ContexteDAFaire['liaisons'];
}

type Genre = 'fixe' | 'propriete' | 'modele' | 'mot' | 'regles' | 'nom' | 'calque' | 'tailles' | 'texte' | 'jetons' | 'lier' | 'alias' | 'library' | 'delier' | 'exposition' | 'declaree';

const segments = (nom: string): string[] => nom.split('/');

function sansPrefixe(nom: string, composant: string): string {
  const prefixe = `${composant.toLowerCase()}/`;
  return nom.toLowerCase().startsWith(prefixe) ? nom.slice(prefixe.length) : nom;
}

const texte = (valeur: string | number | undefined): string | null => (typeof valeur === 'string' && valeur !== '' ? valeur : null);

/** Le segment seul qui change entre deux noms de même longueur, ou `null`. */
function segmentUnique(avant: string, apres: string): [number, string, string] | null {
  const a = segments(avant);
  const b = segments(apres);
  if (a.length !== b.length) return null;
  const rangs = a.flatMap((segment, rang) => (segment === b[rang] ? [] : [rang]));
  return rangs.length === 1 ? [rangs[0], a[rangs[0]], b[rangs[0]]] : null;
}

/**
 * La sorte d'un constat du modèle : une couleur ou une taille, `null` quand le constat ne nomme aucun champ. Le panneau range une
 * carte dans l'élément de son premier constat, donc les couleurs et les tailles d'un même modèle font deux cartes, chacune dans la
 * section de sa sorte.
 */
function sorteDuModele(constat: Constat): 'couleurs' | 'tailles' | null {
  const champ = constat.correction?.cible.champ ?? constat.faits.champ;
  if (typeof champ !== 'string' || champ === '') return null;
  return natureDe(champ, '').nature === 'couleur' ? 'couleurs' : 'tailles';
}

function genreDe(constat: Constat, correction: Correction, contexte: ContexteDeCartes): { cle: string; genre: Genre; section: SectionDeCorrections } {
  if ((constat.code === 'C105' || constat.code === 'C106')) return { cle: `fixe:${correction.id}`, genre: 'fixe', section: 'regles' };
  // Les liaisons sans effet (C93) d'un composant font une seule carte, à une ligne, que le panneau coche d'avance.
  if (correction.sorte === 'exposition-instance') return { cle: `exposition:${correction.id}`, genre: 'exposition', section: 'regles' };
  if (correction.sorte === 'delier') return { cle: 'delier', genre: 'delier', section: 'liaisons' };
  // Une icône ou une pièce que le designer a répondue « Couleur de {composant} » (C92, C88 hors UCM, 5.15-F2) : une carte par token visé.
  if (constat.faits.declaree === 1 && correction.sorte === 'liaison') return { cle: `declaree:${constat.code}:${correction.apres.cle ?? correction.apres.nom}`, genre: 'declaree', section: 'liaisons' };
  if (constat.code === 'C86') return { cle: `library:${correction.avant ?? ''}>${correction.apres.cle ?? correction.apres.nom}`, genre: 'library', section: 'liaisons' };
  if (texte(constat.faits.modele) !== null) return { cle: `modele:${constat.faits.modele}:${sorteDuModele(constat) ?? ''}`, genre: 'modele', section: 'liaisons' };
  if (correction.sorte === 'regles' && correction.apres.nom === 'ajouter') return { cle: `regles:ajouter:${correction.cible.layer ?? ''}`, genre: 'regles', section: 'regles' };
  if (correction.sorte === 'regles') return { cle: `regles:${correction.id}`, genre: 'regles', section: 'regles' };
  // Un layer à renommer : une carte par correction, car chacune a son nom et ses variants.
  if (correction.sorte === 'nom-de-calque') return { cle: `calque:${correction.id}`, genre: 'calque', section: 'noms' };
  // Un texte que le designer rend modifiable (C104, P57) : une carte par texte, car chacun crée sa propriété.
  if (correction.sorte === 'texte-modifiable') return { cle: `propriete:${correction.id}`, genre: 'propriete', section: 'noms' };
  // Un mot que le designer rattache à une valeur de variante (C32, P55) : une carte par mot.
  if (correction.sorte === 'mot-de-variante') return { cle: `mot:${correction.avant ?? ''}`, genre: 'mot', section: 'noms' };
  if (correction.sorte === 'nom-de-valeur') return { cle: `nom:${correction.cible.champ ?? ''}:${correction.avant ?? ''}:${correction.apres.nom}`, genre: 'nom', section: 'noms' };
  // Un alias de mode change la cible d'un token du composant (C63) : il n'a pas de layer, sa carte nomme le token.
  if (correction.sorte === 'alias-de-mode') return { cle: `alias:${correction.apres.nom}`, genre: 'alias', section: 'liaisons' };
  if (constat.code === 'C59') return { cle: `texte:${constat.code}`, genre: 'texte', section: 'liaisons' };
  if (constat.famille === 'tailles') return { cle: `tailles:${TEXTES.correctionsDuComposant.famille(correction.cible.champ ?? '')}`, genre: 'tailles', section: 'tailles' };
  const unique = correction.avant === null ? null : segmentUnique(sansPrefixe(correction.avant, contexte.composant), sansPrefixe(correction.apres.nom, contexte.composant));
  if (unique) return { cle: `jetons:${unique[1]}>${unique[2]}`, genre: 'jetons', section: 'liaisons' };
  return { cle: `lier:${constat.code}:${correction.apres.nom}`, genre: 'lier', section: 'liaisons' };
}

/** La propriété que nomme une ligne d'ajout de règles : la propriété seule, ou la propriété et ses valeurs sans règle. */
function proprieteDeLaLigne(constat: Constat): string {
  const propriete = texte(constat.faits.propriete) ?? '';
  const valeurs = texte(constat.faits.valeurs);
  return constat.faits.ecart === 'sans-valeur' && valeurs !== null ? T.valeursDeLaPropriete(propriete, valeurs) : propriete;
}

function ligneDe(constat: Constat, correction: Correction, contexte: ContexteDeCartes): LigneDeCarte {
  if (correction.sorte === 'regles' && correction.apres.nom === 'choix-icone') {
    const choix = constat?.code === 'C106' ? 'strict' : politiqueDuChoixIcone(correction.aRelire.avant ?? '');
    return { id: correction.id, constat, correction, avant: choix ? T.choixIcone(correction.cible.champ ?? '', choix) : T.aucuneReponse, ...(choix === null ? { absence: true as const } : {}), variant: [], apres: T.choixIcone(correction.cible.champ ?? '', String(correction.apres.valeur)), marquesAvant: [], marquesApres: [] };
  }
  if (correction.sorte === 'regles' && correction.apres.nom === 'ajouter') {
    const icone = constat?.code === 'C105' && (constat.faits.nature === 'taille' || constat.faits.nature === 'icone');
    return { id: correction.id, constat, correction, avant: icone ? T.aucuneReponse : T.aucuneRegle, absence: true, variant: [], apres: icone ? T.choixIcone(String(constat.faits.nature), 'strict') : proprieteDeLaLigne(constat), marquesAvant: [], marquesApres: [] };
  }
  if (correction.sorte === 'texte-modifiable') {
    return { id: correction.id, constat, correction, avant: T.aucunePropriete, absence: true, variant: [], apres: correction.apres.nom, marquesAvant: [], marquesApres: [] };
  }
  if (correction.sorte === 'nom-de-calque') {
    // Le nom d'un layer ne porte pas de barre oblique : il ne se coupe pas en segments.
    const avant = correction.avant === null || correction.avant === '' ? T.sansNom : correction.avant;
    return { id: correction.id, constat, correction, avant, variant: [], apres: correction.apres.nom, marquesAvant: [0], marquesApres: [0] };
  }
  if (correction.sorte === 'mot-de-variante') {
    // La colonne d'avant est le token qui porte le mot, avec le mot en surbrillance ; sans token lu, le mot seul.
    const token = texte(constat?.faits.token);
    const mot = correction.avant ?? '';
    return {
      id: correction.id, constat, correction, avant: token ?? mot, ...(token === null ? { absence: true as const } : {}), variant: [], apres: correction.apres.nom,
      marquesAvant: token === null ? [] : segments(token).flatMap((segment, rang) => (segment === mot ? [rang] : [])), marquesApres: [],
    };
  }
  const apres = sansPrefixe(correction.apres.nom, contexte.composant);
  const apresSegments = segments(apres);
  // Pour un alias de mode, `avant` est la clé de la cible lue : le diff montre son nom, que le constat porte.
  const nomAvant = correction.sorte === 'alias-de-mode' ? texte(constat.faits.cible) ?? correction.avant : correction.avant;
  if (nomAvant === null) {
    const variant = contexte.variants.find((candidat) => constat.variants.includes(candidat.id) || constat.variants.includes(candidat.nom));
    const paires = variant ? pairesDuNom(variant.nom) : [];
    const valeurs = new Set(paires.map(([, valeur]) => valeur.toLowerCase()));
    const ajout = texte(constat.faits.ajout);
    // La valeur en pixels que le sandbox a lue : « 14 px en dur » ; sans elle, la ligne dit seulement que la valeur est en dur.
    const valeurLue = nombreOuNull(correction.aRelire.valeur);
    return {
      id: correction.id, constat, correction, avant: valeurLue === null ? T.enDur(correction.cible.champ ?? '') : T.enPixels(valeurLue), enDur: true, variant: constat.variants.length === 1 ? paires : [], apres,
      marquesAvant: [], marquesApres: apresSegments.flatMap((segment, rang) => (ajout === segment || (ajout === null && valeurs.has(segment.toLowerCase())) ? [rang] : [])),
    };
  }
  const avant = sansPrefixe(nomAvant, contexte.composant);
  const a = segments(avant);
  const rangs = a.length !== apresSegments.length ? a.map((_, rang) => rang) : a.flatMap((segment, rang) => (segment === apresSegments[rang] ? [] : [rang]));
  return { id: correction.id, constat, correction, avant, variant: [], apres, marquesAvant: rangs, marquesApres: a.length !== apresSegments.length ? apresSegments.map((_, rang) => rang) : rangs };
}

const uniques = <Type>(valeurs: readonly Type[]): Type[] => [...new Set(valeurs)];
const nombreOuNull = (valeur: unknown): number | null => (typeof valeur === 'number' ? valeur : null);

/** Les lignes d'une carte de tailles : les corrections d'un même layer, d'une même valeur et d'un même token font une ligne. */
function groupesDeTaille(lignes: readonly LigneDeCarte[], contexte: ContexteDeCartes): GroupeDeTaille[] {
  const groupes = new Map<string, { groupe: Omit<GroupeDeTaille, 'fois' | 'ids'>; variants: Set<string>; ids: string[] }>();
  for (const ligne of lignes) {
    const { correction, constat } = ligne;
    const layer = correction.cible.layer === undefined ? null : nomDuLayer(constat, correction.cible.layer, contexte);
    const valeur = nombreOuNull(correction.aRelire.valeur) ?? nombreOuNull(constat?.faits.valeur);
    const nom = layer ?? contexte.composant;
    const cle = `${nom}\u0000${valeur ?? ''}\u0000${ligne.apres}`;
    const entree = groupes.get(cle) ?? {
      groupe: { cle, layer: nom, champ: correction.cible.champ ?? '', valeur, apres: ligne.apres, collection: correction.apres.collection ?? null, valeurApres: nombreOuNull(correction.apres.valeur) },
      variants: new Set<string>(),
      ids: [],
    };
    for (const variant of constat?.variants ?? []) entree.variants.add(variant);
    entree.ids.push(ligne.id);
    groupes.set(cle, entree);
  }
  return [...groupes.values()].map(({ groupe, variants, ids }) => ({ ...groupe, fois: Math.max(variants.size, 1), ids }));
}

function nomDuLayer(constat: Constat | null, layer: string, contexte: ContexteDeCartes): string | null {
  return (constat !== null && constat.layers.length === 1 ? texte(constat.faits.calque) : null) ?? contexte.layers.get(layer) ?? null;
}

/** La mention du layer que toutes les lignes de la carte visent, quand le sandbox l'a calculée pour chacune et que c'est la même. */
function mentionDuLayerDesLignes(lignes: readonly LigneDeCarte[]): Mention | null {
  const mentions = lignes.map((ligne) => (ligne.constat === null ? null : lireLaMentionDuLayer(ligne.constat.faits)));
  const [premiere] = mentions;
  if (premiere === null || premiere === undefined) return null;
  return mentions.every((mention) => mention !== null && JSON.stringify(mention) === JSON.stringify(premiere)) ? premiere : null;
}

function carteDe(cle: string, genre: Genre, section: SectionDeCorrections, lignes: readonly LigneDeCarte[], contexte: ContexteDeCartes): CarteDeCorrections {
  const constats = uniques(lignes.flatMap((ligne) => (ligne.constat === null ? [] : [ligne.constat])));
  const nomsDeVariants = uniques(constats.flatMap((constat) => constat.variants.map((id) => contexte.variants.find((variant) => variant.id === id)?.nom ?? id)));
  const identifiantsDeLayers = uniques(lignes.map((ligne) => ligne.correction.cible.layer).filter((layer): layer is string => layer !== undefined));
  const noms = uniques(lignes.flatMap((ligne) => {
    const layer = ligne.correction.cible.layer;
    const nom = layer === undefined ? null : nomDuLayer(ligne.constat, layer, contexte);
    return nom === null ? [] : [nom];
  }));
  const mentions: Mention[] = [];
  const citer = (mention: Mention): string => { mentions.push(mention); return citationDeMention(mentions.length - 1); };
  const variantes = mentionDesVariants(contexte.composant, contexte.variants, nomsDeVariants);
  const variantsDeLaMeta: Morceau[] = variantes === null ? [] : [{ mention: variantes }];
  const layerCite = mentionDuLayerDesLignes(lignes) ?? (noms.length === 1 ? mentionDuLayerNomme(noms[0]) : null);
  const premiere = lignes[0];
  const faitsPremiers = premiere.constat?.faits ?? {};
  let phrase: readonly Morceau[] = [];
  let jetons: [string, string] | null = null;
  let meta: Morceau[] = [...variantsDeLaMeta, ', ', ...(noms.length === 0 ? [T.layers([], identifiantsDeLayers.length)] : noms.flatMap((nom, rang): Morceau[] => [...(rang === 0 ? [] : [', ']), { mention: mentionDuLayerNomme(nom) }]))];
  let groupes: GroupeDeTaille[] | undefined;

  if (genre === 'jetons') {
    const unique = segmentUnique(premiere.avant, premiere.apres);
    // Un layer lié au token d'une autre valeur que celle de son variant : le renommage `Info → Success` ne disait pas pourquoi.
    if (unique && constats.length > 0 && constats.every(({ code }) => code === 'C16' || code === 'C22')) {
      const axe = texte(faitsPremiers.axe);
      const cite = (valeur: string): string => {
        const mention = axe === null ? null : mentionDUneVariante(contexte.composant, contexte.variants, `${axe}=${valeur}`);
        return mention === null ? valeur : citer(mention);
      };
      const mot = texte(faitsPremiers.mot);
      phrase = morceauxAvecMentions(T.utiliseLesTokensDe(cite(mot ? String(faitsPremiers.valeur) : unique[2]), cite(mot ? String(faitsPremiers.segment) : unique[1]), constats.every(({ code }) => code === 'C16')), mentions);
      if (mot) phrase = [...phrase, '. ', TEXTES_DES_CONSTATS.aFaireDuComposant.motDeLaVariante(String(faitsPremiers.valeur), mot)];
    } else jetons = unique ? [unique[1], unique[2]] : null;
  } else if (genre === 'texte') {
    phrase = [T.lierLeTexte];
  } else if (genre === 'tailles') {
    groupes = groupesDeTaille(lignes, contexte);
    const famille = T.famille(premiere.correction.cible.champ ?? '');
    // Le layer de chaque ligne est dans l'encart : la phrase ne le cite pas une seconde fois.
    phrase = [T.lierLaTailleSeule(famille)];
    if (layerCite !== null && groupes.length === 1) meta = [...variantsDeLaMeta];
  } else if (genre === 'fixe') {
    const nature = faitsPremiers.nature === 'taille' ? 'taille' : 'icone';
    phrase = [constats[0].code === 'C106' ? TEXTES.aFaireDuComposant.migrerLaRegleIcone(nature) : premiere.correction.apres.nom === 'choix-icone' ? TEXTES.aFaireDuComposant.proprieteExposee[nature][premiere.correction.apres.valeur === 'strict' ? 'fixe' : 'modifiable'] : TEXTES.aFaireDuComposant.proprieteExposeeCorrection];
    meta = [];
  } else if (genre === 'regles' && premiere.correction.apres.nom === 'ajouter') {
    phrase = [T.ajouterLesRegles(contexte.composant)];
    meta = [T.reglesAjouteesMeta(constats.reduce((somme, constat) => somme + Number(constat.faits.regles ?? 0), 0))];
  } else if (genre === 'regles' && premiere.correction.apres.nom === 'creer-internes') {
    phrase = [TEXTES.aFaireDuComposant.internesSansReglesStatut(Number(faitsPremiers.internes))];
    meta = [TEXTES.aFaireDuComposant.internesSansRegles(Number(faitsPremiers.internes), texte(faitsPremiers.nomsInternes) ?? '')];
  } else if (genre === 'regles') {
    phrase = [T.creerLesRegles(contexte.composant)];
    meta = [T.reglesMeta(Number(faitsPremiers.regles ?? 0), texte(faitsPremiers.proprietes) ?? '', faitsPremiers.internes === undefined ? null : { nombre: Number(faitsPremiers.internes), noms: texte(faitsPremiers.nomsInternes) ?? '' })];
  } else if (genre === 'modele') {
    const modele = String(faitsPremiers.modele);
    const sorte = constats[0] === undefined ? null : sorteDuModele(constats[0]);
    const questions = contexte.constats.filter((constat) => constat.question !== undefined && constat.faits.modele === modele && (sorte === null || sorteDuModele(constat) === sorte)).length;
    const nomDuModele = contexte.variants.find((v) => v.id === modele)?.nom ?? modele;
    const mention = mentionDUneVariante(contexte.composant, contexte.variants, nomDuModele);
    phrase = [T.copier, ...(mention === null ? [] : [{ mention }])];
    meta = [...variantsDeLaMeta, T.liaisonsEtQuestions(lignes.length, questions)];
  } else if (genre === 'mot') {
    const mot = premiere.correction.avant ?? '';
    const { cle: reponse, nom: valeur } = premiere.correction.apres;
    const composant = mentionDesVariants(contexte.composant, [], [contexte.composant]);
    phrase = reponse === '' ? [T.motDecoratif.debut, { code: mot }, T.motDecoratif.fin] : [T.motDesigne.debut, { code: mot }, T.motDesigne.milieu, valeur, T.motDesigne.fin, composantDeLaReponse(reponse, contexte.composant)];
    meta = [...(composant === null ? [] : [{ mention: composant }, ', ']), T.motRetenu(contexte.composant)];
  } else if (genre === 'exposition') {
    phrase = [TEXTES_DES_CONSTATS.informationsDuPanneau.exposerIcone(String(faitsPremiers.calque))];
  } else if (genre === 'propriete') {
    // Le nom de la propriété est dans l'encart : la phrase ne le cite pas une seconde fois.
    phrase = [T.rendreLeTexteModifiable];
    meta = (premiere.correction.cible.layers?.length ?? 1) > 1 ? variantsDeLaMeta : [];
  } else if (genre === 'calque') {
    // Les deux noms sont dans l'encart : la phrase ne les cite pas une seconde fois.
    phrase = [T.renommerLeLayerSeul];
    const variants = premiere.correction.cible.layers?.length ?? 1;
    meta = variants > 1 ? variantsDeLaMeta : [];
  } else if (genre === 'nom') {
    phrase = [T.renommer, premiere.avant, T.en, premiere.apres];
    meta = [premiere.correction.cible.champ ?? ''];
  } else if (genre === 'delier') {
    phrase = [T.retirerLesLiaisonsSansEffet(lignes.length)];
  } else if (genre === 'declaree') {
    const sorte = constats.every((constat) => constat.code === 'C88') ? 'piece' : 'icone';
    const hote = texte(faitsPremiers.hote) ?? contexte.composant;
    const instances = uniques(constats.map((constat) => texte(constat.faits.instance) ?? ''));
    const place = texte(faitsPremiers.composant) ?? '';
    const forme = sorte === 'icone' ? T.iconeDeclaree : T.pieceDeclaree;
    phrase = [T.relierAuTexte(lignes.length, sorte, hote)];
    meta = instances.length === 1 && instances[0] !== ''
      ? [forme.debut, { mention: mentionDuLayerNomme(instances[0]) }, forme.milieu(place === '' ? 'son composant' : place), forme.fin(hote)]
      : [T.piecesDeclarees(sorte, hote)];
  } else if (genre === 'library') {
    phrase = [TEXTES.ancienneLibrary.relier(identifiantsDeLayers.length, texte(faitsPremiers.library) ?? '')];
    const mesures = constats.reduce((total, constat) => total + Number(constat.faits.mesuresDeContraste ?? 0), 0);
    if (mesures > 0) meta = [TEXTES.ancienneLibrary.mesuresBloquees(mesures)];
  } else if (genre === 'alias') {
    const variable = texte(faitsPremiers.variable);
    phrase = [...(variable === null ? [T.lierLeComposant(contexte.composant)] : morceauxCites(T.lier(variable))), { chemin: premiere.apres }];
    const mode = texte(faitsPremiers.mode);
    const mention = mode === null ? null : mentionDuModeNomme(mode);
    meta = mention === null ? [] : [T.enLeMode, { mention }];
  } else if (layerCite !== null) {
    // Le layer se cite par sa mention, dans la phrase : la ligne grise ne le répète pas.
    phrase = [T.lierLeLayerCite.debut, { mention: layerCite }, T.lierLeLayerCite.fin, { chemin: premiere.apres }];
    meta = [...variantsDeLaMeta];
  } else {
    phrase = [T.lierLeLayerCite.debut, { mention: mentionDuLayerNomme(noms[0] ?? contexte.composant) }, T.lierLeLayerCite.fin, { chemin: premiere.apres }];
  }

  // Le layer masqué et les segments que la même correction règle aussi s'ajoutent à la ligne grise (Q-F3-1, Q-F3-16).
  const dites = new Set<string>();
  for (const ligne of lignes) {
    const layer = ligne.correction.cible.layer;
    const nom = layer === undefined ? null : nomDuLayer(ligne.constat, layer, contexte);
    const masque = ligne.constat === null ? '' : TEXTES.carteDuComposant.masquage(citer(lireLaMentionDuLayer(ligne.constat.faits) ?? mentionDuLayerNomme(nom ?? '')), texte(ligne.constat.faits.masque), texte(ligne.constat.faits.ancetre) === null ? null : citer(mentionDuLayerNomme(texte(ligne.constat.faits.ancetre)!)));
    const autres = ligne.constat === null ? null : texte(ligne.constat.faits.autresEcarts);
    for (const phrase of [masque, autres === null ? '' : TEXTES.carteDuComposant.reglesAussi(autres)]) {
      const aplatie = phraseAplatie(phrase, mentions);
      if (phrase === '' || dites.has(aplatie)) continue;
      dites.add(aplatie);
      meta.push(' ', ...morceauxAvecMentions(phrase, mentions));
    }
  }

  const proprietes = uniques(lignes.flatMap((ligne) => {
    const layer = ligne.correction.cible.layer;
    const nom = layer === undefined ? null : nomDuLayer(ligne.constat, layer, contexte);
    const champ = T.champDeFigma(ligne.correction.cible.champ ?? '');
    return ligne.correction.cible.champ === undefined || genre === 'mot' ? [] : [nom === null ? champ : T.duLayer(champ, citer(ligne.constat === null ? mentionDuLayerNomme(nom) : lireLaMentionDuLayer(ligne.constat.faits) ?? mentionDuLayerNomme(nom)))];
  }));
  const regles = genre === 'mot' ? [] : uniques(lignes.map((ligne) => ligne.correction.aRelire.regle).filter((regle) => regle !== ''));
  const faits = [
    ...(proprietes.length > 0 ? [{ etiquette: T.propriete, valeur: phraseAplatie(proprietes.join(', '), mentions), morceaux: morceauxAvecMentions(proprietes.join(', '), mentions) }] : []),
    ...(regles.length > 0 ? [{ etiquette: T.regle, valeur: regles.join(' ') }] : []),
  ];
  return { cle, section, jetons, phrase, meta, lignes, layers: genre === 'regles' || genre === 'mot' ? [] : genre === 'calque' ? uniques(lignes.flatMap((ligne) => ligne.correction.cible.layers ?? [])) : uniques(constats.flatMap(layersASelectionner)), constats, faits: genre === 'declaree' ? [] : faits, origine: genre === 'modele' ? 'modele' : 'constats', attente: [], ...(groupes ? { groupes } : {}), ...(genre === 'library' || genre === 'delier' ? { uneLigne: true as const } : {}) };
}

/** Les cartes des corrections des constats, par intertitre puis dans l'ordre des constats. */
export function cartesDeCorrections(constats: readonly Constat[], contexte: ContexteDeCartes): CarteDeCorrections[] {
  const groupes = new Map<string, { genre: Genre; section: SectionDeCorrections; lignes: LigneDeCarte[] }>();
  for (const constat of constats) {
    // Un constat à plusieurs cibles (C89, C90) porte une correction par cible, en plus de l'éventuelle correction seule.
    for (const correction of [...(constat.correction ? [constat.correction] : []), ...(constat.corrections ?? [])]) {
      const { cle, genre, section } = genreDe(constat, correction, contexte);
      const groupe = groupes.get(cle) ?? { genre, section, lignes: [] };
      groupe.lignes.push(ligneDe(constat, correction, contexte));
      groupes.set(cle, groupe);
    }
  }
  const cartes = [...groupes].map(([cle, groupe]) => carteDe(cle, groupe.genre, groupe.section, groupe.lignes, contexte));
  return SECTIONS.flatMap((section) => cartes.filter((carte) => carte.section === section));
}

/**
 * La correction que les réponses d'un groupe de questions ont tirée, en une carte que la carte de la question porte : elle ne se mêle à
 * aucune carte d'une règle. Chaque constat de `repondus` porte la réponse de sa question dans `correction`.
 */
export function carteDeReponse(cle: string, repondus: readonly (Constat & { readonly correction: Correction })[], contexte: ContexteDeCartes): CarteDeCorrections {
  const { genre, section } = genreDe(repondus[0], repondus[0].correction, contexte);
  const lignes = repondus.map((constat) => ligneDe(constat, constat.correction, contexte));
  return { ...carteDe(`reponse:${cle}`, genre, section, lignes, contexte), reponse: true };
}
