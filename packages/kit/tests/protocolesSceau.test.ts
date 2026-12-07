/** Le sceau compare le contrat publié et les entrées de sa validation, sans API de chiffrement du sandbox. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import * as protocoles from '../src/protocoles/index.js';
import type { Contract } from '../src/format/types.js';
import type { SceauDeValidation } from '@ucm-kit/core/protocoles';
import { CLES_D_ARCHITECT, ESPACE_ARCHITECT } from '../src/referentiel/produits.js';

const { sha256, empreinteDuContrat, ecrireLeSceau, lireLeSceau, verdictDuSceau } = protocoles;

function contrat(): Contract {
  return {
    name: 'BaliseAction',
    meta: {
      contractVersion: '15.0', exportedAt: '2026-12-07T10:00:00.000Z',
      coverage: { portable: 'complete' }, figma: { fileName: 'Essai', nodeId: '1:2' },
    },
    viewStructures: {}, variantViews: {},
    variants: [{ nodeId: '1:3', view: 'racine', values: { State: 'Default' }, tokens: { background: '{components.balise-action.background}' } }],
    structure: { view: 'racine', variantAxes: ['State'] },
    rendering: { roles: {} },
    pieces: { anneau: { name: '.anneau', nodeId: '1:4', variants: [], structure: { view: 'anneau' } } },
  };
}

const sceau: SceauDeValidation = {
  version: 1, empreinteVersion: 1, moteurVersion: 1,
  date: '2026-12-07T10:00:00.000Z', empreinte: 'a'.repeat(64), ignores: ['C1:a', 'C2:b'],
};
const actuel = { empreinte: sceau.empreinte, ignores: [...sceau.ignores], empreinteVersion: 1, moteurVersion: 1 };

for (const [nom, texte] of [
  ['vide', ''], ['abc', 'abc'], ['1 Mo', 'a'.repeat(1024 * 1024)],
  ['UTF-8', 'Été, cœur, 日本語, 🪷, \ud800, \udc00'],
  ...[55, 56, 63, 64, 65].map(taille => [`bloc ${taille}`, 'a'.repeat(taille)]),
]) {
  test(`SHA-256 pur égal à node:crypto, ${nom}`, () => {
    assert.equal(sha256(texte), createHash('sha256').update(texte, 'utf8').digest('hex'));
  });
}

test('les clés des objets se trient à toute profondeur sans modifier le contrat', () => {
  const premier = contrat();
  const avant = structuredClone(premier);
  function inverser(valeur: unknown): unknown {
    if (Array.isArray(valeur)) return valeur.map(inverser);
    if (valeur !== null && typeof valeur === 'object') {
      return Object.fromEntries(Object.entries(valeur).reverse().map(([cle, contenu]) => [cle, inverser(contenu)]));
    }
    return valeur;
  }
  assert.match(empreinteDuContrat(premier), /^[a-f0-9]{64}$/);
  assert.equal(empreinteDuContrat(premier), empreinteDuContrat(inverser(premier) as Contract));
  assert.deepEqual(premier, avant);
});

test('meta et ses diagnostics ne changent pas l’empreinte', () => {
  const premier = contrat();
  const second = contrat();
  second.meta.exportedAt = '2027-01-01T00:00:00.000Z';
  second.meta.figma.nodeId = '9:9';
  second.meta.coverage.portable = 'partial';
  second.meta.diagnostics = [{ code: 'ESSAI', severity: 'warning', message: 'Essai.' }];
  assert.equal(empreinteDuContrat(premier), empreinteDuContrat(second));
});

for (const [nom, changer] of [
  ['token cité', (c: Contract) => { c.variants[0].tokens!.background = '{components.balise-action.surface}'; }],
  ['variante', (c: Contract) => { c.variants.push({ ...c.variants[0], values: { State: 'Hover' } }); }],
  ['pièce .anneau', (c: Contract) => { c.pieces!.anneau.name = '.anneauActif'; }],
  ['ordre du tableau', (c: Contract) => { c.structure.variantAxes!.reverse(); }],
] as const) {
  test(`changer ${nom} change l’empreinte`, () => {
    const premier = contrat();
    premier.structure.variantAxes = ['State', 'Size'];
    const second = structuredClone(premier);
    changer(second);
    assert.notEqual(empreinteDuContrat(premier), empreinteDuContrat(second));
  });
}

test('les clés de dictionnaire meta et diagnostics restent du contenu publié', () => {
  const premier = contrat();
  premier.variants[0].tokens!.diagnostics = '{components.balise-action.anneau}';
  const second = structuredClone(premier);
  second.variants[0].tokens!.diagnostics = '{components.balise-action.contour}';
  assert.notEqual(empreinteDuContrat(premier), empreinteDuContrat(second));
});

test('écriture puis lecture du sceau avec tri des ignorés sans mutation', () => {
  const entree = { ...sceau, ignores: [...sceau.ignores].reverse() };
  assert.deepEqual(lireLeSceau(ecrireLeSceau(entree)), { etat: 'courant', sceau });
  assert.deepEqual(entree.ignores, ['C2:b', 'C1:a']);
});

for (const [nom, texte, etat] of [
  ['absent', '', 'absent'], ['cassé', '{', 'illisible'], ['tableau', '[]', 'illisible'],
  ['nul', 'null', 'illisible'], ['version manquante', '{}', 'illisible'],
  ['version future', '{"version":2}', 'futur'],
  ['version ancienne', JSON.stringify({ ...sceau, version: 0 }), 'illisible'],
  ['empreinte invalide', JSON.stringify({ ...sceau, empreinte: 'xyz' }), 'illisible'],
  ['date invalide', JSON.stringify({ ...sceau, date: '2026-02-30T00:00:00Z' }), 'illisible'],
  ['date locale', JSON.stringify({ ...sceau, date: '2026-12-07T10:00:00+01:00' }), 'illisible'],
  ['ignorés invalides', JSON.stringify({ ...sceau, ignores: [1] }), 'illisible'],
  ['version projection invalide', JSON.stringify({ ...sceau, empreinteVersion: 1.5 }), 'illisible'],
  ['version moteur invalide', JSON.stringify({ ...sceau, moteurVersion: '1' }), 'illisible'],
] as const) {
  test(`lecture du sceau ${nom}`, () => { assert.equal(lireLeSceau(texte).etat, etat); });
}

for (const etat of ['absent', 'illisible', 'futur'] as const) {
  test(`verdict ${etat}`, () => {
    assert.equal(verdictDuSceau(lireLeSceau(etat === 'absent' ? '' : etat === 'futur' ? '{"version":2}' : '{'), actuel), etat);
  });
}
for (const [nom, changements, attendu] of [
  ['valide', {}, 'valide'],
  ['empreinte', { empreinte: 'b'.repeat(64) }, 'perime-empreinte'],
  ['ignoré ajouté', { ignores: [...sceau.ignores, 'C3:c'] }, 'perime-ignores'],
  ['ignoré retiré', { ignores: [] }, 'perime-ignores'],
  ['ordre des ignorés', { ignores: [...sceau.ignores].reverse() }, 'valide'],
  ['version projection', { empreinteVersion: 2 }, 'perime-version'],
  ['version moteur', { moteurVersion: 2 }, 'perime-version'],
] as const) {
  test(`verdict ${nom}`, () => {
    assert.equal(verdictDuSceau(lireLeSceau(JSON.stringify(sceau)), { ...actuel, ...changements }), attendu);
  });
}

test('le sceau n’expire pas avec le temps', () => {
  assert.equal(verdictDuSceau(lireLeSceau(JSON.stringify({ ...sceau, date: '2000-01-01T00:00:00Z' })), actuel), 'valide');
});

test('écriture refusée au-delà de 100 kB, en octets UTF-8 et avec l’adresse', () => {
  const base = { ...sceau, ignores: [''] };
  const taille = Buffer.byteLength(JSON.stringify(base)) + Buffer.byteLength(`${ESPACE_ARCHITECT}sceau-validation`);
  const plein = { ...base, ignores: ['a'.repeat(100_000 - taille)] };
  assert.doesNotThrow(() => ecrireLeSceau(plein));
  assert.throws(() => ecrireLeSceau({ ...plein, ignores: [`${plein.ignores[0]}a`] }), /100/);
  assert.throws(() => ecrireLeSceau({ ...sceau, ignores: ['é'.repeat(60_000)] }), /100/);
});

test('lecture d’une enveloppe trop grande refusée', () => {
  assert.equal(lireLeSceau(JSON.stringify({ ...sceau, ignores: ['é'.repeat(60_000)] })).etat, 'illisible');
});

test('l’adresse du sceau appartient à Architect', () => {
  assert.equal(CLES_D_ARCHITECT.sceauValidation, 'sceau-validation');
  assert.equal(protocoles.CLE_DU_SCEAU, CLES_D_ARCHITECT.sceauValidation);
});

test('la porte publiée expose les fonctions et la forme du sceau', async () => {
  const publie = await import('@ucm-kit/core/protocoles');
  const lu: ReturnType<typeof publie.lireLeSceau> = publie.lireLeSceau(publie.ecrireLeSceau(sceau));
  assert.equal(publie.verdictDuSceau(lu, actuel), 'valide');
  assert.equal(publie.empreinteDuContrat(contrat()), empreinteDuContrat(contrat()));
  assert.equal(publie.sha256('abc'), sha256('abc'));
});
