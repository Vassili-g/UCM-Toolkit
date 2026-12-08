/**
 * P34, lot 3.5 : la marque visible du sceau (un calque témoin verrouillé à côté du composant) n'entre pas dans le contrat que
 * l'Exporter publie. Le témoin est un cadre et son texte, posés dans le parent du jeu de variants : ni instance, ni descendant du jeu, ni
 * calque `component-name`. Le composant est inventé : `BaliseAction`, deux variantes, la pièce `.anneau`.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { analyserLeDessin } from '../../plugin-socle/tests/generateur/analyse';
import { calqueDe, poserUnCalque } from '../../plugin-socle/tests/generateur/capacites';
import { dessinerLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';

const baliseAction = (): DocumentGenere => {
  const doc = dessinerLaboratoire('boite');
  calqueDe(doc, 'jeu').name = 'BaliseAction';
  calqueDe(doc, 'cellule').name = '.anneau';
  return doc;
};

/** Pose le témoin comme Architect : un cadre verrouillé au-dessus du jeu, son texte dedans. */
function poserLeTemoin(doc: DocumentGenere, texte: string): void {
  const jeu = calqueDe(doc, 'jeu');
  assert.ok(jeu.parent, 'le jeu a un parent');
  const cadre = poserUnCalque(doc, jeu.parent, {
    id: 'temoin', type: 'FRAME', name: 'Validation UCM',
    props: { locked: true, x: jeu.props.x, y: (jeu.props.y ?? 0) - 100, width: 360, height: 48, layoutMode: 'HORIZONTAL', fills: [{ type: 'SOLID', color: { r: 0.5, g: 0.86, b: 0.61 } }] },
  });
  poserUnCalque(doc, cadre.id, { id: 'temoin-texte', type: 'TEXT', name: texte, props: { characters: texte, fontName: { family: 'Inter', style: 'Semi Bold' }, fontSize: 24 } });
}

const sansMeta = (contrat: { meta?: unknown }): unknown => {
  const { meta: _meta, ...reste } = JSON.parse(JSON.stringify(contrat)) as { meta?: unknown };
  return reste;
};

test('le contrat que publie l’Exporter est identique avec et sans témoin sur la page', async () => {
  const sans = (await analyserLeDessin(baliseAction())).contrat;
  const encore = (await analyserLeDessin(baliseAction())).contrat;
  assert.deepEqual(sansMeta(encore), sansMeta(sans), 'deux lectures du même dessin donnent le même contrat');

  for (const texte of ['Validé pour l’export le 8 déc.', 'Pas encore validé pour l’export. 2 constats ouverts.', 'Pas validé pour l’export.']) {
    const doc = baliseAction();
    poserLeTemoin(doc, texte);
    assert.ok(calqueDe(doc, 'temoin'), 'le témoin est sur la page');
    const avec = (await analyserLeDessin(doc)).contrat;
    assert.deepEqual(sansMeta(avec), sansMeta(sans), texte);
  }
});
