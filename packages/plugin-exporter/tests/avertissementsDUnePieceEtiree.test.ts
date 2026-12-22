/** D6 (P57 1.1), par un vrai export : une pièce que son hôte étire dans les deux axes n'avertit ni de sa taille ni de son gap, même quand son jeu n'a qu'une variante. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { genererComposantAPieces } from '../../plugin-socle/tests/generateur/pieces';
import { tirerSpec } from '../../plugin-socle/tests/generateur/generateur';
import { exporterLeDocument } from './aides/documentDuBanc';

/** L'hôte pose `.Cellule`, réduite à `variantes` variantes sans auto layout, en position absolue. */
async function avertissementsDeLaPiece(variantes: number, contraintes: { horizontal: string; vertical: string }): Promise<string[]> {
  const spec = { ...tirerSpec(1717, 1), anatomie: ['texte', 'piece-interne'], construction: ['direct'], variantes: 1, wrapperTaille: undefined };
  const doc = genererComposantAPieces(1717, spec, { famille: 'exposition' });
  const jeu = doc.noeuds.find((n) => n.name === '.Cellule' && n.type === 'COMPONENT_SET')!;
  const gardees = jeu.children.slice(0, variantes);
  const retires = new Set(jeu.children.slice(variantes));
  jeu.children = gardees;
  doc.noeuds = doc.noeuds.filter((n) => !retires.has(n.id));
  for (const variante of doc.noeuds.filter((n) => gardees.includes(n.id))) {
    Object.assign(variante.props, { layoutMode: 'NONE', layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED', width: 120, height: 40 });
  }
  for (const instance of doc.noeuds.filter((n) => n.type === 'INSTANCE' && n.name === '.Cellule')) {
    Object.assign(instance.props, { layoutMode: 'NONE', layoutPositioning: 'ABSOLUTE', constraints: contraintes, layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED' });
  }
  const { contrat } = await exporterLeDocument(doc);
  return (contrat.meta.diagnostics ?? []).filter((d: { contractPath?: string; message: string }) =>
    d.contractPath?.startsWith('pieces.Cellule') && /auto layout/.test(d.message)).map((d: { message: string }) => d.message);
}

const ETIREE = { horizontal: 'STRETCH', vertical: 'STRETCH' };

for (const variantes of [1, 2]) {
  test(`une pièce à ${variantes} variante(s) étirée dans les deux axes ne publie aucun avertissement d'auto layout`, async () => {
    assert.deepEqual(await avertissementsDeLaPiece(variantes, ETIREE), []);
  });
  test(`une pièce à ${variantes} variante(s) étirée dans un seul axe garde ses avertissements`, async () => {
    assert.ok((await avertissementsDeLaPiece(variantes, { horizontal: 'STRETCH', vertical: 'MIN' })).length >= 2);
  });
}
