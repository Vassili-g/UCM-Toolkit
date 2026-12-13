/**
 * La forme d'une référence de token.
 *
 * Ces cas vivaient dans `tokensUsed.test.ts` du plugin, à côté de la copie de
 * la regex qui s'y trouvait. Ils suivent la définition : elle est maintenant
 * unique, et son test avec elle. Les deux autres copies (le validateur du kit,
 * le `tokenVar` du repo consommateur) se contentaient de la même forme sans
 * qu'aucun test ne le vérifie ; c'est cette absence de test d'accord qui rendait
 * la divergence possible sans qu'elle se voie.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as referencesDuFormat from '../src/format/references';
import {
  REFERENCE_DE_PREMIER_NIVEAU,
  cheminDeReference,
  isTokenReference,
  referencesDansUnTexte,
  refPath,
  toRef,
} from '../src/format/references';

test('les références DTCG se relèvent dans les objets et tableaux, racine comprise', () => {
  const valeur = { fontFamily: '{famille}', ombres: [{ color: '{theme.ombre}', valeurs: ['{famille}', null, 0] }], texte: 'Lire {theme.ombre}', invalide: '{a b}' };
  assert.deepEqual([...referencesDuFormat.referencesDtcgDansValeur(valeur)], ['{famille}', '{theme.ombre}']);
  assert.deepEqual([...referencesDuFormat.referencesDtcgDansValeur('{racine}')], ['{racine}']);
});

test('le résolveur DTCG suit les chaînes et diamants sans changer les littéraux ni les entrées', () => {
  const valeur = Object.freeze({ premier: '{gauche}', second: Object.freeze(['{droite}', false, null, 'Lire {racine}']), dimension: Object.freeze({ value: 18, unit: 'px' }) });
  const lectures: string[] = [];
  const valeurs = new Map<string, unknown>([['gauche', '{racine}'], ['droite', '{racine}'], ['racine', Object.freeze(['Inter', 'sans-serif'])]]);
  const resultat = referencesDuFormat.resoudreReferencesDtcg(valeur, (chemin) => { lectures.push(chemin); return valeurs.get(chemin); });
  assert.deepEqual(resultat, { resolue: true, valeur: { premier: ['Inter', 'sans-serif'], second: [['Inter', 'sans-serif'], false, null, 'Lire {racine}'], dimension: { value: 18, unit: 'px' } } });
  assert.deepEqual(lectures, ['gauche', 'racine', 'droite']);
  assert.equal(valeur.premier, '{gauche}');
  assert.deepEqual(valeur.second, ['{droite}', false, null, 'Lire {racine}']);
});

test('le résolveur DTCG refuse les absences et cycles sans rendre de valeur partielle', () => {
  const valeurs = new Map<string, unknown>([['a', { suivant: '{b}' }], ['b', ['{a}']], ['valide', 4]]);
  const resultat = referencesDuFormat.resoudreReferencesDtcg({ valide: '{valide}', erreurs: ['{z.absent}', '{a}', '{z.absent}', '{a.absent}'] }, (chemin) => valeurs.get(chemin));
  assert.deepEqual(resultat, { resolue: false, absentes: ['{a.absent}', '{z.absent}'], cycles: [['a', 'b', 'a']] });
  assert.equal('valeur' in resultat, false);
  assert.deepEqual(referencesDuFormat.resoudreReferencesDtcg('{absent}', () => undefined), { resolue: false, absentes: ['{absent}'], cycles: [] });
  assert.deepEqual(referencesDuFormat.resoudreReferencesDtcg('{a}', () => '{a}'), { resolue: false, absentes: [], cycles: [['a', 'a']] });
  assert.deepEqual(referencesDuFormat.resoudreReferencesDtcg(['{z}', '{a}', '{z}'], (chemin) => `{${chemin}}`), { resolue: false, absentes: [], cycles: [['a', 'a'], ['z', 'z']] });
});

test('le résolveur DTCG suit vingt mille alias sans épuiser la pile et garde les clés du JSON', () => {
  const resultat = referencesDuFormat.resoudreReferencesDtcg('{t0}', (chemin) => {
    const rang = Number(chemin.slice(1));
    return rang === 20_000 ? JSON.parse('{"__proto__":{"value":4},"constructor":false}') : `{t${rang + 1}}`;
  });
  assert.deepEqual(resultat, { resolue: true, valeur: JSON.parse('{"__proto__":{"value":4},"constructor":false}') });
  assert.equal(Object.prototype.hasOwnProperty.call(Object.prototype, 'value'), false);
});

test('une référence se reconnaît à la chaîne entière, jamais dans une phrase', () => {
  assert.equal(isTokenReference('{components.button.sizes.medium.gap}'), true);
  // Un avertissement cite des tokens : il ne devient pas une référence pour autant.
  assert.equal(isTokenReference('Icône « star » : taille {a.base} puis {a.lg}.'), false);
  // Un nom de style de texte reste une chaîne nue, hors de l'index.
  assert.equal(isTokenReference('heading.large'), false);
  // Un seul segment ne suffit pas : une référence désigne un chemin.
  assert.equal(isTokenReference('{sansPoint}'), false);
  // Ni espace ni accolade interne, sans quoi une phrase courte passerait.
  assert.equal(isTokenReference('{a.b c}'), false);
  assert.equal(isTokenReference('{a.{b}}'), false);
  assert.equal(isTokenReference(42), false);
  assert.equal(isTokenReference(undefined), false);
});

test('toRef et refPath sont exactement inverses, et refPath ne déballe rien d’autre', () => {
  const chemin = 'components.button.default.background';
  assert.equal(toRef(chemin), `{${chemin}}`);
  assert.equal(refPath(toRef(chemin)), chemin);
  // Ce qui n'est pas une référence traverse intact : sans cette clause,
  // « border} » deviendrait le dernier segment d'un token qui n'existe pas.
  assert.equal(refPath('heading.large'), 'heading.large');
  assert.equal(refPath('{sansPoint}'), '{sansPoint}');
});

test('T1 : une chaîne reçoit la même réponse de la référence complète, du texte et du chemin', () => {
  const attendu: [string, boolean, string | null][] = [
    ['{a b.c}', false, null],
    ['{a.b }', false, null],
    ['{$a.b}', true, '$a.b'],
    ['{a.`b}', true, 'a.`b'],
    ['{a.b$}', true, 'a.b$'],
    ['{marque}', false, 'marque'],
    ['{a.b}', true, 'a.b'],
  ];
  for (const [chaine, complete, chemin] of attendu) {
    assert.equal(isTokenReference(chaine), complete, chaine);
    assert.equal(referencesDansUnTexte().exec(chaine)?.[0] === chaine, complete, `${chaine} dans un texte`);
    assert.equal(cheminDeReference(chaine), chemin, `${chaine} comme chemin`);
  }
  assert.equal(REFERENCE_DE_PREMIER_NIVEAU.test('{marque}'), true);
  assert.equal(REFERENCE_DE_PREMIER_NIVEAU.test('{a.b}'), false);
});

test('T1 : dans un texte, `${a.b}` ouvre l’interpolation d’un gabarit et ne cite aucun token', () => {
  assert.deepEqual('un {a.b} puis `${c.d}` puis {e.f}'.match(referencesDansUnTexte()), ['{a.b}', '{e.f}']);
  const globale = referencesDansUnTexte();
  assert.equal(globale.global, true);
  assert.notEqual(globale, referencesDansUnTexte());
});
