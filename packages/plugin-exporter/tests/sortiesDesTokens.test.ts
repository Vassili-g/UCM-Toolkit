/**
 * Les fichiers pour le code dans le mode Tokens (P52, lot 4.2) : le réglage effectif, l'état de chaque fichier, le refus qui bloque,
 * la lecture des fichiers de la base et la publication dans une seule demande. Les noms et les valeurs sont inventés.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { ENTETE_ATTENDUE, lecturePropre } from './aides/sortiesDesTokens';
import { rapprocherLeChoix } from '../src/tokens/choix';
import { releverLesCollections } from '../src/tokens/collections';
import { construireLeContenu, verifierLExport } from '../src/tokens/contenuConstruit';
import {
  ecartDeLignes, estCandidat, enteteDesFichiersTs, etatsDesSorties, reglageDuPluginLisible, reglageEffectif, REGLAGE_DU_PLUGIN_PAR_DEFAUT, sortiesDuContenu,
} from '../src/tokens/sorties';
import type { FichierExistant, ReglageDuPlugin, SortiesDuDepot } from '../src/tokens/sorties';
import { corpsDeLaDemande, lireLeDepot, publishArtifact } from '../src/depot';
import type { DepotLu } from '../src/depot';
import type { DemandeOuverte } from '../src/forges/forge';
import type { EcritureDemandee } from '../src/forges/forge';
import { collectionsDuPoint } from '../src/ui/constats';
import { ErreurDeForge } from '../src/forges/forge';
import { forgeEnMemoire } from './aides/forgeEnMemoire';
import { TEXTES } from '../src/ui/textes';

const REGLAGE = { format: 'typescript', decoupage: 'type', resolution: 'valeurs', dossier: 'src/tokens' } as const;
const PLUGIN: ReglageDuPlugin = { actif: true, format: 'typescript', decoupage: 'type', dossier: 'src/tokens' };
const existant = (chemin: string, contenu: string): FichierExistant => ({ chemin, contenu, version: { commitId: 'c', lastCommitId: `l-${chemin}` } });

/* ---------- Le réglage effectif ---------- */

test('le réglage de ucm.config.json l’emporte, avec la provenance depot, même quand le plugin a le sien', () => {
  const effectif = reglageEffectif([REGLAGE, { ...REGLAGE, format: 'json', dossier: 'src/json' }], PLUGIN, 'tokens.json');
  assert.equal(effectif.provenance, 'depot');
  assert.equal(effectif.reglages.length, 2);
  assert.deepEqual(effectif.champsInvalides, []);
});

test('sans clé sorties, ou avec une liste vide, le réglage du plugin tient quand son interrupteur est allumé', () => {
  for (const declare of [undefined, []]) {
    assert.deepEqual(reglageEffectif(declare, PLUGIN, 'tokens.json'), { provenance: 'plugin', reglages: [REGLAGE], champsInvalides: [] });
  }
});

test('un interrupteur éteint, ou le réglage par défaut, ne produit aucune sortie', () => {
  assert.equal(REGLAGE_DU_PLUGIN_PAR_DEFAUT.actif, false);
  assert.deepEqual(reglageEffectif(undefined, REGLAGE_DU_PLUGIN_PAR_DEFAUT, 'tokens.json').reglages, []);
  assert.deepEqual(reglageEffectif(undefined, { ...PLUGIN, actif: false }, 'tokens.json').reglages, []);
});

test('un réglage du plugin que le kit refuserait ne produit aucune sortie et nomme son champ', () => {
  const collision = reglageEffectif(undefined, { ...PLUGIN, format: 'json', decoupage: 'fichier-unique', dossier: '.ucm' }, '.ucm/tokens.json');
  assert.deepEqual(collision, { provenance: 'plugin', reglages: [], champsInvalides: ['dossier'] });
  assert.deepEqual(reglageEffectif(undefined, { ...PLUGIN, dossier: '../dehors' }, 'tokens.json').champsInvalides, ['dossier']);
});

test('le réglage rangé se relit seulement quand il a la forme du réglage', () => {
  assert.deepEqual(reglageDuPluginLisible({ ...PLUGIN, inconnu: 1 }), PLUGIN);
  for (const mauvaise of [null, 'texte', [], { ...PLUGIN, actif: 'oui' }, { ...PLUGIN, format: 'css' }, { ...PLUGIN, dossier: '' }, { ...PLUGIN, decoupage: 'collection' }]) {
    assert.equal(reglageDuPluginLisible(mauvaise), null);
  }
});

test('chaque .ts et .json du dossier est candidat, hors le chemin de tokens.json', () => {
  for (const chemin of ['src/tokens/color.ts', 'src/tokens/color.json', 'src/tokens/tokens.ts', 'src/tokens/fontWeight.ts', 'src/tokens/index.ts']) {
    assert.equal(estCandidat(chemin, 'src/tokens/tokens.json'), true, chemin);
  }
  assert.equal(estCandidat('src/tokens/tokens.json', 'src/tokens/tokens.json'), false);
  assert.equal(estCandidat('src/tokens/LISEZMOI.md', 'src/tokens/tokens.json'), false);
});

