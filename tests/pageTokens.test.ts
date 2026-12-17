/**
 * La page `FORMAT-TOKENS-UCM.html` commitée correspond à ce que le générateur écrit aujourd'hui, elle est autonome, chaque champ des
 * styles du kit et chaque extension `com.ucm.*` du kit y a sa ligne, et chaque exemple est la valeur que le moteur de l'Exporter écrit
 * au chemin de sa ligne. La génération exécute le moteur sur le fichier de démonstration : elle se fait une fois par fichier de test.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  EXTENSION_ALIAS_OPACITE_TOKENS, EXTENSION_AXE_TOKENS, EXTENSION_AXES_TOKENS, EXTENSION_ID_TOKENS, EXTENSION_MODES_TOKENS, EXTENSION_SELECTION_TOKENS,
  EXTENSION_STYLE_FIGMA, EXTENSION_SURCHARGES_TOKENS, EXTENSION_VERSION_TOKENS,
} from '@ucm-kit/core/format';
import { fichiersDeSortie } from '@ucm-kit/core/lecteurs';
import { CHAMPS_DES_STYLES } from '@ucm-kit/core/referentiel';

import { tokensDeDemonstration } from '../docs/inventaire/tokens/demonstration';
import { CHEMIN_DE_LA_PAGE_TOKENS, enUneLigne, exemplesDeLaPageTokens, genererPageTokens, valeurDuChemin } from '../docs/inventaire/tokens/generer-page-tokens';

const sansRetourChariot = (texte: string): string => texte.replace(/\r\n/g, '\n');
const echapper = (texte: string): string => texte.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

let page: string | undefined;
const generee = (): string => (page ??= genererPageTokens());

/** Le texte d'une section, de son titre à la suivante. */
function section(id: string): string {
  const debut = generee().indexOf(`<section id="${id}">`);
  assert.ok(debut >= 0, `la section ${id} manque`);
  return generee().slice(debut, generee().indexOf('</section>', debut));
}

test('la page des tokens commitée est à jour', () => {
  const commitee = sansRetourChariot(readFileSync(CHEMIN_DE_LA_PAGE_TOKENS, 'utf8'));
  assert.ok(commitee === generee(), "La vue n'est plus à jour. Lancez `npm run vues`.");
});

test('la page des tokens est autonome : ni ressource chargée, ni adresse, ni mode sombre', () => {
  const texte = generee();
  assert.deepEqual(texte.match(/\bsrc=|<link|@import|<script/g), null);
  assert.deepEqual([...texte.matchAll(/url\([^)]{0,20}/g)].map((trouve) => trouve[0]), [], 'une feuille de style charge une ressource');
  assert.deepEqual([...new Set([...texte.matchAll(/https?:\/\/[^"' )<\\]*/g)].map((trouve) => trouve[0]))], []);
  assert.deepEqual(texte.match(/prefers-color-scheme|data-theme|color-scheme/g), null);
});

test('chaque champ des styles de texte et d’ombre du kit a sa ligne dans la table de sa sorte', () => {
  const styles = section('styles');
  for (const [sorte, id] of [['texte', 'texte'], ['ombre', 'ombre']] as const) {
    for (const { champ, libelle } of CHAMPS_DES_STYLES[sorte]) {
      const debut = styles.indexOf(`<tr id="${id}-${champ}">`);
      assert.ok(debut >= 0, `${sorte} : le champ ${champ} n'a pas de ligne`);
      assert.ok(styles.slice(debut, styles.indexOf('</tr>', debut)).includes(`« ${libelle} »`), `${sorte} : la ligne de ${champ} ne porte pas son libellé « ${libelle} »`);
    }
  }
});

test('chaque extension com.ucm.* du kit a sa ligne dans la section des extensions', () => {
  const extensions = section('extensions');
  for (const cle of [EXTENSION_VERSION_TOKENS, EXTENSION_AXES_TOKENS, EXTENSION_AXE_TOKENS, EXTENSION_MODES_TOKENS, EXTENSION_SURCHARGES_TOKENS,
    EXTENSION_ALIAS_OPACITE_TOKENS, EXTENSION_ID_TOKENS, EXTENSION_SELECTION_TOKENS, EXTENSION_STYLE_FIGMA]) {
    assert.ok(extensions.includes(`<tr id="extension-${cle}">`), `${cle} n'a pas de ligne`);
  }
});

test('chaque exemple de la page est la valeur que le moteur écrit au chemin de sa ligne', () => {
  const exemples = exemplesDeLaPageTokens();
  const document = tokensDeDemonstration().document;
  const deLaDemonstration = exemples.filter(({ source }) => source === 'demonstration');
  assert.ok(deLaDemonstration.length > 40, `la page ne cite que ${deLaDemonstration.length} exemples du moteur`);
  for (const { chemin, valeur, affichage } of deLaDemonstration) {
    assert.deepEqual(valeurDuChemin(document, chemin), valeur, `le moteur n'écrit plus la valeur de la ligne ${JSON.stringify(chemin)}`);
    if (affichage === 'cellule') assert.ok(generee().includes(echapper(enUneLigne(valeur))), `la page ne montre plus la valeur de ${JSON.stringify(chemin)}`);
  }
  // Deux lignes tenues à la main : l'interligne converti d'un style et la valeur du mode par défaut d'une feuille.
  assert.equal(valeurDuChemin(document, ['styles', 'typography', 'corps', 'texte', '$value', 'lineHeight']), 1.5);
  assert.deepEqual(valeurDuChemin(document, ['theme', 'surface', 'background', '$value']), valeurDuChemin(document, ['theme', 'surface', 'background', '$extensions', EXTENSION_MODES_TOKENS, 'light']));
});

test('la section des fichiers pour le code montre ce que fichiersDeSortie écrit sur le fichier de démonstration', () => {
  const document = tokensDeDemonstration().document;
  const parType = fichiersDeSortie(document, { format: 'typescript', decoupage: 'type', resolution: 'valeurs', dossier: 'src/tokens' });
  const unique = fichiersDeSortie(document, { format: 'json', decoupage: 'fichier-unique', resolution: 'valeurs', dossier: 'src/tokens' });
  assert.ok(!('refus' in parType) && !('refus' in unique), 'le fichier de démonstration est refusé');
  const couleur = parType.fichiers.find(({ chemin }) => chemin === 'src/tokens/color.ts');
  assert.ok(couleur, 'src/tokens/color.ts manque');
  assert.ok(section('sorties').includes(echapper(couleur.contenu.trimEnd())), 'la section ne montre plus color.ts tel que le kit l’écrit');
  const sortie = JSON.parse(unique.fichiers[0].contenu);
  const deLaSortie = exemplesDeLaPageTokens().filter(({ source }) => source === 'sortie');
  assert.equal(deLaSortie.length, 11, 'un $type de la section a perdu son exemple');
  for (const { chemin, valeur } of deLaSortie) {
    assert.deepEqual(valeurDuChemin(sortie, chemin), valeur, `la sortie n'écrit plus la valeur de ${JSON.stringify(chemin)}`);
    assert.ok(section('sorties').includes(echapper(enUneLigne(valeur))), `la section ne montre plus la valeur de ${JSON.stringify(chemin)}`);
  }
});

test('un chemin que le moteur n’écrit pas fait échouer la ligne', () => {
  assert.throws(() => valeurDuChemin(tokensDeDemonstration().document, ['styles', 'typography', 'absent', '$value']), /n'écrit rien au chemin/);
});
