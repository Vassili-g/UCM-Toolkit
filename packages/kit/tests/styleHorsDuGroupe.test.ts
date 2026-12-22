/** P58 5.4 (R14) : un champ de style lié au même chemin dans un groupe voisin de celui des autres champs pose une question. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLesStyles, corrigerLaQuestionDeStyle, styleADesLiaisonsAJuger, type CatalogueDeReference, type Constat, type StyleDOmbreLu, type StyleLocalLu, type VariableDuCatalogue } from '../src/controles/index.js';
import { catalogueDesNiveaux, liaisonVers, ombresDesNiveaux } from './ombresDeQuatreNiveaux';

const juger = (catalogue: CatalogueDeReference | null, styles: readonly StyleLocalLu[], architecture: 'ucm' | 'libre' = 'libre'): Constat[] =>
  controlerLesStyles({ styles, catalogue, architecture }).filter(({ faits }) => faits.genre === 'style-hors-du-groupe');

/** Le compte des constats quand le catalogue est retouché ; les styles se lient à ses variables. */
const compte = (catalogue: CatalogueDeReference, ecarts?: Record<string, string>): number => juger(catalogue, ombresDesNiveaux(catalogue, ecarts)).length;

const surLHomologue = (plus: Partial<VariableDuCatalogue> | null) => catalogueDesNiveaux([], (variable) => (variable.cle !== 'n4-etalement' ? variable : plus && { ...variable, ...plus }));

test('l’étalement de la quatrième ombre lié au groupe de la première rend un constat, avec la variable de même chemin pour candidat', () => {
  const catalogue = catalogueDesNiveaux();
  const styles = ombresDesNiveaux(catalogue);
  const [constat, ...autres] = juger(catalogue, styles);
  assert.equal(autres.length, 0);
  assert.equal(constat.id, 'C63:S:n4:style-hors-du-groupe:spread:1');
  assert.deepEqual([constat.code, constat.type, constat.famille, constat.correction], ['C63', 'verifier', 'tokens', undefined]);
  assert.deepEqual(constat.question?.candidats, [
    { cle: 'n4-etalement', nom: 'ombres/n4/etalement', collection: 'Relief' },
    { cle: 'n1-etalement', nom: 'ombres/n1/etalement', collection: 'Relief' },
  ]);
  const { variable, groupe, autres: nombre, compares, avant, apres, valeurs } = constat.faits;
  assert.deepEqual({ variable, groupe, nombre, compares, avant, apres, valeurs }, {
    variable: 'ombres/n1/etalement', groupe: 'ombres/n4', nombre: 3, compares: 4, avant: '2px', apres: '8px', valeurs: 'differentes',
  });
});

test('la première réponse donne la liaison vers la variable de même chemin, « Garder » n’en donne aucune', () => {
  const catalogue = catalogueDesNiveaux();
  const [constat] = juger(catalogue, ombresDesNiveaux(catalogue));
  assert.deepEqual(corrigerLaQuestionDeStyle(constat, 'n4-etalement'), {
    id: constat.id, sorte: 'liaison', cible: { style: 'S:n4', champ: 'spread', indice: 1 }, avant: 'ombres/n1/etalement',
    apres: { cle: 'n4-etalement', nom: 'ombres/n4/etalement', collection: 'Relief' }, aRelire: { regle: 'C63', avant: 'id-n1-etalement' },
  });
  assert.equal(corrigerLaQuestionDeStyle(constat, 'n1-etalement'), null);
  assert.equal(corrigerLaQuestionDeStyle(constat, 'n2-etalement'), null);
});

test('les valeurs égales dans chaque mode se disent égales, un seul mode différent les dit différentes', () => {
  const egales = surLHomologue({ valeurs: { jour: { valeur: 2 }, nuit: { valeur: 2 } } });
  assert.equal(juger(egales, ombresDesNiveaux(egales))[0]?.faits.valeurs, 'egales');
  const unMode = surLHomologue({ valeurs: { jour: { valeur: 2 }, nuit: { valeur: 3 } } });
  const [constat] = juger(unMode, ombresDesNiveaux(unMode));
  assert.deepEqual([constat.faits.valeurs, constat.faits.avant, constat.faits.apres], ['differentes', '2px', '2px']);
});

test('aucun constat quand la variable de même chemin manque, change de type ou de scope, ou existe deux fois', () => {
  assert.equal(compte(surLHomologue({ nom: 'ombres/n4/autre' })), 0);
  assert.equal(compte(surLHomologue({ type: 'STRING' })), 0);
  assert.equal(compte(surLHomologue({ scopes: ['WIDTH_HEIGHT'] })), 0);
  assert.equal(compte(surLHomologue({ scopes: ['ALL_SCOPES'] })), 1);
  const double = catalogueDesNiveaux([{ ...surLHomologue({}).variables.find(({ cle }) => cle === 'n4-etalement')!, cle: 'n4-double' }]);
  assert.equal(compte(double), 0);
});

