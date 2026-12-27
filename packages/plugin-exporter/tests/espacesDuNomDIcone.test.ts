/**
 * Une espace au début ou à la fin du nom d'un calque d'icône ne se voit pas dans Figma : la règle `@icons` retrouve quand même le calque,
 * et le contrat est le même que sans elle.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { citeParUneRegleDIcone } from '@ucm-kit/core/referentiel';
import { dessinerLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { assemblerLeDocument } from './aides/documentDuBanc';

/* eslint-disable @typescript-eslint/no-explicit-any */
async function contrats(dessin: any, avant: string, apres: string): Promise<{ lus: any[]; renommes: number }> {
  const doc: any = dessinerLaboratoire(dessin);
  const cites = new Set(doc.noeuds.filter((n: any) => n.type === 'TEXT' && n.name === 'icon').map((n: any) => n.props.characters));
  let renommes = 0;
  for (const noeud of doc.noeuds) {
    if (noeud.type === 'TEXT' || noeud.type === 'COMPONENT' || noeud.type === 'COMPONENT_SET' || !cites.has(noeud.name)) continue;
    noeud.name = `${avant}${noeud.name}${apres}`;
    renommes += 1;
  }
  const { contrat, contrat15 } = await assemblerLeDocument(doc) as any;
  // `figmaLayer` et `figmaPath` citent le nom Figma du calque tel quel, espaces comprises.
  const sansEspaces = (valeur: any): any => JSON.parse(JSON.stringify(valeur, (cle, contenu) => (cle === 'exportedAt' ? undefined : typeof contenu === 'string' ? contenu.trim() : contenu)));
  return { lus: [sansEspaces(contrat), sansEspaces(contrat15)], renommes };
}

for (const dessin of ['icones', 'dependance-exposee', 'icones-bouton', 'icones-bloc-propre', 'icone-hote']) {
  test(`${dessin} : le contrat est le même avec une espace autour du nom des calques d'icône`, async () => {
    const temoin = await contrats(dessin, '', '');
    const espaces = await contrats(dessin, ' ', '  ');
    assert.ok(espaces.renommes > 0, 'témoin : le dessin a un calque cité par une règle');
    assert.match(JSON.stringify(temoin.lus[1]), /"icons"/, 'témoin : le contrat décrit une icône');
    assert.deepEqual(espaces.lus, temoin.lus);
  });
}

test('un calque cité avec une espace reste cité : aucun contrôle ne propose de le renommer', () => {
  assert.equal(citeParUneRegleDIcone({ nom: ' Icon ', type: 'INSTANCE' }, new Set(['Icon'])), true);
  assert.equal(citeParUneRegleDIcone({ nom: 'Icon left', type: 'INSTANCE' }, new Set(['Icon'])), false);
});
