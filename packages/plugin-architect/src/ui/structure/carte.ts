/**
 * Les données de la carte commune pour la structure du thème : une `CarteDeConstat` du kit (`referentiel/carte.ts`) que le socle dessine
 * (`creerCarteDeConstat`). Ce fichier ne pose aucun nœud du DOM, hors l'intertitre des sections.
 *
 * Un constat à faire dans Figma : la tête dit la gravité, ou le gabarit question quand le constat pose une question. La ligne Où range
 * le lieu, du plus large au plus précis (la variable, puis son mode ou sa valeur) ; un lieu de plusieurs variables passe dans l'encart
 * liste, car la ligne Où ne dit que des niveaux. La phrase cite ses chemins par leur mention. Les faits, les variables d'une carte
 * groupée et les variables du lieu sont les lignes de l'encart liste. Les réponses d'une question sont l'encart choix : la première est
 * choisie quand le constat s'écrit (une palette, une cible de charte, la variable d'un rôle en double), et les réponses restent grisées
 * quand le designer la donne dans la fenêtre Variables de Figma. Ignorer pour la palette et Ignorer dans tout le fichier sont sous « ⋯ ».
 *
 * Une correction : une ligne de l'encart de valeurs par correction, avec sa case. Le pied commun (`tokens/cochage.ts`) écrit ce qui est
 * coché ; aucune carte n'a son propre Appliquer, car les renommages passent avant. Un objet paraît une fois par carte : une mention de la
 * ligne Où que le reste de la carte cite quitte la ligne Où (`sansRepetition`).
 */
import { enListe, regrouperLesCartesDAlias, TEXTES_DU_VOCABULAIRE } from '@ucm-kit/core/controles';
import type { Constat } from '../../messages/commun';
import type { CarteDeSection } from '../virtualisation';
import {
  collectionUcmReconnue, mentionDeCollection, mentionDeMode, mentionDePalette, mentionDeScope, mentionDeValeurEnDur, mentionDeVariable, morceauDiscret, morceauEmphase, morceauMention, morceauTexte,
  type ActionDeCarte, type CarteDeConstat, type EncartDeCarte, type LigneDeValeurs, type Mention, type Morceau as MorceauDeCarte, type ReponseDeChoix,
} from '@ucm-kit/core/referentiel';
import { cheminMarque } from '../corrections/carte';
import { ACTIONS_DE_CARTE, carteDeGarde, sansRepetition } from '../ignores/carte';
import { TEXTES } from '../textes';
import { TEXTES_STYLES_LIES as TEXTES_LIES } from '../textes/stylesLies';
import {
  morceauxCites, nomDesCibles, phraseDesAliasEntreGroupes, phraseDesCibles, phraseDUnModeCroise, phraseDuTexteAvecEspace, segmentsQuiChangent,
  type CarteDeCrans, type CarteDeModes, type CarteDeScopes, type CarteDeVariables, type ChoixDeCarte, type ConstatAFaire, type LigneDeCorrection, type MorceauDeLieu,
} from './lecture';
import { mentionDeStyle } from './stylesEnDur';
import type { CarteDeStyleLie, ChampDeStyleLie } from './stylesLies';

const COLLECTION_DU_THEME = 'theme';

export function creerIntertitre(texte: string): HTMLElement {
  const intertitre = document.createElement('div');
  intertitre.className = 'intertitre-structure';
  const titre = document.createElement('h2');
  titre.textContent = texte;
  intertitre.append(titre);
  return intertitre;
}

/** Les identifiants des actions d'une carte de structure, que `GestesDeCarte.action` reçoit. */
export const ACTIONS_DE_STRUCTURE = {
  choisir: 'choisir', ignorerPourLaPalette: 'ignorer-pour-la-palette', ignorerDansLeFichier: 'ignorer-dans-le-fichier', nePlusIgnorer: 'ne-plus-ignorer', garderUnEcart: 'garder-un-ecart', nePlusGarder: ACTIONS_DE_CARTE.nePlusGarder,
} as const;

/**
 * Le surface et l'encre des aperçus du texte des boutons : le texte noir se pose sur une surface claire, le blanc sur une surface foncée.
 * Les relevés de structure ne donnent pas la couleur du bouton, l'aperçu montre donc ces deux surfaces fixes.
 */
const APERCU_DU_TEXTE = {
  noir: { fond: '#d4dcef', encre: '#111111' },
  blanc: { fond: '#2f4a7d', encre: '#ffffff' },
} as const;

// ---------- Les citations ----------

/** Hors UCM, le chemin reste entier sans signe de couche ; en UCM, un nom sans collection reconnue appartient au thème. */
function variableDuNom(nom: string, options: { sansCollection?: boolean; horsUcm?: boolean } = {}): Mention {
  if (options.horsUcm) {
    const mention = mentionDeVariable('', nom, { sansCollection: true });
    return { ...mention, segments: mention.segments.map(({ signe: _signe, ...segment }) => segment) };
  }
  const [premier, ...reste] = nom.split('/');
  if (reste.length > 0 && collectionUcmReconnue(premier) !== undefined) return mentionDeVariable(premier, reste.join('/'), options);
  return mentionDeVariable(COLLECTION_DU_THEME, nom, options);
}

/** Un chemin de phrase : la collection ou la variable que le kit reconnaît, sinon le chemin en emphase (un rôle, une rampe). */
function citerLeChemin(chemin: string, horsUcm = false): MorceauDeCarte {
  if (horsUcm) return morceauMention(variableDuNom(chemin, { horsUcm }));
  const [premier, ...reste] = chemin.split('/');
  if (collectionUcmReconnue(premier) === undefined) return morceauEmphase(chemin);
  return morceauMention(reste.length === 0 ? mentionDeCollection(chemin) : mentionDeVariable(premier, reste.join('/')));
}

/** Les morceaux d'une phrase de l'écran en morceaux de la carte. */
export function enMorceaux(morceaux: readonly (string | { readonly chemin: string })[], horsUcm = false): MorceauDeCarte[] {
  return morceaux.map((morceau) => (typeof morceau === 'string' ? morceauTexte(morceau) : citerLeChemin(morceau.chemin, horsUcm)));
}

const enTexte = (texte: string): MorceauDeCarte[] => enMorceaux(morceauxCites(texte));

/** Les collections que ces mentions nomment : le mode d'une autre collection que Theme s'ouvre par la sienne sauf si la ligne Où la dit. */
function collectionsNommees(mentions: readonly Mention[]): string[] {
  return mentions.flatMap((mention) => (mention.segments[0]?.genre === 'collection' || mention.sorte === 'collection' ? [mention.segments[0].texte] : []));
}

// ---------- Un constat à faire ----------

