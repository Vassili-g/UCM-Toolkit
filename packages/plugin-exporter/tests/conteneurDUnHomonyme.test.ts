/** La lecture des règles et la garde de leur création rendent le même verdict quand deux composants portent le même nom. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { noeud } from './aides/noeudsDeParcours';
import { conteneurSansAttendre, extractRules } from '../../plugin-socle/src/composant/contract/extractRules';
import { offreDeCreation } from '../../plugin-socle/src/composant/template/sources';

/** Une page avec « Button » et « button » (même nom compacté) et un conteneur qui écrit « Button ». */
function pageAvecHomonymes() {
  const nom = noeud('TEXT', 'component-name', [], { characters: 'Button' });
  const conteneur = noeud('INSTANCE', '.componentRules', [nom], {}, true);
  const bouton = noeud('COMPONENT', 'Button', [], {});
  const homonyme = noeud('COMPONENT', 'button', [], {});
  const page = noeud('PAGE', 'Composants', [bouton, homonyme, conteneur], {}, true);
  return { page, bouton, conteneur };
}

test('la lecture des règles et la garde de la création rendent le même verdict sur le conteneur', async (t) => {
  const precedent = (globalThis as { figma?: unknown }).figma;
  t.after(() => {
    (globalThis as { figma?: unknown }).figma = precedent;
  });
  const { page, bouton } = pageAvecHomonymes();
  (globalThis as any).figma = { currentPage: page };

  const lues = await extractRules(bouton as ComponentNode, page as PageNode);
  // La lecture écarte le conteneur à cause de l'homonyme, et l'exporter offre la création.
  assert.equal(lues.releve.conteneurDuComposant, false);
  assert.deepEqual(lues.homonymes, ['button']);
  assert.equal(offreDeCreation(lues.releve), 'creer');

  const garde = conteneurSansAttendre(bouton as ComponentNode, page as PageNode);
  assert.equal(garde !== null, lues.releve.conteneurDuComposant,
    'conteneurSansAttendre rend le conteneur que extractRules a écarté pour cause d’homonyme');
});
