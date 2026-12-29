/**
 * Une couleur hexadécimale qui commence par
 * des chiffres (#1976D2) n'est pas une référence d'issue. Elle doit rester entière
 * dans le corps de la demande, sur GitHub comme sur GitLab. Une vraie référence
 * (#12, suivie d'une ponctuation) part toujours en code.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { sansLienAutomatiqueGithub } from '../src/forges/github';
import { sansLienAutomatiqueGitlab } from '../src/forges/gitlab';

const avertissement = 'Une variable ou un style utilise une autre version d’une variable de library : '
  + 'Couleurs / primary (#1976D2 au lieu de #2196F3), Couleurs / succes (#4CAF50 au lieu de #3F51B5).';

for (const [nom, inerte] of [['GitHub', sansLienAutomatiqueGithub], ['GitLab', sansLienAutomatiqueGitlab]] as const) {
  test(`${nom} : une couleur hexadécimale reste entière dans le corps de la demande`, () => {
    assert.equal(inerte(avertissement), avertissement);
  });

  test(`${nom} : une vraie référence courte part toujours en code`, () => {
    assert.equal(inerte('Voir #12, puis #3.'), 'Voir `#12`, puis `#3`.');
  });
}
