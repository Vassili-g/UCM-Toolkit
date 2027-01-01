/**
 * Le domaine `configuration` : la library choisie, le niveau d'accessibilité et, en structure libre, les collections de tokens de composant.
 * En structure libre, les tokens du composant départagent les libraries sans liaison.
 *
 * Le niveau est une préférence du designer, dans `clientStorage`, défaut AA. La library se range dans le document par
 * `ecriture/configuration.ts` : sans choix rangé, celle que `choisirLaLibrary` désigne, sinon aucune. Une library rangée
 * que Figma ne lit plus n'est pas retenue : l'analyse retombe sur le catalogue du fichier.
 *
 * En structure libre, `lire-configuration` ajoute les collections du fichier et de la library retenue, leurs groupes, le composant
 * analysé, les choix propres et, pour le composant analysé, les propriétés et les calques que la section « Fonction » propose (`fonctionAConfigurer`). `ranger-collections` range ses unités par clé de composant. Le choix du fichier reste le repli.
 * La reconnaissance des tokens et le choix périmé appartiennent au kit (`variablesDuComposantLibre`, `choixDeCollectionsApplicable`).
 *
 * `annuler-structure` défait le dernier lot du journal de structure (`ecriture/structure.ts`) : une autre opération en cours rend
 * `occupe`, un fichier qui ne déclare plus UCM rend `hors-ucm`, et rien n'est touché dans les deux cas. Une annulation qui défait
 * quelque chose périme l'analyse. Un changement effectif de library, de collections cochées ou de niveau la périme aussi et s'inscrit au journal
 * (origine `configuration`) ; un refus d'écriture ou une valeur identique ne change rien.
 */
import { CLES_D_ARCHITECT, ESPACE_ARCHITECT, documentEnUcmComplet } from '@ucm-kit/core/referentiel';
import { avecLePremierMotDeLaValeur, choisirPourUnePaire, choixDeCollectionsApplicable, cocherLesEspaces, cocherUnChamp, compterLesChamps, fonctionAConfigurer, fonctionAvecLaCouleur, fonctionAvecLaReponse, variablesDuComposantLibre, variantesLibresAConfigurer, type CatalogueDeReference } from '@ucm-kit/core/controles';
import { choisirLaLibrary, lireLesLibraries, type CollectionDeLibrary, type PortDeBibliotheque } from 'ucm-plugin-socle/src/bibliotheque';

import { lireLesReglesDUsage, rangerLesReglesDUsage, lireLaLibraryRangee, lireLesCollectionsRangees, lireLeChoixDuComposant, lireLesChoixDesComposants, lireLeChoixDesJeuxRange, lireLesChoixDePairesRanges, lireLesDossiersDeComposantsRanges, lireLesReglesRangees, rangerLeChoixDuComposant, rangerLaLibrary, rangerLeChoixDesJeux, rangerLesChoixDePaires, rangerLesCollections, rangerLesDossiersDeComposants, rangerLesRegles } from '../ecriture/configuration';
import { lireLesStylesLocaux, type PortDesStyles } from '../lectureDesStyles';
import { creerPortDeRegles } from '../ecriture/noms';
import { segmentsDeGroupe } from '../groupes';
import { annulerLeDernierLotDeStructure, type ApiDeStructure } from '../ecriture/structure';
import { analyseCourante, releveDeLAnalyse, fichierEnStructureLibre, perimerApresUneEcriture, prendreLaPlaceDUneEcriture } from './analyse';
import { liaisonsRetenues, librariesDuComposant, libraryDeReference } from './bibliotheque';
import { catalogueParLesLectures, derniereLectureLibre } from './structure';
import { portDuCalculDistant } from './nomenclature';
import { creerControlesDistants, type ControlesDistants } from '../nomenclature/controlesDistants';

import type { CollectionConfiguree, DemandeDeConfiguration, LibraryConfiguree, NiveauDAccessibilite } from '../messages/configuration';
import type { Contexte, Traiter } from './contexte';

