/**
 * Les constats à faire dans Figma du panneau des constats : un constat par carte, puis les constats ignorés sous leur intertitre. Chaque
 * carte est la carte commune du socle (`creerCarteDeConstat`) ; `./carte.ts` en donne les données. Rien ne s'écrit d'ici : le geste se
 * fait dans Figma. Sélectionner, dans la rangée d'actions d'une carte qui vise des layers, change la sélection de Figma. Ignorer écarte
 * le constat de la liste après une justification écrite, Ne plus ignorer le rend ; Garder (C87, C88, C92 à couleur liée) le range sans justification, sous
 * la section repliable « Gardés tels quels », où Ne plus garder le rend ; une limite de lecture n'a pas de bouton Ignorer. La carte d'un modèle (C81) passe
 * aussi par ce module : « Proposer les liaisons » prend la place d'Ignorer et l'encart liste les layers du modèle avec leur token. Le
 * panneau choisit les cartes à montrer ; ce module les dessine. La structure libre retire Ignorer des cartes à faire.
 */
import { creerCarteDeConstat, poserAvantLesActions, type GestesDeCarte } from 'ucm-plugin-socle/src/ui/CarteDeConstat';
import type { CarteDeConstat } from '@ucm-kit/core/referentiel';

import type { Constat } from '../../messages/commun';
import { analyseApplicable, selectionPermise, enStructureLibre, type AnalyseRecue } from '../composant/analyse';
import { creerIntertitre } from '../structure/carte';
import { TEXTES } from '../textes';
import { mentionDesVariants } from '../mentions';
import { ACTIONS_DE_CARTE, carteDeConstat, carteGardee, carteIgnoree, carteSansTokens } from './carte';
import { cartesDAFaire, type CarteDAFaire, type ContexteDAFaire } from './modele';

const T = TEXTES.aFaireDuComposant;

/** Le texte saisi reste du texte simple, même s'il contient du balisage ou un nom de token. */
export function afficherLaJustification(element: HTMLElement, justification?: string): void {
  if (!justification) return;
  const texte = document.createElement('p');
  texte.className = 'carte-constat-justification';
  texte.textContent = justification;
  poserAvantLesActions(element, texte);
}

/** La justification en cours de saisie de chaque carte dessinée : `reprendre` rouvre le champ avec le texte d'un dessin précédent. */
const saisiesEnCours = new WeakMap<HTMLElement, { readonly lire: () => { readonly ouvert: boolean; readonly texte: string }; readonly reprendre: (texte: string) => void }>();

/**
 * Remplace une carte par son dessin à jour. La justification en cours de saisie passe au nouveau dessin, et le focus reste sur la même
 * case, le même champ ou le même bouton.
 */
export function remplacerLaCarte(ancienne: HTMLElement, nouvelle: HTMLElement): HTMLElement {
  const actif = document.activeElement as HTMLElement | null;
  const balise = actif !== null && ancienne.contains(actif) ? actif.tagName.toLowerCase() : null;
  const rang = balise === null ? -1 : Array.from(ancienne.querySelectorAll<HTMLElement>(balise)).indexOf(actif!);
  const saisie = saisiesEnCours.get(ancienne)?.lire();
  if (saisie?.ouvert) saisiesEnCours.get(nouvelle)?.reprendre(saisie.texte);
  ancienne.replaceWith(nouvelle);
  if (balise !== null && rang >= 0) Array.from(nouvelle.querySelectorAll<HTMLElement>(balise))[rang]?.focus({ preventScroll: true });
  return nouvelle;
}

/** L'action d'une carte de composant qui ignore ; la carte de structure en a deux autres, rangées sous « ⋯ ». */
const ACTIONS_QUI_IGNORENT_PAR_DEFAUT: readonly string[] = ['ignorer'];

/**
 * Tout geste qui ignore un constat passe par ce gabarit, dans les deux modes : le champ Justification reste caché, un premier clic sur
 * l'action l'ouvre, un second, avec un texte, ignore. `ignorer` reçoit le texte et l'action cliquée. Une carte sans action qui ignore
 * (information, limite de lecture, constat déjà ignoré) reste la carte commune.
 */