test('un fichier sorti d’un $type que le kit ne connaît pas encore est relu sur la base, donc inchangé et non nouveau', () => {
  const produit = { chemin: 'src/tokens/fontWeight.ts', contenu: 'a\n', nombre: 1 };
  const [etat] = etatsDesSorties([produit], [{ chemin: produit.chemin, contenu: 'a\n', version: { sha: 's' } as never }], undefined);
  assert.equal(etat.etat, 'inchange');
});

test('un .ts écrit à la main dans le dossier, sans en-tête d’UCM, n’est jamais retiré', () => {
  const etats = etatsDesSorties([], [{ chemin: 'src/tokens/index.ts', contenu: 'export * from "./color";\n', version: { sha: 's' } as never }], ['src/tokens/index.ts']);
  assert.deepEqual(etats, []);
});

test('l’en-tête qui marque un fichier TypeScript est celui que le kit écrit', () => {
  assert.equal(enteteDesFichiersTs(), ENTETE_ATTENDUE);
});

/* ---------- L'état de chaque fichier ---------- */

test('les lignes d’écart se comptent en multiensemble : le plus grand de l’ajout et du retrait', () => {
  assert.equal(ecartDeLignes('a\nb\nb\n', 'a\nb\nb\n'), 0);
  assert.equal(ecartDeLignes('', 'a\nb\n'), 2);
  assert.equal(ecartDeLignes('a\nb\n', ''), 2);
  assert.equal(ecartDeLignes('a\nb\nc\n', 'c\nb\na\n'), 0, 'l’ordre ne compte pas');
  assert.equal(ecartDeLignes('a\nb\nb\n', 'b\nc\n'), 2, 'ajouté : c ; retiré : a et un b');
  assert.equal(ecartDeLignes('a\r\nb\r\n', 'a\nb\n'), 0);
  assert.equal(ecartDeLignes('a\n', 'a\nb\nc\nd\n'), 3);
});

const marque = `${ENTETE_ATTENDUE}\nexport const x = {} as const;\n`;

test('un fichier produit est nouveau, modifié ou inchangé, avec son nombre de lignes', () => {
  const produits = [
    { chemin: 'src/tokens/color.ts', contenu: 'a\nb\nc\n', nombre: 1 },
    { chemin: 'src/tokens/dimension.ts', contenu: 'x\ny\n', nombre: 1 },
    { chemin: 'src/tokens/number.ts', contenu: 'n\n', nombre: 1 },
  ];
  const etats = etatsDesSorties(produits, [existant('src/tokens/color.ts', 'a\nb\nz\n'), existant('src/tokens/dimension.ts', 'x\ny\n')], undefined);
  assert.deepEqual(etats.map(({ chemin, etat, changements }) => [chemin, etat, changements]), [
    ['src/tokens/color.ts', 'modifie', 1],
    ['src/tokens/dimension.ts', 'inchange', 0],
    ['src/tokens/number.ts', 'nouveau', 1],
  ]);
  assert.equal(etats[0].version?.lastCommitId, 'l-src/tokens/color.ts');
  assert.equal(etats[2].version, null);
  assert.equal(etats[2].contenu, 'n\n');
});

test('deux contenus qui ne diffèrent que par la fin de ligne comptent une ligne', () => {
  const [etat] = etatsDesSorties([{ chemin: 'src/tokens/color.ts', contenu: 'a\n', nombre: 1 }], [existant('src/tokens/color.ts', 'a\r\n')], undefined);
  assert.deepEqual([etat.etat, etat.changements], ['modifie', 1]);
});

test('un fichier TypeScript que la sortie ne produit plus se retire seulement s’il porte l’en-tête d’UCM', () => {
  const etats = etatsDesSorties([], [
    existant('src/tokens/shadow.ts', marque),
    existant('src/tokens/gradient.ts', 'export const gradient = {};\n'),
  ], undefined);
  assert.deepEqual(etats.map(({ chemin, etat, changements, contenu }) => [chemin, etat, changements, contenu]), [['src/tokens/shadow.ts', 'retrait', 2, null]]);
});

test('un fichier JSON que la sortie ne produit plus se retire seulement s’il a été sorti à la dernière publication', () => {
  const existants = [existant('src/tokens/shadow.json', '{}\n'), existant('src/tokens/gradient.json', '{}\n')];
  assert.deepEqual(etatsDesSorties([], existants, undefined), []);
  assert.deepEqual(etatsDesSorties([], existants, ['src/tokens/color.json']), []);
  assert.deepEqual(etatsDesSorties([], existants, ['src/tokens/shadow.json']).map(({ chemin, etat }) => [chemin, etat]), [['src/tokens/shadow.json', 'retrait']]);
});

