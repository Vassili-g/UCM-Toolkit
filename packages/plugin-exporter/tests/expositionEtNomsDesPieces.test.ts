/**
 * Deux décisions que le socle ne prend qu'à un endroit (P22, lot 10.4f-R) : une instance est exposée, un nom est une pièce interne.
 *
 * L'exposition se lit par `estUneInstanceExposee` (propertySurface.ts) : la file des pièces, les noms d'icône d'une occurrence et la
 * surface des props l'appellent, et aucun autre fichier ne lit `isExposedInstance`. Le nom d'une pièce se juge sur le nom brut, par
 * `sorteDeLImbrique` : le relevé de composition et la file des pièces rendent la même réponse.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { estUneInstanceExposee } from 'ucm-plugin-socle/src/composant/contract/propertySurface';
import { dessinerLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { analyserLeDocument } from './aides/documentDuBanc';

const SOURCES = path.resolve(__dirname, '..', '..', 'plugin-socle', 'src');

/** Les fichiers `.ts` du socle sous `dossier`, commentaires retirés. */
function sources(dossier: string): Array<{ fichier: string; code: string }> {
  return fs.readdirSync(dossier, { withFileTypes: true }).flatMap((entree) => {
    const chemin = path.join(dossier, entree.name);
    if (entree.isDirectory()) return sources(chemin);
    if (!entree.name.endsWith('.ts')) return [];
    const code = fs.readFileSync(chemin, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
    return [{ fichier: path.relative(SOURCES, chemin).replace(/\\/g, '/'), code }];
  });
}

test('seul propertySurface.ts lit isExposedInstance, et ses trois lecteurs l’appellent', () => {
  const tous = sources(SOURCES);
  assert.deepEqual(tous.filter(({ code }) => code.includes('isExposedInstance')).map(({ fichier }) => fichier), ['composant/contract/propertySurface.ts']);
  const appelants = tous.filter(({ code }) => /\bestUneInstanceExposee\(|\binstancesExposeesDuVariant\(/.test(code)).map(({ fichier }) => fichier).sort();
  for (const lecteur of ['composant/analyse/resultat.ts', 'composant/contract/renvoisDesPieces.ts', 'composant/contract/propertySurface.ts']) {
    assert.ok(appelants.includes(lecteur), `${lecteur} appelle la règle d’exposition`);
  }
});

test('estUneInstanceExposee lit le drapeau de l’instance, puis la liste du variant, sans passer par un autre indice', () => {
  const instance = (id: string, drapeau?: boolean) => ({ id, type: 'INSTANCE', ...(drapeau === undefined ? {} : { isExposedInstance: drapeau }) }) as unknown as SceneNode;
  const variant = (liste: string[]) => ({ id: 'v', type: 'COMPONENT', exposedInstances: liste.map((id) => ({ id })) }) as unknown as ComponentNode;
  assert.equal(estUneInstanceExposee(instance('a', true)), true, 'le drapeau suffit, sans variant');
  assert.equal(estUneInstanceExposee(instance('a', false), variant([])), false);
  assert.equal(estUneInstanceExposee(instance('a'), variant(['a'])), true, 'la liste du variant expose une instance sans drapeau');
  assert.equal(estUneInstanceExposee(instance('b'), variant(['a'])), false);
  assert.equal(estUneInstanceExposee(instance('a')), false, 'sans drapeau ni variant, l’instance n’est pas exposée');
  const illisible = { id: 'c', type: 'INSTANCE', get isExposedInstance(): never { throw new Error('lecture refusée'); } } as unknown as SceneNode;
  assert.equal(estUneInstanceExposee(illisible, variant([])), false, 'une lecture refusée ne rend pas l’instance exposée');
});

test('un jeu dont le nom commence par un espace n’est une pièce ni pour la composition, ni pour la file de l’analyse', async () => {
  for (const [nom, attendu] of [['.Cellule', 1], [' .Cellule', 0]] as const) {
    const doc = dessinerLaboratoire('boite');
    for (const noeud of doc.noeuds) if (noeud.type === 'COMPONENT_SET' && noeud.name === '.Cellule') noeud.name = nom;
    const { interne } = await analyserLeDocument(doc);
    const { composed, pieces } = interne.pourLaPublication;
    assert.equal(new Set(composed.piecesInternes?.values()).size, attendu, `${JSON.stringify(nom)} : le relevé de composition`);
    assert.equal(pieces.size, attendu, `${JSON.stringify(nom)} : la file des pièces analysées`);
  }
});
