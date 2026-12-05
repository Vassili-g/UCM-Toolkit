/**
 * P39, passe de vérification (paquet C) : quatre failles prouvées, une régression chacune. Les composants sont inventés (`Jauge`, `Balise`).
 * (1) le chargement des alias lit le cran personnalisé dans le composant ; (2) un alias se résout dans son mode source avant la valeur commune ;
 * (3) une échelle de `sizing` illisible ne prouve pas qu'une taille est hors échelle ; (4) C66 se tait sur une couleur dont les fills sont illisibles.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clesDesVariablesDeLayoutDesAliasDeComposant, controlerCouches, controlerLaTypographie, controlerLesAliasDesComposants, proposerLesCorrections, tokensDuComposant,
  type CatalogueDeReference, type ReleveDeComposant, type VariableDuCatalogue,
} from '../src/controles/index.js';

const lecture = { layersLus: 1, layersNonLus: 0, variantsNonLus: [], manquees: [] };
const rolesDeLaCascade = (['components', 'primitives', 'layout'] as const).map((role) => ({ cle: role, nom: role, role, modes: [{ id: 'm', nom: 'Light' }], etat: 'lue' as const }));

function jauge(): ReleveDeComposant {
  return {
    version: 1, jeu: { cle: 'jauge', id: 'jauge', nom: 'Jauge' },
    proprietes: [{ nom: 'Size', type: 'VARIANT', valeurs: ['Compact'], defaut: 'Compact' }],
    variants: [{ id: 'v', nom: 'Size=Compact', valeurs: { Size: 'Compact' }, modesEffectifs: {}, layers: [{
      id: 'racine', nom: 'Cadre', type: 'FRAME', parent: null, visible: true, opacite: 1,
      dimensions: { x: 0, y: 0, largeur: 16, hauteur: 16 }, peintures: [], valeursEnDur: [],
      liaisons: [{ champ: 'width', porteur: 'racine', variable: { id: 't', cle: 't', nom: 'Jauge/Size/Compact', collection: 'components', distante: false } }],
    }] }],
    lecture, espaceDeCouleur: 'srgb',
  };
}

const variablesDeCompact: VariableDuCatalogue[] = [
  { cle: 't', nom: 'Jauge/Size/Compact', collection: 'components', type: 'FLOAT', etat: 'presente', valeurs: { m: { alias: 'p' } } },
  { cle: 'p', nom: 'Dimension/16', collection: 'primitives', type: 'FLOAT', etat: 'presente', valeurs: { m: { valeur: 16 } } },
  { cle: 's4', nom: 'Sizing/4', collection: 'layout', type: 'FLOAT', etat: 'non-chargee' },
];

test('(1) le chargement des alias demande le cran de sizing d’un cran personnalisé lu dans le composant', () => {
  const catalogue: CatalogueDeReference = { version: 1, library: null, collections: rolesDeLaCascade, variables: variablesDeCompact };
  assert.equal(tokensDuComposant(jauge(), catalogue)[0].lecture.at(-1)?.role, 'taille');
  assert.deepEqual(clesDesVariablesDeLayoutDesAliasDeComposant(jauge(), catalogue), ['s4']);
  const charge: CatalogueDeReference = { ...catalogue, variables: variablesDeCompact.map((v) => v.cle === 's4' ? { ...v, etat: 'presente', valeurs: { m: { valeur: 16 } } } : v) };
  assert.equal(controlerCouches(jauge(), charge).find((c) => c.code === 'C20')?.faits.remplacant, 'Sizing/4');
});

test('(1) sans le cran déclaré par le composant, un suffixe inconnu ne désigne aucune famille', () => {
  const sansCran: ReleveDeComposant = { ...jauge(), proprietes: [], variants: jauge().variants.map((v) => ({ ...v, valeurs: {} })) };
  const catalogue: CatalogueDeReference = { version: 1, library: null, collections: rolesDeLaCascade, variables: variablesDeCompact };
  assert.deepEqual(clesDesVariablesDeLayoutDesAliasDeComposant(sansCran, catalogue), []);
});

test('(2) C63 suit l’alias dans son mode source, dans la même collection', () => {
  const releve: ReleveDeComposant = { ...jauge(), variants: [{ ...jauge().variants[0], layers: [] }] };
  const catalogue: CatalogueDeReference = {
    version: 1, library: null,
    collections: [{ cle: 'components', nom: 'components', role: 'components', modes: [{ id: 'l', nom: 'Light' }, { id: 'd', nom: 'Dark' }], etat: 'lue' }],
    variables: [
      { cle: 't', nom: 'Jauge/Size/sm', collection: 'components', type: 'FLOAT', etat: 'presente', valeurs: { l: { alias: 'largeur' }, d: { alias: 'largeur' } } },
      { cle: 'largeur', nom: 'Jauge/Size/width', collection: 'components', type: 'FLOAT', etat: 'presente', valeurs: { l: { valeur: 16 }, d: { valeur: 24 } } },
    ],
  };
  const c63 = proposerLesCorrections(releve, catalogue, []).filter((c) => c.code === 'C63' && c.faits.genre === 'taille-selon-le-mode');
  assert.deepEqual(c63.map((c) => [c.faits.variable, c.faits.valeurClair, c.faits.valeurSombre]).sort(), [['Jauge/Size/sm', 16, 24], ['Jauge/Size/width', 16, 24]]);
});

test('(2) un alias vers une collection sans mode qui lui réponde garde la valeur commune de la cible', () => {
  const releve: ReleveDeComposant = { ...jauge(), variants: [{ ...jauge().variants[0], layers: [] }] };
  const catalogue: CatalogueDeReference = {
    version: 1, library: null,
    collections: [
      { cle: 'components', nom: 'components', role: 'components', modes: [{ id: 'l', nom: 'Light' }, { id: 'd', nom: 'Dark' }], etat: 'lue' },
      { cle: 'primitives', nom: 'primitives', role: 'primitives', modes: [{ id: 'u', nom: 'Valeurs' }, { id: 'w', nom: 'Autres' }], etat: 'lue' },
    ],
    variables: [
      { cle: 't', nom: 'Jauge/Size/sm', collection: 'components', type: 'FLOAT', etat: 'presente', valeurs: { l: { alias: 'p' }, d: { alias: 'p' } } },
      { cle: 'p', nom: 'Dimension/16', collection: 'primitives', type: 'FLOAT', etat: 'presente', valeurs: { u: { valeur: 16 }, w: { valeur: 24 } } },
    ],
  };
  assert.deepEqual(proposerLesCorrections(releve, catalogue, []).filter((c) => c.code === 'C63' && c.faits.genre === 'taille-selon-le-mode'), []);
});

function echelle(cran: Partial<VariableDuCatalogue>): CatalogueDeReference {
  return {
    version: 1, library: null, collections: rolesDeLaCascade,
    variables: [
      { cle: 't', nom: 'Jauge/Size/sm', collection: 'components', type: 'FLOAT', etat: 'presente', valeurs: { m: { alias: 'p' } } },
      { cle: 'p', nom: 'Dimension/17', collection: 'primitives', type: 'FLOAT', etat: 'presente', valeurs: { m: { valeur: 17 } } },
      { cle: 's4', nom: 'Sizing/4', collection: 'layout', type: 'FLOAT', etat: 'presente', valeurs: { m: { valeur: 16 } }, ...cran },
    ],
  };
}

test('(3) une échelle dont un cran ne se résout pas ne propose aucune valeur en dur', () => {
  const [constat] = controlerLesAliasDesComposants(echelle({ valeurs: { m: { alias: 'primitive-non-lue' } } }));
  assert.equal(constat.code, 'C20');
  assert.equal(constat.correction, undefined);
  assert.equal(constat.faits.enDur, undefined);
});

test('(3) une échelle dont un cran n’est pas chargé ne propose aucune valeur en dur', () => {
  const [constat] = controlerLesAliasDesComposants(echelle({ etat: 'non-chargee', valeurs: undefined }));
  assert.equal(constat.correction, undefined);
});

test('(3) une échelle lue en entier sans cran de cette valeur garde la valeur en dur', () => {
  const [constat] = controlerLesAliasDesComposants(echelle({}));
  assert.equal(constat.faits.enDur, 17);
  assert.deepEqual(constat.correction?.apres, { nom: '17 px', valeur: 17 });
});

function balise(manquees: ReleveDeComposant['lecture']['manquees']): ReleveDeComposant {
  return {
    version: 1, jeu: { cle: 'balise', id: 'balise', nom: 'Balise' }, proprietes: [],
    variants: [{ id: 'v', nom: 'Défaut', valeurs: {}, modesEffectifs: {}, layers: [{
      id: 'icone', nom: 'Icon', type: 'INSTANCE', parent: null, visible: true, opacite: 1,
      instanceDe: { cle: 'icon', nom: 'Icon', distante: true, pilotee: null },
      dimensions: { x: 0, y: 0, largeur: 16, hauteur: 16 }, peintures: [], liaisons: [], valeursEnDur: [],
    }] }],
    lecture: { ...lecture, manquees }, espaceDeCouleur: 'srgb',
  };
}
const catalogueDeBalise: CatalogueDeReference = { version: 1, library: null, collections: [{ cle: 'components', nom: 'components', role: 'components', modes: [], etat: 'lue' }], variables: [] };
const couleursSansVariable = (releve: ReleveDeComposant) => controlerLaTypographie(releve, catalogueDeBalise).filter((c) => c.code === 'C66' && c.faits.motif === 'couleur-sans-variable');

test('(4) C66 se tait quand les fills de l’icône sont illisibles', () => {
  assert.deepEqual(couleursSansVariable(balise([{ layer: 'icone', champ: 'fills', motif: 'peintures mixtes ou illisibles' }])), []);
});

test('(4) C66 se tait quand le trait, porteur possible de la couleur, est illisible', () => {
  assert.deepEqual(couleursSansVariable(balise([{ layer: 'icone', champ: 'strokes', motif: 'peintures mixtes ou illisibles' }])), []);
});

test('(4) C66 juge la couleur quand les lectures ont réussi', () => {
  assert.equal(couleursSansVariable(balise([])).length, 1);
});