export function creerCarteAvecJustification(
  donnees: CarteDeConstat,
  gestes: GestesDeCarte,
  ignorer: (texte: string, action: string) => void,
  actionsQuiIgnorent: readonly string[] = ACTIONS_QUI_IGNORENT_PAR_DEFAUT,
): HTMLElement {
  const actionsDeLaCarte = (donnees.actions ?? []).filter(({ id }) => actionsQuiIgnorent.includes(id));
  if (actionsDeLaCarte.length === 0) return creerCarteDeConstat(donnees, gestes, TEXTES.carteDeConstat);
  const inactives = actionsDeLaCarte.some(({ inactive }) => inactive === true);
  let texte = '';
  const element = creerCarteDeConstat(donnees, {
    ...gestes,
    action(id) {
      const action = actionsDeLaCarte.find((candidate) => candidate.id === id);
      if (!action) gestes.action?.(id);
      else if (action.inactive) return;
      else if (champ.hidden) ouvrir();
      else if (texte.trim()) ignorer(texte.trim(), id);
    },
  }, TEXTES.carteDeConstat);
  const champ = document.createElement('label');
  champ.className = 'carte-constat-justification';
  champ.hidden = true;
  const titre = document.createElement('span');
  titre.textContent = T.justification;
  const saisie = document.createElement('textarea');
  saisie.required = true;
  saisie.disabled = inactives;
  saisie.setAttribute('aria-label', T.justification);
  const aide = document.createElement('p');
  aide.className = 'meta';
  aide.textContent = T.aideDeJustification;
  const refus = document.createElement('p');
  refus.className = 'meta';
  refus.setAttribute('aria-live', 'polite');
  const boutons = actionsDeLaCarte.map((action) => ({
    action,
    liste: Array.from(element.querySelectorAll<HTMLButtonElement>('button')).filter((bouton) =>
      action.nomAccessible ? bouton.getAttribute('aria-label') === action.nomAccessible : bouton.textContent === action.libelle),
  }));
  const actualiser = (): void => {
    for (const { action, liste } of boutons) for (const bouton of liste) bouton.disabled = action.inactive === true || (!champ.hidden && !texte.trim());
  };
  const ouvrir = (): void => {
    champ.hidden = false;
    actualiser();
    saisie.focus();
  };
  saisie.addEventListener('input', () => {
    texte = saisie.value;
    refus.textContent = texte.trim() ? '' : T.justificationVide;
    actualiser();
  });
  champ.append(titre, saisie, aide, refus);
  poserAvantLesActions(element, champ);
  actualiser();
  saisiesEnCours.set(element, {
    lire: () => ({ ouvert: !champ.hidden, texte }),
    reprendre(precedent) {
      champ.hidden = false;
      texte = precedent;
      saisie.value = precedent;
      actualiser();
    },
  });
  return element;
}

export interface OptionsDeAFaire {
  /** Sélectionne ces layers dans Figma. */
  readonly selectionner: (layers: readonly string[]) => void;
  /** Les layers que le plugin a sélectionnés depuis le dernier changement de sélection de Figma ; aucun par défaut. */
  readonly selectionnes?: () => readonly string[];
  /** Demande les liaisons du variant modèle d'un constat C81 : le sandbox les calcule sans rien écrire. */
  readonly proposer: (constat: Constat, variant: string) => void;
  readonly ignorer: (constat: Constat, justification: string) => void;
  /** Garde le constat tel quel : aucune justification. */
  readonly garder?: (constat: Constat) => void;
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
  /** Les constats ignorés puis les constats gardés tels quels, chacun sous son intertitre ; rien quand il n'y en a pas. */
  ignores(constats: readonly Constat[], sectionDesGardes?: (cartes: () => HTMLElement[], nombre: number) => HTMLElement): HTMLElement[];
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
      else if (id === ACTIONS_DE_CARTE.garder) for (const membre of carte.groupe) options.garder?.(membre);
      else if (id === ACTIONS_DE_CARTE.nePlusIgnorer || id === ACTIONS_DE_CARTE.nePlusGarder) for (const membre of carte.groupe) options.nePlusIgnorer(membre);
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
      const reglages = { selectionnes: options.selectionnes?.() ?? [], inactif: !analyseApplicable(analyse), selectionPermise: selectionPermise(analyse), ...(enStructureLibre(analyse) ? { sansIgnorer: true } : {}) };
      const sortie = cartes.map((carte) => creerCarteAvecJustification(carteDeConstat(carte, contexte, reglages, proposees.has(carte.constat.id)), gestesDe(carte), (texte) => {
        for (const membre of carte.groupe) options.ignorer(membre, texte);
      }));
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
    ignores(constats, sectionDesGardes) {
      if (!entree || constats.length === 0) return [];
      const { analyse, contexte } = entree;
      const reglages = { selectionnes: [], inactif: !analyseApplicable(analyse) };
      const gardes = new Set(analyse.gardes ?? []);
      const ignores = constats.filter((constat) => !gardes.has(constat.id));
      const gardesTelsQuels = constats.filter((constat) => gardes.has(constat.id));
      const cartesGardees = () => cartesDAFaire(gardesTelsQuels, contexte).map((carte) => creerCarteDeConstat(carteGardee(carte, contexte, reglages), gestesDe(carte), TEXTES.carteDeConstat));
      const gardesRendus = gardesTelsQuels.length === 0 ? [] : sectionDesGardes ? [sectionDesGardes(cartesGardees, gardesTelsQuels.length)] : [creerIntertitre(T.gardes), ...cartesGardees()];
      return [
        ...(sectionDesGardes ? gardesRendus : []),
        ...(ignores.length === 0 ? [] : [creerIntertitre(T.ignores), ...cartesDAFaire(ignores, contexte).map((carte) => {
          const element = creerCarteDeConstat(carteIgnoree(carte, contexte, reglages), gestesDe(carte), TEXTES.carteDeConstat);
          const textes = new Set(carte.groupe.map((membre) => analyse.justifications?.[membre.id]?.texte));
          for (const texte of textes) afficherLaJustification(element, texte);
          return element;
        })]),
        ...(!sectionDesGardes ? gardesRendus : []),
      ];
    },
  };
}
