/** C96 juge les liaisons périmées sur des styles et des catalogues inventés. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLesStyles, type CatalogueDeReference, type LiaisonDeStyle, type StyleDeTexteLu, type StyleLocalLu, type VariableDuCatalogue } from '../src/controles/index.js';

const nom = 'typography/label/large/font-size';
const liee = (plus: Partial<NonNullable<LiaisonDeStyle['variable']>> = {}): LiaisonDeStyle['variable'] => ({
  id: 'ancienne-id', cle: 'ancienne-cle', nom: 'typography/label/large/fontsize', collection: 'typography', type: 'FLOAT', distante: true, ...plus,
});
const texte = (variable = liee()): StyleDeTexteLu => ({ sorte: 'texte', id: 'S:1', nom: 'Libelle/Grand', taille: 24, liees: ['fontSize'], liaisons: [{ champ: 'fontSize', variable }] });
const locale = (plus: Partial<VariableDuCatalogue> = {}): VariableDuCatalogue => ({ cle: 'locale', nom, collection: 'typo', type: 'FLOAT', etat: 'presente', valeurs: { defaut: { valeur: 24 }, autre: { valeur: 30 } }, ...plus });
const catalogue = (variables = [locale()]): CatalogueDeReference => ({ version: 1, library: null, collections: [
  { cle: 'typo', nom: 'typography', role: 'typography', etat: 'lue', modeParDefaut: 'defaut', modes: [{ id: 'autre', nom: 'Autre' }, { id: 'defaut', nom: 'Défaut' }] },
  { cle: 'bis', nom: 'Typography', role: 'typography', etat: 'lue', modes: [{ id: 'defaut', nom: 'Défaut' }] },
], variables });
const juger = (styles: StyleLocalLu[] = [texte()], cat: CatalogueDeReference | null = catalogue(), architecture: 'ucm' | 'libre' = 'ucm') =>
  controlerLesStyles({ styles, catalogue: cat, architecture }).filter(({ code }) => code === 'C96');

test('une taille distante retrouve le seul nom lu local de même valeur dans le mode par défaut', () => {
  const [c, ...autres] = juger();
  assert.equal(autres.length, 0);
  assert.equal(c?.id, 'C96:S:1:fontSize');
  assert.deepEqual(c?.variants, []);
  assert.deepEqual(c?.layers, []);
  assert.equal(c?.famille, 'tokens');
  assert.equal(c?.type, 'corriger');
  assert.equal(c?.faits.genre, 'style-lie-a-une-variable-perimee');
  assert.equal(c?.faits.valeurs, 'egales');
  assert.deepEqual(c?.correction, { id: c.id, sorte: 'liaison', cible: { style: 'S:1', champ: 'fontSize' }, avant: liee()!.nom,
    apres: { cle: 'locale', nom, collection: 'typography' }, aRelire: { regle: 'C96', avant: 'ancienne-id' } });
});

test('une valeur différente garde la correction et montre les deux valeurs', () => {
  const [c] = juger([texte()], catalogue([locale({ valeurs: { defaut: { valeur: 28 } } })]));
  assert.ok(c?.correction);
  assert.equal(c.faits.valeurs, 'differentes');
  assert.equal(c.faits.avant, '24px');
  assert.equal(c.faits.apres, '28px');
});

test('deux noms lus locaux rendent deux candidats sans correction', () => {
  const [c] = juger([texte()], catalogue([locale(), locale({ cle: 'seconde', collection: 'bis' })]));
  assert.equal(c?.faits.candidats, 2);
  assert.equal(c?.faits.cles, 'locale\nseconde');
  assert.equal(c?.correction, undefined);
});

for (const plus of [{ nom: 'autre' }, { collection: 'bis-inconnu' }, { type: 'STRING' as const }, { distante: true as const }]) {
  test(`un candidat incompatible ${JSON.stringify(plus)} ne corrige rien`, () => {
    // Le témoin garde une collection locale `typography` : la liaison distante reste jugée.
    const [c] = juger([texte()], catalogue([locale(plus), locale({ cle: 'temoin', nom: 'typography/body/medium/font-size' })]));
    assert.equal(c?.faits.candidats, 0);
    assert.equal(c?.faits.variable, liee()!.nom);
    assert.equal(c?.correction, undefined);
  });
}

test('une liaison illisible rend un constat sans nom de variable', () => {
  const [c] = juger([texte(null)]);
  assert.equal(c?.faits.candidats, 0);
  assert.equal(c?.faits.variable, undefined);
  assert.equal(c?.correction, undefined);
});

test('une liaison locale du catalogue ne rend aucun C96 même si sa clé diffère de son identifiant', () => {
  assert.deepEqual(juger([texte(liee({ id: 'id-local', cle: 'locale', distante: false }))]), []);
});

test('une variable non distante absente du catalogue reste jugée', () => {
  assert.ok(juger([texte(liee({ distante: false }))])[0]?.correction);
});

test('sans catalogue, seule la liaison illisible se juge', () => {
  assert.deepEqual(juger([texte()], null), []);
  const [c] = juger([texte(null)], null);
  assert.equal(c?.faits.candidats, 0);
  assert.equal(c?.correction, undefined);
});

test("une liaison distante d'un fichier consommateur, sans collection locale de ce nom, ne rend aucun C96", () => {
  assert.deepEqual(juger([texte(liee({ collection: 'Library typography' }))]), []);
  assert.deepEqual(juger([texte(liee({ collection: 'Typo' }))], catalogue([])), []);
});

test('la couleur distante de la deuxième ombre cible son rang dans le style', () => {
  const ombre: StyleLocalLu = { sorte: 'ombre', id: 'S:2', nom: 'Ombre/Douce', effets: [
    { type: 'LAYER_BLUR', liees: [] },
    { type: 'DROP_SHADOW', couleur: { r: 0, g: 0, b: 0 }, liees: ['color'], liaisons: [{ champ: 'color', variable: liee({ nom: 'elevation/shadow/color', collection: 'typography', type: 'COLOR' }) }] },
  ] };
  const [c] = juger([ombre], catalogue([locale({ nom: 'elevation/shadow/color', type: 'COLOR', valeurs: { defaut: { valeur: { r: 0, g: 0, b: 0 } } } })]));
  assert.equal(c?.id, 'C96:S:2:color:2');
  assert.equal(c?.faits.effet, 2);
  assert.deepEqual(c?.correction?.cible, { style: 'S:2', champ: 'color', indice: 2 });
  assert.equal(c?.faits.valeurs, 'egales');
});

test('la structure libre compare les noms littéraux', () => {
  assert.equal(juger([texte()], catalogue(), 'libre')[0]?.faits.candidats, 0);
  assert.ok(juger([texte()], catalogue([locale({ nom: liee()!.nom })]), 'libre')[0]?.correction);
});

test('sans liaisons le C95 reste identique', () => {
  const { liaisons: _liaisons, ...style } = texte();
  assert.deepEqual(juger([style]), []);
  const constats = controlerLesStyles({ styles: [{ ...style, liees: [] }], catalogue: catalogue(), architecture: 'ucm' });
  assert.equal(constats.length, 1);
  assert.equal(constats[0].code, 'C95');
  assert.equal(constats[0].champsDeStyle?.[0].candidats.length, 1);
});

test('un candidat illisible corrige avec des valeurs différentes', () => {
  const [c] = juger([texte()], catalogue([locale({ valeurs: undefined })]));
  assert.ok(c?.correction);
  assert.equal(c.faits.valeurs, 'differentes');
});

test('une valeur nulle liée reste comparable même si C95 la juge neutre', () => {
  const [c] = juger([{ ...texte(), taille: 0 }], catalogue([locale({ valeurs: { defaut: { valeur: 0 } } })]));
  assert.equal(c?.faits.valeurs, 'egales');
});

test('un alias local se compare dans le mode par défaut de sa collection', () => {
  const [c] = juger([texte()], catalogue([locale({ valeurs: { defaut: { alias: 'source' } } }), locale({ cle: 'source', nom: 'autre', valeurs: { defaut: { valeur: 24 } } })]));
  assert.equal(c?.faits.valeurs, 'egales');
});

test('une égalité dans un autre mode ne vaut pas une égalité dans le mode par défaut', () => {
  const [c] = juger([texte()], catalogue([locale({ valeurs: { defaut: { valeur: 28 }, autre: { valeur: 24 } } })]));
  assert.equal(c?.faits.valeurs, 'differentes');
});

test('une famille de police compare une variable STRING', () => {
  const style: StyleDeTexteLu = { ...texte(), taille: undefined, famille: 'Police Exemple', liees: ['fontFamily'], liaisons: [{ champ: 'fontFamily', variable: liee({ type: 'STRING' }) }] };
  const [c] = juger([style], catalogue([locale({ type: 'STRING', valeurs: { defaut: { valeur: 'Police Exemple' } } })]));
  assert.equal(c?.faits.valeurs, 'egales');
  assert.equal(c?.faits.apres, 'Police Exemple');
});

test('une graisse numérique reprend la comparaison du poids de C95', () => {
  const style: StyleDeTexteLu = { ...texte(), taille: undefined, graisse: 'Bold', liees: ['fontWeight'], liaisons: [{ champ: 'fontWeight', variable: liee() }] };
  const [c] = juger([style], catalogue([locale({ valeurs: { defaut: { valeur: 700 } } })]));
  assert.equal(c?.faits.valeurs, 'egales');
  assert.equal(c?.faits.apres, '700');
});

test('les C95 précèdent les C96 dans l’ordre des styles', () => {
  const styles = [{ ...texte(), liees: [] }, { ...texte(), id: 'S:suivant', liees: [] }];
  const constats = controlerLesStyles({ styles, catalogue: catalogue(), architecture: 'ucm' });
  assert.deepEqual(constats.map(({ id }) => id), ['C95:S:1', 'C95:S:suivant', 'C96:S:1:fontSize', 'C96:S:suivant:fontSize']);
});
