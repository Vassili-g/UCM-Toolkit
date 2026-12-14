/**
 * Une chaîne d'alias se suit jusqu'à `PROFONDEUR_D_ALIAS` renvois, dans toutes les gardes du kit : un style en dur (couleur et longueur),
 * un candidat de longueur, un cran d'échelle (C63) et le rôle du thème qu'un token vise (C17). Chaque garde lit la chaîne de 7 renvois,
 * lit celle de `PROFONDEUR_D_ALIAS` renvois et refuse la suivante.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  controlerLeCatalogue, controlerLesStyles, controlerMapping, PROFONDEUR_D_ALIAS,
  type CatalogueDeReference, type LayerLu, type ReleveDeComposant, type StyleDeTexteLu, type StyleDOmbreLu, type VariableDuCatalogue,
} from '../src/controles/index.js';
import { candidatDeLongueur } from '../src/controles/candidatsDeLongueur.js';

type Valeurs = NonNullable<VariableDuCatalogue['valeurs']>;
const PROFONDEURS: readonly [number, number, number] = [7, PROFONDEUR_D_ALIAS, PROFONDEUR_D_ALIAS + 1];
const lues = (renvois: number): boolean => renvois <= PROFONDEUR_D_ALIAS;

/** `tete` puis `renvois` variables, chacune alias de la suivante ; la dernière porte `fin`. La tête est donc à `renvois` renvois de la valeur. */
function chaine(renvois: number, collection: string, type: VariableDuCatalogue['type'], modes: readonly string[], fin: Valeurs[string], nom = (rang: number) => `chaine/v${rang}`): VariableDuCatalogue[] {
  return Array.from({ length: renvois + 1 }, (_, rang) => ({
    cle: `v${rang}`, nom: nom(rang), collection, type, etat: 'presente' as const,
    valeurs: Object.fromEntries(modes.map((mode) => [mode, rang === renvois ? fin : { alias: `v${rang + 1}` }])) as Valeurs,
  }));
}

const modesDe = (...ids: string[]) => ids.map((id) => ({ id, nom: id }));
const catalogue = (variables: VariableDuCatalogue[]): CatalogueDeReference => ({
  version: 1, library: null, architecture: 'libre',
  collections: [
    { cle: 'mesures', nom: 'Mesures', role: null, modes: modesDe('bu', 'mo'), etat: 'lue' },
    { cle: 'teintes', nom: 'Teintes', role: null, modes: modesDe('cl'), etat: 'lue' },
    { cle: 'layout', nom: 'layout', role: 'layout', modes: modesDe('light'), etat: 'lue' },
    { cle: 'primitives', nom: 'primitives', role: 'primitives', modes: modesDe('light'), etat: 'lue' },
    { cle: 'components', nom: 'Components', role: 'components', modes: modesDe('c'), etat: 'lue' },
    { cle: 'theme', nom: 'Theme', role: 'theme', modes: modesDe('l', 'd'), etat: 'lue' },
  ],
  variables,
});

const titre: StyleDeTexteLu = {
  sorte: 'texte', id: 'S:1', nom: 'Bureau/Titre/Grand', famille: 'Famille X', graisse: 'Bold', taille: 27,
  interligne: { unite: 'PIXELS', valeur: 39 }, espacement: { unite: 'PIXELS', valeur: 0.7 },
  liees: ['fontFamily', 'fontStyle', 'lineHeight', 'letterSpacing'],
};
const ombre: StyleDOmbreLu = {
  sorte: 'ombre', id: 'S:2', nom: 'Mobile/Ombre/Douce',
  effets: [{ type: 'DROP_SHADOW', couleur: { r: 0.14, g: 0.21, b: 0.29, a: 1 }, x: 0, y: 4, flou: 8, etalement: 0, liees: ['offsetX', 'offsetY', 'radius', 'spread'] }],
};

