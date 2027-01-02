/** Les liaisons natives se jugent sans rôle de collection ni vocabulaire UCM (P46, 5.2). */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerCouches, controlerMapping, CONSTATS_DE_LA_STRUCTURE_LIBRE, proposerLesCorrections, type VariableDuCatalogue } from '../src/controles/index.js';
import { controlerLesLibrariesAnciennes, clesDesCandidatsDeRepliDeLAncienneLibrary } from '../src/controles/ancienneLibrary.js';
import { phraseDeConstat } from '../src/controles/phrasesDesConstats.js';
import { aplatirLesMorceaux } from '../src/referentiel/carte.js';
import { FORMES_LIBRES, structureLibre } from './aides/structuresLibres.js';

type Jeu = ReturnType<typeof structureLibre>;
function lier(jeu: Jeu, token: VariableDuCatalogue, champ = 'fills') {
  jeu.layer.liaisons = [{ champ, porteur: jeu.layer.id, variable: {
    id: token.cle, cle: token.cle, nom: token.nom, collection: token.collection, distante: false,
  } }];
}
const ouverts = (jeu: Jeu) => controlerMapping(jeu.releve, jeu.catalogue).filter(({ code }) => CONSTATS_DE_LA_STRUCTURE_LIBRE.includes(code));

for (const forme of FORMES_LIBRES) {
  test(`${forme} C18 couvre les scopes de couleur et de taille sans correction`, () => {
    const jeu = structureLibre(forme);
    jeu.layer.type = 'FRAME';
    const couleur = jeu.couleur('couleur');
    couleur.scopes = ['TEXT_FILL'];
    lier(jeu, couleur);
    assert.equal(ouverts(jeu).find(({ code }) => code === 'C18')?.type, 'verifier');
    const taille = jeu.taille('taille', 4);
    taille.scopes = ['CORNER_RADIUS'];
    lier(jeu, taille, 'paddingLeft');
    const c = ouverts(jeu).find(({ code }) => code === 'C18');
    assert.ok(c);
    assert.equal(c.faits.portee, 'GAP');
    assert.equal(c.correction, undefined);
    assert.equal(c.question, undefined);
    for (const scopes of [['ALL_SCOPES'], undefined]) {
      taille.scopes = scopes;
      assert.equal(ouverts(jeu).some(({ code }) => code === 'C18'), false);
    }
    taille.scopes = ['CORNER_RADIUS'];
    delete jeu.catalogue.architecture;
    assert.equal(controlerMapping(jeu.releve, jeu.catalogue).some(({ code }) => code === 'C18'), false);
    lier(jeu, couleur);
    assert.ok(controlerMapping(jeu.releve, jeu.catalogue).some(({ code }) => code === 'C18'));
  });

  for (const libre of [true, false]) test(`${forme} C21 présente l’écart sans correction, libre ${libre}`, () => {
    const jeu = structureLibre(forme);
    const a = jeu.couleur('a');
    const b = jeu.couleur('b', 'accent', 'survol', '112233', 'autre');
    if (!libre) delete jeu.catalogue.architecture;
    jeu.releve.variants = Array.from({ length: 4 }, (_, rang) => {
      const id = `v${rang}`;
      const token = rang === 3 ? b : a;
      lier(jeu, token);
      return { ...jeu.variant, id, valeurs: {}, layers: [
        { ...jeu.variant.layers[0], id },
        { ...jeu.layer, id: `fond${rang}`, parent: id, liaisons: structuredClone(jeu.layer.liaisons) },
      ] };
    });
    const c = controlerMapping(jeu.releve, jeu.catalogue).find(({ code }) => code === 'C21');
    assert.ok(c);
    assert.deepEqual(c.layers, ['fond3']);
    assert.equal(c.faits.autres, 3);
    assert.equal(c.correction, undefined);
    assert.equal(c.question, undefined);
    const phrase = phraseDeConstat(c, { composant: 'Carte', variants: [], layers: new Map([['fond3', 'Fond']]) });
    assert.ok(phrase?.geste);
    assert.equal(aplatirLesMorceaux(phrase.geste), libre ? 'Vérifiez la liaison' : 'Vérifiez la liaison, ou ignorez ce constat');
  });

  test(`${forme} C93 retire rayon et épaisseur seulement quand le dessin est lu`, () => {
    const jeu = structureLibre(forme);
    const token = jeu.taille('rayon', 6);
    jeu.layer.peintures = [];
    jeu.layer.effetVisible = false;
    jeu.layer.decoupe = false;
    for (const libre of [true, false]) {
      if (!libre) delete jeu.catalogue.architecture;
      for (const champ of ['cornerRadius', 'strokeWeight']) {
        lier(jeu, token, champ);
        const c = controlerCouches(jeu.releve, jeu.catalogue).find(({ code }) => code === 'C93');
        assert.ok(c && CONSTATS_DE_LA_STRUCTURE_LIBRE.includes(c.code));
        assert.equal(c.correction?.sorte, 'delier');
        assert.deepEqual(c.correction.apres, champ === 'cornerRadius' ? { nom: '', valeur: 0 } : { nom: '' });
      }
      lier(jeu, token, 'cornerRadius');
      delete jeu.layer.decoupe;
      assert.equal(controlerCouches(jeu.releve, jeu.catalogue).some(({ code }) => code === 'C93'), false);
      jeu.layer.decoupe = false;
      jeu.releve.lecture.manquees.push({ layer: jeu.layer.id, champ: 'strokes', motif: 'lecture refusée' });
      assert.equal(controlerCouches(jeu.releve, jeu.catalogue).some(({ code }) => code === 'C93'), false);
      jeu.releve.lecture.manquees = [];
    }
  });
}