export interface OptionsDeConstat {
  /** La lecture affichée est celle de la révision précédente : les actions qui écrivent sont grisées. */
  readonly inactif: boolean;
  readonly horsUcm?: boolean;
  /** Le constat pose une question : sa tête est le gabarit question. */
  readonly question: boolean;
  /** Les couleurs d'une palette de `primitives`, pour l'aperçu des réponses d'une question de palette. */
  readonly rampe?: (palette: string) => readonly string[] | null;
  /** La réponse que le designer a choisie ; absent, aucune n'est choisie et Choisir reste grisé. */
  readonly choisie?: string;
  /** Le bouton qui montre les variables de la carte dans le tableau (`tokens/lienVersLeTableau.ts`) : le socle le pose dans la tête. */
  readonly voir?: ActionDeCarte | null;
}

/** Le lieu d'un constat : la ligne Où, et les lignes que la ligne Où ne dit pas (plusieurs variables, texte). */
function lieuEnOuEtLignes(lieu: readonly MorceauDeLieu[], horsUcm = false): { ou: Mention[]; lignes: MorceauDeCarte[][] } {
  const plusieurs = lieu.filter((morceau) => typeof morceau !== 'string' && 'chemin' in morceau).length > 1;
  const ou: Mention[] = [];
  const lignes: MorceauDeCarte[][] = [];
  const modes: { mode: string; collection: string }[] = [];
  for (const morceau of lieu) {
    if (typeof morceau === 'string') {
      if (morceau.replace(/[\s,]|et/g, '') !== '') lignes.push([morceauTexte(morceau)]);
    } else if ('chemin' in morceau) {
      const mention = citerLeChemin(morceau.chemin, horsUcm);
      const dite = 'mention' in mention ? mention.mention : variableDuNom(morceau.chemin);
      if (plusieurs) lignes.push([morceauMention(dite)]);
      else ou.push(dite);
    } else if ('mode' in morceau) modes.push({ mode: morceau.mode, collection: morceau.collection ?? COLLECTION_DU_THEME });
    else if ('style' in morceau) ou.push(mentionDeStyle(morceau.style, morceau.sorte === 'ombre' ? 'ombre' : 'texte'));
    else ou.push(mentionDeValeurEnDur(morceau.valeur));
  }
  const nommees = collectionsNommees(ou);
  for (const { mode, collection } of modes) {
    const mention = mentionDeMode([{ collection, mode, modesDeLaCollection: 2, changeLeResultat: true }], { collectionsNommees: nommees });
    if (mention !== null) ou.push(mention);
  }
  return { ou, lignes };
}

/** Le texte d'une réponse : le chemin qu'elle cite devient sa mention, une palette prend ses couleurs. */
function reponseDe(choix: ChoixDeCarte, rang: number, options: OptionsDeConstat): ReponseDeChoix {
  const { libelle, chemin, palette, dessin } = choix;
  const id = `r${rang}`;
  if (chemin !== undefined && palette === true) {
    const rampe = options.rampe?.(chemin) ?? undefined;
    return { id, texte: [morceauMention(mentionDePalette(chemin, rampe === undefined ? {} : { rampe }))], ...(rampe === undefined ? {} : { apercu: { forme: 'rampe', couleurs: rampe } }) };
  }
  const apercu = dessin === null ? {} : { apercu: { forme: 'exemple' as const, ...APERCU_DU_TEXTE[dessin] } };
  if (chemin === undefined || !libelle.includes(chemin)) return { id, texte: [morceauTexte(libelle)], ...apercu };
  const [avant, apres] = libelle.split(chemin);
  return { id, texte: [...(avant === '' ? [] : [morceauTexte(avant)]), citerLeChemin(chemin), ...(apres === '' ? [] : [morceauTexte(apres)])], ...apercu };
}

/** Une question dont la réponse s'écrit : un lien de palette ou de charte, ou la variable gardée d'un rôle en double. */
export const sEcrit = (constat: ConstatAFaire): boolean => constat.choix.some(({ lien, fusion }) => lien !== undefined || fusion !== undefined);

/** Ce qu'une réponse désigne, quel que soit son rang : la variable gardée, la palette, ou son texte quand elle ne s'écrit pas d'ici. */
export const cibleDuChoix = ({ fusion, lien, chemin, libelle }: ChoixDeCarte): string => JSON.stringify([fusion?.garder ?? null, lien?.choix ?? null, fusion || lien ? null : chemin ?? libelle]);

/** La réponse que le designer a choisie : le rang de l'identifiant `r<rang>`. */
export function choixDeLaReponse(constat: ConstatAFaire, id: string | undefined): ChoixDeCarte | undefined {
  return id === undefined ? undefined : constat.choix[Number(id.slice(1))];
}

/**
 * La ligne des modes d'une carte groupée de couches. Elle nomme le mode même quand il est seul : le designer sait où regarder dans la
 * fenêtre Variables, et `modesDeLaCollection: 2` écarte la règle qui tait un mode seul.
 */
function ligneDesModes({ modes }: ConstatAFaire): MorceauDeCarte[][] {
  if (modes === undefined || modes.noms.length === 0) return [];
  const { debut, entre, dernier, fin } = TEXTES.modesDeLaCouche(modes.noms.length);
  const mentions = modes.noms.flatMap((mode) => {
    const mention = mentionDeMode([{ collection: modes.collection, mode, modesDeLaCollection: 2, changeLeResultat: true }], { collectionsNommees: [modes.collection] });
    return mention === null ? [] : [morceauMention(mention)];
  });
  return [[
    morceauTexte(debut),
    ...mentions.flatMap((mention, rang) => [...(rang === 0 ? [] : [morceauTexte(rang === mentions.length - 1 ? dernier : entre)]), mention]),
    morceauTexte(fin),
  ]];
}

/** Le geste d'un constat qui nomme sa variable : le texte entoure la mention de la variable, puis celle du mode quand il en reste un. */
function gesteDeCiblage({ choisir, variable, mode }: NonNullable<ConstatAFaire['ciblage']>, horsUcm = false): MorceauDeCarte[] {
  const { debut, fin } = choisir ? TEXTES.choisirLaCibleDe : TEXTES.changerSaCibleDe;
  const mentionDuMode = mode === undefined ? null : mentionDeMode([{ collection: mode.collection, mode: mode.mode, modesDeLaCollection: mode.modesDeLaCollection, changeLeResultat: true }], { collectionsNommees: [mode.collection] });
  return [morceauTexte(debut), morceauMention(variableDuNom(variable, { horsUcm })), ...(mentionDuMode === null ? [] : [morceauTexte(TEXTES.enModeCite), morceauMention(mentionDuMode)]), morceauTexte(fin)];
}

