/**
 * Les cartes d'alias d'un fichier en structure libre (P58, étape 11), sans DOM. Le kit range les constats en défauts (`rangerLesAlias`) ; ce
 * fichier donne à chaque défaut son titre, ses variables, ses réponses et ce que chaque réponse écrit. Une carte porte un défaut
 * (`carteDeDefaut`), ou plusieurs défauts du même composant (`carteDuComposant`).
 *
 * Une réponse s'écrit par Valider. Une correction qui ne change rien à l'écran porte des cases, qu'Appliquer écrit : une ligne par variable,
 * dont l'identifiant retrouve son constat et ses modes. La colonne de droite suit la réponse choisie, ou la première avant tout choix.
 */
import {
  CONTRASTE_LISIBLE, aliasCocheParDefaut, cheminDeLAlias, enListe, lireLesCiblesDAlias, lireLesContrastes, lireLesModesDAlias, lireLesRendus, lireLesValeursParMode, rangDuComposant, rangerLesAlias,
  type CarteDAlias, type DefautDAlias, type DossierDeComposants, type LigneDeContraste,
} from '@ucm-kit/core/controles';
import {
  morceauMention, morceauTexte,
  type ActionDeCarte, type CarteDeComposant, type CarteDeConstat, type EncartDObjets, type LigneDObjet, type Mention, type Morceau, type ValeurDeLigne,
} from '@ucm-kit/core/referentiel';
import type { Constat } from '../../messages/commun';
import { TEXTES } from '../textes';
import { TEXTES_ALIAS as T } from '../textes/alias';
import { variableDuNom } from './carte';
import type { Noms } from './lecture';

/** Ce que Valider ou Garder demande au sandbox. */
export type GesteDAlias =
  | { readonly sorte: 'ecrire'; readonly ids: readonly string[]; readonly garder: readonly string[] }
  | { readonly sorte: 'garder'; readonly constats: readonly string[] }
  | { readonly sorte: 'choisir'; readonly constat: string; readonly choix: string; readonly modes?: readonly string[] }
  | { readonly sorte: 'dossier'; readonly constat: string; readonly choix: 'voulu' | 'signaler' };

type Effet = 'apres' | 'partielle' | 'garder' | `cible:${string}`;

export interface ReponseDAlias {
  readonly id: string;
  readonly texte: readonly Morceau[];
  readonly geste: GesteDAlias;
  readonly effet?: Effet;
  /** L'en-tête de la colonne de droite quand la carte montre cette réponse : le résultat, « Relié à Theme ». */
  readonly titreApres?: string;
  readonly toujoursVisible?: boolean;
  readonly apercu?: import('@ucm-kit/core/referentiel').ApercuDeReponse;
}

export interface DefautLu {
  readonly id: string;
  readonly etat: DefautDAlias['etat'];
  readonly constats: readonly Constat[];
  readonly titre: string;
  readonly description: string;
  readonly reponses: readonly ReponseDAlias[];
  /** Le bouton d'un défaut sans réponse à choisir. */
  readonly garder?: { readonly libelle: string; readonly nomAccessible: string; readonly geste: GesteDAlias };
  readonly note?: string;
  readonly complement?: CarteDeConstat['complement'];
  /** Les lignes selon l'effet montré. */
  readonly lignes: (effet: Effet) => readonly LigneDObjet[];
  readonly effetParDefaut: Effet;
}

export interface CarteLue {
  readonly id: string;
  /** Vrai dès qu'un défaut pose une question. */
  readonly question: boolean;
  readonly etat: DefautDAlias['etat'];
  readonly constats: readonly Constat[];
  readonly composant?: CarteDAlias['composant'];
  readonly ou: readonly Mention[];
  readonly defauts: readonly DefautLu[];
}

/** Ce que l'écran sait au moment du dessin. */
export interface EtatDesCartes {
  readonly cochees: ReadonlySet<string>;
  /** Les cartes sont celles de la lecture précédente : aucun geste n'écrit. */
  readonly inactif: boolean;
  /** La réponse choisie, par défaut. */
  readonly choisies: ReadonlyMap<string, string>;
  readonly decochees?: ReadonlySet<string>;
}

export const ACTION_CHOISIR_LA_LIGNE = 'choisir-la-ligne:';
export const ACTIONS_D_ALIAS = { valider: 'valider', garder: 'garder' } as const;
/** Les lignes et les réponses montrées avant « Voir les N autres ». */
const LIGNES_VISIBLES = 3;
const REPONSES_VISIBLES = 4;

const fait = (constat: Constat, cle: string): string => String(constat.faits[cle] ?? '');
const lignesDuFait = (constat: Constat, cle: string): string[] => fait(constat, cle).split('\n').filter((nom) => nom !== '');
const modesDe = lireLesModesDAlias;
const uniques = <V>(valeurs: readonly V[]): V[] => [...new Set(valeurs)];
const feuille = (chemin: string): string => chemin.split('/').at(-1) ?? chemin;
const COULEUR = /^#(?:[0-9A-F]{6}|[0-9A-F]{8})$/i;
const estUneCouleur = (constat: Constat): boolean => constat.faits.sorte === 'couleur' || COULEUR.test(fait(constat, 'apercu'));
const idsDesCorrections = (constats: readonly Constat[]): string[] => constats.flatMap(({ corrections }) => (corrections ?? []).map(({ id }) => id));
const nomEntier = (constat: Constat): string => `${fait(constat, 'collection')}/${cheminDeLAlias(constat)}`;

// ---------- Les noms courts ----------

interface NomsCourts {
  readonly ou: readonly Mention[];
  /** Le nom d'une variable sous le lieu que la carte dit déjà. */
  readonly court: (nom: string) => string;
}

const mentionDuChemin = (chemin: string): Mention => variableDuNom(chemin, { horsUcm: true });

