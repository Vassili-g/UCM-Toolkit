/** Stabilité octet par octet, avec une date d'export fixée pour isoler le dessin. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { dessinerLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { calqueDe } from '../../plugin-socle/tests/generateur/capacites';
import { exporterLeDocument } from './aides/documentDuBanc';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';

async function serialiser(doc: DocumentGenere): Promise<string> {
  const { contrat } = await exporterLeDocument(doc);
  contrat.meta.exportedAt = '2026-01-01T00:00:00.000Z';
  return JSON.stringify(contrat);
}

test('deux exports successifs rendent les mêmes octets hors date', async () => {
  const doc = dessinerLaboratoire('boite');
  assert.equal(await serialiser(doc), await serialiser(doc));
});

test('inverser les variants ne change pas les octets du contrat', { todo: 'Q3, ordre publié à décider' }, async () => {
  const doc = dessinerLaboratoire('boite');
  const avant = await serialiser(doc);
  calqueDe(doc, doc.selection[0]).children.reverse();
  assert.equal(await serialiser(doc), avant);
});

test('inverser les pages ne change pas le contrat', async () => {
  const doc = dessinerLaboratoire('boite');
  const avant = await serialiser(doc);
  doc.noeuds.find((n) => n.type === 'DOCUMENT')!.children.reverse();
  assert.equal(await serialiser(doc), avant);
});

test('renuméroter les identifiants change les champs Figma exigés par le format', async () => {
  const doc = dessinerLaboratoire('boite');
  const avant = await serialiser(doc);
  const ids = new Map(doc.noeuds.map((n, i) => [n.id, `copie-${i}`]));
  const remplacer = (valeur: any): any => typeof valeur === 'string' ? ids.get(valeur) ?? valeur
    : Array.isArray(valeur) ? valeur.map(remplacer)
    : valeur && typeof valeur === 'object' ? Object.fromEntries(Object.entries(valeur).map(([k, v]) => [k, remplacer(v)])) : valeur;
  const copie = remplacer(doc);
  assert.notEqual(await serialiser(copie), avant);
});

test('une instance étrangère sur la page ne change pas le contrat', async () => {
  const doc = dessinerLaboratoire('boite');
  const avant = await serialiser(doc);
  const page = calqueDe(doc, doc.page);
  page.children.push('etrangere');
  doc.noeuds.push({ id: 'etrangere', type: 'INSTANCE', name: 'Sans rapport', parent: page.id, children: [], props: {}, main: 'cellule-0' });
  assert.equal(await serialiser(doc), avant);
});

test('déplacer une pièce sur une autre page ne change pas le contrat', { todo: 'Q4, règles restées sur la page source' }, async () => {
  const doc = dessinerLaboratoire('boite');
  const avant = await serialiser(doc);
  const piece = calqueDe(doc, 'cellule');
  const parent = calqueDe(doc, piece.parent!);
  parent.children = parent.children.filter((id) => id !== piece.id);
  const racine = doc.noeuds.find((n) => n.type === 'DOCUMENT')!;
  racine.children.push('page-neuve');
  doc.noeuds.push({ id: 'page-neuve', type: 'PAGE', name: 'Autre page', parent: racine.id, children: [piece.id], props: {} });
  piece.parent = 'page-neuve';
  assert.equal(await serialiser(doc), avant);
});

for (const mutation of ['propriété', 'valeur']) {
  test(`renommer une ${mutation} change le contrat`, async () => {
    const doc = dessinerLaboratoire('boite');
    const avant = await serialiser(doc);
    const piece = calqueDe(doc, 'cellule');
    const definitions = piece.props.componentPropertyDefinitions;
    const axe = Object.keys(definitions)[0];
    if (mutation === 'propriété') {
      definitions.Autre = definitions[axe]; delete definitions[axe];
      for (const id of piece.children) {
        const n = calqueDe(doc, id); n.props.variantProperties.Autre = n.props.variantProperties[axe]; delete n.props.variantProperties[axe];
      }
    } else {
      definitions[axe].variantOptions[0] = 'Autre';
      calqueDe(doc, piece.children[0]).props.variantProperties[axe] = 'Autre';
    }
    assert.notEqual(await serialiser(doc), avant);
  });
}