function encartDuConstat(constat: ConstatAFaire, lignesDuLieu: readonly MorceauDeCarte[][], options: OptionsDeConstat): EncartDeCarte | undefined {
  if (constat.choix.length > 0) {
    return {
      forme: 'choix', titre: TEXTES.titreDesReponses,
      reponses: constat.choix.map((choix, rang) => reponseDe(choix, rang, options)),
      ...(sEcrit(constat) && options.choisie !== undefined ? { propose: options.choisie } : {}),
    };
  }
  const faits = constat.faits.map(({ etiquette, valeur }): MorceauDeCarte[] => [morceauTexte(`${etiquette} : `), ...enMorceaux(valeur, options.horsUcm)]);
  const variables = constat.variables.map((nom): MorceauDeCarte[] => [morceauMention(variableDuNom(nom, { horsUcm: options.horsUcm }))]);
  const lignes = [...ligneDesModes(constat), ...lignesDuLieu, ...variables, ...faits];
  return lignes.length === 0 ? undefined : { forme: 'liste', lignes };
}

/** La carte d'un constat à faire dans Figma. */
export function carteDeConstatDeStructure(constat: ConstatAFaire, options: OptionsDeConstat): CarteDeConstat {
  const { ou, lignes } = lieuEnOuEtLignes(constat.lieu, options.horsUcm);
  const encart = encartDuConstat(constat, lignes, options);
  const actions: ActionDeCarte[] = [];
  if (constat.constat) actions.push({ id: 'ignorer', libelle: TEXTES.aFaireDuComposant.ignorer, inactive: options.inactif });
  if (sEcrit(constat)) actions.push({ id: ACTIONS_DE_STRUCTURE.choisir, libelle: TEXTES.choisir, principale: true, inactive: options.inactif || options.choisie === undefined });
  if (options.voir) actions.push(options.voir);
  if (constat.ecart !== undefined) {
    const T = TEXTES.paireDeGroupes;
    const E = TEXTES.jeuDeStyles.espace;
    const style = constat.lieu.find((morceau): morceau is { readonly style: string } => typeof morceau === 'object' && 'style' in morceau);
    const nom = constat.variable?.nom ?? style?.style ?? '';
    const A = TEXTES.aliasAttendu;
    const [libelle, nomAccessible] = constat.ecart === 'jeux-identiques' ? [A.garderTelQuel, A.garderTelQuelPour(enListe(constat.jeuxIdentiques ?? []))]
      : constat.ecart === 'alias' ? [A.garderTelQuel, constat.variables.length > 1 ? A.garderTelQuelLesVariables(constat.variables.length) : A.garderTelQuelPour(nom)] : constat.ecart === 'lien' ? [T.garderCeLien, T.garderCeLienPour(nom)]
      : constat.ecart === 'transparente' ? [TEXTES.couleurTransparente.garder, TEXTES.couleurTransparente.garderPour(nom)] : constat.ecart === 'espace' ? [E.garderCetteEspace, E.garderCetteEspacePour(nom)] : [T.garderCetteDifference, T.garderCetteDifferencePour(nom)];
    // Garder est l'action principale d'une carte sans Choisir, comme celui de P22.
    const ajouter = constat.ecart === 'transparente' ? actions.unshift.bind(actions) : actions.push.bind(actions);
    ajouter({ id: ACTIONS_DE_STRUCTURE.garderUnEcart, libelle, ...(sEcrit(constat) ? {} : { principale: true }), inactive: options.inactif, nomAccessible });
  }
  if (constat.role !== null) {
    actions.push(
      { id: ACTIONS_DE_STRUCTURE.ignorerPourLaPalette, libelle: TEXTES.ignorerPourLaPalette, rare: true, inactive: options.inactif },
      { id: ACTIONS_DE_STRUCTURE.ignorerDansLeFichier, libelle: TEXTES.ignorerDansLeFichier, rare: true, inactive: options.inactif },
    );
  }
  return sansRepetition({
    id: constat.id,
    tete: options.question ? { gabarit: 'question' } : { gravite: constat.type },
    ou,
    quoi: enMorceaux(constat.phrase, options.horsUcm),
    ...(encart === undefined ? {} : { encart }),
    ...(constat.consequence === undefined ? {} : { consequence: enMorceaux(constat.consequence, options.horsUcm) }),
    ...(constat.ciblage !== undefined ? { geste: gesteDeCiblage(constat.ciblage, options.horsUcm) } : constat.statut === null ? {} : { geste: [morceauTexte(constat.statut)] }),
    ...(actions.length === 0 ? {} : { actions }),
  });
}

/** La carte d'un constat ignoré pour sa palette : la tête garde la gravité, Ne plus ignorer est la seule action. */
export function carteDuConstatIgnore(constat: ConstatAFaire, options: Pick<OptionsDeConstat, 'inactif' | 'voir'>): CarteDeConstat {
  const { ou } = lieuEnOuEtLignes(constat.lieu);
  const dite = constat.phrase.map((morceau) => (typeof morceau === 'string' ? morceau : morceau.chemin)).join('');
  return sansRepetition({
    id: constat.id,
    tete: { gravite: constat.type },
    etat: 'ignoree',
    ou,
    quoi: enMorceaux(constat.phrase),
    actions: [
      { id: ACTIONS_DE_STRUCTURE.nePlusIgnorer, libelle: TEXTES.aFaireDuComposant.nePlusIgnorer, inactive: options.inactif, nomAccessible: TEXTES.aFaireDuComposant.nePlusIgnorerCeConstat(dite) },
      ...(options.voir ? [options.voir] : []),
    ],
  });
}

/** La carte d'un écart gardé (5.17) : la carte gardée du mode Composant, avec la phrase du constat. */
export function carteDuConstatGarde(constat: ConstatAFaire, options: Pick<OptionsDeConstat, 'inactif' | 'horsUcm' | 'voir'>): CarteDeConstat {
  const { ou } = lieuEnOuEtLignes(constat.lieu, options.horsUcm);
  const dite = constat.phrase.map((morceau) => (typeof morceau === 'string' ? morceau : morceau.chemin)).join('');
  const carte = carteDeGarde({ id: constat.id, gravite: constat.type, ou, quoi: enMorceaux(constat.phrase, options.horsUcm), phrase: dite, inactif: options.inactif });
  return options.voir ? { ...carte, actions: [...(carte.actions ?? []), options.voir] } : carte;
}

/** La carte d'un rôle ignoré dans tout le fichier. Aucun constat ne le porte : un rôle absent est toujours à corriger. */
export function carteDuRoleIgnore(role: string, options: Pick<OptionsDeConstat, 'inactif'>): CarteDeConstat {
  return {
    id: `role:${role}`,
    tete: { gravite: 'corriger' },
    etat: 'ignoree',
    ou: [],
    quoi: enTexte(TEXTES.roleIgnore(role)),
    actions: [{ id: ACTIONS_DE_STRUCTURE.nePlusIgnorer, libelle: TEXTES.aFaireDuComposant.nePlusIgnorer, inactive: options.inactif, nomAccessible: TEXTES.aFaireDuComposant.nePlusIgnorerCeConstat(role) }],
  };
}

