/** La porte `nommage` calcule sans Figma : un inventaire écrit à la main, les règles lues par `protocoles`. */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  causeDeProtection, cheminsEnConflit, estProtegee, idsNonRenommables, inventairePublie, inventaireSelonLaProtection, nomsChangesALaPublication, nomsSelonLesReglesSync, palettesLibres,
  type EntreeInventaire, type Inventaire,
} from '../src/nommage/index.js';
import { lireReglesDeNommage } from '../src/protocoles/nommage.js';

const collection = (id: string, nom: string): EntreeInventaire => ({
  nom: { id: `collection:${id}`, categorie: 'collections', portee: 'document', nom },
  cible: { type: 'collection', collectionId: id }, renommable: true, protegee: false,
});
const variable = (id: string, nom: string, protegee = false): EntreeInventaire => ({
  nom: { id: `variable:${id}`, categorie: 'variables', portee: 'collection:c1', nom, categoriesDesSegments: nom.split('/').map((_, rang, segments) => rang < segments.length - 1 ? 'groupes' as const : 'variables' as const) },
  contexte: { collection: 'primitives' },
  cible: { type: 'variable', variableId: id, collectionId: 'c1' }, renommable: true, protegee,
});
const REGLES = lireReglesDeNommage([['architecture', JSON.stringify({ version: 1, ucm: true })], ['ecriture', JSON.stringify({ version: 1, groupes: { casse: 'minuscules', separateur: 'tiret' }, variables: { casse: 'minuscules', separateur: 'tiret' } })]])!;

const inventaire = (noms: readonly string[], protegees: readonly string[] = [], marque?: Inventaire['marque']): Inventaire => ({
  entrees: [collection('c1', 'Primitives'), ...noms.map((nom, rang) => variable(`v${rang}`, nom, protegees.includes(nom)))],
  ...(marque ? { marque } : {}),
});

/** Les noms que le calcul laisse après avoir appliqué ses renommages. */
function renommer(courant: Inventaire, nonRenommables: readonly string[]): { readonly noms: string[]; readonly renommages: number } {
  const { resultat } = nomsSelonLesReglesSync(courant, REGLES, nonRenommables);
  const nouveaux = new Map(resultat.renommages.map((renommage) => [renommage.id, renommage.nouveauNom]));
  return { noms: courant.entrees.filter((entree) => entree.cible.type === 'variable').map((entree) => nouveaux.get(entree.nom.id) ?? entree.nom.nom), renommages: resultat.renommages.length };
}

test('le calcul renomme selon l’écriture, puis ne renomme plus rien sur ses propres résultats', () => {
  const avant = inventaire(['Color/Primary Hover', 'Color/Secondary_Hover']);
  const premier = renommer(avant, []);
  assert.ok(premier.renommages > 0);
  assert.deepEqual(premier.noms, ['color/primary-hover', 'color/secondary-hover']);
  assert.equal(renommer(inventaire(premier.noms), []).renommages, 0);
});

test('une variable protégée garde son nom, sauf quand la marque courante et les règles rangées la libèrent', () => {
  const protegee = inventaire(['Color/Primary Hover'], ['Color/Primary Hover'], 'absente');
  assert.deepEqual(idsNonRenommables(protegee, []), ['variable:v0']);
  assert.equal(renommer(protegee, idsNonRenommables(protegee, [])).renommages, 0);

  const libre = inventaire(['Color/Primary Hover'], ['Color/Primary Hover'], 'courante');
  const options = { palettesLibres: palettesLibres(libre, true) };
  assert.deepEqual(idsNonRenommables(libre, [], options), []);
  assert.equal(renommer(libre, idsNonRenommables(libre, [], options)).noms[0], 'color/primary-hover');
});

test('estProtegee, causeDeProtection et inventaireSelonLaProtection disent la même chose', () => {
  const entree = variable('v0', 'a', true);
  for (const marque of ['absente', 'illisible', 'future', 'courante', 'refusee'] as const) {
    for (const reglesRangees of [false, true]) {
      const courant = { entrees: [entree], marque };
      const libres = palettesLibres(courant, reglesRangees);
      assert.equal(estProtegee(entree, { palettesLibres: libres }), causeDeProtection(entree, courant, reglesRangees) !== undefined, `${marque} ${reglesRangees}`);
      assert.equal(inventaireSelonLaProtection(courant, { palettesLibres: libres }).entrees[0]!.protegee, !libres);
    }
  }
});

test('un renommage qui ferait disparaître un token de tokens.json est retiré du résultat', () => {
  const courant = inventaire(['Brand/Primary', 'brand/primary']);
  const { resultat } = nomsSelonLesReglesSync(courant, REGLES, []);
  assert.equal(resultat.renommages.some((renommage) => renommage.nouveauNom === 'brand/primary'), false);
  const publie = inventairePublie(inventaire(['a', 'b']), (entree) => entree.nom.id);
  assert.deepEqual(cheminsEnConflit(publie, new Map([['variable:v1', 'a']])).map(({ id, motif }) => [id, motif]), [['variable:v1', 'meme-token']]);
});

test('les collections s’écrivent en PascalCase : Primitives et Theme restent, color-brands devient Brands', () => {
  const propose = (noms: readonly string[]) => nomsSelonLesReglesSync({ entrees: noms.map((nom, rang) => collection(`k${rang}`, nom)) }, REGLES, []).resultat.renommages
    .map(({ ancienNom, nouveauNom }) => [ancienNom, nouveauNom]);
  assert.deepEqual(propose(['Primitives', 'Theme']), []);
  assert.deepEqual(propose(['color-brands']), [['color-brands', 'Brands']]);
});