export const TYPES: readonly DemandeDeConfiguration['type'][] = ['ranger-modes-des-jeux', 'ranger-regles-d-usage', 'lire-configuration', 'ranger-library', 'ranger-collections', 'ranger-mot', 'ranger-fonction', 'ranger-couleur-de-piece', 'retirer-mot-decoratif', 'retirer-choix-composant', 'ranger-niveau', 'lire-regles-d-alias', 'ranger-regles-d-alias', 'ranger-choix-de-paire', 'ranger-dossiers-de-composants', 'ranger-champ-de-jeu', 'ranger-regle-des-espaces', 'annuler-structure'];

export const CLE_DU_NIVEAU = `${ESPACE_ARCHITECT}.${CLES_D_ARCHITECT.niveauDeContraste}`;

/**
 * Le niveau rangé, AA quand il manque, est illisible ou que le stockage lève. Avec `strict`, l'analyse veut savoir qu'une lecture
 * a échoué : un stockage qui lève ou une valeur que ni AA ni AAA ne désigne lève, et l'absence reste AA.
 */
export async function lireLeNiveau(figma: PluginAPI, strict = false): Promise<NiveauDAccessibilite> {
  try {
    const valeur: unknown = await figma.clientStorage.getAsync(CLE_DU_NIVEAU);
    if (strict && valeur !== undefined && valeur !== 'AA' && valeur !== 'AAA') throw new Error('Niveau rangé illisible.');
    return valeur === 'AAA' ? 'AAA' : 'AA';
  } catch (erreur) {
    if (strict) throw erreur;
    return 'AA';
  }
}

function groupesDesVariables(variables: readonly { readonly nom: string }[]): NonNullable<CollectionConfiguree['groupes']> {
  const groupes = new Map<string, number>();
  for (const { nom } of variables) {
    const segments = segmentsDeGroupe(nom);
    if (segments.length > 0) groupes.set(segments[0], (groupes.get(segments[0]) ?? 0) + 1);
  }
  return [...groupes].map(([nom, nombre]) => ({ nom, nombre }));
}

/** Une lecture locale refusée garde les collections déjà lues, avec les groupes acquis. */
async function collectionsDuFichier(figma: PluginAPI, noms: { nom: string; variables: readonly { readonly nom: string }[] }[]): Promise<readonly CollectionConfiguree[]> {
  const collections: CollectionConfiguree[] = [];
  try {
    const locales = (await figma.variables.getLocalVariableCollectionsAsync()).filter((collection) => !collection.remote);
    let variables: readonly Variable[] = [];
    try { variables = await figma.variables.getLocalVariablesAsync(); } catch { /* Les collections restent disponibles sans leurs variables. */ }
    for (const collection of locales) {
      const membres = variables.filter((variable) => variable.variableCollectionId === collection.id).map((variable) => ({ nom: variable.name }));
      noms.push({ nom: collection.name, variables: membres });
      collections.push({ nom: collection.name, library: null, cochee: false, groupes: groupesDesVariables(membres) });
    }
  } catch { /* Une lecture refusée ne fournit aucune collection locale. */ }
  return collections;
}

/** Les collections locales et de la library retenue ; `undefined` en structure UCM. */
async function collectionsAChoisir(figma: PluginAPI, library: string | null, lues: readonly CollectionDeLibrary[]) {
  if (!fichierEnStructureLibre(figma)) return {};
  const courante = analyseCourante();
  const rangees = new Set(courante ? lireLeChoixDuComposant(figma, courante.sujet) : lireLesCollectionsRangees(figma));
  const noms: { nom: string; variables: readonly { readonly nom: string }[] }[] = [];
  const locales = await collectionsDuFichier(figma, noms);
  noms.push(...lues.filter((collection) => collection.library === library));
  const distantes = lues.filter((collection) => collection.library === library).map(({ nom, library: origine, variables }) => ({ nom, library: origine, cochee: false, groupes: groupesDesVariables(variables) }));
  const releve = courante ? releveDeLAnalyse(courante) : null;
  const choix = lireLesChoixDesComposants(figma).find((c) => c.cle === releve?.jeu.cle);
  const mots = choix?.mots;
  return {
    collections: [...locales, ...distantes].map((collection) => ({ ...collection, cochee: rangees.has(collection.nom) })),
    ...(releve?.proprietes.some((p) => p.type === 'VARIANT') ? { variantes: variantesLibresAConfigurer(releve, noms, [...rangees], mots) } : {}),
    ...(releve ? { fonction: fonctionAConfigurer(releve, choix?.fonction) } : {}),
  };
}

