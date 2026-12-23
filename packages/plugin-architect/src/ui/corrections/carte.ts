/**
 * Les données de la carte commune pour les corrections : une `CarteDeConstat` du kit (`referentiel/carte.ts`) que le socle dessine
 * (`creerCarteDeConstat`). Ce fichier ne pose aucun nœud du DOM.
 *
 * La tête dit le gabarit (Correction, ou Correction par modèle quand la carte copie les liaisons d'un variant). La ligne Où range les
 * mentions que la ligne grise d'avant citait en premier (variantes, layers) ; ce que la ligne grise disait ensuite (règles, masquage,
 * variables en attente) suit la phrase comme conséquence. Les lignes de la carte sont celles de l'encart de valeurs, avec leur case : un
 * layer ou une variante par ligne dans la colonne de gauche, la valeur d'aujourd'hui, puis celle d'après l'application. Une liaison dont
 * la variable attend sa publication a sa ligne sans case. Un objet paraît une fois par carte : une mention de la ligne Où que l'encart
 * cite aussi quitte la ligne Où.
 *
 * Une carte qui ajoute des règles dit dans quel bloc elles iront, qui n'est pas toujours celui du composant analysé ; « Montrer le bloc de
 * règles » l'y mène, avant et après l'écriture quand le bloc existe, après seulement quand l'écriture le crée.
 *
 * Appliquer ouvre la rangée d'actions et dit le nombre de liaisons qu'il écrit ; Garder (constat `gardable`) suit Sélectionner ; Ignorer et Ne plus proposer sont sous « ⋯ ». Une carte
 * appliquée n'a plus de case ni d'Appliquer ; une carte annulée propose Appliquer de nouveau. La structure libre masque Ignorer et Ne plus proposer.
 */
import {
  aplatirLesMorceaux, mentionDeToken, mentionDeValeurEnDur, mentionDeVariable, morceauEmphase, morceauMention, morceauTexte, objetsRepetes,
  type ActionDeCarte, type CarteDeConstat, type EncartDeCarte, type LigneDeValeurs, type MarqueDeSegment, type Mention, type Morceau as MorceauDeCarte,
} from '@ucm-kit/core/referentiel';
import { glypheDe } from 'ucm-plugin-socle/src/ui/Signe';

import { paireDeFigma } from '../composant/variants';
import { actionGarder, boutonSelectionner, sansRepetition } from '../ignores/carte';
import { versLesMorceaux } from '../ignores/modele';
import { mentionDesVariants, mentionDUneVariante, mentionDuLayerNomme, texteDeLaMention } from '../mentions';
import { composantDeLaReponse } from '../questions/modele';
import { TEXTES } from '../textes';
import { TEXTES_PREPARATION } from '../textes/preparation';
import { variablesNonPublieesDeLaListe } from './liaisons';
import type { CarteDeCorrections, ContexteDeCartes, GroupeDeTaille, LigneDeCarte, LigneEnAttente, Morceau } from './modele';

const T = TEXTES.correctionsDuComposant;

/** Les identifiants des actions d'une carte de corrections, que `GestesDeCarte.action` reçoit. */
export const ACTIONS_DE_CORRECTION = { appliquer: 'appliquer', selectionner: 'selectionner', montrerLesRegles: 'montrer-les-regles', ignorer: 'ignorer', nePlusProposer: 'ne-plus-proposer' } as const;

export interface OptionsDeCorrection {
  /** Les identifiants des corrections que le designer a cochées, de toutes les cartes. */
  readonly cochees: ReadonlySet<string>;
  /** Les layers que le plugin a sélectionnés depuis le dernier changement de sélection de Figma. */
  readonly selectionnes: readonly string[];
  /** L'analyse est périmée ou provisoire : les cases et les boutons qui agissent sont grisés. */
  readonly inactif: boolean;
  /** Sélectionner reste actif malgré `inactif` : l'analyse est finale, seulement périmée. */
  readonly selectionPermise?: boolean;
  /** Structure libre : la carte n'a ni Ignorer ni Ne plus proposer. */
  readonly sansIgnorer?: boolean;
  /** `appliquee` : le lot est écrit ; `annulee` : le designer l'a défait dans Figma. Absent : la carte propose. */
  readonly etat?: 'appliquee' | 'annulee';
}

