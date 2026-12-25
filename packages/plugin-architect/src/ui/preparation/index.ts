import type { CollectionEnDouble, CouvertureDesEmplacements, PreparationDesTokens, Question } from '@ucm-kit/core/controles';
import { creerAlerte } from 'ucm-plugin-socle/src/ui/Alerte';
import { createButton } from 'ucm-plugin-socle/src/ui/Button';
import type { ApercusDePreparation, MessageDePreparation, PreparationVue, RenommagesDePreparation } from '../../messages/preparation';
import { deLAnalyseCourante } from '../composant/analyse';
import type { Etat } from '../etat';
import { TEXTES } from '../textes';
import { TEXTES_PREPARATION as T } from '../textes/preparation';
import { versSandbox } from '../pont';
import { poserLeTexteEnrichi } from '../ignores/texte';
import { copierTexte } from 'ucm-plugin-socle/src/ui/PressePapiers';

export interface Preparation {
  readonly element: HTMLElement;
  readonly panneau: HTMLElement;
  ouvrir(): void;
  /** Ouvre la zone de texte d'une préparation reçue, sans passer par le bouton Préparer les tokens. */
  ouvrirPourColler(): void;
  recevoir(message: MessageDePreparation): void;
  /** Retire l'alerte des liaisons préparées ou du refus : l'analyse qu'elle disait est remplacée ou périmée. */
  retirerLesLiaisons(): void;
}

/** `piece:`, `axes:`, `maitre:` et `axes-maitre:` (P31, 3.21 et 3.22) portent dans `indice` un nom de pièce ou de layer, sans phrase : le catalogue écrit le titre. */
const titreDeLaQuestion = (question: Question): string => {
  if (question.id.startsWith('piece:')) return T.preparationQuestionPiece(question.indice ?? question.id);
  if (question.id.startsWith('axes:')) return T.preparationQuestionAxes(question.indice ?? question.id);
  if (question.id.startsWith('axes-maitre:')) return T.preparationQuestionAxesMaitre(question.indice ?? question.id);
  if (question.id.startsWith('maitre:')) return T.preparationQuestionMaitre(question.indice ?? question.id);
  if (question.id.startsWith('variable:')) return T.preparationQuestionVariable(question.indice ?? question.id);
  return question.indice ?? question.id;
};

/**
 * Ce que le candidat dit sous son nom. Un candidat sans clé garde la description de son terme. Un candidat que d'autres variables de même nom
 * partagent montre sa collection, et sa référence seulement quand un autre candidat a aussi cette collection (P31, 3.32).
 */
export function detailDuCandidat(candidat: Question['candidats'][number], candidats: Question['candidats']): string {
  if (candidat.cle === undefined) return T.preparationDescriptions[candidat.nom] ?? '';
  if (candidat.collection === undefined) return T.preparationCandidatDeLaCle(candidat.cle);
  const memeCollection = candidats.some((autre) => autre !== candidat && autre.cle !== undefined && autre.collection === candidat.collection);
  return memeCollection ? T.preparationCandidatDeLaCle(candidat.cle, candidat.collection) : T.preparationCandidatDeLaCollection(candidat.collection);
}

/** Une question de nom sans candidat (un layer au nom par défaut) ne se répond que par une saisie. */
export const demandeUneSaisie = (question: Question): boolean => question.id.startsWith('nom:') && question.candidats.length === 0;

/** La réponse libre que porte un texte saisi ; un texte vide n'en porte aucune. */
export const reponseSaisie = (texte: string): string | null => (texte.trim() === '' ? null : texte.trim());

/** Les couleurs en dur, une ligne par nom et par hexadécimal : plusieurs lieux de même valeur n'en font qu'une. */
export function couleursEnDur(couleurs: NonNullable<PreparationDesTokens['couleursSansCible']>): { nom: string; hexa: string; absente?: string }[] {
  const lignes = new Map<string, { nom: string; hexa: string; absente?: string }>();
  for (const { nom, hexa, raison, cible } of couleurs) lignes.set(`${nom}|${hexa}`, { nom, hexa, ...(raison === 'absente-du-theme' && cible ? { absente: cible } : {}) });
  return [...lignes.values()];
}

