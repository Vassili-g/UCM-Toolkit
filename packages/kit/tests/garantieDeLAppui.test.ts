/**
 * P40, lot 2.1 : une paire que le thème garantit se juge au seuil de sa garantie dans chaque lecteur du kit. `surface/foreground` sur
 * `surface/pressed` tient 3:1 (garantie 8, « L'appui jugé à 3:1 ») ; une paire hors garantie garde le seuil WCAG.
 * Composants inventés : Pastille, Jauge, Balise.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { GARANTIES, seuilDeLaGarantie, seuilDuTexteGaranti } from '../src/emplois/garanties';
import { contraste } from '../src/emplois/contraste';
import { controlerLAccessibilite, type CatalogueDeReference, type LayerLu, type PeintureLue, type ReleveDeComposant, type VariantLu } from '../src/controles/index';
import { gardeLeDessin } from '../src/controles/gardeDuDessin';

type Gris = { r: number; g: number; b: number; a: number };
const gris = (octet: number): Gris => ({ r: octet / 255, g: octet / 255, b: octet / 255, a: 1 });
const solide = (champ: 'fills' | 'strokes', couleur: Gris): PeintureLue => ({ champ, indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur });
const dims = (largeur = 100, hauteur = 48) => ({ x: 0, y: 0, largeur, hauteur });
const lien = (cle: string, porteur: string, champ = 'fills') => ({ champ, indice: 0, porteur, variable: { id: cle, cle, nom: cle, collection: 'cc', distante: false } });

/** Le plus clair des gris sombres dont le rapport sur `fond` atteint `cible` : le rapport rendu est à moins de 0,1 au-dessus. */
function grisAuRapport(fond: number, cible: number): number {
  for (let octet = fond; octet >= 0; octet--) if (contraste([octet, octet, octet], [fond, fond, fond]) >= cible) return octet;
  throw new Error('rapport hors de portée');
}
const rapportDe = (premier: number, fond: number) => contraste([premier, premier, premier], [fond, fond, fond]);

const collection = (cle: string, nom: string, modes: [string, string][]): CatalogueDeReference['collections'][number] =>
  ({ cle, nom, role: nom === 'theme' ? 'theme' : 'components', etat: 'lue', modes: modes.map(([id, nomDuMode]) => ({ id, nom: nomDuMode })) });

/** Un thème à une seule valeur par mode, et deux jetons de composant qui visent le premier plan et le fond. */
function catalogueDuTheme(premier: string, fond: string, octets: { premier: number; fond: number }): CatalogueDeReference {
  const valeurs = (octet: number) => ({ l: { valeur: gris(octet) }, d: { valeur: gris(octet) } });
  return {
    version: 1, library: null,
    collections: [
      collection('ck', 'theme', [['l', 'Light'], ['d', 'Dark']]),
      collection('cc', 'components', [['m', 'Mode 1']]),
    ],
    variables: [
      { cle: 'tp', nom: premier, collection: 'ck', type: 'COLOR', etat: 'presente', valeurs: valeurs(octets.premier) },
      { cle: 'tf', nom: fond, collection: 'ck', type: 'COLOR', etat: 'presente', valeurs: valeurs(octets.fond) },
      { cle: 'texte', nom: 'pastille/text', collection: 'cc', type: 'COLOR', etat: 'presente', valeurs: { m: { alias: 'tp' } } },
      { cle: 'fond', nom: 'pastille/fill', collection: 'cc', type: 'COLOR', etat: 'presente', valeurs: { m: { alias: 'tf' } } },
    ],
  };
}

