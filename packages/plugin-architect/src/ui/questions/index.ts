/**
 * Les questions à choix du panneau passent par la carte commune du socle. Le premier candidat est choisi d'avance dans l'encart.
 * Lier envoie la réponse choisie. Une réponse remplace la carte par sa ligne
 * verte (la correction qu'elle tire est une carte de corrections, dans la même section), avec un geste : annuler la réponse. Trois gestes
 * écartent une carte à trancher, chacun pour sa durée : Ignorer écarte le constat dans le fichier (il rejoint les Ignorés), « Ne plus
 * proposer » retire la question dans le fichier (le constat reste, À faire dans Figma), « Plus tard » range la carte en fin de liste
 * jusqu'à la prochaine analyse. Les questions identiques de plusieurs variants se montrent en une carte, qui
 * envoie une réponse par question du groupe. Une question qui vise des layers porte un bouton Sélectionner, dans sa ligne d'actions.
 * Une cible de question à champ libre (C89 à C91) a un champ et un bouton Renommer au lieu des candidats : le nom saisi part tel quel, le sandbox
 * le valide, et son refus se lit sous la carte, qui garde le nom écrit.
 * Le panneau choisit les groupes à montrer ; ce module les dessine.
 */
import { createButton } from 'ucm-plugin-socle/src/ui/Button';
import { creerCarteDeConstat } from 'ucm-plugin-socle/src/ui/CarteDeConstat';
import { creerAlerte } from 'ucm-plugin-socle/src/ui/Alerte';
import { creerResultat } from 'ucm-plugin-socle/src/ui/Changement';

import type { Constat } from '../../messages/commun';
import { analyseApplicable, type AnalyseRecue } from '../composant/analyse';
import { morceauxAvecMentions, layersASelectionner, type MorceauDeTexte } from '../ignores/modele';
import { poserLeLieuEnrichi, poserLeTexteEnrichi } from '../ignores/texte';
import { creerBoutonSelectionner } from '../structure/carte';
import { mentionDesVariants, poserUneMention } from '../mentions';
import { TEXTES } from '../textes';
import { reponsesDuGroupe, type CarteDeQuestion, type GroupeDeQuestions, type MorceauDeTitre } from './modele';
import { carteDeQuestionCommune, layersDuGroupe } from './carte';
export { carteDeQuestionCommune } from './carte';

const T = TEXTES.questionsDuComposant;

export interface OptionsDesQuestions {
  /** Envoie la réponse du designer à une question. */
  readonly repondre: (question: string, reponse: string) => void;
  /** Retire la réponse : la question revient à trancher. */
  readonly annuler: (question: string) => void;
  /** Sélectionne ces layers dans Figma. */
  readonly selectionner: (layers: readonly string[]) => void;
  /** Les layers que le plugin a sélectionnés depuis le dernier changement de sélection de Figma ; aucun par défaut. */
  readonly selectionnes?: () => readonly string[];
  /** Écarte ces constats dans le fichier : la question ne revient pas à l'analyse suivante. */
  readonly ignorer: (constats: readonly Constat[]) => void;
  /** Retire la question de ces constats dans le fichier ; les constats restent. */
  readonly nePlusProposer: (constats: readonly Constat[]) => void;
  /** Appelée quand « Plus tard » change l'ordre des cartes : le panneau se redessine. */
  readonly redessiner: () => void;
}

export interface Questions {
  /** Retient l'analyse : ses réponses, et si elle est périmée. */
  poser(analyse: AnalyseRecue): void;
  /** Dessine ces groupes : les cartes à trancher, puis celles que « Plus tard » a reportées. */
  cartes(groupes: readonly GroupeDeQuestions[]): HTMLElement[];
}

function poserLeTitre(parent: HTMLElement, titre: readonly MorceauDeTitre[], listes: HTMLElement[]): void {
  for (const morceau of titre) {
    if (typeof morceau === 'string') parent.append(morceau);
    else if ('mention' in morceau) poserUneMention(parent, morceau.mention, listes);
  }
}

function boutonTexte(libelle: string, nomAccessible: string | null, auClic: () => void, inactif: boolean): HTMLButtonElement {
  const bouton = document.createElement('button');
  bouton.type = 'button';
  bouton.className = 'btn-texte';
  bouton.textContent = libelle;
  if (nomAccessible !== null) bouton.setAttribute('aria-label', nomAccessible);
  bouton.disabled = inactif;
  bouton.addEventListener('click', auClic);
  return bouton;
}

