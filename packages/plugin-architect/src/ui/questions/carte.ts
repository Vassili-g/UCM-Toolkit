/**
 * Les choix et les saisies du moteur en carte commune, sans DOM. La structure libre masque Ignorer et Ne plus proposer.
 *
 * Une question garde sa carte : la réponse tirée ajoute sous les réponses l'encart de sa correction (`tiree`), et les actions deviennent
 * celles d'une correction. Une carte sans réponse cochée d'avance (`aChoisir`) n'a pas de bouton de réponse : cocher répond. Sa réponse qui
 * garde le contrat ne tire rien, et le bouton « Garder tel quel » range la carte.
 */
import { phraseDeConstat } from '@ucm-kit/core/controles';
import { mentionDeChamp, mentionDeToken, mentionDeValeurEnDur, morceauEmphase, morceauMention, morceauTexte, objetsRepetes, type ActionDeCarte, type CarteDeConstat, type EncartDeChoix, type EncartDeSaisie, type EncartDeValeurs, type Mention, type Morceau } from '@ucm-kit/core/referentiel';
import { actionGarder, boutonSelectionner, sansRepetition, type OptionsDeCarte } from '../ignores/carte';
import { layersASelectionner, morceauxAvecMentions, versLesMorceaux } from '../ignores/modele';
import { lireLaMentionDuLayer } from '../../mentionsDesConstats';
import { mentionDesVariants, mentionDuLayerNomme, texteDeLaMention } from '../mentions';
import { citationDeMention } from '../textes/commun';
import { TEXTES } from '../textes';
import { ACTIONS_DE_CORRECTION, ligneDuBlocDeRegles, type CarteDeCorrectionPrete } from '../corrections/carte';
import { ACTIONS_DE_CARTE } from '../ignores/carte';
import { composantDeLaReponse, estUneQuestionDeMot, estUneQuestionDeModification, faitsAjoutes, reponseQuiGarde, type ContexteDeQuestions, type GroupeDeQuestions } from './modele';

const T = TEXTES.questionsDuComposant;

export interface OptionsDeQuestion extends OptionsDeCarte {
  readonly plusTard: boolean;
  readonly saisie?: string;
  readonly refus?: string;
  /** La réponse que le designer a cochée dans la carte ; absente tant qu'il n'a rien coché. */
  readonly choisie?: string;
  /** La carte de la correction que la réponse a tirée : son encart et ses actions entrent dans la carte de la question. */
  readonly tiree?: CarteDeCorrectionPrete;
}

export function layersDuGroupe(groupe: GroupeDeQuestions): readonly string[] {
  return [...new Set(groupe.cartes.flatMap((membre) => membre.layers ?? layersASelectionner(membre.constat)))];
}