/** La plus longue suite de segments que ces chemins ont en tête, ou en queue. */
function communs(chemins: readonly (readonly string[])[], enQueue = false): number {
  const lire = (chemin: readonly string[], rang: number): string | undefined => (enQueue ? chemin.at(-1 - rang) : chemin[rang])?.toLowerCase();
  let nombre = 0;
  while (chemins.every((chemin) => nombre < chemin.length && lire(chemin, nombre) === lire(chemins[0], nombre))) nombre += 1;
  return nombre;
}

/** Les noms sous le composant ; quand ces variables viennent de plusieurs dossiers, la partie qui les distingue précède le nom. Un nom d'un autre dossier passe par `ailleurs`. */
function nomsDuComposant(constats: readonly Constat[], dossiers: readonly DossierDeComposants[], ailleurs: NomsCourts['court'] = (nom) => nom): NomsCourts {
  const racines = uniques(constats.map((constat) => {
    const chemin = cheminDeLAlias(constat);
    const rang = rangDuComposant(dossiers, fait(constat, 'collection'), chemin, constat.faits.genre === 'dossier-hors-regle') ?? 0;
    return [fait(constat, 'collection'), ...chemin.split('/').slice(0, rang + 1)].join('/');
  }));
  const segments = racines.map((racine) => racine.split('/'));
  const [tete, queue] = [communs(segments), communs(segments, true)];
  const collections = uniques(constats.map((constat) => fait(constat, 'collection')));
  return {
    ou: racines.length === 1 ? [mentionDuChemin(racines[0])] : [...(collections.length === 1 ? [mentionDuChemin(collections[0])] : []), mentionDuChemin(segments[0].at(-1)!)],
    court(nom) {
      const rang = racines.findIndex((racine) => nom.startsWith(`${racine}/`));
      if (rang < 0) return ailleurs(nom);
      const suite = nom.slice(racines[rang].length + 1);
      return racines.length === 1 ? suite : [...segments[rang].slice(tete, segments[rang].length - queue), suite].join('/');
    },
  };
}

/** Les noms sous le dossier que toutes les variables partagent. */
function nomsDuDossier(constats: readonly Constat[]): NomsCourts {
  const chemins = constats.map((constat) => nomEntier(constat).split('/').slice(0, constat.faits.genre === 'dossier-hors-regle' ? undefined : -1));
  const racine = chemins[0].slice(0, communs(chemins)).join('/');
  return { ou: racine === '' ? [] : [mentionDuChemin(racine)], court: (nom) => (racine !== '' && nom.startsWith(`${racine}/`) ? nom.slice(racine.length + 1) : nom) };
}

// ---------- Les lignes ----------

const valeurDeLigne = (valeur: string): ValeurDeLigne => (COULEUR.test(valeur) ? { couleur: valeur } : { texte: valeur.replace(/^(-?\d+)\.(\d+)$/, '$1,$2') });

function modesAffiches(constat: Constat, modes: readonly string[]): string[] {
  if (constat.faits.nombreDeModesDeLaCollection !== 1) return [...modes];
  const unique = fait(constat, 'ordreDesModes') || modesDe(constat, 'modes')[0] || modesDe(constat, 'modesAilleurs')[0] || '';
  return unique === '' ? [] : modes.filter(mode => mode !== unique).map(mode => mode.startsWith(`${unique}, `) ? mode.slice(unique.length + 2) : mode);
}

function ligneDeVariable(constat: Constat, court: NomsCourts['court'], id: string, modes: readonly string[], valeurs: Pick<LigneDObjet, 'avant' | 'apres'>, cible?: string): LigneDObjet {
  const nom = court(nomEntier(constat));
  const detail = [T.modes(modesAffiches(constat, modes)), ...(cible === undefined ? [] : [T.vers(cible)])].filter((partie) => partie !== '').join(' ');
  return { id, nom: [morceauMention(mentionDuChemin(nom))], nomAccessible: detail === '' ? nom : `${nom}, ${detail}`, ...(detail === '' ? {} : { detail }), ...valeurs };
}

/** Les modes où la variable est en écart. */
function modesDuConstat(constat: Constat): string[] {
  const corriges = (constat.corrections ?? []).map(({ aRelire, cible }) => aRelire.axes?.mode ?? cible.mode ?? '');
  return corriges.length > 0 ? uniques(corriges) : [...modesDe(constat, 'modes'), ...modesDe(constat, 'modesAilleurs')];
}

const apercuDe = (constat: Constat): Pick<LigneDObjet, 'avant'> => (typeof constat.faits.apercu === 'string' ? { avant: valeurDeLigne(constat.faits.apercu) } : {});

function raisonDeLAbsence(constat: Constat, court: (nom: string) => string = nom => nom): string {
  if (constat.faits.sansCandidate === 'lecture-partielle') return T.corriger.lecturePartielle(lireLesCiblesDAlias(constat));
  if (constat.faits.sansCandidate !== 'ecartee') return '';
  const causes = JSON.parse(fait(constat, 'causesEcartees') || '[]') as {variable: string; cause: string}[];
  if (causes.length) return causes.map(c => c.cause === 'boucle' ? T.corriger.boucle(court(c.variable)) : c.cause === 'saisie-aussi' ? T.corriger.saisieAussi(court(c.variable)) : T.corriger.ecartee).join(' ');
  const noms = lignesDuFait(constat, 'variablesEcartees');
  return noms.length > 0 ? T.corriger.ecartees(noms.map(court)) : T.corriger.ecartee;
}

/** Une ligne par variable, sa valeur d'aujourd'hui, et la variable proposée quand le titre ne la dit pas. */
const idDeLigne = (constat: Constat, rang: number): string => rang === 0 ? constat.id : `${constat.id}\nvaleur:${rang}`;
export const constatDeLaLigne = (id: string): string => id.split('\nvaleur:')[0];
const rangDeLaLigne = (id: string): number => Number(id.split('\nvaleur:')[1] ?? 0);

export function modesDeLaLigne(defaut: DefautLu, id: string): readonly string[] {
  const constat = defaut.constats.find(c => c.id === constatDeLaLigne(id));
  const rang = rangDeLaLigne(id);
  return constat ? lireLesValeursParMode(constat)[rang]?.modes ?? modesDuConstat(constat) : [];
}

