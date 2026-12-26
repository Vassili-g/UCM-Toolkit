import assert from 'node:assert/strict';
import test from 'node:test';
import { couvertureDesEmplacements, emplacementsDuReleve, preparerLesTokens, type CatalogueDeReference, type EmplacementInventorie, type LayerLu, type ReleveDeComposant } from '../src/controles/index.js';
import { rolesAdmisDuLayer } from '../src/controles/mapping.js';
import { tokenVautPourLeLayer, type TokenDuComposant } from '../src/controles/nommage.js';

type EntreeDeVariable = { nom: string; collection: 'theme' | 'layout' | 'components'; type?: 'COLOR' | 'FLOAT'; valeur?: number; alias?: string };

function catalogue(...variables: EntreeDeVariable[]): CatalogueDeReference {
  return {
    version: 1, library: null,
    collections: (['theme', 'layout', 'components'] as const).map((role) => ({
      cle: role, nom: role, role, modes: role === 'components' ? [{ id: 'l', nom: 'Light' }, { id: 'd', nom: 'Dark' }] : [], etat: 'lue' as const,
    })),
    variables: variables.map(({ nom, collection, type, valeur, alias }, rang): CatalogueDeReference['variables'][number] => ({
      cle: `v${rang}`, nom, collection, type: type ?? (collection === 'layout' ? 'FLOAT' : 'COLOR'), etat: 'presente',
      ...(valeur !== undefined ? { valeurs: { m: { valeur } } } : {}),
      ...(alias ? { valeurs: { l: { alias }, d: { alias } } } : {}),
    })),
  };
}

const themeDuStatut = (statut: string, ...intensites: string[]): EntreeDeVariable[] => intensites.flatMap((intensite) =>
  ['surface/default', 'surface/foreground', 'surface/border', 'solid/default'].map((fin) => ({ nom: `theme/${statut}/${intensite}/${fin}`, collection: 'theme' as const })));
const sizing = (...valeurs: [string, number][]): EntreeDeVariable[] => valeurs.map(([nom, valeur]) => ({ nom: `layout/sizing/${nom}`, collection: 'layout', valeur }));

const rouge = { r: 1, g: 0, b: 0, a: 1 };
function layer(id: string, nom: string, type: string, extras: Partial<LayerLu> = {}): LayerLu {
  return {
    id, nom, type, parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 100, hauteur: 40 },
    peintures: [], liaisons: [], valeursEnDur: [], ...extras,
  };
}
const fond = (): LayerLu['peintures'] => [{ champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: rouge }];
const plage = (): NonNullable<LayerLu['texte']> => ({ style: null, plages: [{ debut: 0, fin: 3, fontSize: 14, fontWeight: 400, peintures: fond(), liaisons: [] }] });

function alert(options: { nomDuFond?: string; rayon?: number; palettes?: string[] } = {}): ReleveDeComposant {
  const palettes = options.palettes ?? ['danger'];
  return {
    version: 1, jeu: { cle: 'a', id: 'a', nom: 'Alert' },
    proprietes: [
      { nom: 'Palette', type: 'VARIANT', valeurs: palettes, defaut: palettes[0] },
      { nom: 'Style', type: 'VARIANT', valeurs: ['soft'], defaut: 'soft' },
    ],
    variants: palettes.map((palette) => ({
      id: palette, nom: palette, valeurs: { Palette: palette, Style: 'soft' }, modesEffectifs: {},
      layers: [
        layer(`${palette}:f`, options.nomDuFond ?? 'container', 'FRAME', {
          peintures: fond(),
          valeursEnDur: [{ champ: 'paddingLeft', valeur: 8 }, { champ: 'paddingRight', valeur: 8 }, ...(options.rayon ? [{ champ: 'cornerRadius', valeur: options.rayon }] : []), { champ: 'width', valeur: 100 }],
        }),
        layer(`${palette}:t`, 'label', 'TEXT', { parent: `${palette}:f`, texte: plage() }),
      ],
    })),
    lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  };
}

const reponses = { 'dossier:soft': 'surface' };
const theme = (...intensites: string[]) => themeDuStatut('danger', ...intensites);
const complet = (...intensites: string[]) => [...theme(...intensites), ...sizing(['2', 8])];

test('Alert rend ses variables de couleur et de taille une fois le dossier répondu', () => {
  const resultat = preparerLesTokens(alert(), catalogue(...theme('soft'), ...sizing(['2', 8], ['4', 16])), reponses);
  assert.deepEqual(resultat.questions, []);
  assert.deepEqual(resultat.variables.map(({ nom, type, vise, statut, attend }) => [nom, type, vise?.nom, statut, attend]), [
    ['components/alert/color/danger/soft/background', 'COLOR', 'theme/danger/soft/surface/default', 'a-creer', []],
    ['components/alert/color/danger/soft/foreground', 'COLOR', 'theme/danger/soft/surface/foreground', 'a-creer', []],
    ['components/alert/size/padding-x', 'FLOAT', 'layout/sizing/2', 'a-creer', []],
  ]);
  assert.deepEqual(resultat.variables[0].vise?.crans, { light: 100, dark: 200 });
});

test('sans réponse, le dossier est une question sans candidat coché et la variable attend', () => {
  const resultat = preparerLesTokens(alert(), catalogue(...complet('soft')));
  assert.deepEqual(resultat.questions.map(({ id, candidats }) => [id, candidats.map(({ nom }) => nom)]), [['dossier:soft', ['solid', 'surface', 'page']]]);
  assert.deepEqual(resultat.variables.filter(({ type }) => type === 'COLOR').map(({ vise, attend }) => [vise, attend]), [[null, ['dossier:soft']], [null, ['dossier:soft']]]);
});

test('un layer Frame 12 rend une question de nom, puis le nom devient un segment', () => {
  const ouvert = preparerLesTokens(alert({ nomDuFond: 'Frame 12' }), catalogue(...complet('soft')), reponses);
  assert.deepEqual(ouvert.questions.map(({ id }) => id), ['nom:Frame 12']);
  const repondu = preparerLesTokens(alert({ nomDuFond: 'Frame 12' }), catalogue(...complet('soft')), { ...reponses, 'nom:Frame 12': 'badge' });
  assert.deepEqual(repondu.questions, []);
  assert.equal(repondu.variables[0].nom, 'components/alert/color/badge/danger/soft/background');
});

test('des layers homonymes du même rôle gardent une question par layer, y compris entre variants ambigus', () => {
  const composant = alert({ palettes: ['danger', 'success'] });
  const [danger, success] = composant.variants;
  danger.layers.push(
    layer('danger:badge-1', 'badge', 'FRAME', { peintures: fond() }),
    layer('danger:badge-2', 'badge', 'FRAME', { peintures: fond() }),
  );
  success.layers.push(layer('success:badge', 'badge', 'FRAME', { peintures: fond() }));
  const entreesTheme = [...theme('soft'), ...themeDuStatut('success', 'soft')];
  const ouverts = preparerLesTokens(composant, catalogue(...entreesTheme, ...sizing(['2', 8])), reponses);
  const questions = ouverts.questions.filter(({ id }) => id.startsWith('nom:badge:'));
  assert.equal(questions.length, 3);
  assert.equal(new Set(questions.map(({ id }) => id)).size, 3);
  assert.deepEqual(questions.map(({ id }) => id).sort(), [
    'nom:badge:danger:danger:badge-1', 'nom:badge:danger:danger:badge-2', 'nom:badge:success:success:badge',
  ]);

  const reponsesDistinctes = Object.fromEntries(questions.map(({ id }, rang) => [id, ['badge-one', 'badge-two', 'badge-three'][rang]]));
  const repondu = preparerLesTokens(composant, catalogue(...entreesTheme, ...sizing(['2', 8])), { ...reponses, ...reponsesDistinctes });
  for (const [layerId, nom] of [['danger:badge-1', 'badge-one'], ['danger:badge-2', 'badge-two'], ['success:badge', 'badge-three']]) {
    const variable = repondu.variables.find(({ concerne }) => concerne.some((lieu) => lieu.layer === layerId));
    assert.ok(variable?.nom.includes(`/${nom}/`), `${layerId} doit recevoir ${nom}`);
  }
});

test('un seul layer homonyme par variant garde la question de nom partagée historique', () => {
  const composant = alert({ palettes: ['danger', 'success'] });
  composant.variants.forEach((variant) => { variant.layers[0].nom = 'Frame 12'; });
  const resultat = preparerLesTokens(composant, catalogue(...theme('soft'), ...themeDuStatut('success', 'soft'), ...sizing(['2', 8])), reponses);
  assert.deepEqual(resultat.questions.filter(({ id }) => id.startsWith('nom:')).map(({ id }) => id), ['nom:Frame 12']);
  const repondu = preparerLesTokens(composant, catalogue(...theme('soft'), ...themeDuStatut('success', 'soft'), ...sizing(['2', 8])), { ...reponses, 'nom:Frame 12': 'badge' });
  assert.deepEqual(repondu.variables.filter(({ nom, concerne }) => nom.includes('/color/') && concerne.some(({ layer }) => layer === 'danger:f' || layer === 'success:f'))
    .map(({ nom }) => nom).sort(), [
    'components/alert/color/badge/danger/soft/background',
    'components/alert/color/badge/success/soft/background',
  ]);
});