export interface CarteDeCorrectionPrete {
  readonly carte: CarteDeConstat;
  /** Les corrections que la case de chaque ligne de l'encart coche : une ligne de tailles ou une ligne unique en réunit plusieurs. */
  readonly idsDeLigne: ReadonlyMap<string, readonly string[]>;
}

/** La phrase d'une carte en texte brut, pour le nom accessible de ses boutons. */
export function texteDeLaPhrase(morceaux: readonly Morceau[]): string {
  return morceaux.map((morceau) => (typeof morceau === 'string' ? morceau : 'variant' in morceau ? morceau.variant : 'chemin' in morceau ? morceau.chemin : 'mention' in morceau ? texteDeLaMention(morceau.mention) : 'code' in morceau ? morceau.code : '')).join('');
}

/**
 * Les morceaux du panneau en morceaux du kit. Les textes qui se suivent se lisent ensemble : une paire de Figma ou un chemin de token
 * coupé entre deux morceaux se reconnaît quand même.
 */
function enMorceaux(morceaux: readonly Morceau[], contexte: Pick<ContexteDeCartes, 'composant' | 'variants'>): MorceauDeCarte[] {
  const sortie: MorceauDeCarte[] = [];
  let texte = '';
  const vider = (): void => {
    if (texte !== '') sortie.push(...versLesMorceaux(texte, contexte));
    texte = '';
  };
  for (const morceau of morceaux) {
    if (typeof morceau === 'string') {
      texte += morceau;
      continue;
    }
    vider();
    if ('puces' in morceau) {
      const mention = mentionDUneVariante('', contexte.variants, morceau.puces.map(([propriete, valeur]) => paireDeFigma(propriete, valeur)).join(', '));
      if (mention !== null) sortie.push(morceauMention(mention));
    } else sortie.push(...versLesMorceaux([morceau], contexte));
  }
  vider();
  return sortie;
}

/** Les mentions du début de la ligne grise, que la ligne Où prend, et le reste, que la conséquence garde. */
function separerLeLieu(morceaux: readonly MorceauDeCarte[]): { ou: Mention[]; reste: MorceauDeCarte[] } {
  const ou: Mention[] = [];
  let rang = 0;
  for (; rang < morceaux.length; rang += 1) {
    const morceau = morceaux[rang];
    if ('mention' in morceau) ou.push(morceau.mention);
    else if (!('texte' in morceau) || morceau.texte !== ', ') break;
  }
  const reste = morceaux.slice(rang);
  const [premier] = reste;
  if (premier !== undefined && 'texte' in premier) {
    const texte = premier.texte.replace(/^[\s,]+/, '');
    return { ou, reste: texte === '' ? reste.slice(1) : [morceauTexte(texte), ...reste.slice(1)] };
  }
  return { ou, reste };
}

const enSuivant = (parties: readonly (readonly MorceauDeCarte[])[]): MorceauDeCarte[] =>
  parties.filter((partie) => partie.length > 0).flatMap((partie, rang) => (rang === 0 ? [...partie] : [morceauTexte(' '), ...partie]));

/** Un chemin dont les segments de ces rangs prennent la marque ; une marque sur tous les segments ne dit rien et se tait. */
export function cheminMarque(chemin: string, rangs: readonly number[], marque: MarqueDeSegment, collection: string | null): Mention {
  const base = collection === null ? mentionDeToken(chemin) : mentionDeVariable(collection, chemin);
  const marques = rangs.length > 0 && rangs.length < chemin.split('/').length ? rangs : [];
  return { ...base, segments: base.segments.map((segment) => (segment.parties === undefined ? segment : { ...segment, parties: segment.parties.map((partie, rang) => (marques.includes(rang) ? { ...partie, marque } : partie)) })) };
}

function mentionDeVariante(nom: string, contexte: ContexteDeCartes): Mention | null {
  return mentionDUneVariante(contexte.composant, contexte.variants, nom);
}

