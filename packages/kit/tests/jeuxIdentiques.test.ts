import assert from 'node:assert/strict';
import test from 'node:test';
import { CHAMPS_DE_JEU, controlerLesJeuxDeStyles, type ChoixDesJeux } from '../src/controles/jeuxDeStyles.js';
import type { CatalogueDeReference } from '../src/controles/catalogue.js';
import type { StyleDeTexteLu } from '../src/controles/styles.js';

const choix: ChoixDesJeux = { champs: ['taille'], espaces: false, exceptions: [] };
const styles = (): StyleDeTexteLu[] => ['petit', 'moyen', 'grand'].flatMap(dossier => ['astre', 'galet'].map(nom => ({
  sorte: 'texte', id: `${dossier}/${nom}`, nom: `${dossier}/${nom}`, liees: [],
  liaisons: CHAMPS_DE_JEU.map(({ champ }) => ({ champ, variable: {
    id: `${nom}/${champ}`, cle: `${nom}/${champ}`, nom: `${nom}/${champ}`, collection: 'c', type: 'FLOAT', distante: false,
  } })),
})));
const lire = (lus = styles(), regle = choix, architecture: 'libre' | 'ucm' = 'libre', catalogue?: CatalogueDeReference) =>
  controlerLesJeuxDeStyles(lus, regle, architecture, { catalogue }).filter(c => c.faits.genre === 'jeux-identiques');

test('trois dossiers de deux styles liés aux mêmes variables donnent un seul constat stable sans correction', () => {
  const [c] = lire();
  assert.ok(c);
  assert.deepEqual(c.faits, { genre: 'jeux-identiques', jeux: 'petit\nmoyen\ngrand', nombreDeJeux: 3, nombreDeStyles: 2, aGarder: 'petit' });
  assert.equal(c.id, 'C63:jeux-identiques:grand,moyen,petit');
  assert.equal(c.type, 'verifier');
  assert.equal(c.famille, 'liaisons');
  assert.equal(c.correction, undefined);
  assert.equal(c.corrections, undefined);
  assert.equal(lire().length, 1);
  assert.equal(lire([...styles()].reverse())[0].id, c.id);
});

test('une liaison différente exclut son dossier', () => {
  const lus = styles();
  lus[4] = { ...lus[4], liaisons: lus[4].liaisons!.map((l, i) => i ? l : { ...l, variable: { ...l.variable!, cle: 'autre' } }) };
  assert.equal(lire(lus)[0]?.faits.jeux, 'petit\nmoyen');
});

test('un champ en dur même non coché exclut son dossier', () => {
  const lus = styles();
  lus[4] = { ...lus[4], liaisons: lus[4].liaisons!.slice(1) };
  assert.equal(lire(lus)[0]?.faits.jeux, 'petit\nmoyen');
});

test('un champ en dur de même valeur dans chaque dossier ne les distingue pas, une valeur différente exclut son dossier', () => {
  const enDur = (retrait: (dossier: string) => number): StyleDeTexteLu[] => styles().map(style => ({
    ...style, retraitDesParagraphes: retrait(style.nom.split('/')[0]), liaisons: style.liaisons!.filter(l => l.champ !== CHAMPS_DE_JEU.find(c => c.cle === 'retrait-des-paragraphes')!.champ),
  }));
  assert.equal(lire(enDur(() => 0))[0]?.faits.jeux, 'petit\nmoyen\ngrand');
  assert.equal(lire(enDur(dossier => dossier === 'grand' ? 4 : 0))[0]?.faits.jeux, 'petit\nmoyen');
});

test('des dossiers sans aucun champ lié ne sont pas jugés', () => {
  assert.deepEqual(lire(styles().map(style => ({ ...style, taille: 12, liaisons: [] }))), []);
});

test('le dossier associé au mode par défaut est à garder même si ce mode vient en second', () => {
  const catalogue: CatalogueDeReference = { version: 1, library: null, architecture: 'libre', variables: [], collections: [
    { cle: 'c', nom: 'Collection', role: null, etat: 'lue', modes: [{ id: 'm1', nom: 'Un' }, { id: 'm2', nom: 'Deux' }], modeParDefaut: 'm2' },
  ] };
  assert.equal(lire(styles(), { ...choix, modesDesDossiers: [{ dossier: 'moyen', collection: 'c', mode: 'm2' }] }, 'libre', catalogue)[0]?.faits.aGarder, 'moyen');
});

test('un style présent dans un seul dossier exclut ce dossier', () => {
  const lus = styles();
  lus.push({ ...lus[4], id: 'unique', nom: 'grand/lune' });
  assert.equal(lire(lus)[0]?.faits.jeux, 'petit\nmoyen');
});

test('la structure UCM et la règle décochée restent silencieuses', () => {
  assert.deepEqual(lire(styles(), choix, 'ucm'), []);
  assert.deepEqual(lire(styles(), { ...choix, champs: [] }), []);
});