test('un fichier produit n’est jamais un retrait, même sans marque', () => {
  const etats = etatsDesSorties([{ chemin: 'src/tokens/color.json', contenu: '{}\n', nombre: 1 }], [existant('src/tokens/color.json', '{}\n')], undefined);
  assert.deepEqual(etats.map(({ etat }) => etat), ['inchange']);
});

/* ---------- Le contenu construit ---------- */

function depotAvecSorties(sorties: Partial<SortiesDuDepot> = {}, tokens = 'tokens.json'): DepotLu {
  return {
    etat: 'lu', layout: { components: 'c', tokens, source: 'les valeurs par défaut' }, path: tokens, ouLaBase: 'branche main',
    surLaBase: null, enVol: [], historique: { etat: 'lu', derniereVersion: null },
    sorties: { provenance: 'plugin', reglagePlugin: PLUGIN, reglages: [REGLAGE], champsInvalides: [], existants: [], ...sorties },
  };
}

test('le contenu construit donne le réglage effectif et l’état de chaque fichier, sans le contenu des fichiers', () => {
  const lecture = lecturePropre();
  const choix = rapprocherLeChoix(releverLesCollections(lecture), null);
  const construit = construireLeContenu(lecture, choix, depotAvecSorties());
  assert.deepEqual(construit.bloquants, []);
  assert.deepEqual(construit.sorties, {
    provenance: 'plugin', reglagePlugin: PLUGIN, reglages: [REGLAGE], tokens: { chemin: 'tokens.json', nombre: 3 },
    fichiers: [
      { chemin: 'src/tokens/color.ts', etat: 'nouveau', changements: construit.sorties!.fichiers[0].changements, nombre: 2, type: 'color' },
      { chemin: 'src/tokens/dimension.ts', etat: 'nouveau', changements: construit.sorties!.fichiers[1].changements, nombre: 1, type: 'dimension' },
    ],
  });
  assert.ok(construit.sorties!.fichiers.every(({ changements }) => changements > 3));
  assert.equal(JSON.stringify(construit.sorties).includes('export const'), false);
});

test('le nombre de tokens de chaque fichier se compte par $type dans tokens.json, un fichier unique les porte tous', () => {
  const lecture = lecturePropre();
  const choix = rapprocherLeChoix(releverLesCollections(lecture), null);
  const unique = construireLeContenu(lecture, choix, depotAvecSorties({ reglages: [{ ...REGLAGE, decoupage: 'fichier-unique' }] }, '.ucm/tokens.json'));
  assert.deepEqual(unique.sorties!.tokens, { chemin: '.ucm/tokens.json', nombre: 3 });
  assert.deepEqual(unique.sorties!.fichiers.map(({ chemin, nombre, type }) => [chemin, nombre, type]), [['src/tokens/tokens.ts', 3, null]]);
  const parType = construireLeContenu(lecture, choix, depotAvecSorties());
  const total = parType.sorties!.fichiers.reduce((somme, { nombre }) => somme + nombre, 0);
  assert.equal(total, parType.sorties!.tokens.nombre, 'les fichiers par type se partagent tous les tokens');
  // Un fichier que la sortie ne produit plus se retire : il ne compte aucun token.
  const retrait = construireLeContenu(lecture, choix, depotAvecSorties({ existants: [{
    chemin: 'src/tokens/gradient.ts', contenu: `${enteteDesFichiersTs()}\nexport const gradient = {} as const;\n`, version: { sha: 's' },
  }] }));
  assert.deepEqual(retrait.sorties!.fichiers.filter(({ etat }) => etat === 'retrait').map(({ chemin, nombre, type }) => [chemin, nombre, type]), [['src/tokens/gradient.ts', 0, null]]);
  const eteint = construireLeContenu(lecture, choix, depotAvecSorties({ reglages: [] }));
  assert.deepEqual(eteint.sorties!.tokens, { chemin: 'tokens.json', nombre: 0 });
});

test('le calcul tient compte des fichiers de la base et du dernier envoi', async () => {
  const lecture = lecturePropre();
  const choix = rapprocherLeChoix(releverLesCollections(lecture), null);
  const premier = construireLeContenu(lecture, choix, depotAvecSorties());
  // La base porte déjà un `dimension.ts` identique à ce que le kit écrit.
  const ecriture = await publierEnMemoire(premier.contenu!, depotAvecSorties());
  const dimension = ecriture.fichiers.find(({ chemin }) => chemin === 'src/tokens/dimension.ts')!.contenu;
  const depot = depotAvecSorties({ existants: [existant('src/tokens/dimension.ts', dimension), existant('src/tokens/shadow.ts', marque), existant('src/tokens/ancien.json', '{}\n')] });
  const suivant = construireLeContenu(lecture, choix, depot, ['src/tokens/ancien.json']);
  assert.deepEqual(suivant.sorties!.fichiers.map(({ chemin, etat }) => [chemin, etat]), [
    ['src/tokens/color.ts', 'nouveau'], ['src/tokens/dimension.ts', 'inchange'], ['src/tokens/ancien.json', 'retrait'], ['src/tokens/shadow.ts', 'retrait'],
  ]);
  const sansMemoire = construireLeContenu(lecture, choix, depot);
  assert.deepEqual(sansMemoire.sorties!.fichiers.map(({ chemin }) => chemin), ['src/tokens/color.ts', 'src/tokens/dimension.ts', 'src/tokens/shadow.ts']);
});