test('une taille se lie seulement si un seul token de sizing a la valeur', () => {
  const avec = (jetons: EntreeDeVariable[]) => preparerLesTokens(alert(), catalogue(...theme('soft'), ...jetons), reponses);
  assert.equal(avec(sizing(['2', 8])).variables[2].vise?.nom, 'layout/sizing/2');
  const deux = avec(sizing(['2', 8], ['huit', 8]));
  assert.equal(deux.variables[2].vise, null);
  assert.deepEqual(deux.questions.map(({ id, candidats }) => [id, candidats.length]), [['cible:components/alert/size/padding-x', 2]]);
  const aucun = avec(sizing(['4', 16]));
  assert.deepEqual(aucun.questions, []);
  assert.deepEqual(aucun.variables.filter(({ type }) => type === 'FLOAT'), []);
});

const rayons = (...jetons: [string, number][]): EntreeDeVariable[] => jetons.map(([nom, valeur]) => ({ nom: `layout/radius/${nom}`, collection: 'layout', valeur }));

test('une taille sans token exact reste en dur : ni variable, ni question, et la préparation reste possible', () => {
  const resultat = preparerLesTokens(alert({ rayon: 13 }), catalogue(...complet('soft'), ...rayons(['14', 14])), reponses);
  assert.deepEqual(resultat.questions, []);
  assert.deepEqual(resultat.sansCible?.map(({ nom, champ, famille, valeur }) => [nom, champ, famille, valeur]), [['components/alert/size/radius', 'cornerRadius', 'radius', 13]]);
  assert.ok(resultat.variables.every(({ vise, attend }) => vise !== null && attend.length === 0));
  assert.ok(!resultat.variables.some(({ nom }) => nom.endsWith('/radius')));
});

test('des lieux de mesures différentes sous un même nom ne partagent pas une variable', () => {
  const composant = alert({ palettes: ['danger', 'success'] });
  const rayonDe = (palette: string, valeur: number) => composant.variants.find(({ id }) => id === palette)!.layers[0].valeursEnDur.push({ champ: 'cornerRadius', valeur });
  rayonDe('danger', 12); rayonDe('success', 13);
  const themes = [...themeDuStatut('danger', 'soft'), ...themeDuStatut('success', 'soft'), ...sizing(['2', 8])];
  const un = preparerLesTokens(composant, catalogue(...themes, ...rayons(['12', 12])), reponses);
  const rayon = un.variables.find(({ nom }) => nom === 'components/alert/size/radius');
  assert.deepEqual(rayon?.concerne.map(({ variant }) => variant), ['danger']);
  assert.equal(rayon?.vise?.nom, 'layout/radius/12');
  assert.deepEqual(un.sansCible?.map(({ lieu, valeur }) => [lieu.variant, valeur]), [['success', 13]]);
  assert.deepEqual(un.questions, []);
  const deux = preparerLesTokens(composant, catalogue(...themes, ...rayons(['12', 12], ['13', 13])), reponses);
  assert.ok(!deux.variables.some(({ nom }) => nom === 'components/alert/size/radius'));
  assert.deepEqual(deux.sansCible?.map(({ valeur }) => valeur), [12, 13]);
});

test('une réponse libre à une question cible ne pose aucune cible', () => {
  const taille = 'components/alert/size/padding-x';
  const libreTaille = preparerLesTokens(alert(), catalogue(...theme('soft'), ...sizing(['4', 16])), { ...reponses, [`cible:${taille}`]: 'layout/sizing/4' });
  assert.deepEqual(libreTaille.variables.filter(({ type }) => type === 'FLOAT'), []);
  const jetons = catalogue(...theme('soft'), ...sizing(['2', 8], ['huit', 8]));
  const choisie = preparerLesTokens(alert(), jetons, { ...reponses, [`cible:${taille}`]: 'layout/sizing/huit' });
  assert.equal(choisie.variables.find((variable) => variable.nom === taille)?.vise?.nom, 'layout/sizing/huit');
});

test('un token qui vaut la taille par alias est reconnu', () => {
  const jetons: EntreeDeVariable[] = [{ nom: 'dimension/8', collection: 'layout', valeur: 8 }, { nom: 'layout/sizing/2', collection: 'layout', type: 'FLOAT', alias: 'dimension/8' }];
  const resultat = preparerLesTokens(alert(), catalogue(...theme('soft'), ...jetons), reponses);
  assert.equal(resultat.variables[2].vise?.nom, 'layout/sizing/2');
});

test('l’intensité est exacte avec seulement soft, une seule question avec les deux', () => {
  const seulementVivid = preparerLesTokens(alert(), catalogue(...complet('vivid')), reponses);
  assert.equal(seulementVivid.variables[0].vise?.nom, 'theme/danger/vivid/surface/default');
  const deux = preparerLesTokens(alert({ palettes: ['danger', 'success'] }), catalogue(...complet('soft', 'vivid'), ...themeDuStatut('success', 'soft', 'vivid')), reponses);
  assert.deepEqual(deux.questions.map(({ id }) => id), ['intensite']);
  assert.ok(deux.variables.filter(({ type }) => type === 'COLOR').every(({ vise, attend }) => vise === null && attend.includes('intensite')));
  const repondu = preparerLesTokens(alert(), catalogue(...complet('soft', 'vivid')), { ...reponses, intensite: 'vivid' });
  assert.equal(repondu.variables[0].vise?.nom, 'theme/danger/vivid/surface/default');
});

test('une variable existante n’est réutilisée que si son alias égale le choix', () => {
  const nom = 'components/alert/color/danger/soft/background';
  const existante = (alias: string): EntreeDeVariable => ({ nom, collection: 'components', alias });
  const memeChoix = preparerLesTokens(alert(), catalogue(...complet('soft'), existante('theme/danger/soft/surface/default')), reponses);
  assert.deepEqual([memeChoix.variables[0].statut, memeChoix.questions], ['existe', []]);
  const divergente = preparerLesTokens(alert(), catalogue(...complet('soft'), existante('theme/danger/soft/solid/default')), reponses);
  assert.deepEqual(divergente.questions.map(({ id }) => id), [`existante:${nom}`]);
  assert.equal(divergente.variables[0].statut, 'a-creer');
  assert.deepEqual(divergente.variables[0].attend, [`existante:${nom}`]);
  const remplacee = preparerLesTokens(alert(), catalogue(...complet('soft'), existante('theme/danger/soft/solid/default')), { ...reponses, [`existante:${nom}`]: 'remplacer' });
  assert.equal(remplacee.variables[0].statut, 'a-remplacer');
});

test('une cible absente du catalogue laisse la couleur en dur, sans question', () => {
  const resultat = preparerLesTokens(alert(), catalogue(...complet('soft')), { 'dossier:soft': 'page' });
  assert.deepEqual(resultat.questions, []);
  assert.deepEqual(resultat.couleursSansCible?.map(({ nom }) => nom), ['components/alert/color/danger/soft/background', 'components/alert/color/danger/soft/foreground']);
  assert.equal(resultat.variables.some(({ type }) => type === 'COLOR'), false);
});

test('un état désactivé vise theme/disabled', () => {
  const composant = alert();
  composant.proprietes.push({ nom: 'State', type: 'VARIANT', valeurs: ['disabled'], defaut: 'disabled' });
  composant.variants.forEach((variant) => { variant.valeurs.State = 'disabled'; });
  const resultat = preparerLesTokens(composant, catalogue(...theme('soft'), { nom: 'theme/disabled/background', collection: 'theme' }, { nom: 'theme/disabled/foreground', collection: 'theme' }), reponses);
  assert.deepEqual(resultat.variables.filter(({ type }) => type === 'COLOR').map(({ nom, vise }) => [nom, vise?.nom]), [
    ['components/alert/color/danger/soft/disabled/background', 'theme/disabled/background'],
    ['components/alert/color/danger/soft/disabled/foreground', 'theme/disabled/foreground'],
  ]);
});

const sansFond = () => catalogue(...theme('soft').filter(({ nom }) => !nom.endsWith('surface/default')), ...sizing(['2', 8]));

test('une couleur dont aucun token du thème est la cible reste en dur : ni variable, ni question', () => {
  const fond = 'components/alert/color/danger/soft/background';
  const resultat = preparerLesTokens(alert(), sansFond(), reponses);
  assert.deepEqual(resultat.questions, []);
  assert.deepEqual(resultat.couleursSansCible?.map(({ nom, champ, hexa, lieu }) => [nom, champ, hexa, lieu.layer]), [[fond, 'fills', '#FF0000', 'danger:f']]);
  assert.ok(!resultat.variables.some(({ nom }) => nom === fond));
  assert.ok(resultat.variables.every(({ vise, attend }) => vise !== null && attend.length === 0));
});

test('une couleur dont la cible prévue manque au thème en rend la raison et le nom', () => {
  const resultat = preparerLesTokens(alert(), sansFond(), reponses);
  assert.deepEqual(resultat.couleursSansCible?.map(({ raison, cible }) => [raison, cible]), [['absente-du-theme', 'theme/danger/soft/surface/default']]);
  const sansRegle = preparerLesTokens(alert(), catalogue(...complet('soft')), {});
  assert.ok(sansRegle.couleursSansCible?.every(({ raison, cible }) => raison === 'sans-regle' && cible === undefined));
});

test('une préparation où ne restent que des valeurs en dur n’a plus de question', () => {
  const resultat = preparerLesTokens(alert({ rayon: 13 }), catalogue(...theme('soft').filter(({ nom }) => !nom.endsWith('surface/default')), ...sizing(['2', 8]), ...rayons(['14', 14])), reponses);
  assert.deepEqual(resultat.questions, []);
  assert.equal(resultat.couleursSansCible?.length, 1);
  assert.equal(resultat.sansCible?.length, 1);
});

