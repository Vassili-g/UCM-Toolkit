/** L'empreinte du composant normalise une projection écrite à la main, puis la hache : chaque règle de normalisation a son test. */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CHAMPS_DE_MISE_EN_PAGE_HACHES, VERSION_DE_L_EMPREINTE, arrondirLeNombre, empreinteDuComposant, familleDeCalque, projectionCanoniqueDuComposant,
  type CalqueProjete, type ProjectionDuComposant,
} from '../src/protocoles/index.js';

const fond = (r: number, variable?: string): CalqueProjete['fills'] => [{
  type: 'SOLID', color: { r, g: 0.5, b: 0.25 }, ...(variable ? { variables: { color: variable } } : {}),
}];

function balise(surcharge: Partial<CalqueProjete> = {}, champs: CalqueProjete['champs'] = {}): ProjectionDuComposant {
  return {
    jeu: {
      nom: 'BaliseAction',
      proprietes: { 'Libellé#12:3': { type: 'TEXT', defaultValue: 'Valider' }, State: { type: 'VARIANT', defaultValue: 'Default', variantOptions: ['Default', 'Hover'] } },
      varianteParDefaut: 'State=Default',
    },
    variantes: [{
      type: 'COMPONENT', nom: 'State=Default', champs: { paddingLeft: 12, itemSpacing: 8, ...champs }, fills: fond(0.2, 'VariableID:1/2'),
      enfants: [
        { type: 'TEXT', nom: 'Libellé', champs: { characters: 'Valider', fontSize: 14 }, references: { characters: 'Libellé#12:3' } },
      ],
      ...surcharge,
    }],
  };
}

test('la version de l’empreinte est celle de l’empreinte du composant', () => {
  assert.equal(VERSION_DE_L_EMPREINTE, 3);
});

test('une valeur à 1296.999755859375 et la même à 1297 donnent la même empreinte', () => {
  assert.equal(arrondirLeNombre(1296.999755859375), 1297);
  assert.equal(empreinteDuComposant(balise({}, { width: 1296.999755859375 })), empreinteDuComposant(balise({}, { width: 1297 })));
  assert.notEqual(empreinteDuComposant(balise({}, { width: 1297 })), empreinteDuComposant(balise({}, { width: 1297.5 })));
});

test('l’ordre des clés ne change rien, l’ordre des enfants et des variantes compte', () => {
  const projection = balise();
  const inverse = JSON.parse(JSON.stringify(projection), (_cle, valeur) => (valeur && typeof valeur === 'object' && !Array.isArray(valeur)
    ? Object.fromEntries(Object.entries(valeur).reverse()) : valeur));
  assert.equal(empreinteDuComposant(inverse), empreinteDuComposant(projection));

  const deuxEnfants = balise({ enfants: [
    { type: 'TEXT', nom: 'A', champs: {} }, { type: 'TEXT', nom: 'B', champs: {} },
  ] });
  const renverse = balise({ enfants: [
    { type: 'TEXT', nom: 'B', champs: {} }, { type: 'TEXT', nom: 'A', champs: {} },
  ] });
  assert.notEqual(empreinteDuComposant(deuxEnfants), empreinteDuComposant(renverse));

  const [premiere] = balise().variantes;
  const autre = { ...premiere, nom: 'State=Hover' };
  assert.notEqual(
    empreinteDuComposant({ variantes: [premiere, autre] }), empreinteDuComposant({ variantes: [autre, premiere] }),
  );
});

test('une couleur qui bouge d’un cran sur 255 change l’empreinte, un écart sous un demi-cran non', () => {
  const sans = (r: number): ProjectionDuComposant => balise({ fills: [{ type: 'SOLID', color: { r, g: 0.5, b: 0.25 } }] });
  assert.notEqual(empreinteDuComposant(sans(100 / 255)), empreinteDuComposant(sans(101 / 255)));
  assert.equal(empreinteDuComposant(sans(100 / 255)), empreinteDuComposant(sans(100 / 255 + 0.0005)));
});

test('une liaison garde la même empreinte quand la valeur de repli change, et change avec l’identifiant', () => {
  assert.equal(empreinteDuComposant(balise({ fills: fond(0.2, 'VariableID:1/2') })), empreinteDuComposant(balise({ fills: fond(0.9, 'VariableID:1/2') })));
  assert.notEqual(empreinteDuComposant(balise({ fills: fond(0.2, 'VariableID:1/2') })), empreinteDuComposant(balise({ fills: fond(0.2, 'VariableID:1/3') })));
  assert.notEqual(empreinteDuComposant(balise({ fills: fond(0.2, 'VariableID:1/2') })), empreinteDuComposant(balise({ fills: fond(0.2) })));
});

test('un scalaire lié sort de l’empreinte, qu’il soit lié ou non à une autre valeur', () => {
  const lie = (valeur: number): ProjectionDuComposant => balise({ variables: { paddingLeft: 'VariableID:1/9' } }, { paddingLeft: valeur });
  assert.equal(empreinteDuComposant(lie(12)), empreinteDuComposant(lie(40)));
  assert.notEqual(empreinteDuComposant(lie(12)), empreinteDuComposant(balise({}, { paddingLeft: 12 })));
});

