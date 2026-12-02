/**
 * Le relevé des imbriqués sans règles, et les points bloquants qu'il donne.
 *
 * Le relevé est pur : il reçoit les racines de la matrice, les maîtres déjà lus
 * et les noms des composants contractés. Les arbres sont synthétiques.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  declarerLesImbriquesSansRegles,
  pointsDesImbriques,
  releverLesImbriques,
  sousUnImbriqueSansRegles,
  pousserLaPieceSansRegles,
} from 'ucm-plugin-socle/src/composant/contract/imbriques';
import type { ReleveDesImbriques } from 'ucm-plugin-socle/src/composant/contract/imbriques';
import { node } from './aides/figmaFaux';
import { extractContractPropertyModel } from 'ucm-plugin-socle/src/composant/contract/parsers';
import { joindreLesCanaux } from 'ucm-plugin-socle/src/composant/analyse/resultat';
import { partiesDe } from 'ucm-plugin-socle/src/composant/contract/localisation';
import { monterUnHoteAvecPieces } from './aides/figmaFaux';
import { analyserLeComposant } from 'ucm-plugin-socle/src/composant/contract/exportComponent';

test('chaque propriétaire interne sans règles reçoit son point et conserve toutes ses instances', async () => {
  const montage = monterUnHoteAvecPieces({ ordre: ['A', 'A', 'B'] });
  try {
    const analyse = await analyserLeComposant(async () => {}, {});
    assert.equal(analyse.etat, 'complete');
    assert.ok(analyse.interne);
    const points = [...analyse.interne.parties].filter(([, p]) => p.titre.includes('composant interne'));
    assert.equal(points.length, 2);
    for (const [nom, compte] of [['A', 2], ['B', 1]] as const) {
      const [message, point] = points.find(([, p]) => p.titre.includes(`« .${nom} »`))!;
      assert.equal(analyse.interne.localisations.get(message)?.length, compte);
      assert.equal(point.impact.includes('réutiliser'), false);
      assert.equal(analyse.interne.projectionWarnings.has(message), false);
    }
  } finally { montage.restaurer(); }
});

test('un axe interne à une seule valeur ne réclame pas de règles, les quatre autres types laissent un choix', () => {
  const contenant = setDe('Contenant', {});
  const canal: string[] = [];
  pousserLaPieceSansRegles(canal, contenant as any, setDe('.SansChoix', { 'Property 1': variante(['Default']) }) as any, false, ['pose']);
  assert.equal(canal.length, 0);
  for (const type of ['BOOLEAN', 'TEXT', 'INSTANCE_SWAP', 'SLOT']) {
    pousserLaPieceSansRegles(canal, contenant as any, setDe(`.${type}`, { Choix: { type, defaultValue: '' } }) as any, false, [type]);
  }
  assert.equal(canal.length, 4);
  assert.equal([...partiesDe(canal).values()].every((p) => p.severite === 'danger'), true);
});

const variante = (options: string[]) => ({
  type: 'VARIANT', variantOptions: options, defaultValue: options[0],
});
const texte = { type: 'TEXT', defaultValue: 'OK' };

/** Un component set nommé, tel que Figma le rend au-dessus d'un variant. */
function setDe(nom: string, definitions: Record<string, unknown>, extra: Record<string, unknown> = {}) {
  return { id: `set-${nom}`, type: 'COMPONENT_SET', name: nom, componentPropertyDefinitions: definitions, ...extra };
}

const setBouton = setDe('Button', { Size: variante(['Small', 'Large']), 'Label#1:2': texte });
const setIcone = setDe('Icon', { 'Name#1:3': texte });

/** Relève ce qu'une racine abrite, à partir des maîtres que le test donne. */
function relever(
  racine: any,
  porteurs: Array<[any, ReturnType<typeof setDe>]>,
  options: { contractes?: string[]; horsDuParent?: string[] } = {},
): ReleveDesImbriques {
  const contractes = new Set(options.contractes ?? []);
  const maitres = new Map(porteurs.map(([instance, set]) => [
    instance.id,
    { id: `maitre-${set.name}`, type: 'COMPONENT', name: 'Size=Small', parent: set } as any,
  ]));
  const composed = new Map(porteurs
    .filter(([, set]) => contractes.has(set.name.toLowerCase()))
    .map(([instance, set]) => [instance.id, { component: set.name, figmaLayer: instance.name }]));
  return releverLesImbriques({
    composant: racine,
    variants: [racine],
    maitres,
    contractes,
    composed,
    horsDuParent: options.horsDuParent ?? [],
  });
}