// ---------- Les corrections ----------

export interface OptionsDeCorrection {
  /** Les identifiants des lignes que le designer a cochées. */
  readonly cochees: ReadonlySet<string>;
  /** La lecture affichée est celle de la révision précédente : les cases sont grisées. */
  readonly inactif: boolean;
}

const libelles = (scopes: readonly string[]): MorceauDeCarte[] =>
  scopes.flatMap((scope, rang) => [...(rang === 0 ? [] : [morceauTexte(' ')]), morceauMention(mentionDeScope(TEXTES.scopeDeFigma(scope)))]);

/** La ligne coche : absente `cochee` dit cochée, donc seule une ligne décochée la pose. */
const coche = (id: string, { cochees }: OptionsDeCorrection): { cochee?: false } => (cochees.has(id) ? {} : { cochee: false });

function encartDeValeurs(lignes: readonly LigneDeValeurs[], titreQui: string | undefined, options: OptionsDeCorrection): EncartDeCarte {
  return {
    forme: 'valeurs', titreAvant: TEXTES.legendeAujourdhui, titreApres: TEXTES.legendeApres, ...(titreQui === undefined ? {} : { titreQui }),
    cases: true, ...(options.inactif ? { casesInactives: true } : {}), lignes,
  };
}

/** La variable d'une ligne d'encart, sans sa collection que la ligne Où nomme : `nom` commence par la collection ou ne la dit pas. */
function variableDeLigne(nom: string, collection: string): Mention {
  const [premier, ...reste] = nom.split('/');
  const chemin = reste.length > 0 && premier.toLowerCase() === collection.toLowerCase() ? reste.join('/') : nom;
  return mentionDeVariable(collection, chemin, { sansCollection: true });
}

/** Un chemin d'alias, avec ses segments qui changent marqués. `nom` commence par la collection. */
function cibleMarquee(nom: string, rangs: readonly number[], marque: 'retire' | 'retenu'): Mention {
  const [premier, ...reste] = nom.split('/');
  const collection = reste.length > 0 && collectionUcmReconnue(premier) !== undefined ? premier : COLLECTION_DU_THEME;
  return cheminMarque(collection === premier ? reste.join('/') : nom, rangs, marque, collection);
}

/** Les rangs qui changent entre deux noms entiers, comptés sur le chemin sans la collection. */
function rangsQuiChangent(avant: string, apres: string): readonly number[] {
  const sans = (nom: string): string => { const [premier, ...reste] = nom.split('/'); return reste.length > 0 && collectionUcmReconnue(premier) !== undefined ? reste.join('/') : nom; };
  return segmentsQuiChangent(sans(avant), sans(apres));
}

/** Une variable manquante à créer : une ligne par palette, ou par variable d'une collection de liens (`brands`, `utility`). */
export function carteDeVariablesManquantes(carte: CarteDeVariables, options: OptionsDeCorrection): CarteDeConstat {
  const collection = carte.collection ?? COLLECTION_DU_THEME;
  const lignes = carte.lignes.map((ligne): LigneDeValeurs => ({
    id: ligne.id,
    qui: [morceauMention(variableDeLigne(ligne.nom, collection))],
    avant: [morceauDiscret(TEXTES.absente)],
    apres: [
      ...ligne.cibles.flatMap(({ mode, cible }, rang) => [...(rang === 0 ? [] : [morceauTexte(' ')]), morceauTexte(TEXTES.cibleDuMode(mode)), citerLeChemin(cible)]),
      ...(carte.collection === undefined ? [morceauTexte(' '), morceauTexte(TEXTES.scopesDeLaVariable), ...libelles(carte.scopes)] : []),
    ],
    ...coche(ligne.id, options),
  }));
  if (carte.collection !== undefined) {
    return sansRepetition({
      id: carte.cle, tete: { gabarit: 'correction' }, ou: [mentionDeCollection(carte.collection)],
      quoi: [morceauTexte(TEXTES.creerLeLien), morceauEmphase(carte.role)], encart: encartDeValeurs(lignes, TEXTES.colonneVariable, options),
    });
  }
  const { debut, fin } = TEXTES.creerDansPalettes(carte.lignes.length);
  const [premier, second] = carte.crans;
  const numeriques = carte.crans.every(({ valeur }) => typeof valeur === 'number');
  const vise = carte.crans.length === 2
    ? (numeriques ? TEXTES.viseLesCrans : TEXTES.viseLesCouleurs)(premier.valeur, second.valeur)
    : carte.crans.map(({ mode, valeur }) => TEXTES.viseUnCran(mode, valeur)).join(' ');
  return sansRepetition({
    id: carte.cle, tete: { gabarit: 'correction' }, ou: [mentionDeCollection(COLLECTION_DU_THEME)],
    quoi: [morceauTexte(debut), morceauEmphase(carte.role), morceauTexte(fin)],
    consequence: [morceauTexte(vise === '' ? TEXTES.prevueDansChaquePalette : `${TEXTES.prevueDansChaquePalette} ${vise}`)],
    encart: encartDeValeurs(lignes, TEXTES.colonneVariable, options),
  });
}

/** Un cran à changer : un rôle dans un mode, une ligne par variable, la cible lue puis la cible attendue. */
export function carteDeCrans(carte: CarteDeCrans, options: OptionsDeCorrection): CarteDeConstat {
  const { debut, fin } = TEXTES.viserLeCran(carte.attendu, carte.mode);
  return sansRepetition({
    id: carte.cle, tete: { gabarit: 'correction' }, ou: [],
    quoi: [morceauTexte(debut), morceauEmphase(carte.role), morceauTexte(fin)],
    consequence: [morceauTexte(`${TEXTES.attendLeCranAujourdhui(carte.mode, carte.attendu, carte.lu)} ${TEXTES.changeLaCouleur}`)],
    encart: encartDeValeurs(carte.lignes.map((ligne): LigneDeValeurs => {
      const rangs = rangsQuiChangent(ligne.avant, ligne.apres);
      return {
        id: ligne.id, qui: [morceauMention(variableDuNom(ligne.variable))],
        avant: [morceauMention(cibleMarquee(ligne.avant, rangs, 'retire'))], apres: [morceauMention(cibleMarquee(ligne.apres, rangs, 'retenu'))],
        ...coche(ligne.id, options),
      };
    }), TEXTES.colonneVariable, options),
  });
}

