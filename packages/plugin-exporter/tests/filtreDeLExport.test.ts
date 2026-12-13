/**
 * `construireLesTokens` applique le choix du designer (P23, 1.6) : ce que le choix exclut
 * n'entre ni dans l'arbre, ni dans les axes, ni dans les constats, ni dans les surcharges.
 * Chaque test échoue sans la règle qu'il nomme.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import {
  EXTENSION_ALIAS_OPACITE_TOKENS, EXTENSION_AXES_TOKENS, EXTENSION_AXE_TOKENS, EXTENSION_ID_TOKENS, EXTENSION_MODES_TOKENS,
  EXTENSION_SELECTION_TOKENS, EXTENSION_SURCHARGES_TOKENS,
} from '@ucm-kit/core/format';
import { serializeJson } from 'ucm-plugin-socle/src/composant/contract/serializeJson';
import {
  cocherUnDossier, cocherUnMode, cocherUneCollection, cocherUneExtension, cocherUneLibrary, rangerLeChoix, rapprocherLeChoix,
} from '../src/tokens/choix';
import type { EtatDuChoix } from '../src/tokens/choix';
import { releverLesCollections } from '../src/tokens/collections';
import { construireLesTokens } from '../src/tokens/exportTokens';
import type { LectureDesVariables, TokensExport } from '../src/tokens/exportTokens';
import { alias, collection, collectionDistante, extension, fichierDeVariables, rgba, variable, variableDistante } from './fichierDeVariables';
import type { FichierDeVariables } from './fichierDeVariables';
import { fichierDeTaille } from './aides/fichierDeTaille';
import { avecDesCles, lectureDuFichier } from './aides/lectureDuFichier';
import { avecLaMarqueDuFormat3 } from './aides/marqueDuFormat3';

type Arbre = Record<string, any>;

const lire = (sortie: TokensExport): Arbre => JSON.parse(sortie.content);
const empreinte = (contenu: string) => createHash('sha256').update(contenu, 'utf8').digest('hex');
const octets = (contenu: string) => Buffer.byteLength(contenu, 'utf8');

/** Le choix tout coché d'un fichier, tel que la première ouverture le rend. */
function choixDe(lecture: LectureDesVariables): { etat: EtatDuChoix; releve: ReturnType<typeof releverLesCollections> } {
  const releve = releverLesCollections(lecture);
  return { etat: rapprocherLeChoix(releve, null), releve };
}

/** Le contenu de `tokens.json` sans la sélection ni les identifiants, réécrit comme l'export l'écrit. */
function sansIdentifiantNiSelection(contenu: string): string {
  const arbre: Arbre = JSON.parse(contenu);
  const retirer = (noeud: Arbre) => {
    for (const [cle, valeur] of Object.entries(noeud)) {
      if (cle === '$extensions') {
        delete valeur[EXTENSION_ID_TOKENS];
        delete valeur[EXTENSION_SELECTION_TOKENS];
        if (Object.keys(valeur).length === 0) delete noeud[cle];
      } else if (valeur && typeof valeur === 'object') {
        retirer(valeur);
      }
    }
  };
  retirer(arbre);
  return serializeJson(new Map(Object.entries(arbre)));
}

/**
 * Un fichier où chaque famille d'exclusion a un nom que rien d'autre ne porte : « zebra » (collection),
 * « quartz » (dossier), « indigo » (mode), « corail » (rangée d'extension) et sa descendante « ocre ».
 */
