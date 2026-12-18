/**
 * Les catalogues de `src/ui/textes/*.ts` écrivent les termes de Figma en
 * anglais, même pour un Figma en français (CONTRIBUTING.md, « Mots »), et
 * n'emploient pas le glyphe « · ». La loi refuse la traduction française d'un
 * terme de Figma dans un texte d'écran : « portée » pour scope, « calque » pour
 * layer, « fond de cadre » et « fond de forme » pour fill, « contour » pour
 * stroke, « bibliothèque » pour library.
 *
 * `EXCEPTIONS` liste les occurrences d'avant la loi et les termes demandés par le mainteneur, par fichier, entrée et mot.
 * Les lots d'interface la vident : une exception qui ne correspond plus à rien
 * est refusée à son tour, pour que la liste ne garde pas d'entrée morte.
 *
 * Borne : la loi lit les littéraux d'un fichier, hors commentaires, et rattache
 * chacun à la première clé de sa ligne. Les noms des variables interpolées ne
 * sont pas des textes affichés.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import ts from 'typescript';

const racine = path.resolve(__dirname, '..');
const CATALOGUES = path.join(racine, 'src', 'ui', 'textes');
/** Les phrases des constats sont dans le kit : la même loi les lit là. */
const PHRASES_DU_KIT = path.join(racine, '..', 'kit', 'src', 'controles', 'textesDesConstats.ts');

for (const catalogue of ['structure.ts', 'questions.ts', 'corrections.ts', 'ignores.ts']) {
  test(`${catalogue} ne contient aucune tournure refusée dans les cartes`, () => {
    const source = ts.createSourceFile(catalogue, fs.readFileSync(path.join(CATALOGUES, catalogue), 'utf8'), ts.ScriptTarget.Latest, true);
    const refusees: string[] = [];
    const lire = (noeud: ts.Node): void => {
      if (ts.isStringLiteral(noeud) || ts.isNoSubstitutionTemplateLiteral(noeud) || ts.isTemplateHead(noeud) || ts.isTemplateMiddle(noeud) || ts.isTemplateTail(noeud)) {
        if (/\battend\b|peinture|mélange|Cette variante est|indiquée?|listés/iu.test(noeud.text)) {
          const ligne = source.getLineAndCharacterOfPosition(noeud.getStart(source)).line + 1;
          refusees.push(`${catalogue}:${ligne} ${noeud.text}`);
        }
      }
      ts.forEachChild(noeud, lire);
    };
    lire(source);
    assert.deepEqual(refusees, []);
  });
}

import { fautes, GLYPHE, type Exception } from '../../plugin-socle/tests/aides/loiDuVocabulaire';

/** Les occurrences d'avant la loi et les termes demandés par le mainteneur. */
const EXCEPTIONS: readonly Exception[] = [
  { fichier: 'arbre.ts', entree: "perimetre", mot: GLYPHE },
  { fichier: 'arbre.ts', entree: "'calque-explicite'", mot: "calque" },
  { fichier: 'arbre.ts', entree: "'calque-explicite'", mot: "calque" },
  { fichier: 'arbre.ts', entree: "'calque-herite'", mot: "calque" },
  // Identifiant de la cause de limite du kit (`calques-non-lus`), pas un texte affiché.
  { fichier: 'textesDesConstats.ts', entree: "'calques-non-lus'", mot: "calques" },
  { fichier: 'arbre.ts', entree: "'calque-herite'", mot: "calque" },
  { fichier: 'fiche.ts', entree: "modeEtOrigine", mot: GLYPHE },
  { fichier: 'fiche.ts', entree: "action", mot: "bibliothèque" },
  { fichier: 'nomenclature.ts', entree: "suiventSurTotal", mot: GLYPHE },
  { fichier: 'nomenclature.ts', entree: "collectionsReconnues", mot: GLYPHE },
  { fichier: 'nomenclature.ts', entree: "?", mot: GLYPHE },
  // Second séparateur du même template préexistant, désormais lu hors de son interpolation.
  { fichier: 'nomenclature.ts', entree: "?", mot: GLYPHE },
  { fichier: 'nomenclature.ts', entree: "?", mot: GLYPHE },
  { fichier: 'nomenclature.ts', entree: "fichiersUtilisateurs", mot: "bibliothèque" },
  { fichier: 'nomenclature.ts', entree: "filtrerAvecNombre", mot: GLYPHE },
  { fichier: 'nomenclature.ts', entree: "?", mot: GLYPHE },
  { fichier: 'nomenclature.ts', entree: "detailAvecIndice", mot: GLYPHE },
  // « · {n} différence gardée » de la ligne d'une paire de groupes (5.7-D), texte validé par la maquette.
  { fichier: 'nomenclature.ts', entree: "detailDeLaPaire", mot: GLYPHE },
  // « · {n} différence gardée » de la ligne d'un jeu de styles (5.14), texte validé par la maquette.
  { fichier: 'nomenclature.ts', entree: "detailDuJeu", mot: GLYPHE },
  { fichier: 'nomenclature.ts', entree: "sectionPlusTard", mot: GLYPHE },
  { fichier: 'nomenclature.ts', entree: "autresPistes", mot: GLYPHE },
  { fichier: 'nomenclature.ts', entree: "pastilleUcmDeCategorie", mot: GLYPHE },
  { fichier: 'nomenclature.ts', entree: "texte", mot: GLYPHE },
  { fichier: 'nomenclature.ts', entree: "titreARenommer", mot: GLYPHE },
  { fichier: 'nomenclature.ts', entree: "titreDejaEmploye", mot: GLYPHE },
];

test('les catalogues n’emploient ni la traduction française d’un terme de Figma, ni « · », hors de la liste d’exceptions', () => {
  const catalogues = fs.readdirSync(CATALOGUES).filter((nom) => nom.endsWith('.ts'));
  assert.ok(catalogues.includes('arbre.ts') && catalogues.includes('nomenclature.ts'), 'src/ui/textes/ n’est plus balayé');
  const sources = [...catalogues.map((nom) => ({ nom, chemin: path.join(CATALOGUES, nom) })), { nom: 'textesDesConstats.ts', chemin: PHRASES_DU_KIT }];
  const reperees = sources.flatMap(({ nom, chemin }) => fautes(nom, fs.readFileSync(chemin, 'utf8'), EXCEPTIONS));
  assert.deepEqual(reperees, []);
});

test('la loi refuse « portée » et ses voisins hors de sa liste, et lit la clé de la ligne', () => {
  const source = "export const T = {\n  etiquette: 'Portées',\n  autre: `${n} calque${n > 1 ? 's' : ''}`,\n  // portée dans un commentaire\n  sobre: 'Scopes',\n  point: 'a · b',\n};\n";
  assert.deepEqual(fautes('essai.ts', source, []).map((faute) => faute.split(' : ')[0]), ['essai.ts etiquette portées', 'essai.ts autre calque', 'essai.ts point ·']);
  assert.deepEqual(fautes('essai.ts', source, [
    { fichier: 'essai.ts', entree: 'etiquette', mot: 'portées' }, { fichier: 'essai.ts', entree: 'autre', mot: 'calque' }, { fichier: 'essai.ts', entree: 'point', mot: GLYPHE },
  ]), []);
  assert.deepEqual(fautes('essai.ts', 'x = { sobre: \'Scopes\' };', [{ fichier: 'essai.ts', entree: 'sobre', mot: 'portée' }]).length, 1);
});
