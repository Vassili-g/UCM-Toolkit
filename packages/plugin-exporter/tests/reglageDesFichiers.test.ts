import assert from 'node:assert/strict';
import test from 'node:test';

import { comme, poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';

// exporter-interface-016
test('la réponse au changement de format ne remplace pas le dossier en cours de saisie', async () => {
  poserLeDom();
  const { creerReglageDesFichiers } = await import('../src/ui/components/ReglageDesFichiers');
  const envois: Array<{ format: string; dossier: string }> = [];
  const ui = creerReglageDesFichiers({ auRegler: (reglage) => envois.push({ format: reglage.format, dossier: reglage.dossier }) });
  ui.poserLeDepot({ id: 'depot', nom: 'Depot' });
  const initial = { actif: true, format: 'typescript', decoupage: 'type', dossier: 'src/tokens' } as const;
  ui.recevoirLeReglage({ depot: 'depot', reglage: initial, champsInvalides: [] });

  const racine = comme(ui.element);
  const saisie = racine.descendants().find((e) => e.tagName === 'INPUT');
  assert.ok(saisie);
  assert.equal(saisie.value, 'src/tokens');

  // Le designer choisit JSON : l'envoi part.
  const boutons = racine.querySelectorAll('.bascule-choix');
  const json = boutons.find((b) => b.textContent === 'JSON') ?? boutons[1];
  json.clic();
  assert.equal(envois.length, 1);
  assert.equal(envois[0].format, 'json');

  // Avant la réponse, il saisit un nouveau dossier, sans quitter le champ.
  saisie.value = 'src/design';

  // La réponse du sandbox arrive : le format est rangé, le dossier rangé reste l'ancien.
  ui.recevoirLeReglage({ depot: 'depot', reglage: { ...initial, format: 'json' }, champsInvalides: [] });

  assert.equal(saisie.value, 'src/design', 'la saisie en cours doit survivre à la réponse');
});

test('un dossier retapé après son envoi survit à la réponse du premier', async () => {
  poserLeDom();
  const { creerReglageDesFichiers } = await import('../src/ui/components/ReglageDesFichiers');
  const envois: string[] = [];
  const ui = creerReglageDesFichiers({ auRegler: (reglage) => envois.push(reglage.dossier) });
  ui.poserLeDepot({ id: 'depot', nom: 'Depot' });
  const initial = { actif: true, format: 'typescript', decoupage: 'type', dossier: 'src/tokens' } as const;
  ui.recevoirLeReglage({ depot: 'depot', reglage: initial, champsInvalides: [] });
  const saisie = comme(ui.element).descendants().find((e) => e.tagName === 'INPUT');
  assert.ok(saisie);
  const taper = (valeur: string) => { saisie.value = valeur; saisie.dispatchEvent(new Event('input')); };

  taper('src/design');
  saisie.dispatchEvent(new Event('change'));
  assert.deepEqual(envois, ['src/design']);
  taper('src/theme');
  ui.recevoirLeReglage({ depot: 'depot', reglage: { ...initial, dossier: 'src/design' }, champsInvalides: [] });
  assert.equal(saisie.value, 'src/theme');

  saisie.dispatchEvent(new Event('change'));
  ui.recevoirLeReglage({ depot: 'depot', reglage: { ...initial, dossier: 'src/theme' }, champsInvalides: [] });
  assert.equal(saisie.value, 'src/theme');
});
