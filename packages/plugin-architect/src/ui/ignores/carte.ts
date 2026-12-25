/**
 * Les données de la carte commune pour les constats à faire dans Figma, les informations, les bloquants et les ignorés : une
 * `CarteDeConstat` du kit (`referentiel/carte.ts`) que le socle dessine (`creerCarteDeConstat`). La structure libre masque Ignorer. Ce fichier ne pose aucun nœud du DOM.
 *
 * La tête dit la gravité du constat. La ligne Où range les mentions du lieu (`lieuDe`), du plus large au plus précis ; une section du
 * composant que le kit nomme en texte (« Tokens du composant », « Toutes les variantes ») devient la collection ou les variantes qu'elle
 * désigne. Ce que le lieu ajoute en texte (les éléments d'un constat du moteur, une mesure, le style attendu) passe dans l'encart liste,
 * avec les lignes que le kit range sous la phrase. Un objet paraît une fois par carte : une mention de la ligne Où que la phrase ou
 * l'encart cite aussi quitte la ligne Où.
 *
 * Un détail du kit devient l'encart de la carte. La paire de tokens (`paire`) est un encart de valeurs, aujourd'hui face à ce qu'UCM
 * attend ; une mesure de contraste (`mesure`, puis `autres-modes`) est un encart mesure, une ligne par mode ; les alias à modifier et
 * le texte que le lieu ajoute sont des lignes d'un encart liste. Une carte a un seul encart : le texte qui ne tient pas dans
 * l'encart choisi suit la conséquence.
 */
import { mentionDeCollection, mentionDesModes, mentionDeToken, morceauEmphase, morceauMention, morceauTexte, objetsRepetes, type ActionDeCarte, type CarteDeConstat, type EncartDeCarte, type LigneDeMesure, type Mention, type Morceau } from '@ucm-kit/core/referentiel';
import { morceauxDePhrase, type DetailDePhrase } from '@ucm-kit/core/controles';

import type { Constat } from '../../messages/commun';
import type { MorceauDeLieu, VariantDuJeu } from '../composant/variants';
import { mentionDesVariants, mentionDUneVariante, mentionDuLayerNomme } from '../mentions';
import { TEXTES } from '../textes';
import { TEXTES_PREPARATION } from '../textes/preparation';
import type { LigneDInformation } from '../panneau/informations';
import type { CarteDAFaire, ContexteDAFaire, ModeleDeCarte } from './modele';

const T = TEXTES.aFaireDuComposant;
const TE = TEXTES.elementsDuPanneau;

/** Les identifiants des actions d'une carte à faire, que `GestesDeCarte.action` reçoit. */
export const ACTIONS_DE_CARTE = { selectionner: 'selectionner', ignorer: 'ignorer', nePlusIgnorer: 'ne-plus-ignorer', proposer: 'proposer', garder: 'garder', nePlusGarder: 'ne-plus-garder' } as const;

export interface OptionsDeCarte {
  /** Les layers que le plugin a sélectionnés depuis le dernier changement de sélection de Figma. */
  readonly selectionnes: readonly string[];
  /** L'analyse est périmée ou provisoire : les boutons qui agissent sont grisés. */
  readonly inactif: boolean;
  /** Sélectionner reste actif malgré `inactif` : l'analyse est finale, seulement périmée (`selectionPermise`). */
  readonly selectionPermise?: boolean;
  /** Structure libre : aucune clé d'Ignorer ne s'écrit, la carte n'a ni Ignorer ni Ne plus proposer. */
  readonly sansIgnorer?: boolean;
}

const cle = (mention: Mention): string => `${mention.sorte}\u0000${mention.segments.map((segment) => segment.texte).join('\u0001')}`;

