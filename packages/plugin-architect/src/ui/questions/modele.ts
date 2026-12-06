/**
 * Ce que l'onglet Questions montre d'une question du moteur : le titre, la ligne grise, l'effet de la réponse sur deux lignes, le bouton
 * principal et les autres candidats. Le calcul ne touche pas au DOM. Deux questions existent aujourd'hui : un token à lier à un layer
 * (`candidats` : des variables du catalogue) et un nom de valeur à choisir (C12, C13 : des noms). Le candidat que le titre cite est le
 * premier du moteur ; rien ne part avant le clic, et chaque autre candidat a son bouton.
 *
 * Une valeur de longueur sans token exact (C29 proche) a sa forme : le titre dit la valeur lue sans citer de candidat, chaque candidat a un
 * bouton de même poids qui dit l'écart, et les questions identiques de plusieurs variants se montrent en un groupe.
 *
 * Une question à champ libre (`question.saisie`, C89 à C91) n'a ni candidat ni bouton de réponse : une carte par cible, avec un champ où le
 * designer écrit le nom du layer. Chaque carte porte la clé de sa cible (`cleDeCible`) pour identifiant, et `saisie` dit ce que le champ
 * montre. Aucune réponse n'est retenue d'avance : la suggestion de la règle se lit dans la ligne grise, le champ reste vide.
 *
 * Une liaison d'état (C16, un layer de State=hover lié au token du repos) a sa forme : le titre cite l'état et le token d'état, l'effet
 * met en couleur le segment qui change, et l'indice du moteur (ce que font les autres variants du même état) suit la ligne grise.
 */
import type { CibleDeSaisie } from '@ucm-kit/core/controles';

import type { Constat, Correction } from '../../messages/commun';
import { cleDeCible } from '../../messages/questions';
import { type MorceauDeLieu } from '../composant/variants';
import { TEXTES } from '../textes';
import { mentionDeComposantImbrique, sorteDeLImbrique, type Mention } from '@ucm-kit/core/referentiel';
import { lireLaMentionDuLayer } from '../../mentionsDesConstats';
import { mentionDesVariants, mentionDUneVariante, mentionDuLayerNomme, texteDeLaMention } from '../mentions';
import { morceauxAvecMentions, phraseAplatie, type MorceauDeTexte } from '../ignores/modele';
import { citationDeMention } from '../textes/commun';
import { glypheDe } from 'ucm-plugin-socle/src/ui/Signe';

const T = TEXTES.questionsDuComposant;

/** Un titre : du texte, une mention, un chemin dont un terme est vu, un terme qui part ou un terme qui reste. */
export type MorceauDeTitre = string | { readonly mention: Mention } | { readonly chemin: string; readonly vus: readonly string[] } | { readonly retire: string } | { readonly retenu: string };

/** Un nom sur une ligne de l'effet : du texte, avec ce qui part ou ce qui arrive. */
export type MorceauDEffet = string | { readonly mention: Mention } | { readonly ancien: string } | { readonly nouveau: string };

export interface ReponseProposee {
  readonly libelle: string;
  /** Ce que `repondre` envoie : la clé du candidat, sinon son nom. */
  readonly reponse: string;
  /** Le nom du token que le bouton adopte, écrit à côté du bouton d'un token proche. */
  readonly token?: string;
}

