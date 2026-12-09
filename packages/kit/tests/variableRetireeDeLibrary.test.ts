/** C86 : les copies distantes retirées d'une library activée se remplacent aussi dans les variants d'une pièce interne. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLesLibrariesAnciennes } from '../src/controles/ancienneLibrary.js';
import { proposerLesCorrections } from '../src/controles/corrections.js';
import { preparerLesTokens } from '../src/controles/preparation.js';
import type { CatalogueDeReference, LayerLu, ReleveDeComposant, VariableDuCatalogue, VariantLu } from '../src/controles/index.js';

const COINS = ['topLeftRadius', 'topRightRadius', 'bottomRightRadius', 'bottomLeftRadius'];
const tailles = ['Small', 'Medium', 'Large'];
const token = (cle: string, nom: string): VariableDuCatalogue => ({
  cle, nom, collection: 'components', type: 'FLOAT', etat: 'presente', distante: true, valeurs: { mode: { valeur: 6 } },
});
const variableGardee = token('radius', 'Bouton/Size/radius');
const copies = tailles.slice(1).map((taille) => token(taille, `Bouton/Size/${taille}/radius`));

function catalogue(lue = true, autres: VariableDuCatalogue[] = []): CatalogueDeReference {
  const vivantes = [variableGardee, ...autres];
  return {
    version: 1, library: { cle: 'lib', nom: 'Atelier' },
    collections: [{ cle: 'components', nom: 'Components', role: 'components', etat: 'lue', modes: [{ id: 'mode', nom: 'Default' }] }],
    variables: [...vivantes, ...copies],
    librariesActives: {
      collections: [{ cle: 'components', nom: 'Components', library: 'Atelier', lue }],
      variables: vivantes.map(({ cle, nom, collection, type }) => ({ cle, nom, collection, type })),
    },
  };
}

function variant(taille: string): VariantLu {
  const variable = taille === 'Small' ? variableGardee : copies.find(({ cle }) => cle === taille)!;
  const id = `piece-${taille}`;
  const layer: LayerLu = {
    id, nom: `Size=${taille}`, type: 'COMPONENT', parent: null, visible: true, opacite: 1,
    dimensions: { x: 0, y: 0, largeur: 24, hauteur: 24 }, rayons: [6, 6, 6, 6],
    peintures: [{ champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r: 0, g: 0, b: 0, a: 1 } }],
    valeursEnDur: [], liaisons: COINS.map((champ) => ({
      champ, porteur: id, variable: { id: `id-${variable.cle}`, cle: variable.cle, nom: variable.nom, collection: 'Components', collectionCle: 'components', distante: true },
    })),
  };
  return { id, nom: `Size=${taille}`, valeurs: { Size: taille }, layers: [layer], modesEffectifs: { components: 'mode' } };
}

function releve(): ReleveDeComposant {
  return {
    version: 1, jeu: { id: 'bouton', cle: 'bouton', nom: 'Bouton' }, proprietes: [],
    variants: [{ id: 'hote', nom: 'Default', valeurs: {}, layers: [], modesEffectifs: {} }],
    wrappers: [{ id: 'piece', cle: 'piece', nom: '.dimensionBouton', distante: false,
      proprietes: [{ nom: 'Size', type: 'VARIANT', valeurs: tailles, defaut: 'Small' }],
      variants: tailles.map((taille) => { const v = variant(taille); return { ...v, liaisons: v.layers[0].liaisons }; }),
    }],
    lecture: { layersLus: 3, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  };
}

function constats(r: ReleveDeComposant, c: CatalogueDeReference) {
  return proposerLesCorrections(r, c, controlerLesLibrariesAnciennes(r, c)).filter(({ code }) => code === 'C86');
}

test('les quatre coins de Medium et Large visent le radius conservé sur leur maître de pièce', () => {
  const resultat = constats(releve(), catalogue());
  assert.equal(resultat.length, 8);
  assert.deepEqual(resultat.map(({ correction }) => [correction?.cible.layer, correction?.cible.champ]),
    tailles.slice(1).flatMap((taille) => COINS.map((champ) => [`piece-${taille}`, champ])));
  for (const constat of resultat) {
    assert.equal(constat.faits.motif, 'retiree');
    assert.equal(constat.correction?.apres.cle, 'radius');
    assert.equal(constat.correction?.apres.nom, 'Bouton/Size/radius');
  }
});

test('deux tokens du composant de même propriété et valeur posent une question à deux candidats', () => {
  const resultat = constats(releve(), catalogue(true, [token('second', 'Bouton/size/radius')]));
  const medium = resultat.filter(({ variants }) => variants.includes('piece-Medium'));
  assert.equal(medium.length, 4);
  for (const constat of medium) {
    assert.equal(constat.correction, undefined);
    assert.deepEqual(constat.question?.candidats.map(({ cle }) => cle).sort(), ['radius', 'second']);
  }
});

test('une liste de library refusée ne prouve aucun retrait', () => {
  assert.deepEqual(constats(releve(), catalogue(false)), []);
});

test('une variable distante encore présente dans sa library ne reçoit aucun motif retiree', () => {
  const c = catalogue();
  c.librariesActives!.variables.push(...copies.map(({ cle, nom, collection, type }) => ({ cle, nom, collection, type })));
  assert.deepEqual(constats(releve(), c), []);
});

test('le même nom dans une library activée passe avant le repli par valeur', () => {
  const c = catalogue(true, [token('meme-nom', 'Bouton/Size/Medium/radius')]);
  const medium = constats(releve(), c).filter(({ variants }) => variants.includes('piece-Medium'));
  assert.equal(medium.length, 4);
  assert.ok(medium.every(({ correction }) => correction?.apres.cle === 'meme-nom'));
});

test('sans token de remplacement, la Préparation propose le radius des variants de pièce', () => {
  const c = catalogue();
  c.librariesActives!.variables = [];
  c.collections.push({ cle: 'layout', nom: 'Layout', role: 'layout', etat: 'lue', modes: [{ id: 'mode', nom: 'Default' }] });
  c.variables.push({ ...token('echelle', 'Radius/md'), collection: 'layout' });
  const r = releve();
  assert.ok(constats(r, c).every(({ correction, question }) => !correction && !question));
  const taillesPreparees = preparerLesTokens(r, c).variables.filter(({ type }) => type === 'FLOAT');
  assert.ok(taillesPreparees.length > 0);
  assert.ok(taillesPreparees.every(({ statut }) => statut === 'a-creer'));
  assert.ok(taillesPreparees.flatMap(({ concerne }) => concerne).some(({ layer }) => layer === 'piece-Large'));
});

test('une couleur retirée ne propose que les tokens de C25 de même couleur', () => {
  const r = releve();
  const v = variant('Medium');
  const layer = v.layers[0];
  const couleur = { r: 0.2, g: 0.3, b: 0.4, a: 1 };
  layer.peintures[0].couleur = couleur;
  layer.liaisons = [{ champ: 'fills', indice: 0, porteur: layer.id, variable: {
    id: 'id-ancienne', cle: 'ancienne', nom: 'Bouton/Color/obsolete', collection: 'Components', collectionCle: 'components', distante: true,
  } }];
  r.variants = [v];
  r.wrappers = [];
  const c = catalogue();
  c.variables = [
    { ...token('ancienne', 'Bouton/Color/obsolete'), type: 'COLOR', valeurs: { mode: { valeur: couleur } } },
    { ...token('juste', 'Bouton/Color/background'), type: 'COLOR', valeurs: { mode: { valeur: couleur } } },
    { ...token('autre', 'Bouton/Color/Primary/background'), type: 'COLOR', valeurs: { mode: { valeur: { r: 1, g: 1, b: 1, a: 1 } } } },
  ];
  c.librariesActives!.variables = c.variables.slice(1).map(({ cle, nom, type, collection }) => ({ cle, nom, type, collection }));
  const resultat = constats(r, c);
  assert.equal(resultat.length, 1);
  assert.equal(resultat[0].correction?.apres.cle, 'juste');
  assert.equal(resultat[0].question, undefined);
});
