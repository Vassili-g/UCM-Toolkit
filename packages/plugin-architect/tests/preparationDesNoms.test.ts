/**
 * P37, lot 3c : la réponse à une question de nom de la Préparation renomme les calques dans le fichier des composants, avant le rangement.
 * Le parcours va de `sandbox/preparation.ts` jusqu'à `src/ecriture/noms-de-calques.ts`, sur le double d'écriture : Préparer, Ranger, Créer,
 * Lier, puis une nouvelle analyse qui lit le nom choisi sur le calque.
 */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import type { CatalogueDeReference, LayerLu, ReleveDeComposant } from '@ucm-kit/core/controles';
import { CLE_ARCHITECTURE_DU_FICHIER, ESPACE_ARCHITECT, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';
import { tokenVautPourLeLayer, type TokenDuComposant } from '../../kit/src/controles/nommage';

import { ecrireLeLot } from '../src/ecriture/liaisons';
import type { PluginMessage } from '../src/messages';
import { lireLesPreparations } from '../src/preparations';
import { commencerUneAnalyse, correctionsDeLAnalyse, prendreLaPlaceDUneEcriture, reinitialiserLAnalyse, retenirLesCorrections } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';
import { traiterAvec, type Acces } from '../src/sandbox/preparation';
import { atelierDEcriture } from './figmaDeTest';

const PALETTES = ['danger', 'success'];
const rouge = { r: 1, g: 0, b: 0, a: 1 };
const reponses = { 'dossier:soft': 'surface' };

/** Un calque de l'atelier dont chaque écriture de `name` entre dans le journal. */
function calque(a: ReturnType<typeof atelierDEcriture>, id: string, type: string, champs: Record<string, unknown>, parent: Record<string, unknown>) {
  const layer = a.layer(id, type, champs, parent);
  let nom = String(layer.name);
  Object.defineProperty(layer, 'name', { enumerable: true, get: () => nom, set: (suivant: string) => { a.journal.push(`nom:${id}:${suivant}`); nom = suivant; } });
  return layer;
}

/** Le fichier des composants : un jeu à deux variants, chacun avec une frame `Frame 12`, éventuellement sous une instance ou distante. */
function fichier(options: { distant?: boolean; sousInstance?: boolean } = {}) {
  const a = atelierDEcriture();
  const jeu = a.layer('jeu', 'COMPONENT_SET', { name: 'Alert' });
  const frames = PALETTES.map((palette) => {
    const variant = a.layer(`v-${palette}`, 'COMPONENT', { name: `Palette=${palette}` }, jeu);
    const parent = options.sousInstance ? a.layer(`i-${palette}`, 'INSTANCE', { name: 'Instance' }, variant) : variant;
    return calque(a, `${palette}:f`, 'FRAME', { name: 'Frame 12', ...(options.distant ? { remote: true } : {}) }, parent);
  });
  return { a, frames };
}

const layer = (id: string, nom: string, type: string, parent: string | null = null): LayerLu => ({
  id, nom, type, parent, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 100, hauteur: 40 },
  peintures: [{ champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: rouge }],
  liaisons: [], valeursEnDur: [],
});

/** Le relevé du composant tel que les noms du document le disent. */
function releve(noms: (palette: string) => string): ReleveDeComposant {
  return {
    version: 1, jeu: { cle: 'jeu-1', id: 'jeu-1', nom: 'Alert' },
    proprietes: [
      { nom: 'Palette', type: 'VARIANT', valeurs: PALETTES, defaut: 'danger' },
      { nom: 'Style', type: 'VARIANT', valeurs: ['soft'], defaut: 'soft' },
    ],
    variants: PALETTES.map((palette) => ({
      id: palette, nom: palette, valeurs: { Palette: palette, Style: 'soft' }, modesEffectifs: {}, layers: [layer(`${palette}:f`, noms(palette), 'FRAME')],
    })),
    lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  };
}

function catalogue(): CatalogueDeReference {
  const theme = PALETTES.flatMap((statut) => ['surface/default', 'surface/foreground', 'surface/border', 'solid/default'].map((fin) => `theme/${statut}/soft/${fin}`));
  return {
    version: 1, library: null,
    collections: (['theme', 'layout', 'components'] as const).map((role) => ({
      cle: role, nom: role, role, modes: role === 'components' ? [{ id: 'l', nom: 'Light' }, { id: 'd', nom: 'Dark' }] : [], etat: 'lue' as const,
    })),
    variables: theme.map((nom, rang) => ({ cle: `v${rang}`, nom, collection: 'theme', type: 'COLOR' as const, etat: 'presente' as const })),
  };
}