function ancienneLibrary() {
  const jeu = structureLibre('B');
  const cible = jeu.couleur('nouvelle');
  cible.nom = 'Pigments/Encre';
  jeu.catalogue.library = { nom: 'Atelier', cle: 'atelier' };
  jeu.catalogue.librariesActives = {
    collections: [{ cle: cible.collection, nom: 'Pigments', library: 'Atelier', lue: true }],
    variables: [{ cle: cible.cle, nom: cible.nom, type: cible.type, collection: cible.collection }],
  };
  lier(jeu, { ...cible, cle: 'ancienne' });
  Object.assign(jeu.layer.liaisons[0].variable, { distante: true, collectionCle: 'retiree' });
  const lire = () => proposerLesCorrections(jeu.releve, jeu.catalogue, controlerLesLibrariesAnciennes(jeu.releve, jeu.catalogue)).filter(({ code }) => code === 'C86');
  return { ...jeu, cible, lire };
}

test('C86 libre corrige le seul chemin littéral de même type et de valeur vérifiée', () => {
  const jeu = ancienneLibrary();
  const [c] = jeu.lire();
  assert.ok(c && CONSTATS_DE_LA_STRUCTURE_LIBRE.includes(c.code));
  assert.equal(c.correction?.apres.cle, jeu.cible.cle);
  assert.equal(c.question, undefined);
  assert.deepEqual(clesDesCandidatsDeRepliDeLAncienneLibrary(jeu.releve, jeu.catalogue), [jeu.cible.cle]);
});

test('C86 libre ne corrige pas une peinture semi-transparente vers une variable opaque de même couleur', () => {
  // Régression controles-corrections-integrite-027 : lier la peinture remplace son opacité par celle de la variable.
  const jeu = ancienneLibrary();
  jeu.layer.peintures[0] = { ...jeu.layer.peintures[0], opacite: 0.5 };
  assert.equal(jeu.lire()[0]?.correction?.apres.cle, undefined);
});

test('C86 libre pose une question pour deux chemins littéraux du même type', () => {
  const jeu = ancienneLibrary();
  jeu.catalogue.variables.push({ ...jeu.cible, cle: 'seconde' });
  jeu.catalogue.librariesActives!.variables.push({ cle: 'seconde', nom: jeu.cible.nom, type: 'COLOR', collection: jeu.cible.collection });
  const [c] = jeu.lire();
  assert.equal(c.correction, undefined);
  assert.deepEqual(c.question?.candidats.map(({ cle }) => cle), ['nouvelle', 'seconde']);
});

