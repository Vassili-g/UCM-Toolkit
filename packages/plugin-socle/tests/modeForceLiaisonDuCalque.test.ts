/** Régressions de l'audit contrat-liaisons-couleurs-021 et -022 : ce qui rend efficace le mode forcé d'un calque. */
/**
 * 021 : un mode forcé dont le seul contenu lié l'est par la liste du calque (boundVariables.fills) sans liaison sur la
 * peinture. Le lecteur des couleurs publie cette liaison par son repli ; le lecteur des modes publie alors la perte.
 * 022 : une peinture visible à opacité 0 posée par le designer, liée à une variable dont l'alpha vaut 1 dans tous ses modes,
 * ne rend rien dans aucun mode. Le mode forcé ne change aucun rendu et ne reçoit aucune perte.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { analyserLeDessin } from './generateur/analyse';
import { dessinerLaboratoire } from './generateur/dessinsLaboratoires';
import { calqueDe, forcerUnMode, poserUnCalque } from './generateur/capacites';
import { alias } from './generateur/modele';

type Diag = { figma?: { property?: string }; contractPath?: string };

async function analyser({ liaisonSurLaPeinture = true, liaisonDuCalque = false, opacite = 1 } = {}) {
  const doc = dessinerLaboratoire('mode-inerte');
  poserUnCalque(doc, 'cellule-0', { id: 'boite-audit', type: 'FRAME', name: 'Boite' });
  poserUnCalque(doc, 'boite-audit', {
    id: 'enfant-audit', type: 'RECTANGLE', name: 'Fond',
    props: {
      visible: true,
      fills: [{
        type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', color: { r: 0, g: 0, b: 0 },
        ...(liaisonSurLaPeinture ? { boundVariables: { color: alias('theme-fond') } } : {}),
      }],
      ...(liaisonDuCalque ? { boundVariables: { fills: [alias('theme-fond')] } } : {}),
    },
  });
  forcerUnMode(doc, 'boite-audit', 't', 't:Dark');
  // forcerUnMode recopie l'alpha de la variable dans l'opacité : l'opacité du designer se pose après.
  const peinture = calqueDe(doc, 'enfant-audit').props.fills[0];
  assert.equal(peinture.opacity, 1, 'la variable theme-fond a un alpha de 1');
  peinture.opacity = opacite;
  const { contrat } = await analyserLeDessin(doc) as { contrat: any };
  const pertes = ((contrat.meta.diagnostics ?? []) as Diag[])
    .filter((d) => d.figma?.property === 'explicitVariableModes')
    .map((d) => d.contractPath ?? '');
  return { pertes, contrat };
}

test('témoin : la liaison portée par la peinture rend le mode efficace', async () => {
  const { pertes } = await analyser({ liaisonDuCalque: true });
  assert.ok(pertes.length > 0);
});

test('la liaison que seul le calque porte est publiée par le lecteur des couleurs', async () => {
  const sans = structuredClone((await analyser({ liaisonSurLaPeinture: false, liaisonDuCalque: true })).contrat);
  const avec = structuredClone((await analyser({ liaisonDuCalque: true })).contrat);
  // Hors diagnostics, le contrat publie la même chose dans les deux cas : le repli de lirePeintures conserve la couleur liée.
  delete sans.meta; delete avec.meta;
  assert.deepEqual(sans, avec);
  // Le calque Fond figure bien au contrat publié.
  assert.match(JSON.stringify(sans), /Fond|fond/);
});

test('la liaison que seul le calque porte rend aussi le mode efficace : la perte est publiée', async () => {
  const { pertes } = await analyser({ liaisonSurLaPeinture: false, liaisonDuCalque: true });
  assert.ok(pertes.length > 0, 'aucune perte explicitVariableModes alors que la couleur liée est publiée');
});

test('témoin : une peinture liée opaque rend le mode efficace', async () => {
  assert.ok((await analyser()).pertes.length > 0);
});

test('une peinture liée à opacité 0 posée par le designer ne rend pas le mode efficace', async () => {
  assert.deepEqual((await analyser({ opacite: 0 })).pertes, []);
});
