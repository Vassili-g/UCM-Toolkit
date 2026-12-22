/**
 * L'opacité d'une couleur composée de Figma (`{ color, opacity }`) dans le catalogue : la mesure de contraste multiplie l'alpha le long
 * de la chaîne d'alias, lit une opacité aliasée dans la variable FLOAT (0 à 100) et s'arrête sur une limite quand la cible ne se lit pas.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  controlerLAccessibilite, fractionDeLOpacite, PROFONDEUR_D_ALIAS, type CatalogueDeReference, type LayerLu, type ReleveDeComposant, type VariableDuCatalogue,
} from '../src/controles/index.js';
import { variablesQuiVisent } from '../src/controles/catalogue.js';
import { gardeLeDessin } from '../src/controles/gardeDuDessin.js';

type Valeurs = VariableDuCatalogue['valeurs'];

const NOIR = { r: 0, g: 0, b: 0, a: 1 };
const BLANC = { r: 1, g: 1, b: 1, a: 1 };

const collections: CatalogueDeReference['collections'] = [
  { cle: 'cc', nom: 'primitives', role: null, etat: 'lue', modes: [{ id: 'a', nom: 'Clair' }, { id: 'b', nom: 'Sombre' }] },
  { cle: 'cf', nom: 'opacites', role: null, etat: 'lue', modes: [{ id: 'x', nom: 'Doux' }, { id: 'y', nom: 'Fort' }] },
];

const couleur = (cle: string, valeurs: Valeurs): VariableDuCatalogue => ({ cle, nom: cle, collection: 'cc', type: 'COLOR', etat: 'presente', valeurs });
const nombre = (cle: string, valeurs: Valeurs): VariableDuCatalogue => ({ cle, nom: cle, collection: 'cf', type: 'FLOAT', etat: 'presente', valeurs });

function catalogueDe(variables: VariableDuCatalogue[]): CatalogueDeReference {
  return { version: 1, library: null, collections, variables };
}

/** Un variant, un fond blanc, un texte de 14 px lié à `texte`. */
function releve(): ReleveDeComposant {
  const dims = { x: 0, y: 0, largeur: 100, hauteur: 48 };
  const solide = { champ: 'fills' as const, indice: 0, type: 'SOLID' as const, visible: true, opacite: 1, blendMode: 'NORMAL', couleur: BLANC };
  const racine: LayerLu = { id: 'r', nom: 'Root', type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: dims, peintures: [solide], liaisons: [], valeursEnDur: [] };
  const texte: LayerLu = {
    id: 'l', nom: 'Label', type: 'TEXT', parent: 'r', visible: true, opacite: 1, dimensions: { ...dims, largeur: 40, hauteur: 16 }, peintures: [], valeursEnDur: [],
    liaisons: [{ champ: 'fills', indice: 0, porteur: 'l', variable: { id: 'v', cle: 'texte', nom: 'texte', collection: 'cc', distante: false } }],
    texte: { style: null, plages: [{ debut: 0, fin: 5, fontSize: 14, fontWeight: 400, peintures: [{ ...solide, couleur: NOIR }], liaisons: [{ champ: 'fills', indice: 0, porteur: 'l', variable: { id: 'v', cle: 'texte', nom: 'texte', collection: 'cc', distante: false } }] }] },
  };
  return {
    version: 1, jeu: { cle: 'k', id: '1', nom: 'x-button' }, proprietes: [],
    variants: [{ id: 'a', nom: 'a', valeurs: {}, layers: [racine, texte], modesEffectifs: { cc: 'a', cf: 'x' } }],
    lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  };
}

/** Le verdict de C49 sur le texte : `null` quand il passe, sinon son rapport ou sa limite. */
function verdict(variables: VariableDuCatalogue[]) {
  const constats = controlerLAccessibilite(releve(), catalogueDe(variables), { niveau: 'AA' }).filter((c) => c.code === 'C49' && c.faits.usage !== 'taille');
  const mesure = constats.find((c) => !c.limite);
  if (mesure) return { rapport: Number(mesure.faits.rapport) };
  const limite = constats.find((c) => c.limite);
  return limite ? { limite: String(limite.faits.cause), raison: String(limite.faits.raison) } : null;
}

const noir = couleur('noir', { a: { valeur: NOIR }, b: { valeur: NOIR } });

test('un texte noir composé à 40 % se mesure à 2,84:1, le même noir plein passe', () => {
  assert.equal(verdict([noir, couleur('texte', { a: { alias: 'noir' }, b: { alias: 'noir' } })]), null);
  assert.deepEqual(verdict([noir, couleur('texte', { a: { alias: 'noir', opacite: { fraction: 0.4 } }, b: { alias: 'noir', opacite: { fraction: 0.4 } } })]), { rapport: 2.84 });
});

