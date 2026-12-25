/**
 * Seul `src/ecriture/` écrit dans le document. Aucun autre fichier de `src/`
 * hors de l'interface n'appelle une création, une suppression, un setter de
 * variable, un import de composant ou de style, une écriture de données, un
 * point d'annulation ou le chargement de toutes les pages, ne change la
 * sélection, la page courante ni la vue, et aucun fichier de `src/`, interface
 * comprise, n'importe `template/ecriture` du socle. `src/ui/` est exclu du
 * balayage des appels : l'iframe n'a pas de global `figma`, et ses
 * `appendChild` construisent le panneau du plugin.
 *
 * Seule `creerUneVariableAliasee`, dans `ecriture/variables.ts`, appelle `createVariable` : la préparation d'un composant et la
 * création de C82 passent par elle.
 *
 * Seul `ecriture/textes-modifiables.ts` appelle `addComponentProperty` et `deleteComponentProperty` : C104 crée la propriété de texte d'un texte que le
 * designer rend modifiable, et la retire si une liaison est refusée (P57, lot 2.3).
 *
 * Trois fichiers importent une variable par sa clé : `lecture.ts`, pour lire la
 * cible d'un alias que Figma ne rend pas par son identifiant et les valeurs d'un
 * groupe de library que le mode Tokens ouvre, `ecriture/liaisons.ts`, pour la
 * variable cible d'une liaison, et `ecriture/structure.ts`, pour la cible d'une
 * correction de mode ou de valeur saisie. Seul `ecriture/selection.ts` change la sélection.
 *
 * `clientStorage` reçoit la taille de la fenêtre et les préférences du
 * designer, et `figma.ui.resize` redimensionne la fenêtre du plugin.
 *
 * Ce que Nomenclature s'interdit dans ses propres fichiers, y compris dans
 * `src/ecriture/noms.ts`, est dans `loiDEcritureDesNoms.test.ts`.
 *
 * Borne : la loi lit le texte ligne à ligne. Une écriture par crochets ou
 * répartie sur deux lignes lui échappe ; les doubles de `figmaDeTest.ts`
 * couvrent l'exécution.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const racine = path.resolve(__dirname, '..');
const SOURCE = path.join(racine, 'src');
const ECRITURE = path.join(SOURCE, 'ecriture');

const INTERDITS: { motif: RegExp; quoi: string }[] = [
  { motif: /(?:figma|api)\.create[A-Z]\w*\s*\(/, quoi: 'création de node' },
  { motif: /\.remove\s*\(/, quoi: 'suppression' },
  { motif: /\.set(Shared)?PluginData\s*\(/, quoi: 'écriture de plugin data' },
  { motif: /\.appendChild\s*\(|\.insertChild\s*\(/, quoi: 'déplacement de node' },
  { motif: /setValueForMode|setBoundVariable|setExplicitVariableMode|setVariableCodeSyntax|removeOverride/, quoi: 'setter de variable' },
  { motif: /createVariable|extend\s*\(|addMode|renameMode|removeMode/, quoi: 'création ou modification de collection' },
  { motif: /import(Component|ComponentSet|Style)ByKeyAsync/, quoi: 'import de composant ou de style' },
  { motif: /loadAllPagesAsync|commitUndo/, quoi: 'chargement de toutes les pages ou point d’annulation' },
  { motif: /\.(fills|strokes|effects|name|characters|x|y|opacity|visible|description|scopes|hiddenFromPublishing)\s*[-+*/]?=(?!=)/, quoi: 'propriété de node ou de variable' },
  { motif: /(?<!figma\.ui)\.resize\s*\(/, quoi: 'dimension de node' },
  { motif: /loadAsync|triggerUndo|setProperties|swapComponent|addComponentProperty|deleteComponentProperty|editComponentProperty/, quoi: 'écriture d’une propriété de composant' },
  { motif: /\.selection\s*=(?!=)|currentPage\s*=(?!=)|viewport\.(?:center|zoom)\s*=(?!=)|setCurrentPageAsync|scrollAndZoomIntoView/, quoi: 'page courante, sélection ou vue du designer' },
];

/** Les fichiers `.ts` de `src/`, sans `src/ecriture/` (le domicile de l'écriture), et sans l'interface sauf si `avecInterface`. */
function fichiers(dossier: string, avecInterface = false): string[] {
  return fs.readdirSync(dossier, { withFileTypes: true }).flatMap((entree) => {
    const chemin = path.join(dossier, entree.name);
    if (chemin === ECRITURE) return [];
    if (entree.isDirectory()) return entree.name === 'ui' && !avecInterface ? [] : fichiers(chemin, avecInterface);
    return chemin.endsWith('.ts') ? [chemin] : [];
  });
}

test('hors de src/ecriture/, aucun fichier du sandbox ni du noyau n’écrit dans le document', () => {
  const balayes = fichiers(SOURCE);
  assert.ok(balayes.some((fichier) => fichier.endsWith('code.ts')), 'src/code.ts n’est plus balayé');
  const fautes: string[] = [];
  for (const fichier of balayes) {
    fs.readFileSync(fichier, 'utf8').split('\n').forEach((ligne, rang) => {
      const nu = ligne.trim();
      if (nu.startsWith('*') || nu.startsWith('//') || nu.startsWith('/*')) return;
      for (const { motif, quoi } of INTERDITS) if (motif.test(ligne)) fautes.push(`${path.relative(racine, fichier)}:${rang + 1} ${quoi}`);
    });
  }
  assert.deepEqual(fautes, []);
});

