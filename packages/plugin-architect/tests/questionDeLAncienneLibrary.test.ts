/** C86 : la question à un candidat du groupe devient, à la réponse du designer, une correction de liaison sur l'ancienne variable. */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import { controlerLaStructure, type CatalogueDeReference, type Constat, type ReleveDeComposant } from '@ucm-kit/core/controles';

import type { PluginMessage } from '../src/messages';
import { commencerUneAnalyse, correctionsDeLAnalyse, reinitialiserLAnalyse, retenirLesCorrections } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';
import { traiter } from '../src/sandbox/questions';
import { TEXTES } from '../src/ui/textes';
import { carteDeQuestion } from '../src/ui/questions/modele';

const ROUGE = { r: 1, g: 0, b: 0, a: 1 };
const ancienne = { id: 'VariableID:old/1:1', cle: 'old', nom: 'Boite/Info/Colors/Text-color-Tag', collection: 'Components', distante: true, collectionCle: 'ancienne' };
const releve = {
  version: 1, jeu: { cle: 'Boite', id: 'jeu', nom: 'Boite' }, proprietes: [], espaceDeCouleur: 'srgb',
  lecture: { layersLus: 1, layersNonLus: 0, variantsNonLus: [], manquees: [] },
  variants: [{
    id: 'v1', nom: 'Size=0', valeurs: { Size: '0' }, modesEffectifs: {},
    layers: [{
      id: 'L1', nom: 'fond', type: 'RECTANGLE', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 1, hauteur: 1 },
      peintures: [{ champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: ROUGE }],
      liaisons: [{ champ: 'fills', indice: 0, porteur: 'L1', variable: ancienne }], valeursEnDur: [],
    }],
  }],
} as unknown as ReleveDeComposant;
const catalogue: CatalogueDeReference = {
  version: 1, library: null,
  collections: [{ cle: 'active', nom: 'Components', role: null, modes: [{ id: 'm', nom: 'Default' }], etat: 'lue' }],
  variables: [{ cle: 'repli', nom: 'Boite/Info/Color/text-tag', collection: 'active', type: 'COLOR', etat: 'presente', valeurs: { m: { valeur: ROUGE } } }],
  librariesActives: {
    collections: [{ cle: 'active', nom: 'Components', library: 'Library Neuve', lue: true }],
    variables: [{ cle: 'repli', nom: 'Boite/Info/Color/text-tag', type: 'COLOR', collection: 'active' }],
  },
};

beforeEach(() => reinitialiserLAnalyse());

function constatC86(): Constat {
  const constat = controlerLaStructure(releve, catalogue).find(({ code }) => code === 'C86');
  assert.ok(constat);
  return constat;
}

test('C86 pose une question à un candidat : le titre nomme le layer, la ligne dit l’ancienne variable et pourquoi ce candidat', () => {
  const constat = constatC86();
  assert.equal(constat.correction, undefined);
  assert.deepEqual(constat.question?.candidats, [{ cle: 'repli', nom: 'Boite/Info/Color/text-tag' }]);
  const carte = carteDeQuestion(constat, { composant: 'Boite', layers: new Map([['L1', 'fond']]), variants: [{ id: 'v1', nom: 'Size=0' }] } as never);
  assert.equal(carte?.titreEnTexte, 'Lier le layer « fond » à Info/Color/text-tag ?');
  assert.equal(carte?.meta, `layer « fond » lié à \`Info/Colors/Text-color-Tag\`. ${TEXTES.questionsDuComposant.seuleDuGroupe}`);
  assert.doesNotMatch(carte?.meta ?? '', /Cochez/);
});

test('répondre à la question C86 retient une correction de liaison qui remplace l’ancienne variable', async () => {
  const constat = constatC86();
  const envoyes: PluginMessage[] = [];
  const contexte: Contexte = { figma: {} as PluginAPI, envoyer: (m) => envoyes.push(m), surveillerLeDocument() {} };
  const analyse = commencerUneAnalyse('Boite', ['jeu'], contexte);
  retenirLesCorrections(analyse, [constat], releve);
  await traiter({ type: 'repondre', analyse, question: constat.question!.id, reponse: 'repli' }, contexte);
  const correction = correctionsDeLAnalyse(analyse)?.get(constat.question!.id);
  assert.equal(correction?.sorte, 'liaison');
  assert.equal(correction?.avant, ancienne.nom);
  assert.deepEqual(correction?.apres, { cle: 'repli', nom: 'Boite/Info/Color/text-tag' });
  assert.deepEqual(correction?.cible, { layer: 'L1', champ: 'fills', indice: 0, variable: 'old' });
});
