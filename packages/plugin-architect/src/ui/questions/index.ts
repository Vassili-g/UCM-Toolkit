/**
 * Les questions et leurs réponses passent par la carte commune du socle. Ce module conserve les choix, les saisies et les reports
 * pendant une analyse. La structure libre retire Ignorer et Ne plus proposer des cartes. Les gestes envoient les réponses du groupe ; seul le sandbox décide de leur correction ou de leur refus.
 * La correction qu'une réponse tire reste dans la carte de sa question : le module des corrections garde ses cases et son Appliquer.
 */
import { creerCarteAvecJustification } from '../ignores';
import { figerLesReponses, type GestesDeCarte } from 'ucm-plugin-socle/src/ui/CarteDeConstat';
import type { Constat } from '../../messages/commun';
import { analyseApplicable, selectionPermise, enStructureLibre, type AnalyseRecue } from '../composant/analyse';
import { ACTIONS_DE_CARTE } from '../ignores/carte';
import { TEXTES } from '../textes';
import { ACTIONS_DE_CORRECTION, type CarteDeCorrectionPrete } from '../corrections/carte';
import type { CarteDeCorrections } from '../corrections/modele';
import { reponseDeLaCorrection, reponseQuiGarde, reponsesDuGroupe, type GroupeDeQuestions } from './modele';
import { carteDeQuestionCommune, layersDuGroupe } from './carte';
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
  /** Dessine la carte d'une question répondue avec la correction tirée, ses cases et son Appliquer. */
  readonly reponse: (effet: CarteDeCorrections, dessiner: (prete: CarteDeCorrectionPrete, gestes: GestesDeCarte) => HTMLElement) => HTMLElement;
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
    const { effet } = groupe;
    return effet === undefined ? dessiner(groupe, inactif) : options.reponse(effet, (prete, gestes) => dessiner(groupe, inactif, { prete, gestes }));
  }

  function dessiner(groupe: GroupeDeQuestions, inactif: boolean, tiree?: { readonly prete: CarteDeCorrectionPrete; readonly gestes: GestesDeCarte }): HTMLElement {
    const { carte } = groupe;
    const contexte = carte.contexte ?? { composant: carte.composant ?? '', variants: analyse?.variants ?? [], layers: new Map<string, string>() };
    const refus = analyse?.refus?.[carte.id];
    const reponse = analyse?.repondues[carte.id];
    const appliquee = groupe.effet?.appliquee === true;
    // La réponse tirée coche son radio ; une saisie libre n'a pas de radio.
    const choisie = (reponse === undefined ? undefined : reponseDeLaCorrection(carte, reponse)) ?? choix.get(carte.id);
    const donnees = carteDeQuestionCommune(groupe, contexte, {
      selectionnes: options.selectionnes?.() ?? [], inactif, selectionPermise: selectionPermise(analyse), ...(choisie === undefined ? {} : { choisie }), ...(analyse !== null && enStructureLibre(analyse) ? { sansIgnorer: true } : {}), plusTard: reponse === undefined && plusTard.has(carte.id), saisie: saisies.get(carte.id),
      ...(refus === undefined ? {} : { refus: T.refusDeNom[refus] }),
      ...(tiree === undefined ? {} : { tiree: tiree.prete }),
    });
    const membres = groupe.cartes.map((membre) => membre.constat);
    const repondreAuGroupe = (valeur: string): void => { for (const demande of reponsesDuGroupe(groupe, valeur)) options.repondre(demande.question, demande.reponse); };
    const annulerLeGroupe = (): void => { for (const membre of groupe.cartes) options.annuler(membre.id); };
    const element = creerCarteAvecJustification(donnees, {
      ...tiree?.gestes,
      saisieChangee(valeur) { if (!inactif) saisies.set(carte.id, valeur); },
      reponseChoisie(id) {
        if (inactif || appliquee) return;
        choix.set(carte.id, id);
        if (carte.aChoisir === true) {
          // Cocher vaut réponse ; la réponse qui garde le contrat ne tire rien et attend « Garder tel quel ».
          if (!reponseQuiGarde(carte.constat, id)) repondreAuGroupe(id);
          else if (reponse !== undefined) annulerLeGroupe();
          options.redessiner();
        } else if (reponse !== undefined) repondreAuGroupe(id);
      },
      action(id) {
        if (id === 'selectionner' && selectionPermise(analyse)) { options.selectionner(layersDuGroupe(groupe)); return; }
        // Les gestes de la correction tirée : leur bouton est grisé quand ils ne valent pas.
        if (id === ACTIONS_DE_CORRECTION.appliquer || id === ACTIONS_DE_CORRECTION.montrerLesRegles) { tiree?.gestes.action?.(id); return; }
        if (inactif) return;
        if (id === 'lier') {
          if (carte.saisie !== undefined) {
            const valeur = saisies.get(carte.id) ?? '';
            if (valeur.trim() !== '') options.repondre(carte.id, valeur);
          } else repondreAuGroupe(choix.get(carte.id) ?? carte.principal.reponse);
        } else if (id === 'annuler') {
          // Une carte sans réponse d'avance revient sans radio coché.
          if (carte.aChoisir === true) choix.delete(carte.id);
          annulerLeGroupe();
        }
        else if (id === 'selectionner') options.selectionner(layersDuGroupe(groupe));
        else if (id === ACTIONS_DE_CARTE.garder) options.garder?.(membres);
        else if (id === 'ne-plus-proposer') options.nePlusProposer(membres);
        else if (id === 'plus-tard' || id === 'repondre-maintenant') {
          for (const membre of groupe.cartes) {
            if (id === 'plus-tard') plusTard.add(membre.id);
            else plusTard.delete(membre.id);
          }
          options.redessiner();
        }
      },
    }, (texte) => options.ignorer(membres, texte));
    if (reponse === undefined) element.dataset.question = carte.id;
    else element.dataset.reponse = carte.id;
    if (donnees.encart?.forme === 'choix') figerLesReponses(element, inactif || appliquee);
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