/** Le premier candidat est celui que le moteur propose ; aucun geste d'écriture ne part avant Lier. */
export function carteDeQuestionCommune(groupe: GroupeDeQuestions, contexte: ContexteDeQuestions, options: OptionsDeQuestion): CarteDeConstat {
  const { carte } = groupe;
  const { constat } = carte;
  const noms = [...new Set(groupe.cartes.flatMap((membre) => membre.variants ?? membre.constat.variants))].map((id) => contexte.variants.find((variant) => variant.id === id)?.nom ?? id);
  const variantes = mentionDesVariants(contexte.composant, contexte.variants, noms);
  const nom = contexte.layers.get((carte.layers ?? constat.layers)[0]) ?? String(constat.faits.calque ?? 'layer');
  // Une cible de saisie nomme son layer dans son titre ; les faits ne portent que celui du constat.
  const layer = (carte.saisie === undefined ? lireLaMentionDuLayer(constat.faits) : null) ?? carte.titre.flatMap((morceau) => typeof morceau !== 'string' && 'mention' in morceau && morceau.mention.sorte === 'layer' ? [morceau.mention] : [])[0] ?? mentionDuLayerNomme(nom);
  // C32 (P55) : la question porte sur le composant entier, citée seule dans la ligne Où.
  const questionDeMot = estUneQuestionDeMot(constat);
  const composantSeul = mentionDesVariants(contexte.composant, [], [contexte.composant]);
  const ou = questionDeMot && composantSeul !== null ? [composantSeul]
    : [...(variantes === null ? [] : [variantes]), ...(constat.layers.length === 0 ? [] : [layer])];
  // C104 et C105 attendent un choix : la réponse qui garde le contrat tient lieu du bouton Garder.
  const questionDeModification = estUneQuestionDeModification(constat);
  const principale = questionDeMot ? T.boutonRetenir : carte.principal.libelle === T.boutonRenommer ? T.boutonRenommer : T.boutonLier;
  const { tiree } = options;
  const appliquee = groupe.effet?.appliquee === true;
  const bloc = groupe.effet === undefined ? [] : ligneDuBlocDeRegles(groupe.effet, appliquee ? 'appliquee' : undefined);
  const contexteDePhrase = { ...contexte, layers: new Map([...contexte.layers, [constat.layers[0], texteDeLaMention(layer)]]) };
  const phrase = phraseDeConstat(constat, contexteDePhrase, groupe.cartes.map((membre) => membre.constat));
  const nomDeValeur = constat.code === 'C12' || constat.code === 'C13';
  const titre = (): Morceau[] => carte.titre.flatMap((morceau): Morceau[] => typeof morceau === 'string' ? [morceauTexte(morceau)] : 'mention' in morceau ? [morceauMention(morceau.mention)] : []);
  const quoi = carte.saisie !== undefined ? titre() : constat.code === 'C25'
    ? [morceauTexte(T.leChamp), morceauMention(mentionDeChamp(constat.faits.champ === 'strokes' ? 'stroke' : 'fill')), morceauTexte(T.sansVariableDuChamp)]
    : carte.proche ? titre()
      : nomDeValeur ? undefined : phrase?.quoi ?? versLesMorceaux(carte.meta, contexte);
  const mentions: Mention[] = [];
  const citer = (mention: Mention): string => { mentions.push(mention); return citationDeMention(mentions.length - 1); };
  const ajoutes = faitsAjoutes(constat, citer(layer), citer, quoi === phrase?.quoi);
  const consequence = carte.saisie !== undefined ? versLesMorceaux(carte.morceauxDeMeta ?? carte.meta, contexte) : [
    ...(nomDeValeur ? [morceauTexte(T.codeADevoirModifier)] : carte.proche ? [morceauTexte(T.lierChangeLeRendu)] : phrase?.consequence ?? []),
    ...(ajoutes === '' ? [] : [morceauTexte(' '), ...versLesMorceaux(morceauxAvecMentions(ajoutes, mentions), contexte)]),
    ...(constat.code === 'C86' ? [morceauTexte(` ${T.seuleDuGroupe}`)] : []),
    ...(constat.faits.ancienKit === 1 ? [morceauTexte(` ${TEXTES.correctionsDuComposant.ancienKit}`)] : []),
    ...(carte.indice === null ? [] : [morceauTexte(` ${carte.indice}`)]),
    ...(bloc.length === 0 ? [] : [morceauTexte(' '), ...bloc]),
  ];
  const quoiMarque = constat.code === 'C16' ? quoi?.map((morceau) => 'mention' in morceau && morceau.mention.sorte === 'token' && morceau.mention.segments.at(-1)?.texte === constat.faits.token
    ? morceauMention(mentionDeToken(String(constat.faits.token), { retire: String(constat.faits.segment ?? '') })) : morceau) : quoi;
  const base: CarteDeConstat = { id: carte.id, tete: { gabarit: 'question' }, ...(appliquee ? { etat: 'appliquee' as const } : {}), ou, ...(quoiMarque === undefined ? {} : { quoi: quoiMarque }), ...(consequence.length === 0 ? {} : { consequence }) };
  if (options.plusTard) return sansRepetition({ ...base, etat: 'plus-tard', actions: [{ id: 'repondre-maintenant', libelle: T.repondreMaintenant, inactive: options.inactif }] });
  const candidats = constat.question?.candidats ?? [];
  const tokenActuel = constat.faits.token ?? (constat.code === 'C59' ? constat.faits.variable : constat.code === 'C86' ? constat.faits.ancienne : undefined);
  const valeur = constat.faits.valeur;
  const actuel: Morceau[] = nomDeValeur ? [morceauEmphase(String(constat.faits.avant ?? ''))]
    : tokenActuel !== undefined ? [morceauMention(mentionDeToken(String(tokenActuel), questionDeMot ? { retenu: String(constat.faits.mot ?? '') } : {}))]
      : [morceauMention(mentionDeValeurEnDur(typeof valeur === 'number' ? `${valeur} px` : String(valeur ?? TEXTES.correctionsDuComposant.enDur(String(constat.faits.champ ?? 'fills')))))];
  // Le constat peut déjà citer la variable actuelle dans sa phrase. L'encart ne la répète pas.
  const actuelDejaCite = objetsRepetes({ ...base, encart: { forme: 'choix', titre: '', actuel: { titre: '', valeur: actuel }, reponses: [] } }).length > 0;
  const encart: EncartDeChoix | EncartDeSaisie = questionDeModification ? {
      forme: 'choix', titre: constat.code === 'C105' ? carte.titreEnTexte : T.choixDuTexte, ...(options.choisie === undefined ? {} : { propose: options.choisie }),
      reponses: candidats.map((candidat) => ({ id: candidat.cle ?? candidat.nom, texte: [morceauTexte(candidat.nom)] })),
    } : carte.saisie !== undefined ? {
      forme: 'saisie', titre: T.champDeNom, nomAccessible: T.repondre(T.champDeNom, carte.titreEnTexte),
      valeur: options.saisie ?? groupe.effet?.lignes[0]?.correction.apres.nom ?? '', action: 'lier', inactive: options.inactif || tiree !== undefined,
      ...(options.refus === undefined ? {} : { refus: options.refus }),
    } : {
      forme: 'choix', titre: questionDeMot ? T.choixDesigne : nomDeValeur ? carte.origine ?? T.boutonRenommer : T.choixLierA,
      ...(actuelDejaCite ? {} : { actuel: { titre: questionDeMot ? T.colonneToken : TEXTES.legendeAujourdhui, valeur: actuel } }),
      ...(options.choisie !== undefined ? { propose: options.choisie } : carte.aChoisir === true ? {} : { propose: carte.principal.reponse }),
      reponses: candidats.map((candidat) => ({
        id: candidat.cle ?? candidat.nom,
        texte: constat.code === 'C22' && questionDeMot ? [morceauTexte(candidat.nom)] : questionDeMot ? (candidat.cle === '' ? [morceauTexte(T.aucuneValeur)] : [morceauMention(mentionDesVariants(composantDeLaReponse(candidat.cle, contexte.composant), [], [composantDeLaReponse(candidat.cle, contexte.composant)])!), morceauTexte(` ${candidat.nom}`)])
          : nomDeValeur ? [morceauEmphase(candidat.nom)] : [morceauMention(mentionDeToken(candidat.nom, constat.code === 'C16' ? { retenu: String(constat.faits.valeur ?? '') } : {}))],
        ...(carte.proche && typeof candidat.valeur === 'number' && typeof valeur === 'number'
          ? { meta: T.ecartDuToken(candidat.valeur, Number((candidat.valeur - valeur).toFixed(2))) }
          : constat.code === 'C29' ? { meta: T.memeValeur } : {}),
      })),
    };
  const sansEffet = sansRepetition({
    ...base,
    ...(questionDeModification && groupe.effet === undefined && phrase?.geste !== undefined ? { geste: phrase.geste } : {}),
    encart,
    actions: actionsDeLaQuestion(groupe, options, principale),
  });
  // L'encart tiré s'ajoute après coup : la ligne Où écrite avant la réponse reste la même après elle.
  if (tiree?.carte.encart?.forme !== 'valeurs') return sansEffet;
  return { ...sansEffet, encart: { ...encart, effet: effetSousLaQuestion(tiree.carte.encart, sansEffet.ou) } };
}

