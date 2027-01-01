/** Le choix d'un export de tokens : rapprochement, gestes et rangement, sur des relevés écrits à la main. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { IDS_PAR_COLLECTION_DE_SELECTION, prefixeDeCollection } from '@ucm-kit/core/format';
import type { SelectionDeTokens } from '@ucm-kit/core/format';
import {
  cocherUnDossier, cocherUneCollection, cocherUneExtension, cocherUneLibrary, cocherUnMode, rangerLeChoix, rapprocherLeChoix,
} from '../src/tokens/choix';
import type { ReleveDesCollections } from '../src/tokens/collections';
import * as choixDeStyles from '../src/tokens/choix';
import { construireLesTokens } from '../src/tokens/exportTokens';
import { releverLesCollections } from '../src/tokens/collections';
import { lectureDuFichier } from './aides/lectureDuFichier';
import { selectionLisible, cleDuDepot, poserLaRangee, trouverLaRangee } from '../src/tokens/rangement';

test('P47 3.7 le choix des dossiers change sa clé, se range et filtre les styles construits', () => {
  const lecture = lectureDuFichier({ collections: [], variables: [], textStyles: [] });
  lecture.stylesDeTexte = ['Bureau/Corps', 'Poche/Titre', 'Légende'].map((name, i) => ({
    id: `s${i}`, key: `k${i}`, name, description: '', fontName: { family: 'Orbe', style: 'Regular' }, fontSize: 16,
    textCase: 'ORIGINAL', textDecoration: 'NONE', leadingTrim: 'NONE', paragraphSpacing: 0, paragraphIndent: 0,
    lineHeight: { unit: 'PERCENT', value: 150 }, letterSpacing: { unit: 'PIXELS', value: 0 },
  }));
  const releve = releverLesCollections(lecture);
  const depart = rapprocherLeChoix(releve, null);
  assert.deepEqual(depart.styles?.map(s => [s.sorte, s.exportee, s.dossiers]), [['typography', true, []]]);
  assert.deepEqual(releve.styles?.[0].dossiers.map(d => [d.nom, d.nombreDeStyles]), [['Bureau', 1], ['Poche', 1], ['', 1]]);
  const cocher = choixDeStyles.cocherUnDossierDeStyles;
  const suivant = cocher(depart, 'typography', 'bureau', false);
  assert.notEqual(JSON.stringify(suivant), JSON.stringify(depart));
  assert.equal(construireLesTokens(lecture, suivant).content.includes('"corps"'), false);
  assert.equal(construireLesTokens(lecture, depart).content.includes('"corps"'), true);
  const cle = cleDuDepot('atelier/styles');
  const table = poserLaRangee({}, cle, { choix: rangerLeChoix(suivant) }, 1);
  const range = trouverLaRangee<{ choix: unknown }>(table, cle)!;
  const selection = selectionLisible(JSON.parse(JSON.stringify(range.choix)));
  assert.ok(selection);
  assert.deepEqual(rapprocherLeChoix(releve, selection).styles, suivant.styles);
  assert.deepEqual(cocher(suivant, 'typography', 'bureau', true).styles, depart.styles);
  lecture.stylesDEffet.push({ id: 'ombre', key: 'ko', name: 'Flottant', description: '', effects: [{ type: 'LAYER_BLUR', radius: 4, visible: true }] });
  assert.equal(rapprocherLeChoix(releverLesCollections(lecture), selection).styles?.find(s => s.sorte === 'shadow')?.exportee, true);
  assert.equal(selectionLisible({ ...selection, styles: [{ sorte: 'typography', exportee: true, dossiers: [4] }] }), null);
});

test('P47 3.7 les anciens relevés de galerie sans copies de styles gardent leurs collections', () => {
  const lecture = lectureDuFichier({ collections: [], variables: [], textStyles: [] });
  const ancienneLecture = { ...lecture, stylesDeTexte: undefined, stylesDEffet: undefined, stylesDePeinture: undefined };
  assert.equal(releverLesCollections(ancienneLecture as unknown as typeof lecture).styles, undefined);
});

type Locale = { id: string; key: string; nom: string; extensions?: ReleveDesCollections['collections'][number]['extensions'] };

function releve(locales: Locale[], libraries: { key: string; nom: string }[] = []): ReleveDesCollections {
  return {
    collections: locales.map(({ id, key, nom, extensions }) => ({
      id, key, nom, prefixe: prefixeDeCollection(nom),
      modes: [{ modeId: `${id}:1`, name: 'Clair' }, { modeId: `${id}:2`, name: 'Sombre' }], modeParDefaut: `${id}:1`,
      nombreDeVariables: 1, extensions: extensions ?? [], dossiers: [],
    })),
    libraries: libraries.map(({ key, nom }) => ({ key, nom, modes: [], nombreDeVariables: 1 })),
    constats: [],
  };
}

const jsonner = (choix: SelectionDeTokens): SelectionDeTokens => JSON.parse(JSON.stringify(choix));
const exportees = (etat: ReturnType<typeof rapprocherLeChoix>) => Object.fromEntries(etat.collections.map((c) => [c.prefixe, c.exportee]));

test('première ouverture sans choix : locales cochées, libraries décochées, sans alerte', () => {
  const etat = rapprocherLeChoix(releve([{ id: 'a', key: 'ka', nom: 'primitives' }], [{ key: 'L1', nom: 'Socle partagé' }]), null);
  assert.deepEqual(exportees(etat), { primitives: true });
  assert.equal(etat.libraries[0].exportee, false);
  assert.deepEqual(etat.apparues, { collections: [], libraries: [] });
});

test('un nom à deux segments lu sur un second poste garde son état', () => {
  const choix: SelectionDeTokens = { collections: [{ prefixe: 'brands.alpha', ids: ['k1'], exportee: false }], libraries: [] };
  const etat = rapprocherLeChoix(releve([{ id: 'b', key: 'k2', nom: 'brands/alpha' }]), choix);
  assert.equal(etat.collections[0].prefixe, 'brands.alpha');
  assert.equal(etat.collections[0].exportee, false);
  assert.equal(etat.collections[0].origine, 'prefixe');
});

test('une collection renommée est rapprochée par identifiant et son préfixe rangé change', () => {
  const choix: SelectionDeTokens = { collections: [{ prefixe: 'theme', ids: ['k1'], exportee: false }], libraries: [] };
  const etat = rapprocherLeChoix(releve([{ id: 'a', key: 'k1', nom: 'layout' }]), choix);
  assert.equal(etat.collections[0].origine, 'identifiant');
  assert.deepEqual(rangerLeChoix(etat).collections, [{ prefixe: 'layout', ids: ['k1'], exportee: false }]);
});

test('un renommage suivi de la création sous l\'ancien préfixe : la nouvelle arrive apparue', () => {
  const choix: SelectionDeTokens = { collections: [{ prefixe: 'theme', ids: ['k1'], exportee: false }], libraries: [] };
  const etat = rapprocherLeChoix(releve([{ id: 'a', key: 'k1', nom: 'layout' }, { id: 'c', key: 'k3', nom: 'theme' }]), choix);
  assert.deepEqual(etat.apparues.collections, ['theme']);
  assert.equal(etat.collections.find((c) => c.prefixe === 'theme')?.origine, 'apparue');
});

test('un choix venu d’un autre fichier, sans aucune paire, ne nomme aucune apparue et garde l’état par défaut', () => {
  const choix: SelectionDeTokens = {
    collections: [{ prefixe: 'couleurs', ids: ['x1'], exportee: false }],
    libraries: [{ prefixe: 'autre-socle', key: 'X', exportee: true }],
  };
  const lecture = releve([{ id: 'a', key: 'ka', nom: 'primitives' }], [{ key: 'L1', nom: 'Socle partagé' }]);
  const etat = rapprocherLeChoix(lecture, choix);
  assert.deepEqual(etat.apparues, { collections: [], libraries: [] });
  assert.deepEqual(exportees(etat), exportees(rapprocherLeChoix(lecture, null)));
  assert.equal(etat.libraries[0].exportee, false);
});

test('une seule paire suffit pour nommer les autres apparues', () => {
  const choix: SelectionDeTokens = { collections: [{ prefixe: 'primitives', ids: ['ka'], exportee: true }], libraries: [] };
  const etat = rapprocherLeChoix(releve([{ id: 'a', key: 'ka', nom: 'primitives' }, { id: 'b', key: 'kb', nom: 'theme' }], [{ key: 'L1', nom: 'Socle partagé' }]), choix);
  assert.deepEqual(etat.apparues, { collections: ['theme'], libraries: ['Socle partagé'] });
});

test('deux collections qui échangent leurs préfixes gardent chacune leurs exclusions', () => {
  const choix: SelectionDeTokens = {
    collections: [
      { prefixe: 'brands', ids: ['k1'], exportee: true, dossiers: ['fond'], modes: ['sombre'] },
      { prefixe: 'theme', ids: ['k2'], exportee: true, dossiers: ['texte'] },
    ],
    libraries: [],
  };
  const etat = rapprocherLeChoix(releve([{ id: 'a', key: 'k1', nom: 'theme' }, { id: 'b', key: 'k2', nom: 'brands' }]), choix);
  const a = etat.collections.find((c) => c.id === 'a')!;
  const b = etat.collections.find((c) => c.id === 'b')!;
  assert.deepEqual([a.prefixe, a.dossiers, a.modes], ['theme', ['fond'], ['sombre']]);
  assert.deepEqual([b.prefixe, b.dossiers, b.modes], ['brands', ['texte'], []]);
});

test('une collection renommée dont un dossier est exclu garde l\'exclusion', () => {
  const choix: SelectionDeTokens = { collections: [{ prefixe: 'theme', ids: ['k1'], exportee: true, dossiers: ['fond'] }], libraries: [] };
  const etat = rapprocherLeChoix(releve([{ id: 'a', key: 'k1', nom: 'layout' }]), choix);
  assert.deepEqual(rangerLeChoix(etat).collections[0], { prefixe: 'layout', ids: ['k1'], exportee: true, dossiers: ['fond'] });
});

test('une copie aux identifiants différents est rapprochée par préfixe, et le geste dans la copie décoche l\'homonyme du principal', () => {
  const principal = releve([{ id: 'a', key: 'k1', nom: 'theme' }]);
  const copie = releve([{ id: 'a', key: 'k2', nom: 'theme' }]);
  const choix1 = rangerLeChoix(rapprocherLeChoix(principal, null));
  const dansLaCopie = rapprocherLeChoix(copie, jsonner(choix1));
  assert.equal(dansLaCopie.collections[0].origine, 'prefixe');
  const publie = rangerLeChoix(cocherUneCollection(dansLaCopie, 'a', false));
  assert.deepEqual(publie.collections[0].ids, ['k1', 'k2']);
  const retour = rapprocherLeChoix(principal, jsonner(publie));
  assert.equal(retour.collections[0].exportee, false);
  assert.equal(retour.collections[0].origine, 'identifiant');
});

test('décochée dans le principal, renommée dans la copie, publiée deux fois : le principal la retrouve par identifiant, sur les deux postes', () => {
  const principal = releve([{ id: 'a', key: 'k1', nom: 'theme' }]);
  let choix = rangerLeChoix(cocherUneCollection(rapprocherLeChoix(principal, null), 'a', false));
  const copie = releve([{ id: 'a', key: 'k2', nom: 'theme' }]);
  const copieRenommee = releve([{ id: 'a', key: 'k2', nom: 'brands' }]);
  choix = rangerLeChoix(rapprocherLeChoix(copie, jsonner(choix)));
  choix = rangerLeChoix(rapprocherLeChoix(copieRenommee, jsonner(choix)));
  choix = rangerLeChoix(rapprocherLeChoix(copieRenommee, jsonner(choix)));
  assert.equal(choix.collections[0].prefixe, 'brands');
  for (const poste of [principal, copieRenommee]) {
    const etat = rapprocherLeChoix(poste, jsonner(choix));
    assert.equal(etat.collections[0].exportee, false);
    assert.equal(etat.collections[0].origine, 'identifiant');
    assert.deepEqual(etat.apparues.collections, []);
  }
  assert.equal(rapprocherLeChoix(principal, jsonner(choix)).collections[0].prefixe, 'theme');
});

test('une apparue décochée par M14, publiée sans geste, revient décochée', () => {
  const choix: SelectionDeTokens = { collections: [{ prefixe: 'theme', ids: ['k1'], exportee: false }], libraries: [] };
  const ouvert = releve([{ id: 'a', key: 'k1', nom: 'theme' }, { id: 'b', key: 'k2', nom: 'layout' }]);
  const etat = rapprocherLeChoix(ouvert, choix);
  assert.deepEqual(etat.apparues.collections, ['layout']);
  assert.equal(exportees(etat).layout, false);
  const reouvert = rapprocherLeChoix(ouvert, jsonner(rangerLeChoix(etat)));
  assert.equal(exportees(reouvert).layout, false);
  assert.deepEqual(reouvert.apparues.collections, []);
});

test('une apparue arrive cochée quand les rapprochées sont cochées sans exclusion, décochée si une porte une exclusion', () => {
  const ouvert = releve([{ id: 'a', key: 'k1', nom: 'theme' }, { id: 'b', key: 'k2', nom: 'layout' }]);
  const net = rapprocherLeChoix(ouvert, { collections: [{ prefixe: 'theme', ids: ['k1'], exportee: true }], libraries: [] });
  assert.equal(exportees(net).layout, true);
  const exclu = rapprocherLeChoix(ouvert, { collections: [{ prefixe: 'theme', ids: ['k1'], exportee: true, modes: ['sombre'] }], libraries: [] });
  assert.equal(exportees(exclu).layout, false);
});

test('une library décochée au préfixe d\'une collection locale exportée reste décochée sur un second poste', () => {
  const choix: SelectionDeTokens = {
    collections: [{ prefixe: 'primitives', ids: ['k1'], exportee: true }],
    libraries: [{ prefixe: 'primitives', key: 'L1', exportee: false }],
  };
  const second = releve([{ id: 'a', key: 'k9', nom: 'primitives' }], [{ key: 'L2', nom: 'Primitives' }]);
  const etat = rapprocherLeChoix(second, jsonner(choix));
  assert.equal(etat.collections[0].exportee, true);
  assert.equal(etat.libraries[0].exportee, false);
  assert.equal(etat.libraries[0].origine, 'prefixe');
});

test('une library sans entrée arrive décochée et nommée', () => {
  const etat = rapprocherLeChoix(
    releve([{ id: 'a', key: 'k1', nom: 'theme' }], [{ key: 'L1', nom: 'Socle partagé' }]),
    { collections: [{ prefixe: 'theme', ids: ['k1'], exportee: true }], libraries: [] },
  );
  assert.equal(etat.libraries[0].exportee, false);
  assert.deepEqual(etat.apparues.libraries, ['Socle partagé']);
});

test('un choix dont la seule exclusion est une library : une collection apparue arrive cochée', () => {
  const etat = rapprocherLeChoix(
    releve([{ id: 'a', key: 'k1', nom: 'theme' }, { id: 'b', key: 'k2', nom: 'layout' }], [{ key: 'L1', nom: 'Socle partagé' }]),
    { collections: [{ prefixe: 'theme', ids: ['k1'], exportee: true }], libraries: [{ prefixe: 'socle.partage', key: 'L1', exportee: false }] },
  );
  assert.equal(exportees(etat).layout, true);
});

test('une entrée sans paire est gardée et ignorée : elle ne décoche pas les apparues', () => {
  const choix: SelectionDeTokens = {
    collections: [{ prefixe: 'theme', ids: ['k1'], exportee: true }, { prefixe: 'ancienne', ids: ['k0'], exportee: false, dossiers: ['fond'] }],
    libraries: [{ prefixe: 'absente', key: 'L0', exportee: true }],
  };
  const etat = rapprocherLeChoix(releve([{ id: 'a', key: 'k1', nom: 'theme' }, { id: 'b', key: 'k2', nom: 'layout' }]), choix);
  assert.equal(exportees(etat).layout, true);
  assert.equal(etat.sansPaire.collections.length, 1);
  const rangee = rangerLeChoix(etat);
  assert.ok(rangee.collections.some((c) => c.prefixe === 'ancienne' && c.exportee === false));
  assert.equal(rangee.libraries.length, 1);
});

test('une entrée rapprochée par identifiant ne sert pas au rapprochement par préfixe', () => {
  const choix: SelectionDeTokens = { collections: [{ prefixe: 'theme', ids: ['k1'], exportee: false }], libraries: [] };
  const etat = rapprocherLeChoix(releve([{ id: 'a', key: 'k1', nom: 'layout' }, { id: 'b', key: 'k2', nom: 'theme' }]), choix);
  assert.equal(etat.collections.find((c) => c.id === 'b')?.origine, 'apparue');
});

test('les identifiants gardent les dix plus récents', () => {
  const ids = Array.from({ length: IDS_PAR_COLLECTION_DE_SELECTION }, (_, i) => `k${i}`);
  const etat = rapprocherLeChoix(
    releve([{ id: 'a', key: 'neuf', nom: 'theme' }]),
    { collections: [{ prefixe: 'theme', ids, exportee: true }], libraries: [] },
  );
  assert.equal(etat.collections[0].ids.length, IDS_PAR_COLLECTION_DE_SELECTION);
  assert.equal(etat.collections[0].ids.at(-1), 'neuf');
  assert.ok(!etat.collections[0].ids.includes('k0'));
});

test('le mode par défaut ne s\'écarte pas, un autre mode et un dossier s\'écartent', () => {
  const r = releve([{ id: 'a', key: 'k1', nom: 'theme' }]);
  const etat = rapprocherLeChoix(r, null);
  assert.equal(cocherUnMode(etat, 'a', 'Clair', false, r), etat);
  const sans = cocherUnMode(etat, 'a', 'Sombre', false, r);
  assert.deepEqual(sans.collections[0].modes, ['sombre']);
  assert.deepEqual(cocherUnDossier(sans, 'a', 'fond', false).collections[0].dossiers, ['fond']);
  assert.deepEqual(cocherUnMode(sans, 'a', 'Sombre', true, r).collections[0].modes, []);
  const injecte = rapprocherLeChoix(r, { collections: [{ prefixe: 'theme', ids: ['k1'], exportee: true, modes: ['clair'] }], libraries: [] });
  assert.deepEqual(injecte.collections[0].modes, []);
});

test('décocher une rangée d\'extension décoche et verrouille ses descendantes', () => {
  const r = releve([{
    id: 'a', key: 'k1', nom: 'theme',
    extensions: [{ id: 'e1', nom: 'Marque A', parentId: 'a', descendantes: [{ id: 'e2', nom: 'Marque A sombre', parentId: 'e1', descendantes: [] }] }],
  }]);
  const etat = cocherUneExtension(rapprocherLeChoix(r, null), 'a', 'Marque A', false, r);
  assert.equal(etat.collections[0].extensions.length, 2);
  assert.equal(etat.collections[0].verrouillees.length, 1);
  const descendante = etat.collections[0].verrouillees[0];
  assert.equal(cocherUneExtension(etat, 'a', 'Marque A sombre', true, r), etat);
  const relu = rapprocherLeChoix(r, jsonner(rangerLeChoix(etat)));
  assert.deepEqual(relu.collections[0].verrouillees, [descendante]);
  const libre = cocherUneExtension(etat, 'a', 'Marque A', true, r);
  assert.deepEqual([libre.collections[0].extensions, libre.collections[0].verrouillees], [[], []]);
});

test('l\'aller-retour avec com.ucm.selection garde la forme, triée par préfixe', () => {
  const r = releve([{ id: 'b', key: 'k2', nom: 'theme' }, { id: 'a', key: 'k1', nom: 'brands' }], [{ key: 'L1', nom: 'Socle partagé' }]);
  const etat = cocherUneLibrary(cocherUnDossier(rapprocherLeChoix(r, null), 'a', 'fond', false), 'L1', true);
  const choix = rangerLeChoix(etat);
  assert.deepEqual(choix.collections.map((c) => c.prefixe), ['brands', 'theme']);
  assert.deepEqual(rangerLeChoix(rapprocherLeChoix(r, jsonner(choix))), choix);
  assert.equal(choix.libraries[0].exportee, true);
});

test('une entrée sans paire au préfixe d’une collection affichée n’est pas publiée à côté d’elle (audit exporter-tokens-changements-034)', () => {
  const choix: SelectionDeTokens = {
    collections: [{ prefixe: 'colors', ids: ['KOLD'], exportee: false }, { prefixe: 'palette', ids: ['KA'], exportee: true }],
    libraries: [],
  };
  const etat = rapprocherLeChoix(releve([{ id: 'a', key: 'KA', nom: 'colors' }]), choix);
  assert.equal(etat.collections[0].origine, 'identifiant');
  assert.deepEqual(rangerLeChoix(etat).collections, [{ prefixe: 'colors', ids: ['KA'], exportee: true }]);
});