/** Une correction de mode : une variable dont l'alias d'un mode change, ou prend une valeur en dur. La valeur en pixels suit chaque chemin. */
export function carteDeModes(carte: CarteDeModes, options: OptionsDeCorrection): CarteDeConstat {
  if (carte.dossierDePaire) {
    const T = TEXTES.paireDeGroupes;
    const groupes = [...new Set(carte.lignes.map(l => l.groupe))];
    return sansRepetition({ id: carte.cle, tete: { gabarit: 'correction' }, ou: [],
      quoi: [morceauTexte(T.dossiersARenommer(String(carte.dossierDePaire.faits.groupe), String(carte.dossierDePaire.faits.autreGroupe), groupes.length))], consequence: [morceauTexte(T.effetDuRenommage)],
      actions: [{ id: ACTIONS_DE_STRUCTURE.garderUnEcart, libelle: T.garderCetteDifference, nomAccessible: T.garderCetteDifferencePour(groupes.join(', ')), inactive: options.inactif }],
      encart: encartDeValeurs(groupes.map(groupe => {
        const lignes = carte.lignes.filter(l => l.groupe === groupe);
        return { id: groupe!, qui: [morceauTexte(T.nombreDeVariables(lignes.length))], avant: [citerLeChemin(lignes[0].avant, true)], apres: [citerLeChemin(lignes[0].apres, true)], ...(lignes.every(l => options.cochees.has(l.id)) ? {} : { cochee: false as const }) };
      }), TEXTES.colonneVariable, options),
    });
  }
  if (carte.aliasEntreGroupes) return carteDesAliasEntreGroupes(carte, options);
  if (carte.modeCroise) return carteDUnModeCroise(carte, options);
  if (carte.aliasAttendu) return carteDUnAliasAttendu(carte, options);
  if (carte.retraitDEspace) return carteDuRetraitDEspace(carte, options);
  const [ligne] = carte.lignes;
  const pixels = (valeur: number | undefined): MorceauDeCarte[] => (valeur === undefined ? [] : [morceauTexte(` ${TEXTES.enPixels(valeur)}`)]);
  const rangs = rangsQuiChangent(ligne.avant, ligne.apres);
  const phrase = carte.renommage ? TEXTES_DU_VOCABULAIRE.renommer : carte.enDur !== undefined ? TEXTES.ecrireLaValeur(carte.enDur, carte.mode) : carte.lien ? TEXTES.viserLaVariable(carte.mode) : TEXTES.viserLaRampe(carte.mode);
  return sansRepetition({
    id: carte.cle, tete: { gabarit: 'correction' }, ou: [variableDuNom(carte.variable)],
    quoi: [morceauTexte(phrase)],
    ...(carte.lien || carte.renommage ? {} : { consequence: [morceauTexte(TEXTES.attendLeCran(carte.mode, carte.cran))] }),
    encart: encartDeValeurs([{
      id: ligne.id,
      avant: [morceauMention(cibleMarquee(ligne.avant, rangs, 'retire')), ...pixels(ligne.valeurAvant)],
      // Une valeur écrite en dur n'a pas de chemin : la colonne Après montre seulement la valeur.
      apres: carte.enDur === undefined ? [morceauMention(cibleMarquee(ligne.apres, rangs, 'retenu')), ...pixels(ligne.valeurApres)] : [morceauMention(mentionDeValeurEnDur(TEXTES.enPixels(carte.enDur)))],
      ...coche(ligne.id, options),
    }], undefined, options),
  });
}

/**
 * Le retrait de l'espace au bord d'un texte (C63 `texte-avec-espace`, P58 4.3) : la phrase du constat sur la variable, puis une ligne par mode
 * à corriger, le texte d'aujourd'hui entre guillemets et le texte sans espace. « Garder cette espace » range l'exception de ces modes.
 */
function carteDuRetraitDEspace(carte: CarteDeModes, options: OptionsDeCorrection): CarteDeConstat {
  const T = TEXTES.jeuDeStyles.espace;
  const lignes = carte.lignes.map((ligne): LigneDeValeurs => ({
    id: ligne.id,
    qui: [morceauTexte(ligne.mode ?? '')],
    avant: [morceauMention(mentionDeValeurEnDur(T.valeur(ligne.avant)))],
    apres: [morceauMention(mentionDeValeurEnDur(T.valeur(ligne.apres)))],
    ...coche(ligne.id, options),
  }));
  return sansRepetition({
    id: carte.cle, tete: { gabarit: 'correction' }, ou: [variableDuNom(carte.variable, { horsUcm: true })],
    quoi: [morceauTexte(phraseDuTexteAvecEspace(carte.retraitDEspace!.constat))],
    geste: [morceauTexte(T.gesteDuRetrait)],
    actions: [{ id: ACTIONS_DE_STRUCTURE.garderUnEcart, libelle: T.garderCetteEspace, nomAccessible: T.garderCetteEspacePour(carte.variable), inactive: options.inactif }],
    encart: encartDeValeurs(lignes, T.colonneMode, options),
  });
}

/** Le contraste que la correction d'une ligne fait perdre (P58, 9.2), après la valeur qu'elle écrit. */
function avertissementDeLigne(ligne: LigneDeCorrection | undefined): MorceauDeCarte[] {
  if (ligne?.avertissement === undefined) return [];
  const { variable, avant, apres, mode } = ligne.avertissement;
  const T = TEXTES.contrastePerdu;
  return [morceauTexte(` ${T.debut}`), morceauMention(variableDuNom(variable, { horsUcm: true })), morceauTexte(T.fin(avant, apres, mode))];
}

/** Le chemin d'une variable sous le dossier que la ligne Où nomme. */
const sousLeDossier = (nom: string, dossier: string): string => (nom.startsWith(`${dossier}/`) ? nom.slice(dossier.length + 1) : nom);

/**
 * Une règle d'alias de la Configuration (P46, 5.7-C) : la phrase du constat sur la variable, puis une ligne par mode à corriger, la valeur ou
 * l'alias d'aujourd'hui et l'alias de la collection cible. Hors UCM, aucun nom n'a de pastille de collection ni de rôle.
 */