/** Les morceaux de la colonne d'aujourd'hui : un layer ou une valeur en dur, un chemin dont les segments à retirer sont marqués. */
function avantDeLaLigne(ligne: LigneDeCarte): MorceauDeCarte[] {
  const { sorte } = ligne.correction;
  if (ligne.correction.apres.nom === 'choix-icone') return [morceauTexte(ligne.avant)];
  if (ligne.absence === true) return [morceauTexte(ligne.avant)];
  if (sorte === 'exposition-instance') return [morceauMention(mentionDuLayerNomme(ligne.avant))];
  if (sorte === 'nom-de-calque') return [morceauMention(mentionDuLayerNomme(ligne.avant))];
  if (sorte === 'nom-de-valeur') return [morceauEmphase(ligne.avant)];
  if (sorte === 'mot-de-variante') return [morceauMention(cheminMarque(ligne.avant, ligne.marquesAvant, 'retenu', null))];
  if (ligne.enDur === true) return [morceauMention(mentionDeValeurEnDur(ligne.avant))];
  return [morceauMention(cheminMarque(ligne.avant, ligne.marquesAvant, 'retire', null))];
}

/** Les morceaux de la colonne d'après : le layer renommé, la valeur renommée ou la règle, ou le token vers lequel la ligne lie. */
function apresDeLaLigne(ligne: LigneDeCarte, composant: string): MorceauDeCarte[] {
  const { sorte, apres } = ligne.correction;
  // Une valeur de variante se lit avec le composant qui la porte ; « Aucune valeur » (clé vide) se lit seule.
  if (sorte === 'mot-de-variante') {
    const porteur = apres.cle === '' ? null : mentionDesVariants(composantDeLaReponse(apres.cle, composant), [], [composantDeLaReponse(apres.cle, composant)]);
    return porteur === null ? [morceauTexte(ligne.apres)] : [morceauMention(porteur), morceauTexte(` ${ligne.apres}`)];
  }
  if (sorte === 'exposition-instance') return [morceauMention(mentionDuLayerNomme(ligne.apres))];
  if (sorte === 'nom-de-calque') return [morceauMention(mentionDuLayerNomme(ligne.apres))];
  if (sorte === 'nom-de-valeur' || sorte === 'regles' || sorte === 'texte-modifiable') return [morceauEmphase(ligne.apres)];
  return [morceauMention(cheminMarque(ligne.apres, ligne.marquesApres, 'retenu', apres.collection ?? null))];
}

function ligneDeGroupe(groupe: GroupeDeTaille): LigneDeValeurs {
  const valeurApres = groupe.valeurApres === null ? [] : [morceauTexte(` ${T.enPixels(groupe.valeurApres)}`)];
  return {
    id: groupe.cle,
    qui: [morceauMention(mentionDuLayerNomme(groupe.layer)), ...(groupe.fois > 1 ? [morceauTexte(` ${T.fois(groupe.fois)}`)] : [])],
    avant: [morceauMention(mentionDeValeurEnDur(groupe.valeur === null ? T.enDur(groupe.champ) : T.enPixels(groupe.valeur)))],
    apres: [morceauMention(groupe.collection === null ? mentionDeToken(groupe.apres) : mentionDeVariable(groupe.collection, groupe.apres)), ...valeurApres],
  };
}

/** Une liaison dont la variable n'est pas publiée : le layer et la variante comme Figma les nomme, la variable, et pourquoi elle attend. */
function ligneEnAttente(entree: LigneEnAttente, rang: number, contexte: ContexteDeCartes): LigneDeValeurs {
  const variante = entree.variant === null ? null : mentionDeVariante(entree.variant, contexte);
  const avant: MorceauDeCarte[] = [
    ...(entree.layer === null ? [] : [morceauMention(mentionDuLayerNomme(entree.layer))]),
    ...(entree.layer !== null && entree.variant !== null ? [morceauTexte(' ')] : []),
    ...(entree.variant === null ? [] : [variante === null ? morceauTexte(entree.variant) : morceauMention(variante)]),
    ...(entree.layer === null && entree.variant === null ? [morceauTexte(T.layers([], 1))] : []),
  ];
  const statut = entree.ambigue === true ? TEXTES_PREPARATION.preparationLiaisonAmbigue : TEXTES_PREPARATION.preparationLiaisonNonPubliee;
  return { id: `attente:${rang}`, sansCase: true, avant, apres: [morceauMention(mentionDeToken(entree.variable)), morceauTexte(` ${statut}`)] };
}