function choixDeLaConfiguration(figma: PluginAPI) {
  const courante = analyseCourante();
  const releve = courante ? releveDeLAnalyse(courante) : null;
  const choix = lireLesChoixDesComposants(figma).find((c) => c.cle === releve?.jeu.cle);
  const { mots, decoratifs, fonction } = choix ?? {};
  const composant = releve ? { cle: releve.jeu.cle, nom: releve.jeu.nom, unites: lireLeChoixDuComposant(figma, releve.jeu.cle), ...(mots ? { mots } : {}), ...(decoratifs ? { decoratifs } : {}), ...(fonction ? { fonction } : {}) } : null;
  if (!fichierEnStructureLibre(figma)) return composant ? { composant } : {};
  return {
    composant,
    reglesDUsage: lireLesReglesDUsage(figma),
    composants: lireLesChoixDesComposants(figma),
    choixDuFichier: lireLesCollectionsRangees(figma),
  };
}

/** `rang` est celui du `ranger-collections` auquel cette lecture répond. */
async function lireLaConfiguration(contexte: Contexte, rang?: number): Promise<void> {
  const { figma } = contexte;
  const reponse = rang === undefined ? {} : { rang };
  const niveau = await lireLeNiveau(figma);
  let lecture;
  try {
    lecture = await lireLesLibraries(figma as unknown as PortDeBibliotheque);
  } catch {
    lecture = null;
  }
  if (lecture === null || lecture.etat === 'illisible') {
    const collections = await collectionsAChoisir(figma, null, []);
    contexte.envoyer({ type: 'configuration', library: null, candidates: [], niveau, ...collections, ...choixDeLaConfiguration(figma), ...reponse });
    return;
  }
  const comptes = new Map(choisirLaLibrary(lecture.collections, liaisonsRetenues()).candidates.map(({ library, liaisons }) => [library, liaisons]));
  const candidates: LibraryConfiguree[] = [...new Set(lecture.collections.map((collection) => collection.library))]
    .map((nom) => ({ cle: nom, nom, liaisons: comptes.get(nom) ?? 0 }))
    .sort((a, b) => b.liaisons - a.liaisons || a.nom.localeCompare(b.nom));
  const composant = choixDeLaConfiguration(figma).composant;
  const choisie = libraryDeReference(lecture.collections, liaisonsRetenues(), lireLaLibraryRangee(figma), fichierEnStructureLibre(figma) ? composant?.nom : undefined, fichierEnStructureLibre(figma) ? composant?.unites : undefined);
  const collections = await collectionsAChoisir(figma, choisie, lecture.collections);
  contexte.envoyer({ type: 'configuration', library: candidates.find((candidate) => candidate.cle === choisie) ?? null, candidates, niveau, ...collections, ...choixDeLaConfiguration(figma), ...reponse });
}

/** Les noms des collections que l'onglet Composants montre : celles du fichier et de la library retenue. */
async function nomsDesCollectionsLues(figma: PluginAPI): Promise<ReadonlySet<string>> {
  let lecture;
  try { lecture = await lireLesLibraries(figma as unknown as PortDeBibliotheque); } catch { lecture = null; }
  const lues = lecture === null || lecture.etat === 'illisible' ? [] : lecture.collections;
  const composant = choixDeLaConfiguration(figma).composant;
  const choisie = lues.length === 0 ? null : libraryDeReference(lues, liaisonsRetenues(), lireLaLibraryRangee(figma), fichierEnStructureLibre(figma) ? composant?.nom : undefined, fichierEnStructureLibre(figma) ? composant?.unites : undefined);
  const choix: { collections?: readonly CollectionConfiguree[] } = await collectionsAChoisir(figma, choisie, lues);
  return new Set((choix.collections ?? []).map(({ nom }) => nom));
}

