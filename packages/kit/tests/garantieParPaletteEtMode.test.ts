/**
 * P40 (garantie 8, vérification T1) : la garantie du thème se juge par palette et par mode. Un texte de la palette Jaune posé sur
 * l'appui de la palette Rouge, ou un texte qui force Dark sur un fond resté en Light, n'est dans aucune garantie : il garde le seuil
 * WCAG, dans C49 et dans la garde de C59. Composant inventé : Pastille.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { contraste } from '../src/emplois/contraste';
import { seuilDuTexteGaranti } from '../src/emplois/garanties';
import { paletteDuTheme } from '../src/referentiel/theme';
import { controlerLAccessibilite, type CatalogueDeReference, type LayerLu, type PeintureLue, type ReleveDeComposant, type VariantLu } from '../src/controles/index';
import { gardeLeDessin } from '../src/controles/gardeDuDessin';

const gris = (o: number) => ({ r: o / 255, g: o / 255, b: o / 255, a: 1 });
const solide = (champ: 'fills' | 'strokes', couleur: ReturnType<typeof gris>): PeintureLue => ({ champ, indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur });
const dims = (l = 100, h = 48) => ({ x: 0, y: 0, largeur: l, hauteur: h });
const lien = (cle: string, porteur: string) => ({ champ: 'fills', indice: 0, porteur, variable: { id: cle, cle, nom: cle, collection: 'cc', distante: false } });
function grisAuRapport(fond: number, cible: number): number {
  for (let o = fond; o >= 0; o--) if (contraste([o, o, o], [fond, fond, fond]) >= cible) return o;
  throw new Error('hors de portée');
}
const col = (cle: string, nom: string, modes: [string, string][]): CatalogueDeReference['collections'][number] =>
  ({ cle, nom, role: nom === 'theme' ? 'theme' : 'components', etat: 'lue', modes: modes.map(([id, n]) => ({ id, nom: n })) });
function catalogue(premier: string, fond: string, o: { premier: number; fond: number }): CatalogueDeReference {
  const v = (x: number) => ({ l: { valeur: gris(x) }, d: { valeur: gris(x) } });
  return {
    version: 1, library: null,
    collections: [col('ck', 'theme', [['l', 'Light'], ['d', 'Dark']]), col('cc', 'components', [['m', 'Mode 1']])],
    variables: [
      { cle: 'tp', nom: premier, collection: 'ck', type: 'COLOR', etat: 'presente', valeurs: v(o.premier) },
      { cle: 'tf', nom: fond, collection: 'ck', type: 'COLOR', etat: 'presente', valeurs: v(o.fond) },
      { cle: 'texte', nom: 'pastille/text', collection: 'cc', type: 'COLOR', etat: 'presente', valeurs: { m: { alias: 'tp' } } },
      { cle: 'fond', nom: 'pastille/fill', collection: 'cc', type: 'COLOR', etat: 'presente', valeurs: { m: { alias: 'tf' } } },
    ],
  };
}
const racine = (): LayerLu => ({ id: 'r', nom: 'Root', type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: dims(), peintures: [solide('fills', gris(255))], liaisons: [lien('fond', 'r')], valeursEnDur: [] });
const texte = (): LayerLu => ({
  id: 't', nom: 'Label', type: 'TEXT', parent: 'r', visible: true, opacite: 1, dimensions: dims(40, 16), peintures: [], liaisons: [], valeursEnDur: [],
  texte: { style: null, plages: [{ debut: 0, fin: 5, fontSize: 14, fontWeight: 400, peintures: [solide('fills', gris(0))], liaisons: [lien('texte', 't')] }] },
});
function releve(calque: LayerLu): ReleveDeComposant {
  const variant: VariantLu = { id: 'a', nom: 'a', valeurs: {}, layers: [racine(), calque], modesEffectifs: {} };
  return { version: 1, jeu: { cle: 'k', id: '1', nom: 'pastille' }, proprietes: [], variants: [variant], lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb' };
}
const FOND = 230;

test('témoin : même palette (Jaune sur Jaune) à 3,82 ne rend aucun C49 (garantie 8)', () => {
  const o = grisAuRapport(FOND, 3.82);
  const c = controlerLAccessibilite(releve(texte()), catalogue('Jaune/Surface/foreground', 'Jaune/Surface/pressed', { premier: o, fond: FOND }), { niveau: 'AA' }).filter((x) => x.code === 'C49' && !x.limite);
  assert.equal(c.length, 0);
});

test('texte de Jaune sur l’appui de Rouge à 3,82 doit rendre C49 au seuil 4,5 (aucune garantie ne couvre deux palettes)', () => {
  const o = grisAuRapport(FOND, 3.82);
  const c = controlerLAccessibilite(releve(texte()), catalogue('Jaune/Surface/foreground', 'Rouge/Surface/pressed', { premier: o, fond: FOND }), { niveau: 'AA' }).filter((x) => x.code === 'C49' && !x.limite);
  assert.equal(c.length, 1, `constats C49 : ${c.length}`);
  assert.equal(c[0].faits.seuil, 4.5);
});

test('garde : la proposition de lier Jaune/Surface/foreground sur Rouge/Surface/pressed à 3,82 change le dessin', () => {
  const o = grisAuRapport(FOND, 3.82);
  const cat = catalogue('Jaune/Surface/foreground', 'Rouge/Surface/pressed', { premier: o, fond: FOND });
  const r = releve(texte());
  const variant = r.variants[0];
  const calque = { ...variant.layers[1] };
  calque.texte = { style: null, plages: [{ ...calque.texte!.plages[0], liaisons: [] }] };
  const candidat = cat.variables.find((v) => v.cle === 'tp')!;
  assert.equal(gardeLeDessin(cat, { variant: { ...variant, layers: [variant.layers[0], calque] }, layer: calque, champ: 'fills', plage: { debut: 0, fin: 5 }, candidat }), 'change');
});

test('modes : un texte qui force Dark sur un fond resté en Light, paire de deux modes, garde le seuil 4,5', () => {
  const o = grisAuRapport(FOND, 3.82);
  const cat = catalogue('Jaune/Surface/foreground', 'Jaune/Surface/pressed', { premier: o, fond: FOND });
  // Light : texte noir (21:1 sur le fond Light) ; Dark : texte au gris o. Le fond vaut `FOND` dans les deux modes.
  (cat.variables[0] as any).valeurs = { l: { valeur: gris(0) }, d: { valeur: gris(o) } };
  (cat.variables[1] as any).valeurs = { l: { valeur: gris(FOND) }, d: { valeur: gris(255) } };
  const t = texte();
  t.modesExplicites = { theme: 'Dark' };
  const c = controlerLAccessibilite(releve(t), cat, { niveau: 'AA' }).filter((x) => x.code === 'C49' && !x.limite);
  assert.equal(c.length, 1, `constats C49 : ${c.length}`);
  assert.equal(c[0].faits.seuil, 4.5);
});

test('témoin modes : le même montage sur surface/hover (garantie 3, 4,5) rend bien C49, donc le mode forcé est lu', () => {
  const o = grisAuRapport(FOND, 3.82);
  const cat = catalogue('Jaune/Surface/foreground', 'Jaune/Surface/hover', { premier: o, fond: FOND });
  (cat.variables[0] as any).valeurs = { l: { valeur: gris(0) }, d: { valeur: gris(o) } };
  (cat.variables[1] as any).valeurs = { l: { valeur: gris(FOND) }, d: { valeur: gris(255) } };
  const t = texte();
  t.modesExplicites = { theme: 'Dark' };
  const c = controlerLAccessibilite(releve(t), cat, { niveau: 'AA' }).filter((x) => x.code === 'C49' && !x.limite);
  assert.equal(c.length, 1);
  assert.equal(String(c[0].faits.mode).includes('Light'), true, String(c[0].faits.mode));
});

test('seuilDuTexteGaranti : la paire doit venir de la même palette et du même mode, la page et la carte ne portent ni l’une ni l’autre', () => {
  const membre = (variable: string, palette: string, mode: string) => ({ variable, palette, mode });
  const texte = membre('surface/foreground', 'jaune', 'l');
  assert.equal(seuilDuTexteGaranti(texte, membre('surface/pressed', 'jaune', 'l')), 'nonTexte');
  assert.equal(seuilDuTexteGaranti(texte, membre('surface/pressed', 'rouge', 'l')), null);
  assert.equal(seuilDuTexteGaranti(texte, membre('surface/pressed', 'jaune', 'd')), null);
  assert.equal(seuilDuTexteGaranti(texte, { fondDeLaPage: true }), 'texte');
});

test('paletteDuTheme : le préfixe normalisé de la variable de dossier, vide sans préfixe, indéfini hors thème', () => {
  assert.equal(paletteDuTheme('Jaune/Surface/foreground'), 'jaune');
  assert.equal(paletteDuTheme('Brand/Jaune/Surface/foreground'), 'brand/jaune');
  assert.equal(paletteDuTheme('surface/foreground'), '');
  assert.equal(paletteDuTheme('identity/nom'), undefined);
});
