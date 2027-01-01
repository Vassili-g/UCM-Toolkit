/** Séquences du routeur réel ; seuls les exports et les appels GitHub sont différés. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test, { afterEach } from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import * as format from '@ucm-kit/core/format';
import * as lecteurs from '@ucm-kit/core/lecteurs/navigateur';
import * as referentiel from '@ucm-kit/core/referentiel';
import * as config from '../src/config';
import * as connexion from '../src/connexion';
import * as cible from '../src/cible';
import * as fenetre from '../src/fenetre';
import * as prevol from '../src/prevol';
import * as sceau from '../src/sceau';
import * as pointsGardes from '../src/pointsGardes';
import type { PointsDuMoteur } from 'ucm-plugin-socle/src/composant/contract/cleDUnConstatDuMoteur';
import { constatsIdentifiesDuMoteur } from 'ucm-plugin-socle/src/composant/contract/cleDUnConstatDuMoteur';
import * as inventaires from 'ucm-plugin-socle/src/composant/analyse/inventaires';
import { refusDuComposantSupprime, refuserLaPieceSeule } from 'ucm-plugin-socle/src/composant/contract/exportComponent';
import { extractRules } from 'ucm-plugin-socle/src/composant/contract/extractRules';
import { TEXTES } from '../src/ui/textes';
import * as protocoles from '@ucm-kit/core/protocoles';
import { projeterLeComposant, type PortDeLaProjection } from 'ucm-plugin-socle/src/sceau/projectionDuComposant';
import { baliseAction } from '../../plugin-socle/tests/generateur/baliseAction';
import { calqueDe } from '../../plugin-socle/tests/generateur/capacites';
import { doubleDuDocument } from '../../plugin-socle/tests/generateur/double';
import * as sources from 'ucm-plugin-socle/src/composant/template/sources';
import * as modele from 'ucm-plugin-socle/src/composant/template/modele';
import * as mesure from 'ucm-plugin-socle/src/composant/contract/mesure';
import { estUnePieceInterne } from 'ucm-plugin-socle/src/composant/contract/imbriques';
import { componentOwner, IndexModifie } from 'ucm-plugin-socle/src/composant/contract/composedComponents';
import * as refusDePublication from 'ucm-plugin-socle/src/composant/contract/refusDePublication';
import * as termes from '../src/forges/termes';
import * as baseDesChangements from '../src/tokens/baseDesChangements';
import * as contratsCitantLesTokens from '../src/tokens/contratsCitantLesTokens';
import { lireLeDepot, lireAvantEcriture, publishArtifact, exportBranchName, changementDuDepot } from '../src/depot';
import { ErreurDeDescription, ErreurDeForge } from '../src/forges/forge';
import type { EcritureDemandee } from '../src/forges/forge';
import { construireLesTokens, demanderLesLocales, lireLesVariables } from '../src/tokens/exportTokens';
import * as cadenceDeLAvancement from '../../plugin-socle/src/cadenceDeLAvancement';
import * as traceDuDemarrage from '../../plugin-socle/src/traceDuDemarrage';
import * as contenuConstruit from '../src/tokens/contenuConstruit';
import * as collections from '../src/tokens/collections';
import * as choix from '../src/tokens/choix';
import * as rangement from '../src/tokens/rangement';
import * as vueDuChoix from '../src/tokens/vueDuChoix';
import * as instantane from '../src/tokens/instantane';
import { fichierDeTaille } from './aides/fichierDeTaille';
import { avecDesCles, lectureDuFichier } from './aides/lectureDuFichier';
import { cocherUneCollection, rangerLeChoix, rapprocherLeChoix } from '../src/tokens/choix';
import { releverLesCollections } from '../src/tokens/collections';
import { forgeEnMemoire } from './aides/forgeEnMemoire';
import { ENTETE_ATTENDUE, fichierPropre } from './aides/sortiesDesTokens';
import { alias, fichierDeVariables, variable as variableDeTest } from './fichierDeVariables';

/** Les variables de `fichierDeVariables()` dont un mode n'a pas de valeur, que le banc de publication retire. */
const SANS_VALEUR_DANS_UN_MODE = new Set(['incomplet', 'couleur-orpheline', 'poids-orphelin', 'easing-orpheline']);
import type { ReleveDeSource } from 'ucm-plugin-socle/src/composant/contract/extractRules';
import type { ModeleDeRegles } from 'ucm-plugin-socle/src/composant/template/modele';
import type { PluginMessage, UiRequest } from '../src/messages';
import { creerCircuitDesTokens } from '../src/ui/calculDesTokensEcran';
import { servirLesCalculsDeTokens } from '../src/ui/calculDesTokensWorker';
import * as atelierDeTokens from '../src/ui/calculDesTokensAtelier';
import type { TravailleurDeTokens } from '../src/ui/calculDesTokens';
import type { RequeteDeTokens, ReponseDuTravailleurDeTokens } from '../src/messages';