export interface CarteDeQuestion {
  /** L'identifiant de la question, que `repondre` et `annuler-reponse` portent. */
  readonly id: string;
  readonly constat: Constat;
  readonly composant?: string;
  readonly titre: readonly MorceauDeTitre[];
  /** Le titre en texte, pour le nom accessible des boutons. */
  readonly titreEnTexte: string;
  readonly origine: string | null;
  /** Les mentions des variantes de la question précèdent `meta` ; vide quand elle ne nomme aucune variante. */
  readonly lieu: readonly MorceauDeLieu[];
  readonly meta: string;
  readonly mentions?: readonly Mention[];
  readonly morceauxDeMeta?: readonly MorceauDeTexte[];
  /** Ce que le moteur a compté chez les autres variants ; posé en texte simple après la ligne grise. */
  readonly indice: string | null;
  readonly ancien: readonly MorceauDEffet[];
  readonly nouveau: readonly MorceauDEffet[];
  readonly principal: ReponseProposee;
  readonly autres: readonly ReponseProposee[];
  /** La ligne que la réponse tire : « title sera lié à colors/info/standard/title. » */
  readonly reponseEnTexte: (correction: Correction) => string;
  readonly reponseEnMorceaux?: (correction: Correction) => readonly MorceauDeTexte[];
  /** Un token proche : aucun bouton n'est mis en avant, et la carte n'a pas de ligne d'effet. */
  readonly proche: boolean;
  /** Ce que deux cartes partagent pour se montrer en une seule ; `null` quand la carte reste seule. */
  readonly groupe: string | null;
  /** Présent pour une cible de question à champ libre : la carte montre un champ au lieu des boutons de candidats. */
  readonly saisie?: { readonly type: string };
  /** Les layers que Sélectionner vise, quand ce ne sont pas ceux du constat : ceux de la cible. */
  readonly layers?: readonly string[];
}

export interface ContexteDeQuestions {
  readonly composant: string;
  readonly variants: ReadonlyArray<{ readonly id: string; readonly nom: string }>;
  readonly layers: ReadonlyMap<string, string>;
}

const layerDe = (constat: Constat, nom: string, type?: string): Mention => {
  const mention = lireLaMentionDuLayer(constat.faits);
  return mention?.segments.at(-1)?.texte === nom ? mention : mentionDuLayerNomme(nom, type);
};
const lieuDeVariantes = (contexte: ContexteDeQuestions, noms: readonly string[]): MorceauDeLieu[] => {
  const mention = mentionDesVariants(contexte.composant, contexte.variants, noms);
  return mention === null ? [] : [{ mention }];
};

const texte = (valeur: string | number | undefined): string | null => (typeof valeur === 'string' && valeur !== '' ? valeur : null);
const nombre = (valeur: string | number | undefined): number | null => (typeof valeur === 'number' && Number.isFinite(valeur) ? valeur : null);

/**
 * Ce que la carte ajoute à sa ligne grise quand le constat le dit : le layer est masqué (Q-F3-1), et la réponse règle d'autres segments
 * de la même liaison (`autresEcarts`, Q-F3-16). Vide sinon.
 */
function faitsAjoutes(constat: Constat, layer: string, citer: (mention: Mention) => string): string {
  const masque = TEXTES.carteDuComposant.masquage(layer, texte(constat.faits.masque), texte(constat.faits.ancetre) === null ? null : citer(mentionDuLayerNomme(texte(constat.faits.ancetre)!)));
  const autres = texte(constat.faits.autresEcarts);
  return [masque, autres === null ? '' : TEXTES.carteDuComposant.reglesAussi(autres)].filter((phrase) => phrase !== '').join(' ');
}

const avecLesFaits = (constat: Constat, layer: string, meta: string, citer: (mention: Mention) => string): string => {
  const ajoutes = faitsAjoutes(constat, layer, citer);
  return ajoutes === '' ? meta : `${meta} ${ajoutes}`;
};

/** La famille de layout dont C29 cherche un token, d'après le champ lu : la règle du kit (`familleLayoutCompatible`). */
function familleDeLayout(champ: string): string {
  if (/radius/i.test(champ)) return 'radius';
  if (/^(strokeWeight|borderWidth|stroke(Top|Right|Bottom|Left)Weight)$/i.test(champ)) return 'stroke';
  return 'sizing';
}

function sansPrefixe(nom: string, composant: string): string {
  const prefixe = `${composant.toLowerCase()}/`;
  return nom.toLowerCase().startsWith(prefixe) ? nom.slice(prefixe.length) : nom;
}

