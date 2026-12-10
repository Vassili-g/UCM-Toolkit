/**
 * Style Dictionary 5, à la version exacte que le consommateur de référence
 * installe, lit ce que `exportTokens.ts` écrit.
 *
 * Le JSON sérialisé est écrit sur disque, construit par le groupe `css`
 * standard augmenté d'un transform de durée, et le test lit le CSS que Style
 * Dictionary écrit à son tour. Il ne lit pas la configuration du Playground :
 * la preuve qu'elle compile est son propre build.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { cssDeStyleDictionary, declarations, defautsDuCss } from './aides/acceptationDesTokens';
import { exportsDeTaille } from './aides/exportFiltreDeTaille';
import { indexerTokensDtcg } from '@ucm-kit/core/lecteurs';
import { exporterLeFichier, fichierDeVariables } from './fichierDeVariables';
import type { ProfilColorimetrique } from './fichierDeVariables';

/**
 * Le fichier simulé sans sa boucle d'alias. Figma refuse de créer une boucle,
 * et Style Dictionary refuse de construire un fichier qui en porte une.
 */
function fichierSansBoucle() {
  const fichier = fichierDeVariables();
  fichier.variables = fichier.variables.filter((variable) => !variable.id.startsWith('boucle-'));
  return fichier;
}

for (const profil of ['SRGB', 'DISPLAY_P3'] as ProfilColorimetrique[]) {
  test(`${profil} : Style Dictionary construit l’export sans défaut, une déclaration par token`, async () => {
    const { content } = await exporterLeFichier({ profil, fichier: fichierSansBoucle() });
    const { css, erreur } = await cssDeStyleDictionary(content);

    assert.equal(erreur, null);
    assert.deepEqual(defautsDuCss(css!, JSON.parse(content)), []);
    // 50 feuilles sans la boucle, moins `keys.__proto__.primary`.
    assert.equal(declarations(css!).size, 49);
  });
}

test('une référence reste une var() dans le CSS, et un littéral structuré devient une valeur CSS', async () => {
  const { content } = await exporterLeFichier({ fichier: fichierSansBoucle() });
  const ecrites = declarations((await cssDeStyleDictionary(content)).css!);

  assert.equal(ecrites.get('--brand-tokens-primary-chain'), 'var(--brand-tokens-primary-default)');
  assert.equal(ecrites.get('--primitives-color-half'), 'rgba(255, 255, 255, 0.5)');
  assert.equal(ecrites.get('--primitives-dimensions-0-5'), '0.5px');
  assert.equal(ecrites.get('--primitives-fontweight-bold'), '700');
});

test('les trois types de la version 2 deviennent des valeurs CSS', async () => {
  const { content } = await exporterLeFichier({ fichier: fichierSansBoucle() });
  const ecrites = declarations((await cssDeStyleDictionary(content)).css!);

  assert.equal(ecrites.get('--primitives-fontfamily-base'), "'Open Sans'");
  assert.equal(ecrites.get('--primitives-timing-fast'), '0.20000000298023224s');
  assert.equal(ecrites.get('--primitives-easing-overshoot'), 'cubic-bezier(0.34, 1.56, 0.64, 1)');
  assert.equal(ecrites.get('--semantic-motion-duration'), 'var(--primitives-timing-fast)');
  assert.equal(ecrites.get('--semantic-motion-easing'), 'var(--primitives-easing-overshoot)');
});

test('Style Dictionary refuse un fichier qui porte une boucle d’alias', async () => {
  // Le même fichier, boucle comprise. En verbosité silencieuse, Style Dictionary
  // ne nomme pas la boucle ; les deux tests sans elle construisent sans erreur.
  const { content } = await exporterLeFichier();
  const { erreur } = await cssDeStyleDictionary(content);

  assert.match(erreur ?? '', /Reference Errors/);
});

/** P23, 1.10 : les exports filtrés de la fixture de 1.2 traversent Style Dictionary comme l'export sans choix. */
for (const nom of ['sans choix', 'filtré, library décochée', 'filtré, library décochée puis cochée']) {
  test(`fixture de taille, ${nom} : Style Dictionary construit l’export sans défaut, une déclaration par feuille`, async () => {
    const { complet, filtres } = exportsDeTaille();
    const export_ = [complet, ...filtres].find((e) => e.nom === nom)!;
    const { css, erreur } = await cssDeStyleDictionary(export_.content);

    assert.equal(erreur, null);
    assert.deepEqual(defautsDuCss(css!, export_.tokens), []);
    assert.equal(declarations(css!).size, indexerTokensDtcg(export_.tokens).size);
  });
}
