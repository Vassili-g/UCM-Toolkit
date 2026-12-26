/** Une icône déclarée par la seule pièce ne doit pas produire de faux écart de texte dans l'échantillon d'une occurrence identique. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { poserLesEchantillonsDesPieces } from '../src/composant/contract/echantillonsDesPieces';
import { analyserLeDessin } from './generateur/analyse';
import { ajouterUneRegleIcone, dessinerLaboratoire } from './generateur/dessinsLaboratoires';
import { calqueDe, idDeCopie, poserUnCalque } from './generateur/capacites';

function dessin() {
  const doc = dessinerLaboratoire('textes-meme-valeur');
  const modele = structuredClone(calqueDe(doc, 'texte-0').props);
  const poserLigne = (parent: string, ids: { cadre: string; trace: string; legende: string }) => {
    poserUnCalque(doc, parent, { id: ids.cadre, type: 'FRAME', name: 'Ligne', props: { fills: [] } });
    poserUnCalque(doc, ids.cadre, { id: ids.trace, type: 'VECTOR', name: 'Tracé', props: { fills: structuredClone(calqueDe(doc, 'cadre-0').props.fills) } });
    const props: Record<string, any> = { ...structuredClone(modele), characters: 'ABC', componentPropertyReferences: {} };
    for (const segment of props.segments ?? []) segment.end = 3;
    poserUnCalque(doc, ids.cadre, { id: ids.legende, type: 'TEXT', name: 'Légende', props });
  };
  for (const rang of [0, 1]) poserLigne(`cellule-${rang}`, { cadre: `ligne-${rang}`, trace: `trace-${rang}`, legende: `legende-${rang}` });
  for (const instance of ['pose', 'pose-bis']) {
    poserLigne(instance, { cadre: idDeCopie(instance, 'ligne-0'), trace: idDeCopie(instance, 'trace-0'), legende: idDeCopie(instance, 'legende-0') });
  }
  ajouterUneRegleIcone(doc, '.Cellule', 'Ligne');
  return doc;
}

test('deux copies identiques d’une pièce dont l’icône Ligne contient un texte n’ont aucun échantillon', async () => {
  await analyserLeDessin(dessin(), async ({ interne }) => {
    const renvois = [...interne.pourLaPublication.renvoisDesPieces.values()].flat();
    assert.equal(renvois.length, 2);
    const piece = [...interne.pourLaPublication.pieces.values()].find((p) => p.pourLaPublication.componentSet.name === '.Cellule')!;
    assert.ok(piece, 'la pièce .Cellule est analysée');
    assert.ok(piece.pourLaPublication.extracted.targetedLayers.has('Ligne'), 'la pièce déclare Ligne comme icône');
    assert.ok(!interne.pourLaPublication.extracted.targetedLayers.has('Ligne'), 'l’hôte ne déclare pas Ligne');
    const cheminsDeLaVue = renvois.map((r) => [...r.chemins.values()].map((c) => JSON.stringify(c)));
    for (const r of renvois) delete r.echantillon;
    await poserLesEchantillonsDesPieces([interne, ...interne.pourLaPublication.pieces.values()]);
    const textes = renvois.map((r) => r.echantillon?.text);
    // Diagnostic : les textes publiés doivent viser un chemin de la vue du renvoi.
    for (const [rang, r] of renvois.entries()) {
      for (const t of r.echantillon?.text ?? []) {
        assert.ok(cheminsDeLaVue[rang].includes(JSON.stringify(t.slotPath)), `texte publié hors de la vue : ${JSON.stringify(t.slotPath)} ; vue : ${cheminsDeLaVue[rang].join(' ')}`);
      }
    }
    assert.deepEqual(textes, [undefined, undefined]);
    assert.ok(renvois.every((r) => r.echantillon === undefined));
  });
});
