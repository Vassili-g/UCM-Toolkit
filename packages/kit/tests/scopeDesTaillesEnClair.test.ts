/** C18 nomme le scope d'une taille avec les mots de Figma. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { controlerMapping, CONSTATS_DE_LA_STRUCTURE_LIBRE, type VariableDuCatalogue } from '../src/controles/index.js';
import { phraseDeConstat } from '../src/controles/phrasesDesConstats.js';
import { aplatirLesMorceaux } from '../src/referentiel/carte.js';
import { SIGNES_DES_SCOPES } from '../src/referentiel/mentions.js';
import { structureLibre } from './aides/structuresLibres.js';

type Jeu = ReturnType<typeof structureLibre>;
function lier(jeu: Jeu, token: VariableDuCatalogue, champ: string) {
  jeu.layer.liaisons = [{ champ, porteur: jeu.layer.id, variable: { id: token.cle, cle: token.cle, nom: token.nom, collection: token.collection, distante: false } }];
}

const phraseDuC18 = (jeu: Jeu): string => {
  const c = controlerMapping(jeu.releve, jeu.catalogue).find(({ code }) => code === 'C18' && CONSTATS_DE_LA_STRUCTURE_LIBRE.includes(code));
  assert.ok(c, 'C18 attendu');
  const p = phraseDeConstat(c, { composant: 'Carte', variants: [], layers: new Map([[jeu.layer.id, 'Fond']]) });
  assert.ok(p);
  return aplatirLesMorceaux(p.quoi);
};

test('témoin : un fill lié à une variable TEXT_FILL cite « Frame fill »', () => {
  const jeu = structureLibre('A');
  jeu.layer.type = 'FRAME';
  const couleur = jeu.couleur('couleur');
  couleur.scopes = ['TEXT_FILL'];
  lier(jeu, couleur, 'fills');
  assert.match(phraseDuC18(jeu), /Le scope Frame fill/);
});

for (const [champ, scopeLu, mots] of [
  ['paddingLeft', ['CORNER_RADIUS'], 'Gap'],
  ['cornerRadius', ['GAP'], 'Corner radius'],
  ['width', ['GAP'], 'Width and height'],
  ['strokeWeight', ['GAP'], 'Stroke weight'],
] as const) {
  test(`${champ} : le scope manquant s'écrit « ${mots} », avec un signe de mention connu`, () => {
    const jeu = structureLibre('A');
    jeu.layer.type = 'FRAME';
    const taille = jeu.taille('taille', 4);
    taille.scopes = [...scopeLu];
    lier(jeu, taille, champ);
    const phrase = phraseDuC18(jeu);
    assert.ok(SIGNES_DES_SCOPES[mots], `${mots} a un signe dans SIGNES_DES_SCOPES`);
    assert.match(phrase, new RegExp(`Le scope ${mots} n`), phrase);
  });
}
