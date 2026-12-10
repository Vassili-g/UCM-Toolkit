/**
 * C86 `aucun-candidat` : la variable liée vient d'une library désactivée et les libraries actives n'ont ni son nom ni un candidat de même valeur dans
 * son groupe. Le layer ne se lie qu'aux tokens de son composant : un seul token du composant qui vaut ce que le layer rend donne la correction,
 * plusieurs une question, aucun ou un token de valeur différente rien. Noms inventés.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLesLibrariesAnciennes } from '../src/controles/ancienneLibrary.js';
import { clesDesTokensDeCouleurAttendus, proposerLesCorrections } from '../src/controles/corrections.js';
import type { CatalogueDeReference, LayerLu, LiaisonLue, ReleveDeComposant, VariableDuCatalogue, VariantLu } from '../src/controles/index.js';

const MODE = 'mode';
const ROUGE = { r: 0.8, g: 0.1, b: 0.1, a: 1 };
const BLEU = { r: 0.1, g: 0.1, b: 0.8, a: 1 };

const tokenCouleur = (cle: string, nom: string, valeur = ROUGE): VariableDuCatalogue =>
  ({ cle, nom, collection: 'components', type: 'COLOR', etat: 'presente', distante: true, valeurs: { [MODE]: { valeur } } });
const tokenTaille = (cle: string, nom: string, valeur: number): VariableDuCatalogue =>
  ({ cle, nom, collection: 'components', type: 'FLOAT', etat: 'presente', distante: true, valeurs: { [MODE]: { valeur } } });

/**
 * Les libraries actives ne portent que `components` : la variable ancienne vit dans une collection de `periodique`, désactivée. Le catalogue
 * garde sa valeur, que l'analyse charge avec celle des liaisons : `gardeLeDessin` la lit pour juger le token proposé.
 */
function catalogue(...tokens: VariableDuCatalogue[]): CatalogueDeReference {
  const ancienneCouleur: VariableDuCatalogue = { cle: 'ancienne-Neutral/500', nom: 'Neutral/500', collection: 'periodique', type: 'COLOR', etat: 'presente', distante: true, valeurs: { [MODE]: { valeur: ROUGE } } };
  return {
    version: 1, library: { cle: 'lib', nom: 'Atelier' },
    collections: [
      { cle: 'components', nom: 'Components', role: 'components', etat: 'lue', modes: [{ id: MODE, nom: 'Default' }] },
      { cle: 'periodique', nom: 'Neutral', role: null, etat: 'lue', modes: [{ id: MODE, nom: 'Default' }] },
    ],
    variables: [ancienneCouleur, ...tokens],
    librariesActives: {
      collections: [{ cle: 'components', nom: 'Components', library: 'Atelier', lue: true }],
      variables: tokens.map(({ cle, nom, collection, type }) => ({ cle, nom, collection, type })),
    },
  };
}

const ancienne = (champ: string, nom: string, indice?: number): LiaisonLue => ({
  champ, ...(indice === undefined ? {} : { indice }), porteur: 'calque',
  variable: { id: `id-${nom}`, cle: `ancienne-${nom}`, nom, collection: 'Neutral', collectionCle: 'periodique', distante: true },
});

function layer(plus: Partial<LayerLu>, liaisons: LiaisonLue[]): LayerLu {
  return {
    id: 'calque', nom: 'Size=Medium', type: 'COMPONENT', parent: null, visible: true, opacite: 1,
    dimensions: { x: 0, y: 0, largeur: 80, hauteur: 32 }, strokeWeight: 1,
    peintures: [{ champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: ROUGE }],
    valeursEnDur: [], liaisons, ...plus,
  };
}

