/**
 * La capture et son banc de coût. L'aller-retour est la preuve de complétude : un monde fabriqué est capturé, la capture
 * passe par JSON, le chargeur rebâtit un double, et l'analyse complète rend sur le double la même sortie que sur l'original.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { BUDGET_DE_LAYERS_PAR_DEFAUT } from 'ucm-plugin-socle/src/composant/contract/budget';
import { analyserLeComposant } from 'ucm-plugin-socle/src/composant/contract/exportComponent';

import type { Contexte } from '../src/sandbox/contexte';
import { traiter, type Lecteurs } from '../src/sandbox/analyse';
import {
  BUDGET_DU_PARCOURS_MS, JEUX_DE_SEGMENTS, PROPRIETES_DE_NOEUD, capturerLeComposant, comparerLesParcours, capturerSiDemande, choisirLHorloge, mesurerLeCoutDesLectures, nomDeLaCapture,
  type CaptureArchitect, type MessageDeCapture,
} from '../src/sandbox/capture';
import { fondDeLaPageFigma } from '../src/catalogue';
import { enregistrerLesImports, mesurerLePortDeLecture } from '../src/lecture';
import { captureActive, estUneCapture, recevoirLaCapture } from '../src/ui/capture';
import { classement, proprietesDuType, typesDeNoeud } from '../../plugin-socle/tests/couvertureFigma.lecture';
import { TABLE, TYPES_HORS_COMPOSANT } from '../../plugin-socle/tests/couvertureFigma.table';
import { capturerLAnalyse } from './parite';
import { doubleDepuisCapture } from './outils/capture';
import { fabriquerLeMonde, noeud, type NoeudFabrique } from './outils/mondeFabrique';

const globale = globalThis as { figma?: unknown };

/** Joue l'analyse complète du sandbox, lecteurs de Figma compris, sur un double posé en global `figma` comme le fait le runtime. */
async function analyserSur(figma: unknown, surCapture?: (message: MessageDeCapture) => void, demande: { capturer?: boolean } = {}) {
  const precedent = globale.figma;
  globale.figma = figma;
  try {
    return await capturerLAnalyse(() => {
      const envoyes: never[] = [];
      const contexte: Contexte = {
        figma: figma as PluginAPI,
        envoyer: (message) => envoyes.push(message as never),
        surveillerLeDocument: () => [],
        ...(surCapture ? { envoyerLaCapture: surCapture } : {}),
      };
      return { b: { contexte, envoyes }, lectures: {} as Lecteurs };
    }, () => async (_demande, contexte) => traiter({ type: 'analyser', ...demande }, contexte));
  } finally {
    globale.figma = precedent;
  }
}

