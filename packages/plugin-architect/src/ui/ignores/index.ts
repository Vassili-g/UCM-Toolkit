/**
 * Les constats à faire dans Figma du panneau des constats : un constat par carte, puis les constats ignorés sous leur intertitre. Chaque
 * carte est la carte commune du socle (`creerCarteDeConstat`) ; `./carte.ts` en donne les données. Rien ne s'écrit d'ici : le geste se
 * fait dans Figma. Sélectionner, dans la rangée d'actions d'une carte qui vise des layers, change la sélection de Figma. Ignorer écarte
 * le constat de la liste, Ne plus ignorer le rend ; une limite de lecture n'a pas de bouton Ignorer. La carte d'un modèle (C81) passe
 * aussi par ce module : « Proposer les liaisons » prend la place d'Ignorer et l'encart liste les layers du modèle avec leur token. Le
 * panneau choisit les cartes à montrer ; ce module les dessine.
 */
import { creerCarteDeConstat, type GestesDeCarte } from 'ucm-plugin-socle/src/ui/CarteDeConstat';

import type { Constat } from '../../messages/commun';
import { analyseApplicable, type AnalyseRecue } from '../composant/analyse';
import { creerIntertitre } from '../structure/carte';
import { TEXTES } from '../textes';
import { mentionDesVariants } from '../mentions';
import { ACTIONS_DE_CARTE, carteDeConstat, carteIgnoree, carteSansTokens } from './carte';
import { cartesDAFaire, type CarteDAFaire, type ContexteDAFaire } from './modele';

const T = TEXTES.aFaireDuComposant;

export interface OptionsDeAFaire {
  /** Sélectionne ces layers dans Figma. */
  readonly selectionner: (layers: readonly string[]) => void;
  /** Les layers que le plugin a sélectionnés depuis le dernier changement de sélection de Figma ; aucun par défaut. */
  readonly selectionnes?: () => readonly string[];
  /** Demande les liaisons du variant modèle d'un constat C81 : le sandbox les calcule sans rien écrire. */
  readonly proposer: (constat: Constat, variant: string) => void;
  readonly ignorer: (constat: Constat) => void;
  readonly nePlusIgnorer: (constat: Constat) => void;
  /** Appelée quand « Proposer les liaisons » est pressé : le panneau se redessine avec le bouton grisé. */
  readonly redessiner: () => void;
}

export interface EntreeDeAFaire {
  readonly analyse: AnalyseRecue;
  readonly contexte: ContexteDAFaire;
}

export interface AFaire {
  /** Retient l'analyse et son contexte. */
  poser(entree: EntreeDeAFaire): void;
  /** Dessine ces cartes ; la note de mesure suit celles du contraste. */
  cartes(cartes: readonly CarteDAFaire[]): HTMLElement[];
  /** La carte du composant sans token. */
  carteSansTokens(): HTMLElement;
  /** Les constats ignorés, sous leur intertitre ; rien quand il n'y en a pas. */
  ignores(constats: readonly Constat[]): HTMLElement[];
}

export function monterAFaire(options: OptionsDeAFaire): AFaire {
  let identite = '';
  let entree: EntreeDeAFaire | null = null;
  /** Les constats dont « Proposer les liaisons » est parti : le sandbox calcule, puis la carte est remplacée, et un second clic n'a rien à demander. */
  const proposees = new Set<string>();

  /** Les rappels de la carte : un identifiant d'action devient un geste du plugin sur les constats du groupe. */
  const gestesDe = (carte: CarteDAFaire): GestesDeCarte => ({
    action: (id) => {
      if (id === ACTIONS_DE_CARTE.selectionner) options.selectionner(carte.aSelectionner);
      else if (id === ACTIONS_DE_CARTE.proposer && carte.modele !== undefined && !proposees.has(carte.constat.id)) {
        proposees.add(carte.constat.id);
        options.proposer(carte.constat, carte.modele.variant);
        options.redessiner();
      }
      else if (id === ACTIONS_DE_CARTE.ignorer) for (const membre of carte.groupe) options.ignorer(membre);
      else if (id === ACTIONS_DE_CARTE.nePlusIgnorer) for (const membre of carte.groupe) options.nePlusIgnorer(membre);
    },
  });

  return {
    poser(suivante) {
      const nouvelle = `${suivante.analyse.identite.sujet}:${suivante.analyse.identite.generation}`;
      if (nouvelle !== identite) {
        identite = nouvelle;
        proposees.clear();
      }
      entree = suivante;
    },
    cartes(cartes) {
      if (!entree) return [];
      const { analyse, contexte } = entree;
      const reglages = { selectionnes: options.selectionnes?.() ?? [], inactif: !analyseApplicable(analyse) };
      const sortie = cartes.map((carte) => creerCarteDeConstat(carteDeConstat(carte, contexte, reglages, proposees.has(carte.constat.id)), gestesDe(carte), TEXTES.carteDeConstat));
      const mesures = cartes.filter((carte) => carte.section === 'contraste');
      if (mesures.some((carte) => typeof carte.constat.faits.rapport === 'number')) {
        const note = document.createElement('p');
        note.className = 'meta';
        note.textContent = mesures.some((carte) => carte.constat.limite === true) ? T.noteDeMesureAvecLimite : T.noteDeMesure;
        sortie.push(note);
      }
      return sortie;
    },
    carteSansTokens() {
      const { analyse, contexte } = entree!;
      const variantes = mentionDesVariants(contexte.composant, contexte.variants, []);
      const carte = carteSansTokens(contexte.composant, variantes, analyse.variants.length, analyse.lecture?.layersLus ?? contexte.layers.size);
      return creerCarteDeConstat(carte, {}, TEXTES.carteDeConstat);
    },
    ignores(constats) {
      if (!entree || constats.length === 0) return [];
      const { analyse, contexte } = entree;
      const reglages = { selectionnes: [], inactif: !analyseApplicable(analyse) };
      return [creerIntertitre(T.ignores), ...cartesDAFaire(constats, contexte).map((carte) => creerCarteDeConstat(carteIgnoree(carte, contexte, reglages), gestesDe(carte), TEXTES.carteDeConstat))];
    },
  };
}