function banc(monde: ReturnType<typeof fichier>, options: { renommer?: Acces['renommer']; declaration?: boolean } = {}) {
  const stockage = new Map<string, unknown>();
  const envoyes: PluginMessage[] = [];
  const figma = {
    clientStorage: { async getAsync(cle: string) { return stockage.get(cle); }, async setAsync(cle: string, valeur: unknown) { stockage.set(cle, valeur); } },
    root: { getSharedPluginData: (espace: string, cle: string) => (espace === ESPACE_ARCHITECT && cle === CLE_ARCHITECTURE_DU_FICHIER ? texteDeLArchitectureDuFichier(options.declaration ?? true) : '') },
  };
  const contexte: Contexte = { figma: figma as unknown as PluginAPI, envoyer: (m) => envoyes.push(m), surveillerLeDocument() {} };
  const appels: number[] = [];
  const acces: Acces = {
    catalogue: async () => catalogue(),
    publiees: async () => new Map(PALETTES.map((palette) => [`components/alert/color/badge/${palette}/soft/background`, `cle-${palette}`])),
    creer: async () => ({ refus: null, collections: [], etats: {}, echecs: [], divergentes: [], creees: 2, remplacees: 0, gardees: 0, sautees: 0, journal: true }),
    renommer: options.renommer ?? (async (corrections) => { appels.push(corrections.length); return ecrireLeLot(corrections, {}, monde.a.api as never); }),
    fichier: () => ({ nom: 'Composants', cle: 'abc' }),
    identifiant: () => 'prep-1',
    maintenant: () => '2026-12-05T10:00:00.000Z',
  };
  return {
    contexte, envoyes, stockage, appels, traiter: traiterAvec(acces),
    dernier: <T extends PluginMessage['type']>(type: T) => envoyes.filter((m) => m.type === type).at(-1) as Extract<PluginMessage, { type: T }>,
  };
}

const analyserLeDocument = (b: ReturnType<typeof banc>, noms: (palette: string) => string) => {
  const identite = commencerUneAnalyse('jeu-1', ['jeu'], b.contexte);
  retenirLesCorrections(identite, [], releve(noms));
  return identite;
};

beforeEach(() => reinitialiserLAnalyse());

test('(1) Préparer, Ranger, Créer, Lier, puis une nouvelle analyse : le calque porte le nom choisi et le token le vise', async () => {
  const monde = fichier();
  const b = banc(monde);
  const identite = analyserLeDocument(b, () => 'Frame 12');

  // Préparer : la question de nom est posée, rien ne s'écrit, même avec la réponse.
  await b.traiter({ type: 'preparer', analyse: identite, reponses: { ...reponses, 'nom:Frame 12': 'badge' } }, b.contexte);
  assert.deepEqual(b.dernier('plan-de-preparation').plan?.renommages?.map(({ cible }) => cible.layers), [['danger:f', 'success:f']]);
  assert.deepEqual(monde.a.journal, []);

  // Ranger : les deux calques sont renommés d'un seul lot, avant le rangement, sous un seul point d'annulation.
  await b.traiter({ type: 'preparer', analyse: identite, reponses: { ...reponses, 'nom:Frame 12': 'badge' }, ranger: true }, b.contexte);
  assert.deepEqual(monde.a.journal, ['nom:danger:f:badge', 'nom:success:f:badge', 'commitUndo']);
  assert.deepEqual(monde.frames.map((frame) => frame.name), ['badge', 'badge']);
  const rangees = b.dernier('preparations');
  assert.equal(rangees.nouvelle, 'prep-1');
  assert.deepEqual(rangees.renommages, { calques: 2, sautes: [] });
  const stockees = await lireLesPreparations(b.contexte.figma.clientStorage as never);
  assert.deepEqual(stockees[0].variables.map(({ nom }) => nom), PALETTES.map((palette) => `components/alert/color/badge/${palette}/soft/background`));
  assert.deepEqual(stockees[0].variables.flatMap(({ layers }) => layers.map(({ id }) => id)), ['danger:f', 'success:f']);
  // L'écriture périme l'analyse qui a servi à préparer.
  assert.equal(correctionsDeLAnalyse(identite), null);
  assert.equal(b.envoyes.filter(({ type }) => type === 'perime').length, 1);

  // Créer.
  await b.traiter({ type: 'creer-variables', preparation: 'prep-1' }, b.contexte);
  assert.equal(b.dernier('variables-creees').refus, null);

  // Nouvelle analyse : le relevé lit les noms du document, la liaison vise les mêmes calques et le token vaut pour eux.
  const apres = analyserLeDocument(b, (palette) => String(monde.frames[PALETTES.indexOf(palette)].name));
  await b.traiter({ type: 'lier-preparation', analyse: apres, preparation: 'prep-1' }, b.contexte);
  const liaisons = b.dernier('liaisons-preparees');
  assert.equal(liaisons.refus, null);
  assert.deepEqual(liaisons.corrections.map(({ cible }) => cible.layer), ['danger:f', 'success:f']);
  const token = { lecture: [{ role: 'element', segment: stockees[0].variables[0].nom.split('/')[3] }], segments: [] } as unknown as TokenDuComposant;
  for (const palette of PALETTES) {
    const nom = String(monde.frames[PALETTES.indexOf(palette)].name);
    assert.equal(tokenVautPourLeLayer(token, {}, { valeurs: {} }, nom), true, palette);
  }
  assert.equal(tokenVautPourLeLayer(token, {}, { valeurs: {} }, 'Frame 12'), false);
});

