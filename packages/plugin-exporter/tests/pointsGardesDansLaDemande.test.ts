/** Les points gardés quittent les corrections de la demande, sans changer le contrat. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { corpsDeLaDemande, type RepositoryArtifact } from '../src/depot';
import { forgeGithub } from '../src/forges/github';
import { forgeGitlab } from '../src/forges/gitlab';
import { utf8ByteLength } from '../src/base64';

const warnings = ['Titre gardé. Impact gardé. Si c’est un oubli, corrigez.', 'Point B.', 'Point C.'];
const artifact: RepositoryArtifact = { kind: 'component', filename: 'StressTest.contract.json', content: '{}', warnings };
const garde = { phrase: warnings[0], titre: 'Titre gardé.', impact: 'Impact gardé.' };

for (const forge of [forgeGithub({ projet: 'exemple/ucm', baseBranch: 'main', jeton: 'test' }), forgeGitlab({ projet: 'exemple/ucm', baseBranch: 'main', jeton: 'test' })]) {
  test(`${forge.termes.limiteDeCorps} : un point gardé laisse deux corrections`, () => {
    const corps = corpsDeLaDemande('StressTest.contract.json', { ...artifact, pointsGardes: [garde] }, forge);
    assert.match(corps, /\(2 points\)/);
    assert.match(corps, /Validé par le designer\n\n[^\n]+\n\n- Titre gardé\. Impact gardé\./);
    assert.doesNotMatch(corps, /Si c’est un oubli/);
    assert.ok(corps.indexOf('### Action') < corps.indexOf('## Validé par le designer'), '« Action » suit les points à corriger, avant les points validés');
  });
  test(`${forge.termes.limiteDeCorps} : tous gardés sans action`, () => {
    const corps = corpsDeLaDemande('StressTest.contract.json', { ...artifact, warnings: [warnings[0]], pointsGardes: [garde] }, forge);
    assert.match(corps, /Validé par le designer/);
    assert.doesNotMatch(corps, /Points à vérifier|### Action|Corrigez chaque point|Aucun avertissement/);
  });
  test(`${forge.termes.limiteDeCorps} : aucun gardé conserve le corps`, () => {
    const corps = corpsDeLaDemande('StressTest.contract.json', artifact, forge);
    assert.equal(corps, corpsDeLaDemande('StressTest.contract.json', { ...artifact, pointsGardes: [] }, forge));
    assert.match(corps, /\(3 points\)/);
    assert.match(corps, /Si c’est un oubli/);
    assert.equal(corps, [
      'Export automatique depuis Figma.', '', 'Fichier : `StressTest.contract.json`',
      'Schéma de contrat : absent du fichier — le contrôle du dépôt refusera ce contrat.', '',
      '## ⚠️ Points à vérifier avant d’utiliser cet export (3 points)', '',
      'Chaque point précise ce qui manque ou demande une correction :', '',
      ...warnings.map((phrase) => `- ${phrase}`), '', '### Action', '',
      'Corrigez chaque point dans Figma, puis relancez l’export.', '',
      'Ces avertissements ne bloquent pas automatiquement la fusion. Corrigez-les avant d’utiliser le contrat pour développer le composant.',
    ].join('\n'));
  });
  test(`${forge.termes.limiteDeCorps} : les gardés respectent le budget commun et neutralisent les liens`, () => {
    const pointsGardes = Array.from({ length: 60 }, (_, i) => ({ phrase: `Point ${i}`, titre: `Point #12 @icons ${i}.`, impact: 'é'.repeat(50) }));
    const limite = 1500;
    const petiteForge = { ...forge, termes: { ...forge.termes, limiteDeCorps: limite } };
    for (const restants of [[], ['Point restant.']]) {
      const corps = corpsDeLaDemande('StressTest.contract.json', { ...artifact, warnings: restants, pointsGardes }, petiteForge);
      assert.ok(utf8ByteLength(corps) <= limite);
      assert.ok(corps.includes(forge.sansLienAutomatique(`${pointsGardes[0].titre} ${pointsGardes[0].impact}`)));
      assert.match(corps, /points gardés ne tiennent pas/);
    }
  });
}