function releve(calque: LayerLu): ReleveDeComposant {
  const variant: VariantLu = { id: 'v0', nom: 'Default', valeurs: {}, layers: [calque], modesEffectifs: { components: MODE } };
  return {
    version: 1, jeu: { id: 'bouton', cle: 'bouton', nom: 'Bouton' }, proprietes: [], variants: [variant],
    lecture: { layersLus: 1, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  };
}

const releveDeFond = (type: LayerLu['type'] = 'COMPONENT'): ReleveDeComposant => releve(layer({ type }, [ancienne('fills', 'Neutral/500', 0)]));
const releveDeContour = (): ReleveDeComposant => releve(layer({
  strokeWeight: 2,
  peintures: [{ champ: 'strokes', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: ROUGE }],
}, [ancienne('strokeWeight', 'Stroke/Old')]));

function c86(r: ReleveDeComposant, c: CatalogueDeReference) {
  const brut = controlerLesLibrariesAnciennes(r, c);
  assert.ok(brut.length > 0, 'le relevé porte un constat C86');
  assert.ok(brut.every(({ faits }) => faits.motifRemplacement === 'aucun-candidat'), 'le cas de test est un C86 sans candidat');
  return proposerLesCorrections(r, c, brut).filter(({ code }) => code === 'C86');
}

test('une peinture liée à une library désactivée reçoit le seul token du composant de même couleur', () => {
  const [constat, ...autres] = c86(releveDeFond(), catalogue(tokenCouleur('juste', 'Bouton/Color/background')));
  assert.equal(autres.length, 0);
  assert.equal(constat.correction?.apres.cle, 'juste');
  assert.equal(constat.correction?.apres.nom, 'Bouton/Color/background');
  assert.equal(constat.correction?.avant, 'Neutral/500');
  assert.equal(constat.question, undefined);
});

test('deux tokens du composant de même couleur donnent une question, jamais une correction', () => {
  // Une forme simple (RECTANGLE) admet les rôles background et foreground.
  const c = catalogue(tokenCouleur('un', 'Bouton/Color/background'), tokenCouleur('deux', 'Bouton/Color/foreground'));
  const [constat] = c86(releveDeFond('RECTANGLE'), c);
  assert.equal(constat.correction, undefined);
  assert.deepEqual(constat.question?.candidats.map(({ cle }) => cle).sort(), ['deux', 'un']);
});

test('un token du composant d’une autre couleur ne donne ni correction ni question', () => {
  const [constat] = c86(releveDeFond(), catalogue(tokenCouleur('autre', 'Bouton/Color/background', BLEU)));
  assert.equal(constat.correction, undefined);
  assert.equal(constat.question, undefined);
});

test('une variable ancienne que Figma ne lit pas ne prouve pas que le token garde le dessin : une question à un candidat, sans correction', () => {
  const c = catalogue(tokenCouleur('juste', 'Bouton/Color/background'));
  const sansAncienne = { ...c, variables: c.variables.filter(({ collection }) => collection !== 'periodique') };
  const [constat] = c86(releveDeFond(), sansAncienne);
  assert.equal(constat.correction, undefined);
  assert.deepEqual(constat.question?.candidats.map(({ cle }) => cle), ['juste']);
});

test('une taille liée à une library désactivée reçoit le seul token du composant de même valeur', () => {
  const [constat] = c86(releveDeContour(), catalogue(tokenTaille('trait', 'Bouton/Size/stroke-weight', 2)));
  assert.equal(constat.correction?.apres.cle, 'trait');
  assert.equal(constat.correction?.avant, 'Stroke/Old');
});

test('une taille sans token de même valeur reste sans correction', () => {
  const [constat] = c86(releveDeContour(), catalogue(tokenTaille('trait', 'Bouton/Size/stroke-weight', 3)));
  assert.equal(constat.correction, undefined);
  assert.equal(constat.question, undefined);
});

test('les valeurs des tokens couleur du composant se chargent pour la peinture d’une library désactivée, sans constat C25', () => {
  // Avant le chargement des valeurs, le catalogue ne porte pas encore la collection de la variable ancienne : `chargerLesValeurs` l'ajoute après.
  const c = catalogue(tokenCouleur('juste', 'Bouton/Color/background'));
  const avantChargement = { ...c, collections: c.collections.filter(({ cle }) => cle !== 'periodique'), variables: c.variables.filter(({ collection }) => collection !== 'periodique') };
  assert.deepEqual(clesDesTokensDeCouleurAttendus(releveDeFond(), avantChargement), ['juste']);
});

test('aucune clé de couleur n’est chargée pour une liaison dont la collection est lue dans le catalogue', () => {
  const r = releve(layer({}, [{ ...ancienne('fills', 'Neutral/500', 0), variable: { id: 'v', cle: 'v', nom: 'Neutral/500', collection: 'Components', collectionCle: 'components', distante: true } }]));
  assert.deepEqual(clesDesTokensDeCouleurAttendus(r, catalogue(tokenCouleur('juste', 'Bouton/Color/background'))), []);
});
