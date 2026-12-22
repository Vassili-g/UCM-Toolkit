/** Les choix et les saisies du moteur en carte commune, sans DOM. La structure libre masque Ignorer et Ne plus proposer. */
import { phraseDeConstat } from '@ucm-kit/core/controles';
import { mentionDeChamp, mentionDeToken, mentionDeValeurEnDur, morceauEmphase, morceauMention, morceauTexte, objetsRepetes, type CarteDeConstat, type Mention, type Morceau } from '@ucm-kit/core/referentiel';
import { actionGarder, boutonSelectionner, sansRepetition, type OptionsDeCarte } from '../ignores/carte';
import { layersASelectionner, morceauxAvecMentions, versLesMorceaux } from '../ignores/modele';
import { lireLaMentionDuLayer } from '../../mentionsDesConstats';
import { mentionDesVariants, mentionDuLayerNomme, texteDeLaMention } from '../mentions';
import { citationDeMention } from '../textes/commun';
import { TEXTES } from '../textes';
import { composantDeLaReponse, estUneQuestionDeMot, estUneQuestionDeTexte, faitsAjoutes, type ContexteDeQuestions, type GroupeDeQuestions } from './modele';

const T = TEXTES.questionsDuComposant;

export interface OptionsDeQuestion extends OptionsDeCarte {
  readonly plusTard: boolean;
  readonly saisie?: string;
  readonly refus?: string;
  /** La réponse que le designer a cochée dans la carte ; absente tant qu'il n'a rien coché. */
  readonly choisie?: string;
}

export function layersDuGroupe(groupe: GroupeDeQuestions): readonly string[] {
  return [...new Set(groupe.cartes.flatMap((membre) => membre.layers ?? layersASelectionner(membre.constat)))];
}