function carteDUnAliasAttendu(carte: CarteDeModes, options: OptionsDeCorrection): CarteDeConstat {
  const T = TEXTES.aliasAttendu;
  const { constat, collection, cibles, couleur } = carte.aliasAttendu!;
  const regle = T.regle(couleur);
  const modesDe = (lignes: readonly LigneDeCorrection[], saisie: boolean): string[] => [...new Set(lignes.filter((ligne) => (ligne.saisie !== false) === saisie).map(({ mode }) => mode ?? ''))];
  const saisis = modesDe(carte.lignes, true);
  const ailleurs = modesDe(carte.lignes, false);
  // Une carte réunie (P58, 3.9 et 9.5) a une ligne par variable et par mode : la ligne nomme la variable, puis le mode.
  const variables = [...new Set(carte.lignes.flatMap(({ variable }) => (variable === undefined ? [] : [variable])))];
  const nombre = variables.length;
  const ecartsDe = (variable: string): string => {
    const lignes = carte.lignes.filter((ligne) => ligne.variable === variable);
    return JSON.stringify([modesDe(lignes, true).sort(), modesDe(lignes, false).sort()]);
  };
  const uniforme = new Set(variables.map(ecartsDe)).size <= 1;
  const lignes = carte.lignes.map((ligne): LigneDeValeurs => ({
    id: ligne.id,
    qui: nombre > 1 ? [morceauMention(variableDuNom(ligne.variable ?? carte.variable, { horsUcm: true })), morceauTexte(`${TEXTES.virgule}${ligne.mode ?? ''}`)] : [morceauTexte(ligne.mode ?? '')],
    avant: [ligne.saisie === false ? morceauMention(variableDuNom(ligne.avant, { horsUcm: true })) : morceauMention(mentionDeValeurEnDur(ligne.avant))],
    apres: [morceauMention(variableDuNom(ligne.apres, { horsUcm: true })), ...avertissementDeLigne(ligne)],
    ...coche(ligne.id, options),
  }));
  const ecarts: MorceauDeCarte[] = !uniforme ? enTexte(T.modesVaries(couleur, nombre, cibles)) : [
    ...(saisis.length === 0 ? [] : [morceauTexte(nombre > 1 ? T.saisiePlurielle(couleur, nombre, saisis) : T.saisie(couleur, saisis))]),
    ...(ailleurs.length === 0 ? [] : enTexte(`${saisis.length === 0 ? '' : ' '}${nombre > 1 ? T.ailleursPlurielle(couleur, nombre, ailleurs, cibles) : T.ailleurs(couleur, ailleurs, cibles)}`)),
  ];
  const gestes = !uniforme ? [T.gesteModesVaries(nomDesCibles(cibles))] : [
    ...(saisis.length === 0 ? [] : [(nombre > 1 ? T.gesteSaisiePluriel : T.gesteSaisie)(nomDesCibles(cibles), saisis.length)]),
    ...(ailleurs.length === 0 ? [] : [(nombre > 1 ? T.gesteAilleursPluriel : T.gesteAilleurs)(nomDesCibles(cibles), ailleurs.length)]),
  ];
  return sansRepetition({
    id: carte.cle, tete: { gabarit: 'correction' }, ou: nombre > 1 ? [] : [variableDuNom(carte.variable, { horsUcm: true })],
    quoi: [...ecarts, morceauTexte(` ${regle.debut}`), citerLeChemin(collection, true), morceauTexte(regle.milieu), ...phraseDesCibles(cibles).map((morceau) => typeof morceau === 'string' ? morceauTexte(morceau) : citerLeChemin('chemin' in morceau ? morceau.chemin : '', true)), morceauTexte(regle.fin)],
    consequence: [morceauTexte(gestes.join('. '))],
    encart: encartDeValeurs(lignes, nombre > 1 ? T.colonneVariableEtMode : T.colonneMode, options),
  });
}

/**
 * Les alias entre deux groupes comparés d'un composant (P58, 9.5) : une ligne par variable et par cible, sa case, et « Citer le même chemin »
 * dans son groupe. « Garder ce lien » range l'exception de chaque variable de la carte.
 */
function carteDesAliasEntreGroupes(carte: CarteDeModes, options: OptionsDeCorrection): CarteDeConstat {
  const T = TEXTES.paireDeGroupes;
  const { constats, groupe, dossier } = carte.aliasEntreGroupes!;
  const parLigne = new Map<string, LigneDeCorrection[]>();
  for (const ligne of carte.lignes) parLigne.set(ligne.groupe ?? ligne.id, [...(parLigne.get(ligne.groupe ?? ligne.id) ?? []), ligne]);
  // Une variable qui a plusieurs lignes dit les modes de chacune.
  const lignesDeVariable = new Map<string, number>();
  for (const [premiere] of parLigne.values()) lignesDeVariable.set(premiere.variable ?? '', (lignesDeVariable.get(premiere.variable ?? '') ?? 0) + 1);
  const lignes = [...parLigne].map(([id, reunies]): LigneDeValeurs => {
    const [premiere] = reunies;
    const variable = premiere.variable ?? carte.variable;
    const modes = (lignesDeVariable.get(premiere.variable ?? '') ?? 0) > 1 ? reunies.map(({ mode }) => mode ?? '').join(TEXTES.virgule) : '';
    return {
      id,
      qui: [morceauMention(variableDuNom(sousLeDossier(variable, dossier), { horsUcm: true })), ...(modes === '' ? [] : [morceauTexte(`${TEXTES.virgule}${modes}`)])],
      avant: [morceauMention(variableDuNom(premiere.avant, { horsUcm: true }))],
      apres: [morceauMention(variableDuNom(premiere.apres, { horsUcm: true })), ...avertissementDeLigne(reunies.find((ligne) => ligne.avertissement !== undefined))],
      ...(reunies.every((ligne) => options.cochees.has(ligne.id)) ? {} : { cochee: false as const }),
    };
  });
  return sansRepetition({
    id: carte.cle, tete: { gabarit: 'correction' }, ou: [variableDuNom(dossier, { horsUcm: true })],
    quoi: enMorceaux(phraseDesAliasEntreGroupes(constats), true),
    consequence: [morceauTexte(T.citerLeMemeChemin(groupe))],
    actions: [{ id: ACTIONS_DE_STRUCTURE.garderUnEcart, libelle: T.garderCeLien, nomAccessible: T.garderCeLienPour(dossier), inactive: options.inactif }],
    encart: encartDeValeurs(lignes, TEXTES.colonneVariable, options),
  });
}

/** Les variables d'un dossier qui citent le dossier d'un autre mode (P58, 9.3) : une ligne par variable et par mode. */
function carteDUnModeCroise(carte: CarteDeModes, options: OptionsDeCorrection): CarteDeConstat {
  const T = TEXTES.modeCroise;
  const { constats } = carte.modeCroise!;
  const variables = [...new Set(carte.lignes.map(({ variable }) => variable ?? carte.variable))];
  const plusieurs = variables.length > 1;
  const dossier = carte.variable.split('/').slice(0, -1).join('/');
  const lignes = carte.lignes.map((ligne): LigneDeValeurs => ({
    id: ligne.id,
    qui: plusieurs ? [morceauMention(variableDuNom(sousLeDossier(ligne.variable ?? carte.variable, dossier), { horsUcm: true })), morceauTexte(`${TEXTES.virgule}${ligne.mode ?? ''}`)] : [morceauTexte(ligne.mode ?? '')],
    avant: [morceauMention(variableDuNom(ligne.avant, { horsUcm: true }))],
    apres: [morceauMention(variableDuNom(ligne.apres, { horsUcm: true })), ...avertissementDeLigne(ligne)],
    ...coche(ligne.id, options),
  }));
  return sansRepetition({
    id: carte.cle, tete: { gabarit: 'correction' }, ou: [variableDuNom(plusieurs ? dossier : carte.variable, { horsUcm: true })],
    quoi: [morceauTexte(phraseDUnModeCroise(constats))],
    consequence: [morceauTexte(T.consequence)],
    encart: encartDeValeurs(lignes, plusieurs ? TEXTES.aliasAttendu.colonneVariableEtMode : TEXTES.aliasAttendu.colonneMode, options),
  });
}

