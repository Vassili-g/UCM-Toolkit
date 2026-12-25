import assert from 'node:assert/strict';
import test from 'node:test';
import { lireLesCouplesDeNommage } from '../packages/plugin-palettes/src/lectureDesVariables';
import { creerNommeur } from '../packages/plugin-palettes/src/variables/nommeur';
import { lireLesRegles } from '../packages/plugin-architect/src/nomenclature/regles';
import { inventaireDeLectures } from 'ucm-plugin-socle/src/inventaireDeNoms';
import { nomsSelonLesReglesSync } from '@ucm-kit/core/nommage';
import { lireReglesDeNommage, vocabulaireDeNommage } from '@ucm-kit/core/protocoles';

const ecriture = JSON.stringify({
  version: 1,
  groupes: { casse: 'minuscules', separateur: 'tiret' },
  variables: { casse: 'minuscules', separateur: 'tiret' },
});

for (const architecture of ['libre', 'absente', 'ucm'] as const) {
  test(`Palettes et Architect donnent les mêmes noms en architecture ${architecture}`, () => {
    const stockage = new Map<string, string>([['ecriture', ecriture]]);
    if (architecture !== 'absente') stockage.set('architecture', JSON.stringify({ version: 1, ucm: architecture === 'ucm' }));
    const racine = {
      getSharedPluginDataKeys: (espace: string) => espace === 'ucm_palettes' ? ['nommage'] : [...stockage.keys()],
      getSharedPluginData: (espace: string, cle: string) => espace === 'ucm_palettes' && cle === 'nommage' ? '{"version":1}' : stockage.get(cle) ?? '',
    };
    const collections = [{ id: 'c1', nom: 'Mes couleurs' }];
    const variables = [{ id: 'v1', nom: 'Colors/Primary', collection: 'c1' }];
    const palettes = creerNommeur({ couples: lireLesCouplesDeNommage(racine), collections, variables });
    assert.ok(palettes);
    const nommer = palettes.pour({ id: 'c1' });
    assert.ok(nommer);
    const nomsPalettes = nommer([{ cle: 'v1', id: 'v1', nom: 'Colors/Primary' }]);

    const regles = lireLesRegles(stockage);
    assert.equal(regles.architecture, architecture);
    const inventaire = inventaireDeLectures(
      [{ id: 'c1', name: 'Mes couleurs', remote: false }],
      [{ id: 'v1', name: 'Colors/Primary', variableCollectionId: 'c1', remote: false }],
      { cibleAlias: () => undefined, protegee: () => false, palette: () => undefined },
    );
    const calcul = nomsSelonLesReglesSync(inventaire, { ...regles, vocabulaire: vocabulaireDeNommage(regles) }, []);
    const entree = inventaire.entrees.find(e => e.cible.type === 'variable')!;
    const nomArchitect = calcul.resultat.renommages.find(r => r.id === entree.nom.id)?.nouveauNom ?? entree.nom.nom;
    assert.equal(nomArchitect, architecture === 'ucm' ? 'color/primary' : 'colors/primary');
    assert.deepEqual(nomsPalettes, [nomArchitect]);
  });
}

test('la clé d’architecture arrive jusqu’aux règles que lit Palettes', () => {
  const couples = [
    ['ecriture', ecriture],
    ['architecture', '{"version":1,"ucm":false}'],
  ] as const;
  const racine = {
    getSharedPluginDataKeys: () => couples.map(([cle]) => cle),
    getSharedPluginData: (_espace: string, cle: string) => couples.find(([candidate]) => candidate === cle)?.[1] ?? '',
  };
  assert.equal(lireReglesDeNommage(couples)?.architecture, 'libre');
  assert.equal(lireReglesDeNommage(lireLesCouplesDeNommage(racine))?.architecture, 'libre');
  const nommer = creerNommeur({ couples, collections: [{ id: 'c1', nom: 'Mes couleurs' }], variables: [] })!.pour({ id: 'c1' })!;
  assert.deepEqual(nommer([{ cle: 'v1', nom: 'Colors/Primary' }]), ['colors/primary']);
});