const titres = (releve: ReleveDesImbriques, racine: any) =>
  pointsDesImbriques(racine, releve).map(({ point }) => point.titre);

test('D5 garde property1/default sans exiger de règles pour les axes sans choix', () => {
  for (const nom of ['.Anneau', 'Anneau']) {
    const definitions = { 'Property 1': variante(['Default']) };
    const { props } = extractContractPropertyModel(definitions as ComponentPropertyDefinitions, []);
    assert.deepEqual(props.property1, { type: 'enum', values: ['default'] });
    const posee = node('INSTANCE', 'Anneau', []);
    const racine = node('COMPONENT', 'Exemple', [posee]);
    assert.deepEqual(relever(racine, [[posee, setDe(nom, definitions)]]).sansRegles, [], nom);
  }
});

test('E6 garde une perte quand le détail décrit à plat laisse un choix', () => {
  const posee = node('INSTANCE', 'Contenu', [], { boundVariables: { cornerRadius: { type: 'VARIABLE_ALIAS', id: 'rayon' } } });
  const racine = node('COMPONENT', 'Exemple', [posee]);
  const imbriques = relever(racine, [[posee, setDe('Contenu', { Size: variante(['Small', 'Large']) })]]);
  const canaux = joindreLesCanaux({ composant: racine, imbriques, warnings: [], avertissementsDeStructure: [], projectionWarnings: [] });
  assert.equal(imbriques.sansRegles.length, 1);
  assert.equal(canaux.projectionWarnings.size, 1);
  assert.deepEqual([...canaux.localisations.values()].flat(), [posee.id]);
});

test('D5 compte chaque type de propriété offrant un choix, axe State compris', () => {
  for (const definition of [
    variante(['Default', 'Hover']),
    { type: 'BOOLEAN', defaultValue: true },
    texte,
    { type: 'INSTANCE_SWAP', defaultValue: 'maitre' },
    { type: 'SLOT', defaultValue: '' },
  ]) {
    const posee = node('INSTANCE', 'Contenu', []);
    const racine = node('COMPONENT', 'Exemple', [posee]);
    const imbriques = relever(racine, [[posee, setDe('Contenu', { State: definition })]]);
    assert.equal(imbriques.sansRegles.length, 1, definition.type);
    assert.equal(imbriques.sansRegles[0].cles.length, 1, definition.type);
  }
});

test('un distant homonyme d’un composant contracté reste sans règles', () => {
  const bouton = node('INSTANCE', 'Action', []);
  const racine = node('COMPONENT', 'Exemple', [bouton]);
  const releve = relever(racine, [[bouton, setDe('Button', setBouton.componentPropertyDefinitions, { remote: true })]], { contractes: ['button'] });
  assert.equal(releve.sansRegles.length, 1);
  assert.equal(releve.sansRegles[0].distant, true);
  assert.deepEqual(releve.sansRegles[0].nodeIds, [bouton.id]);
});

test('un maître dont le parent est illisible laisse ses propriétés sans porteur', () => {
  const bouton = node('INSTANCE', 'Action', []);
  const racine = node('COMPONENT', 'Exemple', [bouton]);
  const maitre = node('COMPONENT', 'Supprimé');
  Object.defineProperty(maitre, 'parent', { get() { throw new Error('supprimé'); } });
  const releve = releverLesImbriques({
    composant: racine, variants: [racine], maitres: new Map([[bouton.id, maitre]]),
    contractes: new Set(), composed: new Map(), horsDuParent: ['label'],
  });
  assert.deepEqual(releve.sansPorteur, ['label']);
});