/** Une correction de scopes : une ligne par variable, ses scopes d'aujourd'hui puis ceux d'après, ou « aucun scope ». */
export function carteDeScopes(carte: CarteDeScopes, options: OptionsDeCorrection): CarteDeConstat {
  const retrait = carte.apres.length === 0;
  const collection = carte.collection === '' ? COLLECTION_DU_THEME : carte.collection;
  const lignes = carte.lignes.map((ligne): LigneDeValeurs => ({
    id: ligne.id,
    qui: [morceauMention(variableDeLigne(ligne.avant, collection))],
    avant: libelles(carte.avant),
    apres: retrait
      ? [morceauDiscret(TEXTES.aucunScope), ...(ligne.viseePar === null ? [] : [morceauTexte(' '), morceauTexte(TEXTES.utilisezPlutot.debut), citerLeChemin(ligne.viseePar), morceauTexte(TEXTES.utilisezPlutot.fin)])]
      : libelles(carte.apres),
    ...coche(ligne.id, options),
  }));
  const fonds = carte.apres.length === 2 && carte.apres.includes('FRAME_FILL') && carte.apres.includes('SHAPE_FILL');
  const quoi: MorceauDeCarte[] = retrait
    ? [morceauTexte(TEXTES.retirerLesScopes(carte.lignes.length))]
    : [morceauTexte(TEXTES.regler(carte.lignes.length)), ...carte.roles.flatMap((role, rang) => [...(rang === 0 ? [] : [morceauTexte(rang === carte.roles.length - 1 ? TEXTES.et : TEXTES.virgule)]), morceauEmphase(role)])];
  const consequence = retrait ? TEXTES.variableSansScope : `${TEXTES.reserve(carte.lignes.length)}${fonds ? TEXTES.auxFonds : TEXTES.aCesScopes}`;
  return sansRepetition({
    id: carte.cle, tete: { gabarit: 'correction' }, ...(carte.lignes.length > 1 ? { meta: TEXTES.nVariables(carte.lignes.length) } : {}),
    ou: [mentionDeCollection(collection)],
    quoi, consequence: [morceauTexte(consequence)],
    encart: encartDeValeurs(lignes, TEXTES.colonneVariable, options),
  });
}

/**
 * Les fins de nom qui diffèrent entre la variable liée et la variable proposée, quand elles sont de la même collection : les segments
 * de tête identiques tombent, le dernier segment reste toujours. `null` d'une collection à l'autre, où le nom entier se lit.
 */
export function partiesQuiChangent(liee: { nom: string; collection: string }, proposee: { nom: string; collection: string }): { avant: string; apres: string } | null {
  if (liee.collection !== proposee.collection) return null;
  const avant = liee.nom.split('/');
  const apres = proposee.nom.split('/');
  let communs = 0;
  while (communs < avant.length - 1 && communs < apres.length - 1 && avant[communs] === apres[communs]) communs += 1;
  if (liee.nom === proposee.nom) communs = 0;
  return { avant: avant.slice(communs).join('/'), apres: apres.slice(communs).join('/') };
}

/**
 * Les champs d'un style à relier : lié à une variable absente du fichier (C96), ou hors du groupe des autres après la réponse à sa question
 * (`phrase`). Une ligne par champ, la variable liée aujourd'hui puis la variable locale proposée, avec leurs valeurs quand elles diffèrent. Dans une même collection, la ligne ne montre que la fin du nom qui change.
 * Un champ sans correction garde sa ligne, sans case, et dit pourquoi ; le geste se fait alors dans Figma.
 */
