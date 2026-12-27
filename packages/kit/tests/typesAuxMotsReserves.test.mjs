/** Un `$type` égal à un mot réservé de TypeScript donne un fichier qui compile, ou un refus. */
import assert from 'node:assert/strict';
import test from 'node:test';

import ts from 'typescript';
import { fichiersDeSortie } from '../src/lecteurs/fichiers-de-sortie.mjs';

/** Les erreurs de syntaxe que le compilateur TypeScript relève dans un fichier rendu. */
function erreursDeSyntaxe(contenu) {
  const sortie = ts.transpileModule(contenu, { reportDiagnostics: true, compilerOptions: { module: ts.ModuleKind.ESNext } });
  return (sortie.diagnostics ?? []).map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'));
}

function verifier(type, decoupage) {
  const document = { a: { $type: type, $value: 1 } };
  const resultat = fichiersDeSortie(document, { format: 'typescript', decoupage, resolution: 'valeurs', dossier: 'src/tokens' })
;
  if ('refus' in resultat) {
    assert.ok(resultat.refus.some((r) => r.chemin === 'a' && r.raison === 'type-illisible'), 'le refus type-illisible nomme le token');
    return;
  }
  for (const fichier of resultat.fichiers) {
    assert.deepEqual(erreursDeSyntaxe(fichier.contenu), [], `${fichier.chemin} ne compile pas :\n${fichier.contenu}`);
  }
}

for (const type of ['class', 'default', 'enum', 'new']) {
  test(`un $type ${type} découpé par type donne un .ts qui compile ou un refus type-illisible`, () => verifier(type, 'type'));
}
test('un $type default en fichier unique donne un tokens.ts qui compile ou un refus type-illisible', () => verifier('default', 'fichier-unique'));
test('témoin : un $type number donne un .ts qui compile', () => verifier('number', 'type'));