function fichierAExclure() {
  const brands = collection('brands', 'Brands', ['Clair', 'Sombre', 'Indigo'], 'Clair');
  const zebra = collection('zebra', 'Zebra', ['Mode 1']);
  const marque = collection('marque', 'Marque', ['Clair', 'Sombre']);
  const variables = [
    variable(brands, 'b-fond', 'fond/base', 'COLOR', [rgba(1, 0, 0, 1), rgba(0, 1, 0, 1), rgba(0, 0, 1, 1)]),
    variable(brands, 'b-voile', 'fond/voile', 'COLOR', [
      { color: alias('b-fond'), opacity: 40 }, { color: alias('b-fond'), opacity: 40 }, { color: alias('b-fond'), opacity: 40 },
    ] as unknown as VariableValue[]),
    variable(brands, 'b-quartz', 'quartz/bleu', 'COLOR', [rgba(0, 0, 1, 1), rgba(0, 0, 1, 1), rgba(0, 0, 1, 1)]),
    variable(brands, 'b-profond', 'quartz/clair/gris', 'COLOR', [rgba(0.5, 0.5, 0.5, 1), rgba(0.5, 0.5, 0.5, 1), rgba(0.5, 0.5, 0.5, 1)]),
    variable(zebra, 'z-rouge', 'palette/rouge', 'COLOR', [rgba(1, 0, 0, 1)]),
    variable(marque, 'm-fond', 'fond', 'COLOR', [rgba(0.1, 0.1, 0.1, 1), rgba(0.9, 0.9, 0.9, 1)]),
  ];
  const corail = extension('corail', 'Corail', marque, marque, { 'm-fond': { '0': rgba(1, 0.5, 0.5, 1), '1': rgba(0.5, 0.2, 0.2, 1) } });
  const ocre = extension('ocre', 'Ocre', corail, marque, { 'm-fond': { '0': rgba(0.8, 0.6, 0.1, 1) } });
  const lagune = extension('lagune', 'Lagune', marque, marque, { 'm-fond': { '0': rgba(0.1, 0.5, 0.6, 1), '1': rgba(0.1, 0.3, 0.4, 1) } });
  return avecDesCles({ collections: [brands, zebra, marque, corail, ocre, lagune], variables, textStyles: [] });
}

test('sans choix, chaque feuille porte la key de sa variable en tête de ses extensions et la racine n’a aucune sélection', () => {
  const sortie = lire(construireLesTokens(lectureDuFichier(fichierAExclure())));
  assert.equal(EXTENSION_SELECTION_TOKENS in sortie.$extensions, false);
  assert.deepEqual(Object.keys(sortie.brands.fond.voile.$extensions), [
    EXTENSION_ID_TOKENS, EXTENSION_AXE_TOKENS, EXTENSION_MODES_TOKENS, EXTENSION_ALIAS_OPACITE_TOKENS,
  ]);
  assert.deepEqual(Object.keys(sortie.marque.fond.$extensions), [
    EXTENSION_ID_TOKENS, EXTENSION_AXE_TOKENS, EXTENSION_MODES_TOKENS, EXTENSION_SURCHARGES_TOKENS,
  ]);
  assert.equal(sortie.zebra.palette.rouge.$extensions[EXTENSION_ID_TOKENS], 'cle-z-rouge');
  assert.equal(sortie.brands.quartz.bleu.$extensions[EXTENSION_ID_TOKENS], 'cle-b-quartz');
});

test('une variable sans key n’écrit aucun com.ucm.id', () => {
  const sortie = lire(construireLesTokens(lectureDuFichier(fichierDeVariables())));
  assert.equal(JSON.stringify(sortie).includes(EXTENSION_ID_TOKENS), false);
});

test('sans choix, fichierDeVariables() rend le fichier d’aujourd’hui au seul ajout de com.ucm.id près', () => {
  const sans = construireLesTokens(lectureDuFichier(fichierDeVariables()));
  const avec = construireLesTokens(lectureDuFichier(avecDesCles(fichierDeVariables())));
  assert.notEqual(avec.content, sans.content);
  assert.equal(sansIdentifiantNiSelection(avec.content), sans.content);
  assert.deepEqual(avec.warnings, sans.warnings);
  const feuilles = lesFeuilles(lire(avec));
  assert.ok(feuilles.length > 50);
  assert.ok(feuilles.every((feuille) => typeof feuille.$extensions?.[EXTENSION_ID_TOKENS] === 'string'));
});

/** Les feuilles d'un arbre de tokens : les nœuds qui portent `$value`. */
function lesFeuilles(noeud: Arbre): Arbre[] {
  return Object.entries(noeud).flatMap(([cle, valeur]) => {
    if (cle === '$extensions' || !valeur || typeof valeur !== 'object') return [];
    return '$value' in valeur ? [valeur] : lesFeuilles(valeur);
  });
}

test('sans choix, la fixture de 3 000 variables garde ses octets hors marque de version et ajout de com.ucm.id', () => {
  const sans = fichierDeTaille();
  const avec = fichierDeTaille();
  avecDesCles(avec.fichier);
  const brut = construireLesTokens(lectureDuFichier(sans.fichier, sans));
  const cle = construireLesTokens(lectureDuFichier(avec.fichier, avec));
  const contenuBrut = avecLaMarqueDuFormat3(brut.content);
  const contenuAvecCle = avecLaMarqueDuFormat3(cle.content);
  assert.equal(octets(contenuBrut), 579987);
  assert.equal(sansIdentifiantNiSelection(contenuAvecCle), contenuBrut);
  assert.deepEqual({ octets: octets(contenuAvecCle), contenu: empreinte(contenuAvecCle) }, ATTENDU_FIXTURE_AVEC_CLES);
});