for (const renvois of PROFONDEURS) {
  const attendu = lues(renvois);

  test(`un style en dur lit une couleur à ${renvois} renvois d'alias : ${attendu}`, () => {
    const cat = catalogue(chaine(renvois, 'teintes', 'COLOR', ['cl'], { valeur: { r: 0.14, g: 0.21, b: 0.29, a: 1 } }));
    const [constat] = controlerLesStyles({ styles: [ombre], catalogue: cat, architecture: 'libre' });
    assert.equal(constat.champsDeStyle?.[0].candidats.some(({ cle }) => cle === 'v0'), attendu);
  });

  test(`un style en dur lit une longueur à ${renvois} renvois d'alias : ${attendu}`, () => {
    const cat = catalogue(chaine(renvois, 'mesures', 'FLOAT', ['bu', 'mo'], { valeur: 27 }));
    const [constat] = controlerLesStyles({ styles: [titre], catalogue: cat, architecture: 'libre' });
    assert.equal(constat.champsDeStyle?.find(({ cle }) => cle === 'taille')?.candidats.some(({ cle }) => cle === 'v0'), attendu);
  });

  test(`un candidat de longueur se résout à ${renvois} renvois d'alias : ${attendu}`, () => {
    const variables = chaine(renvois, 'mesures', 'FLOAT', ['bu', 'mo'], { valeur: 12 });
    const candidat = candidatDeLongueur(catalogue(variables), variables[0]);
    assert.equal(candidat.exacte, attendu ? 12 : undefined);
  });

  test(`un cran d'échelle se résout à ${renvois} renvois d'alias : ${attendu}`, () => {
    const variables = chaine(renvois, 'primitives', 'FLOAT', ['light'], { valeur: 4 }, (rang) => `base/v${rang}`)
      .map((variable) => (variable.cle === 'v0' ? { ...variable, nom: 'spacing/1', collection: 'layout' } : variable));
    variables.push({ cle: 'autre', nom: 'spacing/2', collection: 'layout', type: 'FLOAT', etat: 'presente', valeurs: { light: { valeur: 4 } } });
    const doublons = controlerLeCatalogue(catalogue(variables)).filter(({ faits }) => typeof faits.doublons === 'number');
    assert.equal(doublons.length, attendu ? 1 : 0);
  });

  test(`C17 suit un token jusqu'à la variable du thème à ${renvois} renvois d'alias : ${attendu}`, () => {
    const gris = { r: 0.2, g: 0.2, b: 0.2, a: 1 };
    const intermediaires = chaine(renvois - 1, 'components', 'COLOR', ['c'], { alias: 'theme-cible' }, (rang) => (rang === 0 ? 'Boite/Info/Divider/Color/background' : `Boite/Info/Relais/Color/v${rang}`));
    const variables: VariableDuCatalogue[] = [
      ...intermediaires.map((variable) => (variable.cle === 'v0' ? { ...variable, cle: 'fond' } : variable)),
      { cle: 'theme-cible', nom: 'Neutral/Page/divider', collection: 'theme', type: 'COLOR', etat: 'presente', valeurs: { l: { valeur: gris }, d: { valeur: gris } } },
    ];
    const layers: LayerLu[] = [
      { id: 'root', nom: 'Root', type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 20, hauteur: 20 }, peintures: [], liaisons: [], valeursEnDur: [] },
      {
        id: 'trait', nom: 'Divider', type: 'RECTANGLE', parent: 'root', visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 20, hauteur: 1 },
        peintures: [{ champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: gris }],
        liaisons: [{ champ: 'fills', indice: 0, porteur: 'trait', variable: { id: 'fond', cle: 'fond', nom: 'Boite/Info/Divider/Color/background', collection: 'components', distante: false } }],
        valeursEnDur: [],
      },
    ];
    const releve: ReleveDeComposant = {
      version: 1, jeu: { cle: 'boite', id: 'boite', nom: 'Boite' },
      proprietes: [{ nom: 'Variant', type: 'VARIANT', valeurs: ['Info'], defaut: 'Info' }],
      variants: [{ id: 'v1', nom: 'Variant=Info', valeurs: { Variant: 'Info' }, modesEffectifs: {}, layers }],
      lecture: { layersLus: 2, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
    };
    const c17 = controlerMapping(releve, catalogue(variables)).filter(({ code }) => code === 'C17');
    assert.equal(c17.length, attendu ? 0 : 1);
  });
}