test('un imbriqué sans règles donne un point qui nomme les deux composants', () => {
  const bouton = node('INSTANCE', 'Action', []);
  const racine = node('COMPONENT', 'Exemple', [bouton]);

  const releve = relever(racine, [[bouton, setBouton]]);
  const [{ point, nodeIds }] = pointsDesImbriques(racine, releve);

  assert.equal(point.severite, 'danger');
  assert.equal(
    point.titre,
    'Le composant « Exemple » intègre « Button », dont 2 propriétés ne sont pas documentées :',
  );
  assert.deepEqual(point.elements, ['size', 'label']);
  assert.equal(
    point.impact,
    'Le contrat de « Exemple » décrit les calques de « Button » sans indiquer '
    + 'qu’il faut réutiliser ce composant.',
  );
  assert.equal(
    point.action,
    'Sélectionnez le composant principal « Button », puis créez et complétez ses règles '
    + 'd’usage. Relancez ensuite l’analyse de « Exemple ».',
  );
  assert.deepEqual(nodeIds, [bouton.id]);
});

test('chaque imbriqué sans règles a son propre point, dans l’ordre des calques', () => {
  const bouton = node('INSTANCE', 'Action', []);
  const icone = node('INSTANCE', 'Glyphe', []);
  const second = node('INSTANCE', 'Autre action', []);
  const racine = node('COMPONENT', 'Exemple', [bouton, icone, second]);

  const releve = relever(racine, [[bouton, setBouton], [icone, setIcone], [second, setBouton]]);

  assert.deepEqual(titres(releve, racine), [
    'Le composant « Exemple » intègre « Button », dont 2 propriétés ne sont pas documentées :',
    'Le composant « Exemple » intègre « Icon », dont une propriété n’est pas documentée :',
  ]);
  assert.deepEqual(releve.sansRegles[0].nodeIds, [bouton.id, second.id]);
});

test('un imbriqué qui a ses règles ne donne aucun point, ni lui ni ce qu’il contient', () => {
  const interne = node('INSTANCE', 'Pièce', []);
  const bouton = node('INSTANCE', 'Action', [interne]);
  const racine = node('COMPONENT', 'Exemple', [bouton]);

  const releve = relever(
    racine,
    [[bouton, setBouton], [interne, setDe('.piece', { 'Profondeur#1:4': texte })]],
    { contractes: ['button'], horsDuParent: ['profondeur'] },
  );

  assert.deepEqual(releve.sansRegles, []);
  assert.deepEqual(releve.auParent, []);
});

test('une pièce interne posée sous le composant exporté lui prête ses propriétés', () => {
  const interne = node('INSTANCE', 'Pièce', []);
  const racine = node('COMPONENT', 'Exemple', [interne]);

  const releve = relever(racine, [[interne, setDe('.piece', { 'Taille#1:5': texte })]], {
    horsDuParent: ['taille'],
  });

  assert.deepEqual(releve.auParent, ['taille']);
  assert.deepEqual(releve.sansRegles, []);
});

test('la pièce interne d’un imbriqué publié appartient à cet imbriqué', () => {
  const interne = node('INSTANCE', 'Pièce', []);
  const bouton = node('INSTANCE', 'Action', [interne]);
  const racine = node('COMPONENT', 'Exemple', [bouton]);

  const releve = relever(
    racine,
    [[bouton, setBouton], [interne, setDe('.piece', { 'Profondeur#1:4': texte })]],
    { horsDuParent: ['profondeur'] },
  );

  assert.deepEqual(releve.auParent, []);
  assert.deepEqual(releve.sansRegles[0].cles, ['size', 'label', 'profondeur']);
});

test('une propriété qu’aucun imbriqué ne revendique donne un point qui cible le composant', () => {
  const racine = node('COMPONENT', 'Exemple', []);

  const releve = relever(racine, [], { horsDuParent: ['orpheline'] });
  const [{ point, nodeIds }] = pointsDesImbriques(racine, releve);

  assert.equal(
    point.titre,
    'Une propriété de « Exemple » n’est pas documentée. Le composant imbriqué '
    + 'qui la porte n’a pas pu être identifié :',
  );
  assert.deepEqual(point.elements, ['orpheline']);
  assert.deepEqual(nodeIds, [racine.id]);
});

test('une icône ne demande pas ses propres règles', () => {
  const icone = node('INSTANCE', 'duck', [node('VECTOR', 'v1'), node('BOOLEAN_OPERATION', 'v2')]);
  const racine = node('COMPONENT', 'Exemple', [icone]);

  assert.deepEqual(relever(racine, [[icone, setDe('duck', {})]]).sansRegles, []);
});

