/**
 * Les corrections de structure : une carte commune du socle (`creerCarteDeConstat`) par rôle de variable manquante, par rôle et par mode
 * de cran, par correction de mode, par dossier de scopes et par style lié à une variable absente (C96), rangées dans le conteneur de leur
 * catégorie (Variables manquantes, Crans, Modes, Scopes, Textes, Ombres). `./carte.ts` donne les données de chaque carte ; chaque
 * correction est une ligne de son encart, avec sa case. Seules les lignes `cocheeParDefaut` arrivent cochées (un remplacement qui garde le
 * rendu, une liaison de style aux valeurs égales). Le module garde les cases cochées et redessine la carte de chaque case cochée ; il garde
 * aussi celles des cartes d'alias (`monterLesAlias.ts`), qui se dessinent elles-mêmes (`auCochageDesAlias`). Le
 * pied commun (`tokens/cochage.ts`) compte les lignes cochées et envoie leurs identifiants, que le sandbox relit avant d'écrire.
 * « Tout cocher » et « Tout décocher » de chaque catégorie sont rendus ici, et le panneau les pose sous la bande de la section.
 *
 * Une catégorie de plus de `SEUIL_DE_LISTE` cartes les range dans une liste virtuelle (`virtualisation.ts`). Les cases cochées vivent
 * dans un ensemble du module, et « Tout cocher » le lit : une carte hors du DOM compte comme les autres. Une carte créée à son arrivée
 * à l'écran prend ses cases dans cet ensemble.
 *
 * La bascule en tête de carte (P60, `tokens/lienVersLeTableau.ts`) montre dans le tableau les variables des corrections de la carte, ou
 * pour une carte de style les variables que ses constats proposent. Sa désignation se calcule une fois, à la création de la carte, sur les
 * corrections et les constats reçus. La case cochée ne change pas la vue, et la carte montrée se marque sans se redessiner.
 */
import type { CarteDeConstat } from '@ucm-kit/core/referentiel';
import { creerAlerte } from 'ucm-plugin-socle/src/ui/Alerte';
import { creerCheminEnPhrase } from 'ucm-plugin-socle/src/ui/Chemin';
import { marquerLaCarteMontree, type GestesDeCarte } from 'ucm-plugin-socle/src/ui/CarteDeConstat';
import type { Index } from '../../indexation';
import { creerCarteAvecJustification, remplacerLaCarte } from '../ignores';
import type { Constat, Correction } from '../../messages/commun';
import { creerResultat } from 'ucm-plugin-socle/src/ui/Changement';
import { TEXTES } from '../textes';
import { creerLesGestesDeSection } from '../tokens/cochage';
import type { Issue } from '../tokens/designation';
import { designationDesCorrections, designationDuStyle } from '../tokens/designationDesCorrections';
import { ACTION_VOIR, relierUneCarte, type AccesAuTableau } from '../tokens/lienVersLeTableau';
import { creerHoteDeCartes, type CarteDeSection, type HoteDeCartes } from '../virtualisation';
import { ACTIONS_DE_STRUCTURE, carteDeCrans, carteDeModes, carteDeScopes, carteDeStyleLie, carteDeVariablesManquantes, type OptionsDeCorrection } from './carte';
import type { CategorieDeStyle } from './stylesEnDur';
import type { CorrectionsLues } from './lecture';

/** Les catégories dont les corrections se rangent dans un conteneur à elles. */
export type CategorieDeCorrection = 'manquantes' | 'crans' | 'modes' | 'scopes' | 'rangement' | 'alias';

/** Les catégories dont les lignes portent une case : les corrections de structure, et les liaisons de styles (C96) de Textes et Ombres. */
export type CategorieAvecCases = CategorieDeCorrection | CategorieDeStyle;

/** Ce que le sandbox a envoyé : les cartes à cocher et les cartes de style y retrouvent ce qu'elles désignent. */
export interface CorrectionsRecues {
  readonly corrections: readonly Correction[];
  readonly constats: readonly Constat[];
}

