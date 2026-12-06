/** La loi refuse les anciennes aides et les mentions écrites dans les plugins, hors exceptions techniques justifiées. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import ts from 'typescript';

const RACINE = path.resolve(__dirname, '..');
const LANGAGE = 'packages/plugin-socle/src/ui/langage.css';
const ANCIENNES_AIDES = new Set(['nomDeLayer', 'creerPuces', 'creerVariantEnPhrase', 'lieuDesVariants']);

interface Occurrence { readonly motif: string; readonly ligne: number }
interface Exception { readonly fichier: string; readonly motif: string; readonly raison: string }

const EXCEPTIONS: readonly Exception[] = [];

/** Les interpolations gardent un témoin de valeur ; leurs expressions se visitent séparément. */
function texteDuGabarit(noeud: ts.TemplateExpression): string {
  return noeud.head.text + noeud.templateSpans.map((partie) => '${…}' + partie.literal.text).join('');
}

/** Le contrôle porte sur la syntaxe des sources, sans recalculer une règle de mention du kit. */
export function occurrences(fichier: string, source: string): Occurrence[] {
  const trouvees: Occurrence[] = [];
  const ajouter = (motif: string, position: number): void => {
    trouvees.push({ motif, ligne: source.slice(0, position).split('\n').length });
  };
  const verifierLesStyles = (texte: string, position: number): void => {
    if (fichier === LANGAGE) return;
    const sansCommentaires = texte.replace(/\/\*[\s\S]*?\*\//g, (commentaire) => commentaire.replace(/[^\n]/g, ' '));
    for (const regle of sansCommentaires.matchAll(/([^{}]+)\{/g)) {
      if (/\.mention-[\w-]+/.test(regle[1])) ajouter('style de mention', position + regle.index!);
    }
    for (const lecture of sansCommentaires.matchAll(/var\(\s*(--teinte-(?:variants|piece))\b/g)) {
      ajouter(lecture[1], position + lecture.index!);
    }
  };
  if (fichier.endsWith('.css')) {
    verifierLesStyles(source, 0);
    return trouvees;
  }
  const arbre = ts.createSourceFile(fichier, source, ts.ScriptTarget.Latest, true);
  function visiter(noeud: ts.Node): void {
    if (ts.isIdentifier(noeud) && ANCIENNES_AIDES.has(noeud.text)) ajouter(noeud.text, noeud.getStart(arbre));
    if (ts.isStringLiteral(noeud) || ts.isNoSubstitutionTemplateLiteral(noeud) || ts.isTemplateExpression(noeud)) {
      const texte = ts.isTemplateExpression(noeud) ? texteDuGabarit(noeud) : noeud.text;
      const position = noeud.getStart(arbre);
      for (const paire of texte.matchAll(/\b[A-Z][A-Za-z0-9]*=[^\s,;]+/g)) ajouter(paire[0], position);
      for (const compte of texte.matchAll(/(?:\b\d+|\$\{…\})\s+variants\b/g)) ajouter(compte[0], position);
      if (/^--teinte-(?:variants|piece)$/.test(texte)) ajouter(texte, position);
      verifierLesStyles(texte, position);
    }
    ts.forEachChild(noeud, visiter);
  }
  visiter(arbre);
  return trouvees;
}

function fichiersDuDossier(dossier: string): string[] {
  return fs.readdirSync(dossier, { withFileTypes: true }).flatMap((entree) => {
    const fichier = path.join(dossier, entree.name);
    return entree.isDirectory() ? fichiersDuDossier(fichier) : /\.(?:ts|css)$/.test(entree.name) ? [fichier] : [];
  });
}

function fautes(sources: readonly { fichier: string; source: string }[], exceptions: readonly Exception[]): string[] {
  const restantes = [...exceptions];
  const refusees = sources.flatMap(({ fichier, source }) => occurrences(fichier, source).flatMap(({ motif, ligne }) => {
    const rang = restantes.findIndex((exception) => exception.fichier === fichier && exception.motif === motif && exception.raison.trim());
    if (rang < 0) return [`${fichier}:${ligne} : ${motif}`];
    restantes.splice(rang, 1);
    return [];
  }));
  return [...refusees, ...restantes.map(({ fichier, motif }) => `${fichier} : exception sans occurrence (${motif})`)];
}

test('les plugins construisent leurs mentions par le kit et le socle', () => {
  const plugins = fs.readdirSync(path.join(RACINE, 'packages')).filter((nom) => nom.startsWith('plugin-'));
  const sources = plugins.flatMap((plugin) => fichiersDuDossier(path.join(RACINE, 'packages', plugin, 'src')))
    .map((fichier) => ({ fichier: path.relative(RACINE, fichier).replace(/\\/g, '/'), source: fs.readFileSync(fichier, 'utf8') }));
  assert.ok(sources.some(({ fichier }) => fichier === LANGAGE));
  assert.ok(sources.some(({ fichier }) => fichier.startsWith('packages/plugin-architect/src/')));
  assert.deepEqual(fautes(sources, EXCEPTIONS), []);
});

test('la loi attrape chaque ancienne aide, les paires, les comptes et les styles hors commentaires', () => {
  for (const nom of ['nomDeLayer', 'creerPuces', 'creerVariantEnPhrase', 'lieuDesVariants']) {
    assert.ok(occurrences('essai.ts', `import { ${nom} as aide } from './aide';`).some(({ motif }) => motif === nom));
    assert.ok(occurrences('essai.ts', `${nom}();`).some(({ motif }) => motif === nom));
  }
  assert.deepEqual(occurrences('essai.ts', "const a = 'Type=Default'; const b = `Size=${taille}`; const c = '18 variants'; const d = `${nombre} variants`; ").map(({ motif }) => motif),
    ['Type=Default', 'Size=${…}', '18 variants', '${…} variants']);
  const css = '.mention-piece { color: red; } .ailleurs { color: var(--teinte-variants); border-color: var(--teinte-piece); }';
  const attendus = ['style de mention', '--teinte-variants', '--teinte-piece'];
  assert.deepEqual(occurrences('essai.css', css).map(({ motif }) => motif), attendus);
  assert.deepEqual(occurrences('essai.ts', `const css = ${JSON.stringify(css)};`).map(({ motif }) => motif), attendus);
  assert.deepEqual(occurrences('essai.ts', "style.getPropertyValue('--teinte-piece'); style.getPropertyValue('--teinte-variants');").map(({ motif }) => motif), ['--teinte-piece', '--teinte-variants']);
  assert.deepEqual(occurrences(LANGAGE, css), []);
  assert.deepEqual(occurrences('essai.ts', '// nomDeLayer(); Type=Default 18 variants\n/* creerPuces(); */ const nom = "sobre";'), []);
  assert.deepEqual(occurrences('essai.css', `/* ${css} */`), []);
  assert.deepEqual(occurrences('essai.ts', 'const a = `${nombre + 1} variants`;').map(({ motif }) => motif), ['${…} variants']);
});

test('une exception couvre une occurrence et refuse une entrée morte ou sans raison', () => {
  const source = { fichier: 'essai.ts', source: "const nom = 'Type=Default';" };
  const exception = { fichier: source.fichier, motif: 'Type=Default', raison: 'Nom technique de Figma.' };
  assert.deepEqual(fautes([source], [exception]), []);
  assert.equal(fautes([], [exception]).length, 1);
  assert.equal(fautes([source], [{ ...exception, raison: '' }]).length, 2);
  assert.equal(fautes([{ ...source, source: source.source.repeat(2) }], [exception]).length, 1);
});
