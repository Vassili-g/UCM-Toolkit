/** C21 distingue une propriété entière d’une liaison isolée, sans quadrupler les coins. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerMapping, type CatalogueDeReference, type ReleveDeComposant } from '../src/controles/index.js';
import { TEXTES_DES_CONSTATS } from '../src/controles/textesDesConstats.js';

const coins = ['topLeftRadius', 'topRightRadius', 'bottomRightRadius', 'bottomLeftRadius'];
function analyser(choix: (forme: string, teinte: string) => string, libre = true, champs = coins) {
  const proprietes = { Forme: ['Plate', 'Bombee', 'Ronde'], Teinte: ['Bleu', 'Vert', 'Gris'] };
  const variants = proprietes.Forme.flatMap((Forme) => proprietes.Teinte.map((Teinte) => {
    const id = `${Forme}-${Teinte}`;
    const nom = choix(Forme, Teinte);
    return { id, nom: id, valeurs: { Forme, Teinte }, modesEffectifs: {}, layers: [{
      id: `fond-${id}`, nom: 'Fond', type: 'RECTANGLE', parent: null, visible: true, opacite: 1,
      dimensions: { x: 0, y: 0, largeur: 20, hauteur: 20 }, peintures: [], valeursEnDur: [],
      liaisons: champs.map((champ) => ({ champ, porteur: `fond-${id}`, variable: { id: nom, cle: nom, nom, collection: 'tailles', distante: false } })),
    }] };
  }));
  const releve: ReleveDeComposant = { version: 1, jeu: { id: 'carte', cle: 'carte', nom: 'Carte' },
    proprietes: Object.entries(proprietes).map(([nom, valeurs]) => ({ nom, valeurs, type: 'VARIANT', defaut: valeurs[0] })),
    variants, lecture: { layersLus: 9, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb' };
  const catalogue: CatalogueDeReference = { version: 1, library: null, ...(libre ? { architecture: 'libre' as const } : {}),
    collections: [{ cle: 'tailles', nom: 'tailles', role: 'components', modes: [], etat: 'lue' }],
    variables: ['petit', 'moyen', 'cercle'].map((n) => ({ cle: `rayon/${n}`, nom: `rayon/${n}`, collection: 'tailles', type: 'FLOAT', etat: 'presente' })) };
  return controlerMapping(releve, catalogue).filter(({ code }) => code === 'C21');
}
const isole = (f: string, t: string) => f === 'Ronde' && t === 'Vert' ? 'rayon/cercle' : 'rayon/petit';
test('une valeur entière de Forme garde son rayon', () => {
  assert.equal(analyser((f) => f === 'Ronde' ? 'rayon/cercle' : 'rayon/petit').length, 0);
});
test('plusieurs valeurs entières gardent leur rayon', () => {
  assert.equal(analyser((f) => f === 'Plate' ? 'rayon/petit' : 'rayon/cercle').length, 0);
});
test('un rayon isolé donne un constat pour quatre coins', () => {
  const c = analyser(isole);
  assert.equal(c.length, 1);
  assert.equal(c[0].faits.familleDuGroupe, 'rayon');
  assert.equal(c[0].faits.variantsDuToken, 1);
  assert.equal(c[0].id, analyser(isole)[0].id);
  assert.ok(c[0].id.includes('topLeftRadius'));
});
test('deux signatures dans une valeur restent signalées', () => {
  const c = analyser((f, t) => f !== 'Ronde' ? 'rayon/petit' : t === 'Vert' ? 'rayon/cercle' : 'rayon/moyen');
  assert.equal(c.length, 3);
});
test('la phrase libre compte les deux signatures', () => {
  assert.equal(TEXTES_DES_CONSTATS.aFaireDuComposant.horsDeLaMajoriteLibre('rayon/cercle', 1, 'rayon/petit', 8),
    'Ce layer est lié à `rayon/cercle` dans 1 variante, et à `rayon/petit` dans 8 autres variantes.');
});
test('UCM conserve un écart qui suit Forme et réunit les coins', () => {
  const c = analyser((f) => f === 'Ronde' ? 'rayon/cercle' : 'rayon/petit', false);
  assert.equal(c.length, 3);
  assert.equal(c[0].faits.familleDuGroupe, 'rayon');
});
test('les côtés du contour partagent le regroupement', () => {
  assert.equal(analyser(isole, true, ['strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight']).length, 1);
});