/** L'encart de valeurs de la carte, et les corrections que la case de chaque ligne coche. */
function encartDeLaCarte(carte: CarteDeCorrections, contexte: ContexteDeCartes, options: OptionsDeCorrection): { encart: EncartDeCarte; idsDeLigne: Map<string, readonly string[]> } | null {
  const idsDeLigne = new Map<string, readonly string[]>();
  const lignes: LigneDeValeurs[] = [];
  const coche = (ids: readonly string[]): { cochee?: false } => (ids.every((id) => options.cochees.has(id)) ? {} : { cochee: false });
  let titreQui: string | undefined;
  if (carte.groupes !== undefined) {
    titreQui = T.colonneLayer;
    for (const groupe of carte.groupes) {
      idsDeLigne.set(groupe.cle, groupe.ids);
      lignes.push({ ...ligneDeGroupe(groupe), ...coche(groupe.ids) });
    }
  } else {
    const montrees = carte.uneLigne === true ? carte.lignes.slice(0, 1) : carte.lignes;
    for (const ligne of montrees) {
      const ids = carte.uneLigne === true ? carte.lignes.map((entree) => entree.id) : [ligne.id];
      idsDeLigne.set(ligne.id, ids);
      const variante = ligne.variant.length === 0 ? null : mentionDeVariante(ligne.variant.map(([propriete, valeur]) => paireDeFigma(propriete, valeur)).join(', '), contexte);
      if (variante !== null) titreQui = T.colonneVariante;
      lignes.push({ id: ligne.id, ...(variante === null ? {} : { qui: [morceauMention(variante)] }), avant: avantDeLaLigne(ligne), apres: apresDeLaLigne(ligne, contexte.composant), ...coche(ids) });
    }
  }
  const avecCases = lignes.length > 0 && options.etat !== 'appliquee';
  carte.attente.forEach((entree, rang) => lignes.push(ligneEnAttente(entree, rang, contexte)));
  if (lignes.length === 0) return null;
  const appliquee = options.etat === 'appliquee';
  return {
    idsDeLigne,
    encart: {
      forme: 'valeurs',
      titreAvant: appliquee ? T.avantAppliquee : TEXTES.legendeAujourdhui,
      titreApres: appliquee ? T.maintenant : TEXTES.legendeApres,
      ...(titreQui === undefined ? {} : { titreQui }),
      ...(avecCases ? { cases: true } : {}),
      ...(avecCases && options.inactif ? { casesInactives: true } : {}),
      lignes,
    },
  };
}

/** Le nombre de règles qu'une ligne ajoute à un bloc existant. */
export const reglesAjoutees = ({ correction, constat }: LigneDeCarte): number =>
  (correction.sorte === 'regles' && (correction.apres.nom === 'ajouter' || (correction.apres.nom === 'choix-icone' && !correction.avant)) ? Number(constat?.faits.regles ?? 1) : 0);

/** Deux réponses sur la même icône ne posent qu'une règle. */
export function nombreDeReglesAjoutees(lignes: readonly LigneDeCarte[]): number {
  const icones = lignes.filter((l) => l.correction.apres.nom === 'choix-icone' && !l.correction.avant);
  return new Set(icones.map((l) => `${l.correction.cible.layer}:${l.correction.apres.cle}`)).size
    + lignes.filter((l) => l.correction.apres.nom !== 'choix-icone').reduce((somme, l) => somme + reglesAjoutees(l), 0);
}

/** Les lignes de la carte qui écrivent des règles par cette opération. */
const lignesDeRegles = (carte: CarteDeCorrections, operation: 'ajouter' | 'creer' | 'remplir' | 'choix-icone'): readonly LigneDeCarte[] =>
  carte.lignes.filter(({ correction }) => correction.sorte === 'regles' && correction.apres.nom === operation);

/** Les composants dont la carte peut montrer le bloc de règles : ceux qui l'ont déjà, et, une fois la carte écrite, ceux qui viennent de le recevoir. */
export function composantsDuBloc(carte: CarteDeCorrections, etat?: 'appliquee' | 'annulee'): readonly string[] {
  const lignes = [...lignesDeRegles(carte, 'ajouter'), ...lignesDeRegles(carte, 'choix-icone'), ...(etat === 'appliquee' ? [...lignesDeRegles(carte, 'creer'), ...lignesDeRegles(carte, 'remplir')] : [])];
  return [...new Set(lignes.flatMap(({ correction }) => (correction.cible.layer === undefined ? [] : [correction.cible.layer])))];
}