/** Les corrections de la seule valeur que la ligne montre. Sans détail de modes, toutes celles du constat. */
export function correctionsDeLaLigne(defaut: DefautLu, id: string): readonly string[] {
  const constat = defaut.constats.find(c => c.id === constatDeLaLigne(id));
  if (!constat) return [];
  const rang = rangDeLaLigne(id);
  const valeur = lireLesValeursParMode(constat)[rang];
  return (constat.corrections ?? []).filter(c => !valeur || valeur.modes.includes(c.aRelire.axes?.mode ?? c.cible.mode ?? '')).map(c => c.id);
}

function lignesSimples(constats: readonly Constat[], court: NomsCourts['court'], noms: Noms): LigneDObjet[] {
  return constats.flatMap((constat) => {
    const valeurs = lireLesValeursParMode(constat);
    const groupes = valeurs.length > 0 ? valeurs : [{ modes: modesDuConstat(constat), valeur: fait(constat, 'apercu') }];
    return groupes.map(({ modes, valeur }, rang) => {
      const corrections = (constat.corrections ?? []).filter(c => modes.includes(c.aRelire.axes?.mode ?? c.cible.mode ?? ''));
      const cibles = uniques(corrections.map(({ apres }) => (apres.cle ? noms.nom(apres.cle) : null) ?? apres.nom));
      const ligne = ligneDeVariable(constat, court, idDeLigne(constat, rang), modes, valeur === '' ? {} : { avant: valeurDeLigne(valeur) }, cibles.length === 1 ? cibles[0] : undefined);
      const raison = raisonDeLAbsence(constat, court) || (constat.faits.parDossierDeMode === 'oui' ? T.correction.raisonDecochee : constat.faits.sansVoisineEnRegle === 'oui' ? T.correction.decocheesSansVoisine(1, enListe(lireLesCiblesDAlias(constat))) : '');
      return raison === '' ? ligne : { ...ligne, raison };
    });
  });
}

/** Une ligne par variable et par valeur qui change. */
function lignesDesRendus(constats: readonly Constat[], court: NomsCourts['court'], effet: Effet, noms: Noms): LigneDObjet[] {
  return constats.flatMap((constat) => {
    const rendus = Object.values(lireLesRendus(constat)).flat().map((rendu) => (effet === 'partielle' ? { ...rendu, apres: rendu.partielle ?? rendu.apres } : rendu));
    const changes = rendus.filter(({ avant, apres }) => avant !== apres);
    const parValeurs = new Map<string, typeof rendus[number][]>();
    for (const rendu of changes.length > 0 ? changes : rendus) {
      const cle = JSON.stringify([rendu.avant, rendu.apres]);
      parValeurs.set(cle, [...(parValeurs.get(cle) ?? []), rendu]);
    }
    if (parValeurs.size === 0) return [ligneDeVariable(constat, court, constat.id, modesDuConstat(constat), apercuDe(constat))];
    return [...parValeurs.values()].map((groupe, rang) => ligneDeVariable(constat, court, rang === 0 ? constat.id : `${constat.id}:${rang}`, uniques(groupe.map(({ mode }) => mode)),
      { avant: valeurDeLigne(groupe[0].avant), ...(effet === 'garder' ? {} : { apres: valeurDeLigne(groupe[0].apres) }) }, enListe(uniques((constat.corrections ?? []).filter(c => groupe.some(r => { const mode = c.aRelire.axes?.mode ?? c.cible.mode; return mode !== undefined && (r.mode === mode || r.mode.startsWith(`${mode}, `)); })).map(c => (c.apres.cle ? noms.nom(c.apres.cle) : null) ?? c.apres.nom)))));
  });
}

const RANG_DU_CONTRASTE: Readonly<Record<LigneDeContraste['etat'], number>> = { perte: 0, gain: 1, illisible: 2 };

/** Une ligne par paire de couleurs et par contraste : le texte posé sur son fond, avant et après. */
function lignesDesContrastes(constats: readonly Constat[], nommer: (cle: string) => string, effet: Effet): LigneDObjet[] {
  const lignes = lireLesContrastes(constats[0]).flatMap((paire) => {
    const groupes = new Map<string, { etat: LigneDeContraste['etat']; ligne: LigneDeContraste; apres: LigneDeContraste['apres']; modes: string[] }>();
    for (const ligne of paire.lignes) {
      const apres = effet === 'partielle' ? ligne.partielle ?? ligne.apres : ligne.apres;
      if (effet === 'garder' || ligne.avant.contraste === apres.contraste) continue;
      const cle = JSON.stringify([ligne.etat, ligne.avant, apres]);
      const groupe = groupes.get(cle);
      if (groupe) groupe.modes.push(ligne.mode); else groupes.set(cle, { etat: ligne.etat, ligne, apres, modes: [ligne.mode] });
    }
    const [encre, fond] = [nommer(paire.encre), nommer(paire.fond)];
    const exemple = (vue: LigneDeContraste['apres']): ValeurDeLigne => paire.sensConnu ? { exemple: { encre: vue.encre, fond: vue.fond, contraste: T.contraste(vue.contraste) } } : { paire: { couleurs: [vue.encre, vue.fond], contraste: T.contraste(vue.contraste) } };
    return [...groupes.values()].map(({ etat, ligne, apres, modes }, rang) => ({
      etat,
      ligne: {
        id: `${paire.encre}|${paire.fond}|${rang}`, nom: [morceauTexte(encre), morceauTexte(paire.sensConnu ? T.sur : T.et), morceauTexte(fond)], nomAccessible: `${encre}${paire.sensConnu ? T.sur : T.et}${fond}`, detail: T.modes(modesAffiches(constats[0], uniques(modes))),
        avant: exemple(ligne.avant), ...(effet === 'garder' ? {} : { apres: exemple(apres) }),
      } satisfies LigneDObjet,
    }));
  });
  // Une ligne que la réponse montrée ne change pas passe après les autres.
  const inchangee = ({ avant, apres }: LigneDObjet): number => (apres !== undefined && JSON.stringify(avant) === JSON.stringify(apres) ? 1 : 0);
  return lignes.sort((a, b) => inchangee(a.ligne) - inchangee(b.ligne) || RANG_DU_CONTRASTE[a.etat] - RANG_DU_CONTRASTE[b.etat]).map(({ ligne }) => ligne);
}