test('sans sortie réglée, ou hors d’un dépôt lu, le contenu construit ne dit rien des sorties', () => {
  const lecture = lecturePropre();
  const choix = rapprocherLeChoix(releverLesCollections(lecture), null);
  const eteint = construireLeContenu(lecture, choix, depotAvecSorties({ reglages: [] }));
  assert.deepEqual(eteint.sorties?.fichiers, []);
  assert.deepEqual(eteint.bloquants, []);
  assert.equal('sorties' in construireLeContenu(lecture, choix, { etat: 'local' }), false);
  assert.equal('sorties' in construireLeContenu(lecture, choix, { etat: 'non-lu', raison: 'refus' }), false);
  const sansLecture = depotAvecSorties();
  delete sansLecture.sorties;
  assert.equal('sorties' in construireLeContenu(lecture, choix, sansLecture), false);
});

test('un refus du kit devient un constat à vérifier rangé dans la carte de la collection du token, sans bloquer', () => {
  const lecture = lecturePropre('DISPLAY_P3');
  const releve = releverLesCollections(lecture);
  const choix = rapprocherLeChoix(releve, null);
  const construit = construireLeContenu(lecture, choix, depotAvecSorties());
  assert.deepEqual(construit.sorties?.fichiers, [], 'aucun fichier tant que le kit refuse un token');
  assert.deepEqual(construit.bloquants, [], 'un refus du kit ne bloque pas');
  assert.equal(construit.aVerifier.length, 2, 'un point par collection');
  for (const point of construit.aVerifier) {
    assert.equal('severite' in point, false);
    assert.equal(point.famille, 'fichier');
    assert.equal(point.impact, TEXTES.sorties.refusImpact);
    assert.equal(point.action, TEXTES.sorties.refusLimiteAction, 'l’espace de couleur est une limite des fichiers');
    assert.ok(point.elements!.length > 0 && point.elements!.every((phrase) => phrase.includes('au lieu de sRGB')));
  }
  const ids = Object.fromEntries(releve.collections.map(({ nom, id }) => [nom, id]));
  assert.deepEqual(construit.aVerifier.map((point) => collectionsDuPoint(point, releve)).sort(), [[ids.Base], [ids.Theme]].sort());
  // Sans la sortie réglée, la même lecture ne dit rien.
  const eteint = construireLeContenu(lecture, choix, depotAvecSorties({ reglages: [] }));
  assert.deepEqual(eteint.bloquants, []);
  assert.deepEqual(eteint.aVerifier, []);
});

const AXES = { theme: { modes: ['clair', 'sombre'], default: 'clair' }, marque: { modes: ['m1', 'm2'], default: 'm1' } };
const feuilleDAxe = (axe: string, modes: Record<string, unknown>) => ({
  $type: 'number', $value: Object.values(modes)[0], $extensions: { 'com.ucm.axis': axe, 'com.ucm.modes': modes },
});
/** Un `tokens.json` inventé à deux axes : `theme.direct` dépend des deux (`deux-axes`), `theme.vide` cite un token absent (`reference-nulle`). */
const DOCUMENT_A_DEUX_AXES = JSON.stringify({
  $extensions: { 'com.ucm.formatVersion': 3, 'com.ucm.axes': AXES },
  theme: {
    base: feuilleDAxe('theme', { clair: 1, sombre: 2 }),
    direct: feuilleDAxe('theme', { clair: '{marque.base}', sombre: 5 }),
    vide: { $type: 'number', $value: '{absent.token}' },
  },
  marque: { base: feuilleDAxe('marque', { m1: 10, m2: 20 }) },
});
const COLLECTIONS = [{ nom: 'Theme', prefixe: 'theme' }, { nom: 'Marque', prefixe: 'marque' }] as never;

test('un refus deux-axes est un constat à vérifier sans severite, avec l’action de la limite des fichiers', () => {
  const { vide: _vide, ...theme } = JSON.parse(DOCUMENT_A_DEUX_AXES).theme;
  const contenu = JSON.stringify({ ...JSON.parse(DOCUMENT_A_DEUX_AXES), theme });
  const calcul = sortiesDuContenu(contenu, depotAvecSorties().sorties, undefined, () => COLLECTIONS)!;
  assert.deepEqual(calcul.points, []);
  assert.deepEqual(calcul.fichiers, []);
  assert.equal(calcul.refus.length, 1);
  const [point] = calcul.refus;
  assert.equal('severite' in point, false);
  assert.equal(point.titre, TEXTES.sorties.refus(1, 'Theme'));
  assert.equal(point.impact, TEXTES.sorties.refusImpact);
  assert.equal(point.action, TEXTES.sorties.refusLimiteAction);
  assert.match(point.elements![0], /deux axes/);
});

