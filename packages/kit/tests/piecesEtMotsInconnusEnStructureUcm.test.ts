/**
 * P55, lot 3.2 : en structure UCM, un segment qui nomme une pièce de l'hôte (`Cellule` pour `.Cellule`) ouvre la lecture des valeurs de variante de
 * cette pièce, que C15 juge sur l'instance de la pièce (`instanceDe.valeurs`), jamais sur le variant de l'hôte (D2). Un mot qui ne désigne aucune
 * valeur donne un seul constat C32 `mot-inconnu` par composant, avec la question de ce qu'il désigne (D3 à D5) ; un mot déclaré décoratif n'en reçoit
 * aucun. Les noms viennent de StressTest et de formes inventées (`…/Selected/nominatif/warning/background`).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  controlerMapping, controlerOublis, phraseDeConstat, tokensDuComposant, proposerLesCorrections,
  type CatalogueDeReference, type Constat, type LayerLu, type PeintureLue, type ReleveDeComposant, type VariableDuCatalogue,
} from '../src/controles/index.js';
import type { Morceau } from '../src/referentiel/carte.js';

const peinture: PeintureLue = { champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r: 0, g: 0, b: 0, a: 1 } };

const SELECTED = 'StressTest/Info/Cellule/Color/Selected/background';
const UNSELECTED = 'StressTest/Info/Cellule/Color/Unselected/background';
const LONG = 'StressTest/Info/Cellule/Color/Selected/nominatif/warning/background';
const MOTS = { '.Cellule/Selected': { true: 'Selected' } };

function jeton(nom: string): VariableDuCatalogue {
  return { cle: nom, nom, collection: 'components', type: 'COLOR', etat: 'presente', valeurs: { m: { alias: 'theme/primary' } } };
}

function catalogue(noms: readonly string[], ajout: Partial<CatalogueDeReference> = {}): CatalogueDeReference {
  return {
    version: 1, library: null,
    collections: [
      { cle: 'components', nom: 'components', role: 'components', modes: [{ id: 'm', nom: 'Mode 1' }], etat: 'lue' },
      { cle: 'theme', nom: 'theme', role: 'theme', modes: [{ id: 'm', nom: 'Mode 1' }], etat: 'lue' },
    ],
    variables: [{ cle: 'theme/primary', nom: 'theme/primary', collection: 'theme', type: 'COLOR', etat: 'presente' }, ...noms.map(jeton)],
    ...ajout,
  };
}

/** L'instance de `.Cellule` que l'hôte pose dans son variant `Info` ; `valeurs` absent : le lecteur ne les a pas lues. */
function instance(lie: string, valeurs: Record<string, string> | undefined): LayerLu {
  return {
    id: 'cellule', nom: 'Cellule', type: 'INSTANCE', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 40, hauteur: 40 },
    peintures: [peinture], valeursEnDur: [],
    instanceDe: { cle: 'cle-cellule', nom: '.Cellule', distante: false, pilotee: null, ...(valeurs ? { valeurs } : {}) },
    liaisons: [{ champ: 'fills', indice: 0, porteur: 'cellule', variable: { id: lie, cle: lie, nom: lie, collection: 'components', distante: false } }],
  };
}