// ---------- Les défauts ----------

interface Lieu { readonly court: NomsCourts['court']; readonly noms: Noms }
type Ecrit = Pick<DefautLu, 'titre' | 'description'>;

/** Le dossier que les liens devraient citer, et celui qu'ils citent. `null` quand les variables n'ont pas la même réponse. */
function dossiersDuLien(constats: readonly Constat[]): { groupe: string | null; autre: string | null } {
  if (constats[0].faits.genre === 'alias-entre-groupes') return { groupe: fait(constats[0], 'groupe'), autre: fait(constats[0], 'autreGroupe') };
  const seul = (valeurs: readonly string[]): string | null => (uniques(valeurs).length === 1 ? valeurs[0] : null);
  return {
    groupe: seul(constats.flatMap((constat) => fait(constat, 'dossiersAttendus').split('\n'))),
    autre: seul(constats.flatMap((constat) => fait(constat, 'citations').split('\n').map((citation) => citation.split('\t')[1] ?? ''))),
  };
}

const estUnLienDeMode = (constat: Constat): boolean => constat.faits.genre !== 'alias-attendu';

function titreDesLiens(constats: readonly Constat[]): string {
  const nombre = constats.length;
  const couleur = constats.every(estUneCouleur);
  const { groupe, autre } = dossiersDuLien(constats);
  if (constats[0].faits.genre === 'alias-entre-groupes') return T.groupes.titre(nombre, couleur, groupe!, autre!);
  return autre === null ? T.groupes.titreDesModes(nombre, couleur) : T.groupes.titreDuMode(nombre, couleur, autre, uniques(constats.flatMap((constat) => modesDe(constat, 'modes'))));
}

/** Ce qu'un `alias-attendu` a aujourd'hui dans les modes jugés. */
function ecartsDe(constats: readonly Constat[]): { saisis: string[]; ailleurs: string[]; citees: string[]; cibles: string[] } {
  return {
    saisis: uniques(constats.flatMap((constat) => modesDe(constat, 'modes'))), ailleurs: uniques(constats.flatMap((constat) => modesDe(constat, 'modesAilleurs'))),
    citees: uniques(constats.flatMap((constat) => lignesDuFait(constat, 'collectionsCitees'))), cibles: uniques(constats.flatMap(lireLesCiblesDAlias)),
  };
}

function lireUneCorrection(constats: readonly Constat[]): Ecrit & Pick<DefautLu, 'note'> {
  const couleur = constats.every(estUneCouleur);
  const vers = uniques(constats.flatMap((constat) => {
    if (constat.faits.genre === 'alias-attendu') return lireLesCiblesDAlias(constat).filter((cible) => (constat.corrections ?? []).some(({ apres }) => apres.collection === cible)).map(T.correction.vers);
    const { groupe } = dossiersDuLien([constat]);
    return [groupe === null ? T.correction.versSonMode : T.correction.vers(groupe)];
  }));
  const parDossier = constats.filter(({ faits }) => faits.parDossierDeMode === 'oui');
  const sansVoisine = constats.filter((constat) => constat.faits.sansVoisineEnRegle === 'oui' && !parDossier.includes(constat));
  const dossiers = uniques(parDossier.flatMap((constat) => {
    const lus = JSON.parse(fait(constat, 'dossiersDesCandidats') || '[]') as { cible: string; dossier: string }[];
    return lus.filter(({ cible, dossier }) => (constat.corrections ?? []).some(({ apres }) => apres.nom.startsWith(`${cible}/${dossier}/`))).map(({ dossier }) => feuille(dossier));
  }));
  // Quand toutes les lignes arrivent décochées, la même phrase dit pourquoi.
  const note = [
    ...(parDossier.length === 0 ? [] : [T.correction.decocheesParDossier(parDossier.length, dossiers.length === 1 ? dossiers[0] : null)]),
    ...(sansVoisine.length === 0 ? [] : [T.correction.decocheesSansVoisine(sansVoisine.length, enListe(uniques(sansVoisine.flatMap(lireLesCiblesDAlias))))]),
  ].join(' ');
  return { titre: T.correction.titre(constats.length, couleur, vers), description: T.correction.identique(constats.length, couleur), ...(note === '' ? {} : { note }) };
}

/** Un défaut qui se règle dans Figma, ou que le designer garde. */
function lireCeQuiSeCorrige(constats: readonly Constat[], { court }: Lieu): Ecrit & { readonly garder: string } {
  const [premier] = constats;
  const nombre = constats.length;
  const couleur = constats.every(estUneCouleur);
  if (estUnLienDeMode(premier)) {
    const { groupe, autre } = dossiersDuLien(constats);
    return {
      titre: titreDesLiens(constats), description: T.corriger.sansJumelle(nombre, groupe ?? T.groupes.leDossierDuMode, autre ?? T.groupes.unAutreMode),
      garder: autre === null ? T.garderLeLien(nombre) : T.garderLeLienVers(nombre, autre),
    };
  }
  const { saisis, ailleurs, citees, cibles } = ecartsDe(constats);
  const lien = ailleurs.length > 0;
  const garder = lien ? T.garderLeLien(nombre) : T.garderLaValeur(nombre);
  if (typeof premier.faits.sansListe === 'number') return { titre: T.corriger.memeValeur(premier.faits.sansListe, feuille(court(nomEntier(premier))), couleur), description: T.corriger.choisirDansFigma(cibles, lien), garder };
  if (lien) return { titre: saisis.length > 0 || citees.length === 0 ? T.corriger.sansLien(nombre, couleur, cibles) : T.corriger.lieesA(nombre, couleur, citees), description: T.corriger.pasTrouvee(nombre, cibles), garder };
  const absence = constats.find(c => c.faits.sansCandidate === 'lecture-partielle') ?? constats.find(c => c.faits.sansCandidate === 'ecartee');
  const raisons = uniques(constats.map(c => raisonDeLAbsence(c, court)));
  const description = raisons.length > 1 ? T.corriger.creerOuGarder : absence ? raisonDeLAbsence(absence, court) : T.corriger.creerLesCouleurs(nombre);
  if (couleur) return { titre: T.corriger.absentes(nombre, cibles), description, garder };
  return { titre: T.corriger.sansLien(nombre, false, cibles), description: T.corriger.creerPourLesModes(nombre, cibles, Math.max(...constats.map((constat) => modesDe(constat, 'modes').length))), garder };
}

