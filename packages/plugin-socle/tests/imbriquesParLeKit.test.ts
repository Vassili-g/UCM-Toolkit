/**
 * La sorte d'un composant imbriqué se décide dans le kit, et nulle part ailleurs.
 *
 * Le socle relève des faits (`releverLesFaitsDUnImbrique`) et appelle `sorteDeLImbrique`. La loi lit les sources
 * de `src/composant/contract/`, commentaires retirés, et refuse ce qui réinventerait la décision sans passer par
 * elle : un test de préfixe `.` ou `_`, une sorte nommée par un fichier qui n'importe pas la fonction, un relevé
 * des dimensions liées dont aucun appel à la fonction ne tire la conclusion. Elle exige aussi que les deux
 * lecteurs connus appellent la fonction, pour ne pas passer à vide si le code déménage.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { sorteDeLImbrique } from '@ucm-kit/core/referentiel';

import { releverLesFaitsDUnImbrique } from '../src/composant/contract/componentTree';
import { estUnePieceInterne } from '../src/composant/contract/imbriques';

const DOSSIER = path.resolve(__dirname, '..', 'src', 'composant', 'contract');

const SORTES = ['dependance', 'piece-interne', 'detail'];

/** Les sources du dossier, commentaires retirés : un commentaire peut citer `'.'` sans le décider. */
function sources(): Array<{ fichier: string; code: string }> {
  return fs.readdirSync(DOSSIER).filter((nom) => nom.endsWith('.ts')).map((fichier) => {
    const brut = fs.readFileSync(path.join(DOSSIER, fichier), 'utf8');
    const code = brut.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
    return { fichier, code };
  });
}