function releve(layer: LayerLu): ReleveDeComposant {
  return {
    version: 1, jeu: { cle: 'StressTest', id: 'StressTest', nom: 'StressTest' },
    proprietes: [
      { nom: 'Variant', type: 'VARIANT', valeurs: ['Success', 'Warning', 'Info'], defaut: 'Info' },
      { nom: 'Size', type: 'VARIANT', valeurs: ['M'], defaut: 'M' },
    ],
    variants: [{ id: 'info', nom: 'Variant=Info, Size=M', valeurs: { Variant: 'Info', Size: 'M' }, modesEffectifs: {}, layers: [layer] }],
    wrappers: [{
      id: 'w1', cle: 'cle-cellule', nom: '.Cellule',
      proprietes: [
        { nom: 'Selected', type: 'VARIANT', valeurs: ['false', 'true'], defaut: 'false' },
        { nom: 'Size', type: 'VARIANT', valeurs: ['Small', 'Large'], defaut: 'Small' },
      ],
      variants: [
        { id: 'w1-faux', nom: 'Selected=false, Size=Small', valeurs: { Selected: 'false', Size: 'Small' }, liaisons: [] },
        { id: 'w1-vrai', nom: 'Selected=true, Size=Small', valeurs: { Selected: 'true', Size: 'Small' }, liaisons: [] },
      ],
    }],
    lecture: { layersLus: 1, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  };
}

const sansValeurs = () => releve(instance(SELECTED, undefined));
const motsInconnus = (constats: readonly Constat[]): Constat[] => constats.filter(({ code, faits }) => code === 'C32' && faits.motif === 'mot-inconnu');
const parMot = (constats: readonly Constat[], mot: string): Constat[] => motsInconnus(constats).filter(({ faits }) => faits.mot === mot);

test('les valeurs d’une pièce se lisent après le segment qui la nomme, sous la propriété qualifiée, mots déclarés compris', () => {
  const [lu] = tokensDuComposant(sansValeurs(), catalogue([SELECTED], { motsDesVariants: MOTS }));
  assert.deepEqual(lu.valeursLibres, [{ rang: 1, proprietes: ['Variant'] }, { rang: 4, proprietes: ['.Cellule/Selected'] }]);
  assert.deepEqual(lu.motsLibres, MOTS);
  // Avant le segment de la pièce, ou sans mot déclaré, le segment n'est pas une valeur.
  const avant = 'StressTest/Info/Selected/Cellule/Color/background';
  assert.deepEqual(tokensDuComposant(sansValeurs(), catalogue([avant], { motsDesVariants: MOTS }))[0].valeursLibres, [{ rang: 1, proprietes: ['Variant'] }]);
  assert.deepEqual(tokensDuComposant(sansValeurs(), catalogue([SELECTED]))[0].valeursLibres, [{ rang: 1, proprietes: ['Variant'] }]);
});

test('C15 : le token de `Selected` lié sur une instance de `.Cellule` à `Selected=false` reçoit C15, à `Selected=true` aucun', () => {
  const c = catalogue([SELECTED, UNSELECTED], { motsDesVariants: MOTS });
  const faux = controlerMapping(releve(instance(SELECTED, { Selected: 'false', Size: 'Small' })), c).filter(({ code }) => code === 'C15');
  assert.equal(faux.length, 1);
  assert.deepEqual([faux[0].faits.axe, faux[0].faits.valeur, faux[0].faits.segment, faux[0].faits.token], ['.Cellule/Selected', 'false', 'true', SELECTED]);
  assert.deepEqual([faux[0].variants, faux[0].layers], [['info'], ['cellule']]);
  assert.deepEqual(controlerMapping(releve(instance(SELECTED, { Selected: 'true', Size: 'Small' })), c).filter(({ code }) => code === 'C15'), []);
});

test('C15 : la valeur d’une pièce se juge sur l’instance, pas sur le variant de l’hôte', () => {
  // Le variant de l'hôte a `Size=M` et la pièce `Size=Small` ou `Large` : seul le jugement par l'instance lit `Selected`.
  const c = catalogue([SELECTED], { motsDesVariants: MOTS });
  assert.deepEqual(controlerMapping(releve(instance(SELECTED, { Selected: 'true', Size: 'Large' })), c).filter(({ code }) => code === 'C15'), []);
});

test('une instance dont `instanceDe.valeurs` est absent ne se juge pas', () => {
  const r = sansValeurs();
  const c = catalogue([SELECTED], { motsDesVariants: MOTS });
  assert.deepEqual(controlerMapping(r, c).filter(({ code }) => code === 'C15' || code === 'C21'), []);
  assert.deepEqual(proposerLesCorrections(r, c, controlerMapping(r, c)).filter(({ code }) => code === 'C22'), []);
});

test('C15 devient C22 sans correction quand le token frère de la valeur n’existe pas', () => {
  const r = releve(instance(SELECTED, { Selected: 'false', Size: 'Small' }));
  const c = catalogue([SELECTED], { motsDesVariants: MOTS });
  const [constat] = proposerLesCorrections(r, c, controlerMapping(r, c)).filter(({ code }) => code === 'C22');
  assert.equal(constat.correction, undefined);
  assert.equal(constat.question, undefined);
});

test('C15 devient C22 avec la correction vers le token frère quand le mot de la valeur est déclaré', () => {
  const r = releve(instance(SELECTED, { Selected: 'false', Size: 'Small' }));
  const c = catalogue([SELECTED, UNSELECTED], { motsDesVariants: { '.Cellule/Selected': { true: 'Selected', false: 'Unselected' } } });
  const [constat] = proposerLesCorrections(r, c, controlerMapping(r, c)).filter(({ code }) => code === 'C22');
  assert.equal(constat.correction?.apres.nom, UNSELECTED);
});

test('C32 : `Selected` sans mot déclaré donne un seul constat, `Selected = true` de `.Cellule` en premier et recommandé, « Aucune valeur » en dernier', () => {
  const constats = controlerOublis(sansValeurs(), catalogue([SELECTED, UNSELECTED]));
  const [selected] = parMot(constats, 'Selected');
  assert.equal(parMot(constats, 'Selected').length, 1);
  assert.equal(selected.id, 'C32:mot-inconnu:selected');
  assert.deepEqual([selected.type, selected.famille, selected.faits], ['verifier', 'tokens', { motif: 'mot-inconnu', mot: 'Selected', token: SELECTED, tokens: 1 }]);
  assert.equal(selected.question?.id, selected.id);
  const candidats = selected.question!.candidats;
  assert.deepEqual(candidats[0], { nom: 'Selected = true', cle: '.Cellule/Selected\u0000true', recommande: true });
  assert.deepEqual(candidats.at(-1), { nom: 'Aucune valeur', cle: '' });
  // La pièce que le nom désigne d'abord, puis l'hôte ; `Variant` est déjà porté par `Info`, donc absent.
  assert.deepEqual(candidats.map(({ nom }) => nom), ['Selected = true', 'Selected = false', 'Size = Small', 'Size = Large', 'Size = M', 'Aucune valeur']);
  assert.equal(candidats.filter(({ recommande }) => recommande).length, 1);
});

test('C32 : `Unselected` donne un autre constat, sans candidat recommandé', () => {
  const constats = controlerOublis(sansValeurs(), catalogue([SELECTED, UNSELECTED]));
  const [unselected] = parMot(constats, 'Unselected');
  assert.equal(parMot(constats, 'Unselected').length, 1);
  assert.equal(unselected.id, 'C32:mot-inconnu:unselected');
  assert.deepEqual(unselected.question!.candidats.filter(({ recommande }) => recommande), []);
  assert.deepEqual(unselected.question!.candidats.at(-1), { nom: 'Aucune valeur', cle: '' });
  // `Info`, `Cellule`, `Color` et le rôle ne sont jamais des mots inconnus.
  assert.deepEqual(motsInconnus(constats).map(({ faits }) => faits.mot).sort(), ['Selected', 'Unselected']);
});

test('C32 : `Selected` déclaré pour `true`, et `Unselected` pour `false`, ne reçoivent plus de question', () => {
  const mots = { '.Cellule/Selected': { true: 'Selected', false: 'Unselected' } };
  assert.deepEqual(motsInconnus(controlerOublis(sansValeurs(), catalogue([SELECTED, UNSELECTED], { motsDesVariants: mots }))), []);
  assert.deepEqual(parMot(controlerOublis(sansValeurs(), catalogue([SELECTED, UNSELECTED], { motsDesVariants: MOTS })), 'Selected'), []);
});

test('C32 : un mot qui revient dans plusieurs tokens ne donne qu’un constat, qui compte les tokens', () => {
  const autre = 'StressTest/Warning/Cellule/Color/Selected/text';
  const [selected] = parMot(controlerOublis(sansValeurs(), catalogue([SELECTED, autre])), 'Selected');
  assert.deepEqual([selected.faits.token, selected.faits.tokens], [SELECTED, 2]);
});

test('C32 : `nominatif` est un mot inconnu, et `motsDecoratifs` le retire des constats', () => {
  const c = catalogue([LONG], { motsDesVariants: MOTS });
  assert.deepEqual(motsInconnus(controlerOublis(sansValeurs(), c)).map(({ faits }) => faits.mot), ['nominatif', 'warning']);
  assert.deepEqual(motsInconnus(controlerOublis(sansValeurs(), { ...c, motsDecoratifs: ['nominatif'] })).map(({ faits }) => faits.mot), ['warning']);
});

test('C32 : `warning`, seconde valeur de `Variant` après `Info`, est un mot inconnu dont la question ne propose aucune valeur de `Variant`', () => {
  const c = catalogue([LONG], { motsDesVariants: MOTS });
  const [lu] = tokensDuComposant(sansValeurs(), c);
  assert.deepEqual(lu.valeursLibres, [{ rang: 1, proprietes: ['Variant'] }, { rang: 4, proprietes: ['.Cellule/Selected'] }]);
  const [warning] = parMot(controlerOublis(sansValeurs(), c), 'warning');
  assert.equal(warning.id, 'C32:mot-inconnu:warning');
  // `Selected` est aussi porté par le nom (`Selected` déclaré pour `true`) : sa propriété n'est pas proposée non plus.
  assert.deepEqual(warning.question!.candidats.map(({ nom }) => nom), ['Size = Small', 'Size = Large', 'Size = M', 'Aucune valeur']);
  assert.ok(warning.question!.candidats.every(({ cle }) => !cle?.startsWith('Variant')));
  // Le token reste jugé sur `Info` seul : le second mot ne l'accuse d'aucun C15 dans le variant `Info`.
  assert.deepEqual(controlerMapping(releve(instance(LONG, { Selected: 'true', Size: 'Small' })), c).filter(({ code }) => code === 'C15'), []);
});

test('C32 : sans pièce déclarée par le relevé, la question ne propose que les valeurs de l’hôte', () => {
  const r = { ...sansValeurs(), wrappers: undefined };
  const [selected] = parMot(controlerOublis(r, catalogue([SELECTED])), 'Selected');
  assert.deepEqual(selected.question!.candidats.map(({ nom }) => nom), ['Size = M', 'Aucune valeur']);
  // `Cellule` n'est alors le nom d'aucune pièce. Placé juste avant `Color`, il nomme un élément et ne reçoit aucune question.
  assert.equal(parMot(controlerOublis(r, catalogue([SELECTED])), 'Cellule').length, 0);
});

test('C32 : la phrase de la carte est celle de la maquette, au pluriel quand le mot figure dans plusieurs tokens', () => {
  const contexte = { composant: 'StressTest', variants: [], layers: new Map<string, string>() };
  const constats = controlerOublis(sansValeurs(), catalogue([SELECTED, UNSELECTED, 'StressTest/Warning/Cellule/Color/Selected/text']));
  const enTexte = (morceaux: readonly Morceau[] | undefined): string => (morceaux ?? []).map((morceau) => ('texte' in morceau ? morceau.texte : 'emphase' in morceau ? morceau.emphase : '')).join('');
  const texteDe = (mot: string) => {
    const phrase = phraseDeConstat(parMot(constats, mot)[0], contexte)!;
    return { quoi: enTexte(phrase.quoi), consequence: enTexte(phrase.consequence) };
  };
  assert.equal(texteDe('Unselected').quoi, 'Le mot Unselected ne désigne aucune valeur de variante.');
  assert.equal(texteDe('Unselected').consequence, 'Il figure dans le nom de 1 token. Une fois sa valeur choisie, Architect vérifie que ce token est relié dans les bonnes variantes.');
  assert.equal(texteDe('Selected').quoi, 'Le mot Selected est le nom d’une propriété de .Cellule, pas une de ses valeurs.');
  assert.equal(texteDe('Selected').consequence, 'Il figure dans le nom de 2 tokens. Une fois sa valeur choisie, Architect vérifie que ces tokens sont reliés dans les bonnes variantes.');
});

test('C32 : un mot placé avant `Color` ou `Size` nomme un élément du composant et ne reçoit aucune question (StressTest)', () => {
  // Régression du rejeu StressTest : `Divider`, `ScaleWrap`, `Head`… recevaient chacun une question sans valeur à proposer.
  const elements = ['StressTest/Info/Head/Color/text', 'StressTest/Warning/Badge/Color/border'];
  assert.deepEqual(motsInconnus(controlerOublis(sansValeurs(), catalogue([...elements, SELECTED]))).map(({ faits }) => faits.mot), ['Selected']);
});