test('G1 : libre, aucune écriture ne renomme le fichier', () => {
  const resultat = nomsSelonLesReglesSync(inventaire(['Fond/BgSecondaire']), { architecture: 'libre', vocabulaire: { personnalises: [], ecartsUcm: [] }, ordinaires: [], collectionsExclues: [] }, []);
  assert.deepEqual(resultat.resultat.renommages, []);
});
test('G2 : libre, variables et collections suivent leur écriture', () => {
  const courant = { entrees: [collection('c1', 'Mise En Page'), variable('v0', 'Fond/BgSecondaire')] };
  const resultat = nomsSelonLesReglesSync(courant, { ...REGLES, architecture: 'libre', ecriture: { ...REGLES.ecriture, groupes: { casse: 'inchangee', separateur: 'inchange' }, collections: REGLES.ecriture.variables } }, []);
  assert.equal(resultat.resultat.renommages.find(r => r.id === 'variable:v0')?.nouveauNom, 'Fond/bg-secondaire');
  assert.equal(resultat.resultat.renommages.find(r => r.id === 'collection:c1')?.nouveauNom, 'mise-en-page');
});
test('G3 : libre, seul le vocabulaire du designer remplace bg', () => {
  const regles = { ...REGLES, architecture: 'libre' as const, ecriture: { ...REGLES.ecriture, groupes: { casse: 'inchangee', separateur: 'inchange' } as const }, vocabulaire: { personnalises: [{ terme: ['background'], remplace: [['bg']] }], ecartsUcm: [] } };
  const resultat = nomsSelonLesReglesSync(inventaire(['Fond/bg-primaire', 'Espace/petit']), regles, []);
  const renomme = resultat.resultat.renommages.find(r => r.id === 'variable:v0');
  assert.equal(renomme?.nouveauNom, 'Fond/background-primaire');
  assert.equal(renomme?.termes.some(c => c.origine === 'personnalise'), true);
  assert.equal(resultat.resultat.renommages.some(r => r.id === 'variable:v1'), false);
});
test('G4 : libre, les noms publiés se signalent seulement sur demande', () => {
  const regles = { ...REGLES, architecture: 'libre' as const };
  const courant: Inventaire = { entrees: [collection('c1', 'Couleurs'), variable('v0', 'Espace/1.5x')] };
  assert.deepEqual(nomsSelonLesReglesSync(courant, regles, []).nomsPublies, []);
  const signales = nomsSelonLesReglesSync(courant, { ...regles, ecriture: { ...regles.ecriture, signalerNomsPublies: true } }, []).nomsPublies;
  assert.equal(signales.length, 1);
  assert.equal(signales[0].publie, '--couleurs-espace-1-5x');
  assert.equal('correction' in signales[0], false);
});
test('G5 : UCM conserve son calcul sans déclaration libre', () => {
  const courant = inventaire(['Fond/BgSecondaire', 'Fond/bg-primaire', 'Texte/primiare', 'Texte/primaire', 'Espace/petit', 'Espace/1.5x']);
  assert.deepEqual(nomsSelonLesReglesSync(courant, REGLES, []).resultat, nomsSelonLesReglesSync(courant, { ...REGLES, architecture: 'ucm' }, []).resultat);
});

for (const [indice, noms] of [
  ['inventaire', ['Actions (bouton - Puce)/fond', 'icone+texte/ecart', 'marge_haute/petite', 'fond/principal']],
  ['ordre', ['marge_haute/petite', 'Actions (bouton - Puce)/fond', 'fond/principal', 'icone+texte/ecart']],
] as const) test(`L12 : classement ${indice}`, () => {
  const regles = { ...REGLES, architecture: 'libre' as const, ecriture: { ...REGLES.ecriture!, signalerNomsPublies: true } };
  const resultat = nomsSelonLesReglesSync(inventaire(noms), regles, []).nomsPublies;
  assert.deepEqual(resultat.map(n => [n.nom, n.sorte]), [
    ['Actions (bouton - Puce)/fond', 'caracteres'], ['icone+texte/ecart', 'caracteres'], ['marge_haute/petite', 'forme'],
  ]);
});

const propositions = (noms: readonly string[]): [string, string | undefined][] => nomsChangesALaPublication(inventaire(noms)).map((nom) => [nom.nom, nom.propose]);

test('P58 4.4 : un nom de sorte caractères reçoit le nom où chaque caractère refusé devient un tiret', () => {
  assert.deepEqual(propositions(['actions-(bouton---puce)/fond', 'taille+grande', 'Fond (A)/Texte_bas']), [
    ['actions-(bouton---puce)/fond', 'actions-bouton-puce/fond'], ['taille+grande', 'taille-grande'], ['Fond (A)/Texte_bas', 'fond-a/texte_bas'],
  ]);
});

test('P58 4.4 : un nom de sorte forme n’a pas de proposition', () => {
  assert.deepEqual(propositions(['marge_haute/petite']), [['marge_haute/petite', undefined]]);
});

test('P58 4.4 : deux noms qui donnent la même proposition n’en ont aucune', () => {
  assert.deepEqual(propositions(['taille+grande', 'taille (grande)', 'autre+nom']), [
    ['taille+grande', undefined], ['taille (grande)', undefined], ['autre+nom', 'autre-nom'],
  ]);
});

test('P58 4.4 : une proposition qui existe déjà dans la collection n’est pas faite', () => {
  assert.deepEqual(propositions(['taille+grande', 'taille-grande']), [['taille+grande', undefined]]);
});

test('P58 4.4 : un segment sans lettre ni chiffre n’a pas de proposition', () => {
  assert.deepEqual(propositions(['fond/(+)']), [['fond/(+)', undefined]]);
});
