/**
 * Le coût des lectures d'un composant suit sa taille : une entrée dix fois plus grande coûte dix fois plus, pas cent fois.
 * Les tests comptent des lectures, jamais un temps.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { gridItemProperties } from '../src/composant/contract/flexLayout';
import { pertesDuContrat } from '../src/composant/contract/pertesDesPieces';
import { dansUnePorteeDAnalyse, memoriserLeParcoursFiltre, memoriserLesChemins, parcoursFiltreMemorise } from '../src/composant/contract/porteeDAnalyse';
import { destinationsDisparues } from '../src/composant/contract/unsupportedProperties';

/** Une grille de `nombre` enfants d'une cellule, dont chaque lecture d'un champ de grille se compte. */
function grille(nombre: number) {
  const lectures = { total: 0 };
  const parent: Record<string, unknown> = { id: 'grille', type: 'FRAME', layoutMode: 'GRID', gridItemsPositioning: 'ROW_AUTO_FLOW' };
  const enfants = Array.from({ length: nombre }, (_, rang) => {
    const enfant = { id: `e${rang}`, type: 'FRAME', parent };
    for (const [champ, valeur] of [['gridColumnSpan', 1], ['gridRowSpan', 1], ['gridColumnAnchorIndex', rang], ['gridRowAnchorIndex', 0], ['gridChildHorizontalAlign', 'AUTO'], ['gridChildVerticalAlign', 'AUTO']] as const) {
      Object.defineProperty(enfant, champ, { get() { lectures.total += 1; return valeur; } });
    }
    return enfant as unknown as SceneNode;
  });
  parent.children = enfants;
  return { parent: parent as unknown as SceneNode, enfants, lectures };
}

test('chaque enfant d’une grille se lit une fois, quel que soit le nombre de ses frères', async () => {
  const lire = async (nombre: number): Promise<number> => {
    const { parent, enfants, lectures } = grille(nombre);
    await dansUnePorteeDAnalyse({}, async () => { for (const enfant of enfants) assert.deepEqual(gridItemProperties(parent, enfant), {}); });
    return lectures.total;
  };
  const [petite, grande] = [await lire(10), await lire(100)];
  assert.equal(grande, petite * 10);
});

/** Un propriétaire de `variantes` variantes, dont chaque message cite un calque par variante ; les lectures des tables se comptent. */
function pertesDe(variantes: number, cle?: string) {
  const lectures = { total: 0 };
  class TableComptee extends Map<string, string[]> {
    override get(id: string) { lectures.total += 1; return super.get(id); }
    override *[Symbol.iterator](): MapIterator<[string, string[]]> { for (const entree of super.entries()) { lectures.total += 1; yield entree; } }
  }
  const messages = Array.from({ length: 5 }, (_, rang) => `message ${rang}`);
  const cheminsParVariant = new Map<object, Map<string, string[]>>();
  const variants = Array.from({ length: variantes }, (_, rang) => {
    const component = { id: `${rang}:0` };
    const table = new TableComptee();
    for (let calque = 1; calque <= 8; calque += 1) table.set(`${rang}:${calque}`, [`s${calque}`]);
    cheminsParVariant.set(component, table);
    return { component };
  });
  const analyse = {
    warnings: messages, projectionWarnings: new Set(messages),
    parties: new Map(messages.map((message) => [message, { famille: 'variables', titre: message, propriete: 'opacity' }])),
    localisations: new Map(messages.map((message, rang) => [message, variants.map((_, variante) => `${variante}:${rang + 1}`)])),
    pourLaPublication: { matrix: { variants }, extracted: { cheminsParVariant, vuesParVariant: new Map() }, composed: {}, renvoisDesPieces: new Map(), mainByInstanceId: new Map() },
  };
  const catalogue = { variants: variants.map(({ component }) => ({ nodeId: component.id, view: 'vue' })), props: {} };
  const contrat = {
    meta: { contractVersion: '15.0' }, variants: cle ? [] : catalogue.variants, pieces: cle ? { [cle]: catalogue } : {},
    variantViews: { vue: { structure: 'st' } }, viewStructures: { st: { children: Array.from({ length: 8 }, (_, rang) => ({ slot: `s${rang + 1}` })) } },
  };
  const resultat = pertesDuContrat({ contrat, proprietaires: [{ ...(cle ? { cle } : {}), analyse, conflitsDeRole: [] }], tokensDApercu: new Map(), apercusEnDur: new Set() } as never);
  return { resultat, lectures: lectures.total };
}

for (const cle of [undefined, 'P']) {
  test(`les pertes ${cle ? 'd’une pièce' : 'de l’hôte'} lisent chaque calque autant de fois, avec 20 ou 200 variantes`, () => {
    const [petit, grand] = [pertesDe(20, cle), pertesDe(200, cle)];
    assert.equal(grand.resultat.diagnostics.length, 5);
    assert.equal(grand.lectures, petit.lectures * 10);
    if (cle) assert.deepEqual(petit.resultat.points[0].layers, Array.from({ length: 20 }, (_, rang) => `${rang}:1`));
  });
}

test('un calque sans interaction ne lit pas les variantes de son jeu', async () => {
  let lectures = 0;
  const jeu = { type: 'COMPONENT_SET', id: 'jeu', get children() { lectures += 1; return []; } };
  const calque = { id: 'fond', type: 'FRAME', parent: { id: 'v', type: 'COMPONENT', parent: jeu }, reactions: [] };
  assert.equal((await destinationsDisparues(calque as unknown as SceneNode)).size, 0);
  assert.equal(lectures, 0);
});

test('les racines rangées sous le même relevé partagent une seule copie, refaite quand il grandit', async () => {
  let copies = 0;
  class ReleveCompte extends Map<string, object> {
    override [Symbol.iterator]() { copies += 1; return super[Symbol.iterator](); }
  }
  const releve = new ReleveCompte();
  releve.set('instance', {});
  const racine = (id: string) => ({ id }) as unknown as SceneNode;
  await dansUnePorteeDAnalyse({}, async () => {
    for (let rang = 0; rang < 20; rang += 1) {
      memoriserLeParcoursFiltre(racine(`v${rang}`), releve, rang);
      memoriserLesChemins(racine(`v${rang}`), new Set(), releve, rang);
    }
    assert.equal(copies, 1);
    assert.equal(parcoursFiltreMemorise(racine('v7'), releve), 7);
    releve.set('autre', {});
    assert.equal(parcoursFiltreMemorise(racine('v7'), releve), undefined, 'un relevé qui a grandi ne reprend pas l’ancien parcours');
    memoriserLeParcoursFiltre(racine('v7'), releve, 'nouveau');
    assert.equal(copies, 2);
    assert.equal(parcoursFiltreMemorise(racine('v7'), releve), 'nouveau');
  });
});
