/** D-T2-3 : l'analyse passe le niveau rangé à `proposerLesCorrections` : en AAA, C25 ne coche pas un token qui ne tient que AA. */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import type { CatalogueDeReference, LayerLu, ReleveDeComposant } from '@ucm-kit/core/controles';
import type { ResultatInterne } from 'ucm-plugin-socle/src/composant/analyse/resultat';

import type { PluginMessage } from '../src/messages';
import { reinitialiserLAnalyse, traiterAvec, type Lecteurs, type SujetAAnalyser } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';

const gris = (x: number) => ({ r: x, g: x, b: x, a: 1 });
const solide = (x: number) => ({ champ: 'fills' as const, indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: gris(x) });
const catalogue: CatalogueDeReference = {
  version: 1, library: null,
  collections: [{ cle: 'cc', nom: 'Components', role: 'components', etat: 'lue', modes: [{ id: 'm', nom: 'Default' }] }],
  variables: [{ cle: 'fg', nom: 'Aigrette/Color/foreground', collection: 'cc', type: 'COLOR', etat: 'presente', valeurs: { m: { valeur: gris(0.44) } } }],
};
// Un fond blanc et un texte noir (7:1 : AAA) écrit en dur ; le seul token de premier plan vaut 4,95:1 (AA seulement).
const racine: LayerLu = { id: 'r', nom: 'Aigrette', type: 'COMPONENT', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 100, hauteur: 40 }, peintures: [solide(1)], liaisons: [], valeursEnDur: [] };
const label: LayerLu = {
  id: 't', nom: 'Label', type: 'TEXT', parent: 'r', visible: true, opacite: 1, dimensions: { x: 4, y: 4, largeur: 40, hauteur: 16 }, peintures: [], liaisons: [], valeursEnDur: [],
  texte: { style: null, plages: [{ debut: 0, fin: 5, fontSize: 14, fontWeight: 400, peintures: [solide(0)], liaisons: [] }] },
};
const releve: ReleveDeComposant = {
  version: 1, jeu: { id: 'jeu-Aigrette', cle: 'Aigrette', nom: 'Aigrette' }, proprietes: [], espaceDeCouleur: 'srgb',
  lecture: { layersLus: 2, layersNonLus: 0, variantsNonLus: [], manquees: [] },
  variants: [{ id: 'v', nom: 'State=Default', valeurs: {}, modesEffectifs: {}, layers: [racine, label] }],
};

const interne = { warnings: [], parties: new Map(), localisations: new Map(), couverture: { etat: 'complete' } } as unknown as ResultatInterne;
const lecteurs = (niveau: 'AA' | 'AAA'): Lecteurs => ({
  async sujet() { return { cle: 'Aigrette', noeud: { id: 'jeu-Aigrette' } as never, noeuds: ['jeu-Aigrette', 'v'] } satisfies SujetAAnalyser; },
  async releve() { return { statut: 'lu', releve }; },
  async catalogue() { return catalogue; },
  moteur: async () => ({ etat: 'calculee', interne }),
  niveau: async () => niveau,
});

beforeEach(() => reinitialiserLAnalyse());

async function c25(niveau: 'AA' | 'AAA') {
  const envoyes: PluginMessage[] = [];
  const contexte: Contexte = { figma: { root: { getSharedPluginData: () => '' } } as never, envoyer: (m) => envoyes.push(m), surveillerLeDocument() {} };
  await traiterAvec(lecteurs(niveau))({ type: 'analyser' }, contexte);
  const analyse = envoyes.filter((m): m is Extract<PluginMessage, { type: 'analyse' }> => m.type === 'analyse')[0];
  return analyse.constats.find((c) => c.code === 'C25' && c.layers.includes('t'));
}

test('en AA, le token à 4,95:1 est la correction cochée de C25', async () => {
  const constat = await c25('AA');
  assert.ok(constat?.correction, JSON.stringify(constat));
});

test('D-T2-3 : en AAA, C25 pose une question au lieu de cocher un token qui échoue AAA', async () => {
  const constat = await c25('AAA');
  assert.ok(constat, 'C25 propose encore le token');
  assert.equal(constat.correction, undefined, JSON.stringify(constat));
});