const racine = (): LayerLu => ({
  id: 'r', nom: 'Root', type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: dims(), peintures: [solide('fills', gris(255))],
  liaisons: [lien('fond', 'r')], valeursEnDur: [],
});
const texte = (): LayerLu => ({
  id: 't', nom: 'Label', type: 'TEXT', parent: 'r', visible: true, opacite: 1, dimensions: dims(40, 16), peintures: [], liaisons: [], valeursEnDur: [],
  texte: { style: null, plages: [{ debut: 0, fin: 5, fontSize: 14, fontWeight: 400, peintures: [solide('fills', gris(0))], liaisons: [lien('texte', 't')] }] },
});
const icone = (): LayerLu => ({
  id: 'i', nom: 'Check', type: 'INSTANCE', parent: 'r', visible: true, opacite: 1, dimensions: dims(16, 16), peintures: [solide('fills', gris(0))],
  liaisons: [lien('texte', 'i')], valeursEnDur: [], instanceDe: { cle: 'c', nom: 'Icon', distante: false, pilotee: null },
});

function releveDe(calque: LayerLu): ReleveDeComposant {
  const variant: VariantLu = { id: 'a', nom: 'a', valeurs: {}, layers: [racine(), calque], modesEffectifs: {} };
  return {
    version: 1, jeu: { cle: 'k', id: '1', nom: 'pastille' }, proprietes: [], variants: [variant],
    lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  };
}

const FOND = 230;
/** Les constats C49 de `calque` : un premier plan du thème au rapport voulu sur un fond du thème. */
function constatsC49(premier: string, fond: string, rapport: number, calque: LayerLu, niveau: 'AA' | 'AAA' = 'AA') {
  const octetDuPremier = grisAuRapport(FOND, rapport);
  const constats = controlerLAccessibilite(releveDe(calque), catalogueDuTheme(premier, fond, { premier: octetDuPremier, fond: FOND }), { niveau })
    .filter((c) => c.code === 'C49' && !c.limite);
  return { constats, rapportMesure: rapportDe(octetDuPremier, FOND) };
}

for (const [nom, calque] of [['texte', texte], ['icône', icone]] as const) {
  test(`P40 (1) : surface/foreground sur surface/pressed à 3,8:1 ne rend aucun C49, en ${nom}`, () => {
    const { constats, rapportMesure } = constatsC49('surface/foreground', 'surface/pressed', 3.82, calque());
    assert.ok(rapportMesure >= 3.82 && rapportMesure < 4.5, `rapport ${rapportMesure}`);
    assert.deepEqual(constats.map((c) => c.id), []);
  });

  test(`P40 (2) : la même paire à 2,9:1 rend C49 au seuil 3, en ${nom}`, () => {
    const { constats, rapportMesure } = constatsC49('surface/foreground', 'surface/pressed', 2.9, calque());
    assert.ok(rapportMesure >= 2.9 && rapportMesure < 3, `rapport ${rapportMesure}`);
    assert.equal(constats.length, 1);
    assert.equal(constats[0].faits.seuil, 3);
    assert.equal(constats[0].type, 'corriger');
  });

  test(`P40 (3) : surface/foreground sur surface/hover à 4,2:1 rend C49 au seuil 4,5, en ${nom}`, () => {
    const { constats } = constatsC49('surface/foreground', 'surface/hover', 4.2, calque());
    assert.equal(constats.length, 1);
    assert.equal(constats[0].faits.seuil, 4.5);
  });

  test(`P40 (4) : page/foreground sur surface/pressed garde 4,5, en ${nom}`, () => {
    const { constats } = constatsC49('page/foreground', 'surface/pressed', 3.82, calque());
    assert.equal(constats.length, 1);
    assert.equal(constats[0].faits.seuil, 4.5);
  });

  test(`P40 (7) : au niveau AAA, la paire garde le seuil WCAG, en ${nom}`, () => {
    const { constats } = constatsC49('surface/foreground', 'surface/pressed', 3.82, calque(), 'AAA');
    assert.equal(constats.length, 1);
    assert.equal(constats[0].faits.seuil, calque().type === 'TEXT' ? 7 : 4.5);
  });
}

test('P40 : une variable qui ne porte pas de texte garde le seuil WCAG pour un texte, même garantie à 3:1 sur la page', () => {
  assert.equal(seuilDeLaGarantie('solid/default', { fondDeLaPage: true }), 'nonTexte');
  assert.equal(seuilDuTexteGaranti({ variable: 'solid/default', palette: 'p', mode: 'm' }, { fondDeLaPage: true }), null);
});