test('l’alpha se multiplie le long de la chaîne : 0,8 puis 0,5 donne 0,4', () => {
  const variables = [
    noir,
    couleur('voile', { a: { alias: 'noir', opacite: { fraction: 0.8 } }, b: { alias: 'noir', opacite: { fraction: 0.8 } } }),
    couleur('texte', { a: { alias: 'voile', opacite: { fraction: 0.5 } }, b: { alias: 'voile', opacite: { fraction: 0.5 } } }),
  ];
  assert.deepEqual(verdict(variables), { rapport: 2.84 });
});

test('une couleur brute composée multiplie son propre alpha', () => {
  const brute = (a: number) => ({ valeur: { ...NOIR, a }, opacite: { fraction: 0.5 } });
  assert.deepEqual(verdict([couleur('texte', { a: brute(0.8), b: brute(0.8) })]), { rapport: 2.84 });
});

test('une opacité aliasée vers une FLOAT de 50 donne la moitié de l’alpha, comme une fraction de 0,5', () => {
  const alpha = nombre('alpha', { x: { valeur: 50 }, y: { valeur: 50 } });
  const aliasee = couleur('texte', { a: { alias: 'noir', opacite: { alias: 'alpha' } }, b: { alias: 'noir', opacite: { alias: 'alpha' } } });
  const enNombre = couleur('texte', { a: { alias: 'noir', opacite: { fraction: 0.5 } }, b: { alias: 'noir', opacite: { fraction: 0.5 } } });
  const attendu = verdict([noir, enNombre]);
  assert.ok(attendu && 'rapport' in attendu);
  assert.deepEqual(verdict([noir, alpha, aliasee]), attendu);
});

test('C49 mesure chaque mode de la FLOAT : le pire des deux décide', () => {
  const variables = (alpha: Valeurs) => [noir, nombre('alpha', alpha), couleur('texte', { a: { alias: 'noir', opacite: { alias: 'alpha' } }, b: { alias: 'noir', opacite: { alias: 'alpha' } } })];
  assert.equal(verdict(variables({ x: { valeur: 100 }, y: { valeur: 100 } })), null);
  assert.deepEqual(verdict(variables({ x: { valeur: 100 }, y: { valeur: 40 } })), { rapport: 2.84 });
  assert.equal(verdict(variables({ x: { valeur: 100 } })), null, 'un mode sans valeur lit le premier mode');
});

test('fractionDeLOpacite lit la FLOAT dans le mode que `modeDe` donne à sa collection, sinon dans le premier mode de cette collection', () => {
  const catalogue = catalogueDe([nombre('alpha', { x: { valeur: 20 }, y: { valeur: 60 } })]);
  assert.equal(fractionDeLOpacite(catalogue, { alias: 'alpha' }, () => 'y'), 0.6);
  assert.equal(fractionDeLOpacite(catalogue, { alias: 'alpha' }, () => 'inconnu'), 0.2);
  assert.equal(fractionDeLOpacite(catalogue, { alias: 'alpha' }, () => undefined), 0.2);
});

test('une opacité dont la cible manque ou n’est pas une FLOAT est une limite, sans valeur inventée', () => {
  const avec = (opacite: { alias: string }, autres: VariableDuCatalogue[] = []) =>
    verdict([noir, ...autres, couleur('texte', { a: { alias: 'noir', opacite }, b: { alias: 'noir', opacite } })]);
  const limite = { limite: 'mode-illisible', raison: 'opacite-illisible' };
  assert.deepEqual(avec({ alias: 'absente' }), limite);
  assert.deepEqual(avec({ alias: 'noir' }), limite);
  assert.deepEqual(avec({ alias: 'alpha' }, [nombre('alpha', { x: { valeur: 'moitié' }, y: { valeur: 'moitié' } })]), limite);
});

test('fractionDeLOpacite suit une FLOAT aliasée vers une autre FLOAT, et refuse une chaîne trop longue', () => {
  const lire = (variables: VariableDuCatalogue[], cible: string) => fractionDeLOpacite(catalogueDe(variables), { alias: cible }, () => 'x');
  assert.equal(lire([nombre('a', { x: { alias: 'b' } }), nombre('b', { x: { valeur: 25 } })], 'a'), 0.25);
  assert.equal(lire([nombre('a', { x: { alias: 'a' } })], 'a'), null);
  assert.equal(fractionDeLOpacite(catalogueDe([]), { fraction: 0.3 }, () => undefined), 0.3);
  assert.equal(fractionDeLOpacite(catalogueDe([]), { fraction: 1.2 }, () => undefined), null);
});