/** La ligne Où d'un lieu, et ce que le lieu dit en texte au-delà des mentions. */
function ouEtComplements(lieu: readonly MorceauDeLieu[], contexte: Pick<ContexteDAFaire, 'composant' | 'variants'>): { ou: Mention[]; complements: string[] } {
  const ou: Mention[] = [];
  const complements: string[] = [];
  const toutesLesVariantes = (): void => {
    const variantes = mentionDesVariants(contexte.composant, contexte.variants, []);
    if (variantes !== null) ou.push(variantes);
  };
  for (const morceau of lieu) {
    if (typeof morceau === 'string') {
      if (morceau === ', ') continue;
      if (morceau === T.sectionTokens) ou.push(mentionDeCollection('Components'));
      else if (morceau === T.sectionVariants || morceau === T.toutesLesVariantes) toutesLesVariantes();
      else if (morceau !== '') complements.push(morceau);
    } else if ('mention' in morceau) ou.push(morceau.mention);
    else {
      const nom = morceau.puces.map(([propriete, valeur]) => `${propriete}=${valeur}`).join(', ');
      const mention = mentionDUneVariante('', contexte.variants as readonly VariantDuJeu[], nom);
      if (mention !== null) ou.push(mention);
    }
  }
  return { ou, complements };
}

const texteSimple = (texte: string): Morceau[] => morceauxDePhrase(texte, []);

type DetailDeMesure = Extract<DetailDePhrase, { sorte: 'mesure' }>;
type DetailDePaire = Extract<DetailDePhrase, { sorte: 'paire' }>;

/**
 * L'encart mesure : une ligne par mode, la ligne courante (celle de la phrase) à sa place, avec l'aperçu quand le relevé garde les
 * couleurs. Une mesure sans mode lisible (une seule combinaison mesurée) n'a pas de clé de ligne : une ligne de liste dit alors le
 * rapport et le seuil, comme la carte d'avant.
 */
function encartDeMesure(mesure: DetailDeMesure, details: readonly DetailDePhrase[]): EncartDeCarte {
  const autres = details.flatMap((detail) => (detail.sorte === 'autres-modes' ? detail.mesures : []));
  const modes = [mesure.modes, ...autres.map(({ mode }) => mode)].map((mode) => (mode === '' ? null : mentionDesModes(mode)));
  if (modes.includes(null)) {
    return { forme: 'liste', lignes: [[morceauEmphase(mesure.rapport), morceauTexte(`, ${T.seuilSeul(mesure.seuil)}`)]] };
  }
  const gauche = (mode: string): Mention => mentionDesModes(mode)!;
  const courante: LigneDeMesure = {
    gauche: gauche(mesure.modes), ...(mesure.echantillon === null ? {} : { fond: mesure.echantillon.fond, encre: mesure.echantillon.premierPlan }),
    ratio: mesure.rapport, tenu: mesure.tenu, courante: true,
  };
  const autre = ({ mode, rapport, tenu }: { mode: string; rapport: string; tenu: boolean }): LigneDeMesure => ({ gauche: gauche(mode), ratio: rapport, tenu });
  const lignes: LigneDeMesure[] = autres.some(({ mode }) => mode === mesure.modes)
    ? autres.map((suivante) => (suivante.mode === mesure.modes ? courante : autre(suivante)))
    : [courante, ...autres.map(autre)];
  return { forme: 'mesure', seuil: mesure.seuil, titres: T.titresDeMesure, lignes };
}

/** L'encart de valeurs d'une paire de tokens : la ligne dit le token d'aujourd'hui et celui qu'UCM attend. */
function encartDePaire(paire: DetailDePaire): EncartDeCarte {
  return {
    forme: 'valeurs', titreAvant: T.paireAujourdhui, titreApres: paire.titreApres === 'a-creer' ? T.paireACreer : T.pairePrevu,
    lignes: [{ id: 'paire', avant: [morceauMention(paire.avant)], apres: [morceauMention(paire.apres)] }],
  };
}

/** Les alias à modifier et le texte que le lieu ajoute, en lignes d'un encart liste. */
function encartDeListe(complements: readonly string[], details: readonly DetailDePhrase[]): EncartDeCarte | undefined {
  const alias = details.flatMap((detail) => (detail.sorte === 'alias' ? detail.lignes.map(texteSimple) : []));
  const lignes = [...complements.map(texteSimple), ...alias];
  if (lignes.length === 0) return undefined;
  return { forme: 'liste', ...(complements.length === 0 ? { titre: T.aliasAModifier } : {}), lignes };
}