/** Le Worker de l'écran calcule la page Library. Le journal du mode Tokens ne le note pas. */
const parLeWorker = (contexte: Contexte): ControlesDistants => creerControlesDistants({ port: portDuCalculDistant(contexte), noter: () => {} });

/** Le numéro de la dernière page Library demandée : une plus récente remplace celles qui se calculent encore. */
let numeroDeLaPage = 0;

/** Les choix rangés que la page rend, et dont ses comptes dépendent. */
const choixRanges = (figma: PluginAPI) => ({ rangees: lireLesReglesRangees(figma), choixDePaires: lireLesChoixDePairesRanges(figma), choixDesJeux: lireLeChoixDesJeuxRange(figma), dossiersDeComposants: lireLesDossiersDeComposantsRanges(figma) });

/**
 * La page Library : le sandbox lit le catalogue, les noms, les styles et les choix, puis le Worker calcule (`nomenclature/pageLibrary.ts`).
 * Hors structure libre, ou quand Figma refuse la lecture, aucune règle n'est proposée.
 */
async function lireLesReglesDAlias(contexte: Contexte, controles: (contexte: Contexte) => ControlesDistants): Promise<void> {
  const { figma } = contexte;
  const numero = ++numeroDeLaPage;
  const remplacee = (): boolean => numero !== numeroDeLaPage;
  const choix = choixRanges(figma);
  if (!fichierEnStructureLibre(figma)) {
    contexte.envoyer({ type: 'regles-d-alias', rangees: [], proposees: [], paires: [], choixDePaires: [], jeux: [], champsDesJeux: compterLesChamps([]), espaces: 0, choixDesJeux: choix.choixDesJeux });
    return;
  }
  let catalogue: CatalogueDeReference | null = null;
  try { catalogue = await catalogueParLesLectures(figma, {}, 'libre'); } catch { catalogue = null; }
  const noms = catalogue ? [...await nomsDesCollectionsLues(figma)] : [];
  let styles: Awaited<ReturnType<typeof lireLesStylesLocaux>> = [];
  let stylesIllisibles = false;
  try { styles = await lireLesStylesLocaux(figma as unknown as PortDesStyles); } catch { styles = []; stylesIllisibles = true; }
  if (remplacee()) return;
  // Les questions viennent de la dernière analyse : refaire le contrôle des alias ici coûterait une dizaine de secondes dans Figma.
  const lecture = derniereLectureLibre();
  const aliasAttendus = lecture?.tous.filter(({ faits }) => faits.genre === 'alias-attendu') ?? [];
  const derniere = lecture && aliasAttendus.length > 0 ? { catalogue: lecture.catalogue, aliasAttendus } : null;
  const issue = await controles(contexte).calculerLaLibrary(numero, { catalogue, noms, styles, stylesIllisibles, ...choix, derniere }, remplacee);
  if (issue === null || remplacee()) return;
  // Un choix rangé pendant le calcul a déjà été rendu à l'écran : la page calculée sur l'ancien ne le recouvre pas.
  if (JSON.stringify(choixRanges(figma)) !== JSON.stringify(choix)) { await lireLesReglesDAlias(contexte, controles); return; }
  contexte.envoyer(issue.message);
}