/** Les formes d'un test de préfixe de pièce interne. */
const TESTS_DE_PREFIXE: ReadonlyArray<{ nom: string; motif: RegExp }> = [
  { nom: 'comparaison à `.` ou `_`', motif: /[!=]==?\s*['"`][._]['"`]|['"`][._]['"`]\s*[!=]==?/ },
  { nom: 'startsWith sur `.` ou `_`', motif: /startsWith\(\s*['"`][._]['"`]/ },
  { nom: 'expression régulière ancrée sur `.` ou `_`', motif: /\/\^(?:\[[^\]]*[._][^\]]*\]|\\?[._])/ },
  { nom: 'liste des préfixes du kit lue hors du kit', motif: /PREFIXES_DE_PIECE_INTERNE/ },
];

test('aucun fichier de contract/ ne teste un préfixe de pièce interne', () => {
  const trouves: string[] = [];
  for (const { fichier, code } of sources()) {
    for (const { nom, motif } of TESTS_DE_PREFIXE) {
      if (motif.test(code)) trouves.push(`${fichier} : ${nom}`);
    }
  }
  assert.deepEqual(trouves, [], 'La pièce interne se reconnaît par sorteDeLImbrique (@ucm-kit/core/referentiel).');
});

test('un fichier qui nomme une sorte ou compte les dimensions liées importe sorteDeLImbrique', () => {
  const sansLaFonction: string[] = [];
  for (const { fichier, code } of sources()) {
    const nommeUneSorte = SORTES.some((sorte) => code.includes(`'${sorte}'`) || code.includes(`"${sorte}"`));
    const relevePourClasser = /\bcountLayoutBindings\(/.test(code);
    if ((nommeUneSorte || relevePourClasser) && !/\bsorteDeLImbrique\(/.test(code)) sansLaFonction.push(fichier);
  }
  assert.deepEqual(sansLaFonction, [], 'Ces fichiers décident une sorte sans appeler sorteDeLImbrique.');
});

test('la dépendance et la pièce interne appellent sorteDeLImbrique', () => {
  const appelants = sources().filter(({ code }) => /\bsorteDeLImbrique\(/.test(code)).map(({ fichier }) => fichier);
  assert.deepEqual(appelants.sort(), ['composedComponents.ts', 'imbriques.ts']);
});

test('estUnePieceInterne suit les préfixes du kit sur le nom brut, sans retirer les espaces de tête', () => {
  assert.equal(estUnePieceInterne('.Ring'), true);
  assert.equal(estUnePieceInterne('_Ring'), true);
  assert.equal(estUnePieceInterne('Button'), false);
  assert.equal(estUnePieceInterne('Ring.Inner'), false);
  for (const nom of ['  .sizeWrapperButton', ' _Ring', '.Ring', 'Button']) {
    assert.equal(estUnePieceInterne(nom), sorteDeLImbrique({ nom, reglesTrouvees: false }) === 'piece-interne', JSON.stringify(nom));
  }
  assert.equal(estUnePieceInterne('  .sizeWrapperButton'), false, 'le préfixe se lit en tête du nom, comme le relevé de composition le lit');
});

const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id }) as VariableAlias;

function instance(nom: string, maitre: unknown, boundVariables: Record<string, unknown> = {}): InstanceNode {
  return {
    id: `i-${nom}`,
    type: 'INSTANCE',
    name: nom,
    visible: true,
    layoutMode: 'HORIZONTAL',
    boundVariables,
    componentProperties: {},
    findAll: () => [],
    getMainComponentAsync: async () => maitre,
  } as unknown as InstanceNode;
}

test('le relevé des faits donne le nom du set et l’absence de règles', async () => {
  const set = { type: 'COMPONENT_SET', name: '.sizeWrapperButton' };
  const maitre = { id: 'm1', name: 'Size=Small', parent: set };
  const releve = await releverLesFaitsDUnImbrique(
    instance('wrapper', maitre, { itemSpacing: alias('gap'), paddingLeft: alias('px'), paddingRight: alias('px') }),
    new Map(),
  );
  assert.deepEqual(releve.faits, { nom: '.sizeWrapperButton', reglesTrouvees: false });
  assert.equal(releve.componentSet, set as unknown as ComponentSetNode);
});

test('le relevé d’une dépendance donne le nom du propriétaire et les règles trouvées', async () => {
  const dependance = instance('Action', { id: 'm2', name: 'Button', parent: null }, { itemSpacing: alias('gap') });
  const releve = await releverLesFaitsDUnImbrique(dependance, new Map([[dependance.id, { component: 'Button', figmaLayer: 'Action' }]]));
  assert.deepEqual(releve.faits, { nom: 'Button', reglesTrouvees: true });
  assert.equal(releve.maitre?.name, 'Button');
});

test('les pièces exposées, répétées ou documentées gardent la sorte du kit', async () => {
  for (const cas of [
    { nom: '.Fourreau', expose: true, poses: 1, regles: false, sorte: 'piece-interne' },
    { nom: '.Fourreau', expose: false, poses: 3, regles: false, sorte: 'piece-interne' },
    { nom: '_Puce', expose: false, poses: 1, regles: true, sorte: 'piece-interne' },
    { nom: 'Signe', expose: false, poses: 1, regles: true, sorte: 'dependance' },
    { nom: 'Contenu', expose: false, poses: 1, regles: false, sorte: 'detail' },
  ]) {
    const set = { type: 'COMPONENT_SET', name: cas.nom };
    for (let rang = 0; rang < cas.poses; rang++) {
      const posee = instance(`Pose${rang}`, { id: `maitre-${rang}`, name: 'Size=Small', parent: set }, { itemSpacing: alias('gap') });
      Object.assign(posee, { isExposedInstance: cas.expose });
      const composed = cas.regles ? new Map([[posee.id, { component: cas.nom, figmaLayer: posee.name }]]) : new Map();
      const { faits } = await releverLesFaitsDUnImbrique(posee, composed);
      assert.equal(sorteDeLImbrique(faits), cas.sorte, `${cas.nom}, pose ${rang}`);
    }
  }
});

test('une dépendance connue garde sa sorte si le parent du maître ne se lit plus', async () => {
  const maitre = { id: 'perdu', get parent(): never { throw new Error('retiré'); } };
  const posee = instance('Action', maitre);
  const composed = new Map([[posee.id, { component: 'Signe', figmaLayer: posee.name }]]);
  const { faits } = await releverLesFaitsDUnImbrique(posee, composed);
  assert.deepEqual(faits, { nom: 'Signe', reglesTrouvees: true });
  assert.equal(sorteDeLImbrique(faits), 'dependance');
});

function instanceSansMaitre(nom: string, lireMaitre: () => Promise<unknown>): InstanceNode {
  return {
    id: `i-${nom}`, type: 'INSTANCE', name: nom, visible: true, componentProperties: {}, findAll: () => [],
    getMainComponentAsync: lireMaitre,
  } as unknown as InstanceNode;
}

test('un maître rendu null ou qui lève garde le nom de la composition', async () => {
  for (const lireMaitre of [async () => null, async () => { throw new Error('orpheline'); }]) {
    const posee = instanceSansMaitre('.Calque', lireMaitre);
    const composed = new Map([[posee.id, { component: 'Signe', figmaLayer: posee.name }]]);
    const { faits, maitre } = await releverLesFaitsDUnImbrique(posee, composed);
    assert.equal(maitre, null);
    assert.deepEqual(faits, { nom: 'Signe', reglesTrouvees: true });
    assert.equal(sorteDeLImbrique(faits), 'dependance');
  }
});

test('un maître illisible sans composition garde le nom du calque', async () => {
  const posee = instanceSansMaitre('sizeWrapper', async () => { throw new Error('orpheline'); });
  const { faits } = await releverLesFaitsDUnImbrique(posee, new Map());
  assert.equal(faits.nom, 'sizeWrapper');
});