test('aucun constat pour un champ d’une autre collection, un seul autre champ dans le groupe, ou deux champs contre deux', () => {
  const ailleurs: VariableDuCatalogue = { cle: 'ailleurs', nom: 'ombres/n1/etalement', collection: 'c:teinte', type: 'FLOAT', etat: 'presente', valeurs: { m: { valeur: 2 } } };
  assert.equal(compte(catalogueDesNiveaux([ailleurs]), { 'n4.spread': 'ailleurs' }), 0);
  const catalogue = catalogueDesNiveaux();
  assert.equal(compte(catalogue, { 'n4.spread': 'n1-etalement', 'n4.offsetY': 'voile', 'n4.radius': 'voile' }), 0, 'un seul autre champ');
  assert.equal(compte(catalogue, { 'n4.spread': 'n1-etalement', 'n4.radius': 'n1-flou' }), 0, 'deux contre deux');
});

test('une liaison que C96 juge périmée n’entre pas dans la comparaison', () => {
  const catalogue = catalogueDesNiveaux();
  const styles = ombresDesNiveaux(catalogue);
  const [effet] = styles[3].effets;
  const perimee = effet.liaisons!.map((liaison) => (liaison.champ === 'spread' ? { champ: 'spread', variable: { ...liaison.variable!, cle: 'disparue', id: 'disparue' } } : liaison));
  assert.equal(juger(catalogue, [{ ...styles[3], effets: [{ ...effet, liaisons: perimee }] }]).length, 0);
});

test('deux effets d’une ombre liés chacun à son groupe ne rendent aucun constat', () => {
  const catalogue = catalogueDesNiveaux();
  const [premiere, , troisieme] = ombresDesNiveaux(catalogue);
  const double: StyleDOmbreLu = { ...premiere, effets: [premiere.effets[0], troisieme.effets[0]] };
  assert.deepEqual(juger(catalogue, [double]), []);
});

test('un style à plusieurs ombres dit le rang de son ombre', () => {
  const catalogue = catalogueDesNiveaux();
  const [premiere, , , quatrieme] = ombresDesNiveaux(catalogue);
  const [constat] = juger(catalogue, [{ ...quatrieme, effets: [premiere.effets[0], quatrieme.effets[0]] }]);
  assert.deepEqual([constat.id, constat.faits.effet, constat.faits.ombre], ['C63:S:n4:style-hors-du-groupe:spread:2', 2, 2]);
});

test('un champ de texte se compare aux champs liés du même style', () => {
  const catalogue = catalogueDesNiveaux(['n1', 'n2'].flatMap((niveau) => ['taille', 'interligne', 'retrait'].map((champ): VariableDuCatalogue => ({
    cle: `${niveau}-${champ}`, nom: `lettres/${niveau}/${champ}`, collection: 'c:relief', type: 'FLOAT', etat: 'presente',
    valeurs: { jour: { valeur: 12 }, nuit: { valeur: 12 } },
  }))));
  const liaisons = [liaisonVers(catalogue, 'fontSize', 'n1-taille'), liaisonVers(catalogue, 'lineHeight', 'n2-interligne'), liaisonVers(catalogue, 'paragraphIndent', 'n2-retrait')];
  const style: StyleLocalLu = { sorte: 'texte', id: 'S:titre', nom: 'Titre', taille: 12, interligne: { unite: 'PIXELS', valeur: 12 }, retraitDesParagraphes: 12, liees: ['fontSize', 'lineHeight', 'paragraphIndent'], liaisons };
  const [constat] = juger(catalogue, [style]);
  // La valeur de l'homologue est égale dans chaque mode : la liaison est prête, sans question (P58, 9.4).
  assert.deepEqual([constat.id, constat.faits.groupe, constat.faits.effet, constat.question, constat.correction?.apres.cle], ['C63:S:titre:style-hors-du-groupe:fontSize', 'lettres/n2', undefined, undefined, 'n2-taille']);
});

test('renommer chaque segment en gardant la structure ne change pas le compte', () => {
  const traduits = new Map<string, string>();
  const traduire = (segment: string): string => traduits.get(segment) ?? traduits.set(segment, `s${traduits.size}`).get(segment)!;
  const renomme = catalogueDesNiveaux([], (variable) => ({ ...variable, nom: variable.nom.split('/').map(traduire).join('/') }));
  assert.equal(compte(renomme), compte(catalogueDesNiveaux()));
  assert.equal(compte(renomme), 1);
});

test('aucun constat en structure UCM ni sans catalogue', () => {
  const catalogue = catalogueDesNiveaux();
  const styles = ombresDesNiveaux(catalogue);
  assert.deepEqual(juger(catalogue, styles, 'ucm'), []);
  assert.deepEqual(juger(null, styles), []);
});

test('un style entièrement lié demande les contrôles quand le catalogue est lu', () => {
  const catalogue = catalogueDesNiveaux();
  const [style] = ombresDesNiveaux(catalogue);
  assert.equal(styleADesLiaisonsAJuger(style, catalogue), true);
  assert.equal(styleADesLiaisonsAJuger(style), false);
});