async function annulerLaStructure(demande: number, contexte: Contexte): Promise<void> {
  const { figma } = contexte;
  const sans = { journal: 'absent' as const, defaites: 0, sautees: [], restantes: 0, limiteDesUsages: false };
  // Un lot écrit en structure libre (alias de mode, P46 5.7-C) se défait comme un lot UCM ; seule une déclaration illisible refuse (P46 5.17).
  if (!documentEnUcmComplet(figma.root) && !fichierEnStructureLibre(figma)) {
    contexte.envoyer({ type: 'structure-annulee', demande, refus: 'hors-ucm', ...sans });
    return;
  }
  const place = await prendreLaPlaceDUneEcriture({ sujet: 'structure', generation: 0 });
  if ('occupe' in place) {
    contexte.envoyer({ type: 'structure-annulee', demande, refus: 'occupe', ...sans });
    return;
  }
  let defait = false;
  try {
    const resultat = await annulerLeDernierLotDeStructure({ api: figma as unknown as ApiDeStructure, stockage: creerPortDeRegles(figma) });
    defait = resultat.defaites > 0;
    contexte.envoyer({ type: 'structure-annulee', demande, refus: null, ...resultat });
  } catch {
    // L'annulation a pu défaire des lignes avant de lever : l'analyse se périme, et le journal garde ce qui reste.
    defait = true;
    contexte.envoyer({ type: 'structure-annulee', demande, refus: null, ...sans, journal: 'illisible' });
  } finally {
    place.liberer();
    if (defait) perimerApresUneEcriture(contexte);
  }
}