const BLANC = '#FFFFFF';

/** Les mots d'une question dont la correction change l'écran : le défaut, le geste qui relie, celui qui garde, et le nom de ce qu'on relie. */
function lireLeChangement(constats: readonly Constat[]): Ecrit & { readonly relier: string; readonly garder: string; readonly cible: string; readonly resultat: string; readonly titreFixe?: true } {
  const nombre = constats.length;
  const couleur = constats.every(estUneCouleur);
  if (estUnLienDeMode(constats[0])) {
    const { groupe, autre } = dossiersDuLien(constats);
    return {
      titre: titreDesLiens(constats), description: groupe === null ? T.groupes.existeDansLeMode : T.groupes.existe(groupe),
      relier: groupe === null ? T.groupes.relierAuMode : T.groupes.relier(groupe), garder: autre === null ? T.garderLeLien(nombre) : T.garderLeLienVers(nombre, autre), cible: groupe ?? T.groupes.leDossierDuMode,
      resultat: groupe === null ? T.resultat.dossierDuMode : T.resultat.relie(groupe),
    };
  }
  const { saisis, ailleurs, citees, cibles } = ecartsDe(constats);
  const cible = cibles.join(', ');
  if (ailleurs.length > 0) {
    const memeNom = saisis.length === 0 && constats.every((constat) => (constat.corrections ?? []).every(({ apres }) => feuille(apres.nom) === feuille(fait(constat, 'variable'))));
    return {
      titre: saisis.length > 0 || citees.length === 0 ? T.corriger.sansLien(nombre, couleur, cibles) : T.attendu.directes(nombre, couleur, citees),
      description: memeNom ? T.attendu.memeNom(cibles) : T.attendu.demande(nombre, couleur, cibles), relier: T.attendu.relier(cibles), garder: T.garderLeLien(nombre), cible, resultat: T.resultat.relie(...cibles),
    };
  }
  const autres = modesDe(constats[0], 'ordreDesModes').length - saisis.length;
  const reprise = autres > 0 && constats.every(({ faits }) => faits.memeQueLesAutresModes === 'oui');
  const blanches = reprise && saisis.length === 1 && constats.every((constat) => fait(constat, 'apercu').toUpperCase() === BLANC);
  if (blanches) return { titre: T.attendu.blanches(nombre, saisis[0]), description: T.attendu.blanchesDetail(nombre, autres, cibles), relier: T.attendu.reprendre(autres), garder: T.attendu.garderBlanches(nombre), cible, resultat: T.resultat.commeLesAutres(autres), titreFixe: true };
  return {
    titre: autres > 0 ? T.attendu.sansLienDans(nombre, couleur, saisis) : T.corriger.sansLien(nombre, couleur, cibles),
    description: `${T.attendu.ecrites(nombre, couleur)} ${reprise ? T.attendu.repriseDesModes : T.attendu.differente(nombre, couleur)}`, relier: T.attendu.lier(nombre, couleur), garder: T.garderLaValeur(nombre), cible, resultat: T.resultat.relie(...cibles),
  };
}

const enTexte = (texte: string): readonly Morceau[] => [morceauTexte(texte)];

