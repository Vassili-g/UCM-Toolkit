/** Les mêmes choix écrivent un dessin et un contrat fabriqué, sans conversion entre ces deux entrées. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { renduLu } from './generateur/lecture';
import { dessinerLaboratoire, peintureLaboratoire, type DessinLaboratoire } from './generateur/dessinsLaboratoires';
import { calqueDe, surcharger } from './generateur/capacites';
import { renduAttendu } from './generateur/verite';
import type { RenduNormalise } from './generateur/rendu';
// @ts-expect-error La fabrique du kit est un module JavaScript sans déclaration.
import { contratDeBascule15 } from '../../kit/tests/banc/resolution-occurrences.mjs';

const peintures = (rendu: RenduNormalise) => ({ nonResolu: rendu.nonResolu, calques: Object.fromEntries(Object.entries(rendu.calques).map(([id, calque]) => [id, { visible: calque.visible, couleurs: calque.couleurs, contours: calque.contours }])) });

const CAS: { dessin: DessinLaboratoire; options: Record<string, unknown> }[] = [
  { dessin: 'bascule', options: {} },
  { dessin: 'bascule-imposee', options: { couleurImposee: 'impose' } },
  { dessin: 'bascule-commune', options: { couleurImposee: 'impose', arriveeCommune: true } },
  { dessin: 'effacement', options: { effacement: true } },
  { dessin: 'pose-arrivee', options: { formatInterieur: 'pose' } },
  { dessin: 'axe-impose', options: { formatInterieur: 'impose' } },
  { dessin: 'axe-egal', options: { formatInterieur: 'egal' } },
];

for (const cas of CAS) test(`${cas.dessin} confronte les peintures résolues au dessin indépendant`, () => {
  const doc = dessinerLaboratoire(cas.dessin);
  const contrat = contratDeBascule15(cas.options);
  for (const etat of [undefined, 'Hover']) {
    const occurrence = { adresse: ['.Cellule#0'], etat };
    const attendu = renduAttendu(doc, { variant: 'v', occurrence });
    const lu = renduLu(contrat, 'v', { ...occurrence, etat: etat?.toLowerCase() });
    assert.deepEqual(peintures(lu), peintures(attendu));
  }
});

test('32 choix à graine fixe comparent la conservation et l’effacement au modèle', () => {
  let graine = 2210032;
  for (let rang = 0; rang < 32; rang++) {
    graine = (Math.imul(graine, 1664525) + 1013904223) >>> 0;
    const couleur = [undefined, 'impose', 'etranger', 'troisieme'][graine % 4];
    const doc = dessinerLaboratoire('bascule');
    if (couleur) surcharger(doc, 'pose', 'pose', 'fills', [peintureLaboratoire(couleur)]);
    const contrat = contratDeBascule15({ couleurImposee: couleur });
    const attendu = renduAttendu(doc, { variant: 'v', occurrence: { adresse: ['.Cellule#0'], etat: 'Hover' } });
    const lu = renduLu(contrat, 'v', { adresse: ['.Cellule#0'], etat: 'hover' });
    assert.deepEqual(peintures(lu), peintures(attendu), `tirage ${rang}, graine ${graine}`);
    assert.equal(calqueDe(doc, 'pose').main, 'cellule-0');
  }
});

test('une occurrence masquée par le booléen de son hôte reste interrogeable', () => {
  const doc = dessinerLaboratoire('bascule');
  calqueDe(doc, 'pose').props.visible = false;
  calqueDe(doc, 'pose').props.componentPropertyReferences = { visible: 'Afficher#1:0' };
  const contrat = contratDeBascule15();
  contrat.props = { afficher: { type: 'boolean', default: false } };
  contrat.viewStructures.h.children[0].visibilityProp = 'afficher';
  const occurrence = { adresse: ['.Cellule#0'] };
  assert.deepEqual(peintures(renduLu(contrat, 'v', occurrence)), peintures(renduAttendu(doc, { variant: 'v', occurrence })));
});