/** L'encart d'une carte et ce qui n'y tient pas. La paire passe avant la mesure, la mesure avant la liste. */
function encartEtReste(complements: readonly string[], details: readonly DetailDePhrase[]): { encart?: EncartDeCarte; reste: Morceau[][] } {
  const paire = details.find((detail): detail is DetailDePaire => detail.sorte === 'paire');
  const mesure = details.find((detail): detail is DetailDeMesure => detail.sorte === 'mesure');
  const sousLeSeuil = details.flatMap((detail) => (detail.sorte === 'autres-modes-sous-le-seuil' ? [texteSimple(detail.texte)] : []));
  const choisi = paire !== undefined ? encartDePaire(paire) : mesure !== undefined ? encartDeMesure(mesure, details) : undefined;
  if (choisi !== undefined) return { encart: choisi, reste: [...complements.map(texteSimple), ...sousLeSeuil] };
  const liste = encartDeListe(complements, details);
  return { ...(liste === undefined ? {} : { encart: liste }), reste: sousLeSeuil };
}

/** La conséquence que le kit donne, suivie de ce que l'encart ne porte pas : une phrase par ligne, sans doublon. */
function consequenceAvecLeReste(consequence: readonly Morceau[] | undefined, reste: readonly Morceau[][]): Morceau[] | undefined {
  if (reste.length === 0) return consequence === undefined ? undefined : [...consequence];
  const lignes = [...(consequence === undefined ? [] : [consequence]), ...reste];
  return lignes.flatMap((ligne, rang) => (rang === 0 ? [...ligne] : [morceauTexte(' '), ...ligne]));
}

/** Retire de la ligne Où ce que le reste de la carte cite : un objet paraît une fois. */
export function sansRepetition(carte: CarteDeConstat): CarteDeConstat {
  const gardees = carte.ou.filter((mention, rang) => carte.ou.findIndex((autre) => cle(autre) === cle(mention)) === rang)
    .filter((mention) => !objetsRepetes({ ...carte, ou: [mention] }).some((citee) => cle(citee) === cle(mention)));
  return gardees.length === carte.ou.length ? carte : { ...carte, ou: gardees };
}

const nom = (valeur: string | number | undefined): string | null => (typeof valeur === 'string' && valeur !== '' ? valeur : null);

/** Le mot du geste « Garder » d'un constat : la couleur d'Icon (ou du composant posé) pour C92, le composant interne pour C87, les variants sans l'instance pour C42, la couleur sinon (C88). */
export function libelleDeGarde(constat: Pick<Constat, 'code' | 'faits'>): string {
  if (constat.faits.perteDePiece === 1) return T.garderTelQuel;
  if (constat.code === 'C42') return T.cEstVoulu;
  if (constat.code === 'C92') return T.garderLaCouleurDe(nom(constat.faits.icone) ?? nom(constat.faits.composant) ?? 'Icon');
  return constat.code === 'C87' ? T.garderLaCouleurDuComposantInterne : T.garderCetteCouleur;
}

/**
 * Le geste « Garder » d'une carte : seulement quand chaque constat qu'elle réunit est `gardable` (`Constat.gardable` du kit dit lesquels). Il est le bouton
 * principal quand la carte n'en a pas d'autre (À faire), un bouton ordinaire à côté de Lier ou d'Appliquer sinon. La structure libre n'écrit
 * aucune clé d'Ignorer : rien à garder.
 */
export function actionGarder(constats: readonly Constat[], phrase: string, { inactif, sansIgnorer }: Pick<OptionsDeCarte, 'inactif' | 'sansIgnorer'>, principale: boolean): ActionDeCarte[] {
  if (sansIgnorer === true || constats.length === 0 || !constats.every((constat) => constat.gardable === true && constat.limite !== true)) return [];
  const libelle = libelleDeGarde(constats[0]);
  return [{ id: ACTIONS_DE_CARTE.garder, libelle, ...(principale ? { principale: true } : {}), inactive: inactif, nomAccessible: T.garderCeConstat(libelle, phrase) }];
}

export function boutonSelectionner(layers: readonly string[], phrase: string, { selectionnes, inactif, selectionPermise }: Pick<OptionsDeCarte, 'selectionnes' | 'inactif' | 'selectionPermise'>, principale: boolean): ActionDeCarte[] {
  if (layers.length === 0) return [];
  const fait = layers.every((layer) => selectionnes.includes(layer));
  return [{
    id: ACTIONS_DE_CARTE.selectionner, libelle: fait ? TE.selectionnes : TE.selectionner, ...(principale ? { principale: true } : {}),
    inactive: (inactif && selectionPermise !== true) || fait, nomAccessible: fait ? TE.layersSelectionnes(phrase) : TE.selectionnerLesLayers(phrase),
  }];
}