const ATTENDU_FIXTURE_AVEC_CLES = { octets: 690075, contenu: '50690f6010c9c2a0474ba984d0bbe0d30fdef951c9f12a6225956c98efeba04b' };

test('tout coché, le fichier est celui d’un export sans choix, avec la sélection en plus', () => {
  for (const creer of [() => fichierAExclure(), () => fichierDeVariables()]) {
    const lecture = lectureDuFichier(creer());
    const { etat } = choixDe(lecture);
    const sans = construireLesTokens(lecture);
    const avec = construireLesTokens(lecture, etat);
    assert.equal(sansIdentifiantNiSelection(avec.content), sansIdentifiantNiSelection(sans.content));
    assert.deepEqual(lire(avec).$extensions[EXTENSION_SELECTION_TOKENS], JSON.parse(JSON.stringify(rangerLeChoix(etat))));
    assert.deepEqual(avec.warnings, sans.warnings);
    // Hors de la sélection, rien ne change : les feuilles gardent leurs extensions octet pour octet.
    const arbre = lire(avec);
    delete arbre.$extensions[EXTENSION_SELECTION_TOKENS];
    assert.deepEqual(arbre, lire(sans));
  }
});

test('une collection exclue n’entre ni dans l’arbre ni dans les axes', () => {
  const lecture = lectureDuFichier(fichierAExclure());
  const { etat } = choixDe(lecture);
  const sortie = lire(construireLesTokens(lecture, cocherUneCollection(etat, 'brands', false)));
  assert.equal('brands' in sortie, false);
  assert.equal(EXTENSION_AXES_TOKENS in sortie.$extensions && 'brands' in sortie.$extensions[EXTENSION_AXES_TOKENS], false);
  assert.ok('marque' in sortie && 'zebra' in sortie);
});

test('un dossier exclu retire ses variables de toute profondeur, et seulement elles', () => {
  const lecture = lectureDuFichier(fichierAExclure());
  const { etat } = choixDe(lecture);
  const sortie = lire(construireLesTokens(lecture, cocherUnDossier(etat, 'brands', 'quartz', false)));
  assert.equal('quartz' in sortie.brands, false);
  assert.deepEqual(Object.keys(sortie.brands), ['fond']);
  const profond = lire(construireLesTokens(lecture, cocherUnDossier(etat, 'brands', 'quartz.clair', false)));
  assert.deepEqual(Object.keys(profond.brands.quartz), ['bleu']);
});

test('un dossier exclu ne retire pas une variable qui porte son nom', () => {
  const lecture = lectureDuFichier(fichierAExclure());
  const { etat } = choixDe(lecture);
  const complet = lire(construireLesTokens(lecture));
  const sortie = lire(construireLesTokens(lecture, cocherUnDossier(etat, 'marque', 'fond', false)));
  assert.deepEqual(sortie.marque.fond, complet.marque.fond);
});

test('un mode exclu sort de com.ucm.modes, de com.ucm.axes et de com.ucm.aliasOpacity', () => {
  const lecture = lectureDuFichier(fichierAExclure());
  const { etat, releve } = choixDe(lecture);
  const sortie = lire(construireLesTokens(lecture, cocherUnMode(etat, 'brands', 'Indigo', false, releve)));
  assert.deepEqual(Object.keys(sortie.brands.fond.base.$extensions[EXTENSION_MODES_TOKENS]), ['clair', 'sombre']);
  assert.deepEqual(sortie.$extensions[EXTENSION_AXES_TOKENS].brands, { modes: ['clair', 'sombre'], default: 'clair' });
  assert.deepEqual(Object.keys(sortie.brands.fond.voile.$extensions[EXTENSION_ALIAS_OPACITE_TOKENS]), ['clair', 'sombre']);
  // Le mode par défaut garde sa valeur : l'exclusion d'un autre mode ne la déplace pas.
  assert.deepEqual(sortie.brands.fond.base.$value, lire(construireLesTokens(lecture)).brands.fond.base.$value);
});

