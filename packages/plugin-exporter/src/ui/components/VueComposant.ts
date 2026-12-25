/**
 * La vue du mode Composant, sous la barre et au-dessus du pied. Avant l'analyse, elle invite à sélectionner un composant.
 * L'analyse montre la carte du sujet avec les données de sélection, puis la jauge. Son résumé complète la carte, puis pose un
 * constat et les seuls contrôles effectués. La publication montre ses étapes, son résultat ou son échec avec le téléchargement de secours.
 *
 * Les offres de création des règles d'usage restent sous la carte. Le sujet affiché est le dernier composant analysé : une
 * sélection hors composant ne l'efface pas.
 */
import type { Cible } from '../../cible';
import type { ConstatDeRefus, ControleDuComposant, PluginMessage, ResumeDuComposant } from '../../messages';
import type { Offre } from 'ucm-plugin-socle/src/composant/template/sources';
import { MAITRES_DU_KIT_DE_REGLES } from '@ucm-kit/core/referentiel';
import { createButton } from 'ucm-plugin-socle/src/ui/Button';
import { creerResultat } from 'ucm-plugin-socle/src/ui/Changement';
import { creerEtatVide } from 'ucm-plugin-socle/src/ui/EtatVide';
import { creerJauge } from 'ucm-plugin-socle/src/ui/Jauge';
import { creerAlerte, creerLienExterne, creerCheminsDeLAlerte } from 'ucm-plugin-socle/src/ui/Alerte';
import { creerCarteResume, creerCheminDeFichier } from 'ucm-plugin-socle/src/ui/CarteResume';
import { creerBandeDeControle, creerControles } from 'ucm-plugin-socle/src/ui/BandeDeControle';
import { creerSigne } from 'ucm-plugin-socle/src/ui/Signe';
import { creerEtapes } from 'ucm-plugin-socle/src/ui/Etapes';
import { creerDetailReplie } from 'ucm-plugin-socle/src/ui/DetailReplie';
import { versSandbox } from '../pont';
import { TEXTES } from '../textes';
import type { EtatNote, VueDeCommande } from './CarteCommande';
import { createCompteRendu, creerAlerteDeNote, creerCarteDeRefus } from './CompteRendu';

/** Le message de cible, dépouillé de son enveloppe. */
type MessageCible = Extract<PluginMessage, { type: 'cible' }>;

/** Ce que le routeur UI pilote sur la vue du composant. */
export interface VueComposantUi extends VueDeCommande {
  recevoirResume(resume: ResumeDuComposant): void;
  commencerPublication(): void;
  suivrePublication(texte: string): void;
  terminerPublication(texte: string, demande: { url: string; libelle: string } | null): void;
  echouerPublication(message: Extract<PluginMessage, { type: 'echec-publication' }>): void;
  garderTelechargement(filename: string, content: string): void;
  afficherIdentique(texte: string): void;
  nomDuFichier(): string | null;
  publicationBloquee(): boolean;
  /** Pose le sujet reçu. Faux quand le message est écarté : une sélection sans sujet ne remplace pas le sujet affiché. */
  afficher(message: MessageCible): boolean;
  /** La page que le parcours des règles charge, sur le nombre à charger. */
  suivreLaRecherche(rang: number, total: number): void;
  /**
   * Une autre destination relance l'analyse : la vue garde ce qu'elle montre, le geste grisé, jusqu'à `figer(false)`, qui rend
   * d'un coup l'état reçu entre-temps.
   */
  figer(figee: boolean): void;
}

/** La vue du composant porte un geste, la création des règles. */
export interface OptionsVueComposant {
  onCreer: () => void;
  onConfiguration?: () => void;
  onTokens?: () => void;
  onOuvrir?: (url: string) => void;
  onTelecharger?: (filename: string, content: string) => void;
}

/**
 * Où mène la note d'une page sans source.
 *
 * Une équipe qui vient d'installer le plugin n'a aucune instance de
 * « .componentRules » à copier : le kit de règles publié sur la Community lui
 * donne les trois maîtres (`docs/guides/KIT-DE-REGLES.md`).
 */
const LIEN_DU_KIT = 'https://www.figma.com/community/file/1684536749543631522';

function memeCible(avant: Cible | null, apres: Cible | null): boolean {
  if (!avant || !apres) return avant === apres;
  return avant.nom === apres.nom && avant.genre === apres.genre && JSON.stringify(avant.mention) === JSON.stringify(apres.mention);
}