test('un refus reference-nulle garde l’action « Corrigez ce token », et deux sortes dans une collection font deux points', () => {
  const calcul = sortiesDuContenu(DOCUMENT_A_DEUX_AXES, depotAvecSorties().sorties, undefined, () => COLLECTIONS)!;
  assert.equal(calcul.refus.length, 2, 'un point par couple (collection, sorte)');
  const parAction = new Map(calcul.refus.map((point) => [point.action, point]));
  assert.deepEqual([...parAction.keys()].sort(), [TEXTES.sorties.refusAction, TEXTES.sorties.refusLimiteAction].sort());
  assert.match(parAction.get(TEXTES.sorties.refusAction)!.elements![0], /absente du fichier de tokens/);
  assert.match(parAction.get(TEXTES.sorties.refusLimiteAction)!.elements![0], /deux axes/);
  assert.ok(calcul.refus.every((point) => point.titre.includes('collection « Theme »') && !('severite' in point)));
});

test('un réglage du plugin refusé bloque la publication avec son champ', () => {
  const lecture = lecturePropre();
  const choix = rapprocherLeChoix(releverLesCollections(lecture), null);
  const depot = depotAvecSorties({ reglages: [], champsInvalides: ['dossier'] });
  const construit = construireLeContenu(lecture, choix, depot);
  assert.equal(construit.bloquants.length, 1);
  assert.deepEqual(construit.bloquants[0].elements, ['dossier']);
  const verifie = verifierLExport(lecture, choix, construit.empreinte, undefined, depot.sorties);
  assert.equal(verifie.ok, false);
});

test('Publier ne refuse pas sur un refus du kit, mais refuse toujours un réglage refusé', () => {
  const lecture = lecturePropre('DISPLAY_P3');
  const choix = rapprocherLeChoix(releverLesCollections(lecture), null);
  const depot = depotAvecSorties();
  const { empreinte } = construireLeContenu(lecture, choix, depot);
  const passe = verifierLExport(lecture, choix, empreinte, undefined, depot.sorties);
  assert.ok(passe.ok, 'le kit refuse deux tokens, tokens.json se publie');
  assert.ok(verifierLExport(lecture, choix, empreinte).ok);
  assert.ok(verifierLExport(lecture, choix, empreinte, undefined, { ...depot.sorties!, reglages: [] }).ok);
  // Le réglage refusé du plugin bloque, avec ou sans refus du kit à côté.
  const refuse = verifierLExport(lecture, choix, empreinte, undefined, { ...depot.sorties!, champsInvalides: ['dossier'] });
  assert.ok(!refuse.ok);
  assert.equal(refuse.points.length, 1);
  assert.deepEqual(refuse.points[0].elements, ['dossier']);
});

/* ---------- La lecture des fichiers de la base ---------- */

const CONFIG_DU_DEPOT = JSON.stringify({ tokens: 'design/tokens.json', sorties: [{ format: 'typescript', decoupage: 'type', resolution: 'valeurs', dossier: 'src/tokens' }] });

test('la lecture du dépôt liste le dossier sans ses sous-dossiers et lit ses .ts et .json', async () => {
  const appels = { total: 0 };
  const forge = forgeEnMemoire({ main: {
    'ucm.config.json': CONFIG_DU_DEPOT,
    'src/tokens/color.ts': marque,
    'src/tokens/shadow.json': '{}\n',
    'src/tokens/index.ts': 'export {};\n',
    'src/tokens/sous/color.ts': marque,
    'src/tokens/tokens.json': '{}\n',
    'src/autre/color.ts': marque,
  } }, [], appels);
  const lectures: string[] = [];
  const lire = forge.lireFichier;
  forge.lireFichier = async (chemin, ref) => { lectures.push(chemin); return lire(chemin, ref); };
  const depot = await lireLeDepot(forge, { kind: 'tokens', filename: 'tokens.json' }, { reglagePlugin: PLUGIN });
  assert.equal(depot.etat, 'lu');
  const { sorties } = depot as DepotLu;
  assert.equal(sorties?.provenance, 'depot', 'la clé sorties l’emporte sur le réglage du plugin');
  assert.deepEqual(sorties?.reglagePlugin, PLUGIN);
  assert.deepEqual(sorties?.existants.map(({ chemin }) => chemin).sort(), ['src/tokens/color.ts', 'src/tokens/index.ts', 'src/tokens/shadow.json', 'src/tokens/tokens.json']);
  assert.equal(lectures.includes('src/tokens/sous/color.ts'), false);
  assert.equal(sorties?.existants.find(({ chemin }) => chemin === 'src/tokens/color.ts')?.version.lastCommitId, 'l');
});