test('une rangée d’extension exclue retire ses surcharges, et celles de ses descendantes', () => {
  const lecture = lectureDuFichier(fichierAExclure());
  const { etat, releve } = choixDe(lecture);
  const sortie = lire(construireLesTokens(lecture, cocherUneExtension(etat, 'marque', 'Corail', false, releve)));
  assert.deepEqual(Object.keys(sortie.marque.fond.$extensions[EXTENSION_SURCHARGES_TOKENS]), ['lagune']);
  assert.deepEqual(sortie.$extensions[EXTENSION_AXES_TOKENS].marque.extensions, { lagune: { parent: 'base' } });
});

test('une descendante dont la parente est exclue l’est aussi, sans constat sur la parente absente', () => {
  const lecture = lectureDuFichier(fichierAExclure());
  const { etat } = choixDe(lecture);
  // Un choix écrit à la main : Corail exclue, Ocre (sa descendante) non.
  const choix: EtatDuChoix = { ...etat, collections: etat.collections.map((c) => (c.id === 'marque' ? { ...c, extensions: ['corail'] } : c)) };
  const sortie = construireLesTokens(lecture, choix);
  const arbre = lire(sortie);
  assert.deepEqual(Object.keys(arbre.marque.fond.$extensions[EXTENSION_SURCHARGES_TOKENS]), ['lagune']);
  assert.deepEqual(Object.keys(arbre.$extensions[EXTENSION_AXES_TOKENS].marque.extensions), ['lagune']);
  assert.deepEqual(sortie.warnings, []);
});

test('aucun nom normalisé d’un élément exclu n’apparaît dans le fichier, hors de com.ucm.selection', () => {
  const lecture = lectureDuFichier(fichierAExclure());
  const { releve } = choixDe(lecture);
  let etat = rapprocherLeChoix(releve, null);
  etat = cocherUneCollection(etat, 'zebra', false);
  etat = cocherUnDossier(etat, 'brands', 'quartz', false);
  etat = cocherUnMode(etat, 'brands', 'Indigo', false, releve);
  etat = cocherUneExtension(etat, 'marque', 'Corail', false, releve);
  const sortie = construireLesTokens(lecture, etat);
  const arbre = lire(sortie);
  const selection = arbre.$extensions[EXTENSION_SELECTION_TOKENS];
  delete arbre.$extensions[EXTENSION_SELECTION_TOKENS];
  const texte = JSON.stringify(arbre).toLowerCase();
  for (const nom of ['zebra', 'quartz', 'indigo', 'corail', 'ocre']) assert.equal(texte.includes(nom), false, nom);
  assert.ok(JSON.stringify(selection).includes('zebra'));
  assert.ok(JSON.stringify(selection).includes('indigo'));
  // Ce qui reste est entier : les trois autres noms d'extension et de mode sont là.
  assert.ok(texte.includes('lagune') && texte.includes('sombre'));
  assert.equal(sortie.warnings.some((phrase) => /zebra|quartz|indigo|corail|ocre/i.test(phrase)), false);
});

/** Les éléments du point bloquant des valeurs absentes, ou une liste vide sans ce point. */
const valeursAbsentes = (sortie: ReturnType<typeof construireLesTokens>): readonly string[] => [...sortie.parties.values()]
  .find((point) => point.severite === 'danger' && point.titre.includes('pas de valeur dans un mode'))?.elements ?? [];

