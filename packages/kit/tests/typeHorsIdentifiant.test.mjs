import assert from 'node:assert/strict';
import test from 'node:test';
import path from 'node:path';
import { fichiersDeSortie } from '../src/lecteurs/fichiers-de-sortie.mjs';

const REGLAGE = { format: 'typescript', decoupage: 'type', resolution: 'valeurs', dossier: 'src/tokens' };
const IDENTIFIANT = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

function verifier(type) {
  const document = { poids: { gras: { $type: type, $value: 700 } } };
  const resultat = fichiersDeSortie(document, REGLAGE);
  if ('refus' in resultat) {
    assert.ok(resultat.refus.some((r) => r.chemin === 'poids.gras'), 'le refus nomme le token');
    return;
  }
  for (const fichier of resultat.fichiers) {
    const nom = /^export const (.*) = \{$/m.exec(fichier.contenu)?.[1] ?? '';
    assert.match(nom, IDENTIFIANT, `export TypeScript invalide : ${nom}`);
    const relatif = path.posix.relative('src/tokens', path.posix.normalize(fichier.chemin));
    assert.ok(!relatif.startsWith('..') && !relatif.includes('/'), `chemin hors du dossier : ${fichier.chemin}`);
  }
}

test('un $type font-weight donne un export valide ou un refus qui nomme le token', () => verifier('font-weight'));
test('un $type ../x ne sort pas du dossier de sortie', () => verifier('../x'));