test('(3) une saisie refusée n’écrit rien et ne range rien', async () => {
  for (const saisie of ['', '  ', 'a/b', 'Frame 3']) {
    const monde = fichier();
    const b = banc(monde);
    const identite = analyserLeDocument(b, () => 'Frame 12');
    await b.traiter({ type: 'preparer', analyse: identite, reponses: { ...reponses, 'nom:Frame 12': saisie }, ranger: true }, b.contexte);
    assert.equal(b.dernier('plan-de-preparation').refus, 'questions-ouvertes', JSON.stringify(saisie));
    assert.deepEqual(monde.a.journal, [], JSON.stringify(saisie));
    assert.equal(b.stockage.size, 0);
    assert.deepEqual(b.appels, []);
    assert.notEqual(correctionsDeLAnalyse(identite), null);
  }
});

test('(4) un maître distant ou un calque sous une instance n’est pas renommé, et la préparation le dit', async () => {
  for (const [options, motif] of [[{ distant: true }, 'maitre-distant'], [{ sousInstance: true }, 'sous-instance']] as const) {
    const monde = fichier(options);
    const b = banc(monde);
    const identite = analyserLeDocument(b, () => 'Frame 12');
    await b.traiter({ type: 'preparer', analyse: identite, reponses: { ...reponses, 'nom:Frame 12': 'badge' }, ranger: true }, b.contexte);
    assert.deepEqual(monde.a.journal, [], motif);
    assert.deepEqual(monde.frames.map((frame) => frame.name), ['Frame 12', 'Frame 12'], motif);
    assert.deepEqual(b.dernier('preparations').renommages, { calques: 0, sautes: [{ avant: 'Frame 12', apres: 'badge', motif }] }, motif);
  }
});

test('un fichier sans réponse de nom n’appelle aucune écriture et ne dit rien de renommage', async () => {
  const monde = fichier();
  const b = banc(monde);
  const identite = analyserLeDocument(b, () => 'container');
  await b.traiter({ type: 'preparer', analyse: identite, reponses, ranger: true }, b.contexte);
  assert.deepEqual(b.appels, []);
  assert.equal(b.dernier('preparations').renommages, undefined);
  assert.notEqual(correctionsDeLAnalyse(identite), null);
  assert.equal(b.envoyes.some(({ type }) => type === 'perime'), false);
});

test('une autre écriture en cours : rien ne se renomme ni ne se range', async () => {
  const monde = fichier();
  const b = banc(monde);
  const identite = analyserLeDocument(b, () => 'Frame 12');
  const place = await prendreLaPlaceDUneEcriture({ sujet: 'autre', generation: 0 });
  await b.traiter({ type: 'preparer', analyse: identite, reponses: { ...reponses, 'nom:Frame 12': 'badge' }, ranger: true }, b.contexte);
  if ('liberer' in place) place.liberer();
  assert.equal(b.dernier('plan-de-preparation').refus, 'occupe');
  assert.deepEqual(monde.a.journal, []);
  assert.equal(b.stockage.size, 0);
});

test('une écriture qui lève saute les renommages, périme l’analyse et la préparation se range quand même', async () => {
  const monde = fichier();
  const b = banc(monde, { renommer: async () => { throw new Error('Figma refuse'); } });
  const identite = analyserLeDocument(b, () => 'Frame 12');
  await b.traiter({ type: 'preparer', analyse: identite, reponses: { ...reponses, 'nom:Frame 12': 'badge' }, ranger: true }, b.contexte);
  assert.deepEqual(b.dernier('preparations').renommages, { calques: 0, sautes: [{ avant: 'Frame 12', apres: 'badge', motif: 'erreur' }] });
  assert.equal(correctionsDeLAnalyse(identite), null);
  assert.equal(b.envoyes.filter(({ type }) => type === 'perime').length, 1);
});