export function monterLesQuestions(options: OptionsDesQuestions): Questions {
  let identite = '';
  let analyse: AnalyseRecue | null = null;
  const plusTard = new Set<string>();
  /** Le nom écrit dans le champ de chaque cible, retenu tant que l'analyse est la même : un refus ou un redessin ne le vide pas. */
  const saisies = new Map<string, string>();
  const choix = new Map<string, string>();

  /** Une réponse au groupe : une demande `repondre` par question qu'il réunit. */
  const repondreAuGroupe = (groupe: GroupeDeQuestions, reponse: string): void => {
    for (const demande of reponsesDuGroupe(groupe, reponse)) options.repondre(demande.question, demande.reponse);
  };

  /** Le champ d'une cible de question à champ libre et son bouton : rien n'est écrit d'avance, le bouton attend un nom. */
  function champDeNom(carte: CarteDeQuestion, inactif: boolean): HTMLElement[] {
    const champ = document.createElement('input');
    champ.type = 'text';
    champ.className = 'input';
    champ.setAttribute('aria-label', T.repondre(T.champDeNom, carte.titreEnTexte));
    champ.setAttribute('placeholder', T.champDeNom);
    champ.value = saisies.get(carte.id) ?? '';
    champ.disabled = inactif;
    const renommer = createButton({ label: carte.principal.libelle, variant: 'secondary', compact: true, disabled: inactif || champ.value.trim() === '', onClick: () => envoyer() });
    renommer.setAttribute('aria-label', T.repondre(carte.principal.libelle, carte.titreEnTexte));
    function envoyer(): void {
      if (!inactif && champ.value.trim() !== '') options.repondre(carte.id, champ.value);
    }
    champ.addEventListener('input', () => {
      saisies.set(carte.id, champ.value);
      renommer.disabled = inactif || champ.value.trim() === '';
    });
    champ.addEventListener('keydown', (evenement) => {
      if (evenement.key !== 'Enter' || renommer.disabled) return;
      evenement.preventDefault();
      envoyer();
    });
    return [champ, renommer];
  }

  function creerLaCarte(groupe: GroupeDeQuestions, inactif: boolean): HTMLElement {
    if (groupe.carte.saisie !== undefined) return creerLaCarteDeSaisie(groupe, inactif);
    const contexte = groupe.carte.contexte ?? { composant: groupe.carte.composant ?? '', variants: analyse?.variants ?? [], layers: new Map<string, string>() };
    const donnees = carteDeQuestionCommune(groupe, contexte, { selectionnes: options.selectionnes?.() ?? [], inactif, plusTard: plusTard.has(groupe.carte.id) });
    const retenu = choix.get(groupe.carte.id);
    if (donnees.encart?.forme === 'choix' && retenu !== undefined) donnees.encart.propose = retenu;
    const element = creerCarteDeConstat(donnees, {
      reponseChoisie(id) {
        if (!inactif) choix.set(groupe.carte.id, id);
      },
      action(id) {
        if (inactif) return;
        if (id === 'lier') repondreAuGroupe(groupe, choix.get(groupe.carte.id) ?? groupe.carte.principal.reponse);
        else if (id === 'selectionner') options.selectionner(layersDuGroupe(groupe));
        else if (id === 'ignorer') options.ignorer(groupe.cartes.map((membre) => membre.constat));
        else if (id === 'ne-plus-proposer') options.nePlusProposer(groupe.cartes.map((membre) => membre.constat));
        else if (id === 'plus-tard' || id === 'repondre-maintenant') {
          for (const membre of groupe.cartes) {
            if (id === 'plus-tard') plusTard.add(membre.id);
            else plusTard.delete(membre.id);
          }
          options.redessiner();
        }
      },
    }, TEXTES.carteDeConstat);
    element.dataset.question = groupe.carte.id;
    element.querySelectorAll('input').forEach((radio) => { radio.disabled = inactif; });
    return element;
  }

  function creerLaCarteDeSaisie(groupe: GroupeDeQuestions, inactif: boolean): HTMLElement {
    const { carte } = groupe;
    const listes: HTMLElement[] = [];
    const element = document.createElement('div');
    element.className = 'carte question question-proposition';
    const entete = document.createElement('div');
    entete.className = 'question-entete';
    const titre = document.createElement('span');
    titre.className = 'question-titre';
    poserLeTitre(titre, carte.titre, listes);
    entete.append(titre);
    if (carte.origine !== null) {
      const origine = document.createElement('span');
      origine.className = 'origine';
      origine.textContent = carte.origine;
      entete.append(origine);
    }
    const meta = document.createElement('span');
    meta.className = 'meta';
    poserLeLieuEnrichi(meta, carte.lieu, analyse?.variants ?? [], listes);
    if (carte.lieu.length > 0 && carte.meta !== '') meta.append(', ');
    poserLeTexteEnrichi(meta, carte.morceauxDeMeta ?? carte.meta, { composant: carte.composant, variants: analyse?.variants, listes });
    if (carte.indice !== null) meta.append(` ${carte.indice}`);
    const gauche = document.createElement('span');
    gauche.className = 'question-actions';
    gauche.append(...champDeNom(carte, inactif));
    const droite = document.createElement('span');
    droite.className = 'question-actions';
    const bouton = creerBoutonSelectionner({
      layers: [...new Set(groupe.cartes.flatMap((membre) => membre.layers ?? layersASelectionner(membre.constat)))],
      selectionnes: options.selectionnes?.() ?? [],
      phrase: carte.titreEnTexte,
      inactif,
      selectionner: options.selectionner,
    });
    if (bouton) droite.append(bouton);
    const constats = groupe.cartes.map((membre) => membre.constat);
    const ignorer = boutonTexte(TEXTES.aFaireDuComposant.ignorer, TEXTES.aFaireDuComposant.ignorerCeConstat(carte.titreEnTexte), () => options.ignorer(constats), inactif);
    ignorer.dataset.action = 'ignorer';
    const nePlusProposer = boutonTexte(TEXTES.correctionsDuComposant.nePlusProposer(0), null, () => options.nePlusProposer(constats), inactif);
    nePlusProposer.dataset.action = 'ne-plus-proposer';
    droite.append(ignorer, nePlusProposer, boutonTexte(T.plusTard, T.plusTardPour(carte.titreEnTexte), () => {
      for (const membre of groupe.cartes) plusTard.add(membre.id);
      options.redessiner();
    }, inactif));
    const pied = document.createElement('div');
    pied.className = 'question-pied';
    pied.append(gauche, droite);
    element.append(entete, meta);
    if (groupe.cartes.length > 1) {
      const nombreDeVariants = document.createElement('span');
      nombreDeVariants.className = 'meta question-groupe';
      const noms = [...new Set(groupe.cartes.flatMap((membre) => membre.constat.variants))].map((id) => analyse?.variants.find((v) => v.id === id)?.nom ?? id);
      const mention = mentionDesVariants(carte.composant ?? '', analyse?.variants ?? [], noms);
      if (mention === null) nombreDeVariants.textContent = T.repondrePourLes(groupe.cartes.length);
      else { nombreDeVariants.append(T.repondrePour); poserUneMention(nombreDeVariants, mention, listes); }
      element.append(nombreDeVariants);
    }
    const refus = analyse?.refus?.[carte.id];
    if (carte.saisie !== undefined && refus !== undefined) element.append(creerAlerte('corriger', { texte: T.refusDeNom[refus] }));
    element.append(...listes, pied);
    return element;
  }

  /** La ligne verte d'une réponse, puis son geste : annuler. */
  function creerLaReponse(groupe: GroupeDeQuestions, texte: string | readonly MorceauDeTexte[], inactif: boolean): HTMLElement[] {
    const { carte } = groupe;
    const actions = document.createElement('div');
    actions.className = 'constat-actions';
    actions.append(boutonTexte(T.annulerLaReponse, T.annulerLaReponseDe(carte.titreEnTexte), () => { for (const membre of groupe.cartes) options.annuler(membre.id); }, inactif));
    const phrase = document.createDocumentFragment();
    poserLeTexteEnrichi(phrase, typeof texte === 'string' ? morceauxAvecMentions(texte, carte.mentions ?? []) : texte, { composant: carte.composant, variants: analyse?.variants });
    return [creerResultat(phrase, T.appliquerAvecLesCorrections), actions];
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
      const { repondues } = analyse;
      const perimee = !analyseApplicable(analyse);
      const reportee = ({ carte }: GroupeDeQuestions): boolean => repondues[carte.id] === undefined && plusTard.has(carte.id);
      return [...groupes.filter((candidat) => !reportee(candidat)), ...groupes.filter(reportee)].flatMap((groupe) => {
        const reponse = repondues[groupe.carte.id];
        return reponse !== undefined ? creerLaReponse(groupe, groupe.carte.reponseEnMorceaux?.(reponse) ?? groupe.carte.reponseEnTexte(reponse), perimee) : [creerLaCarte(groupe, perimee)];
      });
    },
  };
}
