/**
 * Une demande d'export d'un autre
 * composant, partie de main, porte le contrat de Button hérité de la base.
 * Elle ne doit pas compter comme la dernière publication de Button.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { publishArtifact } from '../src/depot';
import type { RepositoryArtifact } from '../src/depot';
import type { DemandeOuverte } from '../src/forges/forge';
import { forgeEnMemoire } from './aides/forgeEnMemoire';

const CHEMIN = 'components/Button/Button.contract.json';
const BRANCHE_BUTTON = 'ucm-exporter/export-component-20260916-100000';
const BRANCHE_CARD = 'ucm-exporter/export-component-20260917-100000';

const contrat = (version: number): string => JSON.stringify({
  name: 'Button',
  version,
  meta: { figma: { nodeId: '1:2', componentKey: 'cle-button', fileName: 'Design System' } },
});
const carte = JSON.stringify({ name: 'Card', meta: { figma: { nodeId: '3:4', componentKey: 'cle-card', fileName: 'Design System' } } });

const demande = (branche: string, creeeLe: string): DemandeOuverte => ({ branche, url: `https://forge/${branche}`, creeeLe });

function forge(publiees: string[]) {
  const f = forgeEnMemoire(
    {
      main: { [CHEMIN]: contrat(1) },
      [BRANCHE_BUTTON]: { [CHEMIN]: contrat(2) },
      // La demande de Card part de main : elle hérite de Button v1 sans l'avoir écrit.
      [BRANCHE_CARD]: { [CHEMIN]: contrat(1), 'components/Card/Card.contract.json': carte },
    },
    [demande(BRANCHE_BUTTON, '2026-09-16T10:00:00Z'), demande(BRANCHE_CARD, '2026-09-17T10:00:00Z')],
  );
  f.publier = async ({ branche }) => {
    publiees.push(branche);
    return { url: 'https://forge/nouvelle', creeeLe: null };
  };
  return f;
}

const artefact = (version: number): RepositoryArtifact => ({ kind: 'component', filename: 'Button.contract.json', content: contrat(version), warnings: [] });

test('réexporter Button v2 déjà en demande rend « aucun changement » avec le lien de la demande de Button', async () => {
  const publiees: string[] = [];
  const resultat = await publishArtifact(forge(publiees), artefact(2));
  assert.deepEqual(publiees, [], 'aucune demande en double ne doit être ouverte');
  assert.equal(resultat.status, 'unchanged');
  assert.equal((resultat as { pullRequestUrl: string | null }).pullRequestUrl, `https://forge/${BRANCHE_BUTTON}`);
});

test('revenir à Button v1 ne renvoie pas à la demande de Card, étrangère à Button', async () => {
  const publiees: string[] = [];
  const resultat = await publishArtifact(forge(publiees), artefact(1));
  if (resultat.status === 'unchanged') {
    assert.notEqual(resultat.pullRequestUrl, `https://forge/${BRANCHE_CARD}`);
  }
});

test('le titre de la demande dit quel fichier elle écrit, même quand la base a changé depuis', async () => {
  const publiees: string[] = [];
  const f = forge(publiees);
  // La demande de Card est partie d'une base plus ancienne : le Button qu'elle porte diffère de la base et de l'export.
  const lire = f.lireFichier;
  f.lireFichier = async (chemin, ref) => (ref === BRANCHE_CARD && chemin === CHEMIN ? { contenu: contrat(0), version: {} } : lire(chemin, ref));
  f.demandesOuvertes = async () => [
    { ...demande(BRANCHE_BUTTON, '2026-09-16T10:00:00Z'), titre: 'UCM Exporter: export Button.contract.json' },
    { ...demande(BRANCHE_CARD, '2026-09-17T10:00:00Z'), titre: 'UCM Exporter: export Card.contract.json' },
  ];
  const resultat = await publishArtifact(f, artefact(2));
  assert.deepEqual(publiees, []);
  assert.equal((resultat as { pullRequestUrl: string | null }).pullRequestUrl, `https://forge/${BRANCHE_BUTTON}`);
});

/* Les demandes ouvertes avant le renommage du titre (« UCM Contract Exporter ») gardent le même préfixe de branche. */
function forgeAvecAnciensTitres(publiees: string[], titreButton: string, titreCard: string) {
  const f = forge(publiees);
  f.demandesOuvertes = async () => [
    { ...demande(BRANCHE_BUTTON, '2026-09-16T10:00:00Z'), titre: titreButton },
    { ...demande(BRANCHE_CARD, '2026-09-17T10:00:00Z'), titre: titreCard },
  ];
  return f;
}

test('une demande d\'export à l\'ancien titre garde son lien : réexporter Button v2 n\'ouvre pas de seconde demande', async () => {
  for (const [titreButton, titreCard] of [
    ['UCM Contract Exporter: export Button.contract.json', 'UCM Contract Exporter: export Card.contract.json'],
    ['UCM Exporter: export Button.contract.json', 'UCM Contract Exporter: export Card.contract.json'],
  ]) {
    const publiees: string[] = [];
    const resultat = await publishArtifact(forgeAvecAnciensTitres(publiees, titreButton, titreCard), artefact(2));
    assert.deepEqual(publiees, [], 'aucune demande en double ne doit être ouverte');
    assert.equal(resultat.status, 'unchanged');
    assert.equal((resultat as { pullRequestUrl: string | null }).pullRequestUrl, `https://forge/${BRANCHE_BUTTON}`);
  }
});

test('à l\'ancien titre, revenir au Button v1 hérité ne renvoie pas à la demande de Card', async () => {
  const publiees: string[] = [];
  const resultat = await publishArtifact(
    forgeAvecAnciensTitres(publiees, 'UCM Exporter: export Button.contract.json', 'UCM Contract Exporter: export Card.contract.json'),
    artefact(1),
  );
  if (resultat.status === 'unchanged') {
    assert.notEqual(resultat.pullRequestUrl, `https://forge/${BRANCHE_CARD}`);
  }
});

/* GitLab préfixe le titre d'une demande passée en brouillon : le fichier nommé reste celui de Card. */
for (const marque of ['Draft: ', '[Draft] ', '(Draft) ']) {
  for (const version of [1, 2]) {
    test(`${marque.trim()} sur la demande de Card : Button v${version} l'ignore`, async () => {
      const publiees: string[] = [];
      const f = forgeEnMemoire({
        main: { [CHEMIN]: contrat(2) },
        [BRANCHE_CARD]: { [CHEMIN]: contrat(1), 'components/Card/Card.contract.json': carte },
      }, [{ ...demande(BRANCHE_CARD, '2026-09-17T10:00:00Z'), titre: `${marque}UCM Exporter: export Card.contract.json` }]);
      f.publier = async ({ branche }) => {
        publiees.push(branche);
        return { url: 'https://forge/nouvelle', creeeLe: null };
      };
      const resultat = await publishArtifact(f, artefact(version));
      if (version === 1) {
        assert.equal(resultat.status, 'created');
        assert.equal(publiees.length, 1);
      } else {
        assert.equal(resultat.status, 'unchanged');
        assert.deepEqual(publiees, []);
        assert.equal((resultat as { pullRequestUrl: string | null }).pullRequestUrl, null);
      }
    });
  }
}