/** Le constat de deux collections de même rôle : la préparation est bloquée jusqu'à ce que le designer en retire une dans Figma. */
export function alerteDeCollectionEnDouble({ role, retenue, ignoree }: CollectionEnDouble): HTMLElement {
  const titre = document.createDocumentFragment();
  poserLeTexteEnrichi(titre, T.preparationCollectionsEnDoubleTitre(role, retenue, ignoree));
  const texte = document.createDocumentFragment();
  poserLeTexteEnrichi(texte, T.preparationCollectionsEnDoubleTexte());
  const alerte = creerAlerte('verifier', { titre, texte });
  alerte.dataset.preparationCollectionEnDouble = role;
  return alerte;
}

/**
 * Ce que la lecture n'a pas couvert des emplacements sous les instances (P31, 3.24) : les instances non lues et leur cause, ou une lecture bornée, ou une analyse
 * sans preuve de lecture. `null` quand la couverture est complète ou absente. Une préparation partielle lie les lignes lues et ne se dit jamais complète.
 */
export function alerteDeCouverture(couverture: CouvertureDesEmplacements | null | undefined): HTMLElement | null {
  if (!couverture || couverture.etat === 'complete') return null;
  if (couverture.etat === 'inconnue') {
    const inconnue = creerAlerte('verifier', { texte: T.preparationCouvertureInconnue });
    inconnue.dataset.preparationCouverture = 'inconnue';
    return inconnue;
  }
  const texte = document.createDocumentFragment();
  const intro = document.createElement('p');
  intro.textContent = couverture.nonLues.length > 0 ? T.preparationCouverturePartielle : T.preparationCouvertureBornee;
  texte.append(intro);
  for (const instance of couverture.nonLues) {
    const ligne = document.createElement('p'); ligne.className = 'meta'; ligne.dataset.preparationInstanceNonLue = instance.occurrence;
    const causes = [...new Set(instance.causes.map(({ cause }) => T.preparationCauseNonLue[cause]))];
    ligne.textContent = T.preparationInstanceNonLue(instance.nom, instance.piece, causes);
    texte.append(ligne);
  }
  const alerte = creerAlerte('verifier', { titre: couverture.nonLues.length > 0 ? T.preparationCouvertureTitre(couverture.nonLues.length) : T.preparationCouvertureBorneeTitre, texte });
  alerte.dataset.preparationCouverture = 'partielle';
  return alerte;
}