/** La ligne qui dit, avant l'écriture, dans quel bloc de règles la carte écrit ; vide quand elle n'ajoute ni ne crée de bloc. */
export function ligneDuBlocDeRegles(carte: CarteDeCorrections, etat?: 'appliquee' | 'annulee'): MorceauDeCarte[] {
  if (etat === 'appliquee') return [];
  const ajoutees = [...lignesDeRegles(carte, 'ajouter'), ...lignesDeRegles(carte, 'choix-icone')];
  const lignes = ajoutees.length > 0 ? ajoutees : lignesDeRegles(carte, 'creer');
  const nom = lignes[0]?.constat?.faits.composant;
  if (typeof nom !== 'string' || nom === '') return [];
  // Le composant se cite par son nom seul : sans variants, il n'a que lui-même pour variante, et la mention existe toujours.
  const mention = mentionDesVariants(nom, [], [nom])!;
  const regles = nombreDeReglesAjoutees(ajoutees);
  const phrase = ajoutees.length > 0 ? T.blocDeReglesExistant(regles) : T.blocDeReglesACreer;
  return [morceauTexte(phrase.debut), morceauMention(mention), morceauTexte(phrase.fin)];
}

/** Le bouton qui mène au bloc de règles : comme Sélectionner, il reste actif sur une analyse seulement périmée. */
function boutonDuBloc(composants: readonly string[], phrase: string, options: Pick<OptionsDeCorrection, 'inactif' | 'selectionPermise'>, principale: boolean): ActionDeCarte[] {
  if (composants.length === 0) return [];
  return [{
    id: ACTIONS_DE_CORRECTION.montrerLesRegles, libelle: T.montrerLeBlocDeRegles, ...(principale ? { principale: true } : {}),
    inactive: options.inactif && options.selectionPermise !== true, ...(phrase === '' ? {} : { nomAccessible: `${T.montrerLeBlocDeRegles} : ${phrase}` }),
  }];
}

/** La propriété sans son layer : « Fill du layer icon » devient « Fill », quand la carte cite déjà le layer ailleurs. */
function sansLeLayer(morceaux: readonly Morceau[]): Morceau[] {
  const texte = morceaux.flatMap((morceau) => (typeof morceau === 'string' ? [morceau] : [])).join('');
  const champs = new Set(texte.split(/,\s*/).map((champ) => champ.replace(/\s*du layer\s*$/, '').trim()).filter((champ) => champ !== ''));
  return [[...champs].join(', ')];
}

/**
 * La conséquence : ce que la ligne grise disait après les lieux, les variables en attente, puis la propriété et la règle que la carte
 * relit (la carte est toujours dépliée, ces faits ne se cachent plus derrière un clic). Quand le layer de la propriété paraît déjà ailleurs dans la carte, la propriété ne dit que le champ.
 */
function consequenceDeLaCarte(carte: CarteDeCorrections, reste: readonly MorceauDeCarte[], contexte: ContexteDeCartes, champSeul: boolean, etat?: 'appliquee' | 'annulee'): MorceauDeCarte[] | undefined {
  const enAttente = variablesNonPublieesDeLaListe(carte.attente);
  const attente = enAttente === 0 ? [] : [morceauTexte(`${TEXTES_PREPARATION.preparationVariablesNonPubliees(enAttente)} ${TEXTES_PREPARATION.preparationPublierPourLier(contexte.library ?? null)}`)];
  const faits = carte.faits.map(({ etiquette, valeur, morceaux }) => [morceauTexte(`${etiquette} : `), ...(morceaux === undefined ? [morceauTexte(valeur)] : enMorceaux(champSeul ? sansLeLayer(morceaux) : morceaux, contexte)), ...(/[.!?]$/.test(valeur) ? [] : [morceauTexte('.')])]);
  const consequence = enSuivant([reste, ligneDuBlocDeRegles(carte, etat), attente, ...faits]);
  return consequence.length === 0 ? undefined : consequence;
}

/** Appliquer dit le nombre de liaisons de la carte quand elle en écrit plusieurs ; sinon il garde son mot seul. */
function libelleDAppliquer(carte: CarteDeCorrections, options: OptionsDeCorrection): string {
  if (options.etat === 'annulee') return T.appliquerDeNouveau;
  const cochees = carte.lignes.filter((ligne) => options.cochees.has(ligne.id) && ligne.correction.sorte === 'liaison');
  const toutesLiaisons = carte.lignes.every((ligne) => ligne.correction.sorte === 'liaison');
  return toutesLiaisons && carte.lignes.length > 1 && cochees.length > 0 ? T.appliquerLiaisons(cochees.length) : T.appliquer;
}