/**
 * La carte d'un modèle (C81) : un variant lie déjà des layers que d'autres variants gardent en dur. La phrase dit le nombre de layers, la
 * conséquence cite le variant modèle, l'encart liste chaque layer avec son champ et le token qu'il porte dans le modèle. « Proposer les
 * liaisons » demande au sandbox de les calculer ; Sélectionner suit. Une carte sans liaison lue n'a pas d'encart.
 */
function carteDuModele(carte: CarteDAFaire, modele: ModeleDeCarte, options: OptionsDeCarte, proposee: boolean): CarteDeConstat {
  const sansPhrase = carte.phrase.replace(/`/g, '');
  const lieu = carte.lieu.flatMap((morceau): Morceau[] => (typeof morceau === 'string' ? texteSimple(morceau) : 'mention' in morceau ? [morceauMention(morceau.mention)] : []));
  const encart: EncartDeCarte | undefined = modele.lignes.length === 0 ? undefined : {
    forme: 'valeurs', titreAvant: T.modeleLayer, titreApres: T.modeleToken,
    lignes: modele.lignes.map((ligne, rang) => ({
      id: `modele:${rang}`,
      avant: [morceauMention(mentionDuLayerNomme(ligne.layer)), morceauTexte(` ${ligne.champ}`)],
      apres: [morceauMention(mentionDeToken(ligne.token))],
    })),
  };
  const actions: ActionDeCarte[] = [
    { id: ACTIONS_DE_CARTE.proposer, libelle: T.proposerLesLiaisons, principale: true, inactive: options.inactif || proposee, nomAccessible: T.proposerLesLiaisonsDe(sansPhrase) },
    ...boutonSelectionner(carte.aSelectionner, sansPhrase, options, false),
  ];
  return sansRepetition({
    id: carte.constat.id,
    tete: { gravite: carte.constat.type },
    ou: [],
    quoi: carte.quoi,
    ...(lieu.length === 0 ? {} : { consequence: lieu }),
    ...(encart === undefined ? {} : { encart }),
    actions,
  });
}

/**
 * La carte d'un constat à faire dans Figma : Sélectionner puis Ignorer. Une limite de lecture n'a pas d'Ignorer. Un constat `gardable` (C87, C88, C92
 * avec une couleur liée) a Garder pour bouton principal, à côté de Sélectionner, et Ignorer sous « ⋯ ». Une carte de modèle (C81)
 * a « Proposer les liaisons » à la place d'Ignorer ; `proposee` dit que la demande est partie.
 */
export function carteDeConstat(carte: CarteDAFaire, contexte: ContexteDAFaire, options: OptionsDeCarte, proposee = false): CarteDeConstat {
  if (carte.modele !== undefined) return carteDuModele(carte, carte.modele, options, proposee);
  const { constat } = carte;
  const sansPhrase = carte.phrase.replace(/`/g, '');
  const { ou, complements } = ouEtComplements(carte.lieu, contexte);
  const { encart, reste } = encartEtReste(complements, carte.details);
  const consequence = consequenceAvecLeReste(carte.consequence, reste);
  const garder = actionGarder(carte.groupe, sansPhrase, options, true);
  const actions: ActionDeCarte[] = [...garder, ...boutonSelectionner(carte.aSelectionner, sansPhrase, options, garder.length === 0)];
  if (constat.limite !== true && options.sansIgnorer !== true) {
    const seul = carte.groupe.length === 1 && constat.layers.length === 1;
    actions.push({ id: ACTIONS_DE_CARTE.ignorer, libelle: seul ? T.ignorerCeLayer : T.ignorer, ...(garder.length > 0 ? { rare: true } : {}), inactive: options.inactif, nomAccessible: T.ignorerCeConstat(sansPhrase) });
  }
  return sansRepetition({
    id: constat.id,
    tete: { gravite: constat.type },
    ou,
    quoi: carte.quoi,
    ...(consequence === undefined ? {} : { consequence }),
    ...(encart === undefined ? {} : { encart }),
    ...(carte.geste === undefined ? {} : { geste: constat.code === 'C42' && garder.length > 0 ? [...carte.geste, ...texteSimple(` ${T.siCEstVoulu}`)] : carte.geste }),
    ...(actions.length === 0 ? {} : { actions }),
  });
}