/** Une question dont chaque réponse dit ce qu'elle change. */
function lireUneQuestionDeRendu(defaut: DefautDAlias, { court, noms: lus }: Lieu): DefautLu {
  const { constats } = defaut;
  const mots = lireLeChangement(constats);
  const paires = lireLesContrastes(constats[0]);
  const lignes = paires.flatMap((paire) => paire.lignes);
  const [pertes, gains] = [lignes.filter(({ etat }) => etat === 'perte'), lignes.filter(({ etat }) => etat === 'gain')];
  const enContrastes = pertes.length + gains.length > 0;
  const nommer = (cle: string): string => court(lus.nom(cle) ?? cle);
  const relies = constats.filter(({ faits }) => faits.partielle === 'relier');
  const gardes = constats.filter(({ faits }) => faits.partielle === 'garder');
  const partielle = relies.length > 0;

  const relier: ReponseDAlias = { id: 'relier', texte: enTexte(partielle ? T.partielle.toutes(mots.cible) : mots.relier), geste: { sorte: 'ecrire', ids: idsDesCorrections(constats), garder: [] }, effet: 'apres', titreApres: partielle ? T.resultat.toutes(mots.cible) : mots.resultat };
  const garder: ReponseDAlias = { id: 'garder', texte: enTexte(mots.garder), geste: { sorte: 'garder', constats: constats.map(({ id }) => id) }, effet: 'garder' };
  const nomme = (liste: readonly Constat[]): string[] => liste.map((constat) => court(nomEntier(constat)));
  const enPartie: ReponseDAlias[] = !partielle ? [] : [{
    id: 'partielle', effet: 'partielle', titreApres: T.resultat.quelques(relies.length, mots.cible), geste: { sorte: 'ecrire', ids: idsDesCorrections(relies), garder: gardes.map(({ id }) => id) },
    texte: enTexte(relies.length <= 2 && gardes.length <= 2 ? T.partielle.noms(T.partielle.verbe, nomme(relies), mots.cible, nomme(gardes)) : T.partielle.nombres(T.partielle.verbe, relies.length, mots.cible, gardes.length)),
  }];
  const reponses = partielle ? [...enPartie, garder, relier] : pertes.length > 0 ? [garder, relier] : [relier, garder];
  const gainsPremiers = gains.filter(ligne => reponses[0].effet === 'apres' || reponses[0].effet === 'partielle' && (ligne.partielle?.contraste ?? 0) >= CONTRASTE_LISIBLE);
  const scopesConnus = paires.every(paire => paire.sensConnu);
  const titre = mots.titreFixe || !enContrastes ? mots.titre
    : gainsPremiers.length > 0 ? scopesConnus ? T.contrastes.gains(gainsPremiers.every(({ avant }) => avant.encre === BLANC && avant.fond === BLANC), uniques(gainsPremiers.map(({ mode }) => mode))) : T.contrastes.gainsSansScopes(uniques(gainsPremiers.map(({ mode }) => mode)))
      : pertes.length > 0 && gains.length === 0 ? scopesConnus ? T.contrastes.pertes(mots.relier) : T.contrastes.pertesSansScopes(uniques(pertes.map(({ mode }) => mode))) : mots.titre;
  const inconnues = enContrastes ? paires.filter(({ sensConnu }) => sensConnu !== true) : [];
  const note = inconnues.length === 0 ? undefined : inconnues.length === 1 ? T.contrastes.sensInconnu(nommer(inconnues[0].encre), nommer(inconnues[0].fond)) : T.contrastes.sensInconnuPluriel;
  return {
    id: defaut.id, etat: 'question', constats, titre,
    // Un titre qui parle des textes laisse la place au défaut dans la description.
    description: titre === mots.titre ? mots.description : `${T.enPhrase(mots.titre, constats.length)} ${mots.description}`,
    reponses,
    ...(note === undefined ? {} : { note }),
    complement: pertesAVerifier(constats, nommer),
    effetParDefaut: reponses[0].effet ?? 'apres',
    lignes: effet => { const paires = enContrastes ? lignesDesContrastes(constats, nommer, effet) : []; return paires.length ? paires : lignesDesRendus(effet === 'garder' && enContrastes ? [] : effet === 'partielle' ? relies : constats, court, effet, lus); },
  };
}

/** Les variables de même valeur précèdent celle des autres modes ; le designer choisit celle à relier. */
function lireLesCandidates(defaut: DefautDAlias, { court, noms: lus }: Lieu): DefautLu {
  const [constat] = defaut.constats;
  const candidats = constat.question?.candidats ?? [];
  const couleur = estUneCouleur(constat);
  const chemins = candidats.map(({ cle, nom }) => (cle ? lus.nom(cle) : null) ?? nom);
  const change = candidats.some(c => c.raison === 'autres-modes');
  const reponses: ReponseDAlias[] = candidats.map((c, rang) => ({
    toujoursVisible: c.raison === 'autres-modes', id: c.cle ?? chemins[rang], effet: `cible:${rang}`, titreApres: T.resultat.relie(chemins[rang].split('/').slice(-2).join('/')), texte: [...(c.valeur === undefined ? [] : [morceauTexte(`${c.valeur} `)]), morceauMention(mentionDuChemin(chemins[rang])), ...(c.raison === 'autres-modes' ? [morceauTexte(T.candidates.autresModes)] : [])],
    ...(typeof c.valeur === 'string' && COULEUR.test(c.valeur) ? { apercu: { forme: 'rampe' as const, couleurs: [c.valeur] } } : {}),
    geste: { sorte: 'choisir', constat: constat.id, choix: c.cle ?? chemins[rang] },
  }));
  reponses.push({ toujoursVisible: true, id: 'garder', effet: 'garder', texte: enTexte(T.garderLaValeur(1)), geste: { sorte: 'garder', constats: [constat.id] } });
  return {
    id: defaut.id, etat: 'question', constats: defaut.constats,
    titre: T.candidates.titre(candidats.filter(c => c.raison !== 'autres-modes').length, court(nomEntier(constat)), couleur), description: change ? T.candidates.changement(couleur) : T.candidates.description(couleur),
    reponses, effetParDefaut: reponses[0]?.effet ?? 'garder', lignes: effet => {
      const cible = effet.startsWith('cible:') ? candidats[Number(effet.slice(6))] : undefined;
      return lignesSimples([constat], court, lus).map(ligne => ({ ...ligne, ...(cible?.valeur === undefined ? {} : { apres: valeurDeLigne(String(cible.valeur)) }) }));
    },
  };
}

function lireUnDossier(defaut: DefautDAlias): DefautLu {
  const [constat] = defaut.constats;
  const nombre = Number(constat.faits.nombre);
  const reponse = (choix: 'voulu' | 'signaler', texte: string): ReponseDAlias => ({ id: choix, texte: enTexte(texte), geste: { sorte: 'dossier', constat: constat.id, choix } });
  return {
    id: defaut.id, etat: 'question', constats: defaut.constats,
    titre: T.dossier.titre(feuille(fait(constat, 'dossier')), lireLesCiblesDAlias(constat)), description: T.dossier.description(nombre, Number(constat.faits.ailleurs), Number(constat.faits.ailleursSur)),
    reponses: [reponse('voulu', T.dossier.nePlusSignaler), reponse('signaler', T.dossier.controler(nombre))],
    effetParDefaut: 'apres', lignes: () => [],
  };
}

