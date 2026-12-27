/**
 * Un texte retouché à la main dans un composant posé perd son style de texte, donc ses tokens. L'hôte le dit : ni le contrat de l'hôte ni
 * celui du composant posé ne portent la nouvelle typographie (constat noms-et-protocoles-013 de l'audit).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { constatsGardablesDuMoteur } from 'ucm-plugin-socle/src/composant/contract/cleDUnConstatDuMoteur';
import { retouchesDuTexte } from 'ucm-plugin-socle/src/composant/contract/extractVariantTypography';
import { analyserLeDessin } from '../../plugin-socle/tests/generateur/analyse';
import { calqueDe, idDeCopie } from '../../plugin-socle/tests/generateur/capacites';
import { dessinerLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { exporterLeDocument } from './aides/documentDuBanc';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Retouche = (texte: any, maitre: any) => void;

/** `Cellule`, avec ses règles : une dépendance qui a son contrat, et non une pièce interne. */
function dessin(retouche?: Retouche): any {
  const doc: any = dessinerLaboratoire('effacement');
  for (const noeud of doc.noeuds) {
    if (noeud.name === '.Cellule') noeud.name = 'Cellule';
    if (typeof noeud.props?.characters === 'string') noeud.props.characters = noeud.props.characters.split('.Cellule').join('Cellule');
  }
  retouche?.(calqueDe(doc, idDeCopie('pose', 'texte-0')).props, calqueDe(doc, 'texte-0').props);
  return doc;
}

const DU_TEXTE = /(style de texte a été (?:retiré|remplacé)|réglage a été modifié) dans le composant référencé/;

async function constats(retouche?: Retouche): Promise<{ publies: string[]; dArchitect: string[] }> {
  const { contrat } = await exporterLeDocument(dessin(retouche)) as any;
  assert.equal(contrat.pieces, undefined, 'témoin : Cellule est une dépendance, non une pièce');
  const publies = (contrat.meta.diagnostics ?? []).map((d: any) => d.message).filter((m: string) => DU_TEXTE.test(m));
  let dArchitect: string[] = [];
  await analyserLeDessin(dessin(retouche), async ({ interne }: any) => {
    const { points, pertes } = constatsGardablesDuMoteur(interne);
    dArchitect = [...points, ...pertes].map(({ phrase }: any) => phrase).filter((m: string) => DU_TEXTE.test(m));
  });
  return { publies, dArchitect };
}

const detacher = (props: any): void => {
  props.fontSize = 21; props.textStyleId = '';
  for (const plage of props.segments ?? []) { plage.fontSize = 21; plage.textStyleId = ''; }
};

test('un texte qui garde le style du composant posé ne reçoit aucun constat', async () => {
  assert.deepEqual(await constats(), { publies: [], dArchitect: [] });
});

test('une taille changée à la main dans le composant posé est signalée par l\'Exporter et par Architect', async () => {
  const attendu = ['Layer « Texte » : son style de texte a été retiré dans le composant référencé « Cellule ». Le développeur rendra ce texte avec son style de texte d’origine. Rétablissez le style de texte du composant principal, puis réexportez.'];
  assert.deepEqual(await constats(detacher), { publies: attendu, dArchitect: attendu });
});

test('un autre style de texte appliqué dans le composant posé est signalé par l\'Exporter et par Architect', async () => {
  const attendu = ['Layer « Texte » : son style de texte a été remplacé dans le composant référencé « Cellule ». Le développeur rendra ce texte avec son style de texte d’origine. Rétablissez le style de texte du composant principal, puis réexportez.'];
  const remplacer = (props: any): void => {
    props.textStyleId = 'S:autre';
    for (const plage of props.segments ?? []) plage.textStyleId = 'S:autre';
  };
  assert.deepEqual(await constats(remplacer), { publies: attendu, dArchitect: attendu });
});

test('un texte à deux styles se dit remplacé, et retiré dès qu\'une plage n\'a plus de style', () => {
  const texte = (textStyleId: unknown, plages: readonly string[]): any => ({
    type: 'TEXT', id: 't', textStyleId, getStyledTextSegments: () => plages.map((id) => ({ textStyleId: id })),
  });
  const maitre = texte('S:corps', ['S:corps']);
  const melange = Symbol('figma.mixed');
  assert.deepEqual(retouchesDuTexte(texte(melange, ['S:corps', 'S:autre']), maitre), ['autre-style']);
  assert.deepEqual(retouchesDuTexte(texte(melange, ['S:corps', '']), maitre), ['style']);
});

test('un réglage changé sous le même style est signalé avec son nom', async () => {
  const { publies } = await constats((props) => { props.textDecoration = 'UNDERLINE'; });
  assert.equal(publies.length, 1);
  assert.match(publies[0], /^Layer « Texte », decoration : ce réglage a été modifié dans le composant référencé « Cellule »/);
});

test('un mot mis en gras sous le même style est signalé', async () => {
  const { publies } = await constats((props) => { for (const plage of props.segments) plage.textStyleOverrides = [{ type: 'SEMANTIC_WEIGHT' }]; });
  assert.equal(publies.length, 1);
  assert.match(publies[0], /^Layer « Texte », font weight : ce réglage a été modifié/);
});

test('un texte déjà sans style dans le composant posé se dit chez son propriétaire, pas chez l\'hôte', async () => {
  assert.deepEqual((await constats((props, maitre) => { detacher(props); detacher(maitre); })).publies, []);
});
