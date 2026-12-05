/** La surface marque la taille d'une icône exposée : le contrat la publie, et les règles d'usage n'en réclament aucune. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { analyserLeDessin } from './generateur/analyse';
import { dessinerLaboratoire } from './generateur/dessinsLaboratoires';

/** `collision-axe` pose, exposée, une instance de `.Cellule` à l'axe `Size` : `nom` rebaptise ce composant et ses variants. */
async function analyserLaPoseNommee(nom: string) {
  const doc = dessinerLaboratoire('collision-axe');
  for (const noeud of doc.noeuds) {
    if (noeud.name === '.Cellule') noeud.name = nom;
    if (noeud.type === 'INSTANCE' && noeud.props.isExposedInstance === true) noeud.name = nom;
  }
  return analyserLeDessin(doc);
}

test('la taille d’une icône exposée est marquée, et le contrat la publie toujours', async () => {
  const { interne, contrat } = await analyserLaPoseNommee('Icon');
  const exposees = Object.entries(interne.props).filter(([, prop]) => prop.source !== undefined).map(([cle]) => cle);
  assert.ok(exposees.length > 0, 'l’icône exposée apporte au moins une prop');
  const tailles = exposees.filter((cle) => interne.props[cle].type === 'enum');
  assert.ok(tailles.length > 0, 'l’axe Size de l’icône est publié');
  assert.deepEqual([...interne.taillesDIconesExposees].sort(), [...tailles].sort());
  for (const cle of tailles) assert.ok(contrat.props[cle], `le contrat publie « ${cle} »`);
});

test('la taille d’une instance exposée qui n’est pas une icône n’est pas marquée', async () => {
  const { interne } = await analyserLaPoseNommee('.Cellule');
  assert.ok(Object.values(interne.props).some((prop) => prop.source !== undefined));
  assert.deepEqual(interne.taillesDIconesExposees, []);
});