const reponseDe = (candidat: { readonly cle?: string; readonly nom: string }): string => candidat.cle ?? candidat.nom;

/** Un nom de token : les segments du nom du layer prennent la couleur d'un ajout. */
function effetDuChemin(nom: string, layer: string): MorceauDEffet[] {
  const morceaux: MorceauDEffet[] = [];
  let reste = '';
  nom.split('/').forEach((segment, rang) => {
    const devant = rang > 0 ? '/' : '';
    if (segment.toLowerCase() !== layer.toLowerCase()) {
      reste += `${devant}${segment}`;
      return;
    }
    if (`${reste}${devant}` !== '') morceaux.push(`${reste}${devant}`);
    reste = '';
    morceaux.push({ nouveau: segment });
  });
  if (reste !== '') morceaux.push(reste);
  return morceaux;
}

/** Un nom de token où le segment `segment` prend la couleur d'un départ ou d'une arrivée. */
function effetDuSegment(nom: string, segment: string, arrivee: boolean): MorceauDEffet[] {
  const segments = nom.split('/');
  const rang = segments.findIndex((candidat) => candidat.toLowerCase() === segment.toLowerCase());
  if (rang < 0) return [nom];
  const avant = segments.slice(0, rang).map((candidat) => `${candidat}/`).join('');
  const apres = segments.slice(rang + 1).map((candidat) => `/${candidat}`).join('');
  return [...(avant === '' ? [] : [avant]), arrivee ? { nouveau: segments[rang] } : { ancien: segments[rang] }, ...(apres === '' ? [] : [apres])];
}

function questionDEtat(constat: Constat, id: string, candidats: readonly { readonly cle?: string; readonly nom: string }[], indice: string, contexte: ContexteDeQuestions): CarteDeQuestion | null {
  const mentions: Mention[] = [];
  const citer = (mention: Mention): string => { mentions.push(mention); return citationDeMention(mentions.length - 1); };
  const axe = texte(constat.faits.axe);
  const etat = texte(constat.faits.valeur);
  const actuel = texte(constat.faits.token);
  const segment = texte(constat.faits.segment);
  if (candidats.length === 0 || axe === null || etat === null || actuel === null || segment === null) return null;
  const premier = candidats[0];
  const layer = contexte.layers.get(constat.layers[0] ?? '') ?? 'layer';
  const champ = constat.faits.plageDebut !== undefined ? T.texte : constat.faits.champ === 'strokes' ? T.stroke : T.fill;
  const noms = constat.variants.map((variant) => contexte.variants.find((candidat) => candidat.id === variant)?.nom ?? variant);
  const variant = `${axe}=${etat}`;
  const mentionDeLEtat = mentionDUneVariante(contexte.composant, contexte.variants, variant);
  return {
    id, constat, mentions, origine: null, lieu: noms.length === 0 ? [] : lieuDeVariantes(contexte, noms),
    titre: [T.lierLe(champ), ...(mentionDeLEtat === null ? [] : [{ mention: mentionDeLEtat }]), T.a, { chemin: premier.nom, vus: [etat] }, T.finDeLaQuestion],
    titreEnTexte: `${T.lierLe(champ)}${variant}${T.a}${premier.nom}${T.finDeLaQuestion}`,
    meta: avecLesFaits(constat, citer(layerDe(constat, layer)), `${T.layerSuivi(citer(layerDe(constat, layer)))}${T.lieAuRepos}`, citer),
    indice,
    ancien: effetDuSegment(actuel, segment, false),
    nouveau: effetDuSegment(premier.nom, etat, true),
    principal: { libelle: T.lierAuTokenDEtat(etat), reponse: reponseDe(premier) },
    autres: candidats.slice(1).map((candidat) => ({ libelle: T.lierA(sansPrefixe(candidat.nom, contexte.composant).split('/').slice(-1)[0]), reponse: reponseDe(candidat) })),
    reponseEnTexte: (correction) => T.seraLie(citer(layerDe(constat, layer)), correction.apres.nom),
    proche: false, groupe: null,
  };
}

