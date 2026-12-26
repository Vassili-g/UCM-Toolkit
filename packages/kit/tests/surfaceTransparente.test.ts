/** Un fond de surface d’opacité nulle ne se voit pas : C59 ne le compte pas. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLeTheme } from '../src/controles/theme.js';
import type { CatalogueDeReference, LayerLu, ReleveDeComposant } from '../src/controles/index.js';

const modes = [{ id: 'light', nom: 'Light' }, { id: 'dark', nom: 'Dark' }];
const GRIS = { r: 0.2, g: 0.2, b: 0.2, a: 1 };
const BLEU = { r: 0.1, g: 0.2, b: 0.8, a: 1 };
const theme = { cle: 'themes', nom: 'themes', role: 'theme' as const, modes, etat: 'lue' as const };
const composants = { cle: 'comp', nom: 'comp', role: 'components' as const, modes, etat: 'lue' as const };
const varTheme = (cle: string, nom: string): CatalogueDeReference['variables'][number] =>
  ({ cle, nom, collection: 'themes', type: 'COLOR', etat: 'presente', valeurs: { light: { valeur: GRIS }, dark: { valeur: GRIS } } });
const jeton = (cle: string, nom: string, vers: string): CatalogueDeReference['variables'][number] =>
  ({ cle, nom, collection: 'comp', type: 'COLOR', etat: 'presente', valeurs: { light: { alias: vers }, dark: { alias: vers } } });
const catalogue: CatalogueDeReference = {
  version: 1, library: null, collections: [theme, composants],
  variables: [
    varTheme('fg-surface', 'success/surface/foreground'),
    varTheme('fg-page', 'success/page/foreground'),
    varTheme('bg', 'success/surface/default'),
    jeton('tok-surface', 'alert/color/surface-foreground', 'fg-surface'),
    jeton('tok-page', 'alert/color/page-foreground', 'fg-page'),
    jeton('tok-bg', 'alert/color/background', 'bg'),
  ],
};
const liaison = (porteur: string, indice: number, cle: string, nom: string) =>
  ({ champ: 'fills', indice, porteur, variable: { id: cle, cle, nom, collection: 'comp', distante: false } });

function releve(opaciteDuFondDeSurface: number): ReleveDeComposant {
  const cadre: LayerLu = {
    id: 'root', nom: 'Container', type: 'FRAME', parent: null, visible: true, opacite: 1,
    dimensions: { x: 0, y: 0, largeur: 100, hauteur: 48 },
    peintures: [
      { champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: opaciteDuFondDeSurface, blendMode: 'NORMAL', couleur: GRIS },
      { champ: 'fills', indice: 1, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: BLEU },
    ],
    valeursEnDur: [],
    liaisons: [liaison('root', 0, 'tok-bg', 'alert/color/background')],
  };
  const texte: LayerLu = {
    id: 'text', nom: 'message', type: 'TEXT', parent: 'root', visible: true, opacite: 1,
    dimensions: { x: 12, y: 12, largeur: 40, hauteur: 16 },
    peintures: [{ champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: GRIS }],
    valeursEnDur: [],
    liaisons: [liaison('text', 0, 'tok-surface', 'alert/color/surface-foreground')],
  };
  return {
    version: 1, jeu: { cle: 'Alert', id: 'Alert', nom: 'Alert' }, proprietes: [],
    variants: [{ id: 'v1', nom: 'Alert', valeurs: {}, modesEffectifs: {}, layers: [cadre, texte] }],
    lecture: { layersLus: 2, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  } as ReleveDeComposant;
}

const c59 = (r: ReleveDeComposant) => controlerLeTheme(r, catalogue).filter(({ code }) => code === 'C59');

test('témoin : un fond de surface visible (opacité 1) tait C59', () => {
  assert.equal(c59(releve(1)).length, 0);
});

test('un fond de surface d’opacité 0 ne se voit pas : C59 se lève', () => {
  assert.equal(c59(releve(0)).length, 1, 'la peinture de surface d’opacité nulle ne devrait pas compter comme fond de surface');
});