/** L'encart de ce que la réponse écrit, sans sa colonne « qui » quand la ligne Où cite déjà tout ce qu'elle dirait. */
function effetSousLaQuestion(effet: EncartDeValeurs, ou: readonly Mention[]): EncartDeValeurs {
  const cle = (mention: Mention): string => `${mention.sorte}\n${texteDeLaMention(mention)}`;
  const citees = new Set(ou.map(cle));
  const dejaCite = effet.lignes.every(({ qui }) => qui !== undefined && qui.every((morceau) => typeof morceau !== 'string' && 'mention' in morceau && citees.has(cle(morceau.mention))));
  if (!dejaCite) return effet;
  const { titreQui: _titre, ...reste } = effet;
  return { ...reste, lignes: effet.lignes.map(({ qui: _qui, ...ligne }) => ligne) };
}

/**
 * Les actions d'une question. Sans réponse : « Lier à » ou « Renommer », ou « Garder tel quel » quand la réponse cochée garde le contrat.
 * Répondue : Appliquer, comme sur une correction, puis « Annuler la réponse ». Écrite : de quoi retrouver les layers et le bloc de règles.
 */
function actionsDeLaQuestion(groupe: GroupeDeQuestions, options: OptionsDeQuestion, libelle: string): ActionDeCarte[] {
  const { carte } = groupe;
  const { constat } = carte;
  const titre = carte.titreEnTexte;
  const constats = groupe.cartes.map((membre) => membre.constat);
  const questionDeMot = estUneQuestionDeMot(constat);
  const repondue = options.tiree !== undefined;
  const appliquee = groupe.effet?.appliquee === true;
  const deLaCorrection = (id: string): ActionDeCarte[] => (options.tiree?.carte.actions ?? []).filter((action) => action.id === id);
  const selectionner = questionDeMot ? [] : boutonSelectionner(layersDuGroupe(groupe), titre, options, appliquee);
  // Un seul bouton bordé : « Montrer le bloc de règles » ne le prend que sur une carte écrite sans layer à sélectionner.
  const montrer = deLaCorrection(ACTIONS_DE_CORRECTION.montrerLesRegles).map(({ principale: _, ...action }) => ({ ...action, ...(appliquee && selectionner.length === 0 ? { principale: true as const } : {}) }));
  if (appliquee) return [...selectionner, ...montrer];
  const gardeChoisie = carte.aChoisir === true && options.choisie !== undefined && reponseQuiGarde(constat, options.choisie);
  const garder = TEXTES.aFaireDuComposant.garderTelQuel;
  const premiere: ActionDeCarte[] = repondue ? deLaCorrection(ACTIONS_DE_CORRECTION.appliquer)
    : gardeChoisie ? [{ id: ACTIONS_DE_CARTE.garder, libelle: garder, principale: true, inactive: options.inactif, nomAccessible: TEXTES.aFaireDuComposant.garderCeConstat(garder, titre) }]
      : carte.aChoisir === true ? [] : [{ id: 'lier', libelle, principale: true, inactive: options.inactif, nomAccessible: questionDeMot ? T.retenirLaValeur(String(constat.faits.mot ?? '')) : T.repondre(libelle, titre) }];
  return [
    ...premiere,
    ...selectionner,
    ...montrer,
    ...(estUneQuestionDeModification(constat) ? [] : actionGarder(constats, titre, options, false)),
    repondue ? { id: 'annuler', libelle: T.annulerLaReponse, inactive: options.inactif, nomAccessible: T.annulerLaReponseDe(titre) }
      : { id: 'plus-tard', libelle: T.plusTard, inactive: options.inactif, nomAccessible: T.plusTardPour(titre) },
    ...(options.sansIgnorer === true ? [] : [
      { id: 'ne-plus-proposer', libelle: TEXTES.correctionsDuComposant.nePlusProposer(0), rare: true, inactive: options.inactif },
      { id: 'ignorer', libelle: TEXTES.aFaireDuComposant.ignorer, rare: true, inactive: options.inactif, nomAccessible: TEXTES.aFaireDuComposant.ignorerCeConstat(titre) },
    ]),
  ];
}