const RIEN_DE_RECU: CorrectionsRecues = { corrections: [], constats: [] };

/** Une table bâtie à la première demande. */
function aLaDemande<V>(entrees: () => Iterable<readonly [string, V]>): (ids: readonly string[]) => V[] {
  let table: Map<string, V> | null = null;
  return (ids) => {
    const parId = (table ??= new Map(entrees()));
    return [...new Set(ids.flatMap((id) => parId.get(id) ?? []))];
  };
}

/** Une correction d'alias que la lecture propose avec une case : `monterLesAlias.ts` en dessine la carte. */
export interface CaseDAlias {
  readonly id: string;
  /** Le nom entier de la variable, pour la ligne d'une correction sautée. */
  readonly variable: string;
  readonly cocheeParDefaut: boolean;
}

export interface CorrectionsDeStructure {
  readonly cochees: ReadonlySet<string>;
  /** Range les cases d'une carte d'alias, qui s'est déjà redessinée. */
  cocherLesAlias(ids: readonly string[], cochee: boolean): void;
  /** Vrai quand aucune correction cochée ne change une valeur : le pied le dit. */
  sansEffet(): boolean;
  /** Montre les corrections reçues ; `null` tant que le sandbox n'a pas répondu. Une ligne nouvelle arrive décochée. */
  poser(lecture: CorrectionsLues | null, recues?: CorrectionsRecues, alias?: readonly CaseDAlias[]): void;
  /** Le nombre de lignes de correction que la lecture propose, cochées ou non. */
  nombre(): number;
  /** Les identifiants des lignes cochées, dans l'ordre de la lecture. */
  idsCoches(): readonly string[];
  /** Coche toutes les lignes, ou celles d'une catégorie. */
  toutCocher(categorie?: CategorieAvecCases): void;
  /** Décoche toutes les lignes, ou celles d'une catégorie. */
  toutDecocher(categorie?: CategorieAvecCases): void;
  /**
   * Grise les cases et les gestes de section tant que les lignes affichées sont celles de la révision précédente. Les lignes cochées
   * restent cochées ; une ligne créée plus tard, par la liste virtuelle, naît grisée.
   */
  figer(figees: boolean): void;
  /** « Tout cocher » et « Tout décocher » de chaque catégorie ; l'élément est masqué quand la catégorie n'a aucune ligne. */
  readonly gestes: Readonly<Record<CategorieAvecCases, HTMLElement>>;
  /**
   * L'application est revenue pour ces lignes envoyées : la ligne verte dit ce qui s'est écrit. Elle demande de publier la library
   * quand une des lignes envoyées créait une variable que le sandbox n'a pas sautée, et nomme les créations sautées parce que la
   * variable existait déjà. Une alerte à vérifier nomme les variables créées que l'Historique ne pourra pas annuler.
   */
  appliquee(envoyees: readonly string[], ecrites: number, sautees: readonly { readonly id: string; readonly motif: string }[], sansAnnulation: readonly string[]): void;
}

export interface OptionsDeCorrections {
  readonly ignorer?: (constats: readonly Constat[], justification: string) => void;
  readonly garderUnEcart?: (constat: string) => void;
  readonly garderUnEcartDeJeu?: (constat: string) => void;
  /** « Tout cocher » et « Tout décocher » ont changé ces cases d'alias. */
  readonly auCochageDesAlias?: (ids: readonly string[]) => void;
  /** Là où la ligne verte du résultat se pose ; masqué tant qu'il n'y a rien à dire. */
  readonly element: HTMLElement;
  /** Le conteneur des cartes de chaque catégorie. */
  readonly hotes: Readonly<Record<Exclude<CategorieDeCorrection, 'rangement' | 'alias'>, HTMLElement> & { rangement?: HTMLElement; textes?: HTMLElement; ombres?: HTMLElement }>;
  /** Appelée quand les lignes ou les cases changent : le pied commun se recompte. */
  readonly auChangement: () => void;
  /** Vrai quand la puce Questions du sommaire isole les cartes qui posent une question : aucune correction n'en est une. */
  readonly questionsSeules?: () => boolean;
  /** Absent : aucune carte n'a de bouton vers le tableau. */
  readonly tableau?: AccesAuTableau | null;
}