test('C86 libre charge aussi le remplaçant d’une variable retirée d’une collection active', () => {
  const jeu = ancienneLibrary();
  jeu.layer.liaisons[0].variable.collectionCle = jeu.cible.collection;
  assert.deepEqual(clesDesCandidatsDeRepliDeLAncienneLibrary(jeu.releve, jeu.catalogue), [jeu.cible.cle]);
  const [c] = jeu.lire();
  assert.equal(c.faits.motif, 'retiree');
  assert.equal(c.correction?.apres.cle, jeu.cible.cle);
});

test('C86 libre sans homonyme ne reprend pas un autre token du composant de même couleur', () => {
  const jeu = ancienneLibrary();
  jeu.cible.nom = jeu.catalogue.librariesActives!.variables[0].nom = 'carte/autre';
  const [c] = jeu.lire();
  assert.equal(c.correction, undefined);
  assert.equal(c.question, undefined);
});

for (const scopes of [[], ['TEXT_FILL'], ['ALL_SCOPES'], undefined]) {
  test(`C86 libre respecte D11 sur le scope du remplaçant, ${JSON.stringify(scopes)}`, () => {
    const jeu = ancienneLibrary();
    jeu.cible.scopes = scopes;
    const [c] = jeu.lire();
    assert.equal(c.correction?.apres.cle, scopes === undefined || scopes.includes('ALL_SCOPES') ? jeu.cible.cle : undefined);
  });
}

for (const difference of ['casse', 'separateur', 'type', 'valeur', 'non-chargee', 'autre-library', 'sans-library'] as const) {
  test(`C86 libre ne corrige pas un candidat différent, ${difference}`, () => {
    const jeu = ancienneLibrary();
    const active = jeu.catalogue.librariesActives!.variables[0];
    if (difference === 'casse') active.nom = jeu.cible.nom = 'pigments/encre';
    if (difference === 'separateur') active.nom = jeu.cible.nom = 'Pigments-Encre';
    if (difference === 'type') active.type = jeu.cible.type = 'FLOAT';
    if (difference === 'valeur') jeu.cible.valeurs = { clair: { valeur: { r: 1, g: 0, b: 0, a: 1 } } };
    if (difference === 'non-chargee') jeu.cible.etat = 'non-chargee';
    if (difference === 'autre-library') jeu.catalogue.librariesActives!.collections[0].library = 'Ailleurs';
    if (difference === 'sans-library') jeu.catalogue.library = null;
    const [c] = jeu.lire();
    assert.ok(c);
    assert.equal(c.correction, undefined);
    assert.equal(c.question, undefined);
  });
}

test('C86 ne dit jamais inactive une library dont l’inventaire ou la lecture est inaccessible', () => {
  const jeu = ancienneLibrary();
  delete jeu.catalogue.librariesActives;
  assert.deepEqual(jeu.lire(), []);
  const autre = ancienneLibrary();
  autre.catalogue.librariesActives!.collections.push({ cle: 'retiree', nom: 'Ancienne', library: 'Ancien atelier', lue: false });
  assert.deepEqual(autre.lire(), []);
  const illisible = ancienneLibrary();
  illisible.catalogue.collections.push({ cle: 'retiree', nom: 'Ancienne', role: null, modes: [], etat: 'inaccessible' });
  assert.deepEqual(illisible.lire(), []);
});

test('C86 UCM conserve la normalisation et la correction sans comparaison de valeur', () => {
  const jeu = ancienneLibrary();
  delete jeu.catalogue.architecture;
  jeu.cible.nom = jeu.catalogue.librariesActives!.variables[0].nom = 'pigments/encre';
  jeu.catalogue.collections.find(({ cle }) => cle === jeu.cible.collection)!.role = 'components';
  jeu.cible.etat = 'non-chargee';
  assert.equal(jeu.lire()[0].correction?.apres.cle, jeu.cible.cle);
});
