/**
 * Les cartes d'alias du mode Tokens en structure libre (P58, étape 11), et la question des styles rangés par écran (`stylesParEcran.ts`), qui a
 * la même forme : le module pose les données qu'une lecture lui rend avec les cartes du socle, garde les réponses choisies et les lignes
 * ouvertes, et envoie ce que Valider et Garder écrivent. `corrections.ts` garde les cases cochées, que le pied commun compte : une case cochée
 * ici lui est transmise, et une carte se redessine seulement quand un autre geste la change.
 */
import type { DossierDeComposants } from '@ucm-kit/core/controles';
import type { CarteDeConstat } from '@ucm-kit/core/referentiel';
import { figerLesReponses, garderLeDefilement, marquerLaCarteMontree, creerCarteDeConstat, type GestesDeCarte } from 'ucm-plugin-socle/src/ui/CarteDeConstat';
import { creerCarteDeComposant } from 'ucm-plugin-socle/src/ui/CarteDeComposant';
import type { Constat } from '../../messages/commun';
import { remplacerLaCarte } from '../ignores';
import { TEXTES } from '../textes';
import { TEXTES_ALIAS as T } from '../textes/alias';
import { designationDesConstats } from '../tokens/designation';
import { ACTION_VOIR, relierUneCarte, type AccesAuTableau } from '../tokens/lienVersLeTableau';
import type { CarteDeSection } from '../virtualisation';
import { ACTIONS_D_ALIAS, ACTION_CHOISIR_LA_LIGNE, constatDeLaLigne, modesDeLaLigne, correctionsDeLaLigne, carteDeDefaut, carteDuComposant, casesDesAlias, lireLesCartesDAlias, reponseChoisie, type CarteLue, type DefautLu, type EtatDesCartes, type GesteDAlias } from './alias';
import type { CaseDAlias } from './corrections';
import { ACTIONS_DU_CHOIX, carteDuChoix, constatsAChoisir, variablesAChoisir, type ChoixOuvert } from './choixDUneVariable';
import type { Noms } from './lecture';
import { ACTIONS_DES_MEMES_CAS, carteDesMemesCas, gesteDesMemesCas, lireLesMemesCas, reponseDonnee, type MemesCas, type ReponseDonnee } from './memeReponse';

export interface CartesDAlias {
  /** Les cartes des constats reçus, dans l'ordre du kit, et les corrections qu'elles proposent par une case. */
  lire(constats: readonly Constat[], dossiers: readonly DossierDeComposants[]): { readonly cartes: readonly { readonly etat: DefautLu['etat']; readonly carte: CarteDeSection }[]; readonly cases: readonly CaseDAlias[] };
  /** Redessine les cartes qui portent une de ces corrections, après un geste fait ailleurs ; toutes sans liste. */
  redessiner(corrections?: readonly string[]): void;
  figer(figees: boolean): void;
}

export interface OptionsDesAlias {
  /** Ce que les cartes montrent ; absent, les alias. */
  readonly lecture?: { readonly prefixe: string; readonly lire: (constats: readonly Constat[]) => CarteLue[]; readonly designer: typeof designationDesConstats };
  readonly noms: Noms;
  readonly tableau: AccesAuTableau | null;
  readonly cochees: () => ReadonlySet<string>;
  /** Range l'état des cases sans redessiner ces cartes, déjà à jour. */
  readonly cocher: (corrections: readonly string[], cochee: boolean) => void;
  readonly repondre: (geste: GesteDAlias) => void;
  /** Range de nouveau les cartes de la dernière lecture : la carte de la même réponse s'est fermée. */
  readonly ranger?: () => void;
}

interface CartePosee { element: HTMLElement; readonly cle: string; readonly corrections: ReadonlySet<string>; readonly dessiner: () => HTMLElement }

const correctionsDe = (constats: readonly Constat[]): string[] => constats.flatMap(({ corrections }) => (corrections ?? []).map(({ id }) => id));