test('une liste liée garde la valeur de son champ : seule une valeur scalaire sort', () => {
  const effets = (rayon: number): ProjectionDuComposant => balise({
    variables: { effects: ['VariableID:1/5'] }, champs: { effects: [{ type: 'DROP_SHADOW', radius: rayon }] },
  });
  assert.notEqual(empreinteDuComposant(effets(4)), empreinteDuComposant(effets(8)));
});

test('la valeur liée d’un effet sort, son identifiant entre', () => {
  const effet = (rayon: number, variable: string): ProjectionDuComposant => balise({
    champs: { effects: [{ type: 'DROP_SHADOW', radius: rayon, variables: { radius: variable } }] },
  });
  assert.equal(empreinteDuComposant(effet(4, 'VariableID:1/5')), empreinteDuComposant(effet(8, 'VariableID:1/5')));
  assert.notEqual(empreinteDuComposant(effet(4, 'VariableID:1/5')), empreinteDuComposant(effet(4, 'VariableID:1/6')));
});

test('le suffixe # des noms de propriétés de composant ne compte pas', () => {
  const avec = (suffixe: string): ProjectionDuComposant => ({
    jeu: { nom: 'BaliseAction', proprietes: { [`Libellé${suffixe}`]: { type: 'TEXT', defaultValue: 'Valider' } } },
    variantes: [{
      type: 'COMPONENT', nom: 'State=Default', champs: {},
      enfants: [{ type: 'TEXT', nom: 'Libellé', champs: {}, references: { characters: `Libellé${suffixe}` }, variables: { componentProperties: { [`Libellé${suffixe}`]: 'VariableID:1/1' } } }, {
        type: 'INSTANCE', nom: 'Icône', champs: {},
        instance: { principal: 'abc', proprietes: { [`Visible${suffixe}`]: { type: 'BOOLEAN', value: true } }, surcharges: [] },
      }],
    }],
  });
  assert.equal(empreinteDuComposant(avec('#12:3')), empreinteDuComposant(avec('#99:0')));
  assert.equal(empreinteDuComposant(avec('#12:3')), empreinteDuComposant(avec('')));
  const renomme = JSON.parse(JSON.stringify(avec('#12:3')).split('Libellé').join('Texte'));
  assert.notEqual(empreinteDuComposant(avec('#12:3')), empreinteDuComposant(renomme));
});

test('un texte qui contient un suffixe # reste tel quel', () => {
  const texte = (valeur: string): ProjectionDuComposant => balise({ enfants: [{ type: 'TEXT', nom: 'Libellé', champs: { characters: valeur } }] });
  assert.notEqual(empreinteDuComposant(texte('Ticket #12:3')), empreinteDuComposant(texte('Ticket ')));
});

test('les données d’un tracé s’arrondissent comme les nombres', () => {
  const trace = (donnees: string): ProjectionDuComposant => balise({ enfants: [{ type: 'VECTOR', nom: 'Coche', champs: { vectorPaths: [{ windingRule: 'NONZERO', donnees }] } }] });
  assert.equal(empreinteDuComposant(trace('M 0 0 L 12.000001 4.999999')), empreinteDuComposant(trace('M 0 0 L 12 5')));
  assert.notEqual(empreinteDuComposant(trace('M 0 0 L 12 5')), empreinteDuComposant(trace('M 0 0 L 12 6')));
});

test('un état mixte ou illisible se hache, et diffère d’une valeur', () => {
  const champ = (valeur: unknown): ProjectionDuComposant => balise({ champs: { cornerRadius: valeur as number } });
  assert.notEqual(empreinteDuComposant(champ({ mixte: true })), empreinteDuComposant(champ({ illisible: true })));
  assert.notEqual(empreinteDuComposant(champ({ mixte: true })), empreinteDuComposant(champ(4)));
});

test('la projection canonique est un texte qui ne dépend pas de l’ordre des clés et ne change pas la projection', () => {
  const projection = balise();
  const avant = structuredClone(projection);
  assert.equal(typeof projectionCanoniqueDuComposant(projection), 'string');
  assert.deepEqual(projection, avant);
  assert.match(empreinteDuComposant(projection), /^[a-f0-9]{64}$/);
});

test('les familles de calques', () => {
  assert.equal(familleDeCalque('INSTANCE'), 'instance');
  assert.equal(familleDeCalque('TEXT'), 'texte');
  assert.equal(familleDeCalque('__proto__'), 'autre');
  assert.equal(CHAMPS_DE_MISE_EN_PAGE_HACHES.length, 20);
});

test('le décalage lié d’une ombre se hache par sa variable, et le décalage libre par sa valeur', () => {
  const ombre = (x: number, y: number, variables: Record<string, string>) => empreinteDuComposant(balise({}, { effects: [{ type: 'DROP_SHADOW', radius: 4, offset: { x, y }, variables }] }));
  const xLie = { offsetX: 'VariableID:1/5' };
  assert.equal(ombre(2, 2, xLie), ombre(8, 2, xLie));
  assert.notEqual(ombre(2, 2, xLie), ombre(2, 8, xLie));
  assert.equal(ombre(2, 2, { offsetY: 'VariableID:1/5' }), ombre(2, 8, { offsetY: 'VariableID:1/5' }));
  assert.notEqual(ombre(2, 2, xLie), ombre(2, 2, { offsetX: 'VariableID:1/7' }));
});
