/** Une valeur préférée qui désigne une pièce que rien ne pose reçoit aussi sa perte. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { analyserLeDessin } from './generateur/analyse';
import { construireStressTest } from './generateur/casStressTest';
import { calqueDe, poserUnCalque } from './generateur/capacites';

test('une valeur préférée qui désigne une pièce interne non posée reçoit sa perte', async () => {
  const { document } = construireStressTest(18);
  const racine = { layoutMode: 'HORIZONTAL', primaryAxisSizingMode: 'AUTO', counterAxisSizingMode: 'AUTO', layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG' };
  // Une pièce interne sur la même page que l'hôte, posée dans aucune variante.
  // La page de l'hôte est `page` ; `bibliotheque` est une autre page, où une clé non posée ne se résout pas.
  poserUnCalque(document, 'page', { id: 'fantome', type: 'COMPONENT', name: '.Fantome', props: { ...racine, key: 'cle-fantome', remote: false, componentPropertyDefinitions: {} } });
  poserUnCalque(document, 'fantome', { id: 'fantome-fond', type: 'RECTANGLE', name: 'Fond' });
  calqueDe(document, 'jeu').props.componentPropertyDefinitions['Badge#1:0'] = {
    type: 'INSTANCE_SWAP', defaultValue: 'signe-a',
    preferredValues: [{ type: 'COMPONENT_SET', key: 'cle-puce' }, { type: 'COMPONENT', key: 'cle-fantome' }],
  };
  const { contrat } = await analyserLeDessin(document);
  const noms = (contrat.props.badge.preferredValues ?? []).map((v: any) => v.name);
  // Témoin : la pièce posée reçoit sa perte.
  assert.ok(contrat.meta.diagnostics.some((d: any) => d.contractPath === 'props.badge' && d.message.includes('.Puce')));
  // Le contrat publie bien la pièce non posée comme valeur préférée, avec son nom.
  assert.ok(noms.includes('.Fantome'), 'le contrat ne publie pas .Fantome : le scénario ne tient pas');
  // Attendu : une perte à la propriété pour cette pièce aussi.
  assert.ok(contrat.meta.diagnostics.some((d: any) => d.contractPath === 'props.badge' && d.message.includes('.Fantome')), 'aucune perte pour la pièce non posée .Fantome');
});
