/**
 * La version du format de tokens : où elle se lit, et les cinq états qu'elle
 * donne à un fichier.
 *
 * `etatDuFormatDeTokens` est l'unique lecture de la marque. Le contrôle du
 * repository l'appelle avant de lire un seul token, et le plugin l'appelle pour
 * annoncer la version dans la pull request : deux lectures de la même marque
 * divergeraient sans que rien ne le dise.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  EXTENSION_VERSION_TOKENS,
  EXTENSION_STYLE_FIGMA,
  TOKENS_FORMAT_VERSION,
  VERSIONS_DE_TOKENS_LUES,
  etatDuFormatDeTokens,
  valeurDuToken,
  prefixeReserveAuxStyles,
} from '../src/format/tokens';
import type { DocumentDeTokens, GroupeDeTokens, SelectionDeTokens } from '../src/format/tokens';
import * as porte from '@ucm-kit/core/format';
import { indexerTokensDtcg } from '@ucm-kit/core/lecteurs';

const avecMarque = (valeur: unknown) => ({ $extensions: { [EXTENSION_VERSION_TOKENS]: valeur }, a: {} });

test('la version 4 conserve chaque champ des trois sortes de styles dans son index', () => {
  const dimension = (value: number) => ({ value, unit: 'px' as const });
  const couleur = { colorSpace: 'srgb' as const, components: [1, 0, 0] as [number, number, number], alpha: 1 };
  const document: DocumentDeTokens = {
    $extensions: { [EXTENSION_VERSION_TOKENS]: 4 },
    styles: {
      typography: { corps: {
        $type: 'typography',
        $value: { fontFamily: '{polices.corps}', fontWeight: 600, fontSize: dimension(18), lineHeight: 1.5, letterSpacing: dimension(0.36) },
        $extensions: { [EXTENSION_STYLE_FIGMA]: { textCase: 'UPPER', leadingTrim: 'CAP_HEIGHT', letterSpacing: { unit: 'PERCENT', value: 2 } } },
      } },
      shadow: { carte: { $type: 'shadow', $value: [{ color: couleur, offsetX: dimension(0), offsetY: dimension(4), blur: dimension(12), spread: dimension(0), inset: false }] } },
      gradient: { accent: { $type: 'gradient', $value: [{ color: couleur, position: 0 }, { color: '{couleurs.fond}', position: 1 }],
        $extensions: { [EXTENSION_STYLE_FIGMA]: { gradientType: 'GRADIENT_RADIAL', gradientTransform: [[1, 0, 0], [0, 1, 0]] } },
      } },
    },
  };
  assert.deepEqual(etatDuFormatDeTokens(document), { etat: 'courante', version: 4 });
  const index = indexerTokensDtcg(document);
  assert.deepEqual([...index.keys()], ['styles.typography.corps', 'styles.shadow.carte', 'styles.gradient.accent']);
  const styles = document.styles as GroupeDeTokens;
  for (const [sorte, nom] of [['typography', 'corps'], ['shadow', 'carte'], ['gradient', 'accent']]) {
    assert.deepEqual(index.get(`styles.${sorte}.${nom}`), (styles[sorte] as GroupeDeTokens)[nom]);
  }
});

test('la racine styles est réservée, sans refuser un autre premier segment', () => {
  for (const prefixe of ['styles', 'styles.textes', 'styles.ombres.carte']) assert.equal(prefixeReserveAuxStyles(prefixe), true, prefixe);
  for (const prefixe of ['stylesheet', 'styles-extra', 'theme.styles', '']) assert.equal(prefixeReserveAuxStyles(prefixe), false, prefixe);
});

test('une ancienne collection styles reste indexée en versions 1 à 3', () => {
  const feuille = { $type: 'number', $value: 12 };
  for (const version of [1, 2, 3]) {
    const document = { $extensions: { [EXTENSION_VERSION_TOKENS]: version }, styles: { taille: feuille } };
    assert.deepEqual(etatDuFormatDeTokens(document), { etat: 'ancienne', version });
    assert.deepEqual(indexerTokensDtcg(document).get('styles.taille'), feuille);
  }
});

test('la version courante est 4, et sa marque vit sous com.ucm.formatVersion', () => {
  assert.equal(TOKENS_FORMAT_VERSION, 4);
  assert.equal(EXTENSION_VERSION_TOKENS, 'com.ucm.formatVersion');
});

test('la fenêtre de lecture est explicite, et contient la version courante', () => {
  // Une fenêtre qui se déduirait de la version courante accueillerait toute
  // version inférieure, y compris une forme que plus aucun lecteur ne sait
  // lire. La liste dit ce qu'elle accueille, et rien d'autre.
  assert.deepEqual([...VERSIONS_DE_TOKENS_LUES], [1, 2, 3, 4]);
  assert.ok(VERSIONS_DE_TOKENS_LUES.includes(TOKENS_FORMAT_VERSION));
});

test('un fichier sans marque est dans la forme d’origine', () => {
  assert.deepEqual(etatDuFormatDeTokens({}), { etat: 'origine' });
  assert.deepEqual(etatDuFormatDeTokens({ couleurs: { rouge: { $value: '#ff0000', $type: 'color' } } }), {
    etat: 'origine',
  });
  // Une autre extension de document ne porte pas de version.
  assert.deepEqual(etatDuFormatDeTokens({ $extensions: { 'com.figma': { fichier: 'x' } } }), {
    etat: 'origine',
  });
});

test('la marque 4 est la version courante', () => {
  assert.deepEqual(etatDuFormatDeTokens(avecMarque(4)), { etat: 'courante', version: 4 });
  assert.deepEqual(etatDuFormatDeTokens(avecMarque(TOKENS_FORMAT_VERSION)), {
    etat: 'courante',
    version: TOKENS_FORMAT_VERSION,
  });
});

test('la marque 1 est une version ancienne, que la fenêtre accueille encore', () => {
  assert.deepEqual(etatDuFormatDeTokens(avecMarque(1)), { etat: 'ancienne', version: 1 });
  assert.deepEqual(etatDuFormatDeTokens(avecMarque(2)), { etat: 'ancienne', version: 2 });
  assert.deepEqual(etatDuFormatDeTokens(avecMarque(3)), { etat: 'ancienne', version: 3 });
});

test('un entier supérieur est une version future, jamais présumée lisible', () => {
  assert.deepEqual(etatDuFormatDeTokens(avecMarque(5)), { etat: 'future', version: 5 });
  assert.deepEqual(etatDuFormatDeTokens(avecMarque(40)), { etat: 'future', version: 40 });
});

test('toute autre marque est invalide, et sa valeur est rendue telle quelle', () => {
  for (const valeur of [0, -1, 1.5, '1', 'un', { version: 1 }, [1], true, null]) {
    assert.deepEqual(etatDuFormatDeTokens(avecMarque(valeur)), { etat: 'invalide', valeur }, String(valeur));
  }
});

test('des $extensions qui ne sont pas un objet rendent le fichier invalide', () => {
  for (const extensions of [null, 1, 'com.ucm.formatVersion', [{ 'com.ucm.formatVersion': 1 }]]) {
    assert.deepEqual(etatDuFormatDeTokens({ $extensions: extensions }), {
      etat: 'invalide',
      valeur: extensions,
    });
  }
});

test('un document qui n’est pas un objet est invalide', () => {
  for (const document of [null, undefined, 'tokens', 12, [], [{}]]) {
    assert.deepEqual(etatDuFormatDeTokens(document), { etat: 'invalide', valeur: document });
  }
});

test('seule la racine est lue : une marque sous un groupe ne compte pas', () => {
  assert.deepEqual(
    etatDuFormatDeTokens({ couleurs: { $extensions: { [EXTENSION_VERSION_TOKENS]: 3 } } }),
    { etat: 'origine' },
  );
  assert.deepEqual(
    etatDuFormatDeTokens({
      $extensions: { [EXTENSION_VERSION_TOKENS]: 2 },
      couleurs: { $extensions: { [EXTENSION_VERSION_TOKENS]: 3 } },
    }),
    { etat: 'ancienne', version: 2 },
  );
});

test('une marque héritée du prototype n’est pas une marque', () => {
  const extensions = Object.create({ [EXTENSION_VERSION_TOKENS]: 3 });
  assert.deepEqual(etatDuFormatDeTokens({ $extensions: extensions }), { etat: 'origine' });
  const document = Object.create({ $extensions: { [EXTENSION_VERSION_TOKENS]: 3 } });
  assert.deepEqual(etatDuFormatDeTokens(document), { etat: 'origine' });
});

test('les types publics portent la marque à la racine, et nulle part ailleurs', () => {
  const document: DocumentDeTokens = {
    $extensions: { [EXTENSION_VERSION_TOKENS]: 2 },
    couleurs: {
      rouge: {
        $value: { colorSpace: 'srgb', components: [1, 0, 0], alpha: 1 },
        $type: 'color',
        $extensions: { 'com.ucm.modes': { clair: '{couleurs.rouge}' } },
      },
    },
    mouvement: {
      rapide: { $value: { value: 0.2, unit: 's' }, $type: 'duration' },
      sortie: { $value: [0, 0, 0.58, 1], $type: 'cubicBezier' },
      police: { $value: 'Open Sans', $type: 'fontFamily' },
    },
  };
  // @ts-expect-error : un groupe ne porte pas de marque de version.
  const groupe: GroupeDeTokens = { $extensions: { [EXTENSION_VERSION_TOKENS]: 2 } };
  assert.ok(document && groupe);
});

test('la porte publique @ucm-kit/core/format expose la lecture de la marque et la constante', () => {
  // Par la carte `exports`, comme un consommateur installé : le plugin et les
  // lecteurs passent par elle, jamais par le chemin du source.
  assert.equal(porte.TOKENS_FORMAT_VERSION, TOKENS_FORMAT_VERSION);
  assert.equal(porte.EXTENSION_VERSION_TOKENS, EXTENSION_VERSION_TOKENS);
  assert.equal(porte.EXTENSION_STYLE_FIGMA, EXTENSION_STYLE_FIGMA);
  assert.equal(porte.prefixeReserveAuxStyles('styles.typography'), true);
  assert.deepEqual(porte.etatDuFormatDeTokens(avecMarque(5)), { etat: 'future', version: 5 });
  assert.deepEqual(porte.etatDuFormatDeTokens(avecMarque(1)), { etat: 'ancienne', version: 1 });
  assert.deepEqual(porte.etatDuFormatDeTokens({}), { etat: 'origine' });
});

test('T2 : valeurDuToken ne lit une dimension que dans la forme de FORMAT.md', () => {
  assert.deepEqual(valeurDuToken('dimension', { value: 16, unit: 'px' }), { valeur: { value: 16, unit: 'px' } });
  assert.deepEqual(valeurDuToken('dimension', { value: 0, unit: 'px' }), { valeur: { value: 0, unit: 'px' } });
  for (const valeur of ['16px', '1rem', 16, null, undefined, [16], { value: '16', unit: 'px' }, { value: 16 }, { value: NaN, unit: 'px' }]) {
    assert.deepEqual(Object.keys(valeurDuToken('dimension', valeur)), ['refus'], String(valeur));
  }
  assert.equal((valeurDuToken('dimension', { value: 1, unit: 'rem' }) as { refus: { cause: string } }).refus.cause, 'unite-relative');
  assert.equal((valeurDuToken('dimension', { value: 1, unit: 'em' }) as { refus: { cause: string } }).refus.cause, 'unite-relative');
  assert.equal((valeurDuToken('dimension', { value: 1, unit: 'vw' }) as { refus: { cause: string } }).refus.cause, 'unite-inconnue');
  assert.equal((valeurDuToken('dimension', '16px') as { refus: { cause: string } }).refus.cause, 'forme-inconnue');
});

test('T2 : valeurDuToken ne lit une couleur que dans la forme de FORMAT.md, alpha compris', () => {
  const rouge = { colorSpace: 'srgb', components: [1, 0, 0], alpha: 1 };
  assert.deepEqual(valeurDuToken('color', rouge), { valeur: rouge });
  assert.deepEqual(valeurDuToken('color', { ...rouge, colorSpace: 'display-p3' }), { valeur: { ...rouge, colorSpace: 'display-p3' } });
  const sansAlpha = { colorSpace: 'srgb', components: [1, 0, 0] };
  for (const valeur of ['#ff0000', '#f00', 16, null, sansAlpha, { ...rouge, alpha: '1' }, { ...rouge, components: [1, 0] }, { ...rouge, components: [1, 0, 'x'] }, { components: [1, 0, 0], alpha: 1 }]) {
    assert.deepEqual(Object.keys(valeurDuToken('color', valeur)), ['refus'], JSON.stringify(valeur));
  }
  assert.equal((valeurDuToken('color', { ...rouge, colorSpace: 'oklch' }) as { refus: { cause: string } }).refus.cause, 'espace-inconnu');
  assert.equal((valeurDuToken('color', sansAlpha) as { refus: { cause: string } }).refus.cause, 'forme-inconnue');
});
test('P47 3.7 un choix ancien et un choix de styles restent lisibles en version 4', () => {
  const ancien: SelectionDeTokens = { collections: [], libraries: [] };
  const avecStyles: SelectionDeTokens = { ...ancien, styles: [{ sorte: 'typography', exportee: true, dossiers: ['poche', ''] },
    { sorte: 'shadow', exportee: false }] };
  for (const selection of [ancien, avecStyles]) {
    const document = JSON.parse(JSON.stringify({ $extensions: { 'com.ucm.formatVersion': 4, 'com.ucm.selection': selection },
      styles: { gradient: { aube: { $type: 'gradient', $value: [] } } } }));
    assert.deepEqual(document.$extensions['com.ucm.selection'], selection);
    assert.equal(etatDuFormatDeTokens(document).etat, 'courante');
    assert.deepEqual([...indexerTokensDtcg(document).keys()], ['styles.gradient.aube']);
  }
});
