/**
 * P41, lots 2.4 et 3.4 : l'analyse d'une pièce interne passe le catalogue à C92. Une icône posée dans `.enveloppePastille` qui garde la
 * couleur de son composant reçoit, dans l'analyse réelle (`traiterAvec`), la correction vers le token de l'hôte `Pastille`, et non un
 * constat sans proposition. Les lecteurs sont des doubles : le relevé et le catalogue sont décrits, la recherche d'hôtes rend un hôte unique.
 */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import type { CatalogueDeReference, LayerLu, LiaisonLue, PeintureLue, ReleveDeComposant } from '@ucm-kit/core/controles';
import { CLE_ARCHITECTURE_DU_FICHIER, ESPACE_ARCHITECT, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';
import type { ResultatInterne } from 'ucm-plugin-socle/src/composant/analyse/resultat';

import type { PluginMessage } from '../src/messages';
import type { Constat } from '../src/messages/commun';
import type { Contexte } from '../src/sandbox/contexte';
import { reinitialiserLAnalyse, traiterAvec, type Lecteurs } from '../src/sandbox/analyse';

const FOREGROUND = 'pastille/color/primary/default/foreground';
const gris: PeintureLue = { champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r: 0.5, g: 0.5, b: 0.5, a: 1 } };
const lien = (nom: string, porteur: string): LiaisonLue => ({ champ: 'fills', indice: 0, porteur, variable: { id: nom, cle: nom, nom, collection: 'components', distante: false } });
const dims = (largeur: number, hauteur: number) => ({ x: 0, y: 0, largeur, hauteur });

const catalogue: CatalogueDeReference = {
  version: 1, library: null,
  collections: [{ cle: 'components', nom: 'components', role: 'components', modes: [{ id: 'm', nom: 'Light' }], etat: 'lue' }],
  variables: ['icon/color/icon', FOREGROUND].map((nom) => ({ cle: nom, nom, collection: 'components', type: 'COLOR' as const, etat: 'presente' as const })),
};

function piece(): ReleveDeComposant {
  const icone: LayerLu = {
    id: 'icone', nom: 'Icon', type: 'INSTANCE', parent: 'r', visible: true, opacite: 1, dimensions: dims(16, 16), peintures: [], liaisons: [], valeursEnDur: [],
    sorte: 'dependance', instanceDe: { cle: 'icon', nom: 'Icon', distante: false, pilotee: null },
    peinturesDInstance: [{
      calque: { id: 'I10;12:1;12:2', nom: 'Trace', type: 'VECTOR' }, champ: 'fills', indice: 0,
      posee: { peinture: gris, liaison: lien('icon/color/icon', 'icone') }, attendue: { peinture: gris, liaison: lien('icon/color/icon', 'icone') }, inchangee: true,
    }],
  };
  const texte: LayerLu = {
    id: 'texte', nom: 'Label', type: 'TEXT', parent: 'r', visible: true, opacite: 1, dimensions: dims(40, 16), peintures: [], liaisons: [], valeursEnDur: [],
    texte: { style: null, plages: [{ debut: 0, fin: 5, fontSize: 14, fontWeight: 400, peintures: [gris], liaisons: [lien(FOREGROUND, 'texte')] }] },
  };
  const racine: LayerLu = { id: 'r', nom: 'Root', type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: dims(80, 24), peintures: [], liaisons: [], valeursEnDur: [] };
  const valeurs = { Palette: 'Primary', State: 'Default' };
  return {
    version: 1, jeu: { cle: '.enveloppePastille', id: 'jeu-piece', nom: '.enveloppePastille' },
    proprietes: Object.entries(valeurs).map(([propriete, valeur]) => ({ nom: propriete, type: 'VARIANT' as const, valeurs: [valeur], defaut: valeur })),
    variants: [{ id: 'v0', nom: 'Palette=Primary, State=Default', valeurs, modesEffectifs: {}, layers: [racine, icone, texte] }],
    lecture: { layersLus: 3, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  };
}

const lecteurs = (): Lecteurs => ({
  async sujet() { return { cle: '.enveloppePastille', noeud: { id: 'jeu-piece' } as never, noeuds: ['jeu-piece'] }; },
  async releve() { return { statut: 'lu', releve: piece() }; },
  async catalogue() { return catalogue; },
  async moteur() { return { etat: 'calculee', interne: { warnings: [], parties: new Map(), localisations: new Map(), couverture: { etat: 'complete' } } as unknown as ResultatInterne }; },
  async hotes() {
    return { statut: 'unique', hotes: [{ id: 'jeu-pastille', nom: 'Pastille', occurrences: [] }], cycle: false, instancesMasqueesIgnorees: false, instancesLues: 1, lues: { noeuds: [], pages: [] } };
  },
});

beforeEach(() => reinitialiserLAnalyse());

test('P41 2.4 : dans l’analyse d’une pièce, l’icône qui garde la couleur de son composant reçoit la correction vers le token de l’hôte', async () => {
  const envoyes: PluginMessage[] = [];
  const contexte: Contexte = {
    figma: { root: { getSharedPluginData: (espace: string, cle: string) => (espace === ESPACE_ARCHITECT && cle === CLE_ARCHITECTURE_DU_FICHIER ? texteDeLArchitectureDuFichier(true) : '') }, getNodeByIdAsync: async (id: string) => ({ id }) } as unknown as PluginAPI,
    envoyer: (message) => envoyes.push(message), surveillerLeDocument() {},
  };
  await traiterAvec(lecteurs())({ type: 'analyser' }, contexte);
  const finale = envoyes.find((message) => message.type === 'analyse') as Extract<PluginMessage, { type: 'analyse' }>;
  const c92 = (finale.constats as readonly Constat[]).filter(({ code }) => code === 'C92');
  assert.equal(c92.length, 1);
  assert.equal(c92[0].question, undefined);
  assert.equal(c92[0].correction?.apres.nom, FOREGROUND);
  assert.equal(c92[0].correction?.avant, 'icon/color/icon');
});