test('P40 : un texte opaque posé par deux liaisons ou d’opacité inférieure à 1 garde le seuil WCAG', () => {
  const octet = grisAuRapport(FOND, 3.82);
  const translucide = texte();
  translucide.texte!.plages[0].peintures = [{ ...solide('fills', gris(0)), opacite: 0.9 }];
  const catalogue = catalogueDuTheme('surface/foreground', 'surface/pressed', { premier: octet, fond: FOND });
  const constats = controlerLAccessibilite(releveDe(translucide), catalogue, { niveau: 'AA' }).filter((c) => c.code === 'C49' && !c.limite);
  assert.equal(constats.length, 1);
  assert.equal(constats[0].faits.seuil, 4.5);
});

/** Un texte écrit en noir en dur, dont `gardeLeDessin` juge la proposition de lier `variable`. */
function garde(premier: string, fond: string, rapport: number) {
  const octet = grisAuRapport(FOND, rapport);
  const catalogue = catalogueDuTheme(premier, fond, { premier: octet, fond: FOND });
  const releve = releveDe(texte());
  const variant = releve.variants[0];
  const calque = { ...variant.layers[1] };
  calque.texte = { style: null, plages: [{ ...calque.texte!.plages[0], liaisons: [] }] };
  const candidat = catalogue.variables.find((v) => v.cle === 'tp')!;
  return gardeLeDessin(catalogue, { variant: { ...variant, layers: [variant.layers[0], calque] }, layer: calque, champ: 'fills', plage: { debut: 0, fin: 5 }, candidat });
}

test('P40 (5) : une proposition vers surface/foreground sur surface/pressed à 3,8:1 reste une correction', () => {
  assert.equal(garde('surface/foreground', 'surface/pressed', 3.82), 'garde');
});

test('P40 (5) : la même proposition à 2,9:1, ou vers page/foreground à 3,8:1, change le dessin', () => {
  assert.equal(garde('surface/foreground', 'surface/pressed', 2.9), 'change');
  assert.equal(garde('page/foreground', 'surface/pressed', 3.82), 'change');
});

test('P40 (8) : seuilDeLaGarantie rend le seuil de chacune des neuf garanties pour chacun de ses fonds, et null hors garantie', () => {
  assert.equal(GARANTIES.length, 9);
  for (const garantie of GARANTIES) {
    for (const fond of garantie.fonds) {
      const attendu = garantie.seuil;
      assert.equal(seuilDeLaGarantie(garantie.premier.variable, fond), attendu, `garantie ${garantie.numero}`);
    }
  }
  assert.equal(seuilDeLaGarantie('surface/foreground', { variable: 'surface/pressed' }), 'nonTexte', 'garantie 8');
  assert.equal(seuilDeLaGarantie('surface/foreground', { variable: 'surface/hover' }), 'texte', 'garantie 3');
  assert.equal(seuilDeLaGarantie('page/foreground', { variable: 'surface/pressed' }), null);
  assert.equal(seuilDeLaGarantie('surface/foreground', { variable: 'solid/default' }), null);
  assert.equal(seuilDeLaGarantie('ring', { fondDeLaCarte: true }), 'nonTexte');
  assert.equal(seuilDeLaGarantie('surface/subtle', { fondDeLaPage: true }), null);
  assert.equal(seuilDeLaGarantie('inconnu', { fondDeLaPage: true }), null);
});

test('P40 : deux garanties ne contiennent jamais la même paire', () => {
  const vues = new Set<string>();
  for (const garantie of GARANTIES) {
    for (const fond of garantie.fonds) {
      const cle = `${garantie.premier.variable}|${'variable' in fond ? fond.variable : 'fondDeLaPage' in fond ? 'page' : 'carte'}`;
      assert.equal(vues.has(cle), false, cle);
      vues.add(cle);
    }
  }
});