function lireUnDefautBrut(defaut: DefautDAlias, lieu: Lieu): DefautLu {
  const { constats, etat, id } = defaut;
  if (constats[0].faits.genre === 'dossier-hors-regle') return lireUnDossier(defaut);
  if (constats[0].question !== undefined) return lireLesCandidates(defaut, lieu);
  if (etat === 'question') return lireUneQuestionDeRendu(defaut, lieu);
  const lignes = lignesSimples(constats, lieu.court, lieu.noms);
  if (etat === 'correction') {
    const cochees = new Set(constats.filter(aliasCocheParDefaut).map((constat) => constat.id));
    // Les lignes décochées demandent une lecture avant les autres.
    return { id, etat, constats, ...lireUneCorrection(constats), reponses: [], effetParDefaut: 'apres', lignes: () => [...lignes.filter(ligne => !cochees.has(constatDeLaLigne(ligne.id))), ...lignes.filter(ligne => cochees.has(constatDeLaLigne(ligne.id)))] };
  }
  const { garder, ...ecrit } = lireCeQuiSeCorrige(constats, lieu);
  return {
    id, etat, constats, ...ecrit, reponses: [], effetParDefaut: 'apres', lignes: () => { const communes = uniques(lignes.map(l => l.raison ?? '')); return communes.length === 1 && ecrit.description.includes(communes[0]) ? lignes.map(l => ({...l, raison: undefined})) : lignes; },
    garder: { libelle: garder, nomAccessible: T.garderPour(garder, enListe(constats.map((constat) => lieu.court(nomEntier(constat))))), geste: { sorte: 'garder', constats: constats.map((constat) => constat.id) } },
  };
}

export function lireUnDefaut(defaut: DefautDAlias, lieu: Lieu): DefautLu {
  const lu = lireUnDefautBrut(defaut, lieu);
  const raisons = uniques(lu.lignes(lu.effetParDefaut).map(l => l.raison ?? ''));
  if (raisons.length !== 1 || raisons[0] === '') return lu;
  return { ...lu, description: lu.description.includes(raisons[0]) ? lu.description : `${lu.description} ${raisons[0]}`,
    lignes: effet => lu.lignes(effet).map(l => ({...l, raison: undefined})),
  };
}

/** Les cartes d'alias, dans l'ordre du kit. */
export function lireLesCartesDAlias(constats: readonly Constat[], dossiers: readonly DossierDeComposants[], noms: Noms): CarteLue[] {
  return rangerLesAlias(constats, dossiers).map(({ id, composant, defauts }) => {
    const tous = defauts.flatMap((defaut) => defaut.constats);
    const { ou, court } = composant ? nomsDuComposant(tous, dossiers) : nomsDuDossier(tous);
    return {
      id, constats: tous, ou, etat: defauts[0].etat, question: defauts.some(({ etat }) => etat === 'question'), ...(composant ? { composant } : {}),
      defauts: defauts.map((defaut) => lireUnDefaut(defaut, { court: composant ? nomsDuComposant(defaut.constats, dossiers, court).court : court, noms })),
    };
  });
}

/** Les corrections que ces cartes proposent par une case : celles des défauts qui ne changent rien à l'écran. */
export function casesDesAlias(cartes: readonly CarteLue[], noms: Noms): { readonly id: string; readonly variable: string; readonly cocheeParDefaut: boolean }[] {
  return cartes.flatMap(({ defauts }) => defauts).filter(({ etat }) => etat === 'correction').flatMap(({ constats }) => constats).flatMap((constat) => {
    const variable = (typeof constat.faits.cle === 'string' ? noms.nom(constat.faits.cle) : null) ?? nomEntier(constat);
    return idsDesCorrections([constat]).map((id) => ({ id, variable, cocheeParDefaut: aliasCocheParDefaut(constat) }));
  });
}

/** Le constat d'un écart gardé, en une phrase : ce que la variable a, sans demander de geste. */
export function phraseDUnAliasGarde(constat: Constat): string {
  if (constat.faits.genre === 'dossier-hors-regle') return T.dossier.titre(feuille(fait(constat, 'dossier')), lireLesCiblesDAlias(constat));
  if (estUnLienDeMode(constat)) return titreDesLiens([constat]);
  const { saisis, ailleurs, citees, cibles } = ecartsDe([constat]);
  return ailleurs.length > 0 && saisis.length === 0 && citees.length > 0 ? T.corriger.lieesA(1, estUneCouleur(constat), citees) : T.corriger.sansLien(1, estUneCouleur(constat), cibles);
}

// ---------- Les données des cartes du socle ----------

const TETES: Readonly<Record<DefautDAlias['etat'], CarteDeConstat['tete']>> = { question: { gabarit: 'question' }, corriger: { gravite: 'corriger' }, correction: { gabarit: 'correction' } };

export const reponseChoisie = (defaut: DefautLu, { choisies }: Pick<EtatDesCartes, 'choisies'>): ReponseDAlias | undefined => defaut.reponses.find(({ id }) => id === choisies.get(defaut.id));

/** La case d'une ligne. Une valeur qu'aucune correction n'écrit n'en a pas : Appliquer la laisse telle quelle. */
function caseDeLaLigne(defaut: DefautLu, etat: EtatDesCartes, id: string): Pick<LigneDObjet, 'cochee' | 'sansCase'> {
  if (defaut.etat === 'corriger') return { cochee: !etat.decochees?.has(constatDeLaLigne(id)) };
  const corrections = correctionsDeLaLigne(defaut, id);
  return corrections.length === 0 ? { sansCase: true } : { cochee: corrections.every(correction => etat.cochees.has(correction)) };
}