test('le chemin de tokens.json du dépôt n’est jamais un fichier candidat', async () => {
  const config = JSON.stringify({ tokens: 'src/tokens/tokens.json' });
  const forge = forgeEnMemoire({ main: { 'ucm.config.json': config, 'src/tokens/tokens.json': '{}\n', 'src/tokens/color.ts': marque } });
  const depot = await lireLeDepot(forge, { kind: 'tokens', filename: 'tokens.json' }, { reglagePlugin: PLUGIN }) as DepotLu;
  assert.equal(depot.sorties?.provenance, 'plugin');
  assert.deepEqual(depot.sorties?.existants.map(({ chemin }) => chemin), ['src/tokens/color.ts']);
});

test('sans sortie réglée, la forge n’est pas interrogée pour les dossiers', async () => {
  const appels = { total: 0 };
  const forge = forgeEnMemoire({ main: { 'src/tokens/color.ts': marque } }, [], appels);
  let listes = 0;
  forge.listerLeDossier = async () => { listes += 1; return []; };
  const depot = await lireLeDepot(forge, { kind: 'tokens', filename: 'tokens.json' }) as DepotLu;
  assert.deepEqual(depot.sorties?.reglages, []);
  assert.deepEqual(depot.sorties?.existants, []);
  assert.equal(listes, 0);
  const composant = await lireLeDepot(forge, { kind: 'component', filename: 'a.contract.json' }, { reglagePlugin: PLUGIN }) as DepotLu;
  assert.equal(composant.sorties, undefined);
  assert.equal(listes, 0);
});

test('une liste de dossier refusée par la forge rend le dépôt non lu', async () => {
  const forge = forgeEnMemoire({ main: {} });
  forge.listerLeDossier = async () => { throw new ErreurDeForge('refus', 403); };
  const depot = await lireLeDepot(forge, { kind: 'tokens', filename: 'tokens.json' }, { reglagePlugin: PLUGIN });
  assert.deepEqual(depot, { etat: 'non-lu', raison: 'refus' });
});

/* ---------- La publication ---------- */

async function publierEnMemoire(
  contenu: string,
  depot: DepotLu,
  options: { sortis?: string[]; base?: Record<string, string>; enVol?: boolean } = {},
): Promise<EcritureDemandee> {
  const ecritures: EcritureDemandee[] = [];
  const forge = forgeEnMemoire({ main: options.base ?? {} });
  forge.publier = async (ecriture) => { ecritures.push(ecriture); return { url: 'https://gitlab.com/o/r/-/merge_requests/1', creeeLe: null }; };
  const resultat = await publishArtifact(forge, { kind: 'tokens', filename: 'tokens.json', content: contenu, warnings: [] }, new Date('2026-12-16T10:00:00Z'), undefined,
    { depot: { ...depot, ...(options.base?.['tokens.json'] !== undefined ? { surLaBase: { contenu: options.base['tokens.json'], version: { commitId: 'c', lastCommitId: 'l-tokens' } } } : {}) }, sortis: options.sortis });
  assert.equal(resultat.status, 'created');
  return ecritures[0];
}

function contenuDuChoix(): string {
  const lecture = lecturePropre();
  return construireLeContenu(lecture, rapprocherLeChoix(releverLesCollections(lecture), null), { etat: 'local' }).contenu!;
}

test('Publier dépose tokens.json, les fichiers nouveaux ou modifiés et les retraits dans une seule demande', async () => {
  const contenu = contenuDuChoix();
  const depot = depotAvecSorties({
    provenance: 'depot',
    existants: [existant('src/tokens/color.ts', `${marque}// modifié\n`), existant('src/tokens/shadow.ts', marque), existant('src/tokens/ancien.json', '{}\n'), existant('src/tokens/gradient.ts', 'à la main\n')],
  });
  const ecriture = await publierEnMemoire(contenu, depot, { sortis: ['src/tokens/ancien.json'], base: { 'tokens.json': '{"ancien":true}' } });
  assert.deepEqual(ecriture.fichiers.map(({ chemin }) => chemin), ['tokens.json', 'src/tokens/color.ts', 'src/tokens/dimension.ts']);
  assert.equal(ecriture.fichiers[0].contenu, contenu);
  assert.equal(ecriture.fichiers[1].version?.lastCommitId, 'l-src/tokens/color.ts', 'un fichier modifié garde la version lue');
  assert.equal(ecriture.fichiers[2].version, null, 'un fichier nouveau n’a pas de version');
  assert.deepEqual(ecriture.suppressions?.map(({ chemin }) => chemin), ['src/tokens/ancien.json', 'src/tokens/shadow.ts']);
  assert.ok(ecriture.suppressions?.every(({ version }) => version.lastCommitId.startsWith('l-')));
  assert.ok(ecriture.corps.includes('réglage de `ucm.config.json`'));
  assert.ok(ecriture.corps.includes('- `src/tokens/color.ts` : modifié'));
  assert.ok(ecriture.corps.includes('- `src/tokens/dimension.ts` : ajouté'));
  assert.ok(ecriture.corps.includes('- `src/tokens/shadow.ts` : supprimé'));
  assert.equal(ecriture.corps.includes('gradient.ts'), false, 'un fichier écrit à la main n’est pas touché');
});

