/** Un dossier exclu de profondeur 2, que FORMAT.md autorise, n'est pas une perte pour la garde. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { avecDesCles, lectureDuFichier } from './aides/lectureDuFichier';
import { collection, variable } from './fichierDeVariables';
import { releverLesCollections } from '../src/tokens/collections';
import { rapprocherLeChoix, rangerLeChoix } from '../src/tokens/choix';
import { construireLeContenu, verifierLExport } from '../src/tokens/contenuConstruit';

test('le choix publié qui exclut « marque.primaire » ne bloque pas Publier', () => {
  const c = collection('couleur', 'Couleur', ['Base']);
  const l = lectureDuFichier(avecDesCles({ collections: [c], variables: [
    variable(c, 'base', 'marque/primaire/base', 'FLOAT', [1]),
    variable(c, 'second', 'marque/secondaire/base', 'FLOAT', [2]),
  ], textStyles: [] }));
  const releve = releverLesCollections(l);
  // Le choix lu de la dernière publication, tel que FORMAT.md l'autorise : un dossier de toute profondeur.
  const publie = rangerLeChoix(rapprocherLeChoix(releve, null));
  publie.collections[0] = { ...publie.collections[0], dossiers: ['marque.primaire'] };
  const etat = rapprocherLeChoix(releve, publie);
  assert.deepEqual(etat.collections[0].dossiers, ['marque.primaire']);
  const contenu = construireLeContenu(l, etat, { etat: 'local' } as any);
  assert.equal(contenu.erreur, null);
  const fichier = JSON.parse(contenu.contenu!);
  assert.equal(fichier.couleur?.marque?.primaire?.base, undefined, 'le filtre écarte la variable du dossier exclu');
  assert.ok(fichier.couleur?.marque?.secondaire?.base, 'le filtre garde l’autre dossier');
  const verdict = verifierLExport(l, etat, contenu.empreinte);
  assert.equal(verdict.ok, true, verdict.ok ? '' : `${verdict.refus} ${JSON.stringify(verdict.points.map((p) => p.titre))}`);
});
