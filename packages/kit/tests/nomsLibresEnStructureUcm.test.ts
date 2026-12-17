/**
 * P55, lot 3.1 : en structure UCM, un token que la grammaire ne lit pas et dont le dernier segment est un rôle se lit comme en structure
 * libre (`valeursLibres`), par la même fonction. C32 ne le dit plus illisible, C15 juge chaque valeur de variant du nom à n'importe quel
 * rang, C7 compte ses valeurs comme couvertes, C21 le tient pour juste, C25 le propose. Un nom dont le dernier segment n'est pas un rôle
 * reste illisible. Les noms viennent de StressTest et de formes inventées (`Boite/Info/Cadre/Color/Selected/background`).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  controlerMapping, controlerNommage, controlerOublis, proposerLaPropagation, proposerLesCorrections, tokensDuComposant,
  type CatalogueDeReference, type Constat, type LayerLu, type PeintureLue, type ReleveDeComposant, type VariableDuCatalogue, type VariantLu,
} from '../src/controles/index.js';

type Lien = (variant: string) => string | undefined;

const peinture: PeintureLue = { champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r: 0, g: 0, b: 0, a: 1 } };

function jeton(nom: string, alias = 'theme/primary'): VariableDuCatalogue {
  return { cle: nom, nom, collection: 'components', type: 'COLOR', etat: 'presente', valeurs: { m: { alias } } };
}

function catalogue(noms: readonly (string | VariableDuCatalogue)[]): CatalogueDeReference {
  return {
    version: 1, library: null,
    collections: [
      { cle: 'components', nom: 'components', role: 'components', modes: [{ id: 'm', nom: 'Mode 1' }], etat: 'lue' },
      { cle: 'theme', nom: 'theme', role: 'theme', modes: [{ id: 'm', nom: 'Mode 1' }], etat: 'lue' },
    ],
    variables: [
      ...['theme/primary', 'theme/secondary'].map((nom): VariableDuCatalogue => ({ cle: nom, nom, collection: 'theme', type: 'COLOR', etat: 'presente' })),
      ...noms.map((nom) => (typeof nom === 'string' ? jeton(nom) : nom)),
    ],
  };
}

function layer(variant: string, nom: string | undefined): LayerLu {
  return {
    id: `${variant}-fond`, nom: 'Fond', type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 100, hauteur: 40 },
    peintures: [peinture], valeursEnDur: [],
    liaisons: nom === undefined ? [] : [{ champ: 'fills', indice: 0, porteur: `${variant}-fond`, variable: { id: nom, cle: nom, nom, collection: 'components', distante: false } }],
  };
}

/** Un hôte dont chaque variant (`Variant=<valeur>`, `Size=M`) lie le token que `lien` lui donne. */
function releve(hote: string, valeurs: readonly string[], lien: Lien): ReleveDeComposant {
  const variants: VariantLu[] = valeurs.map((valeur) => ({
    id: valeur, nom: `Variant=${valeur}, Size=M`, valeurs: { Variant: valeur, Size: 'M' }, modesEffectifs: {}, layers: [layer(valeur, lien(valeur))],
  }));
  return {
    version: 1, jeu: { cle: hote, id: hote, nom: hote },
    proprietes: [
      { nom: 'Variant', type: 'VARIANT', valeurs: [...valeurs], defaut: valeurs[0] },
      { nom: 'Size', type: 'VARIANT', valeurs: ['M'], defaut: 'M' },
    ],
    variants, lecture: { layersLus: valeurs.length, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  };
}

const motifs = (constats: readonly Constat[]): string[] => constats.filter(({ code, faits }) => code === 'C32' && faits.motif !== 'mot-inconnu').map(({ faits }) => `${String(faits.token)}:${String(faits.motif)}`).sort();

const SELECTED = 'StressTest/Info/Cellule/Color/Selected/background';
const UNSELECTED = 'StressTest/Info/Cellule/Color/Unselected/background';

test('C32 : les deux tokens `Selected` et `Unselected` de StressTest ne sont plus illisibles', () => {
  const r = releve('StressTest', ['Success', 'Warning', 'Info'], (variant) => (variant === 'Info' ? SELECTED : undefined));
  assert.deepEqual(motifs(controlerOublis(r, catalogue([SELECTED, UNSELECTED]))), [`${UNSELECTED}:inutilise`]);
});

test('C32 : un token lu librement et lié nulle part reçoit inutilise, comme un token lu par la grammaire', () => {
  const r = releve('StressTest', ['Success', 'Warning', 'Info'], () => undefined);
  assert.deepEqual(motifs(controlerOublis(r, catalogue([SELECTED, UNSELECTED]))), [`${SELECTED}:inutilise`, `${UNSELECTED}:inutilise`]);
});

test('C32 : un nom dont le dernier segment n’est pas un rôle reste illisible', () => {
  const r = releve('Boite', ['Info', 'Warning'], () => undefined);
  const noms = ['Boite/Info/Cadre/truc', 'Boite/Info/Cadre/Color/Info'];
  assert.deepEqual(motifs(controlerOublis(r, catalogue(noms))), noms.map((nom) => `${nom}:nom-illisible`).sort());
});

test('C32 : un mot libre juste après le segment de famille de tokens reste lu, comme la forme à cinq segments le lisait (StressTest `Color/tile`)', () => {
  const r = releve('Boite', ['Info', 'Warning'], () => undefined);
  const noms = ['Boite/Info/Cadre/Color/truc'];
  assert.deepEqual(motifs(controlerOublis(r, catalogue(noms))), noms.map((nom) => `${nom}:inutilise`).sort());
});

test('C32 : les tailles de StressTest à cinq segments ne sont jamais illisibles, quel que soit leur dernier mot', () => {
  const r = releve('StressTest', ['Success', 'Warning', 'Info'], () => undefined);
  const noms = ['StressTest/Info/ScaleWrap/Size/radius-bottom-right', 'StressTest/Info/TilesGrid/Size/gap-rows', 'StressTest/Info/Cellule/Size/gap-1', 'StressTest/Info/Pastille/Size/padding-2', 'StressTest/Warning/Badge/Size/border'];
  const tailles = noms.map((nom): VariableDuCatalogue => ({ cle: nom, nom, collection: 'components', type: 'FLOAT', etat: 'presente', valeurs: { m: { valeur: 4 } } }));
  assert.deepEqual(motifs(controlerOublis(r, catalogue([...tailles, 'StressTest/Info/TilesGrid/Color/tile']))),
    [...noms, 'StressTest/Info/TilesGrid/Color/tile'].map((nom) => `${nom}:inutilise`).sort());
});

test('une valeur de variant du nom se lit à n’importe quel rang, hors le nom du jeu et le rôle', () => {
  const r = releve('Boite', ['Info', 'Warning'], () => undefined);
  const lus = tokensDuComposant(r, catalogue([
    'Boite/Info/Cadre/Color/Selected/background', 'Boite/Color/Cadre/Selected/Info/background', 'Boite/Color/Cadre/Info/background', 'Boite/Cadre/Color/Info',
  ]));
  assert.deepEqual(lus.map(({ valeursLibres }) => valeursLibres), [
    [{ rang: 1, proprietes: ['Variant'] }],
    [{ rang: 4, proprietes: ['Variant'] }],
    // La grammaire lit ce nom : il garde sa lecture et ne reçoit pas la lecture libre.
    undefined,
    // Le dernier segment n'est pas un rôle : aucune lecture libre.
    undefined,
  ]);
});

const c15 = (r: ReleveDeComposant, c: CatalogueDeReference) => proposerLesCorrections(r, c, controlerMapping(r, c)).filter(({ code }) => code === 'C15' || code === 'C22');

for (const [forme, info, warning] of [
  ['la valeur au deuxième rang', 'Boite/Info/Cadre/Color/Selected/background', 'Boite/Warning/Cadre/Color/Selected/background'],
  ['la valeur au dernier rang avant le rôle', 'Boite/Color/Cadre/Selected/Info/background', 'Boite/Color/Cadre/Selected/Warning/background'],
] as const) {
  test(`C15 : le token d’Info lié dans le variant Warning (${forme}) reçoit une correction vers son token frère`, () => {
    const r = releve('Boite', ['Info', 'Warning'], () => info);
    const constats = c15(r, catalogue([info, warning]));
    assert.deepEqual(constats.map(({ code }) => code), ['C22']);
    assert.deepEqual(constats[0].variants, ['Warning']);
    assert.deepEqual([constats[0].faits.axe, constats[0].faits.valeur, constats[0].faits.segment], ['Variant', 'Warning', 'Info']);
    assert.equal(constats[0].correction?.apres.nom, warning);
  });

  test(`C15 : sans token frère (${forme}), les variants partagent le token et rien n’est signalé`, () => {
    const r = releve('Boite', ['Info', 'Warning'], () => info);
    assert.deepEqual(c15(r, catalogue([info])), []);
  });
}

test('C15 : un token lié au bon variant ne reçoit rien', () => {
  const info = 'Boite/Info/Cadre/Color/Selected/background';
  const warning = 'Boite/Warning/Cadre/Color/Selected/background';
  const r = releve('Boite', ['Info', 'Warning'], (variant) => (variant === 'Info' ? info : warning));
  assert.deepEqual(c15(r, catalogue([info, warning])), []);
});

test('C7 : la valeur que porte un token lu librement est couverte', () => {
  const r = releve('Boite', ['Success', 'Info'], () => undefined);
  const noms = ['Boite/Color/Success/background', 'Boite/Info/Cadre/Color/Selected/background'];
  assert.deepEqual(controlerNommage(r, catalogue(noms)).filter(({ code }) => code === 'C7'), []);
  assert.deepEqual(controlerNommage(r, catalogue([noms[0]])).filter(({ code }) => code === 'C7').map(({ faits }) => faits.valeur), ['Info']);
});

test('C21 : le token d’une valeur lu librement, lié dans son variant, n’est pas l’écart à la majorité', () => {
  const [info, warning, success] = ['Info', 'Warning', 'Success'].map((valeur) => `Boite/${valeur}/Cadre/Color/Selected/background`);
  const autre = 'Boite/Info/Cadre/Color/Autre/background';
  const parVariant = (liens: Record<string, string>) => releve('Boite', ['Info', 'Warning', 'Success'], (variant) => liens[variant]);
  // Warning vise un autre rôle du thème que les deux autres variants : l'écart de fratrie ne vise pas son propre token.
  const juste = catalogue([jeton(info), jeton(warning, 'theme/secondary'), jeton(success)]);
  assert.deepEqual(controlerMapping(parVariant({ Info: info, Warning: warning, Success: success }), juste).filter(({ code }) => code === 'C21'), []);
  // Le même écart sur un token qui écrit la valeur d'un autre variant reste un C21.
  const faux = catalogue([jeton(info), jeton(autre, 'theme/secondary'), jeton(success)]);
  assert.deepEqual(controlerMapping(parVariant({ Info: info, Warning: autre, Success: success }), faux).filter(({ code }) => code === 'C21').map(({ variants }) => variants), [['Warning']]);
});

test('la propagation depuis un variant modèle vise le token frère d’un token lu librement', () => {
  const info = 'Boite/Info/Cadre/Color/Selected/background';
  const warning = 'Boite/Warning/Cadre/Color/Selected/background';
  const r = releve('Boite', ['Info', 'Warning'], (variant) => (variant === 'Info' ? info : undefined));
  const [constat] = proposerLaPropagation(r, catalogue([info, warning]), 'Info');
  assert.equal(constat.correction?.apres.nom, warning);
});

test('C25 : le token de couleur lu librement qui écrit la valeur du variant est un candidat, pas celui d’un autre variant', () => {
  const info = 'Boite/Info/Cadre/Color/Selected/background';
  const warning = 'Boite/Warning/Cadre/Color/Selected/background';
  const r = releve('Boite', ['Info', 'Warning'], () => undefined);
  const c = catalogue([jeton(info), jeton(warning)]);
  const constats = proposerLesCorrections(r, c, []).filter(({ code }) => code === 'C25');
  const candidats = (variant: string) => {
    const { question, correction } = constats.find(({ variants }) => variants[0] === variant) ?? {};
    return correction ? [correction.apres.nom] : (question?.candidats ?? []).map(({ nom }) => nom);
  };
  assert.deepEqual(candidats('Info'), [info]);
  assert.deepEqual(candidats('Warning'), [warning]);
});

test('C29 : le token de taille lu librement que le variant écrit est le token proposé pour une valeur en dur', () => {
  const info = 'Boite/Info/Cadre/Size/gap';
  const warning = 'Boite/Warning/Cadre/Size/gap';
  const taille = (nom: string): VariableDuCatalogue => ({ cle: nom, nom, collection: 'components', type: 'FLOAT', etat: 'presente', valeurs: { m: { valeur: 8 } } });
  const r = releve('Boite', ['Info', 'Warning'], () => undefined);
  for (const variant of r.variants) variant.layers[0].valeursEnDur = [{ champ: 'itemSpacing', valeur: 8 }];
  const c = catalogue([taille(info), taille(warning)]);
  const constats = proposerLesCorrections(r, c, []).filter(({ code }) => code === 'C29');
  const proposes = (variant: string) => constats.find(({ variants }) => variants[0] === variant)?.correction?.apres.nom;
  assert.deepEqual([proposes('Info'), proposes('Warning')], [info, warning]);
});