test('les constats ne portent que sur ce qui est exporté', () => {
  const brands = collection('brands', 'Brands', ['Clair', 'Sombre'], 'Clair');
  const ecartee = collection('ecartee', 'Ecartee', ['Mode 1']);
  const variables = [
    variable(brands, 'b-ok', 'fond/base', 'COLOR', [rgba(1, 0, 0, 1), rgba(0, 1, 0, 1)]),
    // Un mode sans valeur, un alias absent dans un mode que le choix écarte, et un nom CSS vide dans un dossier écarté.
    variable(brands, 'b-vide', 'fond/vide', 'COLOR', [rgba(1, 0, 0, 1), undefined]),
    variable(brands, 'b-orphelin', 'fond/orphelin', 'COLOR', [rgba(1, 0, 0, 1), alias('absente')]),
    variable(ecartee, 'e-ressort', 'easing/spring', 'EASING', [{ type: 'CUSTOM_SPRING', easingFunctionSpring: { bounce: 0.4 } } as MotionEasing]),
    variable(ecartee, 'e-orphelin', 'couleur/orpheline', 'COLOR', [alias('absente')]),
  ];
  const fichier = avecDesCles({ collections: [brands, ecartee], variables, textStyles: [] });
  const lecture = lectureDuFichier(fichier);
  const { etat, releve } = choixDe(lecture);
  const complet = construireLesTokens(lecture, etat);
  assert.ok(complet.warnings.length >= 4, complet.warnings.join('\n'));
  const filtre = cocherUnMode(cocherUneCollection(etat, 'ecartee', false), 'brands', 'Sombre', false, releve);
  const sortie = construireLesTokens(lecture, filtre);
  assert.deepEqual(sortie.warnings, []);
  assert.equal(sortie.warningCount, 0);
  // Le mode gardé garde ses constats : l'alias absent du mode par défaut reste dit.
  const gardee = collection('gardee', 'Gardee', ['Clair', 'Sombre'], 'Clair');
  const orpheline = variable(gardee, 'g-orphelin', 'couleur/orpheline', 'COLOR', [alias('absente'), rgba(0, 0, 0, 1)]);
  const lecture2 = lectureDuFichier(avecDesCles({ collections: [gardee], variables: [orpheline], textStyles: [] }));
  const { etat: etat2, releve: releve2 } = choixDe(lecture2);
  // La cause, puis le point bloquant de la valeur absente (recette 8.4 de P23).
  const sortie2 = construireLesTokens(lecture2, cocherUnMode(etat2, 'gardee', 'Sombre', false, releve2));
  assert.equal(sortie2.warnings.length, 2, sortie2.warnings.join('\n'));
  assert.deepEqual(valeursAbsentes(sortie2), ['Gardee / couleur/orpheline (Clair)']);
});

test('un alias absent d’un mode exclu n’est pas dit, le même alias dans un mode gardé l’est', () => {
  const gardee = collection('gardee', 'Gardee', ['Clair', 'Sombre'], 'Clair');
  const orpheline = variable(gardee, 'g-orphelin', 'couleur/orpheline', 'COLOR', [rgba(0, 0, 0, 1), alias('absente')]);
  const lecture = lectureDuFichier(avecDesCles({ collections: [gardee], variables: [orpheline], textStyles: [] }));
  const { etat, releve } = choixDe(lecture);
  const complet = construireLesTokens(lecture, etat);
  assert.equal(complet.warnings.length, 2, complet.warnings.join('\n'));
  assert.deepEqual(valeursAbsentes(complet), ['Gardee / couleur/orpheline (Sombre)']);
  assert.deepEqual(construireLesTokens(lecture, cocherUnMode(etat, 'gardee', 'Sombre', false, releve)).warnings, []);
});

test('deux collections au même préfixe, l’ancienne écartée en premier : la récente garde le chemin, sans collision', () => {
  const ancienne = collection('ancienne', 'Theme', ['Mode 1']);
  const recente = collection('recente', 'theme', ['Mode 1']);
  const variables = [
    variable(ancienne, 'a-fond', 'couleur/fond', 'COLOR', [rgba(1, 0, 0, 1)]),
    variable(recente, 'r-fond', 'couleur/fond', 'COLOR', [rgba(0, 0, 1, 1)]),
  ];
  const lecture = lectureDuFichier(avecDesCles({ collections: [ancienne, recente], variables, textStyles: [] }));
  const { etat } = choixDe(lecture);
  const complet = construireLesTokens(lecture, etat);
  assert.equal(complet.warnings.length, 1, 'sans exclusion, la collision est dite');
  assert.equal(lire(complet).theme.couleur.fond.$extensions[EXTENSION_ID_TOKENS], 'cle-a-fond');

  const sortie = construireLesTokens(lecture, cocherUneCollection(etat, 'ancienne', false));
  assert.deepEqual(sortie.warnings, []);
  const fond = lire(sortie).theme.couleur.fond;
  assert.equal(fond.$extensions[EXTENSION_ID_TOKENS], 'cle-r-fond');
  assert.deepEqual(fond.$value.components, [0, 0, 1]);
});

/** Une racine à deux modes dont `Sombre` est exclu, et une extension qui la surcharge. */
function racineReduite() {
  const racine = collection('racine', 'Densite', ['Clair', 'Sombre']);
  const fond = variable(racine, 'd-fond', 'espace', 'FLOAT', [4, 8]);
  const dense = extension('dense', 'Dense', racine, racine, { 'd-fond': { '0': 2, '1': 6 } });
  return avecDesCles({ collections: [racine, dense], variables: [fond], textStyles: [] });
}