export function carteDeStyleLie(carte: CarteDeStyleLie, options: OptionsDeCorrection): CarteDeConstat {
  const T = TEXTES_LIES;
  const variable = ({ nom, collection }: { nom: string; collection: string }): MorceauDeCarte => morceauMention(mentionDeVariable(collection, nom));
  const dit = (valeur: string | undefined): MorceauDeCarte[] => (valeur === undefined ? [] : [morceauDiscret(` ${valeur}`)]);
  const ligne = (champ: ChampDeStyleLie): LigneDeValeurs => {
    if (carte.modesDuJeu) return {
      id: champ.id, qui: [morceauTexte(champ.nom)], avant: [morceauTexte(champ.saisieAvant ?? '')],
      apres: champ.proposee ? [variable(champ.proposee), morceauDiscret(` ${T.memesValeurs}`)] : [morceauDiscret(champ.saisieApres ?? '')],
      ...(champ.proposee ? coche(champ.id, options) : { sansCase: true }),
    };
    if (carte.jeu && champ.proposee) return {
      id: champ.id, qui: [morceauTexte(champ.nom)],
      avant: champ.saisieAvant === undefined && champ.liee ? [variable(champ.liee)] : [morceauTexte(champ.saisieAvant ?? '')],
      apres: champ.saisieApres === undefined ? [variable(champ.proposee)] : [morceauTexte(champ.saisieApres)],
      ...coche(champ.id, options),
    };
    if (champ.proposee === undefined) {
      const avant = champ.liee === null ? [morceauDiscret(T.variableIllisible)] : [variable(champ.liee), ...dit(champ.valeur)];
      const raison = champ.liee === null ? T.aucuneProposition : champ.candidats > 1 ? T.plusieursVariables(champ.candidats) : T.aucuneVariable;
      return { id: champ.id, sansCase: true, qui: [morceauTexte(champ.nom)], avant, apres: [morceauDiscret(raison)] };
    }
    const { proposee } = champ;
    const valeurApres = proposee.egale ? [morceauDiscret(` ${T.memeValeur}`)] : dit(proposee.valeur);
    const ecart = champ.liee === null ? null : partiesQuiChangent(champ.liee, proposee);
    if (champ.liee === null || ecart === null) {
      const avant = champ.liee === null ? [morceauDiscret(T.variableIllisible)] : [variable(champ.liee), ...dit(champ.valeur)];
      return { id: champ.id, qui: [morceauTexte(champ.nom)], avant, apres: [variable(proposee), ...valeurApres], ...coche(champ.id, options) };
    }
    // Même collection : la ligne ne garde que la fin du nom qui change, pour que l'avant et l'après tiennent dans leurs colonnes.
    // Un nom identique ne change que de provenance : la ligne la dit.
    const court = (chemin: string): MorceauDeCarte => morceauMention(mentionDeVariable(proposee.collection, chemin, { sansCollection: true }));
    const memeNom = ecart.avant === ecart.apres;
    return {
      id: champ.id, qui: [morceauTexte(champ.nom)],
      avant: [court(ecart.avant), ...(memeNom ? [morceauDiscret(` ${T.horsDuFichier}`)] : []), ...dit(champ.valeur)],
      apres: [court(ecart.apres), ...(memeNom ? [morceauDiscret(` ${T.dansLeFichier}`)] : []), ...valeurApres],
      ...coche(champ.id, options),
    };
  };
  const sansCorrection = carte.champs.filter(({ proposee }) => proposee === undefined).length;
  return sansRepetition({
    id: carte.cle, tete: carte.modesDuJeu && carte.champs.some(c => c.candidats > 1) ? { gabarit: 'question' } : carte.lignes.length > 0 ? { gabarit: 'correction' } : { gravite: carte.type },
    ou: carte.modesDuJeu ? carte.modesDuJeu.styles.map(nom => mentionDeStyle(nom, 'texte')) : [mentionDeStyle(carte.style, carte.estUneOmbre ? 'ombre' : 'texte')],
    quoi: carte.phrase ? enMorceaux(carte.phrase, true) : [morceauTexte(carte.modesDuJeu ? T.champsDuJeu(carte.modesDuJeu.styles.length, carte.modesDuJeu.nom, carte.champs.length, carte.modesDuJeu.collection, carte.champs.some(c => c.candidats > 1)) : T.quoi(carte.champs.length))],
    ...(carte.modesDuJeu ? { consequence: [morceauTexte(T.consequenceDuMode)] } : carte.jeu || carte.phrase ? {} : { consequence: [morceauTexte(T.consequence)] }),
    ...(carte.jeu ? { actions: [{ id: ACTIONS_DE_STRUCTURE.garderUnEcart, libelle: TEXTES.paireDeGroupes.garderCetteDifference, inactive: options.inactif }] } : {}),
    encart: {
      forme: 'valeurs', titreAvant: TEXTES.legendeAujourdhui, titreApres: TEXTES.legendeApres, titreQui: T.titreDuChamp,
      cases: carte.lignes.length > 0, ...(options.inactif ? { casesInactives: true } : {}), lignes: carte.champs.map(ligne),
    },
    ...(carte.modesDuJeu ? { geste: [morceauTexte(`${T.appliquerLesChamps}${carte.champs.some(c => c.candidats > 1) ? ` ${T.choisirLaVariable}` : ''}`)] } : sansCorrection > 0 ? { geste: [morceauTexte(T.geste(sansCorrection))] } : {}),
  });
}


/** Une carte d'alias attendu, le constat qui l'ouvre et les constats qu'elle réunit (lui seul si absent). */
export interface EntreeDAliasAttendu {
  readonly constat: Constat;
  readonly carte: CarteDeSection;
  readonly membres?: readonly Constat[];
}

/**
 * Les cartes d'alias attendus que `constats` ouvre, avec les constats de chacune. Les cartes sont lues avec le regroupement : celle d'un groupe
 * porte l'identifiant de son premier constat, les autres constats du groupe n'ont pas de carte à eux.
 */
export function entreesDAliasAttendus(constats: readonly Constat[], cartes: readonly CarteDeSection[]): EntreeDAliasAttendu[] {
  const parCle = new Map(cartes.map((carte) => [carte.cle, carte]));
  const groupes = regrouperLesCartesDAlias(constats);
  return constats.flatMap((constat) => {
    const carte = constat.faits.genre === 'alias-attendu' ? parCle.get(constat.id) : undefined;
    return carte === undefined ? [] : [{ constat, carte, membres: groupes.get(constat.id) }];
  });
}

/** Les modes de `cle` que les constats d'une carte ont en écart, dans l'ordre de la collection. */
function modesDeLEntree({ constat, membres = [constat] }: EntreeDAliasAttendu, cle: 'modes' | 'modesAilleurs'): string[] {
  const ordre = String(constat.faits.ordreDesModes ?? '').split(', ');
  const modes = new Set(membres.flatMap((membre) => String(membre.faits[cle] ?? '').split(', ').filter(Boolean)));
  return [...modes].sort((a, b) => ordre.indexOf(a) - ordre.indexOf(b));
}

/** Les cartes d'alias attendus partagent leurs intertitres, avec ou sans correction ; l'intertitre compte les variables, qu'une carte en réunisse une ou plusieurs. */
export function grouperLesAliasAttendus(entrees: readonly EntreeDAliasAttendu[]): CarteDeSection[] {
  const groupes = new Map<string, EntreeDAliasAttendu[]>();
  for (const entree of entrees) {
    const cle = JSON.stringify([entree.constat.faits.collection, modesDeLEntree(entree, 'modes').join(', '), modesDeLEntree(entree, 'modesAilleurs').join(', ')]);
    groupes.set(cle, [...(groupes.get(cle) ?? []), entree]);
  }
  const variablesDe = (groupe: readonly EntreeDAliasAttendu[]): number => groupe.reduce((total, { membres }) => total + (membres?.length ?? 1), 0);
  const rangs = ([premiere]: typeof entrees): number[] => {
    const ordre = String(premiere.constat.faits.ordreDesModes ?? '').split(', ');
    const modes = [...modesDeLEntree(premiere, 'modes'), ...modesDeLEntree(premiere, 'modesAilleurs')];
    return ordre.flatMap((nom, rang) => modes.includes(nom) ? [rang] : []);
  };
  const comparer = (a: typeof entrees, b: typeof entrees): number => {
    const aa = rangs(a), bb = rangs(b);
    for (let i = 0; i < Math.min(aa.length, bb.length); i++) if (aa[i] !== bb[i]) return aa[i] - bb[i];
    return aa.length - bb.length;
  };
  return [...groupes.entries()].sort(([, a], [, b]) => variablesDe(b) - variablesDe(a) || comparer(a, b)).flatMap(([cle, groupe]) => [
    { cle: `alias-modes:${cle}`, intertitre: true, creer: () => creerIntertitre(TEXTES.aliasAttendu.intertitre(modesDeLEntree(groupe[0], 'modes'), modesDeLEntree(groupe[0], 'modesAilleurs'), variablesDe(groupe))) },
    ...groupe.map(({ carte }) => carte),
  ]);
}
