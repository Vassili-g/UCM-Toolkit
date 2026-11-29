/**
 * Le composant inventé de la forme de `.Segment` : 90 variantes, 4 axes, 3 booléens. Le moteur 14.0 l'exporte, et la sortie passe les
 * lois, le schéma et le lecteur comme celle du banc.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { exporterLeDocument } from './aides/documentDuBanc';
import { AXES_DU_SEGMENT, BOOLEENS_DU_SEGMENT, NOMBRE_DE_VARIANTES, segmentInvente } from './aides/segmentInvente';
import { verifierLeLecteur, verifierLeSchema, verifierLesLois } from './lois';

test('le mock pose 90 variantes sur 4 axes et 3 booléens, et chaque identifiant est unique', () => {
  const doc = segmentInvente();
  const jeu = doc.noeuds.find((n) => n.id === 'jeu')!;
  assert.equal(NOMBRE_DE_VARIANTES, 90);
  assert.equal(jeu.children.length, 90);
  assert.equal(AXES_DU_SEGMENT.length, 4);
  assert.equal(Object.values(jeu.props.componentPropertyDefinitions).filter((d: any) => d.type === 'BOOLEAN').length, BOOLEENS_DU_SEGMENT.length);
  assert.equal(new Set(doc.noeuds.map((n) => n.id)).size, doc.noeuds.length);
  assert.equal(new Set(jeu.children.map((id) => doc.noeuds.find((n) => n.id === id)!.name)).size, 90);
  for (const nom of ['Cadre', 'BordGauche', 'BordDroit']) assert.equal(doc.noeuds.filter((n) => n.name === nom).length, 90);
});

test('le moteur courant exporte le mock, et la sortie passe les lois, le schéma et le lecteur', async () => {
  const { contrat } = await exporterLeDocument(segmentInvente());
  assert.equal(contrat.variants.length, 90);
  verifierLesLois(contrat, 'segment inventé');
  verifierLeSchema(contrat, 'segment inventé');
  verifierLeLecteur(contrat, 'segment inventé');
});