const CATEGORIES: readonly CategorieAvecCases[] = ['manquantes', 'crans', 'modes', 'scopes', 'rangement', 'alias', 'textes', 'ombres'];
/** Celles dont ce module pose les cartes. */
const CATEGORIES_POSEES = CATEGORIES.filter((categorie): categorie is Exclude<CategorieAvecCases, 'alias'> => categorie !== 'alias');

interface CartePosee {
  element: HTMLElement;
  /** La clé que le lien au tableau reconnaît : `correction:<cle>`, ou `style:<cle>`. */
  readonly cle: string;
  /** Les lignes de la carte : son dessin ne lit que leurs cases. */
  readonly lignes: ReadonlySet<string>;
  readonly dessiner: () => HTMLElement;
}

export function monterLesCorrections({ element, hotes, auChangement, questionsSeules, ignorer, garderUnEcart, garderUnEcartDeJeu, auCochageDesAlias, tableau = null }: OptionsDeCorrections): CorrectionsDeStructure {
  element.hidden = true;
  const resultat = document.createElement('div');
  resultat.hidden = true;
  element.append(resultat);

  let ids: string[] = [];
  /** Les identifiants de chaque catégorie, pour les gestes d'une section. */
  let idsParCategorie: Readonly<Record<CategorieAvecCases, readonly string[]>> = { manquantes: [], crans: [], modes: [], scopes: [], rangement: [], alias: [], textes: [], ombres: [] };
  /** Le nom créé par chaque ligne de variable manquante, pour distinguer les créations des autres lignes. */
  let creations = new Map<string, string>();
  /** La variable que chaque ligne de correction vise, pour nommer celles que l'application saute. */
  let designations = new Map<string, string>();
  /** Les lignes cochées : une ligne qui n'y est pas est décochée, donc toute ligne arrive décochée, relecture comprise. */
  const cochees = new Set<string>();
  /** Les lignes dont la valeur reste la même, une fois écrites. */
  let sansEffet = new Set<string>();
  let figees = false;
  let posees: CartePosee[] = [];
  const listes = Object.fromEntries(CATEGORIES_POSEES.map((categorie) => [categorie, creerHoteDeCartes(hotes[categorie] ?? element, questionsSeules)])) as Record<Exclude<CategorieAvecCases, 'alias'>, HoteDeCartes>;
  const gestes = Object.fromEntries(CATEGORIES.map((categorie) => {
    const deLaCategorie = creerLesGestesDeSection(() => cocherLes(idsParCategorie[categorie], true), () => cocherLes(idsParCategorie[categorie], false));
    deLaCategorie.hidden = true;
    return [categorie, deLaCategorie];
  })) as Record<CategorieAvecCases, HTMLElement>;

  const options = (): OptionsDeCorrection => ({ cochees, inactif: figees });

  tableau?.lien.surChangement(() => {
    const ouverte = tableau.lien.ouverte();
    for (const posee of posees) marquerLaCarteMontree(posee.element, posee.cle === ouverte);
  });

  function redessiner(cartes: readonly CartePosee[]): void {
    for (const posee of cartes) posee.element = remplacerLaCarte(posee.element, posee.dessiner());
  }

  function accorderLesGestes(): void {
    for (const categorie of CATEGORIES) for (const bouton of Array.from(gestes[categorie].querySelectorAll<HTMLButtonElement>('button'))) bouton.disabled = figees;
  }

  function rangerLesCases(lignes: readonly string[], coche: boolean): void {
    for (const id of lignes) {
      if (coche) cochees.add(id);
      else cochees.delete(id);
    }
  }

  /** Coche ou décoche ces lignes, redessine leurs cartes, puis prévient le pied commun. */
  function cocherLes(lignes: readonly string[], coche: boolean): void {
    rangerLesCases(lignes, coche);
    redessiner(posees.filter(({ lignes: deLaCarte }) => lignes.some((id) => deLaCarte.has(id))));
    const deLaCategorie = new Set(idsParCategorie.alias);
    const alias = lignes.filter((id) => deLaCategorie.has(id));
    if (alias.length > 0) auCochageDesAlias?.(alias);
    auChangement();
  }

  /** Une carte dessinée d'après ce qui est coché maintenant ; ses cases cochent les lignes de la carte. */
  function suivre(cle: string, designer: (index: Index) => Issue, lignes: readonly { readonly id: string; readonly groupe?: string }[], donnees: () => CarteDeConstat, constats: readonly Constat[] = [], jeu?: true, dossier?: Constat): HTMLElement {
    const deLaCarte = lignes.map(({ id }) => id);
    const montrer = relierUneCarte(tableau, cle, designer);
    const gestesDeLaCarte: GestesDeCarte = {
      ligneCochee: (id, coche) => cocherLes(lignes.filter(ligne => (ligne.groupe ?? ligne.id) === id).map(ligne => ligne.id), coche),
      toutesCochees: (coche) => cocherLes(deLaCarte, coche),
      action(id) {
        if (id === ACTION_VOIR) montrer.basculer();
        else if (id === ACTIONS_DE_STRUCTURE.garderUnEcart && !figees) {
          if (dossier) garderUnEcart?.(dossier.id);
          // Les lignes d'une carte de jeu sont les corrections d'un même constat : le sandbox range tous ses modes sur l'une d'elles.
          if (jeu && lignes[0]) garderUnEcartDeJeu?.(lignes[0].id);
        }
      },
    };
    const dessiner = (): HTMLElement => {
      const carte = donnees();
      const avecIgnorer = constats.length && ignorer ? [...(carte.actions ?? []), { id: 'ignorer', libelle: TEXTES.aFaireDuComposant.ignorer, inactive: figees }] : carte.actions;
      const actions = montrer.voir ? [...(avecIgnorer ?? []), montrer.voir] : avecIgnorer;
      const element = creerCarteAvecJustification({ ...carte, actions }, gestesDeLaCarte, (texte) => ignorer?.(constats, texte));
      if (carte.tete.gabarit === 'question') element.classList.add('constat-question');
      // `montrer.voir` date de la création de la carte : la marque dit la vue d'aujourd'hui.
      if (tableau) marquerLaCarteMontree(element, cle === tableau.lien.ouverte());
      return element;
    };
    const posee: CartePosee = { element: dessiner(), cle, lignes: new Set(deLaCarte), dessiner };
    posees.push(posee);
    return posee.element;
  }

  return {
    cochees,
    cocherLesAlias(lignes, cochee) {
      rangerLesCases(lignes, cochee);
      auChangement();
    },
    sansEffet: () => cochees.size > 0 && [...cochees].every((id) => sansEffet.has(id)),
    poser(lecture, recues = RIEN_DE_RECU, alias = []) {
      const correctionsDe = aLaDemande(() => recues.corrections.map((correction) => [correction.id, correction] as const));
      const constatsDe = aLaDemande(() => recues.constats.flatMap((constat) => [constat, constat.correction, ...(constat.corrections ?? [])]
        .flatMap((porteur) => (porteur ? [[porteur.id, constat] as const] : []))));
      const precedents = new Set(ids);
      const variables = lecture?.variables ?? [];
      const crans = lecture?.crans ?? [];
      const modes = lecture?.modes ?? [];
      const scopes = lecture?.scopes ?? [];
      const styles = lecture?.styles ?? [];
      const stylesDe = (categorie: CategorieDeStyle) => styles.filter((carte) => carte.categorie === categorie);
      const idsDe = (cartes: readonly { readonly lignes: readonly { readonly id: string }[] }[]): string[] => cartes.flatMap((carte) => carte.lignes.map(({ id }) => id));
      idsParCategorie = { manquantes: [...idsDe(variables), ...idsDe(modes.filter(({ groupe }) => groupe === 'manquantes'))], crans: [...idsDe(crans), ...idsDe(modes.filter(({ groupe }) => groupe === 'crans'))], modes: idsDe(modes.filter(({ groupe }) => !groupe)), scopes: idsDe(scopes), rangement: idsDe(modes.filter(({ groupe }) => groupe === 'rangement')), alias: alias.map(({ id }) => id), textes: [...idsDe(stylesDe('textes')), ...idsDe(modes.filter(({ groupe }) => groupe === 'textes'))], ombres: idsDe(stylesDe('ombres')) };
      ids = CATEGORIES.flatMap((categorie) => idsParCategorie[categorie]);
      for (const carte of modes) {
        for (const ligne of carte.lignes) {
          if (carte.cocheeParDefaut && !precedents.has(ligne.id)) cochees.add(ligne.id);
        }
      }
      for (const { id, cocheeParDefaut } of alias) if (cocheeParDefaut && !precedents.has(id)) cochees.add(id);
      sansEffet = new Set([
        ...alias.map(({ id }) => id),
        ...idsDe(modes.filter((carte) => carte.cocheeParDefaut && carte.retraitDEspace === undefined)),
        ...styles.flatMap((carte) => carte.lignes.flatMap(({ id, cocheeParDefaut }) => (cocheeParDefaut ? [id] : []))),
      ]);
      for (const carte of styles) {
        for (const ligne of carte.lignes) if (ligne.cocheeParDefaut && !precedents.has(ligne.id)) cochees.add(ligne.id);
      }
      creations = new Map(variables.flatMap((carte) => carte.lignes.map((ligne) => [ligne.id, ligne.nom] as const)));
      // Une question s'écrit sans case : ses lignes prennent le nom de leur constat.
      const sansCase = recues.constats.flatMap(({ correction, corrections, faits }) => {
        const nom = faits.variable ?? faits.style;
        return typeof nom === 'string' ? [correction, ...(corrections ?? [])].flatMap((ecrite) => (ecrite ? [[ecrite.id, nom] as const] : [])) : [];
      });
      designations = new Map([
        ...sansCase,
        ...creations,
        ...crans.flatMap((carte) => carte.lignes.map((ligne) => [ligne.id, ligne.variable] as const)),
        ...modes.flatMap((carte) => carte.lignes.map((ligne) => [ligne.id, carte.variable] as const)),
        ...alias.map(({ id, variable }) => [id, variable] as const),
        ...scopes.flatMap((carte) => carte.lignes.map((ligne) => [ligne.id, ligne.avant] as const)),
        ...styles.flatMap((carte) => carte.lignes.map((ligne) => [ligne.id, carte.style] as const)),
      ]);
      posees = [];
      for (const id of [...cochees]) if (!ids.includes(id)) cochees.delete(id);
      /** La clé d'une carte et sa désignation. Une carte de style a aussi des champs sans ligne, sous l'identifiant de leur constat. */
      const relier = ({ sorte, cle, lignes, champs = [] }: { readonly sorte: string; readonly cle: string; readonly lignes: readonly { readonly id: string }[]; readonly champs?: readonly { readonly id: string }[] }) => {
        const style = sorte === 'styles';
        const ids = [...champs, ...lignes].map(({ id }) => id);
        return {
          cle: `${style ? 'style' : 'correction'}:${cle}`,
          designer: (index: Index): Issue => (style ? designationDuStyle(constatsDe(ids), index) : designationDesCorrections(correctionsDe(ids), index)),
        };
      };
      const cartes = <Carte extends { readonly sorte: string; readonly champs?: readonly { readonly id: string }[]; readonly cle: string; readonly lignes: readonly { readonly id: string }[]; readonly constats?: readonly Constat[]; readonly jeu?: true; readonly dossierDePaire?: Constat }>(liste: readonly Carte[], donnees: (carte: Carte, avec: OptionsDeCorrection) => CarteDeConstat): CarteDeSection[] =>
        liste.map((carte) => ({
          cle: carte.cle,
          creer: () => {
            const { cle, designer } = relier(carte);
            return suivre(cle, designer, carte.lignes, () => donnees(carte, options()), carte.constats, carte.jeu, carte.dossierDePaire);
          },
        }));
      listes.manquantes.poser([...cartes(variables, carteDeVariablesManquantes), ...cartes(modes.filter(({ groupe }) => groupe === 'manquantes'), carteDeModes)], true);
      listes.crans.poser([...cartes(crans, carteDeCrans), ...cartes(modes.filter(({ groupe }) => groupe === 'crans'), carteDeModes)], true);
      listes.modes.poser(cartes(modes.filter(({ groupe }) => !groupe), carteDeModes), true);
      listes.rangement.poser(cartes(modes.filter(({ groupe }) => groupe === 'rangement'), carteDeModes), true);
      listes.scopes.poser(cartes(scopes, carteDeScopes), true);
      listes.textes.poser([...cartes(stylesDe('textes'), carteDeStyleLie), ...cartes(modes.filter(({ groupe }) => groupe === 'textes'), carteDeModes)], true);
      listes.ombres.poser(cartes(stylesDe('ombres'), carteDeStyleLie), true);
      for (const categorie of CATEGORIES) gestes[categorie].hidden = idsParCategorie[categorie].length === 0;
      element.hidden = ids.length === 0 && resultat.hidden;
      auChangement();
    },
    nombre: () => ids.length,
    idsCoches: () => ids.filter((id) => cochees.has(id)),
    toutCocher: (categorie) => cocherLes(categorie ? idsParCategorie[categorie] : ids, true),
    toutDecocher: (categorie) => cocherLes(categorie ? idsParCategorie[categorie] : ids, false),
    figer(suivantes) {
      if (suivantes === figees) return;
      figees = suivantes;
      redessiner(posees);
      accorderLesGestes();
    },
    gestes,
    appliquee(envoyees, ecrites, sautees, sansAnnulation) {
      const sautee = new Set(sautees.map(({ id }) => id));
      const texte = document.createDocumentFragment();
      texte.append(TEXTES.ecrites(ecrites, sautees.length));
      const suites: HTMLElement[] = [];
      // Chaque motif de saut a sa phrase (E-24) : celle d'une ligne que l'écran connaît cite sa variable, les autres la disent une fois.
      const dits = new Set<string>();
      for (const { id, motif } of sautees) {
        const nom = designations.get(id);
        const phrase = TEXTES.motifDeSaut[motif];
        if (phrase === undefined) continue;
        if (nom !== undefined) suites.push(suiteDuResultat(creerCheminEnPhrase(nom), ' ', phrase));
        else if (!dits.has(motif)) {
          dits.add(motif);
          suites.push(suiteDuResultat(phrase));
        }
      }
      if (envoyees.some((id) => creations.has(id) && !sautee.has(id))) suites.push(suiteDuResultat(TEXTES.publierLaLibrary));
      texte.append(...suites);
      resultat.replaceChildren(creerResultat(texte));
      if (sansAnnulation.length > 0) resultat.append(avertissementSansAnnulation(sansAnnulation));
      resultat.hidden = false;
      element.hidden = false;
    },
  };
}

/** L'alerte des créations que l'Historique ne pourra pas annuler : les noms, sans bouton. */
function avertissementSansAnnulation(noms: readonly string[]): HTMLElement {
  const T = TEXTES.sansAnnulation;
  const liste = document.createElement('div');
  noms.forEach((nom, rang) => {
    if (rang > 0) liste.append(document.createElement('br'));
    liste.append(creerCheminEnPhrase(nom));
  });
  return creerAlerte('verifier', { titre: T.titre, texte: liste, meta: T.suite });
}

/** Une phrase sous la ligne verte du résultat, en gris. */
function suiteDuResultat(...contenu: (string | Node)[]): HTMLElement {
  const suite = document.createElement('span');
  suite.className = 'resultat-suite';
  suite.append(...contenu);
  return suite;
}