test('un imbriqué tout en tracés qui déclare une propriété garde son point', () => {
  const tuile = node('INSTANCE', 'tile', [node('VECTOR', 'v1')]);
  const racine = node('COMPONENT', 'Exemple', [tuile]);

  const releve = relever(racine, [[tuile, setDe('TileLink', { Variant: variante(['a', 'b']) })]]);

  assert.deepEqual(titres(releve, racine), [
    'Le composant « Exemple » intègre « TileLink », dont une propriété n’est pas documentée :',
  ]);
});

test('un détail sans propriété ne réclame pas de règles', () => {
  const separateur = node('INSTANCE', 'div', [node('RECTANGLE', 'r1')]);
  const racine = node('COMPONENT', 'Exemple', [separateur]);

  const releve = relever(racine, [[separateur, setDe('Divider', {})]]);

  assert.deepEqual(titres(releve, racine), []);
});

test('un imbriqué dont les propriétés ne se lisent pas garde son point', () => {
  const mystere = node('INSTANCE', 'mys', [node('VECTOR', 'v1')]);
  const racine = node('COMPONENT', 'Exemple', [mystere]);
  const illisible = setDe('Mystere', {});
  Object.defineProperty(illisible, 'componentPropertyDefinitions', {
    get() { throw new Error('node retiré'); },
  });

  assert.deepEqual(titres(relever(racine, [[mystere, illisible]]), racine), [
    'Le composant « Exemple » intègre « Mystere », qui n’a pas ses règles d’usage.',
  ]);
});

test('un imbriqué tout en tracés qui abrite une dépendance garde son point', () => {
  const dependance = node('INSTANCE', 'dep', []);
  const cadre = node('INSTANCE', 'cad', [node('VECTOR', 'v1'), dependance]);
  const racine = node('COMPONENT', 'Exemple', [cadre]);

  const releve = relever(racine, [[cadre, setDe('Cadre', { Variant: variante(['a', 'b']) })], [dependance, setIcone]], {
    contractes: ['icon'],
  });

  assert.deepEqual(titres(releve, racine), [
    'Le composant « Exemple » intègre « Cadre », dont une propriété n’est pas documentée :',
  ]);
});

test('un imbriqué rangé sous un calque masqué ne demande aucun geste', () => {
  const bouton = node('INSTANCE', 'Action', []);
  const racine = node('COMPONENT', 'Exemple', [node('FRAME', 'Masqué', [bouton], { visible: false })]);

  assert.deepEqual(relever(racine, [[bouton, setBouton]]).sansRegles, []);
});

test('un imbriqué venu d’une bibliothèque renvoie au fichier de cette bibliothèque', () => {
  const alerte = node('INSTANCE', 'alr', []);
  const racine = node('COMPONENT', 'Exemple', [alerte]);
  const distant = setDe('Alert', { Severity: variante(['info', 'warning']) }, { remote: true });

  const [{ point }] = pointsDesImbriques(racine, relever(racine, [[alerte, distant]]));

  assert.equal(
    point.action,
    'Dans le fichier de la bibliothèque, créez et complétez les règles de « Alert ». '
    + 'Republiez la bibliothèque, puis relancez l’analyse de « Exemple ».',
  );
});

test('un dessin sous une instance déclarée se tait, un autre non, et un ancêtre illisible ne tait rien', () => {
  const trace = node('VECTOR', 'Shape');
  const bouton = node('INSTANCE', 'Action', [trace]);
  const ailleurs = node('VECTOR', 'Ailleurs');
  const racine = node('COMPONENT', 'Exemple', [bouton, ailleurs]);
  const canal: string[] = [];
  declarerLesImbriquesSansRegles(canal, relever(racine, [[bouton, setBouton]]));

  assert.equal(sousUnImbriqueSansRegles(canal, trace), true);
  assert.equal(sousUnImbriqueSansRegles(canal, ailleurs), false);
  assert.equal(sousUnImbriqueSansRegles([], trace), false);

  const perdu = { id: 'perdu', get parent(): never { throw new Error('node retiré'); } };
  assert.equal(sousUnImbriqueSansRegles(canal, perdu as unknown as SceneNode), false);
});