function questionDeNom(constat: Constat, id: string, candidats: readonly { readonly cle?: string; readonly nom: string }[], contexte: ContexteDeQuestions): CarteDeQuestion | null {
  const propriete = texte(constat.faits.propriete);
  const avant = texte(constat.faits.avant);
  if (propriete === null || avant === null || candidats.length === 0) return null;
  const premier = candidats[0];
  const noms = constat.variants.map((id) => contexte.variants.find((v) => v.id === id)?.nom ?? id);
  const layer = lireLaMentionDuLayer(constat.faits);
  return {
    id, constat, origine: propriete, lieu: lieuDeVariantes(contexte, noms), indice: null,
    titre: [T.renommer, { retire: avant }, T.en, { retenu: premier.nom }, ...(layer === null ? [] : [T.pourLeLayer, { mention: layer }]), T.finDeLaQuestion],
    titreEnTexte: `${T.renommer}${avant}${T.en}${premier.nom}${layer === null ? '' : `${T.pourLeLayer}${texteDeLaMention(layer)}`}${T.finDeLaQuestion}`,
    meta: `${T.lesTokensEmploient(premier.nom)}${T.codeADevoirModifier}`,
    ancien: [{ ancien: avant }],
    nouveau: [{ nouveau: premier.nom }],
    principal: { libelle: T.boutonRenommer, reponse: reponseDe(premier) },
    autres: candidats.slice(1).map((candidat) => ({ libelle: T.renommerEn(candidat.nom), reponse: reponseDe(candidat) })),
    reponseEnTexte: (correction) => T.seraRenomme(correction.avant ?? avant, correction.apres.nom),
    proche: false, groupe: null,
  };
}