/** Les actions : Appliquer (le bouton bordé), Sélectionner, puis sous « ⋯ » Ignorer et Ne plus proposer. */
function actionsDeLaCarte(carte: CarteDeCorrections, options: OptionsDeCorrection): ActionDeCarte[] {
  const phrase = texteDeLaPhrase(carte.phrase) || carte.lignes[0]?.apres || '';
  const proposable = carte.lignes.length > 0 && options.etat !== 'appliquee';
  const actions: ActionDeCarte[] = [];
  if (proposable) {
    actions.push({
      id: ACTIONS_DE_CORRECTION.appliquer, libelle: libelleDAppliquer(carte, options), principale: true,
      inactive: options.inactif || !carte.lignes.some((ligne) => options.cochees.has(ligne.id)), nomAccessible: T.appliquerLaCarte(carte.lignes[0].apres),
    });
  }
  actions.push(...boutonSelectionner(carte.layers, phrase, options, !proposable));
  actions.push(...boutonDuBloc(composantsDuBloc(carte, options.etat), phrase, options, !proposable && actions.length === 0));
  if (options.etat === 'appliquee') return actions;
  actions.push(...actionGarder(carte.constats, phrase, options, false));
  const regles = carte.constats.length > 0 && carte.constats.every((constat) => constat.limite !== true
    && (constat.code === 'C43' || (constat.code === 'C45' && (constat.faits.ecart === 'sans-regle' || constat.faits.ecart === 'sans-valeur'))));
  if (options.sansIgnorer === true) return actions;
  if (regles) actions.push({ id: ACTIONS_DE_CORRECTION.ignorer, libelle: TEXTES.aFaireDuComposant.ignorer, rare: true, inactive: options.inactif, nomAccessible: TEXTES.aFaireDuComposant.ignorerCeConstat(phrase) });
  if (carte.constats.length > 0) {
    actions.push({ id: ACTIONS_DE_CORRECTION.nePlusProposer, libelle: T.nePlusProposer(carte.layers.length), rare: true, inactive: options.inactif });
  }
  return actions;
}

/** La carte d'une règle de corrections, avec les corrections que chaque ligne de son encart coche. */
export function carteDeCorrection(carte: CarteDeCorrections, contexte: ContexteDeCartes, options: OptionsDeCorrection): CarteDeCorrectionPrete {
  const modele = carte.origine === 'modele';
  const { ou, reste } = separerLeLieu(enMorceaux(carte.meta, contexte));
  const quoi = carte.jetons === null ? enMorceaux(carte.phrase, contexte) : [morceauEmphase(carte.jetons[0]), morceauTexte(` ${glypheDe('avant-apres')} `), morceauEmphase(carte.jetons[1])];
  const detail = encartDeLaCarte(carte, contexte, options);
  const actions = actionsDeLaCarte(carte, options);
  const donnees = (champSeul: boolean): CarteDeConstat => {
    const consequence = modele ? undefined : consequenceDeLaCarte(carte, reste, contexte, champSeul, options.etat);
    return {
      id: carte.cle,
      tete: { gabarit: modele ? 'modele' : 'correction' },
      ...(options.etat === undefined ? {} : { etat: options.etat }),
      ...(modele && reste.length > 0 ? { meta: aplatirLesMorceaux(reste) } : {}),
      ou,
      ...(quoi.length === 0 ? {} : { quoi }),
      ...(consequence === undefined ? {} : { consequence }),
      ...(detail === null ? {} : { encart: detail.encart }),
      ...(actions.length === 0 ? {} : { actions }),
    };
  };
  const mentionsDeLaPropriete = carte.faits.filter(({ etiquette }) => etiquette === T.propriete).flatMap(({ morceaux }) => morceaux ?? [])
    .flatMap((morceau) => (typeof morceau !== 'string' && 'mention' in morceau ? [texteDeLaMention(morceau.mention)] : []));
  const repetees = new Set(objetsRepetes(donnees(false)).map(texteDeLaMention));
  const champSeul = mentionsDeLaPropriete.some((texte) => repetees.has(texte));
  return { idsDeLigne: detail?.idsDeLigne ?? new Map(), carte: sansRepetition(donnees(champSeul)) };
}
