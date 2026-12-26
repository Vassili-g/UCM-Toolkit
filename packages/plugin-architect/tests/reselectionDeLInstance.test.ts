/** Une analyse lancée depuis une instance ne se périme pas quand le designer resélectionne l’instance ou un de ses layers. */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import { LECTEURS_DE_FIGMA, commencerUneAnalyse, reinitialiserLAnalyse, surSelection } from '../src/sandbox/analyse';
import { envoyerLaSelection } from '../src/sandbox/commun';
import type { Contexte } from '../src/sandbox/contexte';
import type { PluginMessage } from '../src/messages';

type Noeud = { id: string; type: string; name: string; parent: Noeud | null; children?: Noeud[]; key?: string; findAll?: () => Noeud[]; getMainComponentAsync?: () => Promise<Noeud | null> };

function fichier() {
  const page: Noeud = { id: 'page', type: 'PAGE', name: 'Page', parent: null, children: [] };
  const jeu: Noeud = { id: 'jeu', type: 'COMPONENT_SET', name: 'Button', parent: page, children: [], key: 'cle-button' };
  const v1: Noeud = { id: 'v1', type: 'COMPONENT', name: 'State=Default', parent: jeu, children: [] };
  const v2: Noeud = { id: 'v2', type: 'COMPONENT', name: 'State=Hover', parent: jeu, children: [] };
  const fond1: Noeud = { id: 'v1-fond', type: 'RECTANGLE', name: 'fond', parent: v1 };
  v1.children = [fond1];
  jeu.children = [v1, v2];
  jeu.findAll = () => [fond1];
  const cadre: Noeud = { id: 'cadre', type: 'FRAME', name: 'Maquette', parent: page, children: [] };
  const instance: Noeud = { id: 'I', type: 'INSTANCE', name: 'Button', parent: cadre, children: [], getMainComponentAsync: async () => v1 };
  const texteDeI: Noeud = { id: 'I;texte', type: 'TEXT', name: 'label', parent: instance };
  instance.children = [texteDeI];
  cadre.children = [instance];
  page.children = [jeu, cadre];
  const currentPage = { id: 'page', type: 'PAGE', selection: [instance] as Noeud[] };
  const figma = { currentPage, root: { children: [page] } };
  const envoyes: PluginMessage[] = [];
  const contexte = { figma, envoyer: (m: PluginMessage) => envoyes.push(m), surveillerLeDocument: () => [] } as unknown as Contexte;
  return { contexte, envoyes, currentPage, instance, texteDeI, cadre };
}

beforeEach(() => reinitialiserLAnalyse());

async function analyserDepuisLInstance(f: ReturnType<typeof fichier>) {
  const sujet = await LECTEURS_DE_FIGMA.sujet(f.contexte);
  assert.ok(sujet, 'le sujet de l’instance se résout vers son maître');
  assert.equal(sujet.noeud.id, 'jeu');
  commencerUneAnalyse(sujet.cle, sujet.noeuds, f.contexte, sujet.admis, undefined, sujet.couverture, undefined, sujet.parents);
}

function selectionner(f: ReturnType<typeof fichier>, noeud: { id: string } | null) {
  f.currentPage.selection = noeud ? [noeud as never] : [];
  const { sujetId, origine } = envoyerLaSelection(f.contexte);
  surSelection(sujetId, origine, f.contexte);
}

const perimes = (f: ReturnType<typeof fichier>) => f.envoyes.filter((m) => m.type === 'perime' && (m as { cause?: unknown }).cause === 'selection').length;

test('resélectionner l’instance analysée ne périme pas l’analyse de son maître', async () => {
  const f = fichier();
  await analyserDepuisLInstance(f);
  selectionner(f, f.cadre); // hors composant : aucun sujet
  assert.equal(perimes(f), 0);
  selectionner(f, f.instance);
  assert.equal(perimes(f), 0, 'la resélection de l’instance I a périmé l’analyse de son maître');
});

test('cliquer un calque dans l’instance analysée ne périme pas l’analyse de son maître', async () => {
  const f = fichier();
  await analyserDepuisLInstance(f);
  selectionner(f, f.texteDeI);
  assert.equal(perimes(f), 0, 'un calque de l’instance I a périmé l’analyse de son maître');
});