/** L'étape en cours : son texte, la part faite de 0 à 1 (`null` tant que le moteur n'en a rien dit) et le compte de la boucle. */
interface Progression {
  texte: string;
  fraction: number | null;
  compte: { fait: number; total: number } | null;
}

/** Ce que le sandbox a écrit à la fin d'une opération : un refus, la consigne d'un verdict, le succès d'une création. */
interface Note {
  etat: Exclude<EtatNote, '' | 'loading'>;
  texte: string;
  refus?: ConstatDeRefus;
}

export function createVueComposant({ onCreer, onConfiguration, onTokens, onOuvrir, onTelecharger }: OptionsVueComposant): VueComposantUi {
  const element = document.createElement('div');
  element.className = 'vue-composant';

  const vide = creerEtatVide(TEXTES.composant.vide, true);

  const avertissement = document.createElement('p');
  avertissement.className = 'cible-avertissement';
  avertissement.hidden = true;

  const sujet = document.createElement('div');
  sujet.className = 'sujet-composant';
  sujet.append(avertissement);

  const creer = createButton({
    label: 'Créer les règles d’usage',
    variant: 'secondary',
    onClick: () => onCreer(),
  });
  creer.hidden = true;

  // Le parcours des autres pages court encore : le bouton ne peut rien promettre,
  // et cette note dit pourquoi il est inactif.
  const recherche = document.createElement('p');
  recherche.className = 'creation-sans-source';
  recherche.hidden = true;
  const texteDeRecherche = document.createElement('span');
  const phraseDeRecherche = (rang?: number, total?: number): string => 'Recherche de vos règles dans les autres pages du document'
    + `${rang !== undefined ? ` (page ${rang} sur ${total})` : ''}…`;
  texteDeRecherche.textContent = phraseDeRecherche();
  recherche.append(texteDeRecherche);

  const sansSource = document.createElement('p');
  sansSource.className = 'creation-sans-source';
  sansSource.hidden = true;
  // Le geste vise cette page, et pas une autre : le parcours ne repart pas de
  // lui-même, alors que le relevé de la page active voit une instance collée
  // dès le changement de sélection.
  sansSource.textContent = `Le modèle de règles « ${MAITRES_DU_KIT_DE_REGLES.conteneur} » est absent du document. `
    + 'Copiez une instance depuis le kit de règles et collez-la sur cette page. ';

  /** Le lien vers le kit, que les deux notes portent. */
  function lienDuKit(): HTMLAnchorElement {
    const lien = document.createElement('a');
    lien.className = 'creation-lien';
    lien.href = LIEN_DU_KIT;
    lien.textContent = 'Ouvrir le kit de règles';
    // Une iframe de plugin n'a pas de navigateur : seul le sandbox ouvre un lien.
    lien.addEventListener('click', (evenement) => {
      evenement.preventDefault();
      versSandbox({ type: 'open-external', url: LIEN_DU_KIT });
    });
    return lien;
  }

  // La recherche porte le même lien : une équipe qui n'a aucune source attend
  // sinon la fin du parcours avant de savoir quoi faire.
  recherche.append(' ', lienDuKit());
  sansSource.append(lienDuKit());

  const progressionBloc = document.createElement('div');
  progressionBloc.className = 'progression';
  progressionBloc.hidden = true;
  const ligne = document.createElement('p');
  ligne.className = 'progression-ligne';
  ligne.setAttribute('role', 'status');
  ligne.setAttribute('aria-live', 'polite');

  const notes = document.createElement('div');
  notes.className = 'groupe-liste';
  notes.hidden = true;

  const compteRendu = createCompteRendu();
  const resultat = document.createElement('div');
  resultat.className = 'resultat-composant';
  resultat.hidden = true;

  element.append(vide, sujet, resultat, creer, recherche, sansSource, progressionBloc, notes, compteRendu.element);

  let cibleAffichee: Cible | null = null;
  let selectionAffichee: string | undefined;

  let analysee = false;
  let occupee = false;
  let figee = false;
  /** Ce que le document laisse créer, `null` quand rien n'est à proposer. */
  let offre: Offre | 'creer-internes' | null = null;
  let progression: Progression | null = null;
  let note: Note | null = null;
  let resume: ResumeDuComposant | null = null;
  /** Les chiffres de chaque composant analysé depuis l'ouverture : l'analyse suivante les montre en gris jusqu'aux siens. */
  const derniersChiffres = new Map<string, Pick<ResumeDuComposant, 'variants' | 'tokens' | 'pieces'>>();
  let publication = false;
  let etapes: string[] = [];
  let telechargement: { filename: string; content: string } | null = null;
  let echec: Extract<PluginMessage, { type: 'echec-publication' }> | null = null;
  let succes: { texte: string; demande: { url: string; libelle: string } | null } | null = null;
  let identique: string | null = null;

  /** Les chiffres de la carte. Pendant l'analyse, un chiffre inconnu garde sa place ; hors analyse, il ne se montre pas. */
  function chiffresDeLaCarte(cible: Cible): Parameters<typeof creerCarteResume>[0]['chiffres'] {
    const { variants, tokens, pieces } = TEXTES.composant;
    if (resume) return [{ libelle: variants, valeur: resume.variants }, { libelle: tokens, valeur: resume.tokens }, { libelle: pieces, valeur: resume.pieces }];
    const lus = cible.variants === undefined ? [] : [{ libelle: variants, valeur: cible.variants }];
    if (!progression) return lus;
    const connus = selectionAffichee === undefined ? undefined : derniersChiffres.get(selectionAffichee);
    const attendu = (libelle: string, valeur: number | undefined) => ({ libelle, valeur: valeur ?? null, provisoire: valeur !== undefined });
    return [...(lus.length ? lus : [attendu(variants, connus?.variants)]), attendu(tokens, connus?.tokens), attendu(pieces, connus?.pieces)];
  }

  /** Les bandes des contrôles déjà connus ; un contrôle en cours ne se montre que pendant l'analyse. */
  function rendreControles(controles: readonly ControleDuComposant[]): HTMLElement | null {
    const montres = progression ? controles : controles.filter(({ etat }) => etat !== 'en-cours');
    if (!montres.length) return null;
    const titres = TEXTES.composant.titresControles;
    const signes = { sceau: 'component', variables: 'variable', tokens: 'alias' };
    return creerControles(TEXTES.composant.controles, montres.map((controle) => {
      const chemins = creerCheminsDeLAlerte(controle.chemins ?? []);
      const nombre = controle.chemins?.length;
      const alerte = controle.etat === 'tenu' || controle.etat === 'en-cours' ? undefined : creerAlerte(controle.etat, { mot: true, titre: controle.titre ?? controle.texte, texte: controle.titre ? controle.texte : undefined,
        actions: controle.cle === 'variables' && onTokens ? [createButton({ label: TEXTES.composant.passerAuxTokens, variant: 'secondary', onClick: onTokens })] : [] });
      if (alerte && nombre) {
        const titre = alerte.querySelector('.alerte-titre')!;
        titre.textContent = TEXTES.composant.variablesAbsentes(nombre);
        const geste = document.createElement('p');
        geste.textContent = TEXTES.composant.corrigerVariables;
        titre.after(chemins, geste);
      }
      return creerBandeDeControle(creerSigne(signes[controle.cle], { taille: 24 }), titres[controle.cle], controle.etat, alerte, nombre);
    }));
  }

  function rendreResume() {
    // Le sujet se montre toujours dans la carte, dès qu'il est connu, même avant le début de son analyse.
    resultat.hidden = !cibleAffichee;
    if (resultat.hidden || !cibleAffichee) { resultat.replaceChildren(); return; }
    const carte = creerCarteResume({ nom: cibleAffichee.nom, genre: cibleAffichee.genre,
      signe: cibleAffichee.genre === 'Component set' ? 'component-set' : 'component', chemin: resume?.chemin,
      chiffres: chiffresDeLaCarte(cibleAffichee) });
    const enfants: Node[] = [carte];
    if (publication || progression) {
      const bloc = document.createElement('div');
      bloc.className = 'progression';
      bloc.append(creerJauge({ valeur: publication ? null : progression!.fraction, nomAccessible: publication ? etapes.at(-1) ?? TEXTES.composant.publicationEnCours : ligne.textContent ?? '' }),
        publication ? creerEtapes(etapes) : ligne);
      enfants.push(bloc);
      const controles = !publication && resume ? rendreControles(resume.controles) : null;
      if (controles) enfants.push(controles);
    } else if (!resume) {
      resultat.replaceChildren(...enfants);
      return;
    } else if (echec) {
      const alerte = creerAlerte('bloquant', { mot: true, titre: TEXTES.composant.echecPublication, texte: echec.cause,
        actions: [createButton({ label: TEXTES.publication.ouvrirConfiguration, variant: 'secondary', onClick: () => onConfiguration?.() })] });
      const geste = document.createElement('p');
      geste.textContent = echec.geste;
      alerte.querySelector('.alerte-actions')!.before(geste);
      alerte.querySelector('.alerte-corps')!.append(creerDetailReplie(TEXTES.composant.reponseForge(echec.forge), echec.reponse));
      enfants.push(alerte);
      const reprise = createButton({ label: TEXTES.composant.telechargerDeNouveau, variant: 'texte', onClick: () => {
          if (telechargement) onTelecharger?.(telechargement.filename, telechargement.content);
        } });
      if (telechargement) enfants.push(creerAlerte('info', { titre: TEXTES.composant.contratTelecharge, texte: creerCheminDeFichier(telechargement.filename), actions: [reprise] }));
    } else if (succes) {
      const demande = succes.demande;
      const actions: Node[] = [];
      if (demande) {
        const bouton = createButton({ label: demande.libelle, variant: 'secondary', onClick: () => onOuvrir?.(demande.url) });
        const signe = creerLienExterne('').querySelector('svg');
        if (signe) bouton.append(signe);
        actions.push(bouton);
      }
      enfants.push(creerAlerte('tenu', { titre: succes.texte, texte: demande ? TEXTES.composant.apresFusion : undefined, actions }));
    } else {
      const bloque = resume.controles.some((c) => c.etat === 'bloquant') || note?.etat === 'error';
      const verifier = resume.controles.some((c) => c.etat === 'verifier');
      const sceau = resume.controles.find((c) => c.cle === 'sceau' && c.etat === 'bloquant');
      enfants.push(identique ? creerAlerte('info', { titre: TEXTES.composant.dejaPublie, texte: identique }) : creerAlerte(bloque ? 'bloquant' : 'tenu', {
        mot: bloque, titre: bloque ? TEXTES.composant.publicationBloquee : TEXTES.composant.publicationPossible,
        texte: bloque ? (sceau?.cause ? TEXTES.publication.sceau[sceau.cause].complet : note?.texte || TEXTES.composant.controleEchoue) : verifier ? TEXTES.composant.pointAVerifier : resume.depot ? TEXTES.composant.destinationDepot(resume.depot) : resume.chemin === resume.filename ? TEXTES.composant.destinationLocale : note?.texte,
        meta: note?.refus?.objets.map((objet) => objet.chemin).join(', ') || undefined,
      }));
      const controles = rendreControles(resume.controles);
      if (controles) enfants.push(controles);
    }
    resultat.replaceChildren(...enfants);
  }

  function rafraichir() {
    if (figee) {
      creer.disabled = true;
      return;
    }
    creer.setLabel(offre === 'creer-internes' ? 'Créer les règles des composants internes' : 'Créer les règles d’usage');
    creer.hidden = offre === null;
    // Un document sans source ne porte rien à copier, et un parcours inachevé ne
    // sait pas encore s'il en porte : le geste reste montré pour que la note en
    // dise la cause, et inactif pour qu'il ne mente pas.
    creer.disabled = occupee || offre === 'sans-source' || offre === 'document-sans-source';
    recherche.hidden = offre !== 'sans-source';
    sansSource.hidden = offre !== 'document-sans-source';

    sujet.hidden = cibleAffichee === null;
    // Une alerte sans sujet (un refus avant tout composant lisible) remplace l'invite : elle dit déjà pourquoi rien ne s'affiche.
    vide.hidden = cibleAffichee !== null || progression !== null || note !== null;

    progressionBloc.hidden = progression === null;
    if (progression) {
      ligne.textContent = progression.compte
        ? TEXTES.composant.lecture(progression.texte, progression.compte.fait, progression.compte.total)
        : progression.texte;
      progressionBloc.replaceChildren(creerJauge({ valeur: progression.fraction, nomAccessible: ligne.textContent }), ligne);
    }
    notes.hidden = note === null;
    if (note === null) {
      notes.replaceChildren();
    } else if (note.etat === 'success') {
      notes.replaceChildren(creerResultat(note.texte));
    } else if (note.refus && note.etat !== 'info') {
      notes.replaceChildren(creerCarteDeRefus(note.etat, note.texte, note.refus));
    } else {
      notes.replaceChildren(creerAlerteDeNote(note.etat === 'error' ? 'bloquant' : note.etat === 'info' ? 'info' : 'verifier', note.texte));
    }
    if (resume || (progression && cibleAffichee)) {
      sujet.hidden = true;
      notes.hidden = true;
      notes.replaceChildren();
      progressionBloc.hidden = true;
    }
    compteRendu.element.hidden = resume !== null;
    rendreResume();
  }

  return {
    element,
    compteRendu,
    recevoirResume(message) {
      resume = message;
      if (selectionAffichee !== undefined) derniersChiffres.set(selectionAffichee, { variants: message.variants, tokens: message.tokens, pieces: message.pieces });
      rafraichir();
    },
    nomDuFichier: () => resume?.filename ?? null,
    publicationBloquee: () => resume?.controles.some((c) => c.etat === 'bloquant') ?? false,
    commencerPublication() { publication = true; etapes = []; echec = null; succes = null; identique = null; telechargement = null; rafraichir(); },
    suivrePublication(texte) { if (etapes.at(-1) !== texte) etapes.push(texte); rafraichir(); },
    terminerPublication(texte, demande) { publication = false; progression = null; succes = { texte, demande }; rafraichir(); },
    echouerPublication(message) { publication = false; progression = null; echec = message; rafraichir(); },
    garderTelechargement(filename, content) { telechargement = { filename, content }; rafraichir(); },
    afficherIdentique(texte) { publication = false; progression = null; identique = texte; rafraichir(); },

    figer(valeur: boolean) {
      figee = valeur;
      rafraichir();
    },

    marquerOccupee(valeur: boolean) {
      occupee = valeur;
      rafraichir();
    },

    afficher(message: MessageCible) {
      const { cible, avertissement: texte } = message;
      // Un calque, une page ou le vide : le sandbox n'a pas de sujet à annoncer, et celui qui est affiché reste.
      if (cible === null && !message.selectionId && cibleAffichee !== null) return false;
      const change = message.selectionId !== selectionAffichee || !memeCible(cibleAffichee, cible);
      selectionAffichee = message.selectionId;
      cibleAffichee = cible;

      avertissement.textContent = texte ?? '';
      avertissement.hidden = !texte;
      offre = cible ? message.offre ?? null : null;

      // Un autre sujet : le résultat de l'analyse précédente et les choix d'ouverture du compte rendu ne valent plus pour lui. La
      // jauge d'une analyse en cours reste, car le sandbox annonce le sujet après le début de l'analyse.
      if (change) {
        resume = null;
        publication = false; etapes = []; echec = null; succes = null; identique = null; telechargement = null;
        analysee = false;
        note = null;
        compteRendu.oublierLesChoix();
        compteRendu.reinitialiser();
      }
      rafraichir();
      return true;
    },

    marquerAnalysee() {
      analysee = true;
      rafraichir();
    },

    estAnalysee: () => analysee,

    ecrireNote(etat: EtatNote, texte: string | null, refus?: ConstatDeRefus) {
      if (etat === 'error') publication = false;
      if (etat === 'loading') {
        const memeEtape = progression?.texte === texte;
        progression = { texte: texte ?? '', fraction: progression?.fraction ?? null, compte: memeEtape ? progression!.compte : null };
        note = null;
      } else {
        progression = null;
        note = etat === '' || !texte ? null : { etat, texte, ...(refus ? { refus } : {}) };
      }
      rafraichir();
    },

    ecrireAvancement(fraction: number, fait?: number, total?: number) {
      if (!progression) return;
      progression.fraction = fraction;
      progression.compte = fait !== undefined && total !== undefined ? { fait, total } : null;
      rafraichir();
    },

    suivreLaRecherche(rang: number, total: number) {
      texteDeRecherche.textContent = phraseDeRecherche(rang, total);
      if (progression) {
        progression = { texte: texteDeRecherche.textContent, fraction: progression.fraction, compte: null };
        rafraichir();
      }
    },

    /** Sans résultat, le même sujet s'analyse de nouveau. */
    reinitialiser() {
      resume = null;
      publication = false; etapes = []; echec = null; succes = null; identique = null; telechargement = null;
      analysee = false;
      progression = null;
      note = null;
      compteRendu.reinitialiser();
      rafraichir();
    },

    /** Un autre dépôt : le résultat s'efface, et les choix d'ouverture avec lui. */
    changerDeSujet() {
      compteRendu.oublierLesChoix();
      this.reinitialiser();
    },
  };
}