export function monterLesAlias({ lecture, noms, tableau, cochees, cocher, repondre, ranger = () => {} }: OptionsDesAlias): CartesDAlias {
  const prefixe = lecture?.prefixe ?? 'alias';
  const designer = lecture?.designer ?? designationDesConstats;
  /** La réponse choisie de chaque question : une nouvelle lecture ne l'efface pas. */
  const choisies = new Map<string, string>();
  /** Les lignes ouvertes ou fermées à la main ; sans choix, la première ligne d'une carte est ouverte. */
  const ouvertures = new Map<string, boolean>();
  /** Les variables que le designer relie une par une depuis leur carte, et celles qu'il a passées. */
  const aRelier = new Set<string>();
  const decochees = new Set<string>();
  const lignesChoisies = new Map<string, string>();
  const passees = new Set<string>();
  const recherches = new Map<string, string>();
  /** La dernière réponse donnée, proposée aux composants dans le même cas. */
  let donnee: ReponseDonnee | null = null;
  /** La réponse dont la carte « même réponse » a déjà été amenée dans la vue. */
  let montree: ReponseDonnee | null = null;
  let figees = false;
  let posees: CartePosee[] = [];

  tableau?.lien.surChangement(() => {
    const ouverte = tableau.lien.ouverte();
    for (const { element, cle } of posees) marquerLaCarteMontree(element, cle === ouverte);
  });

  const etat = (): EtatDesCartes => ({ cochees: cochees(), inactif: figees, choisies, decochees });

  function dessinerDeNouveau(posee: CartePosee): void {
    const [ancienne, nouvelle] = [posee.element, posee.dessiner()];
    // Une liste que le designer a dépliée le reste.
    const suites = (carte: HTMLElement): HTMLElement[] => Array.from(carte.querySelectorAll<HTMLElement>('.carte-constat-encart'));
    suites(nouvelle).forEach((encart, rang) => {
      const suite = encart.querySelector<HTMLElement>('.carte-constat-objets-suite');
      const avant = suites(ancienne)[rang];
      if (suite && avant && !avant.querySelector('.carte-constat-objets-suite')) suite.click();
    });
    const remettreLeDefilement = garderLeDefilement(ancienne);
    posee.element = remplacerLaCarte(ancienne, nouvelle);
    remettreLeDefilement(nouvelle);
  }

  /** Le choix ouvert sur ce défaut : la première de ses variables qui reste à relier. */
  function choixDe(defaut: DefautLu): ChoixOuvert | null {
    const index = tableau?.index();
    const restantes = index ? constatsAChoisir(defaut).filter(({ id }) => aRelier.has(id) && !passees.has(id)) : [];
    const [constat] = restantes;
    if (!index || constat === undefined) return null;
    const ligne = lignesChoisies.get(constat.id);
    // La relecture a pu retirer la valeur que cette ligne montrait : le choix se ferme.
    if (ligne !== undefined && !defaut.lignes(defaut.effetParDefaut).some(({ id }) => id === ligne)) return null;
    return { constat, ...(ligne ? { ligne, modes: modesDeLaLigne(defaut, ligne) } : {}), variables: variablesAChoisir(constat, index), recherche: recherches.get(constat.id) ?? '', choisie: choisies.get(constat.id), restantes: restantes.length };
  }

  function dessinerLeDefaut(defaut: DefautLu, lu: EtatDesCartes, ou?: CarteLue['ou'], duComposant?: boolean): CarteDeConstat {
    const carte = carteDeDefaut(defaut, lu, ou, duComposant);
    const index = tableau?.index();
    const [premier] = constatsAChoisir(defaut);
    if (lecture || !index || premier === undefined) return carte;
    const ouvert = choixDe(defaut);
    if (ouvert) return carteDuChoix(carte, defaut, ouvert, figees);
    return carte.objets?.lignes.every(l => l.action) || variablesAChoisir(premier, index).length === 0 ? carte : { ...carte, actions: [...(carte.actions ?? []), { id: ACTIONS_DU_CHOIX.choisir, libelle: T.choix.choisir }] };
  }

  /** Les gestes d'une carte pendant le choix d'une variable. */
  function gestesDuChoix(defaut: DefautLu, ouvert: ChoixOuvert, carte: () => CartePosee, montrer: () => void): GestesDeCarte {
    const { constat } = ouvert;
    return {
      saisieChangee: (texte) => { recherches.set(constat.id, texte); },
      reponseChoisie(cle) {
        choisies.set(constat.id, cle);
        dessinerDeNouveau(carte());
      },
      action(id) {
        if (id === ACTION_VOIR) montrer();
        if (id === ACTIONS_DU_CHOIX.passer) passees.add(constat.id);
        if (id === ACTIONS_DU_CHOIX.annuler) for (const { id: suivi } of defaut.constats) { aRelier.delete(suivi); choisies.delete(suivi); }
        if (id === ACTIONS_DU_CHOIX.passer || id === ACTIONS_DU_CHOIX.annuler) dessinerDeNouveau(carte());
        const choix = choisies.get(constat.id);
        if (id === ACTIONS_DU_CHOIX.valider && !figees && choix !== undefined) {
          // Le rang de la ligne ne désigne plus la même valeur après l'écriture : le choix d'une ligne se ferme à l'envoi.
          if (ouvert.ligne !== undefined) { aRelier.delete(constat.id); lignesChoisies.delete(constat.id); choisies.delete(constat.id); }
          repondre({ sorte: 'choisir', constat: constat.id, choix, ...(ouvert.modes ? { modes: ouvert.modes } : {}) });
        }
      },
    };
  }

  function gestesDuDefaut(lue: CarteLue, defaut: DefautLu, carte: () => CartePosee, montrer: () => void): GestesDeCarte {
    const ouvert = lecture ? null : choixDe(defaut);
    if (ouvert) return gestesDuChoix(defaut, ouvert, carte, montrer);
    return {
      ligneCochee(id, cochee) {
        if (defaut.etat === 'corriger') { if (cochee) decochees.delete(constatDeLaLigne(id)); else decochees.add(constatDeLaLigne(id)); dessinerDeNouveau(carte()); }
        else cocher(correctionsDeLaLigne(defaut, id), cochee);
      },
      toutesCochees(cochee) {
        if (defaut.etat === 'corriger') { for (const c of defaut.constats) if (cochee) decochees.delete(c.id); else decochees.add(c.id); dessinerDeNouveau(carte()); }
        else cocher(correctionsDe(defaut.constats), cochee);
      },
      reponseChoisie(id) {
        choisies.set(defaut.id, id);
        dessinerDeNouveau(carte());
      },
      action(id) {
        if (id === ACTION_VOIR) montrer();
        if (id.startsWith(ACTION_CHOISIR_LA_LIGNE) && !figees) {
          const ligne = id.slice(ACTION_CHOISIR_LA_LIGNE.length);
          const suivi = constatDeLaLigne(ligne);
          lignesChoisies.set(suivi, ligne);
          for (const { id: autre } of constatsAChoisir(defaut)) aRelier.delete(autre);
          aRelier.add(suivi); passees.delete(suivi);
          dessinerDeNouveau(carte());
        }
        if (id === ACTIONS_DU_CHOIX.choisir) {
          for (const { id: suivi } of constatsAChoisir(defaut)) { lignesChoisies.delete(suivi); aRelier.add(suivi); passees.delete(suivi); }
          dessinerDeNouveau(carte());
        }
        if (figees) return;
        if (id === ACTIONS_D_ALIAS.garder && defaut.garder) {
          const geste = defaut.garder.geste;
          repondre(geste.sorte === 'garder' ? { ...geste, constats: geste.constats.filter(id => !decochees.has(id)) } : geste);
        }
        const reponse = id === ACTIONS_D_ALIAS.valider ? reponseChoisie(defaut, { choisies }) : undefined;
        if (!reponse) return;
        donnee = lecture ? null : reponseDonnee(lue, defaut, reponse);
        repondre(reponse.geste);
      },
    };
  }

  /** Pose la carte qui propose la même réponse aux composants dans le même cas. */
  function creerLesMemesCas(memes: MemesCas): HTMLElement {
    const cle = `${prefixe}:meme-reponse`;
    const montrer = relierUneCarte(tableau, cle, (index) => designer(memes.constats, index));
    const dessiner = (): HTMLElement => {
      const donnees = carteDesMemesCas(memes, figees);
      const element = creerCarteDeConstat(montrer.voir ? { ...donnees, actions: [...(donnees.actions ?? []), montrer.voir] } : donnees, {
        action(id) {
          if (id === ACTION_VOIR) montrer.basculer();
          if (id !== ACTIONS_DES_MEMES_CAS.ici && (id !== ACTIONS_DES_MEMES_CAS.appliquer || figees)) return;
          donnee = null;
          if (id === ACTIONS_DES_MEMES_CAS.appliquer) repondre(gesteDesMemesCas(memes));
          else ranger();
        },
      }, TEXTES.carteDeConstat);
      element.classList.add('constat-question');
      if (tableau) marquerLaCarteMontree(element, cle === tableau.lien.ouverte());
      return element;
    };
    const suivie: CartePosee = { element: dessiner(), cle, corrections: new Set(), dessiner };
    posees.push(suivie);
    // La carte arrive en tête de section, au-dessus de celle que le designer vient de lire : elle vient à lui, une seule fois.
    if (montree !== memes.donnee) {
      montree = memes.donnee;
      queueMicrotask(() => suivie.element.scrollIntoView({ block: 'nearest' }));
    }
    return suivie.element;
  }

  function creer(carte: CarteLue): HTMLElement {
    const cle = `${prefixe}:${carte.id}`;
    const montrer = relierUneCarte(tableau, cle, (index) => designer(carte.constats, index));
    const posee = (): CartePosee => suivie;
    const dessiner = (): HTMLElement => {
      const lu = etat();
      let element: HTMLElement;
      if (carte.composant && carte.defauts.length > 1) {
        const ouverte = (id: string, rang: number): boolean => ouvertures.get(id) ?? rang === 0;
        element = creerCarteDeComposant(carteDuComposant(carte, lu, montrer.voir, (defaut) => dessinerLeDefaut(defaut, lu)), new Set(carte.defauts.filter(({ id }, rang) => ouverte(id, rang)).map(({ id }) => id)), {
          duPoint: (id) => gestesDuDefaut(carte, carte.defauts.find((defaut) => defaut.id === id)!, posee, montrer.basculer),
          ouvert: (id, ouvert) => { ouvertures.set(id, ouvert); },
          bascule: montrer.basculer,
        }, TEXTES.carteDeConstat);
      } else {
        const [defaut] = carte.defauts;
        const donnees = dessinerLeDefaut(defaut, lu, carte.ou, carte.composant !== undefined);
        element = creerCarteDeConstat(montrer.voir ? { ...donnees, actions: [...(donnees.actions ?? []), montrer.voir] } : donnees, gestesDuDefaut(carte, defaut, posee, montrer.basculer), TEXTES.carteDeConstat);
      }
      element.dataset.constat = carte.id;
      if (carte.question) element.classList.add('constat-question');
      if (figees) figerLesReponses(element, true);
      // `montrer.voir` date de la création de la carte : la marque dit la vue d'aujourd'hui.
      if (tableau) marquerLaCarteMontree(element, cle === tableau.lien.ouverte());
      return element;
    };
    const suivie: CartePosee = { element: dessiner(), cle, corrections: new Set(correctionsDe(carte.constats)), dessiner };
    posees.push(suivie);
    return suivie.element;
  }

  return {
    lire(constats, dossiers) {
      posees = [];
      const lues = lecture ? lecture.lire(constats) : lireLesCartesDAlias(constats, dossiers, noms);
      const memes = lireLesMemesCas(donnee, lues);
      return {
        cartes: [...(memes ? [{ etat: 'question' as const, carte: { cle: `${prefixe}:meme-reponse`, question: true, creer: () => creerLesMemesCas(memes) } }] : []), ...lues.map((carte) => ({ etat: carte.etat, carte: { cle: `${prefixe}:${carte.id}`, question: carte.question, creer: () => creer(carte) } }))],
        cases: casesDesAlias(lues, noms),
      };
    },
    redessiner(corrections) {
      for (const posee of posees) if (corrections === undefined || corrections.some((id) => posee.corrections.has(id))) dessinerDeNouveau(posee);
    },
    figer(suivantes) {
      if (suivantes === figees) return;
      figees = suivantes;
      for (const posee of posees) dessinerDeNouveau(posee);
    },
  };
}