function questionDeLiaison(constat: Constat, id: string, candidats: readonly { readonly cle?: string; readonly nom: string }[], contexte: ContexteDeQuestions): CarteDeQuestion | null {
  const mentions: Mention[] = [];
  const citer = (mention: Mention): string => { mentions.push(mention); return citationDeMention(mentions.length - 1); };
  if (candidats.length === 0) return null;
  const layer = (constat.layers.length === 1 ? texte(constat.faits.calque) : null) ?? contexte.layers.get(constat.layers[0] ?? '') ?? texte(constat.faits.calque) ?? 'layer';
  const premier = candidats[0];
  const nom = sansPrefixe(premier.nom, contexte.composant);
  const noms = constat.variants.map((variant) => contexte.variants.find((candidat) => candidat.id === variant)?.nom ?? variant);
  const lie = texte(constat.faits.token) ?? (constat.code === 'C59' ? texte(constat.faits.variable) : null) ?? (constat.code === 'C86' ? texte(constat.faits.ancienne) : null);
  const autres = candidats.slice(1);
  const suite = autres.length === 0 ? '' : `${autres.map((candidat) => `\`${sansPrefixe(candidat.nom, contexte.composant)}\``).join(', ')}${T.convientAussi(autres.length)}`;
  // C86 : le layer porte souvent un nom de texte (« ou ») ; le titre dit « le layer » pour qu'il ne se lise pas comme un mot de la phrase.
  const lieu = `${lie === null ? T.sansVariable(citer(layerDe(constat, layer))) : T.liePar(citer(layerDe(constat, layer)), sansPrefixe(lie, contexte.composant))}${constat.code === 'C86' ? T.seuleDuGroupe : ''}`;
  const lier = constat.code === 'C86' ? T.lierLeLayer : T.lier;
  const titreDIcone = constat.code === 'C92' ? TEXTES.aFaireDuComposant.couleurDIconeQuestion(texte(constat.faits.hote) ?? contexte.composant) : null;
  const piece = texte(constat.faits.piece) ?? '';
  const pieceCitee = piece === '' ? '' : citer(mentionDeComposantImbrique(piece, sorteDeLImbrique({ nom: piece, reglesTrouvees: false })));
  const variante = mentionDUneVariante(contexte.composant, contexte.variants, texte(constat.faits.variante) ?? '');
  const varianteCitee = variante === null ? '' : citer(variante);
  return {
    id, constat, mentions, origine: null, lieu: noms.length === 0 ? [] : lieuDeVariantes(contexte, noms), indice: null,
    titre: titreDIcone === null ? [lier, { mention: layerDe(constat, layer) }, T.a, { chemin: nom, vus: [layer] }, T.finDeLaQuestion] : [titreDIcone],
    titreEnTexte: titreDIcone ?? `${lier}${texteDeLaMention(layerDe(constat, layer))}${T.a}${nom}${T.finDeLaQuestion}`,
    meta: titreDIcone === null ? avecLesFaits(constat, citer(layerDe(constat, layer)), `${noms.length === 0 ? `${lieu.charAt(0).toUpperCase()}${lieu.slice(1)}` : lieu}${suite}`, citer)
      : TEXTES.aFaireDuComposant.couleurDIcone(pieceCitee, varianteCitee, citer(mentionDuLayerNomme(texte(constat.faits.instance) ?? '', 'INSTANCE')), texte(constat.faits.champ) ?? 'fills', citer(layerDe(constat, layer)), texte(constat.faits.token) ?? '', nombre(constat.faits.sousInstance) === 1),
    ancien: lie !== null ? [sansPrefixe(lie, contexte.composant)] : [{ mention: layerDe(constat, layer) }, `, ${TEXTES.correctionsDuComposant.enDur(texte(constat.faits.champ) ?? 'fills')}`],
    nouveau: effetDuChemin(nom, layer),
    principal: { libelle: T.boutonLier, reponse: reponseDe(premier) },
    autres: autres.map((candidat) => ({ libelle: T.lierA(sansPrefixe(candidat.nom, contexte.composant).split('/').slice(-1)[0]), reponse: reponseDe(candidat) })),
    reponseEnTexte: (correction) => T.seraLie(citer(layerDe(constat, layer)), sansPrefixe(correction.apres.nom, contexte.composant)),
    proche: false, groupe: null,
  };
}

type CandidatDeQuestion = { readonly cle?: string; readonly nom: string; readonly valeur?: number };

/**
 * C29 sans token exact : l'écart que chaque candidat apporte, jamais choisi d'avance. Le titre ne cite aucun candidat, et chaque bouton
 * dit la valeur adoptée. Deux cartes qui ont même layer, même champ, même valeur et mêmes candidats partagent un groupe.
 */
function questionProche(constat: Constat, id: string, candidats: readonly CandidatDeQuestion[], contexte: ContexteDeQuestions): CarteDeQuestion | null {
  const mentions: Mention[] = [];
  const citer = (mention: Mention): string => { mentions.push(mention); return citationDeMention(mentions.length - 1); };
  const champ = texte(constat.faits.champ);
  const valeur = nombre(constat.faits.valeur);
  const cibles = candidats.map((candidat) => nombre(candidat.valeur));
  if (candidats.length === 0 || champ === null || valeur === null || cibles.some((cible) => cible === null)) return null;
  const layer = (constat.layers.length === 1 ? texte(constat.faits.calque) : null) ?? contexte.layers.get(constat.layers[0] ?? '') ?? texte(constat.faits.calque) ?? 'layer';
  const propriete = TEXTES.aFaireDuComposant.proprieteDeFigma(champ);
  const famille = familleDeLayout(champ);
  const propositions: ReponseProposee[] = candidats.map((candidat, rang) => {
    const cible = cibles[rang] as number;
    return {
      libelle: T.adopter(cible, cible > valeur ? glypheDe('ajouter') : glypheDe('retirer'), Number(Math.abs(cible - valeur).toFixed(2))),
      reponse: reponseDe(candidat), token: sansPrefixe(candidat.nom, contexte.composant),
    };
  });
  return {
    id, constat, mentions, origine: null, lieu: [], indice: null,
    titre: [T.leDeLayer(propriete), { mention: layerDe(constat, layer) }, T.vautSansToken(valeur, famille)],
    titreEnTexte: `${T.leDeLayer(propriete)}${texteDeLaMention(layerDe(constat, layer))}${T.vautSansToken(valeur, famille)}`,
    meta: avecLesFaits(constat, citer(layerDe(constat, layer)), T.lierChangeLeRendu, citer),
    ancien: [], nouveau: [],
    principal: propositions[0], autres: propositions.slice(1),
    reponseEnTexte: (correction) => {
      const rang = candidats.findIndex((candidat) => (candidat.cle !== undefined ? candidat.cle === correction.apres.cle : candidat.nom === correction.apres.nom));
      const token = sansPrefixe(correction.apres.nom, contexte.composant);
      return rang < 0 ? T.seraLie(citer(layerDe(constat, layer)), token) : T.valeurChange(citer(layerDe(constat, layer)), token, valeur, cibles[rang] as number);
    },
    proche: true,
    groupe: JSON.stringify([layer, champ, valeur, candidats.map((candidat) => [reponseDe(candidat), candidat.valeur])]),
  };
}

/** La carte d'une cible de question à champ libre : le titre, la ligne grise (suggestion, noms actuels, effet du renommage) et le champ. */
function carteDeSaisie(constat: Constat, rang: number, cible: CibleDeSaisie, contexte: ContexteDeQuestions): CarteDeQuestion {
  const mentions: Mention[] = [];
  const citer = (mention: Mention): string => { mentions.push(mention); return citationDeMention(mentions.length - 1); };
  const id = cleDeCible(constat.question?.id ?? constat.id, rang);
  const noms = cible.variants.map((variant) => contexte.variants.find((candidat) => candidat.id === variant)?.nom ?? variant);
  const nom = cible.noms.length === 1 ? cible.noms[0] : null;
  return {
    id, constat, mentions, origine: null, lieu: noms.length === 0 ? [] : lieuDeVariantes(contexte, noms), indice: null,
    titre: nom === null ? [T.nommerLeLayerDesVariants] : [T.nommerLeLayer, { mention: layerDe(constat, nom, cible.type) }],
    titreEnTexte: nom === null ? T.nommerLeLayerDesVariants : `${T.nommerLeLayer}${texteDeLaMention(layerDe(constat, nom, cible.type))}`,
    meta: [
      cible.propose === undefined ? '' : T.nomSuggere(citer(mentionDuLayerNomme(cible.propose, cible.type))),
      cible.presents.length === 0 ? '' : T.nomsActuels(cible.presents.map((nom) => citer(mentionDuLayerNomme(nom, cible.type)))),
      TEXTES.aFaireDuComposant.noteDeRenommage,
    ].filter((phrase) => phrase !== '').join(' '),
    ancien: [], nouveau: [],
    principal: { libelle: T.boutonRenommer, reponse: '' }, autres: [],
    reponseEnTexte: (correction) => T.layerSeraRenomme(citer(mentionDuLayerNomme(correction.avant ?? nom ?? '', cible.type)), citer(mentionDuLayerNomme(correction.apres.nom, cible.type))),
    proche: false, groupe: null, saisie: { type: cible.type }, layers: cible.layers,
  };
}

function finirLaCarte(carte: CarteDeQuestion | null, composant: string): CarteDeQuestion | null {
  if (carte === null) return null;
  const titreEnTexte = carte.titre.map((m) => typeof m === 'string' ? m : 'mention' in m ? texteDeLaMention(m.mention) : 'chemin' in m ? m.chemin : 'retire' in m ? m.retire : m.retenu).join('');
  return { ...carte, composant, titreEnTexte, reponseEnTexte: (correction) => phraseAplatie(carte.reponseEnTexte(correction), carte.mentions ?? []), reponseEnMorceaux: (correction) => morceauxAvecMentions(carte.reponseEnTexte(correction), carte.mentions ?? []), meta: phraseAplatie(carte.meta, carte.mentions ?? []), morceauxDeMeta: morceauxAvecMentions(carte.meta, carte.mentions ?? []) };
}

/** Les cartes d'un constat : une par cible pour une question à champ libre, une seule pour les autres, aucune sans proposition à faire. */
export function cartesDeQuestion(constat: Constat, contexte: ContexteDeQuestions): CarteDeQuestion[] {
  const cibles = constat.question?.saisie?.cibles;
  if (cibles !== undefined) return cibles.map((cible, rang) => finirLaCarte(carteDeSaisie(constat, rang, cible, contexte), contexte.composant)!);
  const carte = carteDeQuestion(constat, contexte);
  return carte === null ? [] : [carte];
}

/** La carte d'une question du moteur, ou `null` quand elle n'a pas de candidat à proposer. */
export function carteDeQuestion(constat: Constat, contexte: ContexteDeQuestions): CarteDeQuestion | null {
  const { question } = constat;
  if (!question) return null;
  if (constat.code === 'C12' || constat.code === 'C13') return finirLaCarte(questionDeNom(constat, question.id, question.candidats, contexte), contexte.composant);
  if (constat.code === 'C16' && question.indice !== undefined) {
    const etat = questionDEtat(constat, question.id, question.candidats, question.indice, contexte);
    if (etat) return finirLaCarte(etat, contexte.composant);
  }
  if (constat.code === 'C29' && constat.faits.proche === 1) {
    const proche = questionProche(constat, question.id, question.candidats, contexte);
    if (proche) return finirLaCarte(proche, contexte.composant);
  }
  return finirLaCarte(questionDeLiaison(constat, question.id, question.candidats, contexte), contexte.composant);
}

/** Des cartes que la liste montre en une : une par variant dans le kit, une seule à l'écran. */
export interface GroupeDeQuestions {
  /** La carte qui se montre : la première du groupe. */
  readonly carte: CarteDeQuestion;
  /** Toutes les cartes du groupe, dont la première. */
  readonly cartes: readonly CarteDeQuestion[];
}

/**
 * Regroupe les cartes qui portent le même `groupe`. Une carte répondue ne se mêle qu'aux cartes qui ont reçu le même token.
 * Le groupe garde l'ordre de sa première carte. Aucune correction ne se calcule ici.
 */
export function regrouperLesCartes(cartes: readonly CarteDeQuestion[], repondues: Readonly<Record<string, Correction>>): GroupeDeQuestions[] {
  const groupes = new Map<string, CarteDeQuestion[]>();
  for (const carte of cartes) {
    const reponse = repondues[carte.id];
    const cle = carte.groupe === null ? `seule:${carte.id}` : `${carte.groupe}|${reponse === undefined ? 'a-trancher' : `repondue:${reponse.apres.cle ?? reponse.apres.nom}`}`;
    groupes.set(cle, [...(groupes.get(cle) ?? []), carte]);
  }
  return [...groupes.values()].map((liste) => ({ carte: liste[0], cartes: liste }));
}

/** Ce que `repondre` envoie quand le designer répond au groupe : une demande par question. */
export const reponsesDuGroupe = (groupe: GroupeDeQuestions, reponse: string): ReadonlyArray<{ readonly question: string; readonly reponse: string }> =>
  groupe.cartes.map((carte) => ({ question: carte.id, reponse }));

/** Les constats qui posent une question : ceux qui n'ont pas de correction, et dont la question a un candidat ou un champ libre. */
export const estUneQuestion = (constat: Constat): boolean => constat.question !== undefined && constat.correction === undefined && (constat.question.candidats.length > 0 || constat.question.saisie !== undefined);
