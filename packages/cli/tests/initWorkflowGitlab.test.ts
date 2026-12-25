import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { init, rendreInit } from '../src/init.mjs';

const signal = /ajoutez `- if: \$CI_PIPELINE_SOURCE == "merge_request_event"`/i;

function compteRendu(ci: string) {
  const racine = mkdtempSync(join(tmpdir(), 'ucm-workflow-'));
  try {
    const chemin = join(racine, '.gitlab-ci.yml');
    writeFileSync(chemin, ci, 'utf8');
    const sortie = rendreInit(init(racine, { sansAgents: true, forge: 'gitlab', git: () => null }));
    assert.equal(readFileSync(chemin, 'utf8'), ci, 'init conserve le fichier CI existant');
    return sortie;
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
}

test('cas de comparaison : une configuration sans règle de merge request reçoit la consigne', () => {
  assert.match(compteRendu('workflow:\n  rules:\n    - if: $CI_COMMIT_BRANCH\n'), signal);
});

test('cas de comparaison : une règle qui admet les merge requests suffit', () => {
  assert.doesNotMatch(compteRendu('workflow:\n  rules:\n    - if: $CI_PIPELINE_SOURCE == "merge_request_event"\n    - if: $CI_COMMIT_BRANCH\n'), signal);
});

test('une règle de branche avec when never ne doit pas invalider la règle précédente qui admet les merge requests', () => {
  const ci = [
    'workflow:',
    '  rules:',
    '    - if: $CI_PIPELINE_SOURCE == "merge_request_event"',
    '    - if: $CI_COMMIT_BRANCH && $CI_OPEN_MERGE_REQUESTS',
    '      when: never',
    '    - if: $CI_COMMIT_BRANCH',
    '',
  ].join('\n');
  assert.doesNotMatch(compteRendu(ci), signal, 'la première règle admet déjà les pipelines de merge request');
});