/** La carte d'un constat ignoré : la tête garde la gravité, l'état dit « Ignoré dans ce fichier », Ne plus ignorer est la seule action. */
export function carteIgnoree(carte: CarteDAFaire, contexte: ContexteDAFaire, options: OptionsDeCarte): CarteDeConstat {
  const { ou } = ouEtComplements(carte.lieu, contexte);
  return sansRepetition({
    id: carte.constat.id,
    tete: { gravite: carte.constat.type },
    etat: 'ignoree',
    ou,
    quoi: carte.quoi,
    actions: [{ id: ACTIONS_DE_CARTE.nePlusIgnorer, libelle: T.nePlusIgnorer, inactive: options.inactif, nomAccessible: T.nePlusIgnorerCeConstat(carte.phrase.replace(/`/g, '')) }],
  });
}

/**
 * La carte d'un écart gardé tel quel : la tête verte d'une carte appliquée dit « Gardé tel quel », Ne plus garder est la seule action. Le mode
 * Composant (`carteGardee`) et le mode Tokens (`structure/carte.ts`) la bâtissent ici : `phrase` est la phrase sans mise en forme, pour le nom accessible.
 */
export function carteDeGarde({ id, gravite, ou, quoi, phrase, inactif }: { id: string; gravite: Constat['type']; ou: CarteDeConstat['ou']; quoi: CarteDeConstat['quoi']; phrase: string; inactif: boolean }): CarteDeConstat {
  return sansRepetition({
    id,
    tete: { gravite },
    etat: 'gardee',
    ou,
    quoi,
    actions: [{ id: ACTIONS_DE_CARTE.nePlusGarder, libelle: T.nePlusGarder, inactive: inactif, nomAccessible: T.nePlusGarderCeConstat(phrase) }],
  });
}

/** La carte d'un constat gardé tel quel du mode Composant. */
export function carteGardee(carte: CarteDAFaire, contexte: ContexteDAFaire, options: OptionsDeCarte): CarteDeConstat {
  const { ou } = ouEtComplements(carte.lieu, contexte);
  return carteDeGarde({ id: carte.constat.id, gravite: carte.constat.type, ou, quoi: carte.quoi, phrase: carte.phrase.replace(/`/g, ''), inactif: options.inactif });
}

/** La carte d'une information : sa phrase et son lieu, Sélectionner quand elle vise des layers. Ni Ignorer, ni geste. */
export function carteDInformation(ligne: LigneDInformation, contexte: Pick<ContexteDAFaire, 'composant' | 'variants'>, options: OptionsDeCarte): CarteDeConstat {
  const { ou, complements } = ouEtComplements(ligne.lieu, contexte);
  const { encart } = encartEtReste(complements, []);
  return sansRepetition({
    id: ligne.constat.id,
    tete: { gravite: 'info' },
    ou,
    quoi: ligne.quoi,
    ...(encart === undefined ? {} : { encart }),
    ...(ligne.constat.layers.length === 0 ? {} : { actions: boutonSelectionner(ligne.constat.layers, ligne.phrase.replace(/`/g, ''), options, true) }),
  });
}

/** La carte du composant sans token : l'analyse le dit, aucun constat du kit ne le porte. Rien à ignorer, rien à sélectionner. */
export function carteSansTokens(composant: string, variantes: Mention | null, nombreDeVariantes: number, layers: number): CarteDeConstat {
  const [resume, prochaineEtape] = TEXTES_PREPARATION.preparationAlerteMeta(nombreDeVariantes, layers, composant);
  return {
    id: 'sans-tokens',
    tete: { gravite: 'corriger' },
    ou: variantes === null ? [] : [variantes],
    quoi: texteSimple(TEXTES_PREPARATION.preparationAlerteTexte(composant)),
    consequence: texteSimple(variantes === null ? resume : TEXTES_PREPARATION.preparationAlerteLayers(layers)),
    geste: texteSimple(prochaineEtape),
  };
}