test('hors de src/ecriture/, aucun fichier de src/ n’importe l’écriture du socle', () => {
  const importeurs = fichiers(SOURCE, true).filter((fichier) => /template\/ecriture/.test(fs.readFileSync(fichier, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')));
  assert.deepEqual(importeurs.map((fichier) => path.relative(racine, fichier)), []);
});

test('dans le socle, seul template/ecriture.ts copie une variante de composant', () => {
  const socle = path.resolve(racine, '../plugin-socle/src/composant');
  const appelants = fs.readdirSync(socle, { recursive: true }).filter((nom): nom is string => typeof nom === 'string' && nom.endsWith('.ts'))
    .filter((nom) => /\.clone\s*\(/.test(fs.readFileSync(path.join(socle, nom), 'utf8')))
    .map((nom) => nom.split(path.sep).join('/'));
  assert.deepEqual(appelants, ['template/ecriture.ts']);
});

test('seule la lecture importe une variable, par sa clé', () => {
  const importateurs = fichiers(SOURCE).filter((fichier) => {
    const texte = fs.readFileSync(fichier, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    return /importVariableByKeyAsync/.test(texte);
  });
  assert.deepEqual(importateurs.map((fichier) => path.relative(SOURCE, fichier).split(path.sep).join('/')).sort(), ['lecture.ts']);
});

test('dans src/ecriture/, seuls liaisons.ts et structure.ts importent une variable et seul selection.ts change la sélection', () => {
  const lire = (fichier: string): string => fs.readFileSync(path.join(ECRITURE, fichier), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const fichiersDEcriture = fs.readdirSync(ECRITURE).filter((nom) => nom.endsWith('.ts'));
  assert.deepEqual(fichiersDEcriture.filter((nom) => /importVariableByKeyAsync/.test(lire(nom))).sort(), ['liaisons.ts', 'structure.ts']);
  assert.deepEqual(fichiersDEcriture.filter((nom) => /\.selection\s*=(?!=)/.test(lire(nom))), ['selection.ts']);
});

test('dans src/ecriture/, seule creerUneVariableAliasee appelle createVariable', () => {
  const sansCommentaires = (texte: string): string => texte.replace(/\r\n/g, '\n').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const appel = /\.createVariable\s*\(/;
  const fichiersDEcriture = fs.readdirSync(ECRITURE).filter((nom) => nom.endsWith('.ts'));
  const appelants = fichiersDEcriture.filter((nom) => appel.test(sansCommentaires(fs.readFileSync(path.join(ECRITURE, nom), 'utf8'))));
  assert.deepEqual(appelants, ['variables.ts']);
  const texte = sansCommentaires(fs.readFileSync(path.join(ECRITURE, 'variables.ts'), 'utf8'));
  const debut = texte.indexOf('export function creerUneVariableAliasee');
  assert.ok(debut >= 0, 'creerUneVariableAliasee n’est plus exportée');
  const fin = texte.indexOf('\n}\n', debut);
  assert.ok(fin > debut);
  assert.ok(appel.test(texte.slice(debut, fin)), 'createVariable n’est plus appelé dans creerUneVariableAliasee');
  assert.ok(!appel.test(texte.slice(0, debut) + texte.slice(fin)), 'createVariable est appelé hors de creerUneVariableAliasee');
});

test('dans src/ecriture/, seul textes-modifiables.ts crée ou retire une propriété de composant', () => {
  const sansCommentaires = (texte: string): string => texte.replace(/\r\n/g, '\n').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const fichiersDEcriture = fs.readdirSync(ECRITURE).filter((nom) => nom.endsWith('.ts'));
  const appelants = fichiersDEcriture.filter((nom) => /\.(?:add|delete|edit)ComponentProperty\s*\(/.test(sansCommentaires(fs.readFileSync(path.join(ECRITURE, nom), 'utf8'))));
  assert.deepEqual(appelants, ['textes-modifiables.ts']);
  const texte = sansCommentaires(fs.readFileSync(path.join(ECRITURE, 'textes-modifiables.ts'), 'utf8'));
  assert.ok(/\.addComponentProperty\s*\(\s*nom,\s*'TEXT'/.test(texte), 'la propriété créée n’est plus de type TEXT');
  assert.ok(!/editComponentProperty/.test(texte), 'une propriété existante ne se modifie pas');
});

test('seuls le routage et l’aperçu exportent une image', () => {
  const exportateurs = fichiers(SOURCE).filter((fichier) => {
    const texte = fs.readFileSync(fichier, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    return /exportAsync/.test(texte);
  });
  assert.deepEqual(exportateurs.map((fichier) => path.relative(SOURCE, fichier)).filter((fichier) => fichier !== 'code.ts'), ['apercu.ts']);
});

test('le noyau ne lit ni Figma, ni le DOM, ni UCM, sauf la conversion de couleur d’espace.ts', () => {
  const noyau = ['modele.ts', 'groupes.ts', 'indexation.ts', 'resolution.ts', 'diagnostics.ts', 'copie.ts', 'composant.ts'];
  const fautes: string[] = [];
  for (const nom of noyau) {
    const texte = fs.readFileSync(path.join(SOURCE, nom), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    if (/\bfigma\./.test(texte)) fautes.push(`${nom} lit figma`);
    if (/\b(document|window)\./.test(texte)) fautes.push(`${nom} lit le DOM`);
    if (/from '(@ucm-kit|ucm-couleur)/.test(texte)) fautes.push(`${nom} importe une intégration UCM`);
  }
  assert.deepEqual(fautes, []);
});

test('aucune règle ne dépend d’un nom de collection réservé', () => {
  const noyau = fichiers(SOURCE);
  const fautes = noyau.filter((fichier) => /['"](usage|theme|brand|brands|primitives|color-brands|color-utilities|utility|layout|layouts|components)['"]/.test(fs.readFileSync(fichier, 'utf8')));
  assert.deepEqual(fautes.map((fichier) => path.relative(racine, fichier)), []);
});