test('le corps de la demande dit que la CLI ne connaît pas un réglage fait dans le plugin', () => {
  const corps = corpsDeLaDemande('tokens.json', { kind: 'tokens', filename: 'tokens.json', content: '{}', warnings: [] }, forgeEnMemoire({}), false,
    { provenance: 'plugin', fichiers: [{ chemin: 'src/tokens/color.ts', etat: 'nouveau' }, { chemin: 'src/tokens/number.ts', etat: 'inchange' }] });
  assert.ok(corps.includes('réglage du plugin'));
  assert.ok(corps.includes('La CLI ne lit pas le réglage du plugin.'));
  assert.ok(corps.includes('Pour produire les mêmes fichiers avec `ucm tokens sorties`, écrivez la clé `sorties` dans `ucm.config.json`.'));
  assert.ok(corps.includes('- `src/tokens/color.ts` : ajouté'));
  assert.equal(corps.includes('number.ts'), false, 'un fichier inchangé n’est pas listé');
  const sans = corpsDeLaDemande('tokens.json', { kind: 'tokens', filename: 'tokens.json', content: '{}', warnings: [] }, forgeEnMemoire({}));
  assert.equal(sans.includes('Fichiers pour le code'), false);
});

test('le corps de la demande permet de reproduire les fichiers réglés dans ucm.config.json avec la CLI', () => {
  const corps = corpsDeLaDemande('tokens.json', { kind: 'tokens', filename: 'tokens.json', content: '{}', warnings: [] }, forgeEnMemoire({}), false,
    { provenance: 'depot', fichiers: [{ chemin: 'src/tokens/color.ts', etat: 'nouveau' }] });
  assert.ok(corps.includes('réglage de `ucm.config.json`'));
  assert.ok(corps.includes('La commande `ucm tokens sorties` produit les mêmes fichiers.'));
  assert.equal(corps.includes('écrivez la clé `sorties`'), false);
});

test('sans sortie réglée, la publication garde son comportement : un seul fichier, aucune suppression', async () => {
  const contenu = contenuDuChoix();
  const ecriture = await publierEnMemoire(contenu, depotAvecSorties({ reglages: [] }), { base: { 'tokens.json': '{}' } });
  assert.deepEqual(ecriture.fichiers.map(({ chemin }) => chemin), ['tokens.json']);
  assert.equal('suppressions' in ecriture, false);
  assert.equal(ecriture.corps.includes('Fichiers pour le code'), false);
  const sansSorties = depotAvecSorties();
  delete sansSorties.sorties;
  assert.deepEqual((await publierEnMemoire(contenu, sansSorties)).fichiers.map(({ chemin }) => chemin), ['tokens.json']);
});

test('tokens.json identique à la base ne s’écrit pas quand seuls des fichiers de sortie changent', async () => {
  const contenu = contenuDuChoix();
  const ecriture = await publierEnMemoire(contenu, depotAvecSorties(), { base: { 'tokens.json': contenu } });
  assert.deepEqual(ecriture.fichiers.map(({ chemin }) => chemin), ['src/tokens/color.ts', 'src/tokens/dimension.ts']);
});

test('rien à publier quand tokens.json et chaque fichier de sortie sont inchangés, et une demande quand un fichier de sortie diffère', async () => {
  const contenu = contenuDuChoix();
  const premiere = await publierEnMemoire(contenu, depotAvecSorties(), { base: { 'tokens.json': contenu } });
  const existants = premiere.fichiers.map(({ chemin, contenu: texte }) => existant(chemin, texte));
  const publications: EcritureDemandee[] = [];
  const forge = forgeEnMemoire({ main: {} });
  forge.publier = async (ecriture) => { publications.push(ecriture); return { url: 'u', creeeLe: null }; };
  const publier = (depot: DepotLu) => publishArtifact(forge, { kind: 'tokens', filename: 'tokens.json', content: contenu, warnings: [] }, new Date(), undefined, {
    depot: { ...depot, surLaBase: { contenu, version: {} } },
  });
  const inchange = await publier(depotAvecSorties({ existants }));
  assert.equal(inchange.status, 'unchanged');
  assert.deepEqual(inchange.status === 'unchanged' && inchange.sortis, ['src/tokens/color.ts', 'src/tokens/dimension.ts']);
  assert.equal(publications.length, 0);
  const change = await publier(depotAvecSorties({ existants: [{ ...existants[0], contenu: `${existants[0].contenu}// à la main\n` }, existants[1]] }));
  assert.equal(change.status, 'created');
  assert.deepEqual(publications[0].fichiers.map(({ chemin }) => chemin), ['src/tokens/color.ts']);
  // Un retrait seul est aussi une demande : aucun fichier à écrire.
  const retrait = await publier(depotAvecSorties({ existants: [...existants, existant('src/tokens/shadow.ts', marque)] }));
  assert.equal(retrait.status, 'created');
  assert.deepEqual(publications[1].fichiers, []);
  assert.deepEqual(publications[1].suppressions?.map(({ chemin }) => chemin), ['src/tokens/shadow.ts']);
});