const source = ts.transpileModule(readFileSync(join(__dirname, '../src/code.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function differe<T>() {
  let resoudre!: (valeur: T) => void;
  let rejeter!: (erreur: Error) => void;
  const promesse = new Promise<T>((resolve, reject) => { resoudre = resolve; rejeter = reject; });
  return { promesse, resoudre, rejeter };
}

/** Laisse le routeur avancer jusqu'à sa prochaine attente réelle. */
const tourner = () => new Promise((resolve) => setImmediate(resolve));

type Diagnostic = { cause: string; statut?: number; layout: null };

/** Ce que le banc lit d'une cible du geste de création. */
type CibleVue = { composant: { name: string }; modele: ModeleDeRegles; sources: { aRemplir: unknown } };

const resultat = (nom: string) => ({
  filename: nom, content: '{}', warningCount: 0, warnings: [] as string[],
  imbriques: { auParent: [] as string[], sansRegles: [] as unknown[], sansPorteur: [] as string[] },
});

/** Le composant sélectionné du banc, et ce qu'il déclare. */
const selectionDe = (id: string, parent?: { type: string }) => ({
  id,
  type: 'COMPONENT',
  name: 'Exemple',
  getSharedPluginData: () => '',
  exportAsync: async (): Promise<unknown> => ({ id }),
  componentPropertyDefinitions: { severity: {} },
  findAll: () => [],
  parent,
});
const globalFigma = globalThis as unknown as { figma?: unknown };
const figmaInitial = globalFigma.figma;
afterEach(() => { globalFigma.figma = figmaInitial; });

/** L'empreinte que le pied renvoie à Publier : celle du dernier contenu construit. */
const empreinteAffichee = (h: { messages: PluginMessage[]; empreinteDuPied?: () => string | null }) => {
  if (h.empreinteDuPied) return h.empreinteDuPied();
  const message = h.messages.filter(({ type }) => type === 'contenu-construit').at(-1);
  return message?.type === 'contenu-construit' ? message.empreinte : null;
};
/** Le geste de Publier sur le mode Tokens, avec l'empreinte affichée. */
const publierLesTokens = (h: { messages: PluginMessage[]; envoyer: (message: UiRequest) => Promise<void> }, operation = 2) =>
  h.envoyer({ type: 'publier', genre: 'tokens', operation, empreinte: empreinteAffichee(h) });
/** Le geste de télécharger du pied, quand le choix ou le dépôt n'est pas lu. */
const telechargerLesTokens = (h: { messages: PluginMessage[]; envoyer: (message: UiRequest) => Promise<void> }, operation = 2) =>
  h.envoyer({ type: 'telecharger-tokens', operation, empreinte: empreinteAffichee(h) });

function ouvrir(selection = [selectionDe('a')], depotReel = false, workerAbsent = false) {
  const messages: PluginMessage[] = [];
  const contenusPublies: string[] = [];
  /** Les traces que le routeur imprime dans la console. */
  const traces: string[] = [];
  const evenements = new Map<string, () => void>();
  const evenementsDePage = new Map<string, (evenement: unknown) => void>();
  const temporisations = new Map<number, () => void>();
  const delais = new Map<number, number>();
  let prochainTimer = 0;
  const stockage = new Map<string, unknown>();
  // Une variable sans valeur dans un mode bloque la publication (recette 8.4 de P23) : le banc publie un fichier sans elles.
  const fichierComplet = fichierDeVariables();
  const fichier = avecDesCles({ ...fichierComplet, variables: fichierComplet.variables.filter(({ id }) => !SANS_VALEUR_DANS_UN_MODE.has(id)) });
  /** Chaque copie de la lecture, et le rappel que le test accroche juste après elle. */
  const copies = { nombre: 0, apres: () => {} };
  const calculsSandbox = { releves: 0, vues: 0, contenus: 0, changements: 0, annonces: 0, rangements: 0 };
  const verificationsSandbox = { verdicts: 0, choix: 0 };
  const worker = { absent: workerAbsent, panne: false, retenir: false, verdicts: [] as PluginMessage[], retours: [] as UiRequest[] };
  const lecturesDuMode = { fichiers: [] as string[], demandes: 0, variables: 0 };
  const forge = forgeEnMemoire({ main: {} });
  const lireFichier = forge.lireFichier;
  forge.lireFichier = async (chemin, ref) => {
    lecturesDuMode.fichiers.push(chemin);
    return lireFichier(chemin, ref);
  };
  forge.demandesOuvertes = async () => { lecturesDuMode.demandes += 1; return []; };
  const appels = { ecrituresPartagees: 0, verdictsDeSceau: 0, analyses: 0, ecritures: 0, pagesOubliees: [] as unknown[], publications: 0, forges: 0, lectures: 0, connexions: 0, constructions: [] as unknown[], avecTokens: [] as boolean[], jetons: [] as string[], relevesDeProps: [] as string[][], modeles: [] as ModeleDeRegles[], cibles: [] as CibleVue[], cadrages: [] as unknown[][], composantsAnalyses: [] as unknown[] };
  /** Une altération de l'export complet que la garde compare au filtré : le moteur seul n'en produit jamais. */
  const alteration: { complet: ((contenu: string) => string) | null } = { complet: null };
  const construireAltere: typeof construireLesTokens = (lecture, etat) => {
    const sortie = construireLesTokens(lecture, etat);
    return alteration.complet && etat !== undefined && etat.collections.every(({ exportee }) => exportee) ? { ...sortie, content: alteration.complet(sortie.content) } : sortie;
  };
  /** Le résultat interne de l'analyse : les composants internes que la création doit poser. */
  const interne: { actuel: PointsDuMoteur & { props: Record<string, unknown>; pourLaPublication: { pieces: Map<string, unknown> } } } = {
    actuel: { props: {}, pourLaPublication: { pieces: new Map() }, warnings: [], parties: new Map(), localisations: new Map() },
  };
  const exporte = {
    traiter: async (_annoncer?: unknown, _options?: { respirer?: () => Promise<void>; composant?: ReturnType<typeof selectionDe>; page?: unknown }) =>
      resultat('tokens.json'),
  };
  /** Ce que la résolution des maîtres rend au clic ; le test le choisit. */
  const resolution = { traiter: async (): Promise<{ sources: unknown; refus: string | null }> => ({ sources: { maitre: {}, aRemplir: null, sections: new Map(), regles: new Map(), separateur: null }, refus: null }) };
  /** L'écriture elle-même, jamais jouée : le banc juge ce que le routeur en fait. */
  const creation = { traiter: async () => ({ conteneur: { id: 'conteneur' }, regles: 2 }) };
  const publication = { traiter: async () => ({ status: 'created', path: 'tokens.json', pullRequestUrl: 'https://github.com/o/r/pull/1' }) };
  const lecture = { traiter: async () => ({ path: 'tokens.json', layout: { source: 'configuration' } }) };
  /** Ce que la lecture des règles relève de la page ; le test le choisit. */
  const releve: { actuel: ReleveDeSource } = {
    actuel: {
      conteneurDuComposant: false, conteneurVierge: null,
      maitreLocal: null, instanceSource: null,
    },
  };
  /** Ce que la lecture des règles conclut du conteneur ; le test le choisit. */
  const regles = { exploitables: true, aRediger: 0, lectureNative: false, conteneurPendantLAnalyse: null as unknown, homonymes: [] as string[], homonymesPendantLAnalyse: [] as string[] };
  /** Le test de connexion, par configuration reçue. */
  const connexionDe = { traiter: async (_config: { projet: string; jeton: string }): Promise<Diagnostic> => ({ cause: 'connecte', layout: null }) };
  /** Les données partagées de la racine, par `espace|clé` : sans entrée, le fichier ne déclare rien. */
  const racine = new Map<string, string>();
  const runtime = {
    root: {
      name: 'Fichier inventé', documentColorProfile: 'LEGACY',
      getSharedPluginData: (espace: string, cle: string) => racine.get(`${espace}|${cle}`) ?? '',
      setSharedPluginData: () => { appels.ecrituresPartagees += 1; },
    },
    getLocalTextStylesAsync: async () => fichier.textStyles,
    getLocalEffectStylesAsync: async () => fichier.effectStyles ?? [],
    getLocalPaintStylesAsync: async () => fichier.paintStyles ?? [],
    variables: {
      getLocalVariableCollectionsAsync: async () => fichier.collections,
      getLocalVariablesAsync: async () => { lecturesDuMode.variables += 1; return fichier.variables; },
      getVariableByIdAsync: async () => null,
      getVariableCollectionByIdAsync: async () => null,
    },
    showUI() {}, notify() {}, openExternal() {},
    viewport: { scrollAndZoomIntoView(cibles: unknown[]) { appels.cadrages.push(cibles); } },
    currentPage: {
      selection,
      on: (nom: string, rappel: (evenement: unknown) => void) => evenementsDePage.set(nom, rappel),
      off: (nom: string) => evenementsDePage.delete(nom),
    } as { selection: typeof selection; on?: (nom: string, rappel: (evenement: unknown) => void) => unknown; off?: (nom: string) => unknown },
    setCurrentPageAsync: async (page: { selection: ReturnType<typeof selectionDe>[] }) => { runtime.currentPage = page; },
    ui: { postMessage: (message: PluginMessage) => messages.push(message), resize() {}, onmessage: async (_message: UiRequest) => {} },
    on: (nom: string, rappel: () => void) => evenements.set(nom, rappel),
    clientStorage: {
      // Comme clientStorage, la valeur se lit après l'appel : la reprise lancée au
      // chargement du routeur voit ce que le test écrit juste après `ouvrir()`.
      getAsync: async (cle: string) => { await null; return stockage.get(cle); },
      setAsync: async (cle: string, valeur: unknown) => { stockage.set(cle, valeur); },
      deleteAsync: async (cle: string) => { stockage.delete(cle); },
    },
  };
  // La configuration et la fenêtre emploient le même runtime que le routeur.
  (globalThis as unknown as { figma: unknown }).figma = runtime;
  /** Le banc tait les pauses de la signature ; `reelles` garde celles du sandbox, qui lisent l'annulation. */
  const pauses = { reelles: false };
  const handler = async (annoncer: unknown, options: { respirer: () => Promise<void>; composant?: ReturnType<typeof selectionDe> }) => {
    appels.analyses += 1;
    appels.composantsAnalyses.push(options?.composant);
    return exporte.traiter(annoncer, options);
  };
  const modules: Record<string, unknown> = {
    './pointsGardes': pointsGardes,
    './cession': { ceder: tourner },
    'ucm-plugin-socle/src/cadenceDeLAvancement': cadenceDeLAvancement,
    'ucm-plugin-socle/src/traceDuDemarrage': traceDuDemarrage,
    './ui/calculDesTokensAtelier': atelierDeTokens,
    './ui/textes': { TEXTES },
    '@ucm-kit/core/format': format, '@ucm-kit/core/referentiel': referentiel, './config': config, './connexion': connexion,
    './cible': cible, './selection': { lireLaSelection: async (selection: { type: string; name: string }[]) => selection.map(({ type, name }) => ({ type, name })) }, './fenetre': fenetre, './prevol': prevol,
    './sceau': { ...sceau,
      signatureDuDessin: (racine: Parameters<typeof sceau.signatureDuDessin>[0], noeud: Parameters<typeof sceau.signatureDuDessin>[1], maitres: Parameters<typeof sceau.signatureDuDessin>[2], options: Parameters<typeof sceau.signatureDuDessin>[3]) => sceau.signatureDuDessin(racine, noeud, maitres, { ...options, pause: pauses.reelles ? options?.pause : async () => {} }),
      verdictDuComposant: (...entree: Parameters<typeof sceau.verdictDuComposant>) => { appels.verdictsDeSceau += 1; return sceau.verdictDuComposant(...entree); },
    },
    'ucm-plugin-socle/src/composant/contract/extractRules': {
      extractRules: async (...entree: Parameters<typeof extractRules>) => regles.lectureNative
        ? extractRules(...entree) : { releve: releve.actuel, aRediger: regles.aRediger, homonymes: regles.homonymes },
      hasUsableRules: () => regles.exploitables,
      conteneurSansAttendre: () => regles.conteneurPendantLAnalyse,
      homonymesSansAttendre: () => regles.homonymesPendantLAnalyse,
    },
    'ucm-plugin-socle/src/composant/analyse/inventaires': inventaires,
    'ucm-plugin-socle/src/composant/contract/imbriques': { estUnePieceInterne },
    'ucm-plugin-socle/src/composant/contract/composedComponents': {
      IndexModifie,
      componentOwner,
      oublierLaPage: (page: unknown) => { appels.pagesOubliees.push(page); },
      pageDe: (node: any) => {
        let courant = node;
        while (courant && courant.type !== 'PAGE') courant = courant.parent;
        return courant ?? null;
      },
    },
    'ucm-plugin-socle/src/composant/contract/refusDePublication': refusDePublication,
    // Le vrai relevé lit les définitions Figma ; ici la clé publique vaut le
    // nom brut, ce qui suffit à dire quelles props le parent déclare.
    'ucm-plugin-socle/src/composant/contract/parsers': {
      extractContractPropertyModel: (definitions: Record<string, unknown> | undefined) => {
        appels.relevesDeProps.push(Object.keys(definitions ?? {}));
        return { props: Object.fromEntries(Object.keys(definitions ?? {}).map((c) => [c, {}])) };
      },
    },
    'ucm-plugin-socle/src/composant/template/sources': { ...sources, resoudreLesSources: async () => resolution.traiter() },
    'ucm-plugin-socle/src/composant/template/modele': modele,
    'ucm-plugin-socle/src/composant/template/ecriture': {
      creerLesReglesEnUnGeste: async (cibles: CibleVue[]) => {
        appels.ecritures += 1;
        appels.modeles.push(...cibles.map(({ modele: pose }) => pose));
        appels.cibles.push(...cibles);
        const { conteneur, regles } = await creation.traiter();
        return { conteneurs: cibles.map((_, rang) => (rang === 0 ? conteneur : { id: `conteneur-${rang}` })), regles };
      },
    },
    'ucm-plugin-socle/src/composant/contract/exportComponent': {
      default: handler,
      analyserLeComposant: async (annoncer: unknown, options: { respirer: () => Promise<void> }) => ({
        etat: 'complete', export: await handler(annoncer, options), interne: interne.actuel,
      }),
      refuserLaPieceSeule,
      getSelectedComponent: () => runtime.currentPage.selection[0],
      refusDuComposantSupprime,
      ETAPES_DE_L_ANALYSE: [{ nom: 'regles', poids: 1 }, { nom: 'structure', poids: 1 }],
    },
    // La vraie trace : le banc joue ses étapes depuis `exporte.traiter`.
    'ucm-plugin-socle/src/composant/contract/mesure': mesure,
    './tokens/exportTokens': { demanderLesLocales, lireLesVariables, annonceDuFormat: () => { calculsSandbox.annonces += 1; return null; } },
    './tokens/contenuConstruit': {
      ...contenuConstruit,
      construireLeContenu: (...entree: Parameters<typeof contenuConstruit.construireLeContenu>) => { calculsSandbox.contenus += 1; appels.constructions.push(entree[1]); return contenuConstruit.construireLeContenu(...entree); },
      verifierLExport: (lecture: Parameters<typeof contenuConstruit.verifierLExport>[0], etat: Parameters<typeof contenuConstruit.verifierLExport>[1], empreinte: string | null, _construire?: unknown, sorties?: Parameters<typeof contenuConstruit.verifierLExport>[4]) => {
        verificationsSandbox.verdicts += 1;
        return contenuConstruit.verifierLExport(lecture, etat, empreinte, construireAltere, sorties);
      },
    },
    './tokens/collections': { ...collections, releverLesCollections: (...entree: Parameters<typeof collections.releverLesCollections>) => { calculsSandbox.releves += 1; return collections.releverLesCollections(...entree); } },
    './tokens/mesure': require('../src/tokens/mesure'),
    './tokens/instantane': { ...instantane, instantaneDeLaLecture: (lecture: Parameters<typeof instantane.instantaneDeLaLecture>[0]) => { const copie = instantane.instantaneDeLaLecture(lecture); copies.nombre += 1; copies.apres(); return copie; } },
    './tokens/choix': { ...choix, rapprocherLeChoix: (...entree: Parameters<typeof choix.rapprocherLeChoix>) => { verificationsSandbox.choix += 1; return choix.rapprocherLeChoix(...entree); } },
    './tokens/vueDuChoix': { ...vueDuChoix, vueDuChoix: (...entree: Parameters<typeof vueDuChoix.vueDuChoix>) => { calculsSandbox.vues += 1; return vueDuChoix.vueDuChoix(...entree); } },
    './tokens/rangement': rangement,
    './tokens/sorties': require('../src/tokens/sorties'),
    './tokens/baseDesChangements': { ...baseDesChangements, changementsDuContenu: (...entree: Parameters<typeof baseDesChangements.changementsDuContenu>) => { calculsSandbox.changements += 1; return baseDesChangements.changementsDuContenu(...entree); } },
    './tokens/contratsCitantLesTokens': contratsCitantLesTokens,
    './forges/forge': { ErreurDeForge: Error, ErreurDeDescription },
    './forges/termes': termes,
    './forges': {
      forgeDe: (configuration: { projet: string; jeton: string }) => {
        appels.forges += 1;
        appels.jetons.push(`${configuration.projet} ${configuration.jeton}`);
        return { ...forge, termes: termes.TERMES_GITHUB, configuration };
      },
    },
    './depot': {
      lireLeDepot,
      changementDuDepot,
      diagnostiquerConnexion: async (forge: { configuration: { projet: string; jeton: string } }) => {
        appels.connexions += 1;
        return connexionDe.traiter(forge.configuration);
      },
      lireAvantEcriture: depotReel ? lireAvantEcriture : async (_forge: unknown, _artefact: unknown, options: { avecTokens: boolean }) => { appels.lectures += 1; appels.avecTokens.push(options.avecTokens); return lecture.traiter(); },
      publishArtifact: depotReel ? publishArtifact : async (_forge: unknown, artefact: { content: string }) => {
        appels.publications += 1;
        contenusPublies.push(artefact.content);
        return publication.traiter();
      },
    },
  };
  const lireModeTokens = runInNewContext(source + '\n;(() => typeof lectureDuModeTokens === "undefined" ? null : lectureDuModeTokens);', {
    figma: runtime, __html__: '', exports: {}, Error,
    console: { log: (etiquette: string, trace: string) => { if (etiquette === '[ucm:mesure]') traces.push(trace); } },
    require: (nom: string) => {
      if (nom === '@ucm-kit/core/lecteurs/navigateur') return lecteurs;
      if (nom === './modeDOuverture') return require('../src/modeDOuverture');
      assert.ok(nom in modules, nom);
      return modules[nom];
    },
    setTimeout: (rappel: () => void, delai: number) => { const id = ++prochainTimer; temporisations.set(id, rappel); delais.set(id, delai); return id; },
    clearTimeout: (id: number) => temporisations.delete(id),
  });
  const fileDuWorker: (() => void)[] = [];
  const reprises: Promise<void>[] = [];
  const demandesDuWorker = new Map<number, RequeteDeTokens>();
  let publicationEnAttente = false;
  let lecturePendantPublication = false;
  let empreinteDuPied: string | null = null;
  const travailleur: TravailleurDeTokens = {
    postMessage: (requete) => {
      demandesDuWorker.set(requete.demande, requete);
      if (worker.panne && requete.type === 'verifier') travailleur.onerror?.({} as ErrorEvent);
      else if (requete.type === 'verifier' && alteration.complet) {
        // Le défaut injecté dans l'export complet suit désormais la vérification dans le Worker.
        const lecture = [...demandesDuWorker.values()].filter((r) => r.type === 'lecture').at(-1)!;
        const verdict = contenuConstruit.verifierLExport(instantane.rehydraterLInstantane(lecture.instantane), requete.choix, requete.empreinte, construireAltere);
        portee.postMessage({ type: 'verifie', verdict, demande: requete.demande, generation: requete.generation, recuA: 0, calculDebutA: 0, calculFinA: 0 });
      }
      else portee.onmessage!({ data: requete });
    },
    onmessage: null, onerror: null, onmessageerror: null, terminate() {},
  };
  const portee = { onmessage: null as null | ((e: { data: RequeteDeTokens }) => void), postMessage(reponse: ReponseDuTravailleurDeTokens) {
    if (reponse.type === 'contenu') {
      const requete = demandesDuWorker.get(reponse.demande);
      if (requete?.type === 'contenu') appels.constructions.push(requete.choix);
    }
    travailleur.onmessage?.({ data: reponse });
  } };
  servirLesCalculsDeTokens(portee, { differer: (rappel) => { fileDuWorker.push(rappel); } });
  const circuit = creerCircuitDesTokens({ rendre: (message) => {
    messages.push(message);
    if (message.type === 'contenu-construit' && !lecturePendantPublication) empreinteDuPied = message.empreinte;
  }, attendre() {}, tracer() {},
    versSandbox: (message) => { worker.retours.push(message); reprises.push(runtime.ui.onmessage(message)); },
    calculateur: { fabriquer: () => worker.absent ? null : travailleur, planifier: () => () => {} } });
  const transmettre = runtime.ui.postMessage;
  runtime.ui.postMessage = (message) => {
    const nombre = transmettre(message);
    if (message.type === 'lecture-tokens') lecturePendantPublication = publicationEnAttente;
    if (message.type === 'verification-tokens' && worker.retenir) { worker.verdicts.push(message); return nombre; }
    circuit.recevoir(message);
    if (message.type === 'lecture-tokens' || message.type === 'depot-des-tokens' || message.type === 'contrats-tokens' || message.type === 'verification-tokens') void Promise.resolve().then(viderLeWorker);
    return nombre;
  };
  function viderLeWorker() { while (fileDuWorker.length) fileDuWorker.shift()!(); }
  return {
    lecturesDuMode, copies, forge, calculsSandbox, verificationsSandbox, worker, circuit, demandesDuWorker, viderLeWorker, empreinteDuPied: () => empreinteDuPied,
    lireModeTokens: () => {
      const lu = lireModeTokens();
      if (!lu) return lu;
      const releve = messages.filter((m) => m.type === 'collections').at(-1)?.releve;
      return { ...lu, releve, choix: { ...lu.choix, etat: releve ? rapprocherLeChoix(releve, lu.choix.selection) : undefined } };
    },
    pauses, messages, contenusPublies, traces, appels, alteration, racine, delais, interne, exporte, publication, lecture, connexionDe, temporisations, releve, regles, resolution, creation, runtime, stockage,
    envoyer: async (message: UiRequest) => {
      if (message?.type === 'choix') { lecturePendantPublication = false; circuit.changer(message.choix); }
      else {
        const publication = message?.type === 'publier' || message?.type === 'telecharger-tokens';
        if (publication) publicationEnAttente = true;
        try { await runtime.ui.onmessage(message); } finally { if (publication) publicationEnAttente = false; }
      }
      // Comme l'écran : une publication en cours garde son circuit à la bascule.
      if (message?.type === 'mode' && message.mode === 'composant' && !publicationEnAttente) circuit.invalider();
      await Promise.all(reprises.splice(0));
      if (message?.type !== 'choix') viderLeWorker();
    },
    retoucher(noeud: { id: string; parent?: unknown }) {
      evenementsDePage.get('nodechange')?.({ nodeChanges: [{ type: 'PROPERTY_CHANGE', node: noeud }] });
    },
    supprimer(id: string) {
      evenementsDePage.get('nodechange')?.({ nodeChanges: [{ type: 'DELETE', node: { id, type: 'FRAME', removed: true } }] });
    },
    async attendreLesRetouches() {
      for (const [id, rappel] of temporisations) {
        if (delais.get(id) !== 800) continue;
        temporisations.delete(id);
        rappel();
      }
      for (let tache = 0; tache < 20; tache++) await tourner();
    },
    selectionnerNoeuds(selection: ReturnType<typeof selectionDe>[]) {
      runtime.currentPage.selection = selection;
      evenements.get('selectionchange')!();
    },
    selectionner(id: string, parent?: { type: string }) {
      runtime.currentPage.selection = [selectionDe(id, parent)];
      evenements.get('selectionchange')!();
    },
    async attendreLaSelection() {
      for (const [id, rappel] of temporisations) {
        if (delais.get(id) !== 200) continue;
        temporisations.delete(id);
        rappel();
      }
      await tourner();
    },
    connecter() {
      stockage.set('depots', [{ repoUrl: 'https://github.com/o/r', baseBranch: 'main', jeton: 'secret-test' }]);
      stockage.set('depotActif', 'github:o/r');
    },
  };
}

for (const [nom, selection, mode] of [
  ['vide', [], 'tokens'],
  ['composant', [selectionDe('a')], 'composant'],
  ['component set', [{ ...selectionDe('jeu'), type: 'COMPONENT_SET', children: [] as unknown[] }], 'composant'],
  ['variant', [selectionDe('variant', { type: 'COMPONENT_SET' })], 'composant'],
  ['calque', [{ ...selectionDe('calque', { type: 'COMPONENT' }), type: 'FRAME' }], 'tokens'],
] as const) {
  test(`le mode d’ouverture sur ${nom} part avant ui-ready et revient quand l’interface est prête`, async () => {
    const h = ouvrir([...selection] as ReturnType<typeof selectionDe>[]);
    const initial = h.messages[0];
    assert.ok(initial?.type === 'mode');
    assert.equal(initial.mode, mode);
    h.messages.length = 0;
    await h.envoyer({ type: 'ui-ready' });
    const repris = h.messages[0];
    assert.ok(repris?.type === 'mode');
    assert.equal(repris.mode, mode);
  });
}

test('la bascule de mode annule l’analyse du composant', async () => {
  const h = ouvrir();
  const attente = differe<ReturnType<typeof resultat>>();
  h.exporte.traiter = () => attente.promesse;
  const analyse = h.envoyer({ type: 'analyser-composant', operation: 1 });
  await tourner();
  await h.envoyer({ type: 'mode', mode: 'tokens' });
  attente.resoudre(resultat('interrompu.json'));
  await analyse;
  await h.envoyer({ type: 'publier', genre: 'component', operation: 2 });
  assert.equal(h.messages.some(({ type }) => type === 'verdict' || type === 'download'), false);
});

test('un message du mode courant conserve l’analyse en cours', async () => {
  const h = ouvrir();
  const attente = differe<ReturnType<typeof resultat>>();
  h.exporte.traiter = () => attente.promesse;
  const analyse = h.envoyer({ type: 'analyser-composant', operation: 1 });
  await tourner();
  await h.envoyer({ type: 'mode', mode: 'composant' });
  attente.resoudre(resultat('exemple.contract.json'));
  await analyse;
  assert.ok(h.messages.some(({ type }) => type === 'verdict'));
});

test('la bascule reste possible pendant une publication et la laisse finir', async () => {
  const h = ouvrirModeTokens();
  await h.envoyer({ type: 'ui-ready' });
  const attente = differe<Awaited<ReturnType<typeof h.publication.traiter>>>();
  h.publication.traiter = () => attente.promesse;
  const publication = publierLesTokens(h);
  await tourner();
  assert.equal(h.appels.publications, 1);
  await h.envoyer({ type: 'mode', mode: 'composant' });
  const bascule = h.messages.filter((m) => m.type === 'mode').at(-1);
  assert.ok(bascule?.type === 'mode');
  assert.equal(bascule.mode, 'composant');
  attente.resoudre({ status: 'created', path: 'tokens.json', pullRequestUrl: 'https://github.com/o/r/pull/1' });
  await publication;
  assert.ok(h.messages.some(({ type }) => type === 'demande'));
  assert.equal(h.messages.some((message) => message.type === 'status' && message.state === 'error'), false);
});

test('désactiver les tokens depuis leur mode annonce le mode Composant', async () => {
  const h = ouvrir([]);
  await h.envoyer({ type: 'ui-ready' });
  await h.envoyer({ type: 'gerer-tokens', valeur: false });
  const modes = h.messages.filter((message) => message.type === 'mode');
  assert.equal(modes.at(-1)?.mode, 'composant');
  assert.equal([...h.stockage.keys()].some((cle) => /mode/i.test(cle)), false);
});

for (const attenteDe of ['depot', 'configuration'] as const) {
  test(`une annulation pendant la lecture ${attenteDe} ne remplace pas la trace précédente`, async () => {
    const h = ouvrir();
    h.connecter();
    await h.envoyer({ type: 'analyser-composant', operation: 1 });
    const traces = h.traces.length;
    h.messages.length = 0;
    const attente = differe<void>();
    if (attenteDe === 'depot') {
      h.lecture.traiter = async () => {
        await attente.promesse;
        return { path: 'exemple.contract.json', layout: { source: 'configuration' } };
      };
    } else {
      const lire = h.runtime.clientStorage.getAsync;
      h.exporte.traiter = async () => {
        h.runtime.clientStorage.getAsync = async (cle) => { await attente.promesse; return lire(cle); };
        return resultat('exemple.contract.json');
      };
    }
    const analyse = h.envoyer({ type: 'analyser-composant', operation: 2 });
    await tourner();
    h.selectionner('b');
    attente.resoudre();
    await analyse;
    assert.equal(h.messages.some(({ type }) => ['mesure', 'verdict', 'download'].includes(type)), false);
    assert.equal(h.traces.length, traces);
  });
}

test('une respiration déjà annulée n’envoie aucun avancement', async () => {
  const h = ouvrir();
  const avancements = () => h.messages.filter(({ type }) => type === 'avancement').length;
  let avant = 0;
  h.exporte.traiter = async (_annoncer, options) => {
    mesure.etape('structure');
    mesure.avancer(1, 2);
    avant = avancements();
    h.selectionner('b');
    const respiration = options!.respirer!();
    for (const rappel of h.temporisations.values()) rappel();
    await respiration;
    return resultat('exemple.contract.json');
  };
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  assert.equal(avancements(), avant);
  assert.equal(statuts(h).at(-1), 'Export annulé. Rien n’a été écrit.');
});

test('un index modifié arrête l’analyse avec une consigne de relance', async () => {
  const h = ouvrir();
  h.exporte.traiter = async () => { throw new IndexModifie(); };
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  assert.match(statuts(h).at(-1) ?? '', /Relancez l’analyse/);
  assert.equal(h.messages.some(({ type }) => ['mesure', 'verdict', 'download'].includes(type)), false);
});

for (const autrePage of [false, true]) {
  test(`la création garde sa cible pendant la résolution, changement de page : ${autrePage}`, async () => {
    const h = ouvrir();
    const page = h.runtime.currentPage;
    const cible = page.selection[0];
    const attente = differe<void>();
    const resoudre = h.resolution.traiter;
    h.resolution.traiter = async () => { await attente.promesse; return resoudre(); };
    let composantAnalyse: unknown;
    let pageAnalysee: unknown;
    h.exporte.traiter = async (_annoncer, options) => {
      composantAnalyse = options?.composant;
      pageAnalysee = options?.page;
      return resultat('exemple.contract.json');
    };
    const creation = h.envoyer({ type: 'creer-regles', operation: 1 });
    await tourner();
    if (autrePage) h.runtime.currentPage = { selection: [] };
    h.selectionner('b');
    attente.resoudre();
    await creation;
    assert.equal(composantAnalyse, cible);
    assert.equal(pageAnalysee, page);
    assert.deepEqual(h.appels.pagesOubliees, [page]);
    assert.equal(h.runtime.currentPage, page);
    assert.equal(page.selection[0], cible);
    assert.equal(h.appels.ecritures, 1);
  });
}

test('un bloc de règles posé pendant la création arrête la pose avant un second bloc', async () => {
  const h = ouvrir();
  Object.assign(h.runtime.currentPage.selection[0], { parent: { type: 'PAGE' } });
  h.exporte.traiter = async () => {
    h.regles.conteneurPendantLAnalyse = {};
    return resultat('exemple.contract.json');
  };
  await h.envoyer({ type: 'creer-regles', operation: 1 });
  assert.equal(h.appels.cibles.length, 1);
  assert.throws(() => (h.appels.cibles[0] as { valider?: () => void }).valider?.(), { message: connexion.CIBLE_DES_REGLES_CHANGEE });
});

test('exporter-orchestration-015 : un homonyme apparu pendant l’analyse arrête la pose', async () => {
  const h = ouvrir();
  Object.assign(h.runtime.currentPage.selection[0], { parent: { type: 'PAGE' } });
  h.exporte.traiter = async () => {
    h.regles.homonymesPendantLAnalyse = ['exemple'];
    return resultat('exemple.contract.json');
  };
  await h.envoyer({ type: 'creer-regles', operation: 1 });
  assert.equal(h.appels.cibles.length, 1);
  assert.throws(() => (h.appels.cibles[0] as { valider?: () => void }).valider?.(), { message: connexion.nomDejaPris(['exemple']) });
});

test('exporter-orchestration-016 : un composant déplacé loin de l’instance vierge retenue arrête la pose', async () => {
  const h = ouvrir();
  const pageA = { type: 'PAGE' };
  const pageB = { type: 'PAGE' };
  const vierge = { id: 'vierge', type: 'INSTANCE', parent: pageA };
  const resoudre = h.resolution.traiter;
  h.resolution.traiter = async () => {
    const { sources, refus } = await resoudre();
    return { sources: { ...(sources as object), aRemplir: vierge }, refus };
  };
  const composant = h.runtime.currentPage.selection[0];
  Object.assign(composant, { parent: pageA });
  await h.envoyer({ type: 'creer-regles', operation: 1 });
  const valider = (h.appels.cibles[0] as { valider?: () => void }).valider;
  assert.doesNotThrow(() => valider?.());
  Object.assign(composant, { parent: pageB });
  assert.throws(() => valider?.(), { message: connexion.CIBLE_DES_REGLES_CHANGEE });
});

test('le composant affiché puis supprimé donne le refus nommé, pas l’erreur de Figma', async () => {
  let supprime = false;
  const illisible = <T,>(valeur: T): T => { if (supprime) throw new Error('The node with id "jeu" does not exist'); return valeur; };
  const variante = { id: 'variante', type: 'COMPONENT', name: 'Taille=S', children: [] as unknown[], parent: null as unknown };
  const { name: _name, ...reste } = selectionDe('jeu');
  const jeu = Object.defineProperties({ ...reste, type: 'COMPONENT_SET' }, {
    removed: { get: () => supprime }, name: { get: () => illisible('Lanternon') }, children: { get: () => illisible([variante]) },
  });
  variante.parent = jeu;
  const h = ouvrir([jeu as unknown as ReturnType<typeof selectionDe>]);
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  h.messages.length = 0;
  supprime = true;
  h.supprimer('jeu');
  await h.attendreLesRetouches();
  const erreurs = h.messages.flatMap((message) => (message.type === 'status' && message.state === 'error' ? [message.text] : []));
  assert.equal(erreurs.length, 1);
  assert.match(erreurs[0], /^Le composant a été supprimé du fichier\./);
});

test('deux demandes simultanées ne lancent qu’une analyse', async () => {
  const h = ouvrir();
  const attente = differe<ReturnType<typeof resultat>>();
  h.exporte.traiter = () => attente.promesse;
  const premiere = h.envoyer({ type: 'analyser-composant', operation: 1 });
  const seconde = h.envoyer({ type: 'analyser-composant', operation: 2 });
  await tourner();
  assert.equal(h.appels.analyses, 1);
  attente.resoudre(resultat('exemple.contract.json'));
  await Promise.all([premiere, seconde]);
});

test('une annulation après la dernière phase interdit le verdict et le téléchargement, puis permet une nouvelle analyse', async () => {
  const h = ouvrir();
  const attente = differe<ReturnType<typeof resultat>>();
  h.exporte.traiter = () => attente.promesse;
  const analyse = h.envoyer({ type: 'analyser-composant', operation: 1 });
  await tourner();
  h.selectionner('b');
  attente.resoudre(resultat('annule.contract.json'));
  await analyse;
  await h.envoyer({ type: 'publier', genre: 'component', operation: 2 });
  assert.equal(h.messages.some(({ type }) => type === 'verdict' || type === 'download'), false);
  h.exporte.traiter = async () => resultat('nouveau.contract.json');
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  assert.ok(h.messages.some(({ type }) => type === 'verdict'));
});

test('une respiration qui suit un changement de sélection arrête l’analyse, et rien n’est publié', async () => {
  const h = ouvrir();
  let apresLaRespiration = false;
  h.exporte.traiter = async (_annoncer, options) => {
    h.selectionner('b');
    const respiration = options!.respirer!();
    // La respiration est le dernier `setTimeout` posé : le moteur attend qu'il
    // passe, comme le sandbox le ferait après avoir traité la sélection.
    const [id, rappel] = [...h.temporisations].at(-1)!;
    h.temporisations.delete(id);
    rappel();
    await respiration;
    apresLaRespiration = true;
    return resultat('annule.contract.json');
  };
  await h.envoyer({ type: 'analyser-composant', operation: 1 });

  assert.equal(apresLaRespiration, false, 'l’analyse continue après la respiration');
  assert.equal(statuts(h).at(-1), 'Export annulé. Rien n’a été écrit.');
  assert.equal(h.messages.some(({ type }) => type === 'verdict' || type === 'download'), false);
});

for (const pendant of [true, false]) {
  test(`une sélection homonyme change ${pendant ? 'pendant' : 'après'} l’analyse : aucun ancien contrat ne se publie`, async () => {
    const h = ouvrir();
    const attente = differe<ReturnType<typeof resultat>>();
    h.exporte.traiter = () => attente.promesse;
    const analyse = h.envoyer({ type: 'analyser-composant', operation: 1 });
    if (pendant) h.selectionner('b');
    attente.resoudre(resultat('ancien.contract.json'));
    await analyse;
    if (!pendant) h.selectionner('b');
    await h.envoyer({ type: 'publier', genre: 'component', operation: 2 });
    assert.equal(h.messages.some(({ type }) => type === 'download'), false);
  });
}

test('une analyse de composant envoie son avancement, puis sa trace au pied de page et à la console', async () => {
  const h = ouvrir();
  h.connecter();
  h.exporte.traiter = async (annoncer) => {
    mesure.etape('regles');
    mesure.etape('structure');
    mesure.avancer(1, 2);
    (annoncer as (texte: string) => void)('Écriture du contrat…');
    return resultat('exemple.contract.json');
  };
  await h.envoyer({ type: 'analyser-composant', operation: 1 });

  const avancements = h.messages.flatMap((message) => (message.type === 'avancement' ? [message] : []));
  // Poids du banc : 60 pour `signature`, 8 pour `sujet`, 1 pour `regles`, 1 pour `structure`, 40 pour `controle`, 6 pour `depot`.
  assert.deepEqual(avancements.map(({ fraction, fait, total }) => ({ fraction, fait, total })), [
    { fraction: 0, fait: undefined, total: undefined },
    { fraction: 60 / 116, fait: 1, total: 1 },
    { fraction: 69.5 / 116, fait: 1, total: 2 },
    { fraction: 70 / 116, fait: undefined, total: undefined },
    { fraction: 110 / 116, fait: undefined, total: undefined },
  ]);
  assert.ok(avancements.every(({ operation }) => operation === 1));

  const rangDuVerdict = h.messages.findIndex(({ type }) => type === 'verdict');
  const rangDeLaMesure = h.messages.findIndex(({ type }) => type === 'mesure');
  assert.ok(rangDuVerdict >= 0 && rangDeLaMesure > rangDuVerdict, 'la trace suit le verdict');
  const envoyee = h.messages[rangDeLaMesure] as Extract<PluginMessage, { type: 'mesure' }>;
  assert.deepEqual(envoyee.trace.etapes.map(({ nom }) => nom), ['signature', 'sujet', 'regles', 'structure', 'sujet', 'controle', 'depot']);
  assert.deepEqual(h.traces.map((trace) => JSON.parse(trace)), [envoyee.trace]);
});

/** Rend la durée réellement passée : sous charge, elle dépasse `ms`. */
function calculerSansContact(ms: number): number {
  const debut = Date.now();
  while (Date.now() - debut < ms) { /* le sandbox calcule sans parler à l'interface */ }
  return Date.now() - debut;
}

test('la trace relève le temps passé à rendre la main et le plus long silence envers l’interface', async () => {
  const h = ouvrir();
  h.connecter();
  h.exporte.traiter = async (annoncer, options) => {
    (annoncer as (texte: string) => void)('Lecture des règles d’usage…');
    const respiration = options!.respirer!();
    const [id, rappel] = [...h.temporisations].at(-1)!;
    h.temporisations.delete(id);
    rappel();
    await respiration;
    avant = calculerSansContact(40);
    (annoncer as (texte: string) => void)('Écriture du contrat…');
    apres = calculerSansContact(40);
    return resultat('exemple.contract.json');
  };
  let avant = 0;
  let apres = 0;
  await h.envoyer({ type: 'analyser-composant', operation: 1 });

  // L'annonce coupe le calcul en deux silences : le plus long couvre au moins l'un d'eux, jamais leur somme.
  const envoyee = h.messages.find(({ type }) => type === 'mesure') as Extract<PluginMessage, { type: 'mesure' }>;
  const { plusLongSilenceMs = 0, msEnRespiration } = envoyee.trace.compteurs;
  assert.ok(plusLongSilenceMs >= Math.min(avant, apres) && plusLongSilenceMs < avant + apres, `${plusLongSilenceMs} ms de silence pour ${avant} + ${apres} ms`);
  assert.equal(typeof msEnRespiration, 'number');
});

test('une analyse annulée ou en échec ne pose aucune trace', async () => {
  const h = ouvrir();
  const attente = differe<ReturnType<typeof resultat>>();
  h.exporte.traiter = () => attente.promesse;
  const analyse = h.envoyer({ type: 'analyser-composant', operation: 1 });
  await tourner();
  h.selectionner('b');
  attente.resoudre(resultat('annule.contract.json'));
  await analyse;

  h.exporte.traiter = async () => {
    throw new Error('panne');
  };
  await h.envoyer({ type: 'analyser-composant', operation: 2 });
  assert.equal(h.messages.some(({ type }) => type === 'mesure'), false);
  assert.deepEqual(h.traces, []);
});

test('une panne du stockage pendant l’enregistrement rend une erreur générale', async () => {
  const h = ouvrir();
  h.runtime.clientStorage.setAsync = async () => { throw new Error('stockage indisponible'); };
  await h.envoyer({ type: 'enregistrer-depot', requete: 1, carte: 'c', settings: { repoUrl: 'https://github.com/o/r', baseBranch: 'main', jeton: 'secret-test' }, id: null });
  assert.ok(h.messages.some((message) => message.type === 'depot-enregistre' && /stockage du plugin a refusé/.test(message.erreurs.general ?? '')));
  assert.doesNotMatch(JSON.stringify(h.messages), /secret-test/);
});

test('une panne de lecture du stockage pendant la publication conserve le téléchargement', async () => {
  const h = ouvrir([]);
  await h.envoyer({ type: 'ui-ready' });
  h.runtime.clientStorage.getAsync = async () => { throw new Error('stockage indisponible'); };
  await publierLesTokens(h);
  assert.ok(h.messages.some(({ type }) => type === 'download'));
  assert.ok(h.messages.some((message) => message.type === 'status' && message.state === 'error'));
});

test('publier les tokens hors du mode Tokens termine la demande par un message', async () => {
  const h = ouvrir();
  await h.envoyer({ type: 'publier', genre: 'tokens', operation: 2, empreinte: null });
  assert.ok(h.messages.some((message) => message.type === 'status' && message.state === 'error'));
  assert.equal(h.messages.some(({ type }) => type === 'download'), false);
});

test('deux publications simultanées ne créent qu’une pull request', async () => {
  const h = ouvrirModeTokens();
  await h.envoyer({ type: 'ui-ready' });
  const attente = differe<Awaited<ReturnType<typeof h.publication.traiter>>>();
  h.publication.traiter = () => attente.promesse;
  const premiere = publierLesTokens(h);
  const seconde = publierLesTokens(h);
  attente.resoudre({ status: 'created', path: 'tokens.json', pullRequestUrl: 'https://github.com/o/r/pull/1' });
  await Promise.all([premiere, seconde]);
  assert.equal(h.appels.publications, 1);
});

test('le même sujet et tous ses variants conservent le résultat', async () => {
  const h = ouvrir();
  const jeu = { ...selectionDe('jeu'), type: 'COMPONENT_SET', name: 'BaliseAction', children: [] as unknown[] };
  h.selectionnerNoeuds([jeu]);
  assert.equal(h.appels.analyses, 0);
  await h.attendreLaSelection();
  assert.equal(h.appels.analyses, 1);
  h.selectionnerNoeuds([jeu]);
  await h.attendreLaSelection();
  h.selectionnerNoeuds([selectionDe('v1', jeu), selectionDe('v2', jeu)]);
  await h.attendreLaSelection();
  assert.equal(h.appels.analyses, 1);
  await h.envoyer({ type: 'publier', genre: 'component', operation: 2 });
  assert.ok(h.messages.some(({ type }) => type === 'download'));
});

/** Les annonces d'un sujet faites dès sa sélection, par identifiant. */
const annonces = (h: ReturnType<typeof ouvrir>) => h.messages.flatMap((m) => (m.type === 'cible' && m.analyseAVenir ? [m.selectionId] : []));

test('P62 5.1 la carte se montre à la sélection, avant le délai et sans lire le dessin', () => {
  const exports: string[] = [];
  const variante = { ...selectionDe('v1'), exportAsync: async () => { exports.push('v1'); return {}; } };
  const jeu = { ...selectionDe('jeu'), type: 'COMPONENT_SET', name: 'BaliseAction', children: [variante, selectionDe('v2')] };
  const h = ouvrir();
  h.selectionnerNoeuds([jeu]);
  const annonce = h.messages.find((m) => m.type === 'cible' && m.analyseAVenir);
  assert.ok(annonce?.type === 'cible');
  assert.equal(annonce.selectionId, 'jeu');
  assert.deepEqual([annonce.cible?.nom, annonce.cible?.genre, annonce.cible?.variants], ['BaliseAction', 'Component set', 2]);
  assert.equal(h.appels.analyses, 0);
  assert.deepEqual(exports, []);
});

test('P62 5.1 revenir au premier composant avant le délai le remontre et relance son analyse', async () => {
  const h = ouvrir();
  const a = selectionDe('a');
  h.selectionnerNoeuds([a]);
  await h.attendreLaSelection();
  h.selectionner('b');
  h.selectionnerNoeuds([a]);
  await h.attendreLaSelection();
  assert.deepEqual(annonces(h), ['a', 'b', 'a']);
  assert.equal(h.messages.filter((m) => m.type === 'cible').at(-1)?.selectionId, 'a');
  assert.equal(h.appels.analyses, 2);
  await h.envoyer({ type: 'publier', genre: 'component', operation: 9 });
  assert.ok(h.messages.some(({ type }) => type === 'download'), 'l’analyse refaite se publie');
});

test('P62 5.1 un composant annoncé puis quitté pour le mode Tokens reprend son analyse au retour', async () => {
  const h = ouvrir([{ ...selectionDe('cadre'), type: 'FRAME' }]);
  await h.envoyer({ type: 'mode', mode: 'composant' });
  h.selectionner('b');
  await h.envoyer({ type: 'mode', mode: 'tokens' });
  await h.attendreLaSelection();
  assert.equal(h.appels.analyses, 0);
  h.runtime.currentPage.selection = [];
  await h.envoyer({ type: 'mode', mode: 'composant' });
  await h.attendreLaSelection();
  assert.equal(h.appels.analyses, 1);
});

test('un composant puis un calque, une sélection vide ou une page gardent le sujet affiché', async () => {
  const h = ouvrir();
  h.selectionner('a');
  await h.attendreLaSelection();
  assert.equal(h.appels.analyses, 1);
  for (const selection of [[{ ...selectionDe('calque'), type: 'FRAME' }], [], [{ ...selectionDe('page'), type: 'PAGE' }]]) {
    h.selectionnerNoeuds(selection);
    await h.attendreLaSelection();
  }
  assert.equal(h.appels.analyses, 1);
  assert.equal(h.messages.filter((m) => m.type === 'cible').at(-1)?.selectionId, 'a');
  await h.envoyer({ type: 'publier', genre: 'component', operation: 2 });
  assert.ok(h.messages.some(({ type }) => type === 'download'));
});

test('7.1 une retouche relance le sujet, trois retouches attendent 800 ms après la dernière', async () => {
  const composant = selectionDe('a');
  const h = ouvrir([composant]);
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  const calque = { id: 'fond', parent: { id: 'variant', parent: composant } };
  h.retoucher(calque);
  await h.attendreLesRetouches();
  assert.equal(h.appels.analyses, 2);
  for (let i = 0; i < 3; i += 1) h.retoucher(calque);
  assert.equal([...h.temporisations.keys()].filter((id) => h.delais.get(id) === 800).length, 1);
  assert.equal(h.appels.analyses, 2);
  await h.attendreLaSelection();
  assert.equal(h.appels.analyses, 2);
  await h.attendreLesRetouches();
  assert.equal(h.appels.analyses, 3);
});

test('7.1 une retouche relance le sujet même quand Figma rend un nouvel objet de page à chaque lecture', async () => {
  const composant = selectionDe('a');
  const h = ouvrir([composant]);
  const page = Object.assign(h.runtime.currentPage, { id: '0:1' });
  Object.defineProperty(h.runtime, 'currentPage', { get: () => ({ ...page }), set() {}, configurable: true });
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  h.retoucher({ id: 'fond', parent: { id: 'variant', parent: composant } });
  await h.attendreLesRetouches();
  assert.equal(h.appels.analyses, 2);
});

test('7.1 une retouche du dessin scellé transmet le nouveau jugement sans geste du designer', async () => {
  const b = ouvrirUnJeu();
  b.sceauDuJeu(await sceauPose(b));
  await b.analyser(contratSerialise());
  assert.deepEqual(jugementsEnvoyes(b), ['valide']);
  calqueDe(b.document, 'v').props.paddingLeft = 15;
  b.h.retoucher({ id: 'v', parent: b.jeu });
  await b.h.attendreLesRetouches();
  assert.deepEqual(jugementsEnvoyes(b), ['valide', 'perime-empreinte']);
});

/** Fait partir les relectures du dessin (1,5 s) posées, puis les relances (800 ms) qu'elles ont programmées. */
async function laisserRelire(h: ReturnType<typeof ouvrir>) {
  for (const [id, rappel] of [...h.temporisations]) {
    if (h.delais.get(id) !== 1500) continue;
    h.temporisations.delete(id);
    rappel();
  }
  // La relecture finie repose son minuteur : son retour dit que la projection est lue.
  const relectureReposee = () => [...h.temporisations.keys()].some((id) => h.delais.get(id) === 1500);
  for (let tour = 0; tour < 500 && !relectureReposee(); tour += 1) await tourner();
  await h.attendreLesRetouches();
}

test('7.1 sans aucun nodechange, la relecture du dessin voit la retouche et transmet le nouveau jugement', async () => {
  const b = ouvrirUnJeu();
  b.sceauDuJeu(await sceauPose(b));
  await b.analyser(contratSerialise());
  await laisserRelire(b.h);
  assert.deepEqual(jugementsEnvoyes(b), ['valide'], 'un dessin inchangé ne relance rien');
  calqueDe(b.document, 'v').props.paddingLeft = 15;
  await laisserRelire(b.h);
  assert.deepEqual(jugementsEnvoyes(b), ['valide', 'perime-empreinte']);
  assert.equal([...b.h.temporisations.keys()].filter((id) => b.h.delais.get(id) === 1500).length, 1, 'une seule relecture reste programmée');
});

test('7.1 un sceau posé par Architect pendant que l’Exporter est ouvert est vu à la relecture', async () => {
  const b = ouvrirUnJeu();
  await b.analyser(contratSerialise());
  assert.deepEqual(jugementsEnvoyes(b), ['absent']);
  b.sceauDuJeu(await sceauPose(b));
  await laisserRelire(b.h);
  assert.deepEqual(jugementsEnvoyes(b), ['absent', 'valide']);
});

test('7.1 la suppression d’un calque du composant analysé relance l’analyse', async () => {
  const calque = { id: 'fond', type: 'FRAME', children: [] };
  const variante = { id: 'variante', type: 'COMPONENT', children: [calque] };
  const composant = { ...selectionDe('jeu'), type: 'COMPONENT_SET', children: [variante] };
  const h = ouvrir([composant]);
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  h.supprimer('hors-du-sujet');
  await h.attendreLesRetouches();
  assert.equal(h.appels.analyses, 1);
  variante.children = [];
  h.supprimer(calque.id);
  await h.attendreLesRetouches();
  assert.equal(h.appels.analyses, 2);
  h.supprimer(calque.id);
  await h.attendreLesRetouches();
  assert.equal(h.appels.analyses, 2);
});

test('7.1 les retouches hors du sujet ne relancent rien', async () => {
  const h = ouvrir();
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  h.retoucher(selectionDe('autre'));
  h.retoucher({ id: 'temoin', parent: h.runtime.currentPage });
  await h.attendreLesRetouches();
  assert.equal(h.appels.analyses, 1);
});

test('7.1 les retouches pendant une publication ou une analyse ne les doublent pas', async () => {
  const composant = selectionDe('a');
  const h = ouvrir([composant]);
  h.connecter();
  const attente = differe<ReturnType<typeof resultat>>();
  h.exporte.traiter = () => attente.promesse;
  const analyse = h.envoyer({ type: 'analyser-composant', operation: 1 });
  await tourner();
  h.retoucher(composant);
  await h.attendreLesRetouches();
  attente.resoudre(resultat('exemple.contract.json'));
  await analyse;
  await h.attendreLesRetouches();
  assert.equal(h.appels.analyses, 1);
  const envoi = differe<Awaited<ReturnType<typeof h.publication.traiter>>>();
  h.publication.traiter = () => envoi.promesse;
  const publication = h.envoyer({ type: 'publier', genre: 'component', operation: 2 });
  await tourner();
  h.retoucher(composant);
  await h.attendreLesRetouches();
  envoi.resoudre({ status: 'created', path: 'exemple.contract.json', pullRequestUrl: 'https://github.com/o/r/pull/1' });
  await publication;
  await h.attendreLesRetouches();
  assert.equal(h.appels.analyses, 1);
  assert.equal(h.appels.publications, 1);
});

test('un autre component set remplace une analyse en cours après le délai', async () => {
  const h = ouvrir();
  const attente = differe<ReturnType<typeof resultat>>();
  const sujets: string[] = [];
  h.exporte.traiter = async (_annoncer, options) => {
    sujets.push(options!.composant!.id);
    return sujets.length === 1 ? attente.promesse : resultat('pastille.contract.json');
  };
  h.selectionner('a');
  await h.attendreLaSelection();
  const jeu = { ...selectionDe('jeu'), type: 'COMPONENT_SET', name: 'Pastille', children: [] as unknown[] };
  h.selectionnerNoeuds([jeu]);
  await h.attendreLaSelection();
  assert.equal(h.appels.analyses, 1);
  attente.resoudre(resultat('balise-action.contract.json'));
  await tourner();
  assert.deepEqual(sujets, ['a', 'jeu']);
  assert.equal(h.messages.filter((m) => m.type === 'verdict').length, 1);
});

test('Actualiser et Publier utilisent l’identifiant affiché après un clic sur un calque', async () => {
  const h = ouvrir();
  const page = h.runtime.currentPage;
  h.exporte.traiter = async (_annoncer, options) => {
    assert.equal(options!.page, page);
    return resultat(`${options!.composant!.id}.contract.json`);
  };
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  h.selectionnerNoeuds([{ ...selectionDe('calque'), type: 'FRAME' }]);
  await h.attendreLaSelection();
  h.runtime.currentPage = { selection: [] };
  await h.envoyer({ type: 'analyser-composant', operation: 2, composantId: 'a' } as UiRequest);
  await h.envoyer({ type: 'publier', genre: 'component', operation: 3, composantId: 'a' } as UiRequest);
  const fichier = h.messages.find((m) => m.type === 'download');
  assert.equal(fichier?.filename, 'a.contract.json');
});

test('Publier refuse un identifiant différent du sujet analysé', async () => {
  const h = ouvrir();
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  await h.envoyer({ type: 'publier', genre: 'component', operation: 2, composantId: 'pastille' });
  assert.equal(h.messages.some((m) => m.type === 'download'), false);
  assert.match(statuts(h).at(-1) ?? '', /Aucune analyse disponible/);
});

test('la dernière sélection pendant la publication attend sa fin', async () => {
  const h = ouvrir();
  h.connecter();
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  const attente = differe<Awaited<ReturnType<typeof h.publication.traiter>>>();
  h.publication.traiter = () => attente.promesse;
  const publication = h.envoyer({ type: 'publier', genre: 'component', operation: 2 });
  await tourner();
  h.selectionner('b');
  await h.attendreLaSelection();
  h.selectionner('c');
  await h.attendreLaSelection();
  assert.equal(h.appels.analyses, 1);
  assert.deepEqual(annonces(h), [], 'la carte garde le composant publié');
  attente.resoudre({ status: 'created', path: 'balise-action.contract.json', pullRequestUrl: 'https://github.com/o/r/pull/1' });
  await publication;
  await tourner();
  assert.equal(h.appels.publications, 1);
  assert.equal(h.appels.analyses, 2);
  assert.equal(h.messages.filter((m) => m.type === 'cible').at(-1)?.selectionId, 'c');
});

test('Tokens ignore la sélection et Composant analyse seulement un nouveau sujet', async () => {
  const h = ouvrir();
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  await h.envoyer({ type: 'mode', mode: 'tokens' });
  h.selectionner('b');
  await h.attendreLaSelection();
  assert.equal(h.appels.analyses, 1);
  await h.envoyer({ type: 'mode', mode: 'composant' });
  await h.attendreLaSelection();
  assert.equal(h.appels.analyses, 2);
  await h.envoyer({ type: 'mode', mode: 'tokens' });
  await h.envoyer({ type: 'mode', mode: 'composant' });
  await h.attendreLaSelection();
  assert.equal(h.appels.analyses, 2);
});

test('un variant analyse son component set et partage son analyse avec l’offre creer-internes', async () => {
  const h = ouvrir();
  const jeu = { ...selectionDe('jeu'), type: 'COMPONENT_SET', name: 'BaliseAction', children: [] as unknown[] };
  const piece = pieceInterne('Pastille', 'Taille', ['S', 'L']);
  h.releve.actuel.conteneurDuComposant = true;
  h.interne.actuel.pourLaPublication.pieces.set(piece.composant.id, piece.analyse);
  let sujet: unknown;
  h.exporte.traiter = async (_annoncer, options) => { sujet = options!.composant; return resultat('balise-action.contract.json'); };
  h.selectionnerNoeuds([selectionDe('v1', jeu)]);
  await h.attendreLaSelection();
  assert.equal(sujet, jeu);
  assert.equal(h.appels.analyses, 1);
  assert.equal(h.messages.filter((m) => m.type === 'cible').at(-1)?.offre, 'creer-internes');
  assert.ok(h.messages.some((m) => m.type === 'verdict'));
});

test('une panne du moteur termine l’analyse et permet de recommencer', async () => {
  const h = ouvrir();
  h.exporte.traiter = async () => { throw new Error('lecture impossible'); };
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  assert.ok(h.messages.some((message) => message.type === 'status' && message.state === 'error'));
  h.exporte.traiter = async () => resultat('exemple.contract.json');
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  assert.ok(h.messages.some(({ type }) => type === 'verdict'));
});

/** Les messages qui libèrent l'interface pour une opération : un statut qui n'est pas « loading », ou un verdict. */
const terminauxDeLOperation = (messages: PluginMessage[], operation: number) => messages.filter((m) =>
  ('operation' in m && m.operation === operation)
  && ((m.type === 'status' && m.state !== 'loading') || m.type === 'verdict'));

for (const geste of ['telecharger-tokens', 'publier'] as const) test(`« ${geste} » après un Actualiser dont la lecture échoue se termine par un statut`, async () => {
  const h = ouvrir([]);
  await h.envoyer({ type: 'ui-ready' });
  await tourner();
  const empreinte = empreinteAffichee(h);
  assert.ok(empreinte, 'précondition : un contenu est affiché');
  const lire = h.runtime.variables.getLocalVariablesAsync;
  h.runtime.variables.getLocalVariablesAsync = async () => { throw new Error('Figma a refusé la lecture'); };
  await h.envoyer({ type: 'actualiser' });
  h.runtime.variables.getLocalVariablesAsync = lire;
  await h.envoyer(geste === 'publier' ? { type: 'publier', genre: 'tokens', operation: 2, empreinte } : { type: 'telecharger-tokens', operation: 2, empreinte });
  await tourner();
  const terminaux = terminauxDeLOperation(h.messages, 2);
  assert.equal(terminaux.length, 1, 'l’opération 2 reste sans réponse : l’interface reste occupée');
  const { destination: _destination, ...statut } = terminaux[0] as PluginMessage & { destination?: string };
  assert.deepEqual(statut, { type: 'status', state: 'error', text: TEXTES.publication.raisons.lectureRelue, operation: 2 });
});

test('deux composants au même nom compacté arrêtent la création des règles, qu’aucun des deux ne lirait', async () => {
  const h = ouvrir();
  h.regles.homonymes = ['exemple'];
  await h.envoyer({ type: 'creer-regles', operation: 1 });
  const terminaux = terminauxDeLOperation(h.messages, 1);
  assert.deepEqual(terminaux.map((terminal) => ({ ...terminal })), [{ type: 'status', state: 'error', text: connexion.nomDejaPris(['exemple']), operation: 1 }]);
  assert.equal(h.appels.cibles.length, 0);
});

test('une création de règles sans cible se termine par un statut qui libère l’interface', async () => {
  const h = ouvrir();
  h.releve.actuel.conteneurDuComposant = true;
  await h.envoyer({ type: 'creer-regles', operation: 1 });
  const terminaux = terminauxDeLOperation(h.messages, 1);
  assert.equal(terminaux.length, 1, 'l’opération 1 reste sur « loading » : l’interface reste occupée');
  assert.deepEqual({ ...terminaux[0] }, { type: 'status', state: 'info', text: connexion.REGLES_DEJA_POSEES, operation: 1 });
  assert.equal(connexion.REGLES_DEJA_POSEES, 'Les règles d’usage de ce composant sont déjà posées. Actualisez dans le plugin pour voir l’état à jour.');
});

test('une analyse demandée pour un composant qui n’est plus affiché reçoit une réponse qui libère l’interface', async () => {
  const h = ouvrir();
  await h.envoyer({ type: 'analyser-composant', operation: 1, composantId: 'disparu' });
  const terminaux = terminauxDeLOperation(h.messages, 1);
  assert.equal(terminaux.length, 1, 'aucun statut ni verdict pour l’opération 1 : l’interface reste sur « Traitement en cours… »');
  assert.deepEqual({ ...terminaux[0] }, { type: 'status', state: 'error', text: connexion.COMPOSANT_PLUS_SELECTIONNE, operation: 1 });
  assert.equal(connexion.COMPOSANT_PLUS_SELECTIONNE, 'Ce composant n’est plus sélectionné. Sélectionnez-le dans Figma, puis analysez de nouveau.');
  assert.equal(h.appels.analyses, 0);
});

test('une configuration enregistrée rend le contenu affiché impropre à publier, et le choix du nouveau dépôt se charge', async () => {
  const h = ouvrir([]);
  await h.envoyer({ type: 'ui-ready' });
  const choix = h.messages.filter(({ type }) => type === 'choix').length;
  await h.envoyer({ type: 'enregistrer-depot', requete: 1, carte: 'c', settings: {
    repoUrl: 'https://github.com/o/r', baseBranch: 'main', jeton: 'secret-test',
  }, id: null });
  await publierLesTokens(h);

  assert.equal(h.appels.publications, 0);
  assert.equal(h.messages.some(({ type }) => type === 'download'), false);
  assert.equal(
    h.messages.filter((message) => message.type === 'status').at(-1)?.text,
    'La destination a changé depuis l’affichage : le dépôt actif est maintenant r. Le plugin charge le choix du nouveau dépôt. Vérifiez les cases dans le plugin avant de publier.',
  );
  assert.ok(h.messages.filter(({ type }) => type === 'choix').length > choix, 'le choix du nouveau dépôt se charge');
  assert.doesNotMatch(JSON.stringify(h.messages), /secret-test/);
});

/**
 * Le jeton change, la destination non : l'analyse reste publiable, et le test
 * de connexion repart.
 */
test('un enregistrement à destination inchangée garde l’analyse', async () => {
  const h = ouvrir();
  h.connecter();
  await h.envoyer({ type: 'ui-ready' });
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  const connexions = h.appels.connexions;
  await h.envoyer({ type: 'enregistrer-depot', requete: 1, carte: 'c', settings: { repoUrl: 'https://github.com/O/R', baseBranch: 'main', jeton: 'nouveau-secret' }, id: 'github:o/r' });
  assert.equal(h.appels.connexions, connexions + 1);
  await h.envoyer({ type: 'publier', genre: 'component', operation: 2 });

  assert.equal(h.appels.publications, 1);
});

test('les messages sans type ou inconnus restent sans effet', async () => {
  const h = ouvrir();
  const avant = h.messages.length;
  for (const message of [null, {}, { type: 'inconnu' }, { type: 'mode', mode: 'inconnu' }]) await h.envoyer(message as UiRequest);
  assert.equal(h.messages.length, avant);
});

/**
 * Le jeton d'un dépôt ne part que vers ce dépôt : la forge est la seule porte
 * vers le réseau, et chaque forge créée relève le projet et le jeton reçus.
 */
test('le jeton du dépôt A n’accompagne aucune requête vers B, avant comme après une bascule', async () => {
  const h = ouvrir();
  h.stockage.set('depots', [
    { repoUrl: 'https://github.com/mon-org/design-system-v3', baseBranch: 'main', jeton: 'ghp_a' },
    { repoUrl: 'https://gitlab.com/mon-groupe/design-system', baseBranch: 'main', jeton: 'glpat-b' },
  ]);
  h.stockage.set('depotActif', 'github:mon-org/design-system-v3');
  await h.envoyer({ type: 'ui-ready' });
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  await h.envoyer({ type: 'publier', genre: 'component', operation: 2 });
  // Une autre fenêtre du plugin active B.
  h.stockage.set('depotActif', 'gitlab:mon-groupe/design-system');
  await h.envoyer({ type: 'analyser-composant', operation: 3 });
  await h.envoyer({ type: 'publier', genre: 'component', operation: 4 });

  const recus = new Set(h.appels.jetons);
  assert.deepEqual([...recus].sort(), ['mon-groupe/design-system glpat-b', 'mon-org/design-system-v3 ghp_a']);
  assert.equal(h.appels.publications, 2);
  assert.doesNotMatch(JSON.stringify(h.messages), /ghp_a|glpat-b/);
});

const reglages = (projet: string) => ({ repoUrl: `https://github.com/${projet}`, baseBranch: 'main', jeton: 'secret-test' });
const provenance = (message: PluginMessage) => message as PluginMessage & { destination?: string; operation?: number };

/**
 * E6. Le premier jeton répond lentement « connecté », le second vite « jeton
 * refusé » : la pastille finale décrit le jeton enregistré en dernier.
 */
test('deux enregistrements rapprochés : la pastille décrit le second, et le test périmé ne poste rien', async () => {
  const h = ouvrir();
  const lent = differe<Diagnostic>();
  h.connecter();
  h.connexionDe.traiter = async ({ jeton }) => (jeton === 'jeton-lent' ? lent.promesse : { cause: 'jeton-refuse', statut: 401, layout: null });
  const premier = h.envoyer({ type: 'enregistrer-depot', requete: 1, carte: 'c', settings: { ...reglages('o/r'), jeton: 'jeton-lent' }, id: 'github:o/r' });
  await tourner();
  assert.equal(h.appels.connexions, 1);
  await h.envoyer({ type: 'enregistrer-depot', requete: 1, carte: 'c', settings: { ...reglages('o/r'), jeton: 'jeton-rapide' }, id: 'github:o/r' });
  const avant = h.messages.length;
  lent.resoudre({ cause: 'connecte', layout: null });
  await premier;

  assert.deepEqual(h.messages.slice(avant).map(({ type }) => type), []);
  const pastilles = h.messages.flatMap((message) => (message.type === 'connection' ? [message.pastille] : []));
  assert.equal(pastilles.at(-1), 'r : Jeton refusé');
});

/**
 * E7. L'enregistrement part juste avant la publication : la publication lit la
 * nouvelle destination, et le refus nomme ce changement, pas la sélection.
 */
test('une publication croisée avec un enregistrement refuse en nommant la destination', async () => {
  const h = ouvrir();
  h.connecter();
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  await Promise.all([
    h.envoyer({ type: 'enregistrer-depot', requete: 1, carte: 'c', settings: { ...reglages('o/r'), baseBranch: 'develop' }, id: 'github:o/r' }),
    h.envoyer({ type: 'publier', genre: 'component', operation: 2 }),
  ]);

  const textes = h.messages.flatMap((message) => (message.type === 'status' ? [message.text] : []));
  assert.equal(h.appels.publications, 0);
  assert.equal(textes.some((texte) => /La sélection a changé/.test(texte)), false, textes.join(' | '));
  assert.ok(textes.some((texte) => /La destination a changé depuis l.analyse : le dépôt actif est maintenant r\./.test(texte)), textes.join(' | '));
});

for (const issue of ['réussie', 'échouée'] as const) {
  test(`une publication vers A ${issue} après une bascule vers B ne touche ni la pastille ni le verdict de B, et libère l’interface`, async () => {
    const h = ouvrir();
    h.connecter();
    await h.envoyer({ type: 'analyser-composant', operation: 1 });
    const destinationA = provenance(h.messages.find(({ type }) => type === 'verdict')!).destination;
    assert.ok(destinationA);

    const attente = differe<Awaited<ReturnType<typeof h.publication.traiter>>>();
    h.publication.traiter = () => attente.promesse;
    const publication = h.envoyer({ type: 'publier', genre: 'component', operation: 2 });
    await tourner();
    assert.equal(h.appels.publications, 1);
    await h.envoyer({ type: 'supprimer-depot', id: 'github:o/r' });

    const avant = h.messages.length;
    if (issue === 'réussie') attente.resoudre({ status: 'created', path: 'x.contract.json', pullRequestUrl: 'https://github.com/o/r/pull/2' });
    else attente.rejeter(new Error('refus'));
    await publication;
    const apres = h.messages.slice(avant);

    assert.deepEqual(apres.filter(({ type }) => type === 'connection' || type === 'settings' || type === 'depot'), []);
    for (const message of apres.filter(({ type }) => ['verdict', 'status', 'log', 'demande'].includes(type))) {
      assert.equal(provenance(message).destination, destinationA, message.type);
      assert.equal(provenance(message).operation, 2, message.type);
    }
    assert.ok(apres.some((message) => message.type === 'status' && message.state !== 'loading'));
    const verdict = apres.find((message) => message.type === 'verdict');
    if (verdict?.type === 'verdict') assert.notEqual(verdict.action, 'Réessayer la publication');
  });
}

const statuts = (h: ReturnType<typeof ouvrir>) => h.messages.flatMap((message) => (message.type === 'status' ? [message.text] : []));

test('gestion des tokens désactivée : aucune lecture des variables à l’ouverture', async () => {
  const h = ouvrir([]);
  h.stockage.set('gestionDesTokens', false);
  await h.envoyer({ type: 'ui-ready' });

  assert.equal(h.lecturesDuMode.variables, 0);
  assert.equal(h.messages.some(({ type }) => type === 'collections' || type === 'contenu-construit'), false);
  const reglages = h.messages.find((message) => message.type === 'settings');
  assert.ok(reglages?.type === 'settings');
  assert.equal(reglages.settings.tokens, false);
});

test('gestion des tokens désactivée : la publication et le téléchargement des tokens sont refusés', async () => {
  const h = ouvrir([]);
  await h.envoyer({ type: 'ui-ready' });
  h.stockage.set('gestionDesTokens', false);
  await publierLesTokens(h, 2);
  await telechargerLesTokens(h, 3);

  assert.equal(h.appels.publications, 0);
  assert.equal(h.messages.some(({ type }) => type === 'download'), false);
  assert.deepEqual(statuts(h).filter((texte) => /Gérer les tokens/.test(texte)).length, 2);
  const refus = h.messages.flatMap((message) => (message.type === 'status' && /Gérer les tokens/.test(message.text) ? [message.refus] : []));
  assert.deepEqual(JSON.parse(JSON.stringify(refus)), [{ objets: [] }, { objets: [] }]);
});

test('gestion des tokens désactivée : l’analyse d’un composant ne lit pas l’état des tokens, et son extraction a lieu', async () => {
  const h = ouvrir();
  h.connecter();
  h.stockage.set('gestionDesTokens', false);
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  h.stockage.delete('gestionDesTokens');
  await h.envoyer({ type: 'analyser-composant', operation: 2 });

  assert.equal(h.appels.analyses, 2);
  assert.deepEqual(h.appels.avecTokens, [false, true]);
});

test('une lecture du mode Tokens lancée avant la désactivation ne s’affiche pas après elle', async () => {
  const h = ouvrir([]);
  const lent = differe<void>();
  const lire = h.runtime.variables.getLocalVariablesAsync;
  let lancee = false;
  h.runtime.variables.getLocalVariablesAsync = async () => { lancee = true; await lent.promesse; return lire(); };
  const ouverture = h.envoyer({ type: 'ui-ready' });
  await tourner();
  assert.equal(lancee, true);
  await h.envoyer({ type: 'gerer-tokens', valeur: false });
  lent.resoudre();
  await ouverture;

  assert.equal(h.messages.some(({ type }) => type === 'collections' || type === 'contenu-construit'), false);
  assert.equal(h.stockage.get('gestionDesTokens'), false);
});

test('réactiver la gestion des tokens relit les variables du fichier à l’ouverture du mode Tokens', async () => {
  const h = ouvrir();
  h.stockage.set('gestionDesTokens', false);
  await h.envoyer({ type: 'ui-ready' });
  await h.envoyer({ type: 'gerer-tokens', valeur: true });
  assert.equal(h.lecturesDuMode.variables, 0);
  await h.envoyer({ type: 'mode', mode: 'tokens' });

  assert.equal(h.lecturesDuMode.variables, 1);
  assert.ok(h.messages.some(({ type }) => type === 'collections'));
  assert.ok(h.messages.some(({ type }) => type === 'contenu-construit'));
});

test('basculer la gestion des tokens annule une analyse en cours et laisse finir une publication', async () => {
  const h = ouvrir();
  h.connecter();
  const extraction = differe<ReturnType<typeof resultat>>();
  h.exporte.traiter = () => extraction.promesse;
  const analyse = h.envoyer({ type: 'analyser-composant', operation: 1 });
  await tourner();
  await h.envoyer({ type: 'gerer-tokens', valeur: false });
  extraction.resoudre(resultat('exemple.contract.json'));
  await analyse;
  assert.equal(h.messages.some(({ type }) => type === 'verdict'), false);
  assert.equal(statuts(h).at(-1), 'Analyse annulée : les réglages du plugin ont changé. Relancez l’analyse.');

  h.exporte.traiter = async () => resultat('exemple.contract.json');
  await h.envoyer({ type: 'analyser-composant', operation: 2 });
  const envoi = differe<Awaited<ReturnType<typeof h.publication.traiter>>>();
  h.publication.traiter = () => envoi.promesse;
  const publication = h.envoyer({ type: 'publier', genre: 'component', operation: 3 });
  await tourner();
  await h.envoyer({ type: 'gerer-tokens', valeur: true });
  envoi.resoudre({ status: 'created', path: 'x.contract.json', pullRequestUrl: 'https://github.com/o/r/pull/3' });
  await publication;
  assert.equal(h.appels.publications, 1);
  assert.match(statuts(h).at(-1) ?? '', /Pull request créée/);
});

test('une analyse faite avant un changement du réglage des tokens ne se publie pas', async () => {
  const h = ouvrir();
  h.connecter();
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  await h.envoyer({ type: 'gerer-tokens', valeur: false });
  await h.envoyer({ type: 'publier', genre: 'component', operation: 2 });

  assert.equal(h.appels.publications, 0);
  assert.equal(statuts(h).at(-1), 'La destination a changé depuis l’analyse : la gestion des tokens a changé. Relancez l’analyse.');
});

/**
 * La modification a lu la liste avant la suppression ; sa propre écriture est
 * retenue jusqu'à ce que la suppression ait pu passer. Sans file, elle ferait
 * revenir l'entrée, jeton compris.
 */
test('une suppression et une modification envoyées ensemble ne font pas revenir l’entrée', async () => {
  const h = ouvrir();
  h.connecter();
  await tourner();
  const ecrire = h.runtime.clientStorage.setAsync;
  const retenue = differe<void>();
  let premiere = true;
  h.runtime.clientStorage.setAsync = async (cle: string, valeur: unknown) => {
    if (cle === 'depots' && premiere && (valeur as unknown[]).length > 0) {
      premiere = false;
      await retenue.promesse;
    }
    return ecrire(cle, valeur);
  };
  const modification = h.envoyer({ type: 'enregistrer-depot', requete: 1, carte: 'c', settings: { ...reglages('o/r'), jeton: 'autre-secret' }, id: 'github:o/r' });
  const suppression = h.envoyer({ type: 'supprimer-depot', id: 'github:o/r' });
  await tourner();
  retenue.resoudre();
  await Promise.all([modification, suppression]);

  assert.deepEqual(h.stockage.get('depots'), []);
  assert.equal(h.stockage.has('depotActif'), false);
});

test('un échec d’écriture ne bloque pas la demande suivante', async () => {
  const h = ouvrir();
  await tourner();
  const ecrire = h.runtime.clientStorage.setAsync;
  let pannes = 1;
  h.runtime.clientStorage.setAsync = async (cle: string, valeur: unknown) => {
    if (pannes > 0) { pannes -= 1; throw new Error('stockage indisponible'); }
    return ecrire(cle, valeur);
  };
  await h.envoyer({ type: 'enregistrer-depot', requete: 1, carte: 'c', settings: reglages('o/r'), id: null });
  assert.ok(h.messages.some((message) => message.type === 'depot-enregistre' && /stockage du plugin a refusé/.test(message.erreurs.general ?? '')));
  await h.envoyer({ type: 'enregistrer-depot', requete: 1, carte: 'c', settings: reglages('o/r'), id: null });
  assert.equal(h.stockage.get('depotActif'), 'github:o/r');
});

/**
 * Le premier dépôt s'écrit, puis devient actif : une analyse demandée entre
 * les deux écritures attend la fin de l'enregistrement.
 */
test('une lecture n’observe pas une activation à moitié écrite', async () => {
  const h = ouvrir();
  await tourner();
  const ecrire = h.runtime.clientStorage.setAsync;
  const liste = differe<void>();
  h.runtime.clientStorage.setAsync = async (cle: string, valeur: unknown) => {
    await ecrire(cle, valeur);
    if (cle === 'depots') await liste.promesse;
  };
  const enregistrement = h.envoyer({ type: 'enregistrer-depot', requete: 1, carte: 'c', settings: reglages('o/r'), id: null });
  await tourner();
  const analyse = h.envoyer({ type: 'analyser-composant', operation: 1 });
  await tourner();
  liste.resoudre();
  await Promise.all([enregistrement, analyse]);
  const verdict = h.messages.find((message) => message.type === 'verdict');
  assert.ok(verdict?.type === 'verdict');
  assert.equal(verdict.code, 'a-publier');
});

test('une modification ne change pas l’adresse d’un dépôt, et l’identité se compare en minuscules', async () => {
  const h = ouvrir();
  h.connecter();
  await h.envoyer({ type: 'enregistrer-depot', requete: 1, carte: 'c', settings: reglages('o/autre'), id: 'github:o/r' });
  await h.envoyer({ type: 'enregistrer-depot', requete: 1, carte: 'c', settings: reglages('O/R'), id: null });
  const erreurs = h.messages.flatMap((message) => (message.type === 'depot-enregistre' ? [message.erreurs.repoUrl] : []));
  assert.equal(erreurs.length, 2);
  assert.match(erreurs[0] ?? '', /ne change pas/);
  assert.equal(erreurs[1], 'Ce repository est déjà dans la liste.');
  assert.deepEqual(h.stockage.get('depots'), [{ repoUrl: 'https://github.com/o/r', baseBranch: 'main', jeton: 'secret-test' }]);
  assert.doesNotMatch(JSON.stringify(h.messages), /secret-test/);
});

test('les anciennes clés d’un seul dépôt sont reprises avant toute lecture', async () => {
  const h = ouvrir();
  h.stockage.set('repoUrl', 'https://github.com/o/r');
  h.stockage.set('baseBranch', 'main');
  h.stockage.set('github_pat', 'secret-test');
  await h.envoyer({ type: 'ui-ready' });
  assert.equal(h.stockage.get('depotActif'), 'github:o/r');
  assert.equal(h.stockage.has('github_pat'), false);
  assert.ok(h.appels.jetons.includes('o/r secret-test'));
});

const DEUX_DEPOTS = [
  { repoUrl: 'https://github.com/o/r', baseBranch: 'main', jeton: 'jeton-a' },
  { repoUrl: 'https://gitlab.com/g/p', baseBranch: 'main', jeton: 'glpat-b' },
];

function ouvrirModeTokens(selection: ReturnType<typeof selectionDe>[] = [], depotReel = false, workerAbsent = false) {
  const h = ouvrir(selection, depotReel, workerAbsent);
  h.stockage.set('depots', DEUX_DEPOTS);
  h.stockage.set('depotActif', 'github:o/r');
  return h;
}

function verifierLecturesDuMode(h: ReturnType<typeof ouvrir>, nombre: number) {
  assert.equal(h.lecturesDuMode.demandes, nombre);
  assert.equal(h.lecturesDuMode.fichiers.filter((chemin) => chemin === 'tokens.json').length, nombre);
  assert.equal(h.lecturesDuMode.variables, nombre);
  assert.equal(h.messages.filter(({ type }) => type === 'collections').length, nombre);
}

test('ouvrir le mode Tokens lit le dépôt et les variables et garde leur relevé', async () => {
  const h = ouvrirModeTokens();
  await h.envoyer({ type: 'ui-ready' });
  verifierLecturesDuMode(h, 1);
  const garde = h.lireModeTokens();
  assert.equal(garde.depot.etat, 'lu');
  assert.ok(garde.lecture.variables.length > 0);
  const message = h.messages.find(({ type }) => type === 'collections');
  assert.ok(message?.type === 'collections');
  assert.equal(message.releve, garde.releve);
});

for (const cas of ['composant', 'tokens désactivés'] as const) {
  test(`ouvrir avec ${cas} ne lit pas le mode Tokens`, async () => {
    const h = ouvrirModeTokens(cas === 'composant' ? [selectionDe('a')] : []);
    if (cas === 'tokens désactivés') h.stockage.set('gestionDesTokens', false);
    await h.envoyer({ type: 'ui-ready' });
    verifierLecturesDuMode(h, 0);
    await h.envoyer({ type: 'actualiser' });
    verifierLecturesDuMode(h, 0);
    if (cas === 'tokens désactivés') {
      await h.envoyer({ type: 'mode', mode: 'tokens' });
      verifierLecturesDuMode(h, 0);
    }
  });
}

test('chaque passage de Composant à Tokens relit le dépôt et les variables une fois', async () => {
  const h = ouvrirModeTokens([selectionDe('a')]);
  await h.envoyer({ type: 'ui-ready' });
  for (let nombre = 1; nombre <= 2; nombre += 1) {
    await h.envoyer({ type: 'mode', mode: 'tokens' });
    verifierLecturesDuMode(h, nombre);
    await h.envoyer({ type: 'mode', mode: 'tokens' });
    verifierLecturesDuMode(h, nombre);
    await h.envoyer({ type: 'mode', mode: 'composant' });
  }
});

test('Actualiser relit le mode Tokens, reconstruit le contenu et ne lance aucune analyse', async () => {
  const h = ouvrirModeTokens();
  await h.envoyer({ type: 'ui-ready' });
  assert.equal(h.messages.filter(({ type }) => type === 'contenu-construit').length, 1);
  await h.envoyer({ type: 'actualiser' });
  verifierLecturesDuMode(h, 2);
  assert.equal(h.messages.filter(({ type }) => type === 'contenu-construit').length, 2);
  assert.equal(h.appels.analyses, 0);
});

test('ouvrir Tokens en export local garde les variables sans appeler la forge', async () => {
  const h = ouvrirModeTokens();
  h.stockage.set('exportLocal', true);
  await h.envoyer({ type: 'ui-ready' });
  assert.equal(h.appels.forges, 0);
  assert.deepEqual(h.lecturesDuMode.fichiers, []);
  assert.equal(h.lecturesDuMode.demandes, 0);
  assert.equal(h.lecturesDuMode.variables, 1);
  assert.equal(h.lireModeTokens().depot.etat, 'local');
  assert.equal(h.messages.filter(({ type }) => type === 'collections').length, 1);
});

test('une ErreurDeForge garde le dépôt non lu et transmet les collections sans erreur', async () => {
  const h = ouvrirModeTokens();
  h.forge.lireFichier = async () => { throw new ErreurDeForge('Lecture refusée'); };
  await h.envoyer({ type: 'ui-ready' });
  assert.equal(h.lireModeTokens()?.depot.etat, 'non-lu');
  assert.equal(h.lecturesDuMode.variables, 1);
  assert.equal(h.messages.filter(({ type }) => type === 'collections').length, 1);
  assert.equal(h.messages.some((message) => message.type === 'status' && message.state === 'error'), false);
});

test('un ucm.config.json mal écrit laisse les tokens affichés et dit le dépôt non lu', async () => {
  const h = ouvrirModeTokens();
  h.forge.lireFichier = async (chemin) => chemin === 'ucm.config.json' ? { contenu: '{', version: { commitId: 'c', lastCommitId: 'l' } } : null;
  await h.envoyer({ type: 'ui-ready' });
  assert.equal(h.messages.filter(({ type }) => type === 'collections').length, 1);
  const depot = h.lireModeTokens()?.depot;
  assert.ok(depot?.etat === 'non-lu');
  assert.match(depot.raison, /ucm\.config\.json/);
});

const testsDe = (h: ReturnType<typeof ouvrir>, id: string) => h.messages.flatMap((message) => (
  message.type === 'depot-teste' && message.id === id ? [message] : []
));

test('enregistrer un dépôt inactif teste ce dépôt pour sa carte, et ne vide aucune analyse', async () => {
  const h = ouvrir();
  h.connecter();
  await h.envoyer({ type: 'ui-ready' });
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  const pastilles = h.messages.filter(({ type }) => type === 'connection').length;
  h.connexionDe.traiter = async ({ jeton }) => (jeton === 'glpat-b' ? { cause: 'jeton-refuse', statut: 401, layout: null } : { cause: 'connecte', layout: null });
  await h.envoyer({ type: 'enregistrer-depot', requete: 1, carte: 'nouvelle-1', id: null, settings: { repoUrl: 'https://gitlab.com/g/p', baseBranch: 'main', jeton: 'glpat-b' } });

  const reponse = h.messages.find((message) => message.type === 'depot-enregistre');
  assert.deepEqual(JSON.parse(JSON.stringify(reponse)), { type: 'depot-enregistre', requete: 1, carte: 'nouvelle-1', id: 'gitlab:g/p', erreurs: {} });
  assert.deepEqual(testsDe(h, 'gitlab:g/p').map(({ statut }) => statut), ['Connexion…', 'Jeton refusé']);
  assert.ok(h.appels.jetons.includes('g/p glpat-b'));
  // La pastille décrit toujours le dépôt actif : aucun message ne la change.
  assert.equal(h.messages.filter((message) => message.type === 'connection').length, pastilles);
  await h.envoyer({ type: 'publier', genre: 'component', operation: 2 });
  assert.equal(h.appels.publications, 1);
});

test('le test d’une carte périmé par une suppression ne s’affiche pas', async () => {
  const h = ouvrir();
  h.stockage.set('depots', DEUX_DEPOTS);
  h.stockage.set('depotActif', 'github:o/r');
  const lent = differe<Diagnostic>();
  h.connexionDe.traiter = async ({ jeton }) => (jeton === 'glpat-b' ? lent.promesse : { cause: 'connecte', layout: null });
  const enregistrement = h.envoyer({ type: 'enregistrer-depot', requete: 1, carte: 'gitlab:g/p', id: 'gitlab:g/p', settings: { repoUrl: 'https://gitlab.com/g/p', baseBranch: 'develop', jeton: '' } });
  await tourner();
  await tourner();
  assert.deepEqual(testsDe(h, 'gitlab:g/p').map(({ statut }) => statut), ['Connexion…']);
  await h.envoyer({ type: 'supprimer-depot', id: 'gitlab:g/p' });
  lent.resoudre({ cause: 'connecte', layout: null });
  await enregistrement;
  assert.deepEqual(testsDe(h, 'gitlab:g/p').map(({ statut }) => statut), ['Connexion…']);
});

test('« Se connecter » change la destination, teste le nouveau dépôt actif, et sa carte reçoit le test', async () => {
  const h = ouvrir();
  h.stockage.set('depots', DEUX_DEPOTS);
  h.stockage.set('depotActif', 'github:o/r');
  await h.envoyer({ type: 'ui-ready' });
  await h.envoyer({ type: 'activer-depot', id: 'gitlab:g/p' });

  assert.equal(h.stockage.get('depotActif'), 'gitlab:g/p');
  const reglages = h.messages.filter((message) => message.type === 'settings').at(-1);
  assert.ok(reglages?.type === 'settings');
  assert.equal(reglages.settings.actif, 'gitlab:g/p');
  assert.equal(h.appels.jetons.at(-1), 'g/p glpat-b');
  assert.equal(testsDe(h, 'gitlab:g/p').at(-1)?.statut, 'Connecté');
});

test('un dépôt actif retiré laisse le repli « aucun dépôt actif » quand d’autres restent', async () => {
  const h = ouvrir();
  h.stockage.set('depots', DEUX_DEPOTS);
  h.stockage.set('depotActif', 'github:o/r');
  await h.envoyer({ type: 'supprimer-depot', id: 'github:o/r' });
  const depot = h.messages.filter((message) => message.type === 'depot').at(-1);
  assert.ok(depot?.type === 'depot');
  assert.equal(depot.repli, 'aucun-actif');
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  const verdict = h.messages.find((message) => message.type === 'verdict');
  assert.match(verdict?.type === 'verdict' ? verdict.texte : '', /^Aucun dépôt actif\. Le contrat sera téléchargé/);
});

const pastillesDe = (h: ReturnType<typeof ouvrir>) => h.messages.flatMap((message) => (message.type === 'connection' ? [message.pastille] : []));
const etatDeLaPastille = (h: ReturnType<typeof ouvrir>) => h.messages
  .flatMap((message) => (message.type === 'connection' ? [message.state] : [])).at(-1);

/**
 * Deux générations se croisent : `generationDeConnexion` pour la pastille et la
 * destination, `generationsDesDepots` pour chaque carte. Une demande qui périme
 * l'une pendant que l'autre attend la forge doit laisser la pastille et toutes
 * les cartes encore listées sur un état terminal. Sans cette loi, un test
 * périmé des deux côtés ne laisserait aucun message pour remplacer son
 * « Connexion… », et l'interface resterait sur une attente qui ne finit pas.
 */
function verifierLesAttentes(h: ReturnType<typeof ouvrir>, croisement: string): void {
  assert.notEqual(etatDeLaPastille(h), 'checking', `${croisement} : la pastille reste sur Connexion…`);
  for (const { id } of derniersReglages(h).depots) {
    assert.notEqual(testsDe(h, id).at(-1)?.etat, 'checking', `${croisement} : la carte ${id} reste sur Connexion…`);
  }
}

/**
 * Enregistre le dépôt GitLab, dont le test reste en vol, envoie la demande qui
 * croise ce test, puis laisse le test rendre son résultat.
 */
async function croiserLeTestDeLaCarte(demande: UiRequest): Promise<ReturnType<typeof ouvrir>> {
  const h = ouvrir();
  h.stockage.set('depots', DEUX_DEPOTS);
  h.stockage.set('depotActif', 'github:o/r');
  const lent = differe<Diagnostic>();
  h.connexionDe.traiter = async ({ jeton }) => (jeton === 'glpat-b' ? lent.promesse : { cause: 'connecte', layout: null });
  const enregistrement = h.envoyer({
    type: 'enregistrer-depot', requete: 1, carte: 'gitlab:g/p', id: 'gitlab:g/p',
    settings: { repoUrl: 'https://gitlab.com/g/p', baseBranch: 'develop', jeton: '' },
  });
  await tourner();
  await tourner();
  assert.deepEqual(testsDe(h, 'gitlab:g/p').map(({ statut }) => statut), ['Connexion…']);
  const croisee = h.envoyer(demande);
  await tourner();
  lent.resoudre({ cause: 'connecte', layout: null });
  await enregistrement;
  await croisee;
  return h;
}

test('une demande qui croise le test d’une carte laisse la pastille et les cartes sur un état terminal', async () => {
  for (const [croisement, demande] of [
    ['activer un dépôt', { type: 'activer-depot', id: 'gitlab:g/p' }],
    ['supprimer un autre dépôt', { type: 'supprimer-depot', id: 'github:o/r' }],
    ['basculer l’export local', { type: 'export-local', valeur: true }],
    ['réinitialiser la liste', { type: 'reinitialiser-depots' }],
  ] as [string, UiRequest][]) {
    verifierLesAttentes(await croiserLeTestDeLaCarte(demande), croisement);
  }
});

/**
 * `testerDepot` ne lit que `generationsDesDepots` : la bascule de l'export
 * local, qui ne périme que `generationDeConnexion`, ne l'arrête pas. Son
 * résultat arrive donc après elle, et c'est correct, parce qu'il ne touche que
 * sa carte : la pastille et la destination restent celles de l'export local.
 */
test('un test de carte rendu après la bascule de l’export local ne touche que sa carte', async () => {
  const h = await croiserLeTestDeLaCarte({ type: 'export-local', valeur: true });
  assert.equal(testsDe(h, 'gitlab:g/p').at(-1)?.statut, 'Connecté');
  assert.equal(etatDeLaPastille(h), 'local');
  assert.equal(dernierDepot(h).repli, 'debranche');
});

test('enregistrer un dépôt pendant le test du dépôt actif laisse les deux cartes sur leur résultat', async () => {
  const h = ouvrir();
  h.stockage.set('depots', DEUX_DEPOTS);
  h.stockage.set('depotActif', 'github:o/r');
  const lent = differe<Diagnostic>();
  h.connexionDe.traiter = async ({ jeton }) => (jeton === 'jeton-a' ? lent.promesse : { cause: 'connecte', layout: null });
  const ouverture = h.envoyer({ type: 'ui-ready' });
  await tourner();
  await tourner();
  assert.equal(etatDeLaPastille(h), 'checking');
  const enregistrement = h.envoyer({
    type: 'enregistrer-depot', requete: 1, carte: 'gitlab:g/p', id: 'gitlab:g/p',
    settings: { repoUrl: 'https://gitlab.com/g/p', baseBranch: 'develop', jeton: '' },
  });
  await tourner();
  await tourner();
  lent.resoudre({ cause: 'connecte', layout: null });
  await ouverture;
  await enregistrement;

  verifierLesAttentes(h, 'enregistrer pendant le test du dépôt actif');
  assert.deepEqual(testsDe(h, 'github:o/r').map(({ statut }) => statut), ['Connexion…', 'Connecté']);
  assert.deepEqual(testsDe(h, 'gitlab:g/p').map(({ statut }) => statut), ['Connexion…', 'Connecté']);
});
const derniersReglages = (h: ReturnType<typeof ouvrir>) => {
  const reglagesRecus = h.messages.filter((message) => message.type === 'settings').at(-1);
  assert.ok(reglagesRecus?.type === 'settings');
  return reglagesRecus.settings;
};
const dernierDepot = (h: ReturnType<typeof ouvrir>) => {
  const depot = h.messages.filter((message) => message.type === 'depot').at(-1);
  assert.ok(depot?.type === 'depot');
  return depot;
};

test('export local : aucune opération réseau à l’ouverture, à l’analyse ni à la publication, et le contrat est téléchargé', async () => {
  const h = ouvrir();
  h.connecter();
  h.stockage.set('exportLocal', true);
  await h.envoyer({ type: 'ui-ready' });
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  await h.envoyer({ type: 'publier', genre: 'component', operation: 2 });

  assert.deepEqual([h.appels.forges, h.appels.connexions, h.appels.lectures, h.appels.publications], [0, 0, 0, 0]);
  assert.deepEqual(pastillesDe(h), ['Export en local']);
  assert.equal(dernierDepot(h).repli, 'debranche');
  const verdict = h.messages.find((message) => message.type === 'verdict');
  assert.equal(verdict?.type === 'verdict' ? verdict.texte : '', 'Export local. Le contrat sera téléchargé sur votre poste.');
  assert.ok(h.messages.some((message) => message.type === 'log' && message.text === 'Export local : téléchargement sur votre poste.'));
  assert.ok(h.messages.some(({ type }) => type === 'download'));
  assert.equal(h.stockage.get('depotActif'), 'github:o/r');
});

test('export local : enregistrer un dépôt le teste pour sa seule carte, sans toucher au dépôt actif, à la pastille ni à la destination', async () => {
  const h = ouvrir();
  h.connecter();
  h.stockage.set('exportLocal', true);
  await h.envoyer({ type: 'ui-ready' });
  const pastilles = pastillesDe(h).length;
  const depots = h.messages.filter(({ type }) => type === 'depot').length;
  const destination = derniersReglages(h).destination;
  await h.envoyer({ type: 'enregistrer-depot', requete: 1, carte: 'github:o/r', id: 'github:o/r', settings: { ...reglages('o/r'), jeton: 'autre-secret' } });
  await h.envoyer({ type: 'enregistrer-depot', requete: 2, carte: 'nouvelle-1', id: null, settings: { repoUrl: 'https://gitlab.com/g/p', baseBranch: 'main', jeton: 'glpat-b' } });

  assert.deepEqual(testsDe(h, 'github:o/r').map(({ statut }) => statut), ['Connexion…', 'Connecté']);
  assert.deepEqual(testsDe(h, 'gitlab:g/p').map(({ statut }) => statut), ['Connexion…', 'Connecté']);
  assert.equal(h.appels.connexions, 2);
  assert.equal(pastillesDe(h).length, pastilles);
  assert.equal(h.messages.filter(({ type }) => type === 'depot').length, depots);
  assert.equal(derniersReglages(h).destination, destination);
  assert.equal(derniersReglages(h).actif, 'github:o/r');
  assert.equal(h.stockage.get('depotActif'), 'github:o/r');
});

test('en export local, le premier dépôt enregistré ne devient pas actif', async () => {
  const h = ouvrir();
  h.stockage.set('exportLocal', true);
  await h.envoyer({ type: 'enregistrer-depot', requete: 1, carte: 'nouvelle-1', id: null, settings: reglages('o/r') });

  assert.equal(h.stockage.has('depotActif'), false);
  assert.deepEqual(testsDe(h, 'github:o/r').map(({ statut }) => statut), ['Connexion…', 'Connecté']);
  assert.deepEqual(pastillesDe(h), ['Export en local']);
});

test('activer l’export local laisse finir une publication lancée, sans rétablir la connexion', async () => {
  const h = ouvrir();
  h.connecter();
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  const envoi = differe<Awaited<ReturnType<typeof h.publication.traiter>>>();
  h.publication.traiter = () => envoi.promesse;
  const publication = h.envoyer({ type: 'publier', genre: 'component', operation: 2 });
  await tourner();
  await h.envoyer({ type: 'export-local', valeur: true });
  const avant = h.messages.length;
  envoi.resoudre({ status: 'created', path: 'x.contract.json', pullRequestUrl: 'https://github.com/o/r/pull/4' });
  await publication;

  assert.equal(h.appels.publications, 1);
  assert.match(statuts(h).at(-1) ?? '', /Pull request créée/);
  assert.deepEqual(h.messages.slice(avant).filter(({ type }) => type === 'connection' || type === 'settings'), []);
  assert.equal(pastillesDe(h).at(-1), 'Export en local');
});

test('un test de connexion lancé avant l’export local ne rétablit pas l’état connecté', async () => {
  const h = ouvrir();
  h.connecter();
  const lent = differe<Diagnostic>();
  h.connexionDe.traiter = () => lent.promesse;
  const ouverture = h.envoyer({ type: 'ui-ready' });
  await tourner();
  await tourner();
  assert.equal(h.appels.connexions, 1);
  await h.envoyer({ type: 'export-local', valeur: true });
  lent.resoudre({ cause: 'connecte', layout: null });
  await ouverture;

  assert.equal(pastillesDe(h).at(-1), 'Export en local');
  assert.equal(dernierDepot(h).repli, 'debranche');
});

test('une analyse faite vers un dépôt ne se publie pas en export local', async () => {
  const h = ouvrir();
  h.connecter();
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  await h.envoyer({ type: 'export-local', valeur: true });
  await h.envoyer({ type: 'publier', genre: 'component', operation: 2 });

  assert.equal(h.appels.publications, 0);
  assert.equal(h.messages.some(({ type }) => type === 'download'), false);
  assert.equal(statuts(h).at(-1), 'La destination a changé depuis l’analyse : les exports sont téléchargés sur votre poste. Relancez l’analyse.');
});

test('désactiver l’export local rallume le dernier dépôt actif et le teste', async () => {
  const h = ouvrir();
  h.stockage.set('depots', DEUX_DEPOTS);
  h.stockage.set('depotActif', 'gitlab:g/p');
  h.stockage.set('exportLocal', true);
  await h.envoyer({ type: 'ui-ready' });
  assert.equal(h.appels.connexions, 0);
  await h.envoyer({ type: 'export-local', valeur: false });

  assert.equal(h.stockage.get('exportLocal'), false);
  assert.equal(h.appels.jetons.at(-1), 'g/p glpat-b');
  assert.equal(pastillesDe(h).at(-1), 'p connecté');
  assert.equal(testsDe(h, 'gitlab:g/p').at(-1)?.statut, 'Connecté');
});

test('« Se connecter » désactive l’export local', async () => {
  const h = ouvrir();
  h.stockage.set('depots', DEUX_DEPOTS);
  h.stockage.set('depotActif', 'gitlab:g/p');
  h.stockage.set('exportLocal', true);
  await h.envoyer({ type: 'ui-ready' });
  await h.envoyer({ type: 'activer-depot', id: 'github:o/r' });

  assert.equal(h.stockage.get('exportLocal'), false);
  assert.deepEqual([derniersReglages(h).exportLocal, derniersReglages(h).actif], [false, 'github:o/r']);
  assert.equal(pastillesDe(h).at(-1), 'r connecté');
});

/** Les messages d'une opération donnée, dans leur ordre d'envoi. */
const operationDe = (h: ReturnType<typeof ouvrir>, operation: number) => h.messages.filter(
  (message) => (message as { operation?: number }).operation === operation,
);

for (const panne of ['une liste illisible', 'un stockage indisponible'] as const) {
  test(`${panne} après la demande de fusion garde le succès de la publication`, async () => {
    const h = ouvrir();
    h.connecter();
    await h.envoyer({ type: 'ui-ready' });
    await h.envoyer({ type: 'analyser-composant', operation: 1 });
    const getAsync = h.runtime.clientStorage.getAsync;
    h.publication.traiter = async () => {
      if (panne === 'une liste illisible') h.stockage.set('depots', 'corrompu');
      else h.runtime.clientStorage.getAsync = async () => { throw new Error('stockage indisponible'); };
      return { status: 'created', path: 'x.contract.json', pullRequestUrl: 'https://github.com/o/r/pull/1' };
    };
    await h.envoyer({ type: 'publier', genre: 'component', operation: 2 });
    await tourner();
    h.runtime.clientStorage.getAsync = getAsync;

    assert.equal(h.appels.publications, 1);
    const etats = operationDe(h, 2).flatMap((message) => (message.type === 'status' ? [message.state] : []));
    assert.deepEqual(etats, ['loading', 'success']);
    assert.equal(h.messages.some(({ type }) => type === 'download'), false);
    assert.equal(operationDe(h, 2).some(({ type }) => type === 'verdict'), false);
  });
}

test('le succès d’une publication précède le test de connexion qu’elle relance', async () => {
  const h = ouvrir();
  h.connecter();
  await h.envoyer({ type: 'ui-ready' });
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  const lent = differe<Diagnostic>();
  h.connexionDe.traiter = async () => lent.promesse;
  const enVol = h.envoyer({ type: 'publier', genre: 'component', operation: 2 });
  await tourner();
  await tourner();

  const etats = operationDe(h, 2).flatMap((message) => (message.type === 'status' ? [message.state] : []));
  assert.deepEqual(etats, ['loading', 'success']);
  lent.resoudre({ cause: 'connecte', layout: null });
  await enVol;
});

/**
 * Le rafraîchissement qui suit une publication réussie tourne après la fin de
 * l'opération. Sa panne écrivait « la demande n'a pas abouti » sur la carte, par
 * dessus « Pull request créée » et à côté du lien de la demande déjà ouverte.
 */
test('une panne du rafraîchissement après une publication réussie n’écrit rien sur la carte', async () => {
  const h = ouvrir();
  h.connecter();
  await h.envoyer({ type: 'ui-ready' });
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  const lire = h.runtime.clientStorage.getAsync;
  h.runtime.clientStorage.getAsync = async (cle: string) => {
    if (h.appels.publications > 0) throw new Error('stockage indisponible');
    return lire(cle);
  };
  await h.envoyer({ type: 'publier', genre: 'component', operation: 2 });
  await tourner();
  await tourner();
  await tourner();

  const statuts = h.messages.flatMap((message) => (message.type === 'status' ? [message] : []));
  assert.equal(statuts.at(-1)?.state, 'success');
  assert.equal(statuts.at(-1)?.operation, 2);
});

/**
 * Le repli `cleDeDestination(null, true)` ne sert que si la lecture échoue
 * avant tout `settings`. L'interface n'a alors aucune destination courante et
 * n'en compare aucune : le réglage des tokens que ce repli suppose ne décide
 * de rien.
 */
test('une analyse lancée avant tout réglage, sur un stockage en panne, porte le repli sans destination annoncée', async () => {
  const h = ouvrir();
  h.runtime.clientStorage.getAsync = async () => { throw new Error('stockage indisponible'); };
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  assert.equal(h.messages.some(({ type }) => type === 'settings'), false);
  const resultats = operationDe(h, 1);
  assert.ok(resultats.some(({ type }) => type === 'download'));
  for (const message of resultats) {
    assert.equal((message as { destination?: string }).destination, config.cleDeDestination(null, true));
  }
});

test('une demande arrivée pendant la fin d’une publication reçoit une réponse portant son numéro', async () => {
  const h = ouvrir();
  h.connecter();
  await h.envoyer({ type: 'ui-ready' });
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  const lente = differe<void>();
  let apresEchec = false;
  const getAsync = h.runtime.clientStorage.getAsync;
  h.runtime.clientStorage.getAsync = async (cle: string) => {
    if (apresEchec && cle === 'depots') await lente.promesse;
    return getAsync(cle);
  };
  h.publication.traiter = async () => { apresEchec = true; throw new Error('boum'); };
  const publication = h.envoyer({ type: 'publier', genre: 'component', operation: 2 });
  await tourner();
  await tourner();
  // Le statut d'échec ne part pas avant la dernière lecture du sandbox.
  assert.equal(operationDe(h, 2).some((message) => message.type === 'status' && message.state === 'error'), false);

  const analyse = h.envoyer({ type: 'analyser-composant', operation: 3 });
  await tourner();
  assert.deepEqual(
    operationDe(h, 3).map((message) => message.type),
    ['status'],
    'une demande refusée doit répondre, sinon l’interface reste occupée',
  );

  lente.resoudre();
  await Promise.all([publication, analyse]);
});

test('une liste de dépôts illisible dit son constat et son geste, et la réinitialisation rend la liste', async () => {
  const h = ouvrir();
  h.stockage.set('depots', 'corrompu');
  await h.envoyer({ type: 'ui-ready' });

  assert.equal(pastillesDe(h).at(-1), 'Réglages illisibles');
  const constat = h.messages.find((message) => message.type === 'depots-illisibles');
  assert.ok(constat?.type === 'depots-illisibles');
  assert.equal(constat.texte, 'Les dépôts enregistrés ne peuvent pas être lus. Réinitialisez leur liste dans la configuration.');
  assert.ok(constat.geste.includes('Réinitialisez la liste'));
  assert.equal(statuts(h).length, 0, 'aucun statut générique ne recouvre le constat');

  await h.envoyer({ type: 'reinitialiser-depots' });
  assert.deepEqual(h.stockage.get('depots'), []);
  assert.deepEqual(derniersReglages(h).depots, []);
  assert.equal(pastillesDe(h).at(-1), 'Aucun dépôt');
});

/**
 * Les deux écritures d'une activation ne sont pas atomiques : la seconde peut
 * échouer seule. L'interface doit alors montrer le stockage, pas ce qu'elle
 * affichait.
 */
test('une activation dont la seconde écriture échoue rend quand même les réglages du stockage', async () => {
  const h = ouvrir();
  h.stockage.set('depots', [
    { repoUrl: 'https://github.com/o/r', baseBranch: 'main', jeton: 'secret-test' },
    { repoUrl: 'https://github.com/o/autre', baseBranch: 'main', jeton: 'secret-test' },
  ]);
  h.stockage.set('depotActif', 'github:o/r');
  await h.envoyer({ type: 'ui-ready' });
  const setAsync = h.runtime.clientStorage.setAsync;
  h.runtime.clientStorage.setAsync = async (cle: string, valeur: unknown) => {
    if (cle === 'exportLocal') throw new Error('stockage indisponible');
    return setAsync(cle, valeur);
  };
  await h.envoyer({ type: 'activer-depot', id: 'github:o/autre' });

  assert.equal(h.stockage.get('depotActif'), 'github:o/autre');
  assert.equal(derniersReglages(h).actif, 'github:o/autre');
  assert.equal(pastillesDe(h).at(-1), 'autre connecté');
});

test('une suppression dont le retrait du dépôt actif échoue rend quand même les réglages du stockage', async () => {
  const h = ouvrir();
  h.connecter();
  await h.envoyer({ type: 'ui-ready' });
  const deleteAsync = h.runtime.clientStorage.deleteAsync;
  h.runtime.clientStorage.deleteAsync = async (cle: string) => {
    if (cle === 'depotActif') throw new Error('stockage indisponible');
    return deleteAsync(cle);
  };
  await h.envoyer({ type: 'supprimer-depot', id: 'github:o/r' });

  assert.deepEqual(h.stockage.get('depots'), []);
  assert.deepEqual(derniersReglages(h).depots, []);
  assert.equal(pastillesDe(h).at(-1), 'Aucun dépôt');
});

test('le relevé de la page décide de l’offre que la carte du composant reçoit', async () => {
  const h = ouvrir();
  h.releve.actuel = {
    conteneurDuComposant: false, conteneurVierge: null,
    maitreLocal: null, instanceSource: { id: 'i' } as never,
  };
  await h.envoyer({ type: 'ui-ready' });
  await h.attendreLaSelection();

  const cibles = h.messages.filter((message) => message.type === 'cible');
  assert.equal(cibles.at(-1)?.offre, 'creer');
});

test('un variant reçoit l’offre de son component set', async () => {
  const h = ouvrir();
  const jeu = { ...selectionDe('jeu'), type: 'COMPONENT_SET', name: 'BaliseAction', children: [] as unknown[] };
  h.releve.actuel = {
    conteneurDuComposant: false, conteneurVierge: null,
    maitreLocal: null, instanceSource: { id: 'i' } as never,
  };
  h.runtime.currentPage.selection = [
    {
      ...selectionDe('a'),
      id: 'a', type: 'COMPONENT', name: 'Exemple',
      componentPropertyDefinitions: { severity: {} },
      findAll: () => [],
      parent: jeu,
    },
  ];
  await h.envoyer({ type: 'ui-ready' });
  await h.attendreLaSelection();

  const cibles = h.messages.filter((message) => message.type === 'cible');
  assert.equal(cibles.at(-1)?.selectionId, 'jeu');
  assert.equal(cibles.at(-1)?.offre, 'creer');
});

/** Le dernier avertissement posé sous le nom du composant. */
function dernierAvertissement(h: ReturnType<typeof ouvrir>): string | null {
  const cibles = h.messages.filter((message) => message.type === 'cible');
  return cibles.at(-1)?.avertissement ?? null;
}

test('des règles posées qui attendent leur texte ne se disent pas « aucune règle »', async () => {
  // La création vient de poser le conteneur : lui répondre qu'aucune règle ne
  // documente le composant dément la note du succès et cache le geste restant.
  const h = ouvrir();
  h.regles.exploitables = false;
  h.regles.aRediger = 22;
  await h.envoyer({ type: 'ui-ready' });
  await h.attendreLaSelection();

  assert.equal(
    dernierAvertissement(h),
    'Les 22 règles posées portent encore « [À compléter] », donc aucune n’est exportée. '
    + 'Rédigez-les dans Figma, puis relancez l’analyse.',
  );
});

test('une seule règle à rédiger se dit au singulier', async () => {
  const h = ouvrir();
  h.regles.exploitables = false;
  h.regles.aRediger = 1;
  await h.envoyer({ type: 'ui-ready' });
  await h.attendreLaSelection();

  assert.equal(
    dernierAvertissement(h),
    'La règle posée porte encore « [À compléter] », donc elle n’est pas exportée. '
    + 'Rédigez-la dans Figma, puis relancez l’analyse.',
  );
});

test('un composant sans règle à rédiger garde le constat de l’absence', async () => {
  const h = ouvrir();
  h.regles.exploitables = false;
  await h.envoyer({ type: 'ui-ready' });
  await h.attendreLaSelection();

  // L'avertissement nomme le composant : la carte peut porter plusieurs
  // messages, et celui-ci dit lequel attend ses règles.
  assert.match(dernierAvertissement(h) ?? '', /^Le composant « Exemple » n’a pas ses règles d’usage\./);
});

/** Le dernier texte de compte rendu, celui que la carte montre. */
function derniereNote(h: ReturnType<typeof ouvrir>): string | undefined {
  return h.messages.filter((message) => message.type === 'status').at(-1)?.text;
}

/** La carte montre un jeu dont le designer a sélectionné une variante ou un layer. */
function ouvrirSurUnJeu() {
  const h = ouvrir();
  const jeu: any = { ...selectionDe('jeu'), type: 'COMPONENT_SET', name: 'Button', children: [] as unknown[] };
  const variante: any = { ...selectionDe('v1', jeu), name: 'Size=Large' };
  jeu.children.push(variante);
  h.releve.actuel.conteneurDuComposant = false;
  const analyses: unknown[] = [];
  h.exporte.traiter = async (_annoncer: unknown, options: any) => { analyses.push(options?.composant); return resultat('button.contract.json') as any; };
  return { h, jeu, variante, analyses };
}

test('une variante sélectionnée : le bloc créé est celui du jeu affiché, à son nom', async () => {
  const { h, jeu, variante, analyses } = ouvrirSurUnJeu();
  h.selectionnerNoeuds([variante]);
  await h.attendreLaSelection();
  assert.equal(analyses.at(-1), jeu, 'précondition : la carte analyse et affiche le jeu');
  await h.envoyer({ type: 'creer-regles', operation: 2 });
  assert.equal(analyses.at(-1), jeu, 'l’analyse de la création porte sur le jeu');
  const hote = h.appels.cibles[0];
  assert.ok(hote, 'une cible est posée');
  assert.equal(hote.composant, jeu, 'la cible de l’hôte est le jeu, pas la variante');
  assert.equal(hote.modele.nom, 'Button');
});

test('un layer intérieur sélectionné : la création vise encore le jeu affiché', async () => {
  const { h, jeu, analyses } = ouvrirSurUnJeu();
  h.selectionnerNoeuds([jeu]);
  await h.attendreLaSelection();
  const calque: any = { ...selectionDe('calque', jeu.children[0]), type: 'FRAME', name: 'Fond' };
  h.selectionnerNoeuds([calque]);
  await h.attendreLaSelection();
  await h.envoyer({ type: 'creer-regles', operation: 3 });
  const erreurs = h.messages.filter((m: any) => m.type === 'status' && m.state === 'error' && m.operation === 3);
  assert.deepEqual(erreurs, []);
  assert.equal(h.appels.cibles[0]?.composant, jeu);
  assert.equal(analyses.at(-1), jeu);
});

test('« creer-regles » écrit une fois, et relance le relevé de sélection', async () => {
  const h = ouvrir();
  const relevesAvant = h.messages.filter((message) => message.type === 'cible').length;

  await h.envoyer({ type: 'creer-regles', operation: 1 });

  assert.equal(h.appels.ecritures, 1);
  assert.match(derniereNote(h) ?? '', /2 règles posées/);
  assert.ok(h.messages.filter((message) => message.type === 'cible').length > relevesAvant);
  // Le conteneur posé déclare le composant comme dépendance UCM, et la page
  // gardée par l'index l'ignore encore : `nodechange` arrive par lots, trop
  // tard pour l'analyse qui suit immédiatement la création.
  assert.deepEqual(
    h.appels.pagesOubliees,
    [h.runtime.currentPage],
    'la création ne fait pas oublier sa page à l’index',
  );
  // Le contrat porte aussi les propriétés d'un enfant élu wrapper. Le template
  // ne documente que celles que le composant sélectionné déclare, et celles que
  // le relevé du moteur lui attribue : la création ne lit que les premières.
  assert.deepEqual(h.appels.relevesDeProps, [['severity']]);
});

/** Les cibles `@prop` du modèle posé, dans l'ordre où le template les écrit. */
function ciblesPosees(h: ReturnType<typeof ouvrir>): string[] {
  const modelePose = h.appels.modeles.at(-1);
  return (modelePose?.sections ?? [])
    .flatMap((section) => section.elements)
    .flatMap((element) => (element.genre === 'regle' && element.cible ? [element.cible] : []));
}

/** Les points à corriger rendus par la création. */
function points(h: ReturnType<typeof ouvrir>) {
  return h.messages.filter((message) => message.type === 'diagnostic');
}

/** Un relevé d'imbriqués tel que le moteur le rend avec son export. */
const releveAvec = (releve: Partial<{ auParent: string[]; sansRegles: unknown[]; sansPorteur: string[] }>) => ({
  auParent: [], sansRegles: [], sansPorteur: [], ...releve,
});

test('la création garde son succès sans montrer les imbriqués sans règles', async () => {
  const h = ouvrir();
  h.exporte.traiter = async () => ({
    ...resultat('Exemple.contract.json'),
    imbriques: releveAvec({
      sansRegles: [{ nom: 'Pastille', distant: false, cles: ['size', 'label'], nodeIds: ['pastille-1', 'pastille-2'] }],
    }),
  });

  await h.envoyer({ type: 'creer-regles', operation: 1 });

  assert.deepEqual(points(h), []);
  assert.ok(h.messages.some((m) => m.type === 'status' && m.state === 'success'));
  assert.match(derniereNote(h) ?? '', /règles posées/);
});

test('les propriétés qu’une pièce interne prête au parent sont documentées par lui', async () => {
  const h = ouvrir();
  h.exporte.traiter = async () => ({
    ...resultat('Exemple.contract.json'),
    content: JSON.stringify({
      props: {
        severity: { type: 'enum', values: ['info'] },
        taille: { type: 'enum', values: ['small', 'medium'] },
        profondeur: { type: 'enum', values: ['deux'] },
      },
    }),
    imbriques: releveAvec({ auParent: ['taille'] }),
  });

  await h.envoyer({ type: 'creer-regles', operation: 1 });

  // `profondeur` appartient à un imbriqué publié : ses règles la documenteront.
  assert.deepEqual(ciblesPosees(h), ['severity.info', 'taille.small', 'taille.medium']);
  assert.deepEqual(points(h), []);
});

test('le composant garde les pertes et les constats du dessin dans la publication sans les montrer', async () => {
  const h = ouvrir(undefined, true);
  h.connecter();
  const messages = ['Le dégradé de BaliseAction ne sera pas décrit.', 'La couleur de Pastille ne porte pas de variable.'];
  const diagnostics = messages.map((message) => ({ severity: 'warning', message }));
  const content = JSON.stringify({
    name: 'BaliseAction',
    meta: { contractVersion: '15.0', figma: { nodeId: 'balise', fileName: 'Fichier inventé' }, diagnostics },
  });
  const ecritures: Parameters<typeof h.forge.publier>[0][] = [];
  h.forge.publier = async (ecriture) => { ecritures.push(ecriture); return { url: 'https://github.com/o/r/pull/1', creeeLe: null }; };
  h.exporte.traiter = async () => ({
    ...resultat('BaliseAction.contract.json'), content, warningCount: 2, warnings: messages,
  });

  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  await h.envoyer({ type: 'publier', genre: 'component', operation: 2 });

  assert.deepEqual(points(h), []);
  const verdict = h.messages.find((m) => m.type === 'verdict');
  assert.ok(verdict?.type === 'verdict');
  assert.doesNotMatch(verdict.texte, /points? à corriger/);
  assert.equal(ecritures.length, 1);
  assert.equal(ecritures[0].fichiers[0].contenu, content);
  assert.deepEqual(JSON.parse(ecritures[0].fichiers[0].contenu).meta.diagnostics, diagnostics);
  for (const message of messages) assert.ok(ecritures[0].corps.includes(message));
});

test('une collision de contrats reste montrée par le sandbox', async () => {
  const h = ouvrir(undefined, true);
  h.connecter();
  const content = JSON.stringify({ name: 'BaliseAction', meta: { figma: { nodeId: 'balise', fileName: 'Fichier inventé' } } });
  h.exporte.traiter = async () => ({ ...resultat('BaliseAction.contract.json'), content });
  h.forge.lireFichier = async (chemin) => chemin === 'components/BaliseAction/BaliseAction.contract.json'
    ? { contenu: JSON.stringify({ name: 'Pastille', meta: { figma: { nodeId: 'pastille', fileName: 'Fichier inventé' } } }), version: { commitId: 'c', lastCommitId: 'l' } }
    : null;

  await h.envoyer({ type: 'analyser-composant', operation: 1 });

  const refus = h.messages.find((m) => m.type === 'status' && m.state === 'error');
  assert.ok(refus?.type === 'status');
  assert.match(refus.text, /écraserait/);
  assert.ok(refus.text.includes('Pastille'));
  assert.ok(refus.text.includes('BaliseAction'));
  assert.equal(h.messages.some((m) => m.type === 'verdict'), false);
  assert.deepEqual(JSON.parse(JSON.stringify(refus.refus)), { objets: [{ sorte: 'fichier', chemin: 'components/BaliseAction/BaliseAction.contract.json' }] });
});

test('une référence absente des tokens de la base reste montrée par le sandbox', async () => {
  const h = ouvrir(undefined, true);
  h.connecter();
  h.exporte.traiter = async () => ({
    ...resultat('BaliseAction.contract.json'),
    content: JSON.stringify({ name: 'BaliseAction', variantTokens: { default: { background: '{theme.surface.background}' } } }),
  });
  h.forge.lireFichier = async (chemin) => chemin === 'tokens.json' ? { contenu: '{}', version: { commitId: 'c', lastCommitId: 'l' } } : null;

  await h.envoyer({ type: 'analyser-composant', operation: 1 });

  const refus = h.messages.find((m) => m.type === 'status' && m.state === 'error');
  assert.ok(refus?.type === 'status');
  assert.match(refus.text, /variable absente/);
  assert.ok(refus.text.includes('theme.surface.background'));
  assert.equal(h.messages.some((m) => m.type === 'verdict'), false);
  assert.deepEqual(JSON.parse(JSON.stringify(refus.refus)), { objets: [{ sorte: 'fichier', chemin: 'tokens.json' }] });
});

test('les tokens en attente de fusion gardent leur consigne dans le verdict du composant', async () => {
  const h = ouvrir(undefined, true);
  h.connecter();
  h.exporte.traiter = async () => ({ ...resultat('BaliseAction.contract.json'), content: '{"name":"BaliseAction"}' });
  h.forge.demandesOuvertes = async () => [{ branche: exportBranchName('tokens'), url: null, creeeLe: null }];
  h.forge.lireFichier = async (chemin, ref) => chemin === 'tokens.json' && ref
    ? { contenu: '{}', version: { commitId: 'c', lastCommitId: 'l' } } : null;

  await h.envoyer({ type: 'analyser-composant', operation: 1 });

  const verdict = h.messages.find((m) => m.type === 'verdict');
  assert.ok(verdict?.type === 'verdict');
  assert.match(verdict.texte, /tokens ne sont pas encore fusionnés dans le dépôt/);
  assert.match(verdict.texte, /fusionner leur pull request avant celle du composant/);
  assert.equal(verdict.etat, 'warning');
  assert.deepEqual(JSON.parse(JSON.stringify(verdict.refus)), { objets: [{ sorte: 'fichier', chemin: 'tokens.json' }] });
});

test('un ucm.config.json mal formé refuse l’export en nommant ce fichier', async () => {
  const h = ouvrir(undefined, true);
  h.connecter();
  h.exporte.traiter = async () => ({ ...resultat('BaliseAction.contract.json'), content: '{"name":"BaliseAction"}' });
  h.forge.lireFichier = async (chemin) => chemin === 'ucm.config.json' ? { contenu: '{', version: { commitId: 'c', lastCommitId: 'l' } } : null;

  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  const refus = h.messages.find((m) => m.type === 'status' && m.state === 'error');
  assert.ok(refus?.type === 'status');
  assert.match(refus.text, /n'est pas du JSON valide/);
  assert.deepEqual(JSON.parse(JSON.stringify(refus.refus)), { objets: [{ sorte: 'fichier', chemin: 'ucm.config.json' }] });
});

test('un verdict sans consigne et un statut d’échec ne portent pas de refus', async () => {
  const h = ouvrir();
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  for (const message of h.messages) {
    if (message.type === 'verdict') assert.equal(message.refus, undefined);
  }
});

test('un template qui documente tout ne rend aucun point', async () => {
  const h = ouvrir();
  h.exporte.traiter = async () => ({
    ...resultat('Exemple.contract.json'),
    content: JSON.stringify({ props: { severity: { type: 'enum', values: ['info'] } } }),
  });

  await h.envoyer({ type: 'creer-regles', operation: 1 });

  assert.deepEqual(h.messages.filter((message) => message.type === 'diagnostic'), []);
});

test('le modèle vient du contrat analysé, et la création le dit en étapes', async () => {
  const h = ouvrir();
  await h.envoyer({ type: 'creer-regles', operation: 1 });

  assert.equal(h.appels.analyses, 1);
  // Aucune destination : la création ne lit aucun dépôt, et l'interface
  // accepte une étape qui n'en porte pas.
  const etapes = h.messages.filter((message) => message.type === 'phase');
  assert.ok(etapes.length > 0);
  assert.ok(etapes.every((etape) => !('destination' in etape)));
});

test('un refus de résolution n’écrit rien', async () => {
  const h = ouvrir();
  h.resolution.traiter = async () => ({ sources: null, refus: 'Maître introuvable.' });

  await h.envoyer({ type: 'creer-regles', operation: 1 });

  assert.equal(h.appels.ecritures, 0);
  assert.equal(derniereNote(h), 'Maître introuvable.');
});

test('une analyse en cours refuse la création, et la création refuse les deux', async () => {
  const h = ouvrir();
  const analyse = differe<ReturnType<typeof resultat>>();
  h.exporte.traiter = () => analyse.promesse;
  const enCours = h.envoyer({ type: 'analyser-composant', operation: 1 });
  await tourner();

  await h.envoyer({ type: 'creer-regles', operation: 2 });
  assert.equal(h.appels.ecritures, 0);
  assert.equal(derniereNote(h), connexion.OPERATION_DEJA_EN_COURS);
  analyse.resoudre(resultat('Exemple.contract.json'));
  await enCours;

  const creation = differe<{ conteneur: { id: string }; regles: number }>();
  h.creation.traiter = () => creation.promesse;
  const posee = h.envoyer({ type: 'creer-regles', operation: 3 });
  await tourner();
  await h.envoyer({ type: 'analyser-composant', operation: 4 });
  await h.envoyer({ type: 'publier', genre: 'component', operation: 5 });
  assert.equal(derniereNote(h), connexion.OPERATION_DEJA_EN_COURS);
  creation.resoudre({ conteneur: { id: 'c' }, regles: 2 });
  await posee;

  // La création rend la main : sans cela, le plugin resterait inerte jusqu'à
  // sa relance, et rien ne le dirait.
  const analyses = h.appels.analyses;
  await h.envoyer({ type: 'analyser-composant', operation: 6 });
  assert.equal(h.appels.analyses, analyses + 1);
});

test('aucune autre demande n’appelle l’écriture', async () => {
  const h = ouvrir();
  await h.envoyer({ type: 'ui-ready' });
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  await h.envoyer({ type: 'actualiser' });
  await h.envoyer({ type: 'publier', genre: 'component', operation: 3 });
  await h.envoyer({ type: 'montrer-les-calques', nodeIds: [] });

  assert.equal(h.appels.ecritures, 0);
});

test('un changement de sélection pendant la création ne l’annule pas', async () => {
  const h = ouvrir();
  const creation = differe<{ conteneur: { id: string }; regles: number }>();
  h.creation.traiter = () => creation.promesse;
  const posee = h.envoyer({ type: 'creer-regles', operation: 1 });
  await tourner();

  h.selectionner('b');
  creation.resoudre({ conteneur: { id: 'c' }, regles: 2 });
  await posee;

  // Le geste a été demandé sur un composant : changer de sélection pendant
  // qu'il se pose ne le retire pas.
  assert.match(derniereNote(h) ?? '', /2 règles posées/);
});

test('une analyse annulée juste avant n’arrête pas la création', async () => {
  const h = ouvrir();
  const analyse = differe<ReturnType<typeof resultat>>();
  h.exporte.traiter = () => analyse.promesse;
  const annulee = h.envoyer({ type: 'analyser-composant', operation: 1 });
  await tourner();
  h.selectionner('b');
  analyse.resoudre(resultat('Exemple.contract.json'));
  await annulee;

  await h.envoyer({ type: 'creer-regles', operation: 2 });

  assert.equal(h.appels.ecritures, 1);
  assert.match(derniereNote(h) ?? '', /2 règles posées/);
});

test('une écriture qui échoue laisse son message au designer', async () => {
  const h = ouvrir();
  h.creation.traiter = async () => {
    throw new Error('Le conteneur à moitié créé a été supprimé.');
  };

  await h.envoyer({ type: 'creer-regles', operation: 1 });

  assert.equal(derniereNote(h), 'Le conteneur à moitié créé a été supprimé.');
});

/** Un composant interne que son hôte pose, sur une page à lui, avec un choix et sans bloc. */
function pieceInterne(nom: string, axe: string, valeurs: string[]) {
  const page = { id: `page-${nom}`, type: 'PAGE', name: 'Pièces', children: [] as unknown[], selection: [] };
  const composant = {
    id: `piece-${nom}`, type: 'COMPONENT_SET', name: nom, parent: page,
    componentPropertyDefinitions: { [axe]: { type: 'VARIANT', defaultValue: valeurs[0], variantOptions: valeurs } },
  };
  const analyse = {
    props: { [axe.toLowerCase()]: { type: 'enum', values: valeurs.map((v) => v.toLowerCase()) } },
    rules: { sectionFound: false, releve: { conteneurDuComposant: false, conteneurVierge: null, maitreLocal: null, instanceSource: null } },
    pourLaPublication: { componentSet: composant, matrix: { variants: [] }, renvoisDesPieces: new Map() },
  };
  return { page, composant, analyse };
}

test('un hôte documenté offre seulement les règles des composants internes manquants', async () => {
  const h = ouvrir();
  h.releve.actuel.conteneurDuComposant = true;
  const coque = pieceInterne('.Coque', 'Size', ['S', 'L']);
  h.interne.actuel.pourLaPublication.pieces.set(coque.composant.id, coque.analyse);
  await h.envoyer({ type: 'ui-ready' });
  await h.attendreLaSelection();
  assert.equal(h.messages.filter((m) => m.type === 'cible').at(-1)?.offre, 'creer-internes');
  await h.envoyer({ type: 'creer-regles', operation: 1 });
  assert.deepEqual(h.appels.cibles.map((cible) => cible.composant.name), ['.Coque']);
  assert.equal(derniereNote(h), '2 règles posées pour 1 composant interne. Rédigez-les dans Figma, puis relancez l’analyse.');
  coque.analyse.rules.releve.conteneurDuComposant = true;
  h.interne.actuel.pourLaPublication.pieces.clear();
  await h.envoyer({ type: 'ui-ready' });
  assert.equal(h.messages.filter((m) => m.type === 'cible').at(-1)?.offre, null);
});

test('sans règles de l’hôte, les composants internes gardent le bouton de création actuel', async () => {
  const h = ouvrir();
  h.releve.actuel.maitreLocal = {} as ComponentNode;
  const coque = pieceInterne('.Coque', 'Size', ['S', 'L']);
  h.interne.actuel.pourLaPublication.pieces.set(coque.composant.id, coque.analyse);
  await h.envoyer({ type: 'ui-ready' });
  await h.attendreLaSelection();
  assert.equal(h.messages.filter((m) => m.type === 'cible').at(-1)?.offre, 'creer');
});

test('la demande « creer-regles » pose aussi le bloc des composants internes qui laissent un choix', async () => {
  const h = ouvrir();
  const coque = pieceInterne('.Coque', 'Size', ['S', 'L']);
  h.interne.actuel.pourLaPublication.pieces = new Map([[coque.composant.id, coque.analyse]]);

  await h.envoyer({ type: 'creer-regles', operation: 1 });

  assert.equal(h.appels.ecritures, 1, 'un seul geste');
  assert.deepEqual(h.appels.cibles.map((cible) => cible.composant.name), ['Exemple', '.Coque']);
  assert.deepEqual(h.appels.modeles[1].sections.flatMap((section) => section.elements).flatMap((e) => (e.genre === 'regle' && e.cible ? [e.cible] : [])), ['size.s', 'size.l']);
  assert.deepEqual(h.appels.pagesOubliees, [h.runtime.currentPage, coque.page]);
  assert.match(derniereNote(h) ?? '', /^2 règles posées, dont celles de 1 composant interne\. /);
  // Le cadrage ne montre que des nodes de la page courante : le bloc de la pièce est sur la sienne.
  assert.deepEqual([...(h.appels.cadrages.at(-1) ?? [])], [h.runtime.currentPage.selection[0], { id: 'conteneur' }]);
});

test('une création qui vient de poser des blocs fait oublier l’analyse gardée', async () => {
  const h = ouvrir();
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  await h.envoyer({ type: 'creer-regles', operation: 2 });
  h.messages.length = 0;

  await h.envoyer({ type: 'publier', genre: 'component', operation: 3 });

  assert.match(derniereNote(h) ?? '', /Aucune analyse disponible/);
  assert.equal(h.appels.publications, 0);
});

test('une pièce dont le bloc existe, ou qui n’a aucun choix, ne reçoit pas de cible', async () => {
  const h = ouvrir();
  const avecBloc = pieceInterne('.Coque', 'Size', ['S', 'L']);
  avecBloc.analyse.rules.sectionFound = true;
  const sansChoix = pieceInterne('.Voile', 'Property 1', ['Default']);
  h.interne.actuel.pourLaPublication.pieces = new Map([
    [avecBloc.composant.id, avecBloc.analyse], [sansChoix.composant.id, sansChoix.analyse],
  ]);

  await h.envoyer({ type: 'creer-regles', operation: 1 });

  assert.deepEqual(h.appels.cibles.map((cible) => cible.composant.name), ['Exemple']);
  assert.match(derniereNote(h) ?? '', /^2 règles posées\. /);
});

test('l’instance vierge d’une pièce se remplit, et un bloc déjà posé ne se touche pas', async () => {
  const h = ouvrir();
  const coque = pieceInterne('.Coque', 'Size', ['S', 'L']);
  const vierge = { id: 'vierge-coque' };
  (coque.analyse.rules.releve as { conteneurVierge: unknown }).conteneurVierge = vierge;
  const posee = pieceInterne('.Voile', 'Size', ['S', 'L']);
  (posee.analyse.rules.releve as { conteneurDuComposant: boolean }).conteneurDuComposant = true;
  h.interne.actuel.pourLaPublication.pieces = new Map([
    [coque.composant.id, coque.analyse], [posee.composant.id, posee.analyse],
  ]);

  await h.envoyer({ type: 'creer-regles', operation: 1 });

  assert.deepEqual(h.appels.cibles.map((cible) => [cible.composant.name, cible.sources.aRemplir]), [['Exemple', null], ['.Coque', vierge]]);
});

// Le sceau de validation (P34, case 4.1) : le refus d'un composant que le sceau ne couvre pas, du message `publier` au contenu que reçoit la forge.

const cleDeLaRacine = (cle: string) => `${referentiel.ESPACE_ARCHITECT}|${cle}`;
const declarationUcm = referentiel.texteDeLArchitectureDuFichier(true);
const declarationLibre = referentiel.texteDeLArchitectureDuFichier(false);

/** Le contenu analysé que la forge ou le téléchargement doit recevoir tel quel. */
const contratSerialise = (champs: Record<string, unknown> = {}, meta: Record<string, unknown> = {}) => JSON.stringify({
  name: 'BaliseAction', props: { taille: { type: 'enum', values: ['s', 'm'] } }, ...champs,
  meta: { contractVersion: '15.0', exportedAt: '2026-12-08T10:00:00.000Z', figma: { nodeId: 'jeu', fileName: 'Fichier inventé' }, diagnostics: [], ...meta },
});

/** Le sceau qu'Architect poserait sur le dessin, calculé par la projection du socle et le kit. */
const sceauPose = async (b: ReturnType<typeof ouvrirUnJeu>, surcharges: Partial<protocoles.SceauDeValidation> = {}) => protocoles.ecrireLeSceau({
  version: protocoles.VERSION_DU_SCEAU, empreinteVersion: protocoles.VERSION_DE_L_EMPREINTE, moteurVersion: protocoles.VERSION_DU_MOTEUR_DE_VALIDATION,
  date: '2026-12-08T10:00:00.000Z', empreinte: protocoles.empreinteDuComposant(await projeterLeComposant(b.jeu, b.port, { cederSiBesoin() {} })), ignores: [], ...surcharges,
});

/** Le dessin est relu après chaque retouche, comme les propriétés natives de Figma. */
function jeuDeVariants() {
  const document = baliseAction();
  calqueDe(document, 'v').props.paddingLeft = 0;
  const donnees = new Map<string, string>();
  let monde: ReturnType<typeof doubleDuDocument>;
  let signature = '';
  const relire = () => {
    const actuelle = JSON.stringify(document);
    if (actuelle !== signature) { monde = doubleDuDocument(document); signature = actuelle; }
    return monde;
  };
  const jeu = new Proxy({ ...selectionDe('jeu'), ecritures: 0 }, {
    get(cible, cle) {
      if (cle === 'ecritures') return cible.ecritures;
      if (cle === 'getSharedPluginData') return (espace: string, nom: string) => donnees.get(`${espace}|${nom}`) ?? '';
      if (cle === 'setSharedPluginData') return () => { cible.ecritures += 1; };
      if (cle === 'children') return relire().calque('jeu').children.map(exportable);
      return Reflect.get(relire().calque('jeu'), cle);
    },
  });
  const port: PortDeLaProjection = { skipInvisibleInstanceChildren: false, getNodeByIdAsync: async (id) => relire().calque(id) };
  function exportable(noeud: ComponentNode): ComponentNode {
    return new Proxy(noeud, {
      get(cible, cle) {
        if (cle === 'exportAsync') return () => projeterLeComposant(relire().calque(cible.id), port, { cederSiBesoin() {} });
        return Reflect.get(cible, cle);
      },
    });
  }
  return { jeu, donnees, document, port };
}

/** Un fichier déclaré `declaration`, avec ou sans dépôt actif ; sans dépôt, la publication devient le téléchargement local. */
function ouvrirUnJeu({ declaration = declarationUcm, depot = true }: { declaration?: string | null; depot?: boolean } = {}) {
  const { jeu, donnees, document, port } = jeuDeVariants();
  const h = ouvrir([jeu], true);
  Object.assign(h.runtime, port);
  if (depot) h.connecter();
  if (declaration !== null) h.racine.set(cleDeLaRacine(referentiel.CLE_ARCHITECTURE_DU_FICHIER), declaration);
  const publications: string[] = [];
  h.forge.publier = async (ecriture) => { publications.push(ecriture.fichiers[0].contenu); return { url: 'https://github.com/o/r/pull/1', creeeLe: null }; };
  const sceauDuJeu = (texte: string) => donnees.set(cleDeLaRacine(referentiel.CLES_D_ARCHITECT.sceauValidation), texte);
  const ignores = (cles: string[]) => h.racine.set(cleDeLaRacine(referentiel.CLES_D_ARCHITECT.ignorer), JSON.stringify(cles));
  const analyser = async (contenu: string) => {
    h.exporte.traiter = async () => ({ ...resultat('BaliseAction.contract.json'), content: contenu });
    await h.envoyer({ type: 'analyser-composant', operation: 1 });
  };
  const publier = () => h.envoyer({ type: 'publier', genre: 'component', operation: 2 });
  const telechargements = () => h.messages.flatMap((message) => (message.type === 'download' ? [message.content] : []));
  return { h, jeu, document, port, publications, sceauDuJeu, ignores, analyser, publier, telechargements };
}

const sansSceauNiTelechargement = (b: ReturnType<typeof ouvrirUnJeu>, texte: string) => {
  assert.equal(statuts(b.h).at(-1), texte);
  assert.deepEqual(b.publications, []);
  assert.deepEqual(b.telechargements(), []);
};

test('P22 n° 24 relit la marque gardé après l’analyse avant la publication', async () => {
  const b = ouvrirUnJeu({ declaration: null });
  const point = { famille: 'proprietes' as const, titre: '« .Pastille » n’est que dans 1 variant sur 2.', impact: 'La propriété reste sans effet dans l’autre variant.', action: 'Si c’est un oubli, ajoutez l’instance.' };
  const phrase = `${point.titre} ${point.impact} ${point.action}`;
  const moteur = { warnings: [phrase], parties: new Map([[phrase, point]]), localisations: new Map([[phrase, ['jeu']]]) };
  const [constat] = constatsIdentifiesDuMoteur(moteur);
  b.h.interne.actuel = { ...b.h.interne.actuel, ...moteur };
  b.ignores([constat.id]);
  const contenu = contratSerialise();
  b.h.exporte.traiter = async () => ({ ...resultat('BaliseAction.contract.json'), content: contenu, warnings: moteur.warnings });
  await b.h.envoyer({ type: 'analyser-composant', operation: 1 });
  b.h.racine.set(cleDeLaRacine(referentiel.CLES_D_ARCHITECT.justificationsDesIgnores), JSON.stringify({ [constat.id]: { garde: true, date: '2026-12-18' } }));
  let corps = '';
  b.h.forge.publier = async (ecriture) => { corps = ecriture.corps; return { url: 'https://github.com/o/r/pull/1', creeeLe: null }; };
  await b.publier();
  assert.match(corps, /Validé par le designer/);
  assert.ok(corps.includes(`${point.titre} ${point.impact}`));
  assert.doesNotMatch(corps, /Si c’est un oubli|Points à vérifier|### Action/);
});

test('P48 3.2 une analyse partage une seule recherche des textes de règles', async () => {
  const h = ouvrir();
  h.regles.lectureNative = true;
  let recherchesDeTextes = 0;
  const page = Object.assign(h.runtime.currentPage, {
    id: 'page-regles',
    findAllWithCriteria: ({ types }: { types: string[] }) => {
      if (types.includes('TEXT')) recherchesDeTextes += 1;
      return [];
    },
  });
  const composant = page.selection[0] as unknown as ComponentNode;
  h.exporte.traiter = async (_annoncer, options) => {
    const demande = (options as { inventaires?: inventaires.InventairesDeLaDemande }).inventaires;
    const scan = () => extractRules(composant, page as unknown as PageNode);
    await (demande ? demande.reglesDeLaPage(page, composant, scan) : scan());
    return resultat('Exemple.contract.json');
  };
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  assert.equal(h.appels.analyses, 1);
  assert.equal(recherchesDeTextes, 1);
  await h.envoyer({ type: 'analyser-composant', operation: 2 });
  assert.equal(recherchesDeTextes, 2, 'une nouvelle analyse relit la page');
});

for (const depot of [true, false]) {
  test(`P48 3.3 ${depot ? 'Publier' : 'Télécharger'} reprend le jugement sans projection sur un dessin inchangé`, async () => {
    const b = ouvrirUnJeu({ depot });
    const contenu = contratSerialise();
    b.sceauDuJeu(await sceauPose(b));
    await b.analyser(contenu);
    assert.deepEqual(jugementsEnvoyes(b), ['valide']);
    const avant = b.h.appels.verdictsDeSceau;
    await b.publier();
    assert.deepEqual(depot ? b.publications : b.telechargements(), [contenu]);
    assert.equal(b.h.appels.verdictsDeSceau, avant);
  });

  test(`P48 3.3 un sceau retiré après l’analyse refuse ${depot ? 'Publier' : 'Télécharger'}`, async () => {
    const b = ouvrirUnJeu({ depot });
    b.sceauDuJeu(await sceauPose(b));
    await b.analyser(contratSerialise());
    b.sceauDuJeu('');
    await b.publier();
    sansSceauNiTelechargement(b, TEXTES.publication.sceau.absent.complet);
    await b.h.attendreLesRetouches();
    assert.equal(b.h.appels.analyses, 2);
  });
}

for (const [nom, depot] of [['la publication vers le dépôt', true], ['le téléchargement local', false]] as const) {
  test(`un composant scellé passe par ${nom}`, async () => {
    const b = ouvrirUnJeu({ depot });
    const contenu = contratSerialise();
    b.sceauDuJeu(await sceauPose(b));
    await b.analyser(contenu);
    await b.publier();
    assert.deepEqual(depot ? b.publications : b.telechargements(), [contenu]);
    assert.equal(statuts(b.h).some((statut) => Object.values(TEXTES.publication.sceau).some((texte) => texte.complet === statut)), false);
  });

  test(`un padding de 0 à 15 sans token refuse ${nom}`, async () => {
    const b = ouvrirUnJeu({ depot });
    b.sceauDuJeu(await sceauPose(b));
    await b.analyser(contratSerialise());
    assert.deepEqual(jugementsEnvoyes(b), ['valide']);
    calqueDe(b.document, 'v').props.paddingLeft = 15;
    await b.publier();
    sansSceauNiTelechargement(b, TEXTES.publication.sceau['perime-empreinte'].complet);
  });

  for (const [cas, retoucher, accepte] of [
    ['une couleur liée passée en hex brut', (b: ReturnType<typeof ouvrirUnJeu>) => {
      calqueDe(b.document, 'cadre-0').props.fills = [{ type: 'SOLID', color: { r: 0.2, g: 0.3, b: 0.4 } }];
    }, false],
    ['un token remplacé par un autre', (b: ReturnType<typeof ouvrirUnJeu>) => {
      calqueDe(b.document, 'cadre-0').props.fills[0].boundVariables.color.id = 'autre-variable';
    }, false],
    ['un déplacement du jeu sur la page', (b: ReturnType<typeof ouvrirUnJeu>) => {
      Object.assign(calqueDe(b.document, 'jeu').props, { x: 900, y: 450 });
    }, true],
    ['une retouche du rayon de la pièce interne .anneau', (b: ReturnType<typeof ouvrirUnJeu>) => {
      calqueDe(b.document, 'cellule-0').props.cornerRadius = 15;
    }, false],
    ['un changement d’alias dans la library', (b: ReturnType<typeof ouvrirUnJeu>) => {
      const variable = b.document.variables.find((v) => v.id === 'labo-depart')!;
      variable.valuesByMode = { ...variable.valuesByMode, [Object.keys(variable.valuesByMode)[0]]: { type: 'VARIABLE_ALIAS', id: 'labo-arrivee' } };
    }, true],
  ] as const) {
    test(`${cas} ${accepte ? 'permet' : 'refuse'} ${nom}`, async () => {
      const b = ouvrirUnJeu({ depot });
      const contenu = contratSerialise();
      const variable = b.document.variables.find((v) => v.id === 'labo-depart')!;
      variable.remote = true;
      b.document.collections.find((c) => c.id === variable.variableCollectionId)!.remote = true;
      calqueDe(b.document, 'cadre-0').props.fills = [{ type: 'SOLID', color: { r: 0.2, g: 0.3, b: 0.4 }, boundVariables: { color: { type: 'VARIABLE_ALIAS', id: 'labo-depart' } } }];
      b.sceauDuJeu(await sceauPose(b));
      await b.analyser(contenu);
      assert.deepEqual(jugementsEnvoyes(b), ['valide']);
      retoucher(b);
      await b.publier();
      if (accepte) assert.deepEqual(depot ? b.publications : b.telechargements(), [contenu]);
      else sansSceauNiTelechargement(b, TEXTES.publication.sceau['perime-empreinte'].complet);
    });
  }

  test(`un composant sans sceau est refusé par ${nom}`, async () => {
    const b = ouvrirUnJeu({ depot });
    await b.analyser(contratSerialise());
    await b.publier();
    sansSceauNiTelechargement(b, TEXTES.publication.sceau.absent.complet);
  });

  test(`un ignoré retiré après la pose refuse ${nom}`, async () => {
    const b = ouvrirUnJeu({ depot });
    const contenu = contratSerialise();
    b.sceauDuJeu(await sceauPose(b, { ignores: ['C30:fond'] }));
    b.ignores([]);
    await b.analyser(contenu);
    await b.publier();
    sansSceauNiTelechargement(b, TEXTES.publication.sceau['perime-ignores'].complet);
  });
}

test('un ignoré conservé depuis la pose laisse publier, un ignoré ajouté refuse', async () => {
  const b = ouvrirUnJeu();
  const contenu = contratSerialise();
  b.sceauDuJeu(await sceauPose(b, { ignores: ['C30:fond', 'proposition:C31:bord'] }));
  b.ignores(['proposition:C31:bord', 'C30:fond']);
  await b.analyser(contenu);
  await b.publier();
  assert.deepEqual(b.publications, [contenu]);

  const ajoute = ouvrirUnJeu();
  ajoute.sceauDuJeu(await sceauPose(ajoute, { ignores: ['C30:fond'] }));
  ajoute.ignores(['C30:fond', 'C32:bord']);
  await ajoute.analyser(contenu);
  await ajoute.publier();
  sansSceauNiTelechargement(ajoute, TEXTES.publication.sceau['perime-ignores'].complet);
});

test('un sceau d’une autre version de l’empreinte ou du moteur refuse', async () => {
  for (const surcharge of [{ empreinteVersion: protocoles.VERSION_DE_L_EMPREINTE + 1 }, { moteurVersion: protocoles.VERSION_DU_MOTEUR_DE_VALIDATION + 1 }]) {
    const b = ouvrirUnJeu();
    const contenu = contratSerialise();
    b.sceauDuJeu(await sceauPose(b, surcharge));
    await b.analyser(contenu);
    await b.publier();
    sansSceauNiTelechargement(b, TEXTES.publication.sceau['perime-version'].complet);
  }
});

for (const [nom, declaration] of [['sans déclaration', null], ['déclaré libre', declarationLibre]] as const) {
  test(`un fichier ${nom} publie sans sceau, sans calcul d’empreinte et sans état « sans sceau »`, async () => {
    for (const depot of [true, false]) {
      const b = ouvrirUnJeu({ declaration, depot });
      // Un sceau illisible sur le nœud prouve qu'il n'est pas lu.
      b.sceauDuJeu('{illisible');
      const contenu = contratSerialise();
      await b.analyser(contenu);
      await b.publier();
      assert.deepEqual(depot ? b.publications : b.telechargements(), [contenu]);
      assert.equal(b.h.appels.verdictsDeSceau, 0);
      assert.equal(b.h.messages.some((message) => /sceau|validé pour l’export/i.test(JSON.stringify(message))), false);
    }
  });
}

for (const [nom, declaration] of [['future', JSON.stringify({ version: 2, ucm: true })], ['illisible', '{pas du json']] as const) {
  test(`une déclaration ${nom} refuse sans parler du sceau`, async () => {
    for (const depot of [true, false]) {
      const b = ouvrirUnJeu({ declaration, depot });
      const contenu = contratSerialise();
      b.sceauDuJeu(await sceauPose(b));
      await b.analyser(contenu);
      await b.publier();
      sansSceauNiTelechargement(b, connexion.DECLARATION_NON_LISIBLE);
      assert.doesNotMatch(connexion.DECLARATION_NON_LISIBLE, /sceau|valid/i);
      assert.match(connexion.DECLARATION_NON_LISIBLE, /UCM Architect/);
      assert.equal(b.h.appels.verdictsDeSceau, 0);
    }
  });
}

test('une retouche entre l’analyse et Publier refuse', async () => {
  for (const retouche of ['sceau', 'ignores'] as const) {
    for (const depot of [true, false]) {
      const b = ouvrirUnJeu({ depot });
      const contenu = contratSerialise();
      b.sceauDuJeu(await sceauPose(b));
      await b.analyser(contenu);
      assert.equal(b.h.messages.some((message) => message.type === 'verdict'), true, 'l’analyse a abouti');
      if (retouche === 'sceau') b.sceauDuJeu('{illisible');
      else b.ignores(['C30:fond']);
      await b.publier();
      sansSceauNiTelechargement(b, TEXTES.publication.sceau[retouche === 'sceau' ? 'illisible' : 'perime-ignores'].complet);
    }
  }
});

test('le téléchargement de repli d’une analyse en échec ne contourne pas le refus', async () => {
  for (const [scelle, attendu] of [[true, 1], [false, 0]] as const) {
    const b = ouvrirUnJeu();
    const contenu = contratSerialise();
    if (scelle) b.sceauDuJeu(await sceauPose(b));
    b.h.forge.lireFichier = async () => { throw new Error('dépôt injoignable'); };
    await b.analyser(contenu);
    assert.equal(b.telechargements().length, attendu);
  }
});

test('un composant ne dépend pas de ce que le sceau dit des tokens', async () => {
  const b = ouvrirUnJeu();
  await b.h.envoyer({ type: 'mode', mode: 'tokens' });
  await publierLesTokens(b.h);
  assert.equal(b.publications.length, 1);
  assert.equal(b.h.appels.verdictsDeSceau, 0);
});

test('l’Exporter n’écrit jamais de donnée partagée, scellé ou refusé', async () => {
  for (const sceller of [true, false]) {
    const b = ouvrirUnJeu();
    const contenu = contratSerialise();
    if (sceller) b.sceauDuJeu(await sceauPose(b));
    await b.analyser(contenu);
    await b.publier();
    assert.equal(b.jeu.ecritures, 0);
    assert.equal(b.h.appels.ecrituresPartagees, 0);
  }
});

// Le jugement du sceau que l'analyse transmet à l'interface (P23, case 4.4) : le message `sceau`, jamais en dehors de la structure UCM.

const jugementsEnvoyes = (b: ReturnType<typeof ouvrirUnJeu>) => b.h.messages.flatMap((message) => (message.type === 'sceau' ? [message.jugement] : []));

for (const cause of ['absent', 'illisible', 'futur', 'perime-empreinte', 'perime-ignores', 'perime-version'] as const) {
  for (const depot of [true, false]) {
    test(`7.2 ${cause} transmet sa cause et refuse ${depot ? 'Publier' : 'le téléchargement local'} avec son texte`, async () => {
      const b = ouvrirUnJeu({ depot });
      if (cause === 'illisible') b.sceauDuJeu('{illisible');
      else if (cause === 'futur') b.sceauDuJeu(JSON.stringify({ version: protocoles.VERSION_DU_SCEAU + 1 }));
      else if (cause !== 'absent') {
        b.sceauDuJeu(await sceauPose(b, cause === 'perime-version' ? { moteurVersion: protocoles.VERSION_DU_MOTEUR_DE_VALIDATION + 1 } : {}));
        if (cause === 'perime-empreinte') calqueDe(b.document, 'v').props.paddingLeft = 15;
        if (cause === 'perime-ignores') b.ignores(['C30:fond']);
      }
      await b.analyser(contratSerialise());
      assert.deepEqual(jugementsEnvoyes(b), [cause]);
      const resume = b.h.messages.filter((m) => m.type === 'resume-composant').at(-1);
      assert.equal(resume?.controles.find((c: { cle: string }) => c.cle === 'sceau')?.texte, TEXTES.publication.sceau[cause].complet);
      await b.publier();
      sansSceauNiTelechargement(b, TEXTES.publication.sceau[cause].complet);
    });
  }
}

test('en structure UCM, une analyse sans sceau transmet un jugement non valide', async () => {
  const b = ouvrirUnJeu();
  await b.analyser(contratSerialise());
  assert.deepEqual(jugementsEnvoyes(b), ['absent']);
});

test('en structure UCM, un sceau périmé transmet un jugement non valide', async () => {
  const b = ouvrirUnJeu();
  b.sceauDuJeu(await sceauPose(b));
  calqueDe(b.document, 'v').props.paddingLeft = 15;
  await b.analyser(contratSerialise());
  assert.deepEqual(jugementsEnvoyes(b), ['perime-empreinte']);
  const sceaux = b.h.messages.flatMap((message) => (message.type === 'resume-composant' ? message.controles.filter(({ cle }) => cle === 'sceau') : []));
  assert.equal(sceaux[0]?.etat, 'en-cours', 'la bande attend le jugement');
  assert.equal(sceaux.at(-1)?.cause, 'perime-empreinte');
});

test('en structure UCM, un sceau valide transmet un jugement valide', async () => {
  const b = ouvrirUnJeu();
  const contenu = contratSerialise();
  b.sceauDuJeu(await sceauPose(b));
  await b.analyser(contenu);
  assert.deepEqual(jugementsEnvoyes(b), ['valide']);
});

test('une déclaration illisible ou future transmet un jugement de déclaration', async () => {
  for (const declaration of [JSON.stringify({ version: 2, ucm: true }), '{pas du json']) {
    const b = ouvrirUnJeu({ declaration });
    await b.analyser(contratSerialise());
    assert.deepEqual(jugementsEnvoyes(b), ['declaration-illisible']);
  }
});

test('le jugement part avant le verdict, avec la provenance de l’analyse', async () => {
  const b = ouvrirUnJeu();
  await b.analyser(contratSerialise());
  const types = b.h.messages.map((message) => message.type);
  assert.ok(types.indexOf('sceau') >= 0 && types.indexOf('sceau') < types.indexOf('verdict'));
  const message = b.h.messages.find((m) => m.type === 'sceau')!;
  assert.equal(message.operation, 1);
  assert.equal(typeof message.destination, 'string');
});

for (const [nom, declaration] of [['sans déclaration', null], ['déclaré libre', declarationLibre]] as const) {
  test(`un fichier ${nom} ne transmet aucun jugement`, async () => {
    const b = ouvrirUnJeu({ declaration });
    await b.analyser(contratSerialise());
    assert.deepEqual(jugementsEnvoyes(b), []);
    assert.equal(b.h.messages.some((message) => message.type === 'sceau'), false);
  });
}

/** P23, 5.4 : le choix et les derniers envois de tokens sur le poste. */
const choixDeTest = (prefixe: string, exportee = true): format.SelectionDeTokens => ({
  collections: [{ prefixe, ids: [`k-${prefixe}`], exportee }], libraries: [],
});
const choixAffiche = (h: ReturnType<typeof ouvrir>) => {
  const message = h.messages.filter(({ type }) => type === 'choix').at(-1);
  assert.ok(message?.type === 'choix');
  return message;
};

test('P48 2.3 lecture : aucun calcul de tokens dans le sandbox, un instantané par génération', async () => {
  const h = ouvrirModeTokens();
  await h.envoyer({ type: 'ui-ready' });
  assert.deepEqual(h.calculsSandbox, { releves: 0, vues: 0, contenus: 0, changements: 0, annonces: 0, rangements: 0 });
  const lectures = () => h.messages.filter((m) => m.type === 'lecture-tokens');
  assert.equal(lectures().length, 1);
  await h.envoyer({ type: 'actualiser' });
  assert.equal(lectures().length, 2);
  assert.notEqual(lectures()[0].generation, lectures()[1].generation);
});

test('P48 2.3 case : aucun calcul dans le sandbox et un seul rangement du choix', async () => {
  const h = ouvrirModeTokens();
  await h.envoyer({ type: 'ui-ready' });
  const avant = { ...h.calculsSandbox };
  let ecritures = 0;
  const ranger = h.runtime.clientStorage.setAsync;
  h.runtime.clientStorage.setAsync = async (cle, valeur) => { if (cle === 'choixDesTokens') ecritures += 1; await ranger(cle, valeur); };
  await h.envoyer({ type: 'choix', choix: choixDeTest('inventee') });
  assert.deepEqual(h.calculsSandbox, avant);
  assert.equal(ecritures, 1);
  assert.equal([...h.delais.values()].includes(400), false);
});

test('P48 2.3 repli : le routeur sert le même contenu sur la copie gardée et écarte une génération périmée', async () => {
  const h = ouvrirModeTokens();
  await h.envoyer({ type: 'ui-ready' });
  const attendu = contenusConstruits(h).at(-1);
  const lecture = h.messages.find((m) => m.type === 'lecture-tokens');
  assert.ok(lecture?.type === 'lecture-tokens');
  const generation = lecture.generation;
  await h.runtime.ui.onmessage({ type: 'calcul-tokens-repli', requete: { type: 'lecture', generation, demande: 101 } });
  const lue = h.messages.filter((m) => m.type === 'reponse-tokens-repli').at(-1)?.reponse;
  assert.ok(lue?.type === 'lue');
  await h.runtime.ui.onmessage({ type: 'calcul-tokens-repli', requete: { type: 'contenu', generation, demande: 102, choix: lue.etat } });
  const contenu = h.messages.filter((m) => m.type === 'reponse-tokens-repli').at(-1)?.reponse;
  assert.ok(contenu?.type === 'contenu');
  assert.deepEqual({ type: 'contenu-construit', ...contenu.construit }, attendu);
  assert.equal(h.copies.nombre, 1);
  const avant = h.messages.length;
  await h.runtime.ui.onmessage({ type: 'calcul-tokens-repli', requete: { type: 'contenu', generation: generation - 1, demande: 103, choix: lue.etat } });
  assert.equal(h.messages.length, avant);
});
const rangee = (h: ReturnType<typeof ouvrir>, table: string, cle: string) =>
  (h.stockage.get(table) as Record<string, Array<Record<string, unknown>>> | undefined)?.[cle]?.[0];
const publieAvecChoix = (choix: format.SelectionDeTokens) => JSON.stringify({ theme: {}, $extensions: { 'com.ucm.selection': choix } });

test('à l’ouverture le choix vient du poste, sinon de la dernière publication, sinon de l’état par défaut', async () => {
  const defaut = ouvrirModeTokens();
  await defaut.envoyer({ type: 'ui-ready' });
  assert.equal(choixAffiche(defaut).source, 'defaut');
  assert.equal(choixAffiche(defaut).nonLu, false);

  const publication = ouvrirModeTokens();
  publication.forge.lireFichier = async (chemin) => (chemin === 'tokens.json' ? { contenu: publieAvecChoix(choixDeTest('publie', false)), version: {} } : null);
  await publication.envoyer({ type: 'ui-ready' });
  const lu = choixAffiche(publication);
  assert.equal(lu.source, 'publication');
  assert.deepEqual(lu.etat.apparues, { collections: [], libraries: [] });

  const poste = ouvrirModeTokens();
  poste.forge.lireFichier = publication.forge.lireFichier;
  poste.stockage.set('choixDesTokens', { 'github:o/r': [{ collections: null, ecritLe: 1, choix: choixDeTest('poste') }] });
  await poste.envoyer({ type: 'ui-ready' });
  assert.equal(choixAffiche(poste).source, 'poste');
  assert.deepEqual(choixAffiche(poste).publication, choixDeTest('publie', false));
});

test('un dépôt non lu et un poste sans choix donnent un choix non lu : une case ne range rien', async () => {
  const h = ouvrirModeTokens();
  h.forge.lireFichier = async () => { throw new ErreurDeForge('Lecture refusée'); };
  await h.envoyer({ type: 'ui-ready' });
  assert.equal(choixAffiche(h).nonLu, true);
  await h.envoyer({ type: 'choix', choix: choixDeTest('a') });
  assert.equal(h.stockage.has('choixDesTokens'), false);
  assert.equal(h.stockage.has('derniersEnvoisDesTokens'), false);
});

test('un fichier supprimé, sans demande, dont l’historique est refusé : choix non lu, levé par un Actualiser réussi', async () => {
  const h = ouvrirModeTokens();
  h.forge.derniereVersion = async () => { throw new ErreurDeForge('Historique refusé'); };
  await h.envoyer({ type: 'ui-ready' });
  assert.equal(choixAffiche(h).nonLu, true);
  h.forge.derniereVersion = async () => null;
  await h.envoyer({ type: 'actualiser' });
  assert.equal(choixAffiche(h).nonLu, false);
});

test('un choix non lu refuse la publication et ne range aucun aplati', async () => {
  const h = ouvrirModeTokens();
  h.forge.derniereVersion = async () => { throw new ErreurDeForge('Historique refusé'); };
  await h.envoyer({ type: 'ui-ready' });
  await publierLesTokens(h);
  assert.equal(h.appels.publications, 0);
  assert.ok(h.messages.some((m) => m.type === 'status' && m.state === 'error' && /pas pu lire le choix/.test(m.text)));
  assert.equal(h.stockage.has('derniersEnvoisDesTokens'), false);
});

test('l’export local n’est jamais non lu, et son choix se range par fichier avec les key des collections', async () => {
  const h = ouvrirModeTokens();
  h.stockage.set('exportLocal', true);
  await h.envoyer({ type: 'ui-ready' });
  assert.equal(choixAffiche(h).nonLu, false);
  await h.envoyer({ type: 'choix', choix: choixDeTest('a') });
  const entree = rangee(h, 'choixDesTokens', 'local:Fichier inventé');
  assert.deepEqual(entree?.choix, choixDeTest('a'));
  assert.ok(Array.isArray(entree?.collections) && (entree.collections as string[]).length > 0);
});

test('chaque case changée range le choix entier sous la clé du dépôt', async () => {
  const h = ouvrirModeTokens();
  await h.envoyer({ type: 'ui-ready' });
  await h.envoyer({ type: 'choix', choix: choixDeTest('a') });
  await h.envoyer({ type: 'choix', choix: choixDeTest('b', false) });
  assert.deepEqual(rangee(h, 'choixDesTokens', 'github:o/r')?.choix, choixDeTest('b', false));
});

/** P23, 5.9 : la vue du choix (variables de library atteintes, conflits, blocages) part à l'ouverture et à chaque case changée. */
test('le Worker rend la vue du choix à l’ouverture du mode Tokens et après chaque case changée', async () => {
  const h = ouvrirModeTokens();
  await h.envoyer({ type: 'ui-ready' });
  const vues = () => h.messages.filter(({ type }) => type === 'vue-du-choix');
  assert.equal(vues().length, 1);
  await h.envoyer({ type: 'choix', choix: choixDeTest('a') });
  h.viderLeWorker();
  assert.equal(vues().length, 2);
  const derniere = vues().at(-1);
  assert.ok(derniere?.type === 'vue-du-choix' && Array.isArray(derniere.vue.libraries));
});

test('un choix non lu n’envoie pas de vue du choix au clic', async () => {
  const h = ouvrirModeTokens();
  h.forge.lireFichier = async () => { throw new ErreurDeForge('Lecture refusée'); };
  await h.envoyer({ type: 'ui-ready' });
  const avant = h.messages.filter(({ type }) => type === 'vue-du-choix').length;
  await h.envoyer({ type: 'choix', choix: choixDeTest('a') });
  assert.equal(h.messages.filter(({ type }) => type === 'vue-du-choix').length, avant);
});

/** P48, 2.3 : le Worker construit le dernier choix en attente, sans relire Figma ni le dépôt. */
const contenusConstruits = (h: ReturnType<typeof ouvrir>) => h.messages.filter(({ type }) => type === 'contenu-construit');
/** Sert les requêtes en attente dans le Worker. */
async function laisserConstruire(h: ReturnType<typeof ouvrir>) {
  h.viderLeWorker();
  await tourner();
}

test('trois cases changées rapprochées donnent une seule construction, sur le dernier choix sans minuteur', async () => {
  const h = ouvrirModeTokens();
  await h.envoyer({ type: 'ui-ready' });
  const avant = { constructions: h.appels.constructions.length, messages: contenusConstruits(h).length };
  await h.envoyer({ type: 'choix', choix: choixDeTest('a') });
  await h.envoyer({ type: 'choix', choix: choixDeTest('b') });
  await h.envoyer({ type: 'choix', choix: choixDeTest('c', false) });
  assert.equal(h.appels.constructions.length, avant.constructions);
  assert.equal([...h.temporisations.keys()].filter((id) => h.delais.get(id) === 400).length, 0);
  await laisserConstruire(h);
  assert.equal(h.appels.constructions.length, avant.constructions + 1);
  assert.deepEqual(h.appels.constructions.at(-1), (h.lireModeTokens() as { choix: { etat: unknown } }).choix.etat);
  assert.equal(contenusConstruits(h).length, avant.messages + 1);
});

test('la construction ne relit ni Figma ni le dépôt', async () => {
  const h = ouvrirModeTokens();
  await h.envoyer({ type: 'ui-ready' });
  const avant = { variables: h.lecturesDuMode.variables, fichiers: h.lecturesDuMode.fichiers.length, demandes: h.lecturesDuMode.demandes, forges: h.appels.forges, lectures: h.appels.lectures, messages: contenusConstruits(h).length };
  await h.envoyer({ type: 'choix', choix: choixDeTest('a') });
  await laisserConstruire(h);
  assert.equal(contenusConstruits(h).length, avant.messages + 1);
  assert.equal(h.lecturesDuMode.variables, avant.variables);
  assert.equal(h.lecturesDuMode.fichiers.length, avant.fichiers);
  assert.equal(h.lecturesDuMode.demandes, avant.demandes);
  assert.equal(h.appels.forges, avant.forges);
  assert.equal(h.appels.lectures, avant.lectures);
  assert.equal(h.appels.publications, 0);
});

test('le message porte le contenu, son empreinte et le verdict de 5.1 rejoué ; l’empreinte suit le choix', async () => {
  const h = ouvrirModeTokens();
  await h.envoyer({ type: 'ui-ready' });
  const construire = async (choix: format.SelectionDeTokens) => {
    await h.envoyer({ type: 'choix', choix });
    await laisserConstruire(h);
    const message = contenusConstruits(h).at(-1);
    assert.ok(message?.type === 'contenu-construit');
    return message;
  };
  const un = await construire(choixDeTest('a'));
  assert.equal(typeof un.contenu, 'string');
  assert.ok(JSON.parse(un.contenu!));
  assert.match(un.empreinte!, /^[0-9a-f]{8}$/);
  assert.deepEqual(un.verdict, { jumeau: null, refus: null });
  const memeChoix = await construire(choixDeTest('a'));
  assert.equal(memeChoix.empreinte, un.empreinte);
  const autre = await construire({ collections: [], libraries: [] });
  assert.notEqual(autre.empreinte, un.empreinte);
});

test('le message porte les avertissements non bloquants de l’export (6.2), ici le profil de couleur du fichier', async () => {
  const h = ouvrirModeTokens();
  await h.envoyer({ type: 'ui-ready' });
  await h.envoyer({ type: 'choix', choix: choixDeTest('a') });
  await laisserConstruire(h);
  const message = contenusConstruits(h).at(-1);
  assert.ok(message?.type === 'contenu-construit');
  assert.equal(message.warnings.filter((phrase) => /profil de couleur/.test(phrase)).length, 1);
});

test('face à une publication identique, le verdict rejoué rend le jumeau', async () => {
  const h = ouvrirModeTokens();
  await h.envoyer({ type: 'ui-ready' });
  await h.envoyer({ type: 'choix', choix: choixDeTest('a') });
  await laisserConstruire(h);
  const contenu = (contenusConstruits(h).at(-1) as { contenu: string }).contenu;
  const identique = ouvrirModeTokens();
  identique.forge.lireFichier = async (chemin) => (chemin === 'tokens.json' ? { contenu, version: {} } : null);
  await identique.envoyer({ type: 'ui-ready' });
  await identique.envoyer({ type: 'choix', choix: choixDeTest('a') });
  await laisserConstruire(identique);
  const message = contenusConstruits(identique).at(-1);
  assert.ok(message?.type === 'contenu-construit' && message.verdict?.jumeau);
});

test('un choix non lu se construit une fois à l’ouverture, pour l’empreinte du téléchargement, et un clic ne reconstruit rien', async () => {
  const h = ouvrirModeTokens();
  h.forge.lireFichier = async () => { throw new ErreurDeForge('Lecture refusée'); };
  await h.envoyer({ type: 'ui-ready' });
  assert.equal(contenusConstruits(h).length, 1);
  assert.match(String(empreinteAffichee(h)), /^[0-9a-f]{8}$/);
  await h.envoyer({ type: 'choix', choix: choixDeTest('a') });
  await laisserConstruire(h);
  assert.equal(h.appels.constructions.length, 1);
  assert.equal(contenusConstruits(h).length, 1);
});

test('une bascule de mode ignore la réponse du contenu en attente', async () => {
  const h = ouvrirModeTokens();
  await h.envoyer({ type: 'ui-ready' });
  const avant = contenusConstruits(h).length;
  await h.envoyer({ type: 'choix', choix: choixDeTest('a') });
  await h.envoyer({ type: 'mode', mode: 'composant' });
  await laisserConstruire(h);
  assert.equal(contenusConstruits(h).length, avant);
});

test('la construction sur la fixture de taille s’écrit, sans seuil', () => {
  const f = fichierDeTaille();
  avecDesCles(f.fichier);
  const lecture = lectureDuFichier(f.fichier, f);
  const etat = rapprocherLeChoix(releverLesCollections(lecture), null);
  const debut = performance.now();
  const construit = contenuConstruit.construireLeContenu(lecture, etat, { etat: 'local' });
  const duree = Math.round(performance.now() - debut);
  console.log(`[P23 5.7] construction de ${f.fichier.variables.length} variables : ${duree} ms`);
  assert.ok(construit.contenu !== null && construit.empreinte !== null);
});

test('une publication range son aplati avec la date de la demande et le choix affiché', async () => {
  const h = ouvrirModeTokens();
  await h.envoyer({ type: 'ui-ready' });
  h.publication.traiter = async () => ({ status: 'created', path: 'tokens.json', pullRequestUrl: 'https://github.com/o/r/pull/1', creeeLe: '2026-12-03T10:00:00Z' }) as never;
  await publierLesTokens(h);
  const envoi = rangee(h, 'derniersEnvoisDesTokens', 'github:o/r');
  assert.equal(envoi?.date, '2026-12-03T10:00:00Z');
  const construit = contenusConstruits(h).at(-1);
  assert.ok(construit?.type === 'contenu-construit' && construit.contenu !== null);
  assert.deepEqual(envoi?.aplati, rangement.aplatirLeContenu(construit.contenu));
  assert.ok((envoi?.aplati as { f: unknown[] }).f.length > 0);
  assert.ok(rangee(h, 'choixDesTokens', 'github:o/r'));
});

test('une publication inchangée prend la date de la source identique, et une réponse sans date range sans date', async () => {
  const h = ouvrirModeTokens();
  await h.envoyer({ type: 'ui-ready' });
  h.publication.traiter = async () => ({ status: 'unchanged', path: 'tokens.json', ou: 'branche main', pullRequestUrl: null, creeeLe: '2026-12-01T00:00:00Z' }) as never;
  await publierLesTokens(h);
  assert.equal(rangee(h, 'derniersEnvoisDesTokens', 'github:o/r')?.date, '2026-12-01T00:00:00Z');
  h.publication.traiter = async () => ({ status: 'created', path: 'tokens.json', pullRequestUrl: 'https://github.com/o/r/pull/2', creeeLe: null }) as never;
  await publierLesTokens(h, 3);
  assert.equal(rangee(h, 'derniersEnvoisDesTokens', 'github:o/r')?.date, null);
});

test('un téléchargement voulu (export local) range son aplati ; un téléchargement de secours ne range rien', async () => {
  const local = ouvrirModeTokens();
  local.stockage.set('exportLocal', true);
  await local.envoyer({ type: 'ui-ready' });
  await publierLesTokens(local);
  assert.ok(local.messages.some(({ type }) => type === 'download'));
  const envoi = rangee(local, 'derniersEnvoisDesTokens', 'local:Fichier inventé');
  assert.match(String(envoi?.date), /^\d{4}-\d{2}-\d{2}T/);

  const echec = ouvrirModeTokens();
  await echec.envoyer({ type: 'ui-ready' });
  echec.publication.traiter = async () => { throw new ErreurDeForge('Refusé'); };
  await publierLesTokens(echec);
  assert.ok(echec.messages.some(({ type }) => type === 'download'));
  assert.equal(echec.stockage.has('derniersEnvoisDesTokens'), false);

  const invalide = ouvrir([]);
  await invalide.envoyer({ type: 'ui-ready' });
  await publierLesTokens(invalide);
  assert.ok(invalide.messages.some(({ type }) => type === 'download'));
  assert.equal(invalide.stockage.has('derniersEnvoisDesTokens'), false);
});

test('4.6 le résumé omet les contrôles non faits et compte le contrat publié', async () => {
  const h = ouvrir();
  h.exporte.traiter = async () => ({ ...resultat('Button.contract.json'), content: JSON.stringify({ variants: [{}, {}], pieces: { Ring: {} }, props: { color: '{color.primary}' } }) });
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  const resume = h.messages.find((m) => m.type === 'resume-composant');
  assert.ok(resume);
  assert.equal(resume.filename, 'Button.contract.json');
  assert.equal(resume.variants, 2);
  assert.equal(resume.tokens, 1);
  assert.equal(resume.pieces, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(resume.controles)), []);
});

test('4.6 un dépôt sans gestion des tokens omet leurs contrôles', async () => {
  const h = ouvrir(undefined, true);
  h.connecter();
  h.stockage.set('gestionDesTokens', false);
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  const resume = h.messages.filter((m) => m.type === 'resume-composant').at(-1);
  assert.ok(resume);
  assert.deepEqual(JSON.parse(JSON.stringify(resume.controles)), []);
});

test('4.6 le résumé transmet le sceau contrôlé et les deux contrôles du dépôt', async () => {
  const b = ouvrirUnJeu();
  const contenu = contratSerialise();
  b.sceauDuJeu(await sceauPose(b));
  b.h.forge.lireFichier = async (chemin) => chemin === 'tokens.json'
    ? { contenu: '{}', version: { commitId: 'c', lastCommitId: 'l' } } : null;
  await b.analyser(contenu);
  const resume = b.h.messages.filter((m) => m.type === 'resume-composant').at(-1);
  assert.ok(resume);
  assert.deepEqual(JSON.parse(JSON.stringify(resume.controles.map(({ cle }) => cle))), ['sceau', 'variables', 'tokens']);
  assert.equal(resume.controles[0].etat, 'tenu');
});

/**
 * P23, 5.8 : Publier reconstruit le contenu depuis une lecture neuve de Figma, relit le dépôt et refuse sur tout écart avec ce que le
 * pied affichait. Le banc joue le vrai dépôt (`lireAvantEcriture`, `publishArtifact`) sur une forge en mémoire dont `publier` garde
 * ce qui part.
 */
function ouvrirPourPublier() {
  const h = ouvrirModeTokens([], true);
  const publications: EcritureDemandee[] = [];
  h.forge.publier = async (ecriture) => { publications.push(ecriture); return { url: 'https://github.com/o/r/pull/1', creeeLe: '2026-12-10T09:00:00Z' }; };
  const telechargements = () => h.messages.flatMap((message) => (message.type === 'download' ? [message.content] : []));
  return { h, publications, telechargements };
}
const dernierStatut = (h: ReturnType<typeof ouvrir>) => statuts(h).at(-1);
const contenuAffiche = (h: ReturnType<typeof ouvrir>) => {
  const message = contenusConstruits(h).at(-1);
  assert.ok(message?.type === 'contenu-construit' && message.contenu !== null);
  return message.contenu;
};
const BRANCHE_EN_VOL = 'ucm-exporter/export-tokens-20261210-100000';
/** Une demande d'export ouverte qui porte `contenu` : la dernière publication du dépôt (M1). */
function ouvrirUneDemande(h: ReturnType<typeof ouvrir>, contenu: string) {
  const lire = h.forge.lireFichier;
  h.forge.demandesOuvertes = async () => [{ branche: BRANCHE_EN_VOL, url: 'https://github.com/o/r/pull/9', creeeLe: '2026-12-10T08:00:00Z' }];
  h.forge.lireFichier = async (chemin, ref) => (chemin === 'tokens.json' && ref === BRANCHE_EN_VOL ? { contenu, version: {} } : lire(chemin, ref));
}
/** Le choix où la collection `nom` du fichier inventé est décochée. */
const choixSansLaCollection = (h: ReturnType<typeof ouvrir>, nom: string) => {
  const { choix: lu } = h.lireModeTokens() as { choix: { etat: Parameters<typeof cocherUneCollection>[0] } };
  const collection = lu.etat.collections.find((candidate) => candidate.nom === nom)!;
  return { choix: rangerLeChoix(cocherUneCollection(lu.etat, collection.id, false)), collection };
};

test('5.8 une case cochée puis Publier avant la fin de la construction refuse, puis publie le contenu du nouveau choix', async () => {
  const { h, publications, telechargements } = ouvrirPourPublier();
  await h.envoyer({ type: 'ui-ready' });
  const ouverture = contenuAffiche(h);
  await h.envoyer({ type: 'choix', choix: choixDeTest('a') });
  await publierLesTokens(h);
  assert.deepEqual(publications, []);
  assert.deepEqual(telechargements(), []);
  assert.equal(dernierStatut(h), contenuConstruit.CONTENU_CHANGE);

  await laisserConstruire(h);
  const construit = contenuAffiche(h);
  assert.notEqual(construit, ouverture);
  await publierLesTokens(h, 3);
  assert.deepEqual(publications.map((publication: EcritureDemandee) => publication.fichiers[0].contenu), [construit]);
});

test('5.8 une variable modifiée dans Figma après la lecture refuse la publication et le téléchargement', async () => {
  const { h, publications, telechargements } = ouvrirPourPublier();
  await h.envoyer({ type: 'ui-ready' });
  const quatre = (await h.runtime.variables.getLocalVariablesAsync()).find(({ name }) => name === 'dimensions/4')!;
  (quatre as { valuesByMode: Record<string, number> }).valuesByMode = { [Object.keys(quatre.valuesByMode)[0]]: 5 };
  await publierLesTokens(h);
  await telechargerLesTokens(h, 3);
  assert.deepEqual(publications, []);
  assert.deepEqual(telechargements(), []);
  assert.deepEqual(statuts(h).filter((texte) => texte === contenuConstruit.CONTENU_CHANGE).length, 2);
});

test('5.8 Publier sans empreinte refuse : le pied n’a rien construit', async () => {
  const { h, publications } = ouvrirPourPublier();
  await h.envoyer({ type: 'ui-ready' });
  await h.envoyer({ type: 'publier', genre: 'tokens', operation: 2, empreinte: null });
  assert.deepEqual(publications, []);
  assert.equal(dernierStatut(h), contenuConstruit.CONTENU_CHANGE);
});

test('5.8 une demande d’un autre choix ouverte entre l’affichage et Publier refuse, recalcule les changements, puis laisse publier', async () => {
  const { h, publications } = ouvrirPourPublier();
  await h.envoyer({ type: 'ui-ready' });
  const avant = contenusConstruits(h).length;
  ouvrirUneDemande(h, publieAvecChoix(choixDeTest('autre')));
  await publierLesTokens(h);
  assert.deepEqual(publications, []);
  assert.match(dernierStatut(h)!, /dernière publication a changé/);
  assert.deepEqual(choixAffiche(h).publication, choixDeTest('autre'));
  assert.equal(contenusConstruits(h).length, avant + 1);

  await publierLesTokens(h, 3);
  assert.equal(publications.length, 1);
});

test('5.8 une demande fusionnée dont le job a supprimé le fichier, au même contenu, ne refuse pas', async () => {
  const { h, publications } = ouvrirPourPublier();
  const contenu = publieAvecChoix(choixDeTest('publie'));
  ouvrirUneDemande(h, contenu);
  await h.envoyer({ type: 'ui-ready' });
  h.forge.demandesOuvertes = async () => [];
  h.forge.derniereVersion = async () => ({ contenu, version: {}, creeeLe: '2026-12-10T08:30:00Z' });
  await publierLesTokens(h);
  assert.equal(publications.length, 1);
});

test('5.8 un historique lu à l’affichage et refusé à Publier refuse', async () => {
  const { h, publications } = ouvrirPourPublier();
  await h.envoyer({ type: 'ui-ready' });
  h.forge.derniereVersion = async () => { throw new ErreurDeForge('Historique refusé'); };
  await publierLesTokens(h);
  assert.deepEqual(publications, []);
  assert.match(dernierStatut(h)!, /pas pu lire la dernière publication du dépôt/);
});

test('5.8 un dépôt actif changé entre l’affichage et Publier refuse, et le choix du nouveau dépôt se charge', async () => {
  const { h, publications } = ouvrirPourPublier();
  await h.envoyer({ type: 'ui-ready' });
  const choix = h.messages.filter(({ type }) => type === 'choix').length;
  h.stockage.set('depotActif', 'gitlab:g/p');
  await publierLesTokens(h);
  assert.deepEqual(publications, []);
  assert.match(dernierStatut(h)!, /La destination a changé depuis l’affichage/);
  assert.ok(h.messages.filter(({ type }) => type === 'choix').length > choix);
});

test('5.8 le corps de la demande nomme les collections exclues', async () => {
  const { h, publications } = ouvrirPourPublier();
  await h.envoyer({ type: 'ui-ready' });
  const { choix: exclu, collection } = choixSansLaCollection(h, 'Keys');
  await h.envoyer({ type: 'choix', choix: exclu });
  await laisserConstruire(h);
  await publierLesTokens(h);
  assert.equal(publications.length, 1);
  assert.ok(publications[0].corps.includes(`Collection exclue de cet export : \`${collection.prefixe}\`.`), publications[0].corps);
});

test('5.8 une première publication qui ajoute com.ucm.id le dit dans la demande', async () => {
  const sans = ouvrirPourPublier();
  ouvrirUneDemande(sans.h, JSON.stringify({ theme: { rouge: { $type: 'color', $value: '#ff0000' } } }));
  await sans.h.envoyer({ type: 'ui-ready' });
  await publierLesTokens(sans.h);
  assert.equal(sans.publications.length, 1);
  assert.match(sans.publications[0].corps, /ajoute `com\.ucm\.id` à chaque variable/);

  const avec = ouvrirPourPublier();
  await avec.h.envoyer({ type: 'ui-ready' });
  ouvrirUneDemande(avec.h, contenuAffiche(avec.h));
  await avec.h.envoyer({ type: 'actualiser' });
  await publierLesTokens(avec.h);
  assert.equal(avec.publications.length, 0, 'le même contenu n’ouvre aucune demande');
});

test('5.8 une cible de library illisible refuse la publication', async () => {
  const { h, publications, telechargements } = ouvrirPourPublier();
  const [primitives] = (await h.runtime.variables.getLocalVariableCollectionsAsync()).filter(({ name }) => name === 'Primitives');
  (await h.runtime.variables.getLocalVariablesAsync()).push(variableDeTest(primitives, 'perdue', 'color/perdue', 'COLOR', [alias('VariableID:disparue-key/9')]));
  await h.envoyer({ type: 'ui-ready' });
  await publierLesTokens(h);
  assert.deepEqual(publications, []);
  assert.deepEqual(telechargements(), []);
  assert.match(dernierStatut(h)!, /^La publication du fichier de tokens est bloquée\. La variable « Primitives \/ color\/perdue » utilise une variable de library que Figma ne peut pas lire/);
});

test('5.8 un point bloquant de l’export (modes perdus) refuse la publication', async () => {
  const { h, publications, telechargements } = ouvrirPourPublier();
  await h.envoyer({ type: 'ui-ready' });
  // Semantic cite Brand Tokens, qui a deux modes : sans elle, ces variables perdent un mode.
  await h.envoyer({ type: 'choix', choix: choixSansLaCollection(h, 'Brand Tokens').choix });
  await laisserConstruire(h);
  await publierLesTokens(h);
  assert.deepEqual(publications, []);
  assert.deepEqual(telechargements(), []);
  assert.match(dernierStatut(h)!, /^La publication du fichier de tokens est bloquée\./);
  const points = h.messages.flatMap((message) => (message.type === 'diagnostic' ? [message] : []));
  assert.equal(points.length, 1);
  assert.equal(points[0].severite, 'danger');
  assert.match(points[0].titre, /« Brand Tokens »/);
  assert.deepEqual(JSON.parse(JSON.stringify(points[0].elements)), [
    'Semantic / spacing/chain : en Mode 1, cite Brand Tokens / radius/base',
    'Semantic / text/weight : en Mode 1, cite Brand Tokens / typography/heading-weight',
  ]);
  assert.equal(points[0].operation, 2);
});

test('7.3 le contenu construit porte les points bloquants avant tout clic, les mêmes que Publier refuse', async () => {
  const { h, publications } = ouvrirPourPublier();
  const [primitives] = (await h.runtime.variables.getLocalVariableCollectionsAsync()).filter(({ name }) => name === 'Primitives');
  (await h.runtime.variables.getLocalVariablesAsync()).push(variableDeTest(primitives, 'rouge-bis', 'color/red', 'COLOR', [{ r: 0, g: 1, b: 0, a: 1 }]));
  await h.envoyer({ type: 'ui-ready' });
  const message = contenusConstruits(h).at(-1);
  assert.ok(message?.type === 'contenu-construit');
  assert.equal(message.bloquants.length, 1);
  assert.equal(message.bloquants[0].severite, 'danger');
  assert.match(message.bloquants[0].titre, /color\/red|color\.red/);
  assert.equal(message.warnings.some((phrase) => phrase.includes(message.bloquants[0].titre)), false, 'un point bloquant n’est pas un avertissement');
  await publierLesTokens(h);
  assert.deepEqual(publications, []);
  const refuses = h.messages.flatMap((envoye) => (envoye.type === 'diagnostic' ? [envoye.titre] : []));
  assert.deepEqual(message.bloquants.map(({ titre }) => titre), refuses);
});

test('7.3 un fichier sans point bloquant envoie une liste vide', async () => {
  const { h } = ouvrirPourPublier();
  await h.envoyer({ type: 'ui-ready' });
  const message = contenusConstruits(h).at(-1);
  assert.ok(message?.type === 'contenu-construit');
  assert.deepEqual(message.bloquants, []);
});

test('7.3 un point bloquant né du choix (modes perdus) suit le choix, sans Publier', async () => {
  const { h } = ouvrirPourPublier();
  await h.envoyer({ type: 'ui-ready' });
  await h.envoyer({ type: 'choix', choix: choixSansLaCollection(h, 'Brand Tokens').choix });
  await laisserConstruire(h);
  const message = contenusConstruits(h).at(-1);
  assert.ok(message?.type === 'contenu-construit');
  assert.equal(message.bloquants.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(message.bloquants[0].elements)), [
    'Semantic / spacing/chain : en Mode 1, cite Brand Tokens / radius/base',
    'Semantic / text/weight : en Mode 1, cite Brand Tokens / typography/heading-weight',
  ]);
});

test('5.8 un export filtré que la garde de 1.17 trouve altéré refuse la publication', async () => {
  const { h, publications, telechargements } = ouvrirPourPublier();
  await h.envoyer({ type: 'ui-ready' });
  await h.envoyer({ type: 'choix', choix: choixSansLaCollection(h, 'Keys').choix });
  await laisserConstruire(h);
  const feuille = (noeud: Record<string, unknown>): Record<string, unknown> | null => {
    if ('$value' in noeud) return noeud;
    for (const enfant of Object.values(noeud)) {
      const trouvee = enfant && typeof enfant === 'object' ? feuille(enfant as Record<string, unknown>) : null;
      if (trouvee) return trouvee;
    }
    return null;
  };
  h.alteration.complet = (contenu) => {
    const arbre = JSON.parse(contenu);
    feuille(arbre.primitives ?? arbre)!.$value = 'altéré';
    return JSON.stringify(arbre);
  };
  await publierLesTokens(h);
  assert.deepEqual(publications, []);
  assert.deepEqual(telechargements(), []);
  assert.match(dernierStatut(h)!, /^La publication du fichier de tokens est bloquée\. La variable « primitives\.color\.red » perd des données dans le fichier de tokens/);
});

test('5.8 un choix non lu se télécharge par le pied : sans dépôt lu, sans rien ranger', async () => {
  const { h, publications, telechargements } = ouvrirPourPublier();
  h.forge.derniereVersion = async () => { throw new ErreurDeForge('Historique refusé'); };
  await h.envoyer({ type: 'ui-ready' });
  assert.equal(choixAffiche(h).nonLu, true);
  const lectures = h.lecturesDuMode.demandes;
  await telechargerLesTokens(h);
  assert.deepEqual(publications, []);
  assert.deepEqual(telechargements(), [contenuAffiche(h)]);
  assert.equal(h.lecturesDuMode.demandes, lectures, 'le téléchargement ne relit pas le dépôt');
  assert.equal(h.stockage.has('derniersEnvoisDesTokens'), false);
  assert.equal(h.stockage.has('choixDesTokens'), false);
});

test('5.8 un téléchargement de secours applique le choix rangé sous la clé du dépôt, sans rien ranger', async () => {
  const modele = ouvrirPourPublier();
  await modele.h.envoyer({ type: 'ui-ready' });
  const { choix: exclu } = choixSansLaCollection(modele.h, 'Keys');
  const complet = contenuAffiche(modele.h);

  const { h, publications, telechargements } = ouvrirPourPublier();
  h.stockage.set('choixDesTokens', { 'github:o/r': [{ collections: null, ecritLe: 1, choix: exclu }] });
  h.forge.publier = async () => { throw new ErreurDeForge('Refusé'); };
  await h.envoyer({ type: 'ui-ready' });
  assert.equal(choixAffiche(h).source, 'poste');
  await publierLesTokens(h);
  assert.deepEqual(publications, []);
  assert.deepEqual(telechargements(), [contenuAffiche(h)]);
  assert.notEqual(contenuAffiche(h), complet);
  assert.equal(h.stockage.has('derniersEnvoisDesTokens'), false);
});

/** P23, 6.1 : la base de la comparaison des changements, jouée du sandbox au message `changements`. */
type ChangementsRecus = import('../src/tokens/baseDesChangements').ChangementsDuContenu;
const changementsAffiches = (h: ReturnType<typeof ouvrir>): ChangementsRecus => {
  const message = h.messages.filter(({ type }) => type === 'changements').at(-1);
  assert.ok(message?.type === 'changements' && message.changements !== null);
  return message.changements;
};
/** Le contenu du fichier inventé, dont la première couleur ou valeur change : une base qui diffère d'une feuille. */
function contenuDeBaseModifie(contenu: string): string {
  const document = JSON.parse(contenu);
  const modifier = (noeud: unknown): boolean => {
    if (noeud === null || typeof noeud !== 'object') return false;
    const objet = noeud as Record<string, unknown>;
    if ('$value' in objet) { objet.$value = objet.$type === 'color' ? '#123456' : 12345; return true; }
    return Object.entries(objet).some(([cle, valeur]) => !cle.startsWith('$') && modifier(valeur));
  };
  assert.ok(modifier(document));
  return JSON.stringify(document);
}
/** Le contenu que le fichier inventé construit au choix par défaut, lu sur un autre poste. */
async function contenuDeReference(): Promise<string> {
  const h = ouvrirModeTokens();
  await h.envoyer({ type: 'ui-ready' });
  return contenuAffiche(h);
}
const envoiRange = (contenu: string, cles: string[] | null = null, date: string | null = null) => [{
  collections: cles, ecritLe: 1, choix: choixDeTest('poste'), date,
  aplati: rangement.aplatirLeContenu(contenu), tropGrand: false, taille: 10,
}];

test('6.1 sans publication ni aplati : source aucune, aucun changement', async () => {
  const h = ouvrirModeTokens();
  await h.envoyer({ type: 'ui-ready' });
  assert.deepEqual(changementsAffiches(h), { source: 'aucune', historiqueNonLu: false, posteTropGrand: false, identique: false, rienAPublier: false, entrees: [] });
});

test('6.1 contre une demande ouverte : source demande, entrées comptées, rien à publier faux ; le message suit chaque construction', async () => {
  const contenu = await contenuDeReference();
  const h = ouvrirModeTokens();
  ouvrirUneDemande(h, contenuDeBaseModifie(contenu));
  await h.envoyer({ type: 'ui-ready' });
  const un = changementsAffiches(h);
  assert.equal(un.source, 'demande');
  assert.ok(un.entrees.some(({ nature }) => nature === 'modifiee'));
  assert.equal(un.rienAPublier, false);
  const avant = h.messages.filter(({ type }) => type === 'changements').length;
  await h.envoyer({ type: 'choix', choix: choixDeTest('a') });
  await laisserConstruire(h);
  assert.equal(h.messages.filter(({ type }) => type === 'changements').length, avant + 1);
});

test('6.1 contre le fichier de la base : source base ; identique, c’est le verdict jumeau de 5.1 qui dit rien à publier', async () => {
  const contenu = await contenuDeReference();
  const modifie = ouvrirModeTokens();
  modifie.forge.lireFichier = async (chemin) => (chemin === 'tokens.json' ? { contenu: contenuDeBaseModifie(contenu), version: {} } : null);
  await modifie.envoyer({ type: 'ui-ready' });
  assert.equal(changementsAffiches(modifie).source, 'base');
  assert.ok(changementsAffiches(modifie).entrees.length > 0);
  const h = ouvrirModeTokens();
  h.forge.lireFichier = async (chemin) => (chemin === 'tokens.json' ? { contenu, version: {} } : null);
  await h.envoyer({ type: 'ui-ready' });
  const verdict = (contenusConstruits(h).at(-1) as { verdict: { jumeau: unknown } | null }).verdict;
  assert.ok(verdict?.jumeau);
  assert.deepEqual(changementsAffiches(h), { source: 'base', historiqueNonLu: false, posteTropGrand: false, identique: true, rienAPublier: true, entrees: [] });
});

test('6.1 contre la dernière version de l’historique : source historique ; identique sur un poste sans aplati, rien à publier reste faux', async () => {
  const contenu = await contenuDeReference();
  const modifie = ouvrirModeTokens();
  modifie.forge.derniereVersion = async () => ({ contenu: contenuDeBaseModifie(contenu), version: {}, creeeLe: '2026-12-10T08:30:00Z' });
  await modifie.envoyer({ type: 'ui-ready' });
  assert.equal(changementsAffiches(modifie).source, 'historique');
  assert.ok(changementsAffiches(modifie).entrees.length > 0);
  const h = ouvrirModeTokens();
  h.forge.derniereVersion = async () => ({ contenu, version: {}, creeeLe: '2026-12-10T08:30:00Z' });
  await h.envoyer({ type: 'ui-ready' });
  assert.equal(h.stockage.has('derniersEnvoisDesTokens'), false);
  assert.deepEqual(changementsAffiches(h), { source: 'historique', historiqueNonLu: false, posteTropGrand: false, identique: true, rienAPublier: false, entrees: [] });
  assert.equal((contenusConstruits(h).at(-1) as { verdict: { jumeau: unknown } | null }).verdict?.jumeau, null);
});

test('6.1 contre l’aplati du poste quand le dépôt ne rend aucune publication : source poste, puis identique', async () => {
  const contenu = await contenuDeReference();
  const h = ouvrirModeTokens();
  h.stockage.set('derniersEnvoisDesTokens', { 'github:o/r': envoiRange(contenuDeBaseModifie(contenu)) });
  await h.envoyer({ type: 'ui-ready' });
  assert.equal(changementsAffiches(h).source, 'poste');
  assert.ok(changementsAffiches(h).entrees.length > 0);
  const identique = ouvrirModeTokens();
  identique.stockage.set('derniersEnvoisDesTokens', { 'github:o/r': envoiRange(contenu) });
  await identique.envoyer({ type: 'ui-ready' });
  assert.deepEqual(changementsAffiches(identique), { source: 'poste', historiqueNonLu: false, posteTropGrand: false, identique: true, rienAPublier: false, entrees: [] });
});

test('6.1 historique non lu : avec un aplati du poste, la mention puis la comparaison ; sans aplati, la mention seule et aucun changement', async () => {
  const contenu = await contenuDeReference();
  const nonLu = (h: ReturnType<typeof ouvrir>) => { h.forge.derniereVersion = async () => { throw new ErreurDeForge('Historique refusé'); }; };
  const avecPoste = ouvrirModeTokens();
  nonLu(avecPoste);
  avecPoste.stockage.set('derniersEnvoisDesTokens', { 'github:o/r': envoiRange(contenuDeBaseModifie(contenu)) });
  await avecPoste.envoyer({ type: 'ui-ready' });
  const compare = changementsAffiches(avecPoste);
  assert.equal(compare.source, 'poste');
  assert.equal(compare.historiqueNonLu, true);
  assert.ok(compare.entrees.length > 0);
  const identique = ouvrirModeTokens();
  nonLu(identique);
  identique.stockage.set('derniersEnvoisDesTokens', { 'github:o/r': envoiRange(contenu) });
  await identique.envoyer({ type: 'ui-ready' });
  assert.equal(changementsAffiches(identique).historiqueNonLu, true);
  assert.equal(changementsAffiches(identique).identique, true);
  const sansPoste = ouvrirModeTokens();
  nonLu(sansPoste);
  await sansPoste.envoyer({ type: 'ui-ready' });
  assert.deepEqual(changementsAffiches(sansPoste), { source: 'historique-non-lu', historiqueNonLu: true, posteTropGrand: false, identique: false, rienAPublier: false, entrees: [] });
});

test('6.1 export local : l’aplati rangé du fichier sert de base, sans lecture du dépôt', async () => {
  const contenu = await contenuDeReference();
  const h = ouvrirModeTokens();
  h.stockage.set('exportLocal', true);
  await h.envoyer({ type: 'ui-ready' });
  assert.equal(changementsAffiches(h).source, 'aucune');
  const cles = (h.lireModeTokens() as { releve: { collections: Array<{ key: string }> } }).releve.collections.map(({ key }) => key);
  h.stockage.set('derniersEnvoisDesTokens', { 'local:Fichier inventé': envoiRange(contenuDeBaseModifie(contenu), cles) });
  await h.envoyer({ type: 'actualiser' });
  assert.equal(changementsAffiches(h).source, 'poste');
  assert.ok(changementsAffiches(h).entrees.length > 0);
  h.stockage.set('derniersEnvoisDesTokens', { 'local:Fichier inventé': envoiRange(contenu, cles) });
  await h.envoyer({ type: 'actualiser' });
  assert.deepEqual(changementsAffiches(h), { source: 'poste', historiqueNonLu: false, posteTropGrand: false, identique: true, rienAPublier: false, entrees: [] });
});

test('6.1 M1 : un aplati du poste plus récent que la demande ouverte l’emporte, et rien à publier reste faux malgré le jumeau', async () => {
  const contenu = await contenuDeReference();
  const h = ouvrirModeTokens();
  ouvrirUneDemande(h, contenu);
  h.stockage.set('derniersEnvoisDesTokens', { 'github:o/r': envoiRange(contenuDeBaseModifie(contenu), null, '2026-12-10T09:00:00Z') });
  await h.envoyer({ type: 'ui-ready' });
  assert.ok((contenusConstruits(h).at(-1) as { verdict: { jumeau: unknown } | null }).verdict?.jumeau);
  const changements = changementsAffiches(h);
  assert.equal(changements.source, 'poste');
  assert.equal(changements.rienAPublier, false);
  assert.ok(changements.entrees.length > 0);
  const plusAncien = ouvrirModeTokens();
  ouvrirUneDemande(plusAncien, contenu);
  plusAncien.stockage.set('derniersEnvoisDesTokens', { 'github:o/r': envoiRange(contenuDeBaseModifie(contenu), null, '2026-12-10T07:00:00Z') });
  await plusAncien.envoyer({ type: 'ui-ready' });
  assert.equal(changementsAffiches(plusAncien).source, 'demande');
  assert.equal(changementsAffiches(plusAncien).rienAPublier, true);
});

test('6.1 M1 : à la même date qu’une version de l’historique, l’historique l’emporte', async () => {
  const contenu = await contenuDeReference();
  const h = ouvrirModeTokens();
  h.forge.derniereVersion = async () => ({ contenu: contenuDeBaseModifie(contenu), version: {}, creeeLe: '2026-12-10T08:30:00Z' });
  h.stockage.set('derniersEnvoisDesTokens', { 'github:o/r': envoiRange(contenu, null, '2026-12-10T08:30:00Z') });
  await h.envoyer({ type: 'ui-ready' });
  assert.equal(changementsAffiches(h).source, 'historique');
  assert.ok(changementsAffiches(h).entrees.length > 0);
});

test('6.1 M1 : le fichier de la base, sans date, n’est pas dépassé par un aplati daté', async () => {
  const contenu = await contenuDeReference();
  const h = ouvrirModeTokens();
  h.forge.lireFichier = async (chemin) => (chemin === 'tokens.json' ? { contenu: contenuDeBaseModifie(contenu), version: {} } : null);
  h.stockage.set('derniersEnvoisDesTokens', { 'github:o/r': envoiRange(contenu, null, '2030-01-01T00:00:00Z') });
  await h.envoyer({ type: 'ui-ready' });
  assert.equal(changementsAffiches(h).source, 'base');
  assert.ok(changementsAffiches(h).entrees.length > 0);
});

test('6.1 la base et la comparaison sur la fixture de taille s’écrivent, sans seuil', () => {
  const f = fichierDeTaille();
  avecDesCles(f.fichier);
  const lecture = lectureDuFichier(f.fichier, f);
  const etat = rapprocherLeChoix(releverLesCollections(lecture), null);
  const construit = contenuConstruit.construireLeContenu(lecture, etat, { etat: 'local' });
  assert.ok(construit.contenu !== null);
  const envoi = { choix: { collections: [], libraries: [] }, date: null, aplati: rangement.aplatirLeContenu(construit.contenu), tropGrand: false, taille: 1 };
  const debut = performance.now();
  const aplati = rangement.aplatirLeContenu(construit.contenu)!;
  const aplatissement = Math.round(performance.now() - debut);
  const debutComparaison = performance.now();
  const changements = baseDesChangements.changementsDuContenu(aplati, { etat: 'local' }, null, envoi);
  const comparaison = Math.round(performance.now() - debutComparaison);
  console.log(`[P23 6.1] ${f.fichier.variables.length} variables : aplatissement ${aplatissement} ms, comparaison ${comparaison} ms`);
  assert.equal(changements.identique, true);
});

test('6.6 le sandbox joint les contrats aux changements, relit à Actualiser et garde le cache aux clics', async () => {
  const h = ouvrirModeTokens();
  let listes = 0;
  let contrats = 0;
  const lire = h.forge.lireFichier;
  h.forge.lireFichier = async (chemin, ref) => {
    if (chemin.endsWith('.contract.json')) {
      contrats += 1;
      return { contenu: JSON.stringify({ paint: '{theme.ancien}' }), version: {} };
    }
    return lire(chemin, ref);
  };
  h.forge.listerFichiers = async (dossier) => {
    listes += 1;
    return { fichiers: [{ chemin: `${dossier}/Cadran.contract.json`, empreinte: 'blob-cadran' }], tronque: false };
  };
  await h.envoyer({ type: 'ui-ready' });
  const citations = changementsAffiches(h).contrats;
  assert.equal(citations?.etat, 'lu');
  assert.ok(citations?.etat === 'lu' && citations.parToken['theme.ancien'].length === 1);
  await h.envoyer({ type: 'choix', choix: choixDeTest('a') });
  await laisserConstruire(h);
  assert.equal(listes, 1);
  assert.equal(contrats, 1);
  assert.deepEqual(changementsAffiches(h).contrats, citations);
  await h.envoyer({ type: 'actualiser' });
  assert.equal(listes, 2);
  assert.equal(contrats, 1);
});

test('6.6 l’écran du mode Tokens s’affiche avant la fin de la recherche des contrats', async () => {
  const h = ouvrirModeTokens();
  let liberer: () => void = () => undefined;
  const attente = new Promise<void>((resoudre) => { liberer = resoudre; });
  h.forge.listerFichiers = async (dossier) => {
    await attente;
    return { fichiers: [{ chemin: `${dossier}/Cadran.contract.json`, empreinte: 'blob-cadran' }], tronque: false };
  };
  const lire = h.forge.lireFichier;
  h.forge.lireFichier = async (chemin, ref) => (chemin.endsWith('.contract.json')
    ? { contenu: JSON.stringify({ paint: '{theme.ancien}' }), version: {} } : lire(chemin, ref));
  const ouverture = h.envoyer({ type: 'ui-ready' });
  for (let i = 0; i < 50 && !h.messages.some(({ type }) => type === 'changements'); i += 1) await new Promise((r) => setTimeout(r, 0));
  assert.equal(h.messages.filter(({ type }) => type === 'contenu-construit').length, 1);
  assert.equal(changementsAffiches(h).contrats, undefined);
  liberer();
  await ouverture;
  assert.equal(h.messages.filter(({ type }) => type === 'contenu-construit').length, 1);
  assert.equal(changementsAffiches(h).contrats?.etat, 'lu');
});

test('6.6 le sandbox local ne cherche aucun contrat', async () => {
  const h = ouvrirModeTokens();
  h.stockage.set('exportLocal', true);
  h.forge.listerFichiers = async () => assert.fail('L’export local ne lit pas la forge');
  await h.envoyer({ type: 'ui-ready' });
  assert.equal(changementsAffiches(h).contrats, undefined);
});

/** P48, 1.0 : les variables et collections de Figma, enveloppées pour compter chaque lecture de propriété. */
function compterLesLecturesDeFigma(h: ReturnType<typeof ouvrir>) {
  const compte = { lectures: 0, total: 0 };
  const enveloppe = <T extends object>(objet: T): T => new Proxy(objet, {
    get(cible, propriete, recepteur) { compte.lectures += 1; compte.total += 1; return Reflect.get(cible, propriete, recepteur); },
    has(cible, propriete) { compte.lectures += 1; compte.total += 1; return Reflect.has(cible, propriete); },
    ownKeys(cible) { compte.lectures += 1; compte.total += 1; return Reflect.ownKeys(cible); },
    getOwnPropertyDescriptor(cible, propriete) { compte.lectures += 1; compte.total += 1; return Reflect.getOwnPropertyDescriptor(cible, propriete); },
  });
  const { getLocalVariablesAsync, getLocalVariableCollectionsAsync } = h.runtime.variables;
  h.runtime.variables.getLocalVariablesAsync = async () => (await getLocalVariablesAsync()).map(enveloppe);
  h.runtime.variables.getLocalVariableCollectionsAsync = async () => (await getLocalVariableCollectionsAsync()).map(enveloppe);
  // La copie rend la lecture au calcul : tout ce qui suit ne doit plus toucher un objet de Figma.
  h.copies.apres = () => { compte.lectures = 0; };
  return compte;
}

for (const [geste, publier] of [['Publier', publierLesTokens], ['Télécharger', telechargerLesTokens]] as const) {
  test(`${geste} : une fois la lecture copiée, ni la case, ni la vérification, ni l’envoi ne lisent un objet de Figma`, async () => {
    const h = ouvrirModeTokens();
    const compte = compterLesLecturesDeFigma(h);
    await h.envoyer({ type: 'ui-ready' });
    assert.ok(compte.total > 0, 'la lecture lit bien les objets de Figma');
    assert.equal(h.copies.nombre, 1, 'l’ouverture copie la lecture');
    assert.equal(compte.lectures, 0, 'l’ouverture calcule sur la copie');

    const garde = h.lireModeTokens();
    const id = garde.choix.etat.collections[0].id;
    // Décocher puis recocher : chaque geste est une case, et le choix final reste publiable.
    for (const exportee of [false, true]) {
      const etat = choix.cocherUneCollection(h.lireModeTokens().choix.etat, id, exportee);
      await h.envoyer({ type: 'choix', choix: { collections: etat.collections.map(({ prefixe, ids, exportee: coche }) => ({ prefixe, ids, exportee: coche })), libraries: [] } });
      for (const [rang, rappel] of [...h.temporisations]) { h.temporisations.delete(rang); rappel(); }
      h.viderLeWorker();
      await tourner();
    }
    assert.ok(h.messages.filter(({ type }) => type === 'contenu-construit').length >= 3, 'la case reconstruit le contenu');
    assert.equal(h.copies.nombre, 1, 'une case ne relit pas Figma');
    assert.equal(compte.lectures, 0, 'la case calcule sur la copie');

    await publier(h);
    assert.equal(h.copies.nombre, 2, `${geste} relit Figma une fois et copie`);
    assert.equal(compte.lectures, 0, `la vérification et ${geste} calculent sur la copie`);
    assert.ok(h.messages.some(({ type }) => type === 'download' || type === 'demande'), `${geste} va jusqu’à l’envoi`);
  });
}

for (const [geste, executer] of [['Publier', publierLesTokens], ['Télécharger', telechargerLesTokens]] as const) {
  test(`P48 2.4 ${geste} passe par le Worker sans calcul dans le sandbox`, async () => {
    const { h, publications, telechargements } = ouvrirPourPublier();
    await h.envoyer({ type: 'ui-ready' });
    const contenu = contenuAffiche(h);
    await executer(h);
    assert.deepEqual(publications.map((p) => p.fichiers[0].contenu), geste === 'Publier' ? [contenu] : []);
    assert.deepEqual(telechargements(), geste === 'Télécharger' ? [contenu] : []);
    assert.equal(h.calculsSandbox.releves, 0);
    assert.deepEqual(h.verificationsSandbox, { verdicts: 0, choix: 0 });
    assert.equal([...h.demandesDuWorker.values()].filter((r) => r.type === 'verifier').length, 1);
  });
}

test('P48 2.4 Publier inchangé reprend la génération et le verdict sans relancer la garde', async () => {
  const h = ouvrirModeTokens();
  await h.envoyer({ type: 'ui-ready' });
  const generation = h.lireModeTokens().generation;
  const lectures = h.messages.filter((m) => m.type === 'lecture-tokens').length;
  const avant = contenuConstruit.compteursDeLaReference.verdictsCalcules;
  await publierLesTokens(h);
  assert.equal(contenuConstruit.compteursDeLaReference.verdictsCalcules, avant + 1);
  await publierLesTokens(h, 3);
  assert.equal(h.lireModeTokens().generation, generation);
  assert.equal(h.messages.filter((m) => m.type === 'lecture-tokens').length, lectures);
  assert.equal(contenuConstruit.compteursDeLaReference.verdictsCalcules, avant + 1);
});

async function ajouterLesStylesDeLaGarde(h: ReturnType<typeof ouvrir>) {
  const styles = ['Écrans/Orbe', 'Brouillons/Astre'].map((name, rang) => ({
    id: `style-invente-${rang}`, key: `cle-style-inventee-${rang}`, name, description: '',
    fontName: { family: 'Orbe', style: 'Regular' }, fontSize: 18,
    lineHeight: { unit: 'PERCENT', value: 150 }, letterSpacing: { unit: 'PIXELS', value: 0 }, boundVariables: {},
  } as TextStyle));
  (await h.runtime.getLocalTextStylesAsync()).push(...styles);
  return styles;
}

test('P47 3.6 Publier sur les mêmes octets reprend le verdict avec les styles', async () => {
  const h = ouvrirModeTokens();
  await ajouterLesStylesDeLaGarde(h);
  await h.envoyer({ type: 'ui-ready' });
  assert.ok(JSON.parse(contenuAffiche(h)).styles.typography['écrans'].orbe);
  const generation = h.lireModeTokens().generation;
  const instantaneAvant = JSON.stringify(h.lireModeTokens().instantane);
  const avant = contenuConstruit.compteursDeLaReference.verdictsCalcules;
  await publierLesTokens(h);
  assert.equal(contenuConstruit.compteursDeLaReference.verdictsCalcules, avant + 1);
  await publierLesTokens(h, 3);
  assert.equal(h.lireModeTokens().generation, generation);
  assert.equal(JSON.stringify(h.lireModeTokens().instantane), instantaneAvant);
  assert.equal(contenuConstruit.compteursDeLaReference.verdictsCalcules, avant + 1);
});

test('P47 3.6 un style changé dans un dossier décoché renouvelle l’instantané et la garde entière', async () => {
  const h = ouvrirModeTokens();
  const styles = await ajouterLesStylesDeLaGarde(h);
  await h.envoyer({ type: 'ui-ready' });
  const etat = h.lireModeTokens().choix.etat;
  await h.envoyer({ type: 'choix', choix: rangerLeChoix(choix.cocherUnDossierDeStyles(etat, 'typography', 'brouillons', false)) });
  await laisserConstruire(h);
  const contenu = contenuAffiche(h);
  assert.equal(JSON.parse(contenu).styles.typography.brouillons, undefined);
  await publierLesTokens(h);
  const generation = h.lireModeTokens().generation;
  const instantaneAvant = JSON.stringify(h.lireModeTokens().instantane);
  const avant = { ...contenuConstruit.compteursDeLaReference };
  styles[1].fontSize = 23;
  await publierLesTokens(h, 3);
  assert.notEqual(JSON.stringify(h.lireModeTokens().instantane), instantaneAvant);
  assert.ok(h.lireModeTokens().generation > generation);
  assert.equal(contenuAffiche(h), contenu);
  assert.equal(contenuConstruit.compteursDeLaReference.verdictsCalcules, avant.verdictsCalcules + 1);
  assert.equal(contenuConstruit.compteursDeLaReference.construites, avant.construites + 1);
});

test('P48 2.4 une description dans Keys exclue renouvelle la génération et la garde entière', async () => {
  const h = ouvrirModeTokens();
  await h.envoyer({ type: 'ui-ready' });
  await h.envoyer({ type: 'choix', choix: choixSansLaCollection(h, 'Keys').choix });
  await laisserConstruire(h);
  const contenu = contenuAffiche(h);
  await publierLesTokens(h);
  const generation = h.lireModeTokens().generation;
  const avant = { ...contenuConstruit.compteursDeLaReference };
  const keys = (await h.runtime.variables.getLocalVariableCollectionsAsync()).find((c) => c.name === 'Keys')!;
  const v = (await h.runtime.variables.getLocalVariablesAsync()).find((v) => v.variableCollectionId === keys.id)!;
  v.description = 'Description inventée renouvelée';
  const messages = h.messages.length;
  await publierLesTokens(h, 3);
  assert.ok(h.lireModeTokens().generation > generation);
  assert.equal(contenuConstruit.compteursDeLaReference.verdictsCalcules, avant.verdictsCalcules + 1);
  assert.equal(contenuConstruit.compteursDeLaReference.construites, avant.construites + 1);
  for (const type of ['collections', 'choix', 'vue-du-choix', 'contenu-construit']) assert.ok(h.messages.slice(messages).some((m) => m.type === type), type);
  assert.equal(contenuAffiche(h), contenu);
});

for (const cause of ['indisponible', 'echec'] as const) {
  test(`P48 2.5 case puis Publier en repli ${cause} gardent contenu, verdict et tokens.json`, async () => {
    const sorties = [];
    for (const repli of [false, true]) {
      const h = ouvrirModeTokens([], false, repli && cause === 'indisponible');
      h.stockage.set('exportLocal', true);
      await h.envoyer({ type: 'ui-ready' });
      await h.envoyer({ type: 'choix', choix: choixSansLaCollection(h, 'Keys').choix });
      await laisserConstruire(h);
      h.worker.panne = repli && cause === 'echec';
      const traces: { voie: string; etapes: Record<string, number> }[] = [];
      const journaliser = console.log;
      console.log = (etiquette, trace) => { if (etiquette === '[ucm:mesure-tokens]') traces.push(JSON.parse(trace)); };
      try { await publierLesTokens(h); } finally { console.log = journaliser; }
      const retour = h.worker.retours.find((m) => m.type === 'tokens-verifies');
      assert.ok(retour, 'le verdict revient au sandbox');
      sorties.push({ contenu: contenuAffiche(h), retour, fichiers: h.messages.filter((m) => m.type === 'download').map((m) => m.content) });
      if (repli) {
        assert.ok(h.messages.some((m) => m.type === 'reponse-tokens-repli' && m.reponse.type === 'verifie'));
        assert.ok(traces.some((trace) => trace.voie === 'sandbox' && 'verifierLExport' in trace.etapes));
      }
    }
    assert.deepEqual(sorties[1], sorties[0]);
  });
}

test('la trace des tokens mesure la lecture des styles à part', async () => {
  const h = ouvrirModeTokens();
  const traces: { etapes: Record<string, number> }[] = [];
  const journaliser = console.log;
  console.log = (etiquette, trace) => { if (etiquette === '[ucm:mesure-tokens]') traces.push(JSON.parse(trace)); };
  try { await h.envoyer({ type: 'ui-ready' }); } finally { console.log = journaliser; }
  assert.ok(traces.some(({ etapes }) => Object.prototype.hasOwnProperty.call(etapes, 'lireLesStyles') && typeof etapes.lireLesStyles === 'number'));
});

test('P48 2.4 un verdict ancien ou de génération périmée ne déclenche aucun envoi', async () => {
  const h = ouvrirModeTokens();
  await h.envoyer({ type: 'ui-ready' });
  await publierLesTokens(h);
  const ancien = h.worker.retours.find((m) => m.type === 'tokens-verifies');
  assert.ok(ancien && ancien.type === 'tokens-verifies');
  const avant = h.appels.publications;
  h.worker.retenir = true;
  const seconde = publierLesTokens(h, 3);
  await tourner();
  await h.envoyer(ancien);
  await h.envoyer({ ...ancien, operation: 3, generation: ancien.generation - 1 });
  assert.equal(h.appels.publications, avant);
  h.worker.retenir = false;
  for (const message of h.worker.verdicts) h.circuit.recevoir(message);
  h.viderLeWorker();
  await seconde;
  assert.equal(h.appels.publications, avant + 1);
  await h.envoyer(ancien);
  assert.equal(h.appels.publications, avant + 1);
});

test('exporter-orchestration-017 : une bascule en mode Composant pendant la vérification des tokens laisse finir la publication', async () => {
  const h = ouvrirModeTokens();
  await h.envoyer({ type: 'ui-ready' });
  const avant = h.appels.publications;
  h.worker.retenir = true;
  const publication = publierLesTokens(h, 3);
  await tourner();
  assert.equal(h.worker.verdicts.length, 1, 'la vérification est demandée à l’écran');
  await h.envoyer({ type: 'mode', mode: 'composant' });
  await tourner();
  assert.equal(h.messages.some((m) => m.type === 'status' && m.state === 'error'), false, 'la bascule n’a pas terminé la publication');
  h.worker.retenir = false;
  for (const message of h.worker.verdicts) h.circuit.recevoir(message);
  h.viderLeWorker();
  await publication;
  assert.equal(h.appels.publications, avant + 1);
  assert.equal(h.messages.some((m) => m.type === 'status' && m.state === 'error'), false);
});

test('exporter-orchestration-019 : une liste de dépôts illisible à l’ouverture en mode Tokens ne renvoie aucun statut générique, et la réinitialisation relit les tokens', async () => {
  const h = ouvrir([]);
  h.stockage.set('depots', 'corrompu');
  await h.envoyer({ type: 'ui-ready' });
  assert.equal(h.messages.filter((m) => m.type === 'mode').at(-1)?.mode, 'tokens');
  assert.ok(h.messages.some((m) => m.type === 'depots-illisibles'));
  assert.equal(statuts(h).length, 0, 'aucun statut générique ne recouvre le constat');
  assert.equal(h.messages.some((m) => m.type === 'lecture-tokens'), false);
  const avant = h.messages.length;
  await h.envoyer({ type: 'reinitialiser-depots' });
  await tourner();
  assert.ok(h.messages.slice(avant).some((m) => m.type === 'lecture-tokens'), 'la réinitialisation relit le mode Tokens');
});

/** Le jeu et les signatures fabriqués pour la relecture, sans projection du sceau. */
function ouvrirPourRelire(depot = false) {
  const exports: string[] = [];
  const variantes = ['premiere', 'seconde'].map((id) => ({
    ...selectionDe(id), valeur: 0, removed: false,
    exportAsync: async (): Promise<{ id: string; valeur: number }> => { exports.push(id); return { id, valeur: variantes.find((v) => v.id === id)!.valeur }; },
  }));
  const jeu = {
    ...selectionDe('ensemble'), type: 'COMPONENT_SET', description: '', children: variantes,
    defaultVariant: variantes[0], getSharedPluginData: () => '',
    exportAsync: async () => { exports.push('COMPONENT_SET'); return variantes.map(({ valeur }) => valeur); },
  };
  variantes.forEach((v) => { v.parent = jeu; });
  const h = ouvrir([jeu]);
  if (depot) h.connecter();
  const selectionner = (noeuds: unknown[]) => h.selectionnerNoeuds(noeuds as ReturnType<typeof selectionDe>[]);
  return { h, jeu, variantes, exports, selectionner,
    analyser: () => h.envoyer({ type: 'analyser-composant', operation: 1 }),
    publier: () => h.envoyer({ type: 'publier', genre: 'component', operation: 2 }),
  };
}

test('P48 3.1 la sélection hors du composant ne déclenche aucun export pendant dix secondes', async () => {
  const b = ouvrirPourRelire();
  await b.analyser();
  b.selectionner([]);
  b.exports.length = 0;
  for (let temps = 1500; temps <= 10500; temps += 1500) await laisserRelire(b.h);
  assert.deepEqual(b.exports, []);
});

test('P62 5.4 un autre composant sélectionné arrête les exports du premier et garde sa carte', async () => {
  const b = ouvrirPourRelire();
  const attentes: (() => void)[] = [];
  const nombreuses = Array.from({ length: 30 }, (_, rang) => ({ ...b.variantes[0], id: `v${rang}`, exportAsync: async () => {
    b.exports.push(`v${rang}`);
    await new Promise<void>((rendre) => attentes.push(rendre));
    return { id: `v${rang}`, valeur: 0 };
  } }));
  b.jeu.children = nombreuses as never;
  b.h.pauses.reelles = true;
  const analyse = b.analyser();
  for (let tache = 0; tache < 20; tache++) await tourner();
  assert.equal(b.exports.length, 8);
  b.h.selectionner('autre');
  attentes.splice(0).forEach((rendre) => rendre());
  await analyse;
  assert.equal(b.exports.length, 8, 'aucun export ne part après la nouvelle sélection');
  assert.equal(b.h.appels.analyses, 0);
  assert.equal(b.h.messages.filter((m) => m.type === 'cible').at(-1)?.selectionId, 'autre');
  b.h.pauses.reelles = false;
  await b.h.attendreLaSelection();
  assert.equal(b.h.appels.analyses, 1);
});

test('P62 5.4 le dépôt se lit pendant le jugement du sceau, et chaque contrôle paraît à son tour', async () => {
  const b = ouvrirUnJeu();
  b.sceauDuJeu(await sceauPose(b));
  const depot = differe<void>();
  const lireFichier = b.h.forge.lireFichier;
  let demandesAuDepot = 0;
  b.h.forge.lireFichier = async (chemin, ref) => {
    demandesAuDepot += 1;
    await depot.promesse;
    return lireFichier(chemin, ref);
  };
  const analyse = b.analyser(contratSerialise());
  const etats = () => b.h.messages.flatMap((m) => (m.type === 'resume-composant' ? [m.controles.map(({ cle, etat }) => `${cle} ${etat}`).join(', ')] : []));
  for (let tache = 0; tache < 200 && !etats().at(-1)?.startsWith('sceau tenu'); tache++) await tourner();
  assert.ok(demandesAuDepot > 0, 'le dépôt est demandé avant la fin du jugement');
  assert.deepEqual(etats(), [
    'sceau en-cours', 'sceau en-cours, variables en-cours, tokens en-cours', 'sceau tenu, variables en-cours, tokens en-cours',
  ]);
  depot.resoudre();
  await analyse;
  assert.equal(etats().at(-1)?.includes('en-cours'), false);
});

test('P48 3.1 analyse, repos et Publier ne font aucun export de COMPONENT_SET', async () => {
  const b = ouvrirPourRelire(true);
  await b.analyser();
  await laisserRelire(b.h);
  await b.publier();
  assert.ok(b.exports.includes('premiere'));
  assert.ok(b.exports.includes('seconde'));
  assert.equal(b.exports.includes('COMPONENT_SET'), false);
});

test('P48 3.1 une variante se relit seule toutes les 1500 ms et deux variantes alternent', async () => {
  const b = ouvrirPourRelire();
  await b.analyser();
  b.selectionner([b.variantes[0]]);
  b.exports.length = 0;
  await laisserRelire(b.h);
  await laisserRelire(b.h);
  assert.deepEqual(b.exports, ['premiere', 'premiere']);
  b.selectionner(b.variantes);
  b.exports.length = 0;
  for (let tour = 0; tour < 4; tour++) await laisserRelire(b.h);
  assert.deepEqual(b.exports, ['premiere', 'seconde', 'premiere', 'seconde']);
});

test('P48 3.1 une retouche de la variante sélectionnée relance l’analyse', async () => {
  const b = ouvrirPourRelire();
  await b.analyser();
  b.selectionner([b.variantes[1]]);
  b.variantes[1].valeur++;
  await laisserRelire(b.h);
  assert.equal(b.h.appels.analyses, 2);
});

for (const vue of [true, false]) {
  test(`P48 3.1 regard relit une variante ${vue ? 'vue' : 'jamais vue'} depuis l’analyse`, async () => {
    const b = ouvrirPourRelire();
    await b.analyser();
    // La sélection du jeu à l'ouverture ne désigne aucune variante précise.
    if (vue) b.selectionner([b.variantes[1]]);
    b.selectionner([]);
    b.variantes[1].valeur++;
    await b.h.envoyer({ type: 'regard' });
    await b.h.attendreLesRetouches();
    assert.equal(b.h.appels.analyses, vue ? 2 : 1);
  });
}

for (const depot of [false, true]) {
  test(`P48 3.1 une variante jamais sélectionnée retouchée refuse ${depot ? 'Publier' : 'Télécharger'} et relance`, async () => {
    const b = ouvrirPourRelire(depot);
    await b.analyser();
    b.selectionner([]);
    b.variantes[1].valeur++;
    await b.publier();
    assert.ok(statuts(b.h).includes(TEXTES.publication.composantModifie));
    assert.equal(b.h.appels.publications, 0);
    assert.equal(b.h.messages.some(({ type }) => type === 'download'), false);
    await b.h.attendreLesRetouches();
    assert.equal(b.h.appels.analyses, 2);
  });
  test(`P48 3.1 ${depot ? 'Publier' : 'Télécharger'} inchangé conserve les octets analysés`, async () => {
    const b = ouvrirPourRelire(depot);
    const contenu = '{"name":"Balise","variants":[]}';
    b.h.exporte.traiter = async () => ({ ...resultat('Balise.contract.json'), content: contenu });
    await b.analyser();
    await b.publier();
    assert.equal(depot ? b.h.contenusPublies[0] : b.h.messages.find((m) => m.type === 'download')?.content, contenu);
  });
}

test('P48 3.1 une variante supprimée depuis l’analyse relance', async () => {
  const b = ouvrirPourRelire();
  await b.analyser();
  b.selectionner([b.variantes[0]]);
  b.variantes[0].removed = true;
  await laisserRelire(b.h);
  assert.equal(b.h.appels.analyses, 2);
});

test('P48 3.1 sélectionner un calque intérieur relit sa variante', async () => {
  const b = ouvrirPourRelire();
  await b.analyser();
  b.selectionner([{ ...selectionDe('texte'), type: 'TEXT', parent: b.variantes[1] }]);
  b.exports.length = 0;
  await laisserRelire(b.h);
  assert.deepEqual(b.exports, ['seconde']);
});

test('P48 3.1 sélectionner une pièce interne garde le sujet et relit la pièce', async () => {
  const b = ouvrirPourRelire();
  let valeur = 0;
  const maitre = { ...selectionDe('maitre'), name: '.Maitre', children: [],
    exportAsync: async () => { b.exports.push('maitre'); return { valeur }; },
  };
  Object.assign(b.variantes[0], { children: [{ id: 'pose', type: 'INSTANCE', getMainComponentAsync: async () => maitre }] });
  await b.analyser();
  b.selectionner([maitre]);
  await b.h.attendreLaSelection();
  assert.equal(b.h.appels.analyses, 1);
  b.exports.length = 0;
  await laisserRelire(b.h);
  assert.deepEqual(b.exports, ['maitre']);
  b.selectionner([]);
  valeur++;
  await b.h.envoyer({ type: 'regard' });
  await b.h.attendreLesRetouches();
  assert.equal(b.h.appels.analyses, 2);
});

test('une pièce interne retenue conserve son hôte au retour du mode Tokens', async () => {
  const b = ouvrirPourRelire();
  const maitre = { ...selectionDe('maitre'), name: '.Maitre', children: [], exportAsync: async () => ({ valeur: 0 }) };
  Object.assign(b.variantes[0], { children: [{ id: 'pose', type: 'INSTANCE', getMainComponentAsync: async () => maitre }] });
  await b.analyser();
  b.selectionner([maitre]);
  await b.h.attendreLaSelection();
  b.h.messages.length = 0;
  await b.h.envoyer({ type: 'mode', mode: 'tokens' });
  await b.h.envoyer({ type: 'mode', mode: 'composant' });
  await b.h.attendreLaSelection();
  for (let i = 0; i < 20; i++) await tourner();
  const cibles = b.h.messages.filter((m) => m.type === 'cible');
  assert.ok(cibles.length > 0);
  assert.equal(cibles.at(-1)?.selectionId, b.jeu.id, 'la carte vise toujours l’hôte');
  assert.equal(b.h.appels.analyses, 1, 'aucune analyse de la pièce seule');
});

test('une pièce interne sélectionnée laisse « Créer les règles » viser l’hôte affiché', async () => {
  const b = ouvrirPourRelire();
  const maitre: any = { ...selectionDe('maitre'), name: '.Maitre', children: [], exportAsync: async () => ({ valeur: 0 }) };
  Object.assign(b.variantes[0], { children: [{ id: 'pose', type: 'INSTANCE', getMainComponentAsync: async () => maitre }] });
  await b.analyser();
  b.selectionner([maitre]);
  await b.h.attendreLaSelection();
  await b.h.envoyer({ type: 'creer-regles', operation: 2 });
  assert.equal(b.h.appels.cibles[0].composant, b.jeu);
});

for (const variante of [false, true]) {
  test(`sélectionner ${variante ? 'une variante d’un' : 'un'} composant que le sujet utilise lance son analyse et change le nom affiché`, async () => {
    const b = ouvrirPourRelire();
    const icone = { ...selectionDe('icone'), name: 'Icon', type: variante ? 'COMPONENT_SET' : 'COMPONENT', children: [] as unknown[], exportAsync: async () => ({}) };
    const dessin = { ...selectionDe('icone-medium', icone as never), name: 'Size=medium', children: [], exportAsync: async () => ({}) };
    if (variante) icone.children.push(dessin);
    Object.assign(b.variantes[0], { children: [{ id: 'pose', type: 'INSTANCE', getMainComponentAsync: async () => (variante ? dessin : icone) }] });
    await b.analyser();
    assert.equal(b.h.appels.analyses, 1);
    b.selectionner([variante ? dessin : icone]);
    await b.h.attendreLaSelection();
    assert.equal(b.h.appels.analyses, 2);
    const cible = b.h.messages.filter((m) => m.type === 'cible').at(-1) as { selectionId?: string } | undefined;
    assert.equal(cible?.selectionId, 'icone');
  });
}

test('P48 3.1 analyse, publication et sélection en attente suspendent les relectures ciblées', async () => {
  const b = ouvrirPourRelire(true);
  await b.analyser();
  b.selectionner([b.variantes[0]]);
  const analyse = differe<ReturnType<typeof resultat>>();
  b.h.exporte.traiter = () => analyse.promesse;
  const enCours = b.analyser();
  await tourner();
  b.exports.length = 0;
  await laisserRelire(b.h);
  await b.h.envoyer({ type: 'regard' });
  assert.deepEqual(b.exports, []);
  analyse.resoudre(resultat('Balise.contract.json'));
  await enCours;
  const publication = differe<Awaited<ReturnType<typeof b.h.publication.traiter>>>();
  b.h.publication.traiter = () => publication.promesse;
  const envoi = b.publier();
  await tourner();
  b.exports.length = 0;
  await laisserRelire(b.h);
  await b.h.envoyer({ type: 'regard' });
  assert.deepEqual(b.exports, []);
  publication.resoudre({ status: 'created', path: 'Balise.contract.json', pullRequestUrl: 'https://github.com/o/r/pull/1' });
  await envoi;
  b.selectionner([selectionDe('autre')]);
  b.exports.length = 0;
  await laisserRelire(b.h);
  await b.h.envoyer({ type: 'regard' });
  assert.deepEqual(b.exports, []);
});

test('P48 3.1 une pièce interne sélectionnée sur une autre page relance sur la page du sujet', async () => {
  const b = ouvrirPourRelire();
  let valeur = 0;
  const maitre = { ...selectionDe('maitre-hors-page'), name: '.MaitreHorsPage', children: [], exportAsync: async () => ({ valeur }) };
  Object.assign(b.variantes[0], { children: [{ id: 'pose', type: 'INSTANCE', getMainComponentAsync: async () => maitre }] });
  const pageDuSujet = b.h.runtime.currentPage;
  const pages: unknown[] = [];
  b.h.exporte.traiter = async (_annoncer, options) => { pages.push(options?.page); return resultat('Balise.contract.json'); };
  await b.analyser();
  b.h.runtime.currentPage = { ...pageDuSujet, selection: [] };
  b.selectionner([maitre]);
  valeur++;
  await laisserRelire(b.h);
  assert.equal(pages.length, 2);
  assert.equal(pages[1], pageDuSujet);
});

// Quand la lecture du mode Tokens lève, le routeur poste l'échec sans opération : l'interface l'écrit sur la carte Tokens.
const echecGenerique = (h: ReturnType<typeof ouvrir>) => h.messages.filter((m) => m.type === 'status' && m.state === 'error' && m.operation === undefined);

test('une lecture du dépôt qui lève une SyntaxError poste l’échec, sans lecture Tokens', async () => {
  const h = ouvrir([], true);
  h.stockage.set('depots', DEUX_DEPOTS);
  h.stockage.set('depotActif', 'github:o/r');
  h.forge.lireFichier = async () => { throw new SyntaxError('Unexpected token < in JSON'); };
  await h.envoyer({ type: 'ui-ready' });
  await tourner();
  assert.equal(echecGenerique(h).length, 1);
  assert.equal(h.messages.some((m) => m.type === 'lecture-tokens'), false);
});

test('une lecture des variables que Figma refuse poste l’échec, sans lecture Tokens', async () => {
  const h = ouvrir([]);
  h.runtime.variables.getLocalVariablesAsync = async () => { throw new Error('Figma a refusé la lecture'); };
  await h.envoyer({ type: 'ui-ready' });
  await tourner();
  assert.equal(echecGenerique(h).length, 1);
  assert.equal(h.messages.some((m) => m.type === 'lecture-tokens'), false);
});

/* ---------- P52, 4.2 : les fichiers pour le code, du réglage du plugin à la demande de fusion ---------- */

const REGLAGE_DES_SORTIES = { actif: true, format: 'typescript', decoupage: 'type', dossier: 'src/tokens' } as const;
const sortiesDuPlugin = (h: ReturnType<typeof ouvrir>) => h.messages.filter((message) => message.type === 'sorties-du-plugin');
const sortiesAffichees = (h: ReturnType<typeof ouvrir>) => {
  const message = contenusConstruits(h).at(-1);
  assert.ok(message?.type === 'contenu-construit');
  return message;
};

/** Le banc de publication sur un petit fichier sans défaut : le kit écrit ses fichiers. */
function ouvrirPourPublierDesSorties(propre = true) {
  const banc = ouvrirPourPublier();
  if (propre) {
    const fichier = fichierPropre();
    banc.h.runtime.getLocalTextStylesAsync = async () => [];
    banc.h.runtime.variables.getLocalVariableCollectionsAsync = async () => fichier.collections;
    banc.h.runtime.variables.getLocalVariablesAsync = async () => fichier.variables;
  }
  return banc;
}

test('P52 4.2 le réglage des sorties s’écrit par un message, revient à l’écran et fait relire le dépôt', async () => {
  const { h } = ouvrirPourPublierDesSorties();
  await h.envoyer({ type: 'ui-ready' });
  assert.deepEqual(sortiesDuPlugin(h).map((message) => message.reglage.actif), [false], 'éteint à la première lecture');
  assert.equal(sortiesAffichees(h).sorties?.provenance, 'plugin');
  assert.deepEqual(sortiesAffichees(h).sorties?.fichiers, []);
  const lectures = h.lecturesDuMode.demandes;

  await h.envoyer({ type: 'regler-sorties', reglage: REGLAGE_DES_SORTIES });
  await laisserConstruire(h);
  const rendu = sortiesDuPlugin(h).at(-1)!;
  assert.deepEqual(JSON.parse(JSON.stringify([rendu.depot, rendu.reglage, rendu.champsInvalides])), ['github:o/r', REGLAGE_DES_SORTIES, []]);
  assert.equal(h.lecturesDuMode.demandes, lectures + 1);
  assert.deepEqual(JSON.parse(JSON.stringify(sortiesAffichees(h).sorties?.fichiers.map(({ chemin, etat }) => [chemin, etat]))), [['src/tokens/color.ts', 'nouveau'], ['src/tokens/dimension.ts', 'nouveau']]);
  assert.deepEqual(rangee(h, 'sortiesDesTokens', 'github:o/r')?.reglage, REGLAGE_DES_SORTIES);
  assert.equal(h.stockage.has('sortiesDesTokens') && rangee(h, 'sortiesDesTokens', 'gitlab:g/p'), undefined);
});

/* ---------- P52, 4.5 : le réglage des fichiers arrive avec les réglages, sans lecture du mode Tokens ---------- */

test('P52 4.5 l’ouverture en mode Composant envoie le réglage rangé du dépôt actif après settings', async () => {
  const h = ouvrirModeTokens([], true);
  h.stockage.set('sortiesDesTokens', { 'github:o/r': [{ reglage: REGLAGE_DES_SORTIES, collections: null, ecritLe: 1 }] });
  await h.envoyer({ type: 'mode', mode: 'composant' });
  await h.envoyer({ type: 'ui-ready' });
  await tourner();
  assert.equal(h.messages.some((message) => message.type === 'lecture-tokens'), false);
  const envois = sortiesDuPlugin(h);
  assert.equal(envois.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify([envois[0].depot, envois[0].reglage])), ['github:o/r', REGLAGE_DES_SORTIES]);
  assert.ok(h.messages.findIndex((message) => message.type === 'settings') < h.messages.indexOf(envois[0]));
});

test('P52 4.5 sans dépôt actif ou en export local, aucun réglage des fichiers ne part', async () => {
  const sans = ouvrirModeTokens([], true);
  sans.stockage.delete('depotActif');
  await sans.envoyer({ type: 'ui-ready' });
  await tourner();
  assert.deepEqual(sortiesDuPlugin(sans), []);

  const local = ouvrirModeTokens([], true);
  local.stockage.set('exportLocal', true);
  await local.envoyer({ type: 'ui-ready' });
  await tourner();
  assert.deepEqual(sortiesDuPlugin(local), []);
});

test('P52 4.5 un changement de dépôt actif envoie le réglage du nouveau dépôt', async () => {
  const h = ouvrirModeTokens([], true);
  const AUTRE = { ...REGLAGE_DES_SORTIES, dossier: 'autre/tokens' };
  h.stockage.set('sortiesDesTokens', { 'github:o/r': [{ reglage: REGLAGE_DES_SORTIES, collections: null, ecritLe: 1 }], 'gitlab:g/p': [{ reglage: AUTRE, collections: null, ecritLe: 1 }] });
  await h.envoyer({ type: 'ui-ready' });
  await tourner();
  await h.envoyer({ type: 'activer-depot', id: 'gitlab:g/p' });
  await tourner();
  const dernier = sortiesDuPlugin(h).at(-1)!;
  assert.deepEqual(JSON.parse(JSON.stringify([dernier.depot, dernier.reglage])), ['gitlab:g/p', AUTRE]);
  const reglages = h.messages.filter((message) => message.type === 'settings');
  assert.equal(sortiesDuPlugin(h).length, reglages.length, 'un envoi par annonce des réglages');
});

test('P52 4.2 un réglage refusé ne s’écrit pas, et sans dépôt actif rien ne s’écrit', async () => {
  const { h } = ouvrirPourPublierDesSorties();
  await h.envoyer({ type: 'ui-ready' });
  const lectures = h.lecturesDuMode.demandes;
  await h.envoyer({ type: 'regler-sorties', reglage: { ...REGLAGE_DES_SORTIES, dossier: '../dehors' } });
  const refus = sortiesDuPlugin(h).at(-1)!;
  assert.deepEqual([refus.champsInvalides, refus.reglage.actif], [['dossier'], false], 'le réglage resté rangé revient avec les champs refusés');
  assert.equal(h.stockage.has('sortiesDesTokens'), false);
  assert.equal(h.lecturesDuMode.demandes, lectures, 'aucune relecture');

  const local = ouvrirPourPublierDesSorties();
  local.h.stockage.delete('depotActif');
  await local.h.envoyer({ type: 'ui-ready' });
  await local.h.envoyer({ type: 'regler-sorties', reglage: REGLAGE_DES_SORTIES });
  assert.equal(local.h.stockage.has('sortiesDesTokens'), false);
  assert.deepEqual(sortiesDuPlugin(local.h), []);
});

test('P52 4.2 Publier dépose tokens.json et les fichiers de sortie dans une seule demande, et range les fichiers sortis', async () => {
  const { h, publications } = ouvrirPourPublierDesSorties();
  await h.envoyer({ type: 'ui-ready' });
  await h.envoyer({ type: 'regler-sorties', reglage: REGLAGE_DES_SORTIES });
  await laisserConstruire(h);
  await publierLesTokens(h, 3);
  assert.ok(dernierStatut(h)?.startsWith('Tokens exportés'));
  assert.equal(publications.length, 1);
  assert.deepEqual(publications[0].fichiers.map(({ chemin }) => chemin), ['tokens.json', 'src/tokens/color.ts', 'src/tokens/dimension.ts']);
  assert.equal(publications[0].fichiers[0].contenu, contenuAffiche(h));
  assert.ok(publications[0].fichiers[1].contenu.startsWith(ENTETE_ATTENDUE));
  assert.ok(publications[0].corps.includes('réglage du plugin'));
  assert.equal(publications[0].suppressions, undefined);
  assert.deepEqual(rangee(h, 'derniersEnvoisDesTokens', 'github:o/r')?.sortis, ['src/tokens/color.ts', 'src/tokens/dimension.ts']);
});

test('exporter-orchestration-018 un réglage des sorties illisible au clic sur Publier refuse la publication au lieu de retirer les fichiers de code', async () => {
  const { h, publications } = ouvrirPourPublierDesSorties();
  h.stockage.set('sortiesDesTokens', { 'github:o/r': [{ reglage: REGLAGE_DES_SORTIES, collections: null, ecritLe: 1 }] });
  await h.envoyer({ type: 'ui-ready' });
  await laisserConstruire(h);
  assert.deepEqual(sortiesAffichees(h).sorties?.fichiers.map(({ chemin }) => chemin), ['src/tokens/color.ts', 'src/tokens/dimension.ts'], 'l’écran montre les fichiers pour le code');
  const lire = h.runtime.clientStorage.getAsync;
  h.runtime.clientStorage.getAsync = async (cle: string) => {
    if (cle === 'sortiesDesTokens') throw new Error('stockage indisponible');
    return lire(cle);
  };
  await publierLesTokens(h, 3);
  assert.equal(publications.length, 0, 'aucune demande ne part');
  assert.equal(dernierStatut(h), TEXTES.publication.raisons.depotNonLu);
});

test('exporter-orchestration-020 un jeton enregistré hors de l’ASCII visible se dit sur le dépôt actif, avec la raison du jeton', async () => {
  const h = ouvrirModeTokens([], true);
  h.stockage.set('depots', [{ repoUrl: 'https://github.com/o/r', baseBranch: 'main', jeton: 'ghp_abc def' }]);
  await h.envoyer({ type: 'ui-ready' });
  await tourner();
  const raison = 'Ce jeton contient une espace ou un caractère invalide';
  assert.equal(h.messages.filter((message) => message.type === 'settings').at(-1)?.settings.actif, 'github:o/r');
  const pastille = h.messages.filter((message) => message.type === 'connection').at(-1);
  assert.equal(pastille?.pastille, 'Jeton refusé');
  assert.ok(pastille?.geste?.startsWith(raison));
  const carte = h.messages.find((message) => message.type === 'depot-teste');
  assert.equal(carte?.id, 'github:o/r');
  assert.ok(carte?.geste?.startsWith(raison));
});

test('P52 4.2 la publication suivante retire un .json sorti, un .ts marqué, et rien d’autre', async () => {
  const { h, publications } = ouvrirPourPublierDesSorties();
  const dossier: Record<string, string> = {
    'src/tokens/shadow.json': '{}\n',
    'src/tokens/dimension.json': '{}\n',
    'src/tokens/gradient.ts': `${ENTETE_ATTENDUE}\nexport const gradient = {} as const;\n`,
    'src/tokens/duration.ts': 'écrit à la main\n',
    'src/tokens/index.ts': 'export {};\n',
  };
  h.forge.listerLeDossier = async (chemin) => (chemin === 'src/tokens' ? Object.keys(dossier).map((cle) => ({ chemin: cle, empreinte: cle })) : []);
  const lire = h.forge.lireFichier;
  h.forge.lireFichier = async (chemin, ref) => (chemin in dossier ? { contenu: dossier[chemin], version: { commitId: 'c', lastCommitId: `l-${chemin}` } } : lire(chemin, ref));
  h.stockage.set('derniersEnvoisDesTokens', { 'github:o/r': [{
    choix: { collections: [], libraries: [] }, date: null, aplati: null, tropGrand: false, taille: 0, sortis: ['src/tokens/shadow.json'], collections: null, ecritLe: 1,
  }] });
  await h.envoyer({ type: 'ui-ready' });
  await h.envoyer({ type: 'regler-sorties', reglage: REGLAGE_DES_SORTIES });
  await laisserConstruire(h);
  assert.deepEqual(sortiesAffichees(h).sorties?.fichiers.filter(({ etat }) => etat === 'retrait').map(({ chemin }) => chemin), ['src/tokens/gradient.ts', 'src/tokens/shadow.json']);
  await publierLesTokens(h, 3);
  assert.deepEqual(publications[0].suppressions?.map(({ chemin, version }) => [chemin, version.lastCommitId]), [
    ['src/tokens/gradient.ts', 'l-src/tokens/gradient.ts'], ['src/tokens/shadow.json', 'l-src/tokens/shadow.json'],
  ]);
  assert.deepEqual(rangee(h, 'derniersEnvoisDesTokens', 'github:o/r')?.sortis, ['src/tokens/color.ts', 'src/tokens/dimension.ts']);
});

test('P52 4.2 un refus du kit est un constat à vérifier : tokens.json se publie seul et la mémoire des fichiers sortis reste', async () => {
  const { h, publications } = ouvrirPourPublierDesSorties(false);
  await h.envoyer({ type: 'ui-ready' });
  await h.envoyer({ type: 'regler-sorties', reglage: REGLAGE_DES_SORTIES });
  await laisserConstruire(h);
  const construit = sortiesAffichees(h);
  assert.deepEqual(construit.bloquants, []);
  assert.equal(construit.aVerifier.length, 1);
  assert.ok(construit.aVerifier[0].titre.includes('collection « Semantic »'));
  assert.ok(construit.aVerifier[0].elements?.every((phrase) => phrase.includes('boucle de liens')));
  assert.equal(construit.aVerifier[0].action, TEXTES.sorties.refusAction, 'un cycle se corrige dans Figma');
  assert.equal('severite' in construit.aVerifier[0], false);
  assert.deepEqual(construit.sorties?.fichiers, []);
  await publierLesTokens(h, 3);
  assert.equal(publications.length, 1);
  assert.deepEqual(publications[0].fichiers.map(({ chemin }) => chemin), ['tokens.json']);
  assert.equal('suppressions' in publications[0], false);
  assert.equal(h.stockage.has('derniersEnvoisDesTokens'), true);
});

test('P52 4.2 le réglage de ucm.config.json l’emporte sur celui du plugin et son provenance arrive à l’écran', async () => {
  const { h, publications } = ouvrirPourPublierDesSorties();
  const lire = h.forge.lireFichier;
  const config = JSON.stringify({ sorties: [{ format: 'json', decoupage: 'fichier-unique', resolution: 'valeurs', dossier: 'valeurs' }] });
  h.forge.lireFichier = async (chemin, ref) => (chemin === 'ucm.config.json' ? { contenu: config, version: {} } : lire(chemin, ref));
  await h.envoyer({ type: 'ui-ready' });
  await h.envoyer({ type: 'regler-sorties', reglage: REGLAGE_DES_SORTIES });
  await laisserConstruire(h);
  const { sorties } = sortiesAffichees(h);
  assert.equal(sorties?.provenance, 'depot');
  assert.deepEqual(sorties?.reglagePlugin, REGLAGE_DES_SORTIES, 'le réglage du plugin reste visible, grisé par l’écran');
  assert.deepEqual(sorties?.fichiers.map(({ chemin }) => chemin), ['valeurs/tokens.json']);
  await publierLesTokens(h, 3);
  assert.deepEqual(publications[0].fichiers.map(({ chemin }) => chemin), ['tokens.json', 'valeurs/tokens.json']);
  assert.ok(publications[0].corps.includes('réglage de `ucm.config.json`'));
});

test('P52 4.2 le repli du sandbox calcule les mêmes sorties que le Worker', async () => {
  const { h } = ouvrirPourPublierDesSorties();
  await h.envoyer({ type: 'ui-ready' });
  await h.envoyer({ type: 'regler-sorties', reglage: REGLAGE_DES_SORTIES });
  await laisserConstruire(h);
  const duWorker = sortiesAffichees(h);
  const lu = h.lireModeTokens() as { generation: number; choix: { etat: Parameters<typeof cocherUneCollection>[0] } };
  await h.runtime.ui.onmessage({ type: 'calcul-tokens-repli', requete: { type: 'lecture', demande: 900, generation: lu.generation } });
  await h.runtime.ui.onmessage({ type: 'calcul-tokens-repli', requete: { type: 'contenu', demande: 901, generation: lu.generation, choix: lu.choix.etat } });
  const reponse = h.messages.filter((message) => message.type === 'reponse-tokens-repli').at(-1);
  assert.ok(reponse?.type === 'reponse-tokens-repli' && reponse.reponse.type === 'contenu');
  assert.deepEqual(reponse.reponse.construit.sorties, duWorker.sorties);
  assert.deepEqual(reponse.reponse.construit.bloquants, duWorker.bloquants);
  assert.deepEqual(reponse.reponse.construit.aVerifier, duWorker.aVerifier);
});

test('un changement de destination en mode Tokens relit les tokens : l’écran vidé reçoit la lecture de la nouvelle destination', async () => {
  const h = ouvrirModeTokens();
  await h.envoyer({ type: 'ui-ready' });
  const lectures = () => h.messages.filter((m) => m.type === 'lecture-tokens').length;
  assert.equal(lectures(), 1);
  await h.envoyer({ type: 'export-local', valeur: true });
  await tourner();
  assert.equal(lectures(), 2, 'le passage au téléchargement sur le poste relit les tokens');
  await h.envoyer({ type: 'export-local', valeur: false });
  await tourner();
  assert.equal(lectures(), 3, 'le retour au dépôt relit les tokens');
  await h.envoyer({ type: 'actualiser' });
  assert.equal(lectures(), 4, 'une relecture sans changement de destination reste unique');
});

test('un changement de destination en mode Composant ne lit pas les tokens', async () => {
  const h = ouvrir();
  h.connecter();
  await h.envoyer({ type: 'ui-ready' });
  await h.envoyer({ type: 'export-local', valeur: true });
  await tourner();
  assert.equal(h.messages.some((m) => m.type === 'lecture-tokens'), false);
});

/* ---------- P62 : l'ouverture ---------- */

/** Le mode Tokens dont la forge répond seulement à `repondre()`. */
function ouvrirAvecUnDepotLent() {
  const h = ouvrirModeTokens();
  let repondre!: () => void;
  const reponse = new Promise<void>((resoudre) => { repondre = resoudre; });
  const demandees: string[] = [];
  h.forge.lireFichier = async (chemin) => {
    demandees.push(chemin);
    await reponse;
    return chemin === 'tokens.json' ? { contenu: publieAvecChoix(choixDeTest('publie', false)), version: {} } : null;
  };
  const avancer = async () => { for (let tache = 0; tache < 30; tache++) await tourner(); h.viderLeWorker(); await tourner(); };
  return { h, repondre, demandees, avancer };
}

test('P62 : le dépôt et les variables se demandent avant ui-ready, une seule fois, et rien ne part vers l’interface', async () => {
  const { h, repondre, demandees, avancer } = ouvrirAvecUnDepotLent();
  await avancer();
  assert.ok(demandees.length > 0);
  assert.equal(h.lecturesDuMode.variables, 1);
  assert.deepEqual(h.messages.map(({ type }) => type), ['mode']);
  repondre();
  await h.envoyer({ type: 'ui-ready' });
  await avancer();
  assert.equal(h.lecturesDuMode.variables, 1);
  assert.equal(demandees.filter((chemin) => chemin === 'tokens.json').length, 1);
  assert.equal(contenusConstruits(h).length, 1);
});

test('P62 : en mode Composant, l’ouverture ne demande ni le dépôt des tokens ni les variables', async () => {
  const h = ouvrirModeTokens([selectionDe('a')]);
  for (let tache = 0; tache < 20; tache++) await tourner();
  assert.equal(h.lecturesDuMode.variables, 0);
  assert.equal(h.lecturesDuMode.fichiers.length, 0);
});

test('P62 : les collections s’affichent avant la réponse du dépôt, sans case ni publication, puis le choix publié arrive', async () => {
  const { h, repondre, avancer } = ouvrirAvecUnDepotLent();
  const ouverture = h.envoyer({ type: 'ui-ready' });
  await avancer();
  const provisoire = h.messages.find((m) => m.type === 'lecture-tokens');
  assert.ok(provisoire?.type === 'lecture-tokens');
  assert.equal(provisoire.provisoire, true);
  assert.equal(provisoire.nonLu, false, 'un dépôt en cours de lecture n’est pas un échec');
  assert.ok(h.messages.some(({ type }) => type === 'vue-du-choix'));
  assert.equal(contenusConstruits(h).length, 0);
  await h.envoyer({ type: 'choix', choix: choixDeTest('a') });
  await h.envoyer({ type: 'publier', genre: 'tokens', operation: 2, empreinte: null });
  assert.equal(h.stockage.has('choixDesTokens'), false);
  assert.equal(h.appels.publications, 0);
  repondre();
  await ouverture;
  await avancer();
  assert.equal(h.messages.filter(({ type }) => type === 'lecture-tokens').length, 1, 'les variables ne repartent pas');
  assert.equal(choixAffiche(h).source, 'publication');
  assert.equal(choixAffiche(h).nonLu, false);
  assert.equal(contenusConstruits(h).length, 1);
  await h.envoyer({ type: 'choix', choix: choixDeTest('a') });
  assert.equal(h.stockage.has('choixDesTokens'), true);
});

test('P62 : un dépôt qui casse après l’affichage des collections se dit non lu', async () => {
  const h = ouvrirModeTokens();
  let refuser!: (erreur: Error) => void;
  h.forge.lireFichier = () => new Promise((_resoudre, rejeter) => { refuser = rejeter; });
  const ouverture = h.envoyer({ type: 'ui-ready' });
  for (let tache = 0; tache < 30; tache++) await tourner();
  assert.ok(h.messages.some(({ type }) => type === 'lecture-tokens'));
  refuser(new SyntaxError('Unexpected token <'));
  await ouverture;
  for (let tache = 0; tache < 10; tache++) await tourner();
  h.viderLeWorker();
  assert.equal(choixAffiche(h).nonLu, true);
  assert.equal(contenusConstruits(h).at(-1)?.type, 'contenu-construit');
});

test('P62 : Actualiser garde la vue lue jusqu’à la réponse du dépôt', async () => {
  const h = ouvrirModeTokens();
  await h.envoyer({ type: 'ui-ready' });
  await tourner();
  h.viderLeWorker();
  const lectures = () => h.messages.filter(({ type }) => type === 'lecture-tokens').length;
  const avant = lectures();
  let repondre!: () => void;
  const reponse = new Promise<void>((resoudre) => { repondre = resoudre; });
  h.forge.lireFichier = async () => { await reponse; return null; };
  const actualisation = h.envoyer({ type: 'actualiser' });
  for (let tache = 0; tache < 30; tache++) await tourner();
  assert.equal(lectures(), avant);
  repondre();
  await actualisation;
  assert.equal(lectures(), avant + 1);
  assert.ok(h.messages.every((m) => m.type !== 'depot-des-tokens'));
});

test('P62 : l’avancement de la lecture part vers l’écran, étape par étape', async () => {
  const h = ouvrirModeTokens();
  await h.envoyer({ type: 'ui-ready' });
  const etapes = h.messages.flatMap((m) => m.type === 'avancement-de-la-lecture' ? [m] : []);
  assert.deepEqual([...new Set(etapes.map(({ phase }) => phase))], ['variables', 'collections']);
  assert.ok(h.messages.findIndex(({ type }) => type === 'avancement-de-la-lecture') < h.messages.findIndex(({ type }) => type === 'lecture-tokens'));
});

test('P62 : le parcours des sources attend que les variables soient montrées', async () => {
  const h = ouvrirModeTokens();
  let repondre!: () => void;
  const reponse = new Promise<void>((resoudre) => { repondre = resoudre; });
  const lire = h.runtime.variables.getLocalVariablesAsync;
  h.runtime.variables.getLocalVariablesAsync = async () => { await reponse; return lire(); };
  let pagesChargees = 0;
  Object.assign(h.runtime.root, { children: [{ type: 'PAGE', id: 'autre', children: [], loadAsync: async () => { pagesChargees += 1; }, findAllWithCriteria: () => [] }] });
  const reprendre = async () => {
    for (const [id, rappel] of [...h.temporisations]) if (h.delais.get(id) === 150) { h.temporisations.delete(id); rappel(); }
    for (let tache = 0; tache < 30; tache++) await tourner();
  };
  const ouverture = h.envoyer({ type: 'ui-ready' });
  await reprendre();
  await reprendre();
  assert.equal(pagesChargees, 0);
  repondre();
  await ouverture;
  await reprendre();
  assert.equal(pagesChargees, 1);
});

test('un composant B sélectionné pendant une création refusée est analysé après la fin de la création', async () => {
  const a: any = { ...selectionDe('a'), name: 'Alerte' };
  const b: any = { ...selectionDe('b'), name: 'Badge' };
  const h = ouvrir([a]);
  await h.envoyer({ type: 'analyser-composant', operation: 1 });
  assert.equal(h.appels.analyses, 1);
  assert.equal(h.appels.composantsAnalyses.at(-1), a, 'précondition : la carte montre A');

  // Le maître de l'instance source ne contient aucun exemple : la résolution, asynchrone, refuse.
  const resolution = differe<{ sources: unknown; refus: string | null }>();
  h.resolution.traiter = () => resolution.promesse;
  const creation = h.envoyer({ type: 'creer-regles', operation: 2 });
  for (let tour = 0; tour < 5; tour++) await tourner();

  h.selectionnerNoeuds([b]);
  await h.attendreLaSelection(); // Les 200 ms passent pendant la lecture du maître.
  assert.equal(h.appels.analyses, 1, 'précondition : la création en cours retient l’analyse de B');

  resolution.resoudre({ sources: null, refus: 'Le maître ne contient aucun exemple de règle.' });
  await creation;
  const refus = h.messages.filter((m: any) => m.type === 'status' && m.state === 'error' && m.operation === 2);
  assert.equal(refus.length, 1, 'précondition : la création est refusée');

  // Toute temporisation de sélection reposée après la création part, et le routeur avance.
  for (let tour = 0; tour < 10; tour++) {
    await h.attendreLaSelection();
  }
  assert.equal(h.appels.composantsAnalyses.at(-1), b, 'B, sélectionné, doit être analysé une fois la création finie');
});

for (const connecte of [true, false]) {
  test(`une retouche suivie de Publier avant la relance demande de publier après la nouvelle analyse (dépôt : ${connecte})`, async () => {
    const composant = selectionDe('a');
    const h = ouvrir([composant]);
    if (connecte) h.connecter();
    await h.envoyer({ type: 'analyser-composant', operation: 1 });
    const verdict = h.messages.filter((m) => m.type === 'verdict').at(-1) as { action?: string } | undefined;
    assert.ok(verdict?.action, 'le pied propose une sortie après l’analyse');
    h.retoucher({ id: 'fond', parent: { id: 'variant', parent: composant } });
    for (let i = 0; i < 5; i += 1) await tourner();
    const avantPublier = h.messages.length;
    await h.envoyer({ type: 'publier', genre: 'component', operation: 2, composantId: 'a' });
    const textes = h.messages.slice(avantPublier).map((m) => (m as { text?: string }).text);
    assert.equal(h.appels.publications, 0, 'rien ne part sur un dessin retouché');
    assert.ok(textes.includes(TEXTES.publication.composantModifie), JSON.stringify(textes));
  });
}
