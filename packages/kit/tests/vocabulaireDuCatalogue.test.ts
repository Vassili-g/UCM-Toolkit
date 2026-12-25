/** Les noms de library se comparent au registre de chaque position. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLeCatalogue, corrigerLaQuestionDeNom, type CatalogueDeReference } from '../src/controles/index.js';
import { REGISTRE_PROPRIETES_COMPOSANT } from '../src/referentiel/architecture.js';

function catalogue(nom: string, scopes: string[] = [], role: 'components' | 'primitives' | 'typography' = 'components'): CatalogueDeReference {
  return { version: 1, library: null, collections: [{ cle: 'collection', nom: role, role, modes: [], etat: 'lue' }],
    variables: [{ cle: 'variable', nom, collection: 'collection', type: 'FLOAT', etat: 'presente', scopes }] };
}
const vocabulaire = (c: CatalogueDeReference) => controlerLeCatalogue(c).filter(({ faits }) => faits.genre === 'vocabulaire-du-nom');

// Ces cas éprouvent la voie du mot inconnu : le registre perd la forme tolérée `border-width`, que le test écrit alors comme un mot sans règle.
function poidsInconnu(scopes: string[], suffixe = '') {
  const termes = REGISTRE_PROPRIETES_COMPOSANT.termes;
  Object.defineProperty(REGISTRE_PROPRIETES_COMPOSANT, 'termes', { value: termes.map((terme) => ({ ...terme, toleres: terme.toleres?.filter((forme) => !forme.startsWith('border-width')) })) });
  try { return vocabulaire(catalogue(`Bouton/Size/border-width${suffixe}`, scopes)); }
  finally { Object.defineProperty(REGISTRE_PROPRIETES_COMPOSANT, 'termes', { value: termes }); }
}

test('border-width inconnu avec STROKE_FLOAT propose stroke-weight sans côté ajouté', () => {
  const [constat] = poidsInconnu(['STROKE_FLOAT']);
  assert.equal(constat?.correction?.apres.nom, 'Bouton/Size/stroke-weight');
});

test('border-width inconnu avec ALL_SCOPES pose une question sans choix', () => {
  const [constat] = poidsInconnu(['ALL_SCOPES']);
  assert.ok(constat?.question);
  assert.equal(constat.correction, undefined);
  assert.ok(constat.question.candidats.some(({ nom }) => nom === 'Bouton/Size/stroke-weight'));
  assert.ok(constat.question.candidats.some(({ nom }) => nom === 'Bouton/Size/radius'));
  assert.ok(constat.question.candidats.every(({ nom }) => !/-(top|right|bottom|left|start|end)$/.test(nom)));
});

test('R-B1 garde le côté du nom avant le filtre des scopes', () => {
  const [constat] = poidsInconnu(['STROKE_FLOAT'], '-top');
  assert.equal(constat.correction?.apres.nom, 'Bouton/Size/stroke-weight-top');
  const [question] = poidsInconnu(['ALL_SCOPES'], '-top');
  assert.ok(question.question);
  assert.ok(question.question.candidats.every(({ nom }) => nom.endsWith('-top')));
});

test('rayon avec CORNER_RADIUS propose radius', () => {
  assert.equal(vocabulaire(catalogue('Bouton/Size/rayon', ['CORNER_RADIUS']))[0]?.correction?.apres.nom, 'Bouton/Size/radius');
});

test('radius emploie le terme validé et ne reçoit aucun constat de nom', () => {
  assert.deepEqual(vocabulaire(catalogue('Bouton/Size/radius')), []);
});

test('colors est ramené vers color dans une primitive de couleur', () => {
  assert.equal(vocabulaire(catalogue('colors/ambre/light/500', [], 'primitives'))[0]?.correction?.apres.nom, 'color/ambre/light/500');
});

test('une forme tolérée garde la casse du segment', () => {
  assert.equal(vocabulaire(catalogue('Colors/Ambre/Light/500', [], 'primitives'))[0]?.correction?.apres.nom, 'Color/Ambre/Light/500');
});

test('une variable distante ne reçoit ni correction ni question', () => {
  const c = catalogue('Bouton/Size/rayon', ['CORNER_RADIUS']);
  c.variables[0].distante = true;
  assert.ok(vocabulaire(c).every(({ correction, question }) => !correction && !question));
});

test('typography compare aussi ses propriétés au registre', () => {
  // `md` reçoit aussi son constat : un dossier écrit la taille en toutes lettres (`medium`).
  const constats = vocabulaire(catalogue('body/md/fontsize', [], 'typography'));
  assert.equal(constats.find(({ faits }) => faits.segment === 'fontsize')?.correction?.apres.nom, 'body/md/font-size');
  assert.equal(constats.find(({ faits }) => faits.segment === 'md')?.correction?.apres.nom, 'body/medium/fontsize');
});

test('une mesure numérique de layout et un nom extensible gardent leur nom', () => {
  const c = catalogue('sizing/8');
  c.collections[0].role = 'layout';
  assert.deepEqual(vocabulaire(c), []);
  assert.deepEqual(vocabulaire(catalogue('color/ambre/white', [], 'primitives')), []);
  assert.deepEqual(vocabulaire(catalogue('Button/Color/Tertiary/Background')), []);
});

test('un scope sans candidat laisse le constat avec les termes admis', () => {
  const c = catalogue('body/md/curieuse', ['CORNER_RADIUS'], 'typography');
  const [constat] = vocabulaire(c);
  assert.ok(constat);
  assert.equal(constat.correction, undefined);
  assert.equal(constat.question, undefined);
  assert.ok(String(constat.faits.admis).includes('font-size'));
});

test('une faute déjà proposée par Nomenclature ne reçoit pas un second constat', () => {
  assert.deepEqual(vocabulaire(catalogue('Bouton/Size/raduis', ['CORNER_RADIUS'])), []);
});

test('la réponse au mot inconnu prépare seulement un nom proposé', () => {
  const [constat] = poidsInconnu(['ALL_SCOPES']);
  assert.equal(corrigerLaQuestionDeNom(constat, 'Bouton/Size/radius')?.cible.variable, 'variable');
  assert.equal(corrigerLaQuestionDeNom(constat, 'Bouton/Size/invente'), undefined);
});

// Régression du 9 décembre : un dossier écrit une taille en toutes lettres (`Large`), et C94 proposait l'identifiant `Lg` à tort.
test('une taille en toutes lettres dans un dossier emploie le terme validé', () => {
  for (const role of ['typography', 'theme'] as const) {
    for (const nom of ['Display/Small/font-weight', 'Headline/Large/font-size', 'Headline/Medium/line-height', 'Headline/Medium/letter-spacing']) {
      assert.deepEqual(vocabulaire(catalogue(nom, [], role as never)), [], `${role} ${nom}`);
    }
  }
  assert.deepEqual(vocabulaire(catalogue('Bouton/Size/Large/radius', ['CORNER_RADIUS'])), []);
});

// Régression du 9 décembre : C94 remplaçait la valeur de variant d'un chemin groupé (`Info`) par `Color`.
test('un chemin de composant groupé par variant ne reçoit aucun constat de nom', () => {
  for (const nom of ['Jauge/Info/Base/Color/border', 'Jauge/Warning/Badge/Size/border', 'Jauge/Info/Cellule/Color/Selected/background', 'Jauge/Marque/Puce/Color/icon']) {
    assert.deepEqual(vocabulaire(catalogue(nom)), [], nom);
  }
});

test('un terme d’un autre registre n’est pas un mot inconnu', () => {
  const constats = vocabulaire(catalogue("Jauge/Success/radius", ["CORNER_RADIUS"]));
  assert.deepEqual(constats.map(({ faits }) => [faits.segment, faits.admis]), []);
});

// Lot H : `stroke-weight` est le terme validé de l'épaisseur du contour, `border-width` et `stroke-width` ses formes tolérées.
test('lot H : border-width reçoit C94 vers stroke-weight, stroke-weight ne reçoit rien', () => {
  const [constat] = vocabulaire(catalogue('Bouton/Size/border-width', ['STROKE_FLOAT']));
  assert.equal(constat?.code, 'C94');
  assert.equal(constat.correction?.apres.nom, 'Bouton/Size/stroke-weight');
  assert.deepEqual(vocabulaire(catalogue('Bouton/Size/stroke-weight', ['STROKE_FLOAT'])), []);
  assert.deepEqual(vocabulaire(catalogue('Bouton/Size/stroke-weight-top', ['STROKE_FLOAT'])), []);
  assert.equal(vocabulaire(catalogue('Bouton/Size/stroke-width-top', ['STROKE_FLOAT']))[0]?.correction?.apres.nom, 'Bouton/Size/stroke-weight-top');
});

// Lot H : `Unselected` est l'opposé de `Selected`, pas un état sans interaction ; C94 ne le ramène plus à `Default`.
test('lot H : un état Unselected dans un chemin de couleur ne reçoit plus de proposition vers Default', () => {
  assert.deepEqual(vocabulaire(catalogue('Cellule/Color/Unselected/background', [], 'components')), []);
  assert.deepEqual(vocabulaire(catalogue('Cellule/Color/Selected/background', [], 'components')), []);
  const forme = vocabulaire(catalogue('Cellule/Color/Selected-false/background', [], 'components'))[0];
  assert.equal(forme?.correction?.apres.nom, 'Cellule/Color/Unselected/background');
});

test('les règles de vocabulaire du fichier retirent les propositions que Nomenclature écarte', () => {
  const c = catalogue('Cellule/Color/Selected/bg');
  const avec = (regles?: Parameters<typeof controlerLeCatalogue>[1]) => controlerLeCatalogue(c, regles).filter(({ faits }) => faits.genre === 'vocabulaire-du-nom');
  assert.equal(avec().length, 1);
  assert.equal(avec({ personnalises: [], ecartsUcm: [] }).length, 1);
  assert.deepEqual(avec({ personnalises: [], ecartsUcm: ['background'] }), []);
  assert.deepEqual(avec({ personnalises: [{ terme: ['bg'], remplace: [] }], ecartsUcm: [] }), []);
  assert.deepEqual(avec({ personnalises: [{ terme: ['toile'], remplace: [['bg']] }], ecartsUcm: ['background'] }), []);
});
