/** Une instance dont Figma refuse le composant est nommée non lue : la couverture des emplacements ne se dit pas complète. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { couvertureDesEmplacements, type ReleveDeComposant } from '@ucm-kit/core/controles';
import { creerMemoireDeChamps } from 'ucm-plugin-socle/src/composant/analyse/inventaires';
import { lireLeReleve } from '../src/releveDuComposant';
import { atelierDeCalques, collectionFigma, portDeTest } from './figmaDeTest';

const boite = { x: 0, y: 0, width: 24, height: 24 };
const ROUGE = [{ type: 'SOLID', color: { r: 1, g: 0, b: 0 } }];

async function relever(maitreRefuse: boolean, preparerLeMaitre?: () => Promise<void>): Promise<ReleveDeComposant> {
  const atelier = atelierDeCalques({ recherches: true });
  const port = atelier.port(portDeTest([collectionFigma('c', 'components', ['Valeur'], [])], []).port);
  const rect = atelier.calque('rect', 'RECTANGLE', { name: 'Fond', fills: ROUGE, absoluteBoundingBox: boite });
  const maitre = atelier.calque('cellule', 'COMPONENT', { name: '.Cellule', key: 'cle-cellule', remote: false, absoluteBoundingBox: boite }, [
    atelier.calque('m-rect', 'RECTANGLE', { name: 'Fond', fills: ROUGE, absoluteBoundingBox: boite }),
  ]);
  const instance = atelier.calque('pose', 'INSTANCE', {
    name: '.Cellule', overrides: [], absoluteBoundingBox: boite,
    getMainComponentAsync: async () => { if (maitreRefuse) throw new Error('maître refusé'); return maitre; },
  }, [rect]);
  const jeu = atelier.calque('hote', 'COMPONENT_SET', { name: 'Hote', key: 'cle-hote' }, [
    atelier.calque('hote-0', 'COMPONENT', { name: 'State=Default', absoluteBoundingBox: boite }, [instance]),
  ]);
  const issue = await lireLeReleve(port, jeu, { champs: creerMemoireDeChamps(), reglesTrouvees: () => false, ...(preparerLeMaitre ? { preparerLeMaitre } : {}) });
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') throw new Error('relevé attendu');
  return issue.releve;
}

test('témoin : maître lisible, la lecture est complète et sans maître illisible', async () => {
  const releve = await relever(false);
  assert.equal(releve.lecture.emplacementsLus, true);
  assert.deepEqual(releve.lecture.manquees.filter((m) => m.champ === 'instanceDe'), []);
});

test('maître refusé sous une instance de l hôte : la manquée existe, la couverture ne se dit pas complète', async () => {
  const releve = await relever(true);
  assert.ok(releve.lecture.manquees.some((m) => m.layer === 'pose' && m.champ === 'instanceDe'), 'manquée instanceDe consignée');
  const couverture = couvertureDesEmplacements(releve);
  assert.notEqual(couverture.etat, 'complete', 'couverture dite complète malgré un maître refusé');
  assert.ok(couverture.nonLues.some((n) => n.causes.some((c) => c.cause === 'maitre-illisible')));
});

test('la page du maître refuse de se charger : la couverture nomme l’instance avec sa cause', async () => {
  const couverture = couvertureDesEmplacements(await relever(false, async () => { throw new Error('page illisible'); }));
  assert.equal(couverture.etat, 'partielle');
  assert.ok(couverture.nonLues.some(({ causes }) => causes.some(({ cause, motif }) => cause === 'maitre-illisible' && motif === 'page illisible')));
});
