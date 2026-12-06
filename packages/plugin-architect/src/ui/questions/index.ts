/**
 * Les questions du panneau des constats : une carte par question du moteur, au modèle d'« À trancher » de Nomenclature. Le titre cite le
 * premier candidat, chaque autre candidat a son bouton, et rien n'est choisi avant le clic. Une réponse remplace la carte par sa ligne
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
import { creerAlerte } from 'ucm-plugin-socle/src/ui/Alerte';
import { creerResultat } from 'ucm-plugin-socle/src/ui/Changement';
import { creerCheminEnPhrase } from 'ucm-plugin-socle/src/ui/Chemin';

import type { Constat } from '../../messages/commun';
import { analyseApplicable, type AnalyseRecue } from '../composant/analyse';
import { morceauxAvecMentions, layersASelectionner, type MorceauDeTexte } from '../ignores/modele';
import { poserLeLieuEnrichi, poserLeTexteEnrichi } from '../ignores/texte';
import { creerBoutonSelectionner } from '../structure/carte';
import { mentionDesVariants, poserUneMention } from '../mentions';
import { TEXTES } from '../textes';
import { reponsesDuGroupe, type CarteDeQuestion, type GroupeDeQuestions, type MorceauDEffet, type MorceauDeTitre, type ReponseProposee } from './modele';
import { glypheDe } from 'ucm-plugin-socle/src/ui/Signe';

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

function motCite(texte: string, classe: 'mot-retire' | 'mot-retenu'): HTMLElement {
  const code = document.createElement('code');
  if (classe === 'mot-retire') code.className = 'mot-cite mot-retire';
  else code.className = 'mot-cite mot-retenu';
  code.textContent = texte;
  return code;
}

function poserLeTitre(parent: HTMLElement, titre: readonly MorceauDeTitre[], listes: HTMLElement[]): void {
  for (const morceau of titre) {
    if (typeof morceau === 'string') parent.append(morceau);
    else if ('mention' in morceau) poserUneMention(parent, morceau.mention, listes);
    else if ('chemin' in morceau) parent.append(creerCheminEnPhrase(morceau.chemin, { vus: morceau.vus }));
    else if ('retire' in morceau) parent.append(motCite(morceau.retire, 'mot-retire'));
    else parent.append(motCite(morceau.retenu, 'mot-retenu'));
  }
}

function poserLEffet(ligne: HTMLElement, morceaux: readonly MorceauDEffet[], listes: HTMLElement[]): void {
  for (const morceau of morceaux) {
    if (typeof morceau === 'string') ligne.append(morceau);
    else if ('mention' in morceau) poserUneMention(ligne, morceau.mention, listes);
    else {
      const segment = document.createElement('span');
      if ('ancien' in morceau) {
        segment.className = 'seg-ancien';
        segment.textContent = morceau.ancien;
      } else {
        segment.className = 'seg-nouveau';
        segment.textContent = morceau.nouveau;
      }
      ligne.append(segment);
    }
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

  /** Une réponse au groupe : une demande `repondre` par question qu'il réunit. */
  const repondreAuGroupe = (groupe: GroupeDeQuestions, reponse: string): void => {
    for (const demande of reponsesDuGroupe(groupe, reponse)) options.repondre(demande.question, demande.reponse);
  };

  /** Le bouton d'un token proche, avec le nom du token à côté ; tous les candidats pèsent autant. */
  function boutonDeProche(proposition: ReponseProposee, carte: CarteDeQuestion, groupe: GroupeDeQuestions, inactif: boolean): HTMLElement {
    const bouton = createButton({ label: proposition.libelle, variant: 'secondary', compact: true, disabled: inactif, onClick: () => repondreAuGroupe(groupe, proposition.reponse) });
    bouton.setAttribute('aria-label', T.repondre(proposition.libelle, carte.titreEnTexte));
    const ensemble = document.createElement('span');
    ensemble.className = 'question-candidat';
    const nom = document.createElement('span');
    nom.className = 'question-candidat-token';
    nom.append(creerCheminEnPhrase(proposition.token ?? ''));
    ensemble.append(bouton, nom);
    return ensemble;
  }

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
    const effet = document.createElement('div');
    effet.className = 'renommage';
    const ancien = document.createElement('span');
    ancien.className = 'ancien';
    poserLEffet(ancien, carte.ancien, listes);
    const fleche = document.createElement('span');
    fleche.className = 'fleche';
    fleche.setAttribute('aria-hidden', 'true');
    fleche.textContent = glypheDe('avant-apres');
    const nouveau = document.createElement('span');
    nouveau.className = 'nouveau';
    poserLEffet(nouveau, carte.nouveau, listes);
    effet.append(document.createElement('span'), ancien, fleche, nouveau);

    const gauche = document.createElement('span');
    gauche.className = 'question-actions';
    if (carte.saisie !== undefined) {
      gauche.append(...champDeNom(carte, inactif));
    } else if (carte.proche) {
      gauche.append(...[carte.principal, ...carte.autres].map((proposition) => boutonDeProche(proposition, carte, groupe, inactif)));
    } else {
      const principal = createButton({ label: carte.principal.libelle, variant: 'secondary', compact: true, disabled: inactif, onClick: () => repondreAuGroupe(groupe, carte.principal.reponse) });
      principal.setAttribute('aria-label', T.repondre(carte.principal.libelle, carte.titreEnTexte));
      gauche.append(principal, ...carte.autres.map((autre) => boutonTexte(autre.libelle, T.repondre(autre.libelle, carte.titreEnTexte), () => repondreAuGroupe(groupe, autre.reponse), inactif)));
    }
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
    if (carte.ancien.length > 0 || carte.nouveau.length > 0) element.append(effet);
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
