/**
 * Les valeurs préférées d'un échange ou d'un slot (§1, forme 15.1) : le contrat ne publie que celles qu'il nomme et dit combien
 * il en omet. Le tri n'arrive qu'à la publication : la perte d'un échange dont une valeur est une pièce (A04b) se juge avant,
 * sur la liste entière que Figma déclare.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { assemblerEn15 } from '../src/composant/contract/assemblageDesPieces';
import { analyserLeDessin } from './generateur/analyse';
import { dessinerLaboratoire } from './generateur/dessinsLaboratoires';
import { calqueDe } from './generateur/capacites';
import type { DocumentGenere } from './generateur/types';

const NOMMEE = { type: 'COMPONENT', key: 'cle-puce', name: '.Puce' };

/** L'échange exposé du laboratoire : une valeur préférée qui se nomme (`.Puce`), et `n` clés que le document ne résout pas. */
function echangeAvecClesSansNom(sansNom: number): DocumentGenere {
  const doc = dessinerLaboratoire('echange-expose');
  const definition = calqueDe(doc, 'cellule').props.componentPropertyDefinitions['Motif#1:1'];
  for (let rang = 0; rang < sansNom; rang += 1) definition.preferredValues.push({ type: rang % 2 ? 'COMPONENT_SET' : 'COMPONENT', key: `cle-inconnue-${rang}` });
  return doc;
}

test('12.3. le contrat ne publie que la valeur préférée nommée et compte les autres, chez l’hôte et chez la pièce', async () => {
  const { contrat } = await analyserLeDessin(echangeAvecClesSansNom(3));
  for (const prop of [contrat.props.motif, contrat.pieces.Cellule.props.motif]) {
    assert.deepEqual(prop.preferredValues, [NOMMEE]);
    assert.equal(prop.preferredValuesOmitted, 3);
  }
});

test('12.3. la prop exposée porte le même tri et le même compte que sa cible, sa source en main', async () => {
  const { contrat } = await analyserLeDessin(echangeAvecClesSansNom(2));
  const exposee = contrat.props.motif;
  assert.deepEqual(exposee.source, { slotPath: ['cellule'], prop: 'motif' });
  const { source: _source, ...sansSource } = exposee;
  assert.deepEqual(sansSource, contrat.pieces.Cellule.props.motif);
});

test('12.3. une liste sans valeur nommée n’est plus publiée : seul le compte reste', async () => {
  const doc = echangeAvecClesSansNom(2);
  calqueDe(doc, 'cellule').props.componentPropertyDefinitions['Motif#1:1'].preferredValues.shift();
  const { contrat } = await analyserLeDessin(doc);
  for (const prop of [contrat.props.motif, contrat.pieces.Cellule.props.motif]) {
    assert.equal('preferredValues' in prop, false);
    assert.equal(prop.preferredValuesOmitted, 2);
  }
});

test('12.3. une liste entièrement nommée, ou absente, ne publie aucun compte', async () => {
  const nommees = await analyserLeDessin(echangeAvecClesSansNom(0));
  assert.deepEqual(nommees.contrat.pieces.Cellule.props.motif.preferredValues, [NOMMEE]);
  assert.equal('preferredValuesOmitted' in nommees.contrat.pieces.Cellule.props.motif, false);
  const sans = await analyserLeDessin(dessinerLaboratoire('echange-piece'));
  assert.equal('preferredValues' in sans.contrat.pieces.Cellule.props.motif, false);
  assert.equal('preferredValuesOmitted' in sans.contrat.pieces.Cellule.props.motif, false);
});

test('12.3. la perte A04b se juge sur la liste entière : une valeur préférée de pièce sans nom reçoit sa perte, et le contrat ne la liste pas', async () => {
  await analyserLeDessin(dessinerLaboratoire('echange-expose'), async ({ interne, contrat }) => {
    // Le nom d'une clé tient à la page lue : la clé de la pièce reste ici sans nom, comme une pièce d'une autre page.
    for (const valeur of (interne.props.motif as { preferredValues: { name?: string }[] }).preferredValues) delete valeur.name;
    const { diagnostics: _diagnostics, coverage: _couverture, ...meta } = contrat.meta;
    const assemble = JSON.parse(JSON.stringify(await assemblerEn15(interne, meta)));
    assert.equal('preferredValues' in assemble.props.motif, false);
    assert.equal(assemble.props.motif.preferredValuesOmitted, 1);
    const pertes = assemble.meta.diagnostics.filter((perte: { contractPath?: string }) => perte.contractPath === 'props.motif');
    assert.equal(pertes.length, 1);
    assert.match(pertes[0].message, /\.Puce/);
  });
});

test('12.3. l’assemblage ne modifie pas l’analyse : un second assemblage rend le même contrat', async () => {
  await analyserLeDessin(echangeAvecClesSansNom(2), async ({ interne, contrat }) => {
    const { diagnostics: _diagnostics, coverage: _couverture, ...meta } = contrat.meta;
    const premier = JSON.parse(JSON.stringify(await assemblerEn15(interne, meta)));
    const second = JSON.parse(JSON.stringify(await assemblerEn15(interne, meta)));
    assert.deepEqual(second, premier);
    assert.equal((interne.props.motif as { preferredValues: unknown[] }).preferredValues.length, 3);
  });
});

test('12.3. un hôte sans prop, que l’élision retire du contrat, se publie sans tri ni erreur', async () => {
  await analyserLeDessin(dessinerLaboratoire('imbrique'), async ({ interne, contrat }) => {
    interne.props = {};
    const { diagnostics: _diagnostics, coverage: _couverture, ...meta } = contrat.meta;
    const assemble = JSON.parse(JSON.stringify(await assemblerEn15(interne, meta)));
    assert.equal('props' in assemble, false);
  });
});