test('un refus du kit publie tokens.json seul : aucun fichier de sortie, aucun retrait, et pas de mémoire des fichiers sortis', async () => {
  const lecture = lecturePropre('DISPLAY_P3');
  const contenu = construireLeContenu(lecture, rapprocherLeChoix(releverLesCollections(lecture), null), { etat: 'local' }).contenu!;
  const ecritures: EcritureDemandee[] = [];
  const forge = forgeEnMemoire({ main: {} });
  forge.publier = async (ecriture) => { ecritures.push(ecriture); return { url: 'https://gitlab.com/o/r/-/merge_requests/1', creeeLe: null }; };
  const depot = depotAvecSorties({ existants: [existant('src/tokens/color.ts', marque), existant('src/tokens/ancien.json', '{}\n')] });
  const resultat = await publishArtifact(forge, { kind: 'tokens', filename: 'tokens.json', content: contenu, warnings: [] }, new Date(), undefined, { depot, sortis: ['src/tokens/ancien.json'] });
  assert.equal(resultat.status, 'created');
  assert.equal('sortis' in resultat, false, 'sans sortis, l’appelant garde la mémoire de la publication précédente');
  assert.deepEqual(ecritures[0].fichiers.map(({ chemin }) => chemin), ['tokens.json']);
  assert.equal('suppressions' in ecritures[0], false);
  assert.equal(ecritures[0].corps.includes('Fichiers pour le code'), false);
});

test('un export identique à une demande ouverte, avec des sorties à écrire, ouvre une demande qui ne réécrit tokens.json que si la base diffère', async () => {
  const contenu = contenuDuChoix();
  const enVol: DemandeOuverte = { branche: 'ucm-exporter/export-tokens-20261210-100000', url: 'https://github.com/o/r/pull/9', creeeLe: '2026-12-10T08:00:00Z' };
  const forge = forgeEnMemoire({ main: { 'tokens.json': '{"ancien":true}' }, [enVol.branche]: { 'tokens.json': contenu } }, [enVol]);
  const publications: EcritureDemandee[] = [];
  forge.publier = async (ecriture) => { publications.push(ecriture); return { url: 'u', creeeLe: null }; };
  const depot = await lireLeDepot(forge, { kind: 'tokens', filename: 'tokens.json' }, { reglagePlugin: PLUGIN }) as DepotLu;
  const resultat = await publishArtifact(forge, { kind: 'tokens', filename: 'tokens.json', content: contenu, warnings: [] }, new Date(), undefined, { depot });
  assert.equal(resultat.status, 'created');
  assert.deepEqual(publications[0].fichiers.map(({ chemin }) => chemin), ['tokens.json', 'src/tokens/color.ts', 'src/tokens/dimension.ts']);
});

test('republier des tokens identiques à la demande ouverte, qui porte déjà les fichiers de sortie, n\'ouvre pas de seconde demande', async () => {
  const contenu = contenuDuChoix();
  const fichiers: Record<string, Record<string, string>> = { main: {} };
  const demandes: DemandeOuverte[] = [];
  const ecritures: EcritureDemandee[] = [];
  const forge = forgeEnMemoire(fichiers, demandes);
  forge.publier = async (ecriture) => {
    ecritures.push(ecriture);
    fichiers[ecriture.branche] = { ...fichiers.main, ...Object.fromEntries(ecriture.fichiers.map(({ chemin, contenu: texte }) => [chemin, texte])) };
    const url = `https://github.com/o/r/pull/${demandes.length + 1}`;
    demandes.push({ branche: ecriture.branche, url, creeeLe: `2026-12-31T10:0${demandes.length}:00Z`, titre: ecriture.titre });
    return { url, creeeLe: null };
  };
  const publier = async (seconde: number) => {
    const depot = await lireLeDepot(forge, { kind: 'tokens', filename: 'tokens.json' }, { reglagePlugin: PLUGIN }) as DepotLu;
    return publishArtifact(forge, { kind: 'tokens', filename: 'tokens.json', content: contenu, warnings: [] }, new Date(`2026-12-31T10:00:0${seconde}Z`), undefined, { depot });
  };
  assert.equal((await publier(1)).status, 'created');
  const second = await publier(2);
  assert.equal(second.status, 'unchanged');
  assert.equal((second as { pullRequestUrl: string | null }).pullRequestUrl, 'https://github.com/o/r/pull/1');
  assert.equal(ecritures.length, 1);
});
