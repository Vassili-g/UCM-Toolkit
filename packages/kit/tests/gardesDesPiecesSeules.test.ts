/**
 * P41, passe de vérification (E-2, E-3) : C59 et C25 sur une pièce interne analysée seule.
 *
 * C59 : le fond de surface d'une pièce neutre est celui de l'hôte, autour de l'occurrence ; la pièce seule n'en lit aucun, donc C59 se
 * tait sur elle, avec ou sans hôte. Le même relevé sous le nom de l'hôte reste le témoin.
 *
 * C25 : avec `pieceSeule`, une peinture libre se juge sur les verdicts de l'hôte. Sans hôte établi ou sans verdicts, C25 se tait ;
 * `apercu` n'a aucun constat ; un C87 `en-dur` sur la même peinture prend la place de C25. Sans `pieceSeule`, C25 juge la pièce comme
 * tout composant, et l'hôte lui-même garde ses C25.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  controlerLeTheme, proposerLesCorrections,
  type CatalogueDeReference, type ContexteDHote, type CouleurDePieceJugee, type Constat, type LayerLu, type PeintureLue, type ReleveDeComposant,
} from '../src/controles/index.js';

const GRIS = { r: 0.2, g: 0.2, b: 0.2, a: 1 };
const peinture = (champ: 'fills' | 'strokes' = 'fills', indice = 0): PeintureLue => ({ champ, indice, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: GRIS });
const calque = (id: string, parent: string | null, type: string, plus: Partial<LayerLu> = {}): LayerLu => ({
  id, nom: id, type, parent, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 40, hauteur: 16 }, peintures: [], liaisons: [], valeursEnDur: [], ...plus,
});
const releve = (nom: string, layers: LayerLu[]): ReleveDeComposant => ({
  version: 1, jeu: { cle: nom, id: nom, nom }, proprietes: [],
  variants: [{ id: 'v1', nom: 'Default', valeurs: {}, modesEffectifs: {}, layers }],
  lecture: { layersLus: layers.length, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
});
const modes = [{ id: 'light', nom: 'Light' }];

// E-2
const themeVariable = (cle: string, nom: string) => ({ cle, nom, collection: 'themes', type: 'COLOR' as const, etat: 'presente' as const, valeurs: { light: { valeur: GRIS } } });
const jeton = (cle: string, nom: string, vers: string) => ({ cle, nom, collection: 'comp', type: 'COLOR' as const, etat: 'presente' as const, valeurs: { light: { alias: vers } } });
const catalogueDuTheme: CatalogueDeReference = {
  version: 1, library: null,
  collections: [{ cle: 'themes', nom: 'themes', role: 'theme', modes, etat: 'lue' }, { cle: 'comp', nom: 'comp', role: 'components', modes, etat: 'lue' }],
  variables: [themeVariable('fg-surface', 'success/surface/foreground'), themeVariable('fg-page', 'success/page/foreground'), jeton('tok-fg', 'alert/color/success-surface-foreground', 'fg-surface'), jeton('tok-fg-page', 'alert/color/success-page-foreground', 'fg-page')],
};
const texteDeSurface = calque('text', 'root', 'TEXT', {
  peintures: [peinture()],
  liaisons: [{ champ: 'fills', indice: 0, porteur: 'text', variable: { id: 'tok-fg', cle: 'tok-fg', nom: 'alert/color/success-surface-foreground', collection: 'comp', distante: false } }],
});
const sansFond = (nom: string) => releve(nom, [calque('root', null, 'FRAME'), texteDeSurface]);

test('E-2 : C59 se tait sur une pièce interne, qui n’a pas le fond de surface de son hôte, et parle sur le composant', () => {
  assert.equal(controlerLeTheme(sansFond('Alert'), catalogueDuTheme).filter(({ code }) => code === 'C59').length, 1, 'témoin : le composant sans fond de surface reçoit C59');
  for (const nom of ['.corpsAlert', '_corpsAlert']) assert.deepEqual(controlerLeTheme(sansFond(nom), catalogueDuTheme), [], nom);
});

// E-3
const catalogueVide: CatalogueDeReference = { version: 1, library: null, collections: [{ cle: 'comp', nom: 'comp', role: 'components', modes, etat: 'lue' }], variables: [] };
const piece = (): ReleveDeComposant => releve('.Cellule', [calque('root', null, 'FRAME'), calque('halo', 'root', 'ELLIPSE', { peintures: [peinture()] })]);
const hote: ContexteDHote = {
  statut: 'unique', hote: { id: 'jeu', nom: 'Lanternon' }, dossier: 'components', occurrences: [], correspondances: [],
  limites: { cycle: false, instancesMasqueesIgnorees: false, instancesLues: 1 },
};
const verdict = (verdictDeLaPeinture: CouleurDePieceJugee['verdict']): CouleurDePieceJugee =>
  ({ variant: 'v1', noeuds: ['halo'], champ: 'fills', token: 'libre:0.2,0.2,0.2@1', verdict: verdictDeLaPeinture, enDur: true, indice: 0 });
const c87EnDur: Constat = {
  id: 'C87:v1:halo:fills:0', code: 'C87', type: 'corriger', famille: 'liaisons', variants: [], layers: ['halo'],
  faits: { piece: '.Cellule', hote: 'Lanternon', variante: 'Default', calque: 'halo', champ: 'fills', indice: 0, origine: 'en-dur' },
};
const c25 = (constats: readonly Constat[]) => constats.filter(({ code }) => code === 'C25').map(({ layers }) => layers);

test('E-3 : C25 sur une pièce seule suit le verdict de l’hôte', () => {
  assert.deepEqual(c25(proposerLesCorrections(piece(), catalogueVide, [])), [['halo']], 'sans contexte de pièce, C25 juge comme tout composant');
  assert.deepEqual(c25(proposerLesCorrections(releve('Lanternon', piece().variants[0].layers), catalogueVide, [], { hote, couleurs: [verdict('apercu')] })), [['halo']], 'l’hôte garde ses C25');
  assert.deepEqual(c25(proposerLesCorrections(piece(), catalogueVide, [], { hote, couleurs: [verdict('apercu')] })), [], 'verdict apercu : aucun constat');
  assert.deepEqual(c25(proposerLesCorrections(piece(), catalogueVide, [], { hote })), [], 'sans verdicts de l’hôte, C25 se tait');
  assert.deepEqual(c25(proposerLesCorrections(piece(), catalogueVide, [], { couleurs: [verdict('anomalie')] })), [], 'sans hôte établi, C25 se tait');
  assert.deepEqual(c25(proposerLesCorrections(piece(), catalogueVide, [], { hote: { ...hote, statut: 'incomplet', hote: undefined }, couleurs: [verdict('anomalie')] })), []);
});

test('E-3 : C25 cède à C87 en-dur sur la même peinture, et garde les autres', () => {
  assert.deepEqual(c25(proposerLesCorrections(piece(), catalogueVide, [c87EnDur], { hote, couleurs: [verdict('anomalie')] })), []);
  assert.deepEqual(c25(proposerLesCorrections(piece(), catalogueVide, [c87EnDur])), [], 'la cession ne dépend pas du contexte');
  const autrePeinture = { ...c87EnDur, id: 'C87:v1:halo:fills:1', faits: { ...c87EnDur.faits, indice: 1 } };
  assert.deepEqual(c25(proposerLesCorrections(piece(), catalogueVide, [autrePeinture])), [['halo']], 'un autre indice garde C25');
  const calqueDeLautre = { ...c87EnDur, id: 'C87:v1:autre:fills:0', layers: ['autre'] };
  assert.deepEqual(c25(proposerLesCorrections(piece(), catalogueVide, [calqueDeLautre])), [['halo']], 'un autre calque garde C25');
});