/** Le contrat que le moteur produit sur `figma`, sans la date de génération. */
async function contratDuMoteur(figma: unknown, jeu: unknown, page: unknown): Promise<unknown> {
  const precedent = globale.figma;
  globale.figma = figma;
  try {
    const resultat = await analyserLeComposant(async () => {}, { composant: jeu as ComponentSetNode, page: page as PageNode, budgetDeLayers: BUDGET_DE_LAYERS_PAR_DEFAUT, jeton: { leve: false }, respirer: async () => {} });
    assert.equal(resultat.etat, 'complete');
    return JSON.parse(resultat.export.content.replace(/"\d{4}-\d\d-\d\dT[^"]*"/g, '"date"'));
  } finally {
    globale.figma = precedent;
  }
}

async function capturerLeMonde() {
  const monde = fabriquerLeMonde();
  const original = await analyserSur(monde.figma);
  const capture = JSON.parse(JSON.stringify(await capturerLeComposant(monde.figma as unknown as PluginAPI, { jeu: monde.jeu, page: monde.page }))) as CaptureArchitect;
  return { monde, original, capture };
}

test('l’analyse d’un monde fabriqué ne s’arrête pas : l’aller-retour compare une vraie sortie', async () => {
  const { original } = await capturerLeMonde();
  const resultat = original.messages.find((message) => message.type === 'analyse');
  assert.ok(resultat && resultat.type === 'analyse');
  assert.notEqual(resultat.statut, 'arretee');
  assert.equal(original.releve?.variants.length, 3);
});

test('capturer puis recharger : le relevé, le moteur et les contrôles rendent la sortie de l’original', async () => {
  const { monde, original, capture } = await capturerLeMonde();
  const rejoue = doubleDepuisCapture(capture);
  assert.deepEqual(await analyserSur(rejoue.figma), original);
  assert.deepEqual(
    await contratDuMoteur(rejoue.figma, rejoue.noeud(capture.jeu), rejoue.noeud(capture.page)),
    await contratDuMoteur(monde.figma, monde.jeu, monde.page),
  );
});

test('la capture porte ce que le code encode à part : valeur mixte, lecture qui lève, référence, absence', async () => {
  const { capture } = await capturerLeMonde();
  const texte = capture.noeuds.texte;
  assert.deepEqual(texte.proprietes.fills, { $: 'mixte' });
  assert.deepEqual(texte.proprietes.absoluteRenderBounds, { $: 'erreur', message: 'Rendu illisible' });
  assert.deepEqual(capture.noeuds.repos.proprietes.parent, { $: 'noeud', id: 'jeu' });
  assert.ok(!('characters' in capture.noeuds.repos.proprietes), 'une propriété que le type n’expose pas reste absente');
  assert.deepEqual(Object.keys(texte.segments ?? {}).sort(), JEUX_DE_SEGMENTS.map((champs) => [...champs].sort().join(',')).sort());
  assert.deepEqual(capture.noeuds.instance.maitre, { $: 'noeud', id: 'maitre' });
  assert.ok(capture.noeuds.maitre && capture.noeuds['jeu-icone'] && capture.noeuds.vecteur, 'le maître, son jeu et ses descendants sont capturés');
  assert.deepEqual(capture.noeudsParIdentifiant['hors-arbre'], { $: 'noeud', id: 'hors-arbre' });
  assert.deepEqual(capture.pages.page.criteres.TEXT, ['texte', 'texte-survol', 'nom', 'autre-texte'].map((id) => ({ $: 'noeud', id })));
  assert.equal(capture.noeuds['autre-texte'].superficiel, true);
  assert.equal(capture.noeuds.regles.superficiel, undefined, 'le conteneur de règles se capture entier');
  assert.deepEqual(Object.keys(capture.libraries?.imports ?? {}), [], 'l’analyse du monde fabriqué n’importe rien : la capture n’en invente pas');
  assert.ok(capture.variables.espace && capture.styles['S:titre']);
  assert.equal(capture.variables['VariableID:cle-lib-v/1:1'], null, 'la variable de library se lit comme l’analyse l’a laissée, avant l’import de la capture');
  assert.equal(capture.fichier.niveau, 'AAA');
  assert.deepEqual(capture.limites, { noeudsTronques: false, textesDePageTronques: false });
});

test('le double lève sur ce que la capture ne contient pas, au lieu d’inventer une valeur', async () => {
  const { capture } = await capturerLeMonde();
  const rejoue = doubleDepuisCapture(capture);
  const texte = rejoue.noeud('texte') as { getStyledTextSegments(champs: string[]): unknown; absoluteRenderBounds: unknown; fills: unknown };
  assert.throws(() => texte.getStyledTextSegments(['fontSize']), /n'est pas capturé/);
  assert.throws(() => texte.absoluteRenderBounds, /Rendu illisible/);
  assert.equal(texte.fills, rejoue.mixte);
  await assert.rejects((rejoue.figma as { variables: { importVariableByKeyAsync(cle: string): Promise<unknown> } }).variables.importVariableByKeyAsync('inconnue'));
});

test('tout nom que le relevé et le moteur lisent sur un nœud est dans la liste de capture', async () => {
  const { capture } = await capturerLeMonde();
  const lus = new Set<string>();
  const rejoue = doubleDepuisCapture(capture, { surLectureNonCapturee: ({ champ }) => lus.add(champ) });
  await analyserSur(rejoue.figma);
  const methodes = new Set(['findAll', 'findOne', 'findChildren', 'findAllWithCriteria', 'getStyledTextSegments', 'getMainComponentAsync']);
  const oublies = [...lus].filter((champ) => !PROPRIETES_DE_NOEUD.includes(champ) && !methodes.has(champ));
  assert.deepEqual(oublies, []);
  assert.ok(lus.size > 0, 'le relevé lit des propriétés que le type du nœud n’expose pas');
});

test('le détecteur de complétude signale un nom hors liste', async () => {
  const { capture } = await capturerLeMonde();
  const lus: string[] = [];
  const rejoue = doubleDepuisCapture(capture, { surLectureNonCapturee: ({ champ }) => lus.push(champ) });
  void (rejoue.noeud('texte') as Record<string, unknown>).champInconnuDeLaListe;
  assert.deepEqual(lus, ['champInconnuDeLaListe']);
});

test('autoRename entre dans la capture ; une capture ancienne qui ne le porte pas se charge et rend un relevé sans ce champ', async () => {
  assert.ok(PROPRIETES_DE_NOEUD.includes('autoRename'));
  const monde = fabriquerLeMonde();
  const texteDuMonde = monde.jeu.children?.[0].children?.find((enfant) => enfant.id === 'texte');
  assert.ok(texteDuMonde, 'le monde fabriqué a un texte sous son premier variant');
  Object.defineProperty(texteDuMonde, 'autoRename', { value: true, enumerable: true, configurable: true });
  const capture = JSON.parse(JSON.stringify(await capturerLeComposant(monde.figma as unknown as PluginAPI, { jeu: monde.jeu, page: monde.page }))) as CaptureArchitect;
  assert.equal(capture.noeuds.texte.proprietes.autoRename, true, 'la capture relève autoRename');
  const autoRenameDuTexte = async (donnees: CaptureArchitect) => (await analyserSur(doubleDepuisCapture(donnees).figma)).releve?.variants[0].layers.find(({ id }) => id === 'texte')?.texte;
  assert.equal((await autoRenameDuTexte(capture))?.autoRename, true);
  delete capture.noeuds.texte.proprietes.autoRename;
  const ancien = await autoRenameDuTexte(capture);
  assert.ok(ancien, 'la capture ancienne se charge');
  assert.equal('autoRename' in ancien, false);
});

test('le double compte chaque lecture par nœud et par champ', async () => {
  const { capture } = await capturerLeMonde();
  const lectures: string[] = [];
  const rejoue = doubleDepuisCapture(capture, { surLecture: ({ noeud, champ }) => lectures.push(`${noeud}.${champ}`) });
  const repos = rejoue.noeud('repos') as { name: string; findAll(): unknown[] };
  void repos.name;
  void repos.findAll();
  assert.deepEqual(lectures, ['repos.name', 'repos.findAll']);
});

test('sans le drapeau de la demande, aucune capture ne s’exécute', async () => {
  const monde = fabriquerLeMonde();
  const envois: MessageDeCapture[] = [];
  const enregistrer = (message: MessageDeCapture): void => { envois.push(message); };
  await analyserSur(monde.figma, enregistrer);
  assert.equal(envois.length, 0, 'la demande n’a pas `capturer`');

  const interdit = new Proxy({}, { get() { throw new Error('la capture a lu Figma'); } });
  const contexte: Contexte = { figma: interdit as PluginAPI, envoyer() {}, surveillerLeDocument: () => [], envoyerLaCapture: enregistrer };
  await capturerSiDemande({}, contexte, { noeud: monde.jeu, page: monde.page });
  await capturerSiDemande({ capturer: false }, contexte, { noeud: monde.jeu, page: monde.page });
  await capturerSiDemande({ capturer: true }, { ...contexte, envoyerLaCapture: undefined }, { noeud: monde.jeu, page: monde.page });
  await capturerSiDemande({ capturer: true }, contexte, null);
  assert.equal(envois.length, 0);
});

test('avec le drapeau, la capture part après l’analyse avec son résumé et son banc', async () => {
  const monde = fabriquerLeMonde();
  const envois: MessageDeCapture[] = [];
  await analyserSur(monde.figma, (message) => envois.push(message), { capturer: true });
  assert.equal(envois.length, 1);
  const [message] = envois;
  assert.equal(estUneCapture(message), true);
  assert.match(message.nom, /^capture-architect-\d{4}-\d\d-\d\d-\d\d-\d\d-\d\d\.json$/);
  const contenu = JSON.parse(message.contenu) as { capture: CaptureArchitect; banc: { mesures: unknown[] } };
  assert.equal(contenu.capture.jeu, 'jeu');
  assert.equal(message.resume.noeuds, Object.keys(contenu.capture.noeuds).length);
  assert.equal(message.resume.octets, message.contenu.length);
  assert.ok(contenu.banc.mesures.length > 0);
  assert.equal(nomDeLaCapture(new Date('2026-01-02T03:04:05.678Z')), 'capture-architect-2026-01-02-03-04-05.json');
});

test('le banc lit chaque propriété sur un nœud de chaque sorte et chronomètre les méthodes coûteuses', async () => {
  const monde = fabriquerLeMonde();
  let tic = 0;
  const horloge = { nom: 'performance.now' as const, maintenant: () => (tic += 0.5) };
  let cessions = 0;
  const banc = await mesurerLeCoutDesLectures(monde.jeu, { horloge, ceder: async () => { cessions += 1; }, repetitionsParPropriete: 10, repetitionsParMethode: 10 });
  const types = new Set(banc.mesures.map((mesure) => mesure.type));
  assert.deepEqual([...types].sort(), ['COMPONENT', 'FRAME', 'INSTANCE', 'RECTANGLE', 'TEXT']);
  const lectures = new Set(banc.mesures.map((mesure) => `${mesure.type}.${mesure.lecture}`));
  for (const attendu of ['COMPONENT.layoutMode', 'TEXT.characters', 'INSTANCE.overrides', 'TEXT.getStyledTextSegments(fontSize,fontWeight,fills,boundVariables,textStyleId)', 'TEXT.getStyledTextSegments(listOptions,textStyleOverrides)', 'INSTANCE.getMainComponentAsync()', 'COMPONENT.findAll(() => true)']) {
    assert.ok(lectures.has(attendu), `${attendu} est mesuré`);
  }
  assert.ok(!lectures.has('COMPONENT.characters'), 'une propriété que le type n’expose pas n’est pas mesurée');
  assert.equal(banc.mesures.find((mesure) => mesure.type === 'TEXT' && mesure.lecture === 'absoluteRenderBounds')?.leve, true);
  assert.equal(banc.mesures.find((mesure) => mesure.lecture === 'layoutMode' && mesure.type === 'COMPONENT')?.microsecondesParLecture, 50, 'une durée de 0,5 ms sur 10 lectures vaut 50 microsecondes par lecture');
  assert.ok(cessions >= banc.mesures.length, 'la main passe après chaque propriété et chaque lot');
  assert.equal(banc.horloge, 'performance.now');
});

test('le banc compare parcours natif et parcours explicite sur le jeu entier, dans le même ordre', async () => {
  const monde = fabriquerLeMonde();
  const banc = await mesurerLeCoutDesLectures(monde.jeu, { ceder: async () => {}, repetitionsParPropriete: 1, repetitionsParMethode: 1 });
  const attendus = (monde.jeu as unknown as { findAll(filtre: () => boolean): unknown[] }).findAll(() => true).length;
  assert.ok(attendus > 3, 'le jeu a des descendants au-delà de ses variants');
  assert.deepEqual(banc.parcours?.natif.noeuds, attendus);
  assert.deepEqual(banc.parcours?.explicite.noeuds, attendus);
  assert.equal(banc.parcours?.memeOrdre, true);
});

test('le parcours explicite passe la main quand sa tranche dépasse le budget, hors du temps de calcul', async () => {
  const monde = fabriquerLeMonde();
  let tic = 0;
  const horloge = { nom: 'performance.now' as const, maintenant: () => (tic += BUDGET_DU_PARCOURS_MS) };
  let cessions = 0;
  const parcours = await comparerLesParcours(monde.jeu as never, horloge, async () => { cessions += 1; tic += 1000; });
  assert.equal(parcours.memeOrdre, true);
  assert.equal(parcours.explicite.cessions, parcours.explicite.noeuds, 'chaque nœud dépasse le budget : une cession par nœud');
  assert.equal(cessions, parcours.explicite.cessions + 1, 'une cession de plus sépare les deux parcours');
  assert.ok(parcours.explicite.calculMs < 1000, 'les 1000 ms de chaque cession ne comptent pas dans le calcul');
});

test('l’horloge du banc est performance.now quand il existe, sinon Date.now', () => {
  assert.equal(choisirLHorloge({ performance: { now: () => 1 } }).nom, 'performance.now');
  assert.equal(choisirLHorloge({}).nom, 'Date.now');
});

test('l’interface ne télécharge la capture que dans le build de capture', () => {
  const message: MessageDeCapture = { type: 'capture-architect', nom: 'capture.json', contenu: '{}', resume: {} as never };
  const telechargements: string[] = [];
  const globaleDeTest: Record<string, unknown> = {};
  const recevoir = (actif: boolean) => recevoirLaCapture(message, { actif, telecharger: (nom, contenu, type) => { telechargements.push(`${nom} ${contenu} ${type}`); }, globale: globaleDeTest });
  assert.equal(recevoir(false), false);
  assert.deepEqual(telechargements, []);
  assert.equal(globaleDeTest.UCM_ARCHITECT_CAPTURE, undefined);
  assert.equal(recevoir(true), true);
  assert.deepEqual(telechargements, ['capture.json {} application/json']);
  assert.equal(globaleDeTest.UCM_ARCHITECT_CAPTURE, '{}');
  assert.equal(captureActive({}), false);
  assert.equal(captureActive({ UCM_ARCHITECT_CAPTURER: true }), true);
});

test('la capture n’importe aucune variable : elle ne reprend que les imports que le port de lecture a enregistrés', async () => {
  const monde = fabriquerLeMonde();
  const appels: string[] = [];
  const brut = monde.figma.variables.importVariableByKeyAsync;
  monde.figma.variables.importVariableByKeyAsync = async (cle: string) => { appels.push(cle); return brut(cle); };

  const sans = await capturerLeComposant(monde.figma as unknown as PluginAPI, { jeu: monde.jeu, page: monde.page });
  assert.deepEqual(appels, []);
  assert.deepEqual(sans.libraries?.imports, {});

  assert.equal(enregistrerLesImports(false), null, 'sans drapeau, rien ne s’enregistre');
  const port = mesurerLePortDeLecture(monde.figma.variables as never);
  await port.importVariableByKeyAsync('cle-lib-v');
  const enregistres = enregistrerLesImports(true)!;
  await port.importVariableByKeyAsync('cle-lib-v');
  await assert.rejects(port.importVariableByKeyAsync('inconnue'));
  enregistrerLesImports(false);
  assert.deepEqual(appels, ['cle-lib-v', 'cle-lib-v', 'inconnue'], 'seul le port a appelé l’import');

  const avec = await capturerLeComposant(monde.figma as unknown as PluginAPI, { jeu: monde.jeu, page: monde.page, imports: enregistres });
  assert.deepEqual(appels.length, 3, 'la capture n’a pas appelé l’import');
  assert.deepEqual(Object.keys(avec.libraries?.imports ?? {}), ['cle-lib-v', 'inconnue']);
  assert.equal((avec.libraries?.imports['cle-lib-v'] as { key: string }).key, 'cle-lib-v');
  assert.deepEqual(avec.libraries?.imports.inconnue, { $: 'erreur', message: 'Clé absente de la bibliothèque' });
});

test('une capture prise après une analyse porte les textes et les composants des pages des propriétaires rencontrés (F43)', async () => {
  const monde = fabriquerLeMonde({ avecWrapper: true });
  const jeuDeWrapper = monde.jeuDeWrapper as NoeudFabrique;
  const nomDuTexte = noeud('nom-w', 'TEXT', { name: 'component-name', characters: '.sizeWrapperButton' });
  const reglesAutres = noeud('regles-autres', 'INSTANCE', { name: '.componentRules', getMainComponentAsync: async () => null }, [noeud('cadre-w', 'FRAME', {}, [nomDuTexte])]);
  const autrePage = noeud('page-autre', 'PAGE', { name: 'Autres', selection: [], loadAsync: async () => {}, on() {}, off() {} }, [jeuDeWrapper, reglesAutres]);
  const racine = monde.page.parent as NoeudFabrique;
  racine.children = [...(racine.children ?? []), autrePage];
  autrePage.parent = racine;
  (monde.page.children as NoeudFabrique[]).splice((monde.page.children as NoeudFabrique[]).indexOf(jeuDeWrapper), 1);
  const supplementaires = new Map<string, NoeudFabrique>([[autrePage.id, autrePage], [reglesAutres.id, reglesAutres], ['cadre-w', reglesAutres.children![0]], [nomDuTexte.id, nomDuTexte]]);
  const lire = monde.figma.getNodeByIdAsync;
  monde.figma.getNodeByIdAsync = async (id: string) => supplementaires.get(id) ?? lire(id);

  const original = await analyserSur(monde.figma);
  const capture = JSON.parse(JSON.stringify(await capturerLeComposant(monde.figma as unknown as PluginAPI, { jeu: monde.jeu, page: monde.page }))) as CaptureArchitect;
  assert.ok('INSTANCE,COMPONENT,COMPONENT_SET' in capture.pages['page-autre'].criteres, 'la lecture des règles d’usage cherche aussi les composants de la page du propriétaire');
  assert.deepEqual(await analyserSur(doubleDepuisCapture(capture).figma), original, 'le rejeu ne s’arrête pas sur la page du propriétaire');
  assert.deepEqual(capture.pages['page-autre'].criteres.TEXT, [{ $: 'noeud', id: 'nom-w' }]);
  assert.equal(capture.noeuds['nom-w'].proprietes.characters, '.sizeWrapperButton');
  assert.equal(capture.noeuds['regles-autres'].superficiel, undefined, 'le conteneur de règles de la page du propriétaire se capture entier');
});

/** Les propriétés que la table de couverture classe pour les types de nœud d'un composant, par les typages installés de Figma. */
function proprietesClasseesParLaTable(): Map<string, string[]> {
  const hors = new Set<string>(TYPES_HORS_COMPOSANT);
  const classes = new Set(['portable', 'perte', 'prototype']);
  const rendues = new Map<string, string[]>();
  for (const type of typesDeNoeud.filter((candidat) => !hors.has(candidat))) {
    for (const propriete of proprietesDuType(type)) {
      const entree = TABLE[classement(type, propriete)];
      if (!entree || !classes.has(entree.classe)) continue;
      rendues.set(propriete, [...(rendues.get(propriete) ?? []), type]);
    }
  }
  return rendues;
}

/** Lues autrement que par la liste : `mainComponent` par `getMainComponentAsync` (champ `maitre`). */
const LUES_A_PART = new Set(['mainComponent']);

test('chaque propriété que la table de couverture classe portable, perte ou prototype est dans la liste de capture', () => {
  const absentes = [...proprietesClasseesParLaTable()].filter(([propriete]) => !PROPRIETES_DE_NOEUD.includes(propriete) && !LUES_A_PART.has(propriete)).map(([propriete, types]) => `${propriete} (${types.slice(0, 3).join(', ')})`);
  assert.deepEqual(absentes, [], 'Ajouter chaque propriété à PROPRIETES_DE_NOEUD dans packages/plugin-architect/src/sandbox/capture.ts.');
});

test('chaque propriété ajoutée à la capture pour la table de couverture fait l’aller-retour, valeur, erreur de lecture et absence comprises', async () => {
  const AJOUTEES = ['scaleFactor', 'animations', 'animationStyles', 'manualKeyframeTracks', 'timelines', 'reactions', 'overflowDirection', 'overlayPositionType', 'overlayBackground', 'overlayBackgroundInteraction', 'numberOfFixedChildren', 'transformModifiers', 'vectorPaths', 'vectorNetwork', 'textPathStartData', 'booleanOperation', 'handleMirroring', 'pointCount', 'innerRadius', 'arcData', 'hyperlink', 'strokeCap', 'strokeJoin', 'strokeMiterLimit', 'variableWidthStrokeProperties', 'complexStrokeProperties', 'cornerSmoothing', 'maskType', 'clipsContent', 'itemReverseZIndex', 'strokesIncludedInLayout', 'constrainProportions', 'targetAspectRatio', 'gridStyleId', 'gridAutoTracks', 'gridItemsPositioning', 'backgrounds', 'backgroundStyleId', 'horizontalPadding', 'verticalPadding', 'primaryAxisSizingMode', 'counterAxisSizingMode', 'variantGroupProperties'];
  for (const propriete of AJOUTEES) assert.ok(PROPRIETES_DE_NOEUD.includes(propriete), `${propriete} est capturée`);
  const valeur = (propriete: string) => [{ propriete, rang: 1 }];
  const champs: Record<string, unknown> = {};
  for (const propriete of AJOUTEES) champs[propriete] = valeur(propriete);
  champs.scaleFactor = 2;
  champs.numberOfFixedChildren = 3;
  const lit = { ...champs };
  const fixe = noeud('sujet-rond', 'FRAME', lit);
  const leve = noeud('sujet-leve', 'FRAME', { reactions: undefined });
  Object.defineProperty(leve, 'transformModifiers', { enumerable: true, get() { throw new Error('Lecture refusée'); } });
  const sans = noeud('sujet-sans', 'FRAME', {});
  const monde = fabriquerLeMonde();
  const jeu = monde.jeu as NoeudFabrique;
  for (const enfant of [fixe, leve, sans]) { enfant.parent = jeu; }
  jeu.children = [...(jeu.children ?? []), fixe, leve, sans];
  const capture = JSON.parse(JSON.stringify(await capturerLeComposant(monde.figma as unknown as PluginAPI, { jeu: monde.jeu, page: monde.page }))) as CaptureArchitect;
  for (const propriete of AJOUTEES) assert.deepEqual(capture.noeuds['sujet-rond'].proprietes[propriete], champs[propriete], propriete);
  assert.deepEqual(capture.noeuds['sujet-leve'].proprietes.transformModifiers, { $: 'erreur', message: 'Lecture refusée' });
  assert.deepEqual(capture.noeuds['sujet-leve'].proprietes.reactions, { $: 'indefini' });
  assert.ok(!('scaleFactor' in capture.noeuds['sujet-sans'].proprietes), 'une propriété que le nœud n’expose pas reste absente');
  const rejoue = doubleDepuisCapture(capture);
  const rond = rejoue.noeud('sujet-rond') as Record<string, unknown>;
  for (const propriete of AJOUTEES) assert.deepEqual(rond[propriete], champs[propriete], propriete);
  assert.notEqual(rond.reactions, rond.reactions, 'le double rend une copie neuve');
  assert.throws(() => (rejoue.noeud('sujet-leve') as Record<string, unknown>).transformModifiers, /Lecture refusée/);
  assert.equal((rejoue.noeud('sujet-leve') as Record<string, unknown>).reactions, undefined);
  assert.ok(!('scaleFactor' in (rejoue.noeud('sujet-sans') as Record<string, unknown>)));
});


test('le fond SOLID de la page courante survit à capturer puis recharger', async () => {
  const monde = fabriquerLeMonde();
  (monde.page as unknown as Record<string, unknown>).backgrounds = [{ type: 'SOLID', visible: true, opacity: 1, color: { r: 0.1, g: 0.2, b: 0.3 } }];
  const original = fondDeLaPageFigma((monde.figma as unknown as { currentPage: object }).currentPage);
  assert.deepEqual(original, { r: 0.1, g: 0.2, b: 0.3, a: 1 });
  const capture = JSON.parse(JSON.stringify(await capturerLeComposant(monde.figma as unknown as PluginAPI, { jeu: monde.jeu, page: monde.page }))) as CaptureArchitect;
  const rejoue = doubleDepuisCapture(capture);
  const rejouee = fondDeLaPageFigma((rejoue.figma as unknown as { currentPage: object }).currentPage);
  assert.deepEqual(rejouee, original);
});

const ID_DISTANT = 'VariableID:cle-primitive/9:9';

test('la primitive distante que cite une variable locale non liée est capturée et lisible au rejeu', async () => {
  const monde = fabriquerLeMonde();
  const figma = monde.figma as unknown as { variables: Record<string, (...args: any[]) => Promise<any>> };
  const locales = await figma.variables.getLocalVariablesAsync();
  const bonus = {
    id: 'bonus', name: 'carte/bonus', description: '', key: 'cle-bonus', remote: false, hiddenFromPublishing: false, variableCollectionId: 'c', resolvedType: 'COLOR',
    scopes: ['ALL_SCOPES'], codeSyntax: {}, valuesByMode: { 'c:Valeur': { type: 'VARIABLE_ALIAS', id: ID_DISTANT } },
  };
  const primitive = {
    id: ID_DISTANT, name: 'primitive/or', description: '', key: 'cle-primitive', remote: true, hiddenFromPublishing: false, variableCollectionId: 'c', resolvedType: 'COLOR',
    scopes: ['ALL_SCOPES'], codeSyntax: {}, valuesByMode: { 'c:Valeur': { r: 1, g: 0.8, b: 0, a: 1 } },
  };
  const ancienneLecture = figma.variables.getVariableByIdAsync;
  figma.variables.getLocalVariablesAsync = async () => [...locales, bonus];
  figma.variables.getVariableByIdAsync = async (id: string) => (id === ID_DISTANT ? primitive : id === 'bonus' ? bonus : ancienneLecture(id));

  // Témoin : sur l'original, la primitive se lit par son identifiant.
  assert.equal((await figma.variables.getVariableByIdAsync(ID_DISTANT))?.name, 'primitive/or');

  const capture = JSON.parse(JSON.stringify(await capturerLeComposant(monde.figma as unknown as PluginAPI, { jeu: monde.jeu, page: monde.page }))) as CaptureArchitect;
  const locale = (capture.locales.variables as Array<{ id: string }>).find(({ id }) => id === 'bonus');
  assert.ok(locale, 'bonus est dans locales.variables');
  assert.ok(ID_DISTANT in capture.variables, 'la primitive distante visée par bonus doit être capturée');

  const rejoue = doubleDepuisCapture(capture);
  const lue = await (rejoue.figma as unknown as { variables: { getVariableByIdAsync(id: string): Promise<{ name?: string } | null> } }).variables.getVariableByIdAsync(ID_DISTANT);
  assert.equal(lue?.name, 'primitive/or', 'le rejeu lit la primitive comme l’original');
});

const statutsDesHotes = (messages: Array<{ type: string; hotes?: { statut?: string; raison?: string } }>) =>
  messages.filter((m) => m.hotes).map((m) => m.hotes!.statut);

test('la recherche d’hôtes d’une pièce rend le même statut sur l’original et sur le rejeu de la capture', async () => {
  const monde = fabriquerLeMonde();
  const jeu = monde.jeu as unknown as Record<string, unknown> & { children: Array<Record<string, unknown>> };
  jeu.name = '.Carte';
  const instanceHote = noeud('instance-hote', 'INSTANCE', {
    name: '.Carte', visible: true, componentProperties: {}, overrides: [], getMainComponentAsync: async () => monde.repos,
  }, []);
  const hote = noeud('hote', 'COMPONENT', { name: 'Hote', key: 'cle-hote', visible: true }, [instanceHote]);
  (monde.page as unknown as { children: unknown[] }).children.push(hote);
  hote.parent = monde.page as never;
  for (const variante of jeu.children) variante.getInstancesAsync = async () => (variante.id === 'repos' ? [instanceHote] : []);
  const figma = monde.figma as unknown as { getNodeByIdAsync(id: string): Promise<unknown> };
  const lire = figma.getNodeByIdAsync;
  figma.getNodeByIdAsync = async (id: string) => (id === 'hote' ? hote : id === 'instance-hote' ? instanceHote : lire(id));

  const original = await analyserSur(monde.figma);
  const statutOriginal = statutsDesHotes(original.messages as never);
  assert.ok(statutOriginal.length > 0, 'l’analyse de la pièce dit son hôte');
  assert.equal(statutOriginal[0], 'unique', JSON.stringify(statutOriginal));

  const capture = JSON.parse(JSON.stringify(await capturerLeComposant(monde.figma as unknown as PluginAPI, { jeu: monde.jeu, page: monde.page }))) as CaptureArchitect;
  const rejoue = doubleDepuisCapture(capture);
  const rejouee = await analyserSur(rejoue.figma);
  const statutRejoue = statutsDesHotes(rejouee.messages as never);
  assert.deepEqual(statutRejoue, statutOriginal, `rejeu : ${JSON.stringify(statutRejoue)}`);
});

async function capturerUneChaine(longueur: number) {
  const monde = fabriquerLeMonde();
  const api = monde.figma as any;
  const locales = await api.variables.getLocalVariablesAsync();
  const chaine = Array.from({ length: longueur }, (_, i) => ({
    ...locales[1], id: `distant-${i}`, key: `cle-distant-${i}`, remote: true,
    valuesByMode: { 'c:Valeur': i === longueur - 1 ? { r: 1, g: 1, b: 1, a: 1 } : { type: 'VARIABLE_ALIAS', id: `distant-${i + 1}` } },
  }));
  monde.repos.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 }, boundVariables: { color: { type: 'VARIABLE_ALIAS', id: 'distant-0' } } }];
  const ancien = api.variables.getVariableByIdAsync;
  api.variables.getVariableByIdAsync = async (id: string) => chaine.find((v) => v.id === id) ?? ancien(id);
  const capture = await capturerLeComposant(api, { jeu: monde.jeu, page: monde.page });
  const rejoue = doubleDepuisCapture(JSON.parse(JSON.stringify(capture))).figma as any;
  return { capture, rejoue };
}

test('une chaîne de 10 variables distantes (9 renvois) se capture en entier', async () => {
  const { capture, rejoue } = await capturerUneChaine(10);
  assert.equal(capture.limites.noeudsTronques, false);
  assert.equal(capture.limites.textesDePageTronques, false);
  assert.ok(await rejoue.variables.getVariableByIdAsync('distant-9'), 'distant-9 doit se rejouer');
});

test('une chaîne de 11 variables distantes (10 renvois) se capture en entier', async () => {
  const { rejoue } = await capturerUneChaine(11);
  assert.ok(await rejoue.variables.getVariableByIdAsync('distant-10'), 'distant-10 doit se rejouer');
});