/** Le premier candidat est celui que le moteur propose ; aucun geste d'écriture ne part avant Lier. */
export function carteDeQuestionCommune(groupe: GroupeDeQuestions, contexte: ContexteDeQuestions, options: OptionsDeQuestion): CarteDeConstat {
  const { carte } = groupe;
  const { constat } = carte;
  const noms = [...new Set(groupe.cartes.flatMap((membre) => membre.constat.variants))].map((id) => contexte.variants.find((variant) => variant.id === id)?.nom ?? id);
  const variantes = mentionDesVariants(contexte.composant, contexte.variants, noms);
  const nom = contexte.layers.get(constat.layers[0]) ?? String(constat.faits.calque ?? 'layer');
  const layer = lireLaMentionDuLayer(constat.faits) ?? carte.titre.flatMap((morceau) => typeof morceau !== 'string' && 'mention' in morceau && morceau.mention.sorte === 'layer' ? [morceau.mention] : [])[0] ?? mentionDuLayerNomme(nom);
  // C32 (P55) : la question porte sur le composant entier, citée seule dans la ligne Où.
  const questionDeMot = estUneQuestionDeMot(constat);
  const composantSeul = mentionDesVariants(contexte.composant, [], [contexte.composant]);
  const ou = questionDeMot && composantSeul !== null ? [composantSeul]
    : [...(variantes === null ? [] : [variantes]), ...(constat.layers.length === 0 ? [] : [layer])];
  // C104 : le texte sans propriété de texte se répond par Retenir, rien n'étant coché d'avance ; sa carte garde Sélectionner et n'a pas de Garder, la réponse « reste toujours le même » en tient lieu.
  const questionDeTexte = estUneQuestionDeTexte(constat);
  const principale = questionDeMot || questionDeTexte ? T.boutonRetenir : carte.principal.libelle === T.boutonRenommer ? T.boutonRenommer : T.boutonLier;
  const sansChoix = carte.aChoisir === true && options.choisie === undefined;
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
    ...(carte.indice === null ? [] : [morceauTexte(` ${carte.indice}`)]),
  ];
  const quoiMarque = constat.code === 'C16' ? quoi?.map((morceau) => 'mention' in morceau && morceau.mention.sorte === 'token' && morceau.mention.segments.at(-1)?.texte === constat.faits.token
    ? morceauMention(mentionDeToken(String(constat.faits.token), { retire: String(constat.faits.segment ?? '') })) : morceau) : quoi;
  const base: CarteDeConstat = { id: carte.id, tete: { gabarit: 'question' }, ou, ...(quoiMarque === undefined ? {} : { quoi: quoiMarque }), ...(consequence.length === 0 ? {} : { consequence }) };
  if (options.plusTard) return sansRepetition({ ...base, etat: 'plus-tard', actions: [{ id: 'repondre-maintenant', libelle: T.repondreMaintenant, inactive: options.inactif }] });
  const candidats = constat.question?.candidats ?? [];
  const tokenActuel = constat.faits.token ?? (constat.code === 'C59' ? constat.faits.variable : constat.code === 'C86' ? constat.faits.ancienne : undefined);
  const valeur = constat.faits.valeur;
  const actuel: Morceau[] = nomDeValeur ? [morceauEmphase(String(constat.faits.avant ?? ''))]
    : tokenActuel !== undefined ? [morceauMention(mentionDeToken(String(tokenActuel), questionDeMot ? { retenu: String(constat.faits.mot ?? '') } : {}))]
      : [morceauMention(mentionDeValeurEnDur(typeof valeur === 'number' ? `${valeur} px` : String(valeur ?? TEXTES.correctionsDuComposant.enDur(String(constat.faits.champ ?? 'fills')))))];
  // Le constat peut déjà citer la variable actuelle dans sa phrase. L'encart ne la répète pas.
  const actuelDejaCite = objetsRepetes({ ...base, encart: { forme: 'choix', titre: '', actuel: { titre: '', valeur: actuel }, reponses: [] } }).length > 0;
  return sansRepetition({
    ...base,
    ...(questionDeTexte && phrase?.geste !== undefined ? { geste: phrase.geste } : {}),
    encart: questionDeTexte ? {
      forme: 'choix', titre: T.choixDuTexte, ...(options.choisie === undefined ? {} : { propose: options.choisie }),
      reponses: candidats.map((candidat) => ({ id: candidat.cle ?? candidat.nom, texte: [morceauTexte(candidat.nom)] })),
    } : carte.saisie !== undefined ? {
      forme: 'saisie', titre: T.champDeNom, nomAccessible: T.repondre(T.champDeNom, carte.titreEnTexte),
      valeur: options.saisie ?? '', action: 'lier', inactive: options.inactif,
      ...(options.refus === undefined ? {} : { refus: options.refus }),
    } : {
      forme: 'choix', titre: questionDeMot ? T.choixDesigne : nomDeValeur ? carte.origine ?? T.boutonRenommer : T.choixLierA,
      ...(actuelDejaCite ? {} : { actuel: { titre: questionDeMot ? T.colonneToken : TEXTES.legendeAujourdhui, valeur: actuel } }),
      ...(questionDeMot ? (options.choisie === undefined ? (carte.aChoisir === true ? {} : { propose: carte.principal.reponse }) : { propose: options.choisie }) : { propose: carte.principal.reponse }),
      reponses: candidats.map((candidat) => ({
        id: candidat.cle ?? candidat.nom,
        texte: constat.code === 'C22' && questionDeMot ? [morceauTexte(candidat.nom)] : questionDeMot ? (candidat.cle === '' ? [morceauTexte(T.aucuneValeur)] : [morceauMention(mentionDesVariants(composantDeLaReponse(candidat.cle, contexte.composant), [], [composantDeLaReponse(candidat.cle, contexte.composant)])!), morceauTexte(` ${candidat.nom}`)])
          : nomDeValeur ? [morceauEmphase(candidat.nom)] : [morceauMention(mentionDeToken(candidat.nom, constat.code === 'C16' ? { retenu: String(constat.faits.valeur ?? '') } : {}))],
        ...(carte.proche && candidat.valeur !== undefined && typeof valeur === 'number'
          ? { meta: T.ecartDuToken(candidat.valeur, Number((candidat.valeur - valeur).toFixed(2))) }
          : constat.code === 'C29' ? { meta: T.memeValeur } : {}),
      })),
    },
    actions: [
      { id: 'lier', libelle: principale, principale: true, inactive: options.inactif || sansChoix, nomAccessible: questionDeMot ? T.retenirLaValeur(String(constat.faits.mot ?? '')) : T.repondre(principale, carte.titreEnTexte) },
      ...(questionDeMot ? [] : boutonSelectionner(layersDuGroupe(groupe), carte.titreEnTexte, options, false)),
      ...(questionDeTexte ? [] : actionGarder(groupe.cartes.map((membre) => membre.constat), carte.titreEnTexte, options, false)),
      { id: 'plus-tard', libelle: T.plusTard, inactive: options.inactif, nomAccessible: T.plusTardPour(carte.titreEnTexte) },
      ...(options.sansIgnorer === true ? [] : [
        { id: 'ne-plus-proposer', libelle: TEXTES.correctionsDuComposant.nePlusProposer(0), rare: true, inactive: options.inactif },
        { id: 'ignorer', libelle: TEXTES.aFaireDuComposant.ignorer, rare: true, inactive: options.inactif, nomAccessible: TEXTES.aFaireDuComposant.ignorerCeConstat(carte.titreEnTexte) },
      ]),
    ],
  });
}
