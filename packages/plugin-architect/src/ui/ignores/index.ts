/**
 * Les constats à faire dans Figma du panneau des constats : un constat par carte, puis les constats ignorés sous leur intertitre. Chaque
 * carte est la carte commune du socle (`creerCarteDeConstat`) ; `./carte.ts` en donne les données. Rien ne s'écrit d'ici : le geste se
 * fait dans Figma. Sélectionner, dans la rangée d'actions d'une carte qui vise des layers, change la sélection de Figma. Ignorer écarte
 * le constat de la liste, Ne plus ignorer le rend ; une limite de lecture n'a pas de bouton Ignorer. La carte d'un modèle (C81) passe
 * aussi par ce module, mais elle garde son rendu d'avant, qui se déplie, avec « Proposer les liaisons » à la place d'Ignorer et la liste
 * des layers du modèle dans son corps : le lot 4.2 de P43 la passe à la carte commune. Le panneau choisit les cartes à montrer ; ce
 * module les dessine.
 */
import { creerGravite, marquerDuTon } from 'ucm-plugin-socle/src/ui/Alerte';
import { createButton } from 'ucm-plugin-socle/src/ui/Button';
import { creerColonnes, creerLigneDeDiff } from 'ucm-plugin-socle/src/ui/Changement';
import { creerCheminEnPhrase } from 'ucm-plugin-socle/src/ui/Chemin';
import { creerCarteDeConstat, type GestesDeCarte } from 'ucm-plugin-socle/src/ui/CarteDeConstat';
import { rendreLesMorceaux } from 'ucm-plugin-socle/src/ui/Morceaux';

import type { Constat } from '../../messages/commun';
import { analyseApplicable, type AnalyseRecue } from '../composant/analyse';
import { creerBoutonSelectionner, creerCarte, creerIntertitre, creerLigneDActions } from '../structure/carte';
import { TEXTES } from '../textes';
import { mentionDesVariants, mentionDuLayerNomme, poserUneMention } from '../mentions';
import { ACTIONS_DE_CARTE, carteDeConstat, carteIgnoree, carteSansTokens } from './carte';
import { cartesDAFaire, type CarteDAFaire, type ContexteDAFaire, type ModeleDeCarte } from './modele';
import { poserLeLieuEnrichi } from './texte';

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
  /** Appelée quand la carte d'un modèle s'ouvre ou se ferme : le panneau se redessine. */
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
  const ouvertes = new Set<string>();

  /** La liste d'un modèle : chaque layer avec son champ, et le token qu'il porte dans le variant modèle. */
  function creerLaListeDuModele(modele: ModeleDeCarte): HTMLElement {
    const liste = document.createElement('div');
    liste.append(creerColonnes(T.modeleLayer, T.modeleToken, { avecCase: false }));
    for (const ligne of modele.lignes) {
      const layer = document.createDocumentFragment();
      poserUneMention(layer, mentionDuLayerNomme(ligne.layer), []);
      layer.append(` ${ligne.champ}`);
      liste.append(creerLigneDeDiff(layer, creerCheminEnPhrase(ligne.token), { coche: null }));
    }
    return liste;
  }

  /** La carte d'un modèle (C81) : elle se déplie sur la liste de ses liaisons ; « Proposer les liaisons » demande au sandbox de les calculer. */
  function creerLaCarteDuModele(carte: CarteDAFaire, modele: ModeleDeCarte, contexte: ContexteDAFaire, inactif: boolean): HTMLElement {
    const listes: HTMLElement[] = [];
    const phrase = document.createElement('span');
    phrase.className = 'bloc-phrase';
    phrase.append(...rendreLesMorceaux(carte.quoi));
    const tete = document.createElement('span');
    tete.className = 'constat-entete';
    tete.append(creerGravite(carte.constat.type), phrase);
    const lieu = document.createElement('span');
    lieu.className = 'constat-lieu';
    poserLeLieuEnrichi(lieu, carte.lieu, contexte.variants, listes);
    const { element } = creerCarte({
      tete: [tete],
      meta: carte.lieu.length === 0 ? [] : [lieu],
      listes,
      corps: modele.lignes.length > 0 ? creerLaListeDuModele(modele) : null,
      deplie: ouvertes.has(carte.constat.id),
      auBasculement: (ouvert) => {
        if (ouvert) ouvertes.add(carte.constat.id);
        else ouvertes.delete(carte.constat.id);
        options.redessiner();
      },
    });
    const sansPhrase = carte.phrase.replace(/`/g, '');
    const proposer = createButton({ label: T.proposerLesLiaisons, variant: 'secondary', compact: true, disabled: inactif, onClick: () => {
      // Le sandbox calcule, puis la carte est remplacée : un second clic n'a rien à demander.
      proposer.disabled = true;
      options.proposer(carte.constat, modele.variant);
    } });
    proposer.setAttribute('aria-label', T.proposerLesLiaisonsDe(sansPhrase));
    const actions = creerLigneDActions([proposer, creerBoutonSelectionner({
      layers: carte.aSelectionner,
      selectionnes: options.selectionnes?.() ?? [],
      phrase: sansPhrase,
      inactif,
      selectionner: options.selectionner,
    })]);
    if (actions) element.append(actions);
    element.classList.add('bloc-constat');
    marquerDuTon(element, carte.constat.type);
    return element;
  }

  /** Les rappels de la carte : un identifiant d'action devient un geste du plugin sur les constats du groupe. */
  const gestesDe = (carte: CarteDAFaire): GestesDeCarte => ({
    action: (id) => {
      if (id === ACTIONS_DE_CARTE.selectionner) options.selectionner(carte.aSelectionner);
      else if (id === ACTIONS_DE_CARTE.ignorer) for (const membre of carte.groupe) options.ignorer(membre);
      else if (id === ACTIONS_DE_CARTE.nePlusIgnorer) for (const membre of carte.groupe) options.nePlusIgnorer(membre);
    },
  });

  return {
    poser(suivante) {
      const nouvelle = `${suivante.analyse.identite.sujet}:${suivante.analyse.identite.generation}`;
      if (nouvelle !== identite) {
        identite = nouvelle;
        ouvertes.clear();
      }
      entree = suivante;
    },
    cartes(cartes) {
      if (!entree) return [];
      const { analyse, contexte } = entree;
      const reglages = { selectionnes: options.selectionnes?.() ?? [], inactif: !analyseApplicable(analyse) };
      const sortie = cartes.map((carte) => (carte.modele
        ? creerLaCarteDuModele(carte, carte.modele, contexte, reglages.inactif)
        : creerCarteDeConstat(carteDeConstat(carte, contexte, reglages), gestesDe(carte), TEXTES.carteDeConstat)));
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