test('une question de nom sans candidat se résout par un texte libre', () => {
  const composant = alert({ nomDuFond: 'Frame 12' });
  const ouvert = preparerLesTokens(composant, catalogue(...complet('soft')), reponses);
  assert.deepEqual(ouvert.questions.map(({ id, candidats }) => [id, candidats.length]), [['nom:Frame 12', 0]]);
  const repondu = preparerLesTokens(composant, catalogue(...complet('soft')), { ...reponses, 'nom:Frame 12': 'carte' });
  assert.deepEqual(repondu.questions, []);
  assert.ok(repondu.variables.some(({ nom }) => nom === 'components/alert/color/carte/danger/soft/background'));
});

// Règle du lot K1 : un layer ne se lie qu'aux tokens de son composant. La préparation crée la variable de `components` ;
// `layout` et `theme` ne sont que ce qu'elle vise.
test('la préparation ne propose aucune liaison directe vers layout ou theme : chaque lieu reçoit une variable de components', () => {
  const resultat = preparerLesTokens(alert({ rayon: 12 }), catalogue(...theme('soft'), ...sizing(['2', 8]), ...rayons(['12', 12])), reponses);
  assert.ok(resultat.variables.some(({ type }) => type === 'COLOR') && resultat.variables.some(({ type }) => type === 'FLOAT'));
  for (const variable of resultat.variables) {
    assert.match(variable.nom, /^components\/alert\//);
    assert.match(variable.vise?.nom ?? '', /^(theme|layout)\//);
    assert.ok(variable.concerne.length > 0, variable.nom);
  }
  // Une taille sans token exact reste en dur : elle n'est pas liée à un token proche de layout non plus.
  const sansExact = preparerLesTokens(alert({ rayon: 13 }), catalogue(...complet('soft'), ...rayons(['14', 14])), reponses);
  assert.ok(sansExact.variables.every(({ nom, vise }) => nom !== vise?.nom && !(vise?.nom ?? '').endsWith('/14')));
  assert.equal(sansExact.sansCible?.length, 1);
});

// Figma nomme une variable sans sa collection : `primary/solid` dans `theme`, `Button/background` dans `components`.
const sansPrefixe = (entree: EntreeDeVariable): EntreeDeVariable => ({
  ...entree, nom: entree.nom.startsWith(`${entree.collection}/`) ? entree.nom.slice(entree.collection.length + 1) : entree.nom,
  ...(entree.alias ? { alias: entree.alias.replace(/^(theme|layout)\//, '') } : {}),
});

test('des noms sans préfixe de collection trouvent les mêmes cibles que les noms préfixés', () => {
  const jetons = [...complet('soft'), ...rayons(['12', 12])];
  const avec = preparerLesTokens(alert({ rayon: 12 }), catalogue(...jetons), reponses);
  const sans = preparerLesTokens(alert({ rayon: 12 }), catalogue(...jetons.map(sansPrefixe)), reponses);
  assert.ok(sans.variables.length >= 3);
  assert.deepEqual(sans.variables.map(({ nom, vise, attend }) => [nom, vise?.nom, attend]), avec.variables.map(({ nom, vise, attend }) => [nom, vise?.nom, attend]));
  assert.deepEqual(sans.variables.map(({ nom }) => nom.split('/')[0]), sans.variables.map(() => 'components'));
  assert.deepEqual(sans.variables.map(({ vise }) => vise?.nom.split('/')[0]), ['theme', 'theme', 'layout', 'layout']);
  assert.deepEqual(sans.questions, []);
});

test('les palettes et les intensités du thème se lisent sans préfixe', () => {
  const jetons = [...themeDuStatut('danger', 'soft', 'vivid'), ...themeDuStatut('success', 'soft'), ...sizing(['2', 8])].map(sansPrefixe);
  const resultat = preparerLesTokens(alert({ palettes: ['danger', 'inconnue'] }), catalogue(...jetons), reponses);
  const palette = resultat.questions.find(({ id }) => id === 'palette:inconnue');
  assert.deepEqual(palette?.candidats.map(({ nom }) => nom), ['danger', 'success']);
  assert.deepEqual(resultat.questions.map(({ id }) => id).sort(), ['intensite', 'palette:inconnue']);
});

test('une variable existante, nommée sans préfixe, vise déjà son choix', () => {
  const existante: EntreeDeVariable = { nom: 'alert/color/danger/soft/background', collection: 'components', alias: 'v0' };
  const resultat = preparerLesTokens(alert(), catalogue(...complet('soft').map(sansPrefixe), existante), reponses);
  assert.equal(resultat.variables[0].nom, 'components/alert/color/danger/soft/background');
  assert.deepEqual([resultat.variables[0].statut, resultat.questions], ['existe', []]);
});

function deuxCollections(role: 'theme' | 'layout'): CatalogueDeReference {
  const base = catalogue(...complet('soft'));
  return {
    ...base,
    collections: [...base.collections, { cle: `${role}-2`, nom: `${role}-bis`, role, modes: [], etat: 'lue' }],
    variables: [
      ...base.variables,
      ...(role === 'theme'
        ? [{ cle: 'z0', nom: 'theme/danger/soft/surface/default', collection: 'theme-2', type: 'COLOR' as const, etat: 'presente' as const }]
        : [{ cle: 'z0', nom: 'sizing/3', collection: 'layout-2', type: 'FLOAT' as const, etat: 'presente' as const, valeurs: { m: { valeur: 8 } } }]),
    ],
  };
}

test('P31 3.31 (1) : deux collections theme qui portent le même chemin donnent une question qui liste les deux clés, sans départage par l’ordre', () => {
  const resultat = preparerLesTokens(alert(), deuxCollections('theme'), reponses);
  assert.deepEqual(resultat.collectionsEnDouble, [{ role: 'theme', retenue: 'theme', ignoree: 'theme-bis' }]);
  assert.equal(resultat.variables[0].vise, null);
  const question = resultat.questions.find(({ id }) => id === 'cible:components/alert/color/danger/soft/background');
  assert.deepEqual(question?.candidats, [{ cle: 'v0', collection: 'theme', nom: 'theme/danger/soft/surface/default' }, { cle: 'z0', collection: 'theme-bis', nom: 'theme/danger/soft/surface/default' }]);
  // Une réponse par clé désigne exactement une variable ; la même réponse vaut dans l'autre ordre du catalogue.
  const base = deuxCollections('theme');
  const inverse = { ...base, variables: [...base.variables].reverse() };
  for (const catalogueLu of [base, inverse]) {
    const repondu = preparerLesTokens(alert(), catalogueLu, { ...reponses, 'cible:components/alert/color/danger/soft/background': 'z0' });
    assert.equal(repondu.variables[0].vise?.nom, 'theme/danger/soft/surface/default');
    assert.deepEqual(repondu.questions.map(({ id }) => id), []);
  }
  const ordre = preparerLesTokens(alert(), inverse, reponses).questions.find(({ id }) => id.startsWith('cible:'));
  assert.deepEqual(ordre?.candidats.map(({ cle }) => cle), ['v0', 'z0'], 'les clés d’un même nom se rangent par clé, pas par ordre du catalogue');
});

test('P31 3.31 (1) : deux collections layout donnent toutes les tailles exactes comme candidates', () => {
  const resultat = preparerLesTokens(alert(), deuxCollections('layout'), reponses);
  assert.deepEqual(resultat.collectionsEnDouble, [{ role: 'layout', retenue: 'layout', ignoree: 'layout-bis' }]);
  const taille = resultat.variables.find(({ type }) => type === 'FLOAT');
  assert.equal(taille?.vise, null);
  assert.deepEqual(resultat.questions.find(({ id }) => id.startsWith('cible:'))?.candidats.map(({ nom }) => nom), ['layout/sizing/2', 'layout/sizing/3']);
});

/** La library lue porte deux collections `components` ; chaque variable du composant y est publiée sous le même chemin. */
function deuxCollectionsDeComposants(options: { library?: boolean; inverse?: boolean } = {}): CatalogueDeReference {
  const base = catalogue(...complet('soft'));
  const homonyme = (cle: string, collection: string): CatalogueDeReference['variables'][number] =>
    ({ cle, nom: 'alert/color/danger/soft/background', collection, type: 'COLOR', etat: 'non-chargee' });
  const variables = [...base.variables, homonyme('c0', 'components'), homonyme('c1', 'components-2')];
  return {
    ...base,
    library: options.library === false ? null : { nom: 'UCM', cle: 'lib' },
    collections: [...base.collections, { cle: 'components-2', nom: 'components-2', role: 'components', modes: [], etat: 'lue' }],
    variables: options.inverse ? variables.reverse() : variables,
  };
}

test('P31 3.31 (1) : deux variables de même chemin dans deux collections components donnent une question qui liste les deux clés', () => {
  for (const inverse of [false, true]) {
    const resultat = preparerLesTokens(alert(), deuxCollectionsDeComposants({ inverse }), reponses);
    const id = 'variable:components/alert/color/danger/soft/background';
    const question = resultat.questions.find((candidate) => candidate.id === id);
    assert.deepEqual(question?.candidats, [{ cle: 'c0', collection: 'components', nom: 'components/alert/color/danger/soft/background' }, { cle: 'c1', collection: 'components-2', nom: 'components/alert/color/danger/soft/background' }]);
    assert.ok(resultat.variables[0].attend.includes(id), 'la variable attend la réponse');
    // Une réponse par clé retient la variable existante visée : elle ne vise pas le choix, donc la question de remplacement suit.
    const repondu = preparerLesTokens(alert(), deuxCollectionsDeComposants({ inverse }), { ...reponses, [id]: 'c1' });
    assert.ok(!repondu.questions.some((candidate) => candidate.id === id));
    assert.deepEqual(repondu.questions.map(({ id: autre }) => autre), ['existante:components/alert/color/danger/soft/background']);
  }
});

test('P31 3.31 (2) : deux collections components de la library bloquent la Préparation, celles d’un fichier sans library gardent leur choix de destination', () => {
  assert.deepEqual(preparerLesTokens(alert(), deuxCollectionsDeComposants(), reponses).collectionsEnDouble, [{ role: 'components', retenue: 'components', ignoree: 'components-2' }]);
  assert.deepEqual(preparerLesTokens(alert(), deuxCollectionsDeComposants({ library: false }), reponses).collectionsEnDouble, []);
});

// P31, 3.32 (B2) : le thème et les variables du composant se cherchent sans casse, et le nom réel du fichier est celui qui reste.
const FOND_D_ALERT = 'components/alert/color/danger/soft/background';
const enCapitales = (entree: EntreeDeVariable): EntreeDeVariable => ({
  ...entree, nom: entree.nom.split('/').map((segment, rang) => (rang === 0 ? segment : `${segment[0].toUpperCase()}${segment.slice(1)}`)).join('/'),
});

test('P31 3.32 (1) : un thème écrit en capitales vise la même variable qu’un thème en minuscules, sous son nom réel', () => {
  const minuscules = preparerLesTokens(alert(), catalogue(...complet('soft')), reponses);
  const capitales = preparerLesTokens(alert(), catalogue(...complet('soft').map(enCapitales)), reponses);
  const fond = (resultat: typeof minuscules) => resultat.variables.find(({ nom }) => nom === FOND_D_ALERT);
  assert.equal(fond(minuscules)?.vise?.nom, 'theme/danger/soft/surface/default');
  assert.equal(fond(capitales)?.vise?.nom, 'theme/Danger/Soft/Surface/Default', 'le nom réel du fichier reste');
  assert.deepEqual(fond(capitales)?.vise?.crans, fond(minuscules)?.vise?.crans);
  assert.deepEqual([capitales.questions, capitales.couleursSansCible], [[], []]);
  assert.deepEqual(capitales.variables.map(({ nom, statut, attend }) => [nom, statut, attend]), minuscules.variables.map(({ nom, statut, attend }) => [nom, statut, attend]));
  // La même clé : une variable du composant qui vise `v0` (surface/default) est reconnue comme visant ce choix.
  const existante: EntreeDeVariable = { nom: FOND_D_ALERT, collection: 'components', alias: 'v0' };
  assert.equal(preparerLesTokens(alert(), catalogue(...complet('soft').map(enCapitales), existante), reponses).variables[0].statut, 'existe');
});

test('P31 3.32 (2) : deux variables du thème qui ne diffèrent que par la casse donnent une question qui liste leurs deux clés', () => {
  const base = catalogue(...complet('soft'));
  const jumelle = { cle: 'j0', nom: 'theme/Danger/Soft/Surface/Default', collection: 'theme', type: 'COLOR' as const, etat: 'presente' as const };
  for (const variables of [[...base.variables, jumelle], [jumelle, ...base.variables]]) {
    const resultat = preparerLesTokens(alert(), { ...base, variables }, reponses);
    const question = resultat.questions.find(({ id }) => id === `cible:${FOND_D_ALERT}`);
    assert.deepEqual(question?.candidats, [
      { cle: 'j0', collection: 'theme', nom: 'theme/Danger/Soft/Surface/Default' }, { cle: 'v0', collection: 'theme', nom: 'theme/danger/soft/surface/default' },
    ], 'les deux clés, rangées par nom puis par clé : l’ordre du catalogue ne change rien');
    assert.equal(resultat.variables[0].vise, null);
    // Une réponse par clé retient exactement cette variable, sous son nom réel.
    for (const [cle, nom] of [['j0', 'theme/Danger/Soft/Surface/Default'], ['v0', 'theme/danger/soft/surface/default']]) {
      const repondu = preparerLesTokens(alert(), { ...base, variables }, { ...reponses, [`cible:${FOND_D_ALERT}`]: cle });
      assert.equal(repondu.variables[0].vise?.nom, nom, cle);
      assert.deepEqual(repondu.questions, []);
    }
  }
});

test('P31 3.32 : une variable du composant déjà là sous une autre casse est la variable existante, sans doublon', () => {
  const existante: EntreeDeVariable = { nom: 'Alert/Color/Danger/Soft/Background', collection: 'components', alias: 'v0' };
  const resultat = preparerLesTokens(alert(), catalogue(...complet('soft'), existante), reponses);
  assert.deepEqual([resultat.variables[0].nom, resultat.variables[0].statut, resultat.questions], [FOND_D_ALERT, 'existe', []]);
  // Deux variables du composant qui ne diffèrent que par la casse : une question, jamais la première lue.
  const jumelle: EntreeDeVariable = { nom: 'alert/color/danger/soft/background', collection: 'components', alias: 'v0' };
  const deux = preparerLesTokens(alert(), catalogue(...complet('soft'), existante, jumelle), reponses);
  const question = deux.questions.find(({ id }) => id === `variable:${FOND_D_ALERT}`);
  assert.deepEqual(question?.candidats.map(({ nom }) => nom), ['components/Alert/Color/Danger/Soft/Background', 'components/alert/color/danger/soft/background'], 'chaque candidate porte son nom réel');
  assert.ok(question?.candidats.every((candidat) => candidat.cle !== undefined && candidat.collection === 'components'));
});

test('une collection par rôle ne signale rien', () => {
  assert.deepEqual(preparerLesTokens(alert(), catalogue(...complet('soft')), reponses).collectionsEnDouble, []);
});

test('la Préparation lit le type : un texte nommé Frame 12 ne reçoit pas de question de nom', () => {
  const composant = alert();
  composant.variants.forEach((variant) => { variant.layers[1].nom = 'Frame 12'; });
  const resultat = preparerLesTokens(composant, catalogue(...complet('soft')), reponses);
  assert.deepEqual(resultat.questions.filter(({ id }) => id.startsWith('nom:')), []);
});

// P37, lot 3c : la réponse à une question de nom renomme le calque, pour que le token et le calque portent le même élément.
const deuxVariants = (nom = 'Frame 12'): ReleveDeComposant => {
  const composant = alert({ palettes: ['danger', 'success'] });
  composant.variants.forEach((variant) => { variant.layers[0].nom = nom; });
  return composant;
};
const catalogueDeDeux = () => catalogue(...theme('soft'), ...themeDuStatut('success', 'soft'), ...sizing(['2', 8]));

test('une réponse de nom renomme, en une correction, le calque de chaque variant que la question couvre', () => {
  const sans = preparerLesTokens(deuxVariants(), catalogueDeDeux(), reponses);
  assert.deepEqual(sans.renommages, []);
  const repondu = preparerLesTokens(deuxVariants(), catalogueDeDeux(), { ...reponses, 'nom:Frame 12': '  badge ' });
  assert.deepEqual(repondu.nomsRefuses, []);
  assert.equal(repondu.renommages?.length, 1);
  const [correction] = repondu.renommages!;
  assert.equal(correction.sorte, 'nom-de-calque');
  assert.deepEqual(correction.cible, { layer: 'danger:f', layers: ['danger:f', 'success:f'] });
  assert.equal(correction.avant, 'Frame 12');
  assert.deepEqual(correction.apres, { nom: 'badge' });
  assert.equal(correction.aRelire.avant, 'Frame 12');
});

test('un nom ambigu se renomme calque par calque, un nom déjà celui du calque n’écrit rien', () => {
  const composant = alert({ palettes: ['danger'] });
  composant.variants[0].layers.push(layer('danger:b1', 'badge', 'FRAME', { peintures: fond() }), layer('danger:b2', 'badge', 'FRAME', { peintures: fond() }));
  const ids = ['nom:badge:danger:danger:b1', 'nom:badge:danger:danger:b2'];
  const resultat = preparerLesTokens(composant, catalogue(...complet('soft')), { ...reponses, [ids[0]]: 'badge', [ids[1]]: 'pastille' });
  assert.deepEqual(resultat.renommages?.map(({ cible, apres }) => [cible.layers, apres.nom]), [[['danger:b2'], 'pastille']]);
});

test('une saisie vide, avec une barre ou au nom par défaut est refusée : la question reste ouverte et rien ne se renomme', () => {
  const refus = (saisie: string) => preparerLesTokens(deuxVariants(), catalogueDeDeux(), { ...reponses, 'nom:Frame 12': saisie });
  for (const [saisie, raison] of [['   ', 'vide'], ['a/b', 'barre-oblique'], ['Frame 3', 'nom-par-defaut']] as const) {
    const plan = refus(saisie);
    assert.deepEqual(plan.nomsRefuses, [{ question: 'nom:Frame 12', raison }], saisie);
    assert.deepEqual(plan.renommages, [], saisie);
    assert.deepEqual(plan.questions.map(({ id }) => id), ['nom:Frame 12'], saisie);
    assert.ok(plan.variables.some(({ attend }) => attend.includes('nom:Frame 12')), saisie);
  }
});

test('un nom que porte déjà un frère du même parent est refusé', () => {
  const composant = deuxVariants();
  composant.variants.forEach((variant) => variant.layers.push(layer(`${variant.id}:s`, 'Badge', 'FRAME')));
  const plan = preparerLesTokens(composant, catalogueDeDeux(), { ...reponses, 'nom:Frame 12': 'badge' });
  assert.deepEqual(plan.nomsRefuses, [{ question: 'nom:Frame 12', raison: 'frere' }]);
  assert.deepEqual(plan.renommages, []);
});

test('deux questions qui prennent le même nom dans un variant : la seconde est refusée', () => {
  const composant = alert({ palettes: ['danger'] });
  composant.variants[0].layers.push(layer('danger:b1', 'Frame 7', 'FRAME', { peintures: fond() }));
  const plan = preparerLesTokens(composant, catalogue(...complet('soft')), { ...reponses, 'nom:Frame 7': 'badge' });
  assert.deepEqual(plan.renommages?.map(({ cible }) => cible.layers), [['danger:b1']]);
  assert.deepEqual(plan.nomsRefuses, []);
  composant.variants[0].layers[0].nom = 'Frame 12';
  const deux = preparerLesTokens(composant, catalogue(...complet('soft')), { ...reponses, 'nom:Frame 7': 'badge', 'nom:Frame 12': 'badge' });
  assert.deepEqual(deux.nomsRefuses, [{ question: 'nom:Frame 7', raison: 'frere' }]);
  assert.equal(deux.renommages?.length, 1);
});

test('le token créé porte l’élément choisi et le calque renommé le porte aussi : C25 et C66 gardent le candidat', () => {
  const composant = alert({ nomDuFond: 'Frame 12' });
  const plan = preparerLesTokens(composant, catalogue(...complet('soft')), { ...reponses, 'nom:Frame 12': 'container' });
  assert.equal(plan.questions.length, 0);
  assert.equal(plan.variables[0].nom, 'components/alert/color/container/danger/soft/background');
  const token = { lecture: [{ role: 'element', segment: 'container' }], segments: [] } as unknown as TokenDuComposant;
  const calque = composant.variants[0].layers[0];
  // Avant l'écriture : le calque garde son nom par défaut, le candidat est écarté.
  assert.equal(tokenVautPourLeLayer(token, {}, { valeurs: {} }, calque.nom), false);
  // Après : la correction donne au calque le nom du token.
  const [renommage] = plan.renommages!;
  assert.deepEqual(renommage.cible.layers, [calque.id]);
  assert.equal(tokenVautPourLeLayer(token, {}, { valeurs: {} }, renommage.apres.nom), true);
  // Le nom d'un autre élément n'est plus un candidat du calque renommé.
  const autre = { lecture: [{ role: 'element', segment: 'badge' }], segments: [] } as unknown as TokenDuComposant;
  assert.equal(tokenVautPourLeLayer(autre, {}, { valeurs: {} }, renommage.apres.nom), false);
});

// Régressions de la passe de vérification du paquet A (tour 1) ; noms inventés.

test('A-6 : choisir le candidat qui garde le nom du calque ne renomme pas le calque', () => {
  const composant = alert({ nomDuFond: 'Fond' });
  composant.variants[0].layers.push(layer('danger:z', 'Zone Gauche', 'FRAME', { parent: 'danger:f', peintures: fond() }));
  const jetons = catalogue(...complet('soft'));
  const ouvert = preparerLesTokens(composant, jetons, reponses);
  assert.deepEqual(ouvert.questions.find(({ id }) => id === 'nom:Zone Gauche')?.candidats, [{ nom: 'zone-gauche' }], 'la question offre le nom du calque comme candidat');
  const garde = preparerLesTokens(composant, jetons, { ...reponses, 'nom:Fond': 'fond', 'nom:Zone Gauche': 'zone-gauche' });
  assert.deepEqual(garde.renommages, []);
  assert.deepEqual(garde.nomsRefuses, []);
  assert.deepEqual(garde.questions, [], 'garder le nom répond à la question');
  const autre = preparerLesTokens(composant, jetons, { ...reponses, 'nom:Fond': 'carte', 'nom:Zone Gauche': 'zone-gauche' });
  assert.deepEqual(autre.renommages?.map(({ cible, avant, apres }) => [cible.layers, avant, apres.nom]), [[['danger:f'], 'Fond', 'carte']]);
});

test('A-7 : un calque qu une règle @icons cite n est pas renommé par une réponse, qui est refusée', () => {
  const composant = alert({ nomDuFond: 'Frame 12' });
  const jetons = catalogue(...complet('soft'));
  const citee = preparerLesTokens(composant, jetons, { ...reponses, 'nom:Frame 12': 'badge' }, { nomsDesIcones: ['Frame 12'] });
  assert.deepEqual(citee.nomsRefuses, [{ question: 'nom:Frame 12', raison: 'regle-icone' }]);
  assert.deepEqual(citee.renommages, []);
  assert.deepEqual(citee.questions.map(({ id }) => id), ['nom:Frame 12'], 'la question reste ouverte');
  const inconnues = preparerLesTokens(composant, jetons, { ...reponses, 'nom:Frame 12': 'badge' }, { nomsDesIcones: 'inconnus' });
  assert.deepEqual(inconnues.nomsRefuses, [{ question: 'nom:Frame 12', raison: 'regles-inconnues' }]);
  assert.deepEqual(inconnues.renommages, []);
  const autre = preparerLesTokens(composant, jetons, { ...reponses, 'nom:Frame 12': 'badge' }, { nomsDesIcones: ['Icon'] });
  assert.deepEqual(autre.nomsRefuses, []);
  assert.equal(autre.renommages?.length, 1);
});

test('A-7 : un calque cité garde son nom quand la réponse ne change pas sa forme reconnue', () => {
  const composant = alert({ nomDuFond: 'Fond' });
  const plan = preparerLesTokens(composant, catalogue(...complet('soft')), { ...reponses, 'nom:Fond': 'fond' }, { nomsDesIcones: ['Fond'] });
  assert.deepEqual(plan.nomsRefuses, []);
  assert.deepEqual(plan.renommages, []);
});

// P31, 3.21 (A1) : les emplacements peints sous les instances de l'hôte.

const gris = { r: 0.5, g: 0.5, b: 0.5, a: 1 };
const peinture = (couleur = rouge, indice = 0): LayerLu['peintures'][number] => ({ champ: 'fills', indice, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur });
/** Un emplacement sous une instance : `changee` pose du rouge là où le maître a du gris, sinon la peinture est celle du maître. */
function sousInstance(id: string, nom: string, type: string, etat: 'changee' | 'inchangee', extras: Partial<EmplacementInventorie> = {}): EmplacementInventorie {
  return {
    calque: { id, nom, type }, champ: 'fills', indice: 0, etat,
    posee: { peinture: peinture(etat === 'changee' ? rouge : gris), liaison: null }, attendue: { peinture: peinture(gris), liaison: null }, ...extras,
  };
}
const liaisonDe = (nom: string, collection = 'components') => ({ champ: 'fills', indice: 0, porteur: 'p', variable: { id: `id-${nom}`, cle: `cle-${nom}`, nom, collection, distante: false } });

interface Occurrence { id: string; nom: string; piece: string; valeurs?: Record<string, string>; inventaire: EmplacementInventorie[] }
const pose = ({ id, nom, piece, valeurs, inventaire }: Occurrence): LayerLu => layer(id, nom, 'INSTANCE', {
  parent: 'racine', sorte: 'piece-interne', instanceDe: { cle: `cle-${piece}`, nom: piece, distante: false, pilotee: null, ...(valeurs ? { valeurs } : {}) }, inventaireDInstance: inventaire,
});

/** Un hôte à un variant (`State=Pressed`) qui pose les occurrences données. */
function hote(nom: string, occurrences: Occurrence[], extras: Partial<ReleveDeComposant> = {}): ReleveDeComposant {
  return {
    version: 1, jeu: { cle: nom, id: nom, nom },
    proprietes: [
      { nom: 'Palette', type: 'VARIANT', valeurs: ['danger'], defaut: 'danger' }, { nom: 'Style', type: 'VARIANT', valeurs: ['soft'], defaut: 'soft' },
      { nom: 'State', type: 'VARIANT', valeurs: ['Default', 'Hover', 'Pressed'], defaut: 'Default' },
    ],
    variants: [{
      id: 'v1', nom: 'Palette=danger, Style=soft, State=Pressed', valeurs: { Palette: 'danger', Style: 'soft', State: 'Pressed' }, modesEffectifs: {},
      layers: [layer('racine', 'racine', 'FRAME'), ...occurrences.map(pose)],
    }],
    lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb', ...extras,
  };
}

const catalogueDeLHote = () => catalogue(...theme('soft'));
const reponsesDeLHote = { 'dossier:soft': 'surface' };

test('P31 3.21 (1) : un texte, une icône et un fond sous deux niveaux d’instances ont chacun un emplacement dans l’index, BoutonBalise comme ChampBalise', () => {
  const bouton = hote('BoutonBalise', [
    { id: 'icone', nom: 'icone', piece: 'Icon', inventaire: [sousInstance('I1;2;3', 'Trace', 'VECTOR', 'inchangee')] },
    {
      id: 'etiquette', nom: 'etiquette', piece: '.Etiquette',
      inventaire: [
        sousInstance('I4;5', 'Libelle', 'TEXT', 'inchangee'),
        // Un fond sans texte ni icône, puis un décor peint dans une instance de la pièce : ni l'un ni l'autre n'est un texte ou une icône.
        sousInstance('I4;6', 'Fond', 'FRAME', 'inchangee'),
        sousInstance('I4;7;8', 'Decor', 'RECTANGLE', 'changee'),
      ],
    },
  ]);
  const champ = hote('ChampBalise', [{ id: 'libelle', nom: 'libelle', piece: '.Libelle', inventaire: [sousInstance('I9;10', 'Texte', 'TEXT', 'inchangee')] }]);
  assert.deepEqual(emplacementsDuReleve(bouton).map(({ calque, occurrence, etat }) => [calque.id, calque.type, occurrence.id, etat]), [
    ['I1;2;3', 'VECTOR', 'icone', 'inchangee'], ['I4;5', 'TEXT', 'etiquette', 'inchangee'], ['I4;6', 'FRAME', 'etiquette', 'inchangee'], ['I4;7;8', 'RECTANGLE', 'etiquette', 'changee'],
  ]);
  assert.deepEqual(emplacementsDuReleve(champ).map(({ calque, proprietaire }) => [calque.id, proprietaire]), [['I9;10', 'ChampBalise']]);
  const [premier] = emplacementsDuReleve(bouton);
  assert.deepEqual(premier.destination, { layer: 'I1;2;3', champ: 'fills', indice: 0 });
  assert.equal(new Set(emplacementsDuReleve(bouton).map(({ cle }) => cle)).size, 4);
});

test('P31 3.21 (2) : une peinture changée et une peinture inchangée ont chacune une ligne, la couleur du maître ne filtre rien', () => {
  const releve = hote('BoutonBalise', [
    { id: 'icone', nom: 'icone', piece: 'Icon', inventaire: [sousInstance('I1;2', 'Trace', 'VECTOR', 'changee'), sousInstance('I1;3', 'Trace', 'VECTOR', 'inchangee')] },
  ]);
  const plan = preparerLesTokens(releve, catalogueDeLHote(), reponsesDeLHote);
  assert.deepEqual(plan.emplacements?.map(({ calque, etat, sorte, verdict }) => [calque, etat, sorte, verdict]), [
    ['I1;2', 'changee', 'neutre', 'a-lier'], ['I1;3', 'inchangee', 'neutre', 'a-lier'],
  ]);
  const icone = plan.variables.filter(({ nom }) => nom.endsWith('/icon'));
  assert.equal(icone.length, 1, 'une seule variable : les deux calques partagent le même token');
  assert.deepEqual(icone[0].concerne.map(({ layer, instance }) => [layer, instance]), [['I1;2', 'icone'], ['I1;3', 'icone']]);
  assert.equal(icone[0].vise?.nom, 'theme/danger/soft/surface/foreground');
});

test('P31 3.21 (3) : deux occurrences en State=Default et State=Hover reçoivent les deux clés, malgré l’état Pressed de l’hôte', () => {
  const releve = hote('BoutonBalise', [
    { id: 'icone-a', nom: 'icone-a', piece: 'Icon', valeurs: { State: 'Default' }, inventaire: [sousInstance('I1;2', 'Trace', 'VECTOR', 'inchangee')] },
    { id: 'icone-b', nom: 'icone-b', piece: 'Icon', valeurs: { State: 'Hover' }, inventaire: [sousInstance('I3;2', 'Trace', 'VECTOR', 'inchangee')] },
  ]);
  const plan = preparerLesTokens(releve, catalogueDeLHote(), { ...reponsesDeLHote, 'nom:icone-a': 'gauche', 'nom:icone-b': 'droite' });
  assert.deepEqual(plan.questions, []);
  const noms = plan.variables.map(({ nom }) => nom);
  assert.equal(noms.length, 2);
  assert.ok(noms.some((nom) => nom.endsWith('/gauche/danger/soft/default/icon')), noms.join(', '));
  assert.ok(noms.some((nom) => nom.endsWith('/droite/danger/soft/hover/icon')), noms.join(', '));
  assert.ok(noms.every((nom) => !nom.includes('/pressed/')));
  const index = emplacementsDuReleve(releve);
  assert.deepEqual(index.map(({ valeurs }) => valeurs.State), ['Default', 'Hover']);
  assert.deepEqual(index.map(({ valeurs }) => valeurs.Palette), ['danger', 'danger']);
});

test('P31 3.21 : un label lié à ses tokens de pièce reste dans son maître, une pièce inconnue pose une question, des axes illisibles aussi', () => {
  const propre = hote('ChampBalise', [{
    id: 'libelle', nom: 'libelle', piece: '.Libelle',
    inventaire: [sousInstance('I9;10', 'Texte', 'TEXT', 'inchangee', { posee: { peinture: peinture(gris), liaison: liaisonDe('Libelle/color/foreground') }, attendue: { peinture: peinture(gris), liaison: liaisonDe('Libelle/color/foreground') } })],
  }]);
  const gardee = preparerLesTokens(propre, catalogueDeLHote(), reponsesDeLHote);
  assert.deepEqual(gardee.emplacements?.map(({ sorte, verdict }) => [sorte, verdict]), [['propre', 'garde-dans-le-maitre']]);
  assert.deepEqual(gardee.variables, []);

  const inconnue = hote('ChampBalise', [{ id: 'aide', nom: 'aide', piece: '.Aide', valeurs: { State: 'Default' }, inventaire: [sousInstance('I11;12', 'Fond', 'FRAME', 'inchangee')] }]);
  const ouverte = preparerLesTokens(inconnue, catalogueDeLHote(), reponsesDeLHote);
  assert.deepEqual(ouverte.questions.map(({ id, candidats, indice }) => [id, candidats.map(({ nom }) => nom), indice]), [['piece:cle-.Aide', ['neutre', 'propre'], '.Aide']]);
  assert.deepEqual(ouverte.emplacements?.map(({ sorte, verdict }) => [sorte, verdict]), [['indeterminee', 'question']]);
  assert.equal(ouverte.variables.length, 0);
  const declaree = preparerLesTokens(inconnue, catalogueDeLHote(), { ...reponsesDeLHote, 'piece:cle-.Aide': 'neutre' });
  assert.deepEqual(declaree.questions, []);
  assert.deepEqual(declaree.variables.map(({ nom, concerne }) => [nom.split('/').at(-1), concerne[0].declaree]), [['background', true]]);
  const gardeeParLeDesigner = preparerLesTokens(inconnue, catalogueDeLHote(), { ...reponsesDeLHote, 'piece:cle-.Aide': 'propre' });
  assert.deepEqual([gardeeParLeDesigner.questions, gardeeParLeDesigner.variables], [[], []]);

  const illisible = hote('BoutonBalise', [{ id: 'icone', nom: 'icone', piece: 'Icon', inventaire: [sousInstance('I1;2', 'Trace', 'VECTOR', 'inchangee')] }], {
    lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [{ layer: 'icone', champ: 'variantProperties', motif: 'refusé' }] },
  });
  const sansAxes = preparerLesTokens(illisible, catalogueDeLHote(), reponsesDeLHote);
  assert.deepEqual(sansAxes.questions.map(({ id }) => id), ['axes:v1:icone']);
  assert.equal(sansAxes.variables.length, 0);
  // Une valeur que l'hôte ne connaît pas pour cet axe n'est pas une cible déduite : même question.
  const inconnueDeLHote = hote('BoutonBalise', [{ id: 'icone', nom: 'icone', piece: 'Icon', valeurs: { State: 'Survol' }, inventaire: [sousInstance('I1;2', 'Trace', 'VECTOR', 'inchangee')] }]);
  assert.deepEqual(preparerLesTokens(inconnueDeLHote, catalogueDeLHote(), reponsesDeLHote).questions.map(({ id }) => id), ['axes:v1:icone']);
});

/** P31 3.22 (A2) : les wrappers que le designer déclare propres à l'hôte. */
const AXES_DU_MAITRE = (state: string): Record<string, string> => ({ Palette: 'danger', Style: 'soft', State: state });

interface VariantDeMaitre { id: string; state: string; occurrences: Occurrence[] }

/** Un wrapper posé par l'hôte : ses variants sont lus avec leurs layers, comme `lireUnWrapper` les rend. */
function maitreDe(cle: string, nom: string, variants: VariantDeMaitre[], extras: { distante?: boolean; id?: string } = {}): NonNullable<ReleveDeComposant['wrappers']>[number] {
  return {
    id: extras.id ?? `id-${cle}`, cle, nom, proprietes: [], ...(extras.distante === undefined ? { distante: false } : { distante: extras.distante }),
    variants: variants.map(({ id, state, occurrences }) => ({
      id, nom: `Palette=danger, Style=soft, State=${state}`, valeurs: AXES_DU_MAITRE(state), liaisons: [], modesEffectifs: {},
      layers: [layer('racine-m', 'racine', 'FRAME'), ...occurrences.map((occurrence) => ({ ...pose(occurrence), parent: 'racine-m' }))],
    })),
  };
}

const iconeDuMaitre = (id: string, calque: string, valeurs?: Record<string, string>): Occurrence =>
  ({ id, nom: id, piece: 'Icon', ...(valeurs ? { valeurs } : {}), inventaire: [sousInstance(calque, 'Trace', 'VECTOR', 'inchangee')] });
const DEUX_VARIANTS = (): VariantDeMaitre[] => [
  { id: 'm-v0', state: 'Default', occurrences: [iconeDuMaitre('n1', 'In1;t1')] },
  { id: 'm-v1', state: 'Hover', occurrences: [iconeDuMaitre('n1', 'In1;t1')] },
];
const MAITRE = 'cle-.Etiquette';

const boutonAvecMaitre = (maitres = [maitreDe(MAITRE, '.Etiquette', DEUX_VARIANTS())], occurrences: Occurrence[] = []): ReleveDeComposant =>
  hote('BoutonBalise', occurrences, { wrappers: maitres });

test('P31 3.22 (1) : un wrapper propre à BoutonBalise donne les emplacements de chacun de ses variants, sans les mêler à la matrice de l’hôte', () => {
  const bouton = boutonAvecMaitre(undefined, [{ id: 'icone', nom: 'icone', piece: 'Icon', inventaire: [sousInstance('I1;2', 'Trace', 'VECTOR', 'inchangee')] }]);
  // Sans déclaration, l'index ne lit que l'hôte.
  assert.deepEqual(emplacementsDuReleve(bouton).map(({ calque }) => calque.id), ['I1;2']);
  const propres = emplacementsDuReleve(bouton, new Set([MAITRE]));
  assert.deepEqual(propres.map(({ calque, variant, maitre, proprietaire }) => [calque.id, variant.id, maitre?.cle, proprietaire]), [
    ['I1;2', 'v1', undefined, 'BoutonBalise'], ['In1;t1', 'm-v0', MAITRE, `id-${MAITRE}`], ['In1;t1', 'm-v1', MAITRE, `id-${MAITRE}`],
  ]);
  assert.deepEqual(propres.map(({ valeurs }) => valeurs.State), ['Pressed', 'Default', 'Hover']);
  assert.equal(new Set(propres.map(({ cle }) => cle)).size, 3);
  assert.deepEqual(bouton.variants.map(({ id }) => id), ['v1'], 'la matrice de l’hôte ne change pas');

  const plan = preparerLesTokens(bouton, catalogueDeLHote(), { ...reponsesDeLHote, [`maitre:${MAITRE}`]: 'oui' });
  assert.deepEqual(plan.questions, []);
  const duMaitre = plan.variables.filter(({ concerne }) => concerne.some(({ maitre }) => maitre === MAITRE));
  assert.deepEqual(duMaitre.map(({ nom, concerne }) => [nom.split('/').slice(3).join('/'), concerne.map(({ variant, layer, instance, maitre }) => [variant, layer, instance, maitre])]), [
    ['danger/soft/default/icon', [['m-v0', 'In1;t1', 'n1', MAITRE]]], ['danger/soft/hover/icon', [['m-v1', 'In1;t1', 'n1', MAITRE]]],
  ]);
  assert.deepEqual(plan.maitres?.map(({ cle, verdict }) => [cle, verdict]), [[MAITRE, 'propre']]);
  assert.deepEqual(plan.emplacements?.filter(({ maitre }) => maitre !== undefined).map(({ variant, verdict }) => [variant, verdict]), [['m-v0', 'a-lier'], ['m-v1', 'a-lier']]);
  assert.deepEqual(plan.variables.filter(({ concerne }) => concerne.every(({ maitre }) => maitre === undefined)).map(({ concerne }) => concerne[0].variant), ['v1']);
});

test('P31 3.22 (2) : le même maître posé par BoutonBalise et ChampBalise donne une question à chacun, la réponse de l’un ne vaut pas pour l’autre, un maître distant n’en pose aucune', () => {
  const bouton = boutonAvecMaitre();
  const champ = hote('ChampBalise', [], { wrappers: [maitreDe(MAITRE, '.Etiquette', DEUX_VARIANTS())] });
  for (const releve of [bouton, champ]) {
    const plan = preparerLesTokens(releve, catalogueDeLHote(), reponsesDeLHote);
    assert.deepEqual(plan.questions.map(({ id, candidats, indice }) => [id, candidats.map(({ nom }) => nom), indice]), [[`maitre:${MAITRE}`, ['oui', 'non'], '.Etiquette']], releve.jeu.nom);
    assert.deepEqual(plan.variables, [], 'sans réponse, rien ne se prépare dans le maître');
    assert.deepEqual(plan.maitres?.map(({ verdict }) => verdict), ['question']);
    assert.deepEqual(emplacementsDuReleve(releve).filter(({ maitre }) => maitre), [], 'l’index sans déclaration ne contient aucun emplacement du maître');
  }
  const reponduPourLeBouton = preparerLesTokens(bouton, catalogueDeLHote(), { ...reponsesDeLHote, [`maitre:${MAITRE}`]: 'oui' });
  assert.equal(reponduPourLeBouton.variables.length, 2);
  assert.deepEqual(preparerLesTokens(champ, catalogueDeLHote(), reponsesDeLHote).variables, [], 'ChampBalise n’a pas déclaré le maître');

  // Un maître que le designer dit partagé ne se prépare pas, et ne pose plus de question.
  const partage = preparerLesTokens(bouton, catalogueDeLHote(), { ...reponsesDeLHote, [`maitre:${MAITRE}`]: 'non' });
  assert.deepEqual([partage.questions, partage.variables, partage.maitres?.map(({ verdict }) => verdict)], [[], [], ['partage']]);

  // Un maître distant, ou dont la lecture ne dit pas s'il est local, ne change jamais : ni question, ni emplacement, même déclaré.
  for (const distante of [true, undefined]) {
    const maitre = maitreDe(MAITRE, '.Etiquette', DEUX_VARIANTS());
    const sansDistance = distante === undefined ? (() => { const { distante: _retire, ...reste } = maitre; return reste; })() : { ...maitre, distante };
    const releve = hote('BoutonBalise', [], { wrappers: [sansDistance] });
    const plan = preparerLesTokens(releve, catalogueDeLHote(), { ...reponsesDeLHote, [`maitre:${MAITRE}`]: 'oui' });
    assert.deepEqual([plan.questions, plan.variables, plan.maitres?.map(({ verdict }) => verdict)], [[], [], ['distant']], String(distante));
    assert.deepEqual(emplacementsDuReleve(releve, new Set([MAITRE])), []);
  }
});

test('P31 3.22 : un maître déclaré propre prend les emplacements que l’hôte lisait sous ses instances, seulement quand le maître porte le même calque', () => {
  const maitre = maitreDe(MAITRE, '.Etiquette', DEUX_VARIANTS());
  const occurrences: Occurrence[] = [{
    id: 'etiquette', nom: 'etiquette', piece: '.Etiquette',
    // `Ietiquette;n1;t1` est le calque `In1;t1` du maître, vu sous l'instance de l'hôte ; `Ietiquette;autre` n'a pas de pendant dans le maître.
    inventaire: [sousInstance('Ietiquette;n1;t1', 'Trace', 'VECTOR', 'inchangee'), sousInstance('Ietiquette;autre', 'Trace', 'VECTOR', 'inchangee')],
  }];
  const bouton = hote('BoutonBalise', occurrences, { wrappers: [maitre] });
  const reponsesPieces = { ...reponsesDeLHote, 'piece:cle-.Etiquette': 'neutre' };
  const sansDeclaration = preparerLesTokens(bouton, catalogueDeLHote(), { ...reponsesPieces, [`maitre:${MAITRE}`]: 'non' });
  assert.deepEqual(sansDeclaration.emplacements?.map(({ calque, verdict }) => [calque, verdict]), [['Ietiquette;n1;t1', 'a-lier'], ['Ietiquette;autre', 'a-lier']]);
  const declare = preparerLesTokens(bouton, catalogueDeLHote(), { ...reponsesPieces, [`maitre:${MAITRE}`]: 'oui' });
  assert.deepEqual(declare.emplacements?.map(({ calque, variant, verdict }) => [calque, variant, verdict]), [
    ['Ietiquette;n1;t1', 'v1', 'dans-le-maitre'], ['Ietiquette;autre', 'v1', 'a-lier'], ['In1;t1', 'm-v0', 'a-lier'], ['In1;t1', 'm-v1', 'a-lier'],
  ]);
  assert.ok(declare.variables.every(({ concerne }) => concerne.every(({ layer }) => layer !== 'Ietiquette;n1;t1')), 'le calque du maître n’est pas écrit deux fois');
});

test('P31 3.22 : deux fois le même wrapper dans le relevé ne donnent qu’un emplacement par calque ; un axe de l’hôte absent du maître pose une question', () => {
  const maitre = maitreDe(MAITRE, '.Etiquette', DEUX_VARIANTS());
  const double = hote('BoutonBalise', [], { wrappers: [maitre, maitre] });
  assert.equal(emplacementsDuReleve(double, new Set([MAITRE])).length, 2);
  assert.equal(preparerLesTokens(double, catalogueDeLHote(), { ...reponsesDeLHote, [`maitre:${MAITRE}`]: 'oui' }).variables.length, 2);

  const sansEtat = maitreDe(MAITRE, '.Etiquette', DEUX_VARIANTS());
  for (const variant of sansEtat.variants) variant.valeurs = { Palette: 'danger', Style: 'soft' };
  const plan = preparerLesTokens(hote('BoutonBalise', [], { wrappers: [sansEtat] }), catalogueDeLHote(), { ...reponsesDeLHote, [`maitre:${MAITRE}`]: 'oui' });
  assert.deepEqual(plan.questions.map(({ id }) => id), ['axes-maitre:m-v0:n1', 'axes-maitre:m-v1:n1']);
  assert.deepEqual(plan.variables, []);
});

/** P31 3.24 (A4) : la couverture des emplacements. Un relevé ne se dit complet que sur la preuve que le lecteur a lu l'inventaire sous chaque instance. */
test('P31 3.24 (6) : un ancien relevé sans preuve de couverture n’est jamais complet ; une instance non lue ou un relevé borné le rendent partiel', () => {
  const icone: Occurrence = { id: 'icone', nom: 'icone', piece: 'Icon', inventaire: [sousInstance('I1;2', 'Trace', 'VECTOR', 'inchangee')] };
  const pastille: Occurrence = { id: 'pastille', nom: 'pastille', piece: 'Pastille', inventaire: [] };
  const ancien = hote('BoutonBalise', [icone, pastille]);
  // Sans `lecture.emplacementsLus`, le relevé ne dit rien de ce qu'il n'a pas lu : la couverture est inconnue, même sans instance non lue.
  assert.deepEqual(couvertureDesEmplacements(ancien), { etat: 'inconnue', nonLues: [] });
  assert.deepEqual(preparerLesTokens(ancien, catalogueDeLHote(), reponsesDeLHote).couverture, { etat: 'inconnue', nonLues: [] });

  const lu = (releve: ReleveDeComposant): ReleveDeComposant => ({ ...releve, lecture: { ...releve.lecture, emplacementsLus: true } });
  assert.deepEqual(couvertureDesEmplacements(lu(ancien)), { etat: 'complete', nonLues: [] });
  assert.equal(preparerLesTokens(lu(ancien), catalogueDeLHote(), reponsesDeLHote).couverture?.etat, 'complete');

  // Une instance non lue garde sa cause et son identité ; ses lignes lues restent dans l'index.
  const partielle = lu(hote('BoutonBalise', [icone, pastille]));
  const [, laPastille] = partielle.variants[0].layers.filter(({ type }) => type === 'INSTANCE');
  laPastille.nonLuSousInstance = [{ cause: 'plafond-instance', motif: 'l’instance dépasse 500 calques comparés' }, { cause: 'peinture-illisible', calque: 'I5;6', motif: 'refusée' }];
  assert.deepEqual(couvertureDesEmplacements(partielle), {
    etat: 'partielle',
    nonLues: [{ variant: 'v1', occurrence: 'pastille', nom: 'pastille', piece: 'Pastille', causes: laPastille.nonLuSousInstance }],
  });
  assert.deepEqual(emplacementsDuReleve(partielle).map(({ calque }) => calque.id), ['I1;2'], 'les lignes lues restent dans l’index, sans ligne pour l’instance non lue');
  const plan = preparerLesTokens(partielle, catalogueDeLHote(), reponsesDeLHote);
  assert.equal(plan.couverture?.etat, 'partielle');
  assert.deepEqual(plan.couverture?.nonLues.map(({ occurrence }) => occurrence), ['pastille']);
  assert.deepEqual(plan.emplacements?.map(({ calque }) => calque), ['I1;2'], 'aucune ligne n’est inventée pour un emplacement non lu');

  // Un relevé borné ne dit pas ce que contiennent les variants qu'il n'a pas lus.
  const borne = lu(hote('BoutonBalise', [icone], { lecture: { layersLus: 0, layersNonLus: 3, variantsNonLus: [], manquees: [] } }));
  assert.deepEqual(couvertureDesEmplacements(borne), { etat: 'partielle', nonLues: [] });
  const borneParVariant = lu(hote('BoutonBalise', [icone], { lecture: { layersLus: 0, layersNonLus: 'inconnu', variantsNonLus: ['State=Hover'], manquees: [] } }));
  assert.equal(couvertureDesEmplacements(borneParVariant).etat, 'partielle');

  // Les instances non lues d'un wrapper ne comptent qu'une fois le wrapper déclaré propre à l'hôte : sans déclaration, ses emplacements ne sont pas dans l'index.
  const maitre = maitreDe(MAITRE, '.Etiquette', DEUX_VARIANTS());
  (maitre.variants[0].layers ?? []).find(({ type }) => type === 'INSTANCE')!.nonLuSousInstance = [{ cause: 'maitre-illisible', calque: 'I9;1', motif: 'maître absent' }];
  const avecMaitre = lu(hote('BoutonBalise', [], { wrappers: [maitre] }));
  assert.deepEqual(couvertureDesEmplacements(avecMaitre), { etat: 'complete', nonLues: [] });
  assert.deepEqual(couvertureDesEmplacements(avecMaitre, new Set([MAITRE])).nonLues.map(({ variant, occurrence, maitre: cle }) => [variant, occurrence, cle]), [['m-v0', 'n1', MAITRE]]);
  assert.equal(couvertureDesEmplacements(avecMaitre, new Set([MAITRE])).etat, 'partielle');
});

/**
 * P31, 3.33 (B3) : le fond de Focus lit `ETAT_DU_FOND`, le contour d'un anneau reçoit `ring`. Un Button à un layer, `Focus ring` ou un autre nom, qui porte
 * un fond et un contour, dans l'état demandé.
 */
function boutonFocus(palette: string, etat: string, nomDuContour = 'Focus ring'): ReleveDeComposant {
  const contour = (): LayerLu['peintures'] => [{ champ: 'strokes', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: rouge }];
  return {
    version: 1, jeu: { cle: 'b', id: 'b', nom: 'Button' },
    proprietes: [
      { nom: 'Palette', type: 'VARIANT', valeurs: [palette], defaut: palette },
      { nom: 'Style', type: 'VARIANT', valeurs: ['solid'], defaut: 'solid' },
      { nom: 'State', type: 'VARIANT', valeurs: [etat], defaut: etat },
    ],
    variants: [{
      id: 'v', nom: etat, valeurs: { Palette: palette, Style: 'solid', State: etat }, modesEffectifs: {},
      layers: [
        layer('v:r', nomDuContour, 'FRAME', { peintures: [...fond(), ...contour()] }),
      ],
    }],
    lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  };
}
const themeDuFocus = (palette: string, intensite?: string): EntreeDeVariable[] => {
  const base = intensite ? `theme/${palette}/${intensite}` : `theme/${palette}`;
  return ['solid/default', 'solid/hover', 'solid/foreground', 'surface/border', 'ring'].map((fin) => ({ nom: `${base}/${fin}`, collection: 'theme' as const }));
};
const reponsesDuFocus = { 'dossier:solid': 'solid' };
const ciblesDe = (resultat: ReturnType<typeof preparerLesTokens>, layerId: string, champ: string) =>
  resultat.variables.filter(({ concerne }) => concerne.some((lieu) => lieu.layer === layerId && lieu.champ === champ));

test('P31 3.33 (1) : le fond de Focus vise le fond par défaut, sans question, et sa ligne se montre avec sa cible', () => {
  const resultat = preparerLesTokens(boutonFocus('danger', 'Focus'), catalogue(...themeDuFocus('danger', 'vivid')), reponsesDuFocus);
  assert.deepEqual(resultat.questions, []);
  const [fondDeLAnneau] = ciblesDe(resultat, 'v:r', 'fills');
  assert.equal(fondDeLAnneau.vise?.nom, 'theme/danger/vivid/solid/default');
  assert.deepEqual(fondDeLAnneau.attend, []);
  assert.equal(fondDeLAnneau.statut, 'a-creer');
  assert.ok(fondDeLAnneau.nom.includes('/focus/'), 'l’état Focus reste dans le nom du token');
});

test('P31 3.33 (2) : le contour d’un anneau de statut vivid vise theme/<statut>/vivid/ring', () => {
  const resultat = preparerLesTokens(boutonFocus('danger', 'Focus'), catalogue(...themeDuFocus('danger', 'vivid')), reponsesDuFocus);
  const [anneau] = ciblesDe(resultat, 'v:r', 'strokes');
  assert.equal(anneau.vise?.nom, 'theme/danger/vivid/ring');
  assert.deepEqual(anneau.attend, []);
  assert.ok(!resultat.variables.some(({ vise }) => vise?.nom.endsWith('/border')), 'aucune cible ne finit par border');
});

test('P31 3.33 (3) : l’anneau d’une marque vise theme/<palette>/ring', () => {
  const resultat = preparerLesTokens(boutonFocus('primary', 'Focus'), catalogue(...themeDuFocus('primary')), reponsesDuFocus);
  assert.deepEqual(resultat.questions, []);
  assert.equal(ciblesDe(resultat, 'v:r', 'strokes')[0].vise?.nom, 'theme/primary/ring');
  assert.equal(ciblesDe(resultat, 'v:r', 'fills')[0].vise?.nom, 'theme/primary/solid/default');
});

test('P31 3.33 (4) : le fond du layer qui porte l’anneau garde sa cible de fond, dans tout état', () => {
  for (const [etat, fin] of [['Focus', 'default'], ['Hover', 'hover'], ['Default', 'default']]) {
    const resultat = preparerLesTokens(boutonFocus('danger', etat), catalogue(...themeDuFocus('danger', 'vivid')), reponsesDuFocus);
    assert.equal(ciblesDe(resultat, 'v:r', 'fills')[0].vise?.nom, `theme/danger/vivid/solid/${fin}`, etat);
    assert.equal(ciblesDe(resultat, 'v:r', 'strokes')[0].vise?.nom, 'theme/danger/vivid/ring', etat);
  }
});

test('P31 3.33 (5) : le contour d’un layer que rien ne reconnaît comme anneau garde border', () => {
  const resultat = preparerLesTokens(boutonFocus('danger', 'Focus', 'Outline'), catalogue(...themeDuFocus('danger', 'vivid')), { 'dossier:solid': 'surface' });
  assert.equal(ciblesDe(resultat, 'v:r', 'strokes')[0].vise?.nom, 'theme/danger/vivid/surface/border');
  assert.ok(!resultat.variables.some(({ vise }) => vise?.nom.endsWith('/ring')));
});

for (const type of ['STAR', 'POLYGON', 'LINE']) {
  test(`${type} hors d’une instance est un aplat : aucune question d’icône, aucun token « icon »`, () => {
    const releve = alert();
    (releve.variants[0].layers as LayerLu[]).push(layer('danger:s', 'badge', type, { parent: 'danger:f', peintures: fond() }));
    assert.ok(!rolesAdmisDuLayer(releve.variants[0].layers.at(-1)!, 'fills')?.includes('icon'));
    const ouvert = preparerLesTokens(releve, catalogue(...complet('soft')), reponses);
    assert.ok(!ouvert.questions.some(({ id }) => id === 'icone:badge'));
    const repondu = preparerLesTokens(releve, catalogue(...complet('soft')), { ...reponses, 'icone:badge': 'icon' });
    assert.deepEqual(repondu.variables.filter(({ nom }) => nom.endsWith('/icon')), []);
  });
}