test('une racine réduite à un mode reste un axe quand une extension gardée la surcharge', () => {
  const lecture = lectureDuFichier(racineReduite());
  const { etat, releve } = choixDe(lecture);
  const sortie = lire(construireLesTokens(lecture, cocherUnMode(etat, 'racine', 'Sombre', false, releve)));
  assert.deepEqual(sortie.$extensions[EXTENSION_AXES_TOKENS].densite, { modes: ['clair'], default: 'clair', extensions: { dense: { parent: 'base' } } });
  const feuille = sortie.densite.espace.$extensions;
  assert.deepEqual(feuille[EXTENSION_MODES_TOKENS], { clair: { value: 4, unit: 'px' } });
  assert.deepEqual(feuille[EXTENSION_SURCHARGES_TOKENS], { dense: { clair: { value: 2, unit: 'px' } } });
});

test('une racine réduite à un mode, dont l’extension est exclue, cesse d’être un axe (M12)', () => {
  const lecture = lectureDuFichier(racineReduite());
  const { etat, releve } = choixDe(lecture);
  const reduite = cocherUneExtension(cocherUnMode(etat, 'racine', 'Sombre', false, releve), 'racine', 'Dense', false, releve);
  const sortie = lire(construireLesTokens(lecture, reduite));
  assert.deepEqual(sortie.$extensions[EXTENSION_AXES_TOKENS] ?? {}, {});
  assert.deepEqual(Object.keys(sortie.densite.espace.$extensions), [EXTENSION_ID_TOKENS]);
});

test('le mode par défaut reste exporté même si un choix écrit à la main l’exclut', () => {
  const lecture = lectureDuFichier(racineReduite());
  const { etat } = choixDe(lecture);
  const choix: EtatDuChoix = { ...etat, collections: etat.collections.map((c) => ({ ...c, modes: ['clair', 'sombre'] })) };
  const sortie = lire(construireLesTokens(lecture, choix));
  assert.deepEqual(sortie.$extensions[EXTENSION_AXES_TOKENS].densite.modes, ['clair']);
  assert.deepEqual(sortie.densite.espace.$value, { value: 4, unit: 'px' });
});

test('un choix qui exclut toutes les variables refuse l’export', () => {
  const lecture = lectureDuFichier(fichierAExclure());
  let { etat } = choixDe(lecture);
  for (const { id } of etat.collections) etat = cocherUneCollection(etat, id, false);
  assert.throws(() => construireLesTokens(lecture, etat), /exclut toutes les variables/);
});

test('une library ne publie rien tant qu’elle est décochée, et publie ses variables atteintes une fois cochée', () => {
  const { fichier, collectionsDistantes, variablesDistantes } = fichierDeTaille();
  avecDesCles(fichier);
  const lecture = lectureDuFichier(fichier, { collectionsDistantes, variablesDistantes });
  const { etat } = choixDe(lecture);
  assert.ok(etat.libraries.length > 0);
  const decochee = construireLesTokens(lecture, etat);
  let cochee = etat;
  for (const { key } of etat.libraries) cochee = cocherUneLibrary(cochee, key, true);
  const sortie = construireLesTokens(lecture, cochee);
  assert.equal(decochee.content.includes('library-'), false);
  assert.ok(sortie.content.includes('library-chaine-key-0'), 'la library cochée publie ses variables atteintes (1.8)');
  assert.ok(lire(sortie).$extensions[EXTENSION_SELECTION_TOKENS].libraries.every((l: { exportee: boolean }) => l.exportee));
});

