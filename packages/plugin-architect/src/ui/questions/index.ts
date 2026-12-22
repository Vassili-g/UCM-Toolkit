/**
 * Les questions et leurs réponses passent par la carte commune du socle. Ce module conserve les choix, les saisies et les reports
 * pendant une analyse. La structure libre retire Ignorer et Ne plus proposer des cartes. Les gestes envoient les réponses du groupe ; seul le sandbox décide de leur correction ou de leur refus.
 */
import { creerCarteAvecJustification } from '../ignores';
import { mentionDeToken, morceauMention, morceauTexte, type CarteDeConstat } from '@ucm-kit/core/referentiel';
import type { Constat } from '../../messages/commun';
import { analyseApplicable, selectionPermise, enStructureLibre, type AnalyseRecue } from '../composant/analyse';
import { ACTIONS_DE_CARTE, sansRepetition } from '../ignores/carte';
import { morceauxAvecMentions, versLesMorceaux } from '../ignores/modele';
import { TEXTES } from '../textes';
import { reponsesDuGroupe, type GroupeDeQuestions } from './modele';
import { carteDeQuestionCommune, layersDuGroupe } from './carte';
import { REPONSE_FIXE } from '../../textesSansPropriete';
export { carteDeQuestionCommune } from './carte';

const T = TEXTES.questionsDuComposant;

export interface OptionsDesQuestions {
  readonly repondre: (question: string, reponse: string) => void;
  readonly annuler: (question: string) => void;
  readonly selectionner: (layers: readonly string[]) => void;
  readonly selectionnes?: () => readonly string[];
  readonly ignorer: (constats: readonly Constat[], justification: string) => void;
  readonly nePlusProposer: (constats: readonly Constat[]) => void;
  readonly garder?: (constats: readonly Constat[]) => void;
  readonly redessiner: () => void;
}

export interface Questions {
  poser(analyse: AnalyseRecue): void;
  cartes(groupes: readonly GroupeDeQuestions[]): HTMLElement[];
}

export function monterLesQuestions(options: OptionsDesQuestions): Questions {
  let identite = '';
  let analyse: AnalyseRecue | null = null;
  const plusTard = new Set<string>();
  const saisies = new Map<string, string>();
  const choix = new Map<string, string>();

  function creerLaCarte(groupe: GroupeDeQuestions, inactif: boolean): HTMLElement {
    const { carte } = groupe;
    const contexte = carte.contexte ?? { composant: carte.composant ?? '', variants: analyse?.variants ?? [], layers: new Map<string, string>() };
    const refus = analyse?.refus?.[carte.id];
    let donnees = carteDeQuestionCommune(groupe, contexte, {
      selectionnes: options.selectionnes?.() ?? [], inactif, selectionPermise: selectionPermise(analyse), ...(choix.has(carte.id) ? { choisie: choix.get(carte.id) } : {}), ...(analyse !== null && enStructureLibre(analyse) ? { sansIgnorer: true } : {}), plusTard: plusTard.has(carte.id), saisie: saisies.get(carte.id),
      ...(refus === undefined ? {} : { refus: T.refusDeNom[refus] }),
    });
    const reponse = analyse?.repondues[carte.id];
    if (reponse !== undefined) {
      const morceaux = carte.reponseEnMorceaux?.(reponse) ?? morceauxAvecMentions(carte.reponseEnTexte(reponse), carte.mentions ?? []);
      const repondue: CarteDeConstat = {
        id: carte.id, tete: { gabarit: 'question' }, ou: donnees.ou,
        quoi: versLesMorceaux(morceaux, contexte).map((morceau) => 'emphase' in morceau && reponse.sorte === 'liaison' ? morceauMention(mentionDeToken(reponse.apres.nom)) : morceau),
        consequence: [morceauTexte(T.appliquerAvecLesCorrections)],
        actions: [{ id: 'annuler', libelle: T.annulerLaReponse, inactive: inactif, nomAccessible: T.annulerLaReponseDe(carte.titreEnTexte) }],
      };
      donnees = sansRepetition(repondue);
    } else if (donnees.encart?.forme === 'choix' && choix.has(carte.id)) donnees.encart.propose = choix.get(carte.id);
    const element = creerCarteAvecJustification(donnees, {
      saisieChangee(valeur) { if (!inactif) saisies.set(carte.id, valeur); },
      // Une carte sans réponse cochée d'avance garde Retenir grisé : le premier choix la redessine pour le dégriser.
      reponseChoisie(id) { if (!inactif) { const premier = carte.aChoisir === true && !choix.has(carte.id); choix.set(carte.id, id); if (premier) options.redessiner(); } },
      action(id) {
        if (id === 'selectionner' && selectionPermise(analyse)) { options.selectionner(layersDuGroupe(groupe)); return; }
        if (inactif) return;
        if (id === 'lier') {
          if (carte.saisie !== undefined) {
            const valeur = saisies.get(carte.id) ?? '';
            if (valeur.trim() !== '') options.repondre(carte.id, valeur);
          } else if (carte.aChoisir !== true || choix.has(carte.id)) {
            const reponse = choix.get(carte.id) ?? carte.principal.reponse;
            // C104 : « Ce texte reste toujours le même » range la carte parmi les gardés ; aucune réponse ne part au sandbox.
            if (carte.constat.code === 'C104' && reponse === REPONSE_FIXE) options.garder?.(groupe.cartes.map((membre) => membre.constat));
            else for (const demande of reponsesDuGroupe(groupe, reponse)) options.repondre(demande.question, demande.reponse);
          }
        } else if (id === 'annuler') for (const membre of groupe.cartes) options.annuler(membre.id);
        else if (id === 'selectionner') options.selectionner(layersDuGroupe(groupe));
        else if (id === ACTIONS_DE_CARTE.garder) options.garder?.(groupe.cartes.map((membre) => membre.constat));
        else if (id === 'ne-plus-proposer') options.nePlusProposer(groupe.cartes.map((membre) => membre.constat));
        else if (id === 'plus-tard' || id === 'repondre-maintenant') {
          for (const membre of groupe.cartes) {
            if (id === 'plus-tard') plusTard.add(membre.id);
            else plusTard.delete(membre.id);
          }
          options.redessiner();
        }
      },
    }, (texte) => options.ignorer(groupe.cartes.map((membre) => membre.constat), texte));
    if (reponse === undefined) element.dataset.question = carte.id;
    else element.dataset.reponse = carte.id;
    if (donnees.encart?.forme === 'choix') element.querySelectorAll('input').forEach((radio) => { radio.disabled = inactif; });
    return element;
  }

  return {
    poser(suivante) {
      const nouvelle = `${suivante.identite.sujet}:${suivante.identite.generation}`;
      if (nouvelle !== identite) {
        identite = nouvelle;
        plusTard.clear();
        saisies.clear();
        choix.clear();
      }
      analyse = suivante;
    },
    cartes(groupes) {
      if (!analyse) return [];
      const reportee = ({ carte }: GroupeDeQuestions): boolean => analyse!.repondues[carte.id] === undefined && plusTard.has(carte.id);
      return [...groupes.filter((groupe) => !reportee(groupe)), ...groupes.filter(reportee)].map((groupe) => creerLaCarte(groupe, !analyseApplicable(analyse!)));
    },
  };
}