export function monterPreparation(etat: Etat): Preparation {
  const voile = document.createElement('div');
  voile.className = 'prep-voile feuille-terme';
  voile.hidden = true;
  const feuille = document.createElement('section');
  feuille.className = 'prep-feuille feuille';
  feuille.setAttribute('role', 'dialog');
  feuille.setAttribute('aria-modal', 'true');
  const entete = document.createElement('header');
  entete.className = 'prep-entete feuille-entete avec-definition';
  const titre = document.createElement('h2');
  titre.className = 'feuille-titre';
  const titreLigne = document.createElement('div'); titreLigne.className = 'titre-ligne'; titreLigne.append(titre);
  const definition = document.createElement('div'); definition.className = 'titre-et-definition'; definition.append(titreLigne);
  const fermer = document.createElement('button');
  fermer.type = 'button'; fermer.className = 'feuille-fermer'; fermer.textContent = T.preparationSymboleFermer;
  fermer.setAttribute('aria-label', T.preparationFermer);
  fermer.addEventListener('click', () => { voile.hidden = true; });
  entete.append(definition, fermer);
  const description = document.createElement('p');
  description.className = 'meta'; description.textContent = T.preparationDescription;
  definition.append(description);
  const cadreCorps = document.createElement('div'); cadreCorps.className = 'feuille-corps';
  const corps = document.createElement('div'); corps.className = 'prep-corps feuille-contenu'; cadreCorps.append(corps);
  const pied = document.createElement('footer'); pied.className = 'prep-pied feuille-pied';
  const statut = document.createElement('span');
  const coller = createButton({ label: T.preparationColler, variant: 'secondary', compact: true, onClick: () => { rangee = null; modeColle = true; rendre(); } });
  coller.classList.add('prep-coller');
  const preparer = document.createElement('button');
  preparer.type = 'button'; preparer.className = 'btn btn-primary'; preparer.textContent = T.preparationAction;
  preparer.disabled = true;
  pied.append(statut, coller, preparer);
  feuille.append(entete, cadreCorps, pied); voile.append(feuille);

  const panneau = document.createElement('div');
  panneau.className = 'prep-panneau page-stack';
  panneau.hidden = true;
  let plan: PreparationDesTokens | null = null;
  let apercus: ApercusDePreparation = {};
  let mesures: Readonly<Record<string, number>> = {};
  let rangee: PreparationVue | null = null;
  /** Ce que le dernier rangement a écrit sur les calques ; absent quand aucune réponse de nom n'en demandait. */
  let renommages: RenommagesDePreparation | null = null;
  let refus: string | null = null;
  let reponses: Record<string, string> = {};
  let enCours = false;
  let modeColle = false;

  const bouton = (texte: string, action: () => void, nom: string): HTMLButtonElement => {
    const resultat = createButton({ label: texte, variant: 'secondary', compact: true, onClick: action });
    resultat.classList.add(nom);
    return resultat;
  };
  const chemin = (texte: string, parent: HTMLElement): void => {
    texte.split('/').forEach((segment, rang, morceaux) => {
      const partie = document.createElement('span'); partie.className = 'prep-chemin-segment';
      if (rang === morceaux.length - 1) partie.classList.add('prep-chemin-dernier');
      partie.textContent = segment; parent.append(partie);
      if (rang < morceaux.length - 1) { const separateur = document.createElement('span'); separateur.className = 'prep-chemin-separateur'; separateur.textContent = '/'; parent.append(separateur); }
    });
  };
  /** Le titre de chaque question que ces identifiants désignent dans le plan. */
  const titresDesQuestions = (ids: readonly string[]): string[] => ids.map((id) => {
    const question = plan?.questions.find((candidate) => candidate.id === id);
    return question === undefined ? id : titreDeLaQuestion(question);
  });
  // Les questions de dossier portent l'identifiant `dossier:<valeur de style>` (kit, `preparerLesTokens`) : une seule note, sous la première, nomme la palette de l'exemple.
  const noteDuDossier = (questions: readonly Question[]): { question: string; palette: string } | null => {
    for (const question of questions) {
      if (!question.id.startsWith('dossier:')) continue;
      const palette = Object.values(apercus[question.id] ?? {}).flat()[0]?.cible.split('/')[1];
      if (palette) return { question: question.id, palette };
    }
    return null;
  };
  const noteDeLaQuestion = (question: Question, exemple: { question: string; palette: string } | null): string | undefined => {
    if (question.id === 'intensite') return T.preparationNoteIntensite;
    if (question.id.startsWith('nom:')) return T.preparationNoteNom;
    if (question.id.startsWith('maitre:')) return T.preparationNoteMaitre(question.indice ?? question.id);
    return exemple?.question === question.id ? T.preparationNoteDossier(exemple.palette) : undefined;
  };
  /** Ce qui reste à dire d'une taille : le token vise seul sa valeur, le designer l'a choisi, ou une question le retient. Une taille sans token exact n'est pas une variable : `sansCible` la porte. */
  const noteDeLaTaille = (variable: PreparationDesTokens['variables'][number], mesure: number | undefined): string => {
    if (variable.vise) {
      return reponses[`cible:${variable.nom}`] !== undefined || mesure === undefined ? T.preparationTailleChoisi : T.preparationTailleSeul(variable.vise.nom.split('/')[1] ?? '', mesure);
    }
    const choix = plan?.questions.find((question) => question.id === `cible:${variable.nom}`);
    if (!choix) return T.preparationAttente(titresDesQuestions(variable.attend));
    return T.preparationTaillePlusieurs(choix.candidats.length, mesure);
  };
  /** Les tailles en dur, une ligne par nom et par valeur : plusieurs lieux de même valeur n'en font qu'une. */
  const taillesEnDur = (): { champs: string; famille: string; valeur: number }[] => {
    const lignes = new Map<string, { champs: Set<string>; famille: string; valeur: number }>();
    for (const taille of plan?.sansCible ?? []) {
      const cle = `${taille.nom}|${taille.valeur}`;
      const ligne = lignes.get(cle) ?? { champs: new Set<string>(), famille: taille.famille, valeur: taille.valeur };
      ligne.champs.add(TEXTES.correctionsDuComposant.champDeLaCarte(taille.champ));
      lignes.set(cle, ligne);
    }
    return [...lignes.values()].map(({ champs, famille, valeur }) => ({ champs: [...champs].join(' et '), famille, valeur }));
  };
  const demander = (ranger = false): void => {
    // Le plan ne part qu'avec un résultat final ; une analyse périmée reçoit le refus du sandbox, que la feuille dit.
    if (!etat.analyse || (etat.analyse.statut !== 'complete' && etat.analyse.statut !== 'partielle')) return;
    enCours = true;
    versSandbox({ type: 'preparer', analyse: etat.analyse.identite, reponses: { ...reponses }, ...(ranger ? { ranger: true } : {}) });
    rendre();
  };
  const creerSection = (titreSection: string, note?: string): HTMLElement => {
    const section = document.createElement('section'); section.className = 'prep-section fiche-bloc';
    const tete = document.createElement('div'); tete.className = 'fiche-bloc-tete';
    const h = document.createElement('h3');
    const listes: HTMLElement[] = [];
    poserLeTexteEnrichi(h, titreSection, {
      composant: etat.composant.lecture?.sujet.nom ?? '',
      variants: etat.analyse?.variants ?? [], listes,
    });
    tete.append(h); section.append(tete, ...listes);
    if (note) { const aide = document.createElement('p'); aide.className = 'meta'; aide.textContent = note; section.append(aide); }
    return section;
  };

  function rendre(): void {
    panneau.classList.remove('prep-rangee', 'prep-sans-cibles', 'prep-autre', 'prep-liaisons', 'prep-mode-colle');
    const nom = etat.composant.lecture?.sujet.nom ?? rangee?.source.jeu.nom ?? '';
    titre.textContent = T.preparationTitre(nom);
    corps.replaceChildren();
    // Le kit ne remet pas dans le plan une question répondue : le plan compte seul ce qui reste, comme le bouton Préparer.
    const nombreDeQuestions = plan ? plan.questions.length : 0;
    statut.textContent = plan ? T.preparationQuestionsRestantes(nombreDeQuestions) : '';
    preparer.disabled = enCours || !plan || plan.variables.length === 0 || plan.questions.length > 0;
    preparer.hidden = rangee !== null || refus !== null;
    coller.hidden = plan !== null || refus !== null || rangee !== null || modeColle;
    if (refus) {
      const message = document.createElement('p'); message.textContent = T.preparationRefus[refus as keyof typeof T.preparationRefus] ?? T.preparationRefus.inconnu; corps.append(message);
      // Un refus de rangement qui suit des renommages ne les défait pas : le panneau le dit, sinon le designer ne sait pas que le fichier a changé.
      const incertain = (renommages?.calques ?? 0) === 0 && (renommages?.sautes.some((saute) => saute.motif === 'erreur') ?? false);
      if (renommages && (renommages.calques > 0 || incertain)) {
        const alerte = creerAlerte('verifier', { texte: T.preparationRenommesSansRangement(renommages.calques, incertain) });
        alerte.dataset.preparationRenommagesSansRangement = 'oui'; corps.append(alerte);
      }
    }
    if (plan) {
      for (const double of plan.collectionsEnDouble ?? []) corps.append(alerteDeCollectionEnDouble(double));
      const couverture = alerteDeCouverture(plan.couverture);
      if (couverture) corps.append(couverture);
      const noteDeLExemple = noteDuDossier(plan.questions);
      for (const question of plan.questions) {
        const bloc = creerSection(titreDeLaQuestion(question), noteDeLaQuestion(question, noteDeLExemple));
        bloc.dataset.preparationQuestion = question.id;
        if (demandeUneSaisie(question)) {
          const rangeeDeSaisie = document.createElement('div'); rangeeDeSaisie.dataset.preparationSaisie = 'oui';
          const champ = document.createElement('input'); champ.type = 'text'; champ.className = 'input';
          champ.setAttribute('aria-label', T.preparationNomLibelle); champ.placeholder = T.preparationNomLibelle;
          const retenir = createButton({ label: T.preparationNomBouton, variant: 'secondary', compact: true, onClick: () => {
            const texte = reponseSaisie(champ.value);
            if (texte === null) return;
            reponses[question.id] = texte; demander();
          } });
          champ.addEventListener('keydown', (evenement) => { if (evenement.key === 'Enter') retenir.click(); });
          rangeeDeSaisie.append(champ, retenir); bloc.append(rangeeDeSaisie);
          const refusee = plan.nomsRefuses?.find((nom) => nom.question === question.id);
          if (refusee) {
            const texteDuRefus = refusee.raison === 'frere' ? T.preparationNomFrere : refusee.raison === 'regle-icone' ? T.preparationNomRegleIcone
              : refusee.raison === 'regles-inconnues' ? T.preparationNomReglesInconnues
                : refusee.raison === 'lecture-incomplete' ? T.preparationNomLectureIncomplete : TEXTES.questionsDuComposant.refusDeNom[refusee.raison];
            const alerte = creerAlerte('corriger', { texte: texteDuRefus });
            alerte.dataset.preparationNomRefuse = refusee.raison; bloc.append(alerte);
          }
        }
        for (const candidat of question.candidats) {
          const choix = document.createElement('label'); choix.className = 'prep-option option-prep';
          // Deux candidats de même nom se répondent par leur clé (P31, 3.31).
          const reponse = candidat.cle ?? candidat.nom;
          const radio = document.createElement('input'); radio.type = 'radio'; radio.name = question.id; radio.value = reponse;
          radio.checked = reponses[question.id] === reponse;
          if (radio.checked) choix.classList.add('prise');
          radio.addEventListener('change', () => { reponses[question.id] = reponse; demander(); });
          const titreOption = document.createElement('span'); titreOption.className = 'titre';
          const terme = document.createElement('span'); terme.className = 'ch'; terme.textContent = candidat.nom;
          const definition = document.createElement('span'); definition.className = 'meta';
          definition.textContent = detailDuCandidat(candidat, question.candidats);
          titreOption.append(terme, definition);
          choix.append(radio, titreOption);
          const cibles = document.createElement('div'); cibles.className = 'option-cibles';
          for (const detail of apercus[question.id]?.[reponse] ?? []) {
            const ligne = document.createElement('div'); ligne.className = 'prep-cible cible';
            const role = document.createElement('span'); role.textContent = detail.role;
            const puce = document.createElement('span'); puce.className = 'puce-couleur';
            if (detail.couleur !== undefined) puce.style.backgroundColor = detail.couleur;
            const cible = document.createElement('span'); cible.className = 'chemin-ligne'; chemin(detail.cible, cible);
            const cran = document.createElement('span'); cran.className = 'cran';
            cran.textContent = detail.crans ? T.preparationCrans(detail.crans.light, detail.crans.dark) : detail.valeur === undefined ? '' : T.preparationValeurEnPixels(detail.valeur);
            ligne.append(role, puce, cible, cran); cibles.append(ligne);
          }
          choix.append(cibles);
          bloc.append(choix);
        }
        corps.append(bloc);
      }
      const enDur = taillesEnDur();
      const couleursDures = couleursEnDur(plan.couleursSansCible ?? []);
      if (couleursDures.length > 0) {
        const couleurs = creerSection(T.preparationCouleursTitre);
        const liste = document.createElement('div'); liste.className = 'fiche-liste';
        for (const couleur of couleursDures) {
          const ligne = document.createElement('div'); ligne.className = 'diff sans-case'; ligne.dataset.preparationCouleurEnDur = 'oui';
          const libelle = document.createElement('span'); libelle.className = 'chemin'; chemin(couleur.nom.replace(/^components\//, ''), libelle);
          const cible = document.createElement('span'); cible.className = 'chemin-apres';
          const note = document.createElement('span'); note.className = 'meta'; if (couleur.absente) {
            note.replaceChildren(...T.absenteDuTheme(couleur.absente).split('`').map((morceau, rang) => {
              if (rang % 2 === 0) return document.createTextNode(morceau);
              const code = document.createElement('code'); code.className = 'mot-cite'; code.textContent = morceau; return code;
            }), ` ${T.creerDepuisTokens}`);
          } else note.textContent = T.preparationCouleurEnDur(couleur.hexa);
          cible.append(note); ligne.append(libelle, cible); liste.append(ligne);
        }
        couleurs.append(liste);
        corps.append(couleurs);
      }
      if (plan.variables.some((variable) => variable.type === 'FLOAT') || enDur.length > 0) {
        const tailles = creerSection(T.preparationTaillesTitre);
        const liste = document.createElement('div'); liste.className = 'fiche-liste';
        const enTete = document.createElement('div'); enTete.className = 'colonnes-tete sans-case';
        const propriete = document.createElement('span'); propriete.textContent = T.preparationTaillesColonneFigma;
        const token = document.createElement('span'); token.textContent = T.preparationTaillesColonneToken;
        enTete.append(propriete, token); liste.append(enTete);
        for (const variable of plan.variables.filter((candidate) => candidate.type === 'FLOAT')) {
          const mesure = mesures[variable.nom] ?? variable.vise?.valeur;
          const champs = [...new Set(variable.concerne.map((lieu) => TEXTES.correctionsDuComposant.champDeLaCarte(lieu.champ)))].join(' et ');
          const ligne = document.createElement('div'); ligne.className = 'diff sans-case';
          const libelle = document.createElement('span'); libelle.className = 'chemin'; libelle.textContent = T.preparationTaillePropriete(champs, mesure);
          const cible = document.createElement('span'); cible.className = 'chemin-apres';
          if (variable.vise) { chemin(variable.vise.nom, cible); cible.append(document.createElement('br')); }
          const note = document.createElement('span'); note.className = 'meta'; note.textContent = noteDeLaTaille(variable, mesure);
          cible.append(note); ligne.append(libelle, cible); liste.append(ligne);
        }
        for (const taille of enDur) {
          const ligne = document.createElement('div'); ligne.className = 'diff sans-case'; ligne.dataset.preparationEnDur = 'oui';
          const libelle = document.createElement('span'); libelle.className = 'chemin'; libelle.textContent = T.preparationTaillePropriete(taille.champs, taille.valeur);
          const cible = document.createElement('span'); cible.className = 'chemin-apres';
          const note = document.createElement('span'); note.className = 'meta'; note.textContent = T.preparationTailleEnDur(taille.famille, taille.valeur);
          cible.append(note); ligne.append(libelle, cible); liste.append(ligne);
        }
        tailles.append(liste);
        corps.append(tailles);
      }
      const nombreEnDur = enDur.length + couleursDures.length;
      if (nombreEnDur > 0) { const reste = document.createElement('p'); reste.className = 'meta'; reste.dataset.preparationResteEnDur = 'oui'; reste.textContent = T.preparationResteEnDur(nombreEnDur); corps.append(reste); }
      if (plan.variables.length) {
        const section = creerSection(T.preparationTableTitre(plan.variables.length));
        const metaSection = document.createElement('span'); metaSection.className = 'meta'; metaSection.textContent = T.preparationTableMeta(plan.variables.filter((variable) => variable.vise !== null).length);
        section.querySelector('.fiche-bloc-tete')?.append(metaSection);
        const liste = document.createElement('div'); liste.className = 'fiche-liste';
        const enteteTable = document.createElement('div'); enteteTable.className = 'colonnes-tete sans-case';
        const enteteVariable = document.createElement('span'); enteteVariable.textContent = T.preparationTableVariable;
        const enteteVise = document.createElement('span'); enteteVise.textContent = T.preparationTableVise;
        enteteTable.append(enteteVariable, enteteVise); liste.append(enteteTable);
        for (const variable of plan.variables) {
          const ligne = document.createElement('div'); ligne.className = 'diff sans-case';
          const nom = document.createElement('span'); nom.className = 'chemin'; chemin(variable.nom.replace(/^components\//, ''), nom);
          const cible = document.createElement('span'); cible.className = 'chemin-apres';
          if (variable.vise?.nom) chemin(variable.vise.nom, cible); else { const attente = document.createElement('span'); attente.className = 'meta'; attente.textContent = T.preparationAttente(titresDesQuestions(variable.attend)); cible.append(attente); }
          ligne.append(nom, cible); liste.append(ligne);
        }
        section.append(liste);
        corps.append(section);
      }
    }
    if (modeColle) {
      voile.hidden = true;
      panneau.classList.add('prep-mode-colle');
      panneau.hidden = false; panneau.replaceChildren();
      const section = creerSection(T.preparationZoneTexte, T.preparationDescriptionColler);
      const zone = document.createElement('textarea'); zone.setAttribute('aria-label', T.preparationZoneTexte);
      zone.placeholder = T.preparationEmplacementTexte;
      const lire = createButton({ label: T.preparationLire, variant: 'secondary', compact: true, onClick: () => versSandbox({ type: 'lire-texte', texte: zone.value }) });
      lire.classList.add('prep-lire');
      section.append(zone, lire);
      if (refus) section.append(creerAlerte('info', { texte: T.preparationRefus[refus as keyof typeof T.preparationRefus] ?? T.preparationRefus.inconnu }));
      panneau.append(section);
      return;
    }
    if (rangee) {
      const total = rangee.variables.length;
      const nomRangee = rangee.source.jeu.nom;
      panneau.classList.add('prep-rangee');
      panneau.hidden = false; panneau.replaceChildren();
      const copier = bouton(T.preparationCopie, () => versSandbox({ type: 'copier-preparation', preparation: rangee!.id }), 'prep-copier'); copier.className = 'btn-texte prep-copier';
      const abandonner = bouton(T.preparationAbandonner, () => versSandbox({ type: 'abandonner-preparation', preparation: rangee!.id }), 'prep-abandonner'); abandonner.className = 'btn-texte prep-abandonner';
      const resume = creerAlerte('tenu', { titre: T.preparationPreparees(total, nomRangee), texte: T.preparationAutreFichier, meta: T.preparationResumeRangee, actions: [copier, abandonner] });
      panneau.append(resume);
      if (renommages && renommages.sautes.length > 0) {
        const sautes = creerAlerte('verifier', { texte: T.preparationRenommesSautes(renommages.sautes.length) });
        sautes.dataset.preparationRenommagesSautes = 'oui'; panneau.append(sautes);
      }
      voile.hidden = true;
      preparer.hidden = true;
      return;
    }
    voile.hidden = modeColle || !voile.dataset.ouverte;
    panneau.hidden = true;
  }

  preparer.addEventListener('click', () => demander(true));
  return {
    element: voile,
    panneau,
    ouvrir() {
      panneau.classList.remove('prep-rangee', 'prep-sans-cibles', 'prep-autre', 'prep-liaisons', 'prep-mode-colle');
      const boiteDuPanneau = document.querySelector('.arch-laterale')?.getBoundingClientRect();
      feuille.style.left = `${Math.max(12, (boiteDuPanneau?.left ?? 0) + 12)}px`;
      voile.dataset.ouverte = 'oui'; voile.hidden = false; panneau.hidden = true;
      plan = null; apercus = {}; mesures = {}; rangee = null; renommages = null; refus = null; reponses = {}; modeColle = false; enCours = false;
      versSandbox({ type: 'lire-preparations' });
      demander();
    },
    ouvrirPourColler() {
      panneau.classList.remove('prep-rangee', 'prep-sans-cibles', 'prep-autre', 'prep-liaisons');
      voile.hidden = true; voile.dataset.ouverte = 'oui';
      plan = null; apercus = {}; mesures = {}; rangee = null; renommages = null; refus = null; reponses = {}; modeColle = true; enCours = false;
      rendre();
    },
    retirerLesLiaisons() {
      if (!panneau.classList.contains('prep-liaisons') && !panneau.classList.contains('prep-autre')) return;
      panneau.classList.remove('prep-liaisons', 'prep-autre');
      panneau.replaceChildren();
      panneau.hidden = true;
    },
    recevoir(message) {
      // Une lecture que le designer n'a pas demandée ne rouvre pas le panneau : le mode Tokens lit les préparations dès l'ouverture du plugin.
      if (message.type === 'preparations' && message.nouvelle === undefined && voile.dataset.ouverte === undefined) return;
      if (message.type === 'plan-de-preparation') {
        plan = message.plan; refus = message.refus; enCours = false; apercus = message.apercus; mesures = message.mesures; renommages = message.renommages ?? null;
        if (message.refus === 'sans-cibles') { voile.hidden = true; panneau.hidden = false; panneau.classList.add('prep-sans-cibles'); panneau.replaceChildren();
          // Ce refus tombe avant le calcul du plan : il ne dit pas combien de variables attendent.
          const composant = etat.composant.lecture?.sujet.nom;
          panneau.append(creerAlerte('info', {
            ...(composant === undefined ? {} : { titre: T.preparationVariablesACreerSansCompte(composant) }),
            texte: T.preparationRefus['sans-cibles'], meta: T.preparationOuvrirFichierDesTokens,
          }));
        } else rendre();
      } else if (message.type === 'preparations') {
        rangee = message.preparations.find((item) => item.id === message.nouvelle) ?? message.preparations[0] ?? null; renommages = message.renommages ?? null; enCours = false; rendre();
      } else if (message.type === 'preparation-texte') {
        void copierTexte(message.texte).then((issue) => {
          if (issue === 'refusee') {
            refus = 'illisible';
            modeColle = true;
            rendre();
          }
        });
      } else if (message.type === 'texte-refuse') { refus = message.motif; modeColle = true; rendre(); }
      else if (message.type === 'liaisons-preparees') {
        // La réponse d'une autre analyse, remplacée depuis, ne dit rien de celle-ci.
        if (!deLAnalyseCourante(etat, message.analyse)) return;
        const composant = etat.composant.lecture?.sujet.nom;
        const deLaPreparation = etat.preparations.find((candidate) => candidate.id === message.preparation)?.source.jeu.nom;
        const alerte = message.refus === 'autre-composant'
          ? creerAlerte('info', { titre: T.preparationAutresComposants(deLaPreparation), texte: T.preparationSelectionnerLeComposant(deLaPreparation) })
          : message.refus !== null
            ? creerAlerte('info', { texte: T.preparationRefus[message.refus] ?? T.preparationRefus.inconnu })
            // Sans liaison cochable, il n'y a rien de prêt à annoncer : le panneau reste tel qu'il est.
            : composant === undefined || message.corrections.length === 0 ? null : creerAlerte('tenu', { texte: T.preparationLiaisonsPubliees(composant, message.corrections.length) });
        // Une préparation partielle ne se dit jamais complète : les instances non lues restent affichées, même sans liaison prête.
        const couverture = alerteDeCouverture(message.couverture);
        if (alerte === null && couverture === null) return;
        panneau.classList.remove('prep-rangee', 'prep-sans-cibles', 'prep-autre', 'prep-liaisons');
        const autreComposant = message.refus === 'autre-composant';
        if (autreComposant) panneau.classList.add('prep-autre');
        else panneau.classList.add('prep-liaisons');
        panneau.hidden = false;
        panneau.replaceChildren(...[alerte, couverture].filter((element): element is HTMLElement => element !== null));
        voile.hidden = true;
      } else if (message.type === 'variables-creees') {
        const composant = rangee?.source.jeu.nom ?? etat.composant.lecture?.sujet.nom;
        panneau.replaceChildren(...(composant === undefined ? [] : [creerAlerte('tenu', { titre: T.preparationVariablesCreees(message.creees, composant), meta: T.preparationAnnulerCreation })]));
        panneau.hidden = false;
      }
    },
  };
}