test('une variable gardée garde le type que lui donne l’export complet quand sa chaîne traverse une variable exclue', () => {
  const primitives = collection('primitives', 'Primitives', ['Mode 1']);
  const semantique = collection('semantique', 'Semantic', ['Mode 1']);
  const cas: [string, string, VariableResolvedDataType, VariableValue, string, string, VariableScope[]][] = [
    ['espace', 'spacing/4', 'FLOAT', 4, 'interligne', 'lineheight/base', []],
    ['gras', 'fontweight/bold', 'STRING', 'Bold', 'poids', 'typography/weight', []],
    ['police', 'fontfamily/base', 'STRING', 'Open Sans', 'famille', 'typography/family', ['FONT_FAMILY']],
  ];
  const variables = cas.flatMap(([id, nom, type, valeur, feuille, chemin, scopes]) => [
    variable(primitives, id, nom, type, [valeur], scopes),
    variable(semantique, feuille, chemin, type, [alias(id)]),
  ]);
  const lecture = lectureDuFichier(avecDesCles({ collections: [primitives, semantique], variables, textStyles: [] }));
  const { etat } = choixDe(lecture);
  const complet = lire(construireLesTokens(lecture, etat));
  assert.deepEqual([complet.semantic.lineheight.base.$type, complet.semantic.typography.weight.$type, complet.semantic.typography.family.$type],
    ['dimension', 'number', 'fontFamily']);
  const sortie = construireLesTokens(lecture, cocherUneCollection(etat, 'primitives', false));
  const filtre = lire(sortie);
  assert.deepEqual([filtre.semantic.lineheight.base.$type, filtre.semantic.typography.weight.$type, filtre.semantic.typography.family.$type],
    ['dimension', 'number', 'fontFamily']);
  // Les cibles exclues se lisent en valeur finale (1.7) : rien n'est perdu, donc aucun constat.
  assert.deepEqual([filtre.semantic.lineheight.base.$value, filtre.semantic.typography.weight.$value], [{ value: 4, unit: 'px' }, 700]);
  assert.equal(sortie.warnings.length, 0);
});

test('un easing sans courbe d’une collection gardée reste écarté sous le constat d’aujourd’hui', () => {
  const primitives = collection('primitives', 'Primitives', ['Mode 1']);
  const variables = [
    variable(primitives, 'ressort', 'easing/spring', 'EASING', [{ type: 'CUSTOM_SPRING', easingFunctionSpring: { bounce: 0.4 } } as MotionEasing]),
    variable(primitives, 'rouge', 'color/red', 'COLOR', [rgba(1, 0, 0, 1)]),
  ];
  const lecture = lectureDuFichier(avecDesCles({ collections: [primitives], variables, textStyles: [] }));
  const { etat } = choixDe(lecture);
  const sortie = construireLesTokens(lecture, etat);
  assert.equal('easing' in lire(sortie).primitives, false);
  assert.equal(sortie.warnings.length, 1);
});

test('deux exports du même fichier avec le même choix, rangé dans deux ordres, donnent les mêmes octets', () => {
  const lecture = lectureDuFichier(fichierAExclure());
  const { releve } = choixDe(lecture);
  let etat = rapprocherLeChoix(releve, null);
  etat = cocherUneCollection(etat, 'zebra', false);
  etat = cocherUnDossier(etat, 'brands', 'quartz', false);
  etat = cocherUnDossier(etat, 'brands', 'fond', false);
  etat = cocherUnMode(etat, 'brands', 'Indigo', false, releve);
  etat = cocherUnMode(etat, 'brands', 'Sombre', false, releve);
  etat = cocherUneExtension(etat, 'marque', 'Corail', false, releve);
  const inverse: EtatDuChoix = {
    ...etat,
    collections: [...etat.collections].reverse().map((c) => ({
      ...c, dossiers: [...c.dossiers].reverse(), modes: [...c.modes].reverse(), extensions: [...c.extensions].reverse(),
    })),
    libraries: [...etat.libraries].reverse(),
  };
  assert.notDeepEqual(inverse.collections.map(({ id }) => id), etat.collections.map(({ id }) => id));
  assert.equal(construireLesTokens(lecture, inverse).content, construireLesTokens(lecture, etat).content);
});

test('la sélection écrite est celle que rangerLeChoix rend du choix passé', () => {
  const lecture = lectureDuFichier(fichierAExclure());
  const { etat, releve } = choixDe(lecture);
  const choisi = cocherUnMode(cocherUnDossier(cocherUneCollection(etat, 'zebra', false), 'brands', 'quartz', false), 'brands', 'Indigo', false, releve);
  const sortie = lire(construireLesTokens(lecture, choisi));
  assert.deepEqual(sortie.$extensions[EXTENSION_SELECTION_TOKENS], JSON.parse(JSON.stringify(rangerLeChoix(choisi))));
});

test('une collection que le choix ne cite pas reste exportée', () => {
  const lecture = lectureDuFichier(fichierAExclure());
  const { etat } = choixDe(lecture);
  const sortie = lire(construireLesTokens(lecture, { ...etat, collections: etat.collections.filter(({ id }) => id !== 'zebra') }));
  assert.ok('zebra' in sortie);
});
