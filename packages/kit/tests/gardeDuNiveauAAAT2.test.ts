/** D-T2-3 : le niveau de l'analyse (AAA) arrive à la garde du dessin de C25 : un token qui ne tient qu'AA n'est pas une correction cochée. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { gardeLeDessin } from '../src/controles/gardeDuDessin.js';
import { controlerLAccessibilite, proposerLesCorrections, type CatalogueDeReference, type ReleveDeComposant, type LayerLu } from '../src/controles/index.js';
const gris = (x: number) => ({ r: x, g: x, b: x, a: 1 });
const solide = (x: number) => ({ champ: 'fills' as const, indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: gris(x) });
const catalogue: CatalogueDeReference = { version: 1, library: null, collections: [{ cle: 'cc', nom: 'Components', role: 'components', etat: 'lue', modes: [{ id: 'm', nom: 'Default' }] }], variables: [{ cle: 'fg', nom: 'Aigrette/Color/foreground', collection: 'cc', type: 'COLOR', etat: 'presente', valeurs: { m: { valeur: gris(0.44) } } }] };
function releve(apres = false): ReleveDeComposant {
  const root: LayerLu = { id: 'r', nom: 'Aigrette', type: 'COMPONENT', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 100, hauteur: 40 }, peintures: [solide(1)], liaisons: [], valeursEnDur: [] };
  const label: LayerLu = { id: 't', nom: 'Label', type: 'TEXT', parent: 'r', visible: true, opacite: 1, dimensions: { x: 4, y: 4, largeur: 40, hauteur: 16 }, peintures: [], liaisons: [], valeursEnDur: [], texte: { style: null, plages: [{ debut: 0, fin: 5, fontSize: 14, fontWeight: 400, peintures: [solide(apres ? 0.44 : 0)], liaisons: apres ? [{ champ: 'fills', indice: 0, porteur: 't', variable: { id: 'fg', cle: 'fg', nom: 'Aigrette/Color/foreground', collection: 'Components', distante: false } }] : [] }] } };
  return { version: 1, jeu: { id: 'jeu', cle: 'jeu', nom: 'Aigrette' }, proprietes: [], espaceDeCouleur: 'srgb', lecture: { layersLus: 2, layersNonLus: 0, variantsNonLus: [], manquees: [] }, variants: [{ id: 'v', nom: 'State=Default', valeurs: {}, modesEffectifs: {}, layers: [root, label] }] };
}
const mesures = (apres: boolean, niveau: 'AA' | 'AAA') => controlerLAccessibilite(releve(apres), catalogue, { niveau }).filter(c => c.code === 'C49' && !c.limite);
test('temoin : la couleur proposee tient AA et le texte noir initial tient AAA', () => {
  assert.equal(mesures(false, 'AAA').length, 0);
  assert.equal(mesures(true, 'AA').length, 0);
  assert.equal(mesures(true, 'AAA').length, 1);
});
test('D-T2-3 : une analyse AAA ne coche pas le remplacement du texte conforme par une couleur qui echoue AAA', () => {
  const constats = mesures(false, 'AAA');
  const c25 = proposerLesCorrections(releve(), catalogue, constats, undefined, 'AAA').find(c => c.code === 'C25' && c.layers.includes('t'));
  assert.ok(c25, 'C25 propose le token de premier plan');
  assert.equal(c25.correction, undefined, JSON.stringify(c25));
});
test('D-T2-3 : au niveau AA, la même proposition reste cochée', () => {
  const constats = mesures(false, 'AA');
  const c25 = proposerLesCorrections(releve(), catalogue, constats).find((c) => c.code === 'C25' && c.layers.includes('t'));
  assert.ok(c25?.correction, 'au niveau AA, le token à 4,95:1 reste une correction exacte');
});

// C59 et C25 partagent gardeLeDessin : le niveau décide du seuil du texte.
test('D-T2-3 : gardeLeDessin juge le texte au niveau reçu, AA par défaut', () => {
  const r = releve();
  const variant = r.variants[0];
  const proposition = { variant, layer: variant.layers[1], champ: 'fills' as const, plage: { debut: 0, fin: 5 }, candidat: catalogue.variables[0] };
  assert.equal(gardeLeDessin(catalogue, proposition), 'garde');
  assert.equal(gardeLeDessin(catalogue, proposition, 'AA'), 'garde');
  assert.equal(gardeLeDessin(catalogue, proposition, 'AAA'), 'change');
});