/** Le domaine avec les contrôles distants donnés : un test le mène sans Worker. */
export const traiterAvec = (controles: (contexte: Contexte) => ControlesDistants): Traiter<DemandeDeConfiguration> => async (demande, contexte) => {
  switch (demande.type) {
    case 'lire-configuration':
      await lireLaConfiguration(contexte);
      return;
    case 'ranger-library': {
      // Seul un choix rangé et différent de l'ancien change la configuration ; un refus d'écriture ou le même choix n'invalide rien.
      const avant = lireLaLibraryRangee(contexte.figma);
      if (rangerLaLibrary(contexte.figma, demande.cle) && avant !== demande.cle) perimerApresUneEcriture(contexte, 'configuration');
      await lireLaConfiguration(contexte);
      return;
    }
    case 'ranger-collections': {
      if (demande.composant !== undefined) {
        const avant = JSON.stringify(lireLesChoixDesComposants(contexte.figma));
        const mots = lireLesChoixDesComposants(contexte.figma).find((c) => c.cle === demande.composant)?.mots;
        if (rangerLeChoixDuComposant(contexte.figma, demande.composant, { nom: demande.nom ?? demande.composant, unites: demande.noms, ...(mots ? { mots } : {}) }) && avant !== JSON.stringify(lireLesChoixDesComposants(contexte.figma))) perimerApresUneEcriture(contexte, 'configuration');
        await lireLaConfiguration(contexte, demande.rang);
        return;
      }
      // Seule une liste rangée et différente de l'ancienne change la configuration ; un refus d'écriture ou la même liste n'invalide rien.
      const avant = lireLesCollectionsRangees(contexte.figma);
      if (rangerLesCollections(contexte.figma, demande.noms) && JSON.stringify(avant) !== JSON.stringify(lireLesCollectionsRangees(contexte.figma))) perimerApresUneEcriture(contexte, 'configuration');
      await lireLaConfiguration(contexte);
      return;
    }
    case 'ranger-mot': {
      const choix = lireLesChoixDesComposants(contexte.figma);
      const avant = JSON.stringify(choix);
      const courant = choix.find((c) => c.cle === demande.composant);
      if (demande.mot === '' && courant?.mots?.[demande.propriete]?.[demande.valeur] === undefined) {
        await lireLaConfiguration(contexte);
        return;
      }
      // Un mot remplace le premier mot de la valeur et garde les autres ; « À choisir » et « Aucun token » changent toute la réponse de la valeur.
      const reponse = demande.mot === null || demande.mot === '' ? demande.mot : avecLePremierMotDeLaValeur(courant?.mots?.[demande.propriete]?.[demande.valeur], demande.mot);
      const valeurs = { ...courant?.mots?.[demande.propriete], [demande.valeur]: reponse };
      if (demande.mot === '') delete valeurs[demande.valeur];
      const mots = { ...courant?.mots, [demande.propriete]: valeurs };
      if (rangerLeChoixDuComposant(contexte.figma, demande.composant, { nom: demande.nom, unites: lireLeChoixDuComposant(contexte.figma, demande.composant), mots }) && avant !== JSON.stringify(lireLesChoixDesComposants(contexte.figma))) perimerApresUneEcriture(contexte, 'configuration');
      await lireLaConfiguration(contexte);
      return;
    }
    case 'ranger-fonction': {
      // Une réponse « À choisir » sur un composant sans choix ne range rien ; seul un changement effectif périme l'analyse, comme ranger-mot.
      const choix = lireLesChoixDesComposants(contexte.figma);
      const avant = JSON.stringify(choix);
      const courant = choix.find((c) => c.cle === demande.composant);
      const fonction = fonctionAvecLaReponse(courant?.fonction, demande.champ, demande.reponse) ?? {};
      if (courant !== undefined || Object.keys(fonction).length > 0) {
        if (rangerLeChoixDuComposant(contexte.figma, demande.composant, { nom: demande.nom, unites: lireLeChoixDuComposant(contexte.figma, demande.composant), ...(courant?.mots ? { mots: courant.mots } : {}), fonction }) && avant !== JSON.stringify(lireLesChoixDesComposants(contexte.figma))) perimerApresUneEcriture(contexte, 'configuration');
      }
      await lireLaConfiguration(contexte);
      return;
    }
    case 'ranger-couleur-de-piece': {
      // Même règle que ranger-fonction : une ligne sans réponse sur un composant sans choix ne range rien, seul un changement effectif périme l'analyse.
      const choix = lireLesChoixDesComposants(contexte.figma);
      const avant = JSON.stringify(choix);
      const courant = choix.find((c) => c.cle === demande.composant);
      const fonction = fonctionAvecLaCouleur(courant?.fonction, demande.piece, demande.reponse) ?? {};
      if (courant !== undefined || Object.keys(fonction).length > 0) {
        if (rangerLeChoixDuComposant(contexte.figma, demande.composant, { nom: demande.nom, unites: lireLeChoixDuComposant(contexte.figma, demande.composant), ...(courant?.mots ? { mots: courant.mots } : {}), fonction }) && avant !== JSON.stringify(lireLesChoixDesComposants(contexte.figma))) perimerApresUneEcriture(contexte, 'configuration');
      }
      await lireLaConfiguration(contexte);
      return;
    }
    case 'retirer-mot-decoratif': {
      const choix = lireLesChoixDesComposants(contexte.figma);
      const courant = choix.find((c) => c.cle === demande.composant);
      if (courant?.decoratifs?.includes(demande.mot)) {
        const decoratifs = courant.decoratifs.filter((mot) => mot !== demande.mot);
        // Sans `fonction`, l'écriture garde la fonction brute rangée, y compris ce que cette version ne lit pas.
        const { fonction: _fonction, ...sansFonction } = courant;
        if (rangerLeChoixDuComposant(contexte.figma, demande.composant, { ...sansFonction, decoratifs }) && JSON.stringify(choix) !== JSON.stringify(lireLesChoixDesComposants(contexte.figma))) perimerApresUneEcriture(contexte, 'configuration');
      }
      await lireLaConfiguration(contexte);
      return;
    }
    case 'retirer-choix-composant': {
      const avant = JSON.stringify(lireLesChoixDesComposants(contexte.figma));
      if (rangerLeChoixDuComposant(contexte.figma, demande.composant, null) && avant !== JSON.stringify(lireLesChoixDesComposants(contexte.figma))) perimerApresUneEcriture(contexte, 'configuration');
      await lireLaConfiguration(contexte);
      return;
    }
    case 'lire-regles-d-alias':
      await lireLesReglesDAlias(contexte, controles);
      return;
    case 'ranger-regles-d-alias': {
      // Seule une liste rangée et différente de l'ancienne change la configuration, et périme l'analyse du composant comme le mode Tokens.
      const avant = JSON.stringify(lireLesReglesRangees(contexte.figma));
      if (rangerLesRegles(contexte.figma, demande.regles) && avant !== JSON.stringify(lireLesReglesRangees(contexte.figma))) perimerApresUneEcriture(contexte, 'configuration');
      await lireLesReglesDAlias(contexte, controles);
      return;
    }
    case 'ranger-choix-de-paire': {
      // Le choix remplace celui de la paire et garde ses écarts ; seul un changement effectif périme l'analyse, comme une règle d'alias.
      const avant = lireLesChoixDePairesRanges(contexte.figma);
      if (fichierEnStructureLibre(contexte.figma) && rangerLesChoixDePaires(contexte.figma, choisirPourUnePaire(avant, demande.collection, demande.a, demande.b, demande.choix)) && JSON.stringify(avant) !== JSON.stringify(lireLesChoixDePairesRanges(contexte.figma))) perimerApresUneEcriture(contexte, 'configuration');
      contexte.envoyer({ type: 'regles-d-alias', rangees: lireLesReglesRangees(contexte.figma), choixDePaires: lireLesChoixDePairesRanges(contexte.figma) });
      return;
    }
    case 'ranger-dossiers-de-composants': {
      // Le choix ne change que le rangement des constats du mode Tokens : l'analyse d'un composant reste valable.
      if (fichierEnStructureLibre(contexte.figma)) rangerLesDossiersDeComposants(contexte.figma, demande.dossiers);
      contexte.envoyer({ type: 'regles-d-alias', rangees: lireLesReglesRangees(contexte.figma), dossiersDeComposants: { choisis: lireLesDossiersDeComposantsRanges(contexte.figma) } });
      return;
    }
    case 'ranger-modes-des-jeux':
    case 'ranger-champ-de-jeu':
    case 'ranger-regle-des-espaces': {
      // Le choix se range en structure libre seulement ; seul un changement effectif périme l'analyse, comme une règle d'alias.
      const avant = lireLeChoixDesJeuxRange(contexte.figma);
      const apres = demande.type === 'ranger-modes-des-jeux' ? { ...avant, modesDesDossiers: demande.modesDesDossiers } : demande.type === 'ranger-champ-de-jeu' ? cocherUnChamp(avant, demande.champ, demande.coche) : cocherLesEspaces(avant, demande.coche);
      if (fichierEnStructureLibre(contexte.figma) && rangerLeChoixDesJeux(contexte.figma, apres) && JSON.stringify(avant) !== JSON.stringify(lireLeChoixDesJeuxRange(contexte.figma))) perimerApresUneEcriture(contexte, 'configuration');
      contexte.envoyer({ type: 'regles-d-alias', rangees: lireLesReglesRangees(contexte.figma), choixDesJeux: lireLeChoixDesJeuxRange(contexte.figma) });
      return;
    }
    case 'ranger-regles-d-usage': {
      const avant = lireLesReglesDUsage(contexte.figma);
      if (fichierEnStructureLibre(contexte.figma) && rangerLesReglesDUsage(contexte.figma, demande.coche) && avant !== lireLesReglesDUsage(contexte.figma)) perimerApresUneEcriture(contexte, 'configuration');
      await lireLaConfiguration(contexte);
      return;
    }
    case 'ranger-niveau': {
      const avant = await lireLeNiveau(contexte.figma);
      const apres: NiveauDAccessibilite = demande.niveau === 'AAA' ? 'AAA' : 'AA';
      try {
        await contexte.figma.clientStorage.setAsync(CLE_DU_NIVEAU, apres);
        if (avant !== apres) perimerApresUneEcriture(contexte, 'configuration');
      } catch {
        // Le niveau reste celui d'avant ; la configuration rendue le dit.
      }
      await lireLaConfiguration(contexte);
      return;
    }
    case 'annuler-structure':
      await annulerLaStructure(demande.demande, contexte);
      return;
  }
};

export const traiter = traiterAvec(parLeWorker);