function objetsDe(defaut: DefautLu, etat: EtatDesCartes): EncartDObjets | undefined {
  // Avant un choix, la carte montre la première réponse.
  const montree = reponseChoisie(defaut, etat) ?? defaut.reponses[0];
  const lignes = defaut.lignes(montree?.effet ?? defaut.effetParDefaut);
  if (lignes.length === 0) return undefined;
  const titreApres = lignes.some(({ apres }) => apres !== undefined) ? montree?.titreApres : undefined;
  const raisons = uniques(lignes.map(l => l.raison ?? ''));
  const parId = new Map(defaut.constats.map((constat) => [constat.id, constat]));
  return {
    forme: 'objets', ...(defaut.etat === 'question' ? { titreAvant: T.aujourdhui, ...(titreApres === undefined ? {} : { titreApres }) } : {}), visibles: LIGNES_VISIBLES, ...(lignes.length > LIGNES_VISIBLES ? { suite: T.voirLesAutres(lignes.length - LIGNES_VISIBLES) } : {}),
    ...(defaut.etat === 'question' ? { lignes } : {
      cases: true, ...(etat.inactif ? { casesInactives: true } : {}),
      lignes: lignes.map((ligne) => ({ ...ligne, ...(raisons.length === 1 && defaut.description.includes(raisons[0]) ? { raison: undefined } : {}), ...caseDeLaLigne(defaut, etat, ligne.id), ...(parId.get(constatDeLaLigne(ligne.id))?.faits.genre === 'alias-attendu' ? { action: { id: `${ACTION_CHOISIR_LA_LIGNE}${ligne.id}`, libelle: T.choix.pourLaLigne, nomAccessible: T.garderPour(T.choix.pourLaLigne, ligne.nomAccessible), inactive: etat.inactif } } : {}) })).sort((a, b) => Number(a.cochee !== false) - Number(b.cochee !== false)),
    }),
  };
}

/** Les pertes sans paire prouvée restent à lire sous les couleurs, sans ajouter de réponse. */
function pertesAVerifier(constats: readonly Constat[], nommer: (cle: string) => string): CarteDeConstat['complement'] {
  const paires = JSON.parse(fait(constats[0], 'pertesAVerifier') || '[]') as import('@ucm-kit/core/controles').PaireComparee[];
  const lignes = paires.flatMap(paire => {
    const groupes = new Map<string, { ligne: typeof paire.lignes[number]; modes: string[] }>();
    for (const ligne of paire.lignes) {
      const cle = JSON.stringify([ligne.avant.contraste, ligne.apres.contraste]);
      const groupe = groupes.get(cle);
      if (groupe) groupe.modes.push(ligne.mode); else groupes.set(cle, {ligne, modes:[ligne.mode]});
    }
    const nom = `${nommer(paire.encre)}${T.et}${nommer(paire.fond)}`;
    return [...groupes.values()].map(({ligne,modes},rang) => ({
      id: `${paire.encre}|${paire.fond}|${rang}`, nom: enTexte(nom), nomAccessible: nom, detail: T.modes(modes),
      avant: { paire: {couleurs:[ligne.avant.encre,ligne.avant.fond],contraste:T.contraste(ligne.avant.contraste)} },
      apres: { paire: {couleurs:[ligne.apres.encre,ligne.apres.fond],contraste:T.contraste(ligne.apres.contraste)} },
    }));
  });
  return lignes.length === 0 ? undefined : { introduction: T.pertesAVerifier, objets: { forme: 'objets', visibles: LIGNES_VISIBLES, ...(lignes.length > LIGNES_VISIBLES ? { suite: T.voirLesAutres(lignes.length - LIGNES_VISIBLES) } : {}), lignes } };
}

/** La carte d'un défaut. Dans une carte de composant, elle n'a pas de ligne Où. */
export function carteDeDefaut(defaut: DefautLu, etat: EtatDesCartes, ou: readonly Mention[] = [], duComposant = false): CarteDeConstat {
  const objets = objetsDe(defaut, etat);
  const choisie = reponseChoisie(defaut, etat);
  const lignesGardees = objets?.lignes.filter(ligne => ligne.cochee !== false) ?? [];
  const variablesGardees = uniques(lignesGardees.map(l => constatDeLaLigne(l.id))).length;
  const actions: ActionDeCarte[] = defaut.garder
    ? [{ id: ACTIONS_D_ALIAS.garder, libelle: T.garderLesLignes(variablesGardees), nomAccessible: defaut.garder.nomAccessible, principale: true, inactive: etat.inactif || lignesGardees.length === 0 }]
    : defaut.reponses.length > 0 ? [{ id: ACTIONS_D_ALIAS.valider, libelle: T.valider, principale: true, inactive: etat.inactif || choisie === undefined }] : [];
  return {
    id: defaut.id, tete: TETES[defaut.etat], ou: [...ou], ...(duComposant ? { signeDuLieu: 'component' as const } : {}),
    titre: enTexte(defaut.titre), quoi: enTexte(defaut.description),
    ...(objets === undefined ? {} : { objets }),
    ...(defaut.complement ? { complement: defaut.complement } : {}),
    ...(defaut.reponses.length === 0 ? {} : {
      encart: {
        forme: 'choix', titre: TEXTES.titreDesReponses, reponses: defaut.reponses.map(({ id, texte, apercu, toujoursVisible }) => ({ id, texte, toujoursVisible, ...(apercu ? { apercu } : {}) })), ...(choisie === undefined ? {} : { propose: choisie.id }),
        ...(defaut.reponses.length > REPONSES_VISIBLES ? { visibles: LIGNES_VISIBLES, suite: T.voirLesAutres(defaut.reponses.filter(r => !r.toujoursVisible).length - LIGNES_VISIBLES) } : {}),
      } as const,
    }),
    ...(defaut.note === undefined ? {} : { note: defaut.note }),
    ...(actions.length === 0 ? {} : { actions }),
  };
}

/** La carte de tous les défauts d'un composant. Une ligne de correction dit son effet sous son titre, sans l'ouvrir. */
export function carteDuComposant(carte: CarteLue, etat: EtatDesCartes, bascule: ActionDeCarte | null, dessiner: (defaut: DefautLu) => CarteDeConstat = (defaut) => carteDeDefaut(defaut, etat)): CarteDeComposant {
  const { nom, collections } = carte.composant!;
  return {
    id: carte.id, genre: T.composantDans(collections), nom, ...(bascule ? { bascule } : {}),
    points: carte.defauts.map((defaut) => {
      const point = dessiner(defaut);
      if (defaut.etat !== 'correction') return { carte: point };
      const { quoi: _quoi, ...sansPhrase } = point;
      return { carte: sansPhrase, resume: defaut.description };
    }),
  };
}

