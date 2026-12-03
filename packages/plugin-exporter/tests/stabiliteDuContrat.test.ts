/** Stabilité des exports successifs et comparaison du sens quand les variants changent d’ordre. */
import assert from 'node:assert/strict';
import { vueExacteDuVariant } from '@ucm-kit/core/lecteurs/navigateur';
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

function sensDuContrat(contrat: any) {
  const donnee = ({ view, sample, pieces, ...reste }: any, entree: any): any => ({
    ...reste,
    ...(view ? { vue: vueExacteDuVariant(entree, { view }) } : {}),
    ...(sample ? { echantillon: contrat.samples[sample] } : {}),
    ...(pieces ? { pieces: pieces.map((renvoi: any) => donnee(renvoi, contrat)) } : {}),
  });
  const proprietaire = (entree: any) => ({
    props: entree.props,
    variantAxes: entree.structure?.variantAxes,
    variants: Object.fromEntries(entree.variants.map((variant: any) => [
      variant.nodeId, donnee(variant, entree),
    ])),
  });
  return {
    ...proprietaire(contrat),
    pieces: Object.fromEntries(Object.entries(contrat.pieces ?? {}).map(([cle, entree]: any) => [cle, proprietaire({ ...contrat, ...entree })])),
    codes: (contrat.meta.diagnostics ?? []).map(({ code }: any) => code).sort(),
  };
}

for (const dessin of ['boite', 'deux-expositions'] as const) {
  test(`inverser les variants garde le sens du contrat de ${dessin}`, async () => {
    const doc = dessinerLaboratoire(dessin);
    const avant = (await exporterLeDocument(doc)).contrat;
    if (dessin === 'deux-expositions') assert.ok(Object.values(avant.props).filter((prop: any) => prop.source).length >= 2);
    for (const noeud of doc.noeuds) if (noeud.type === 'COMPONENT_SET') noeud.children.reverse();
    const apres = (await exporterLeDocument(doc)).contrat;
    assert.deepEqual(sensDuContrat(apres), sensDuContrat(avant));
  });
}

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

test('déplacer une pièce seule demande de rapprocher ses règles', async () => {
  const doc = dessinerLaboratoire('boite');
  const avant = await serialiser(doc);
  const piece = calqueDe(doc, 'cellule');
  const parent = calqueDe(doc, piece.parent!);
  parent.children = parent.children.filter((id) => id !== piece.id);
  const racine = doc.noeuds.find((n) => n.type === 'DOCUMENT')!;
  racine.children.push('page-neuve');
  doc.noeuds.push({ id: 'page-neuve', type: 'PAGE', name: 'Autre page', parent: racine.id, children: [piece.id], props: {} });
  piece.parent = 'page-neuve';
  const { contrat, sortie } = await exporterLeDocument(doc);
  assert.ok(sortie.warnings.some((message) => message.includes("Si ses règles sont déjà écrites sur une autre page, déplacez-les à côté du composant.")));
  assert.deepEqual(contrat.meta.coverage, JSON.parse(avant).meta.coverage);
  assert.equal(contrat.pieces.Cellule.intent, undefined);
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