test('fractionDeLOpacite suit au plus PROFONDEUR_D_ALIAS renvois, l’alias de l’opacité compris', () => {
  const chaine = (renvois: number) => Array.from({ length: renvois }, (_, rang) => nombre(`v${rang + 1}`, { x: rang + 1 === renvois ? { valeur: 25 } : { alias: `v${rang + 2}` } }));
  const lire = (renvois: number) => fractionDeLOpacite(catalogueDe(chaine(renvois)), { alias: 'v1' }, () => 'x');
  assert.equal(PROFONDEUR_D_ALIAS, 10);
  assert.equal(lire(10), 0.25);
  assert.equal(lire(11), null);
});

test('fractionDeLOpacite borne une FLOAT hors de 0 à 100 quand le catalogue vient de Figma, et la refuse dans un tokens.json versionné', () => {
  const lire = (valeur: number, version?: number) => fractionDeLOpacite({ ...catalogueDe([nombre('a', { x: { valeur } })]), ...(version !== undefined ? { versionDuFormatDeTokens: version } : {}) }, { alias: 'a' }, () => 'x');
  assert.equal(lire(150), 1);
  assert.equal(lire(-5), 0);
  assert.equal(lire(150, 3), null);
  assert.equal(lire(1.5, 3), null);
  assert.equal(lire(0.5, 3), 0.5);
  assert.equal(lire(150, 2), null);
});

test('une variable FLOAT citée seulement par l’opacité d’une couleur composée est visée par cette couleur', () => {
  const opacite = nombre('opacite-forte', { x: { valeur: 70 }, y: { valeur: 70 } });
  const voile = couleur('voile', { a: { valeur: NOIR, opacite: { alias: 'opacite-forte' } }, b: { alias: 'noir', opacite: { alias: 'opacite-forte' } } });
  const catalogue = catalogueDe([noir, opacite, voile]);
  assert.deepEqual(variablesQuiVisent(catalogue, 'opacite-forte').map(({ cle }) => cle), ['voile']);
  assert.deepEqual(variablesQuiVisent(catalogue, 'noir').map(({ cle }) => cle), ['voile']);
});

/** Le verdict de C49 quand Figma rend `opacite` sur le fill du texte lié. */
function verdictAvecOpaciteLue(variables: VariableDuCatalogue[], opacite: number) {
  const lu = releve();
  lu.variants[0].layers[1].texte!.plages[0].peintures[0].opacite = opacite;
  const [mesure] = controlerLAccessibilite(lu, catalogueDe(variables), { niveau: 'AA' }).filter((c) => c.code === 'C49' && c.faits.usage !== 'taille' && !c.limite);
  return mesure ? Number(mesure.faits.rapport) : null;
}

test('l’opacité que Figma rend sur un fill lié est celle de la variable : elle ne se compte qu’une fois (P59 F6)', () => {
  const texte = (a: number, b: number) => couleur('texte', { a: { alias: 'noir', opacite: { fraction: a } }, b: { alias: 'noir', opacite: { fraction: b } } });
  assert.equal(verdictAvecOpaciteLue([noir, texte(0.4, 0.4)], 0.4000000059604645), 2.84);
  // Le layer lu en mode clair (0,4) se mesure aussi en mode sombre (0,5) : 0,4 reste l'opacité de la variable.
  assert.equal(verdictAvecOpaciteLue([noir, texte(0.4, 0.5)], 0.4), verdictAvecOpaciteLue([noir, texte(0.4, 0.5)], 1));
  // Une opacité que la variable n'a dans aucun mode vient du designer : elle se compte.
  assert.equal(verdictAvecOpaciteLue([noir, couleur('texte', { a: { alias: 'noir' }, b: { alias: 'noir' } })], 0.4), 2.84);
});

test('un fill libre transparent garde son dessin avec une variable de même opacité, pas avec une variable opaque', () => {
  const lu = releve();
  const [racine, texte] = lu.variants[0].layers;
  const plage = texte.texte!.plages[0];
  const calque: LayerLu = { ...texte, liaisons: [], texte: { style: null, plages: [{ ...plage, liaisons: [], peintures: [{ ...plage.peintures[0], opacite: 0.8 }] }] } };
  const garde = (alpha: number) => gardeLeDessin(
    catalogueDe([couleur('texte', { a: { valeur: { ...NOIR, a: alpha } }, b: { valeur: { ...NOIR, a: alpha } } })]),
    { variant: { ...lu.variants[0], layers: [racine, calque] }, layer: calque, champ: 'fills', plage: { debut: 0, fin: 5 }, candidat: { cle: 'texte', nom: 'texte', collection: 'cc' } as never },
  );
  assert.equal(garde(0.8), 'garde');
  assert.equal(garde(0.4), 'change');
});
