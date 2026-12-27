/**
 * Les phrases du catalogue C7 à C94 que le kit rend au panneau d'UCM Architect sont comparées à un instantané relu.
 *
 * `fixtures/phrases-des-constats.json` est un instantané : chaque cas est un constat (et son groupe) avec le contexte du composant, et
 * `attendu` garde les phrases et leurs mentions après la relecture du lot P43, 7.2a. Une nouvelle phrase doit être relue avant de
 * changer cet instantané. Les cas viennent des
 * constats que les tests d'Architect fabriquaient, complétés pour chaque branche qu'ils ne jouaient pas.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { CODES_DES_CONSTATS, type Constat } from '../src/controles/index.js';
import { phraseDeConstat, phraseDInformation, type DetailDePhrase, type LieuDePhrase, type PhraseDeConstat } from '../src/controles/phrasesDesConstats.js';
import { aplatirLesMorceaux, type Morceau } from '../src/referentiel/carte.js';

interface Contexte { composant: string; variants: { id: string; nom: string }[]; layers: [string, string][]; liaisons?: never[] }
interface Attendu {
  phrase: string;
  morceaux?: unknown[];
  statut?: string | null;
  morceauxDuStatut?: unknown[];
  lieu?: unknown[];
  faits?: { libelle: string; texte?: string; lignes?: string[]; mesure?: unknown }[];
  modele?: unknown;
}
interface Cas { nom: string; type: 'carte' | 'information'; contexte: string; constat: Constat; groupe?: Constat[]; attendu: Attendu }
const instantane = JSON.parse(readFileSync(new URL('./fixtures/phrases-des-constats.json', import.meta.url), 'utf8')) as { contextes: Record<string, Contexte>; cas: Cas[] };

const contexteDe = (cas: Cas) => {
  const brut = instantane.contextes[cas.contexte];
  return { ...brut, layers: new Map(brut.layers) };
};

const mentionsDe = (morceaux: readonly Morceau[]): string[] =>
  morceaux.flatMap((m) => ('mention' in m ? [`${m.mention.sorte}:${m.mention.segments.map((s) => s.texte).join(' ')}`] : []));
const mentionsAttendues = (morceaux: unknown[] | undefined): string[] =>
  (morceaux ?? []).flatMap((m) => (typeof m === 'object' && m !== null && 'mention' in m ? [(m as { mention: string }).mention] : []));
const texte = (valeur: string | number | undefined): string | null => (typeof valeur === 'string' && valeur !== '' ? valeur : null);

/** Le statut d'avant : le geste, puis la conséquence après un point. « Recommandation » n'avait pas de geste. */
const statutDe = (p: PhraseDeConstat): string | null => {
  const geste = p.geste === undefined ? null : aplatirLesMorceaux(p.geste);
  const consequence = p.consequence === undefined ? null : aplatirLesMorceaux(p.consequence);
  return geste !== null && consequence !== null ? `${geste}. ${consequence}` : geste ?? consequence;
};

/** Les mots que le lieu de la phrase fixe, en texte ; les lieux calculés depuis le constat n'en portent que dans `apres`. */
const motsDuLieu = (lieu: LieuDePhrase): string[] =>
  lieu.sorte === 'texte' ? lieu.morceaux.map((m) => ('texte' in m ? m.texte : 'mention' in m ? `${m.mention.sorte}:${m.mention.segments.map((s) => s.texte).join(' ')}` : m.emphase)) : [...(lieu.apres ?? [])];

const cartes = instantane.cas.filter((cas) => cas.type === 'carte');
const informations = instantane.cas.filter((cas) => cas.type === 'information');

test(`les ${instantane.cas.length} cas rendent des phrases sans les mots refusés par le designer`, () => {
  assert.ok(instantane.cas.length >= 456);
  const refus = instantane.cas.flatMap((cas) => {
    const contexte = contexteDe(cas);
    const phrase = cas.type === 'carte' ? phraseDeConstat(cas.constat, contexte, cas.groupe ?? [cas.constat]) : phraseDInformation(cas.constat, contexte);
    if (phrase === null) return [];
    const { quoi, consequence, geste }: Pick<PhraseDeConstat, 'quoi' | 'consequence' | 'geste'> = phrase;
    const parties = [quoi, consequence ?? [], geste ?? []];
    const rendu = parties.map(aplatirLesMorceaux).join(' ');
    return /\battend\b|peinture|mélange|Cette variante est/iu.test(rendu) ? [`${cas.nom} : ${rendu}`] : [];
  });
  assert.equal(refus.length, 0, `${refus.length} cas contiennent un mot refusé\n${refus.join('\n')}`);
});

test('C32 groupé garde chaque forme à remplacer et chaque nom proposé', () => {
  const cas = instantane.cas.find(({ nom }) => nom === 'forme tolérée locale (C32)')!;
  const autre: Constat = { ...cas.constat, id: 'C32:autre-forme', faits: {
    token: 'Button/Colors/background', motif: 'forme-a-remplacer', segment: 'Colors', terme: 'color', nomPropose: 'Button/Color/background',
  } };
  const phrase = phraseDeConstat(cas.constat, contexteDe(cas), [cas.constat, autre]);
  assert.ok(phrase);
  const quoi = aplatirLesMorceaux(phrase.quoi);
  assert.ok(quoi.includes('`border-width`'));
  assert.ok(quoi.includes('`Colors`'));
  assert.ok(quoi.includes('`stroke-weight`'));
  assert.ok(quoi.includes('`color`'));
  assert.ok(!quoi.includes('lié à aucun'));
  const geste = aplatirLesMorceaux(phrase.geste ?? []);
  assert.ok(geste.includes('`Button/Size/stroke-weight`'));
  assert.ok(geste.includes('`Button/Color/background`'));
});

test('l’instantané couvre des cartes et des informations', () => {
  assert.ok(cartes.length > 300, `${cartes.length} cartes`);
  assert.ok(informations.length > 60, `${informations.length} informations`);
});

for (const cas of cartes) {
  test(`phrase du kit, carte : ${cas.nom}`, () => {
    const contexte = contexteDe(cas);
    const phrase = phraseDeConstat(cas.constat, contexte, cas.groupe ?? [cas.constat]);
    if (phrase === null) {
      // Sans phrase précise, le plugin garde le titre du moteur de l'exporteur, le titre d'une question ou la phrase générique.
      const { faits } = cas.constat;
      assert.ok(texte(faits.titre) !== null || texte(faits.message) !== null || cas.constat.question !== undefined || cas.attendu.phrase === `Constat ${cas.constat.code}.`, cas.attendu.phrase);
      assert.ok(texte(faits.titre) === null || cas.attendu.phrase === faits.titre);
      return;
    }
    assert.equal(aplatirLesMorceaux(phrase.quoi), cas.attendu.phrase, 'quoi');
    assert.deepEqual(mentionsDe(phrase.quoi), mentionsAttendues(cas.attendu.morceaux), 'mentions du quoi');
    assert.equal(statutDe(phrase), cas.attendu.statut ?? null, 'statut');
    assert.deepEqual([...mentionsDe(phrase.geste ?? []), ...mentionsDe(phrase.consequence ?? [])], mentionsAttendues(cas.attendu.morceauxDuStatut), 'mentions du geste');
    for (const mot of motsDuLieu(phrase.lieu)) assert.ok(JSON.stringify(cas.attendu.lieu ?? []).includes(JSON.stringify(mot).slice(1, -1)), `lieu : ${mot}`);
    if (phrase.lieu.sorte === 'texte') assert.equal(phrase.lieu.morceaux.length === 0, (cas.attendu.lieu ?? []).length === 0, 'lieu fixe vide');
    // La paire de tokens n'existait pas dans l'instantané : `tests/paireDesConstats.test.ts` la garde.
    const details = phrase.details.filter((detail): detail is Exclude<DetailDePhrase, { sorte: 'paire' }> => detail.sorte !== 'paire').map((detail) => {
      if (detail.sorte === 'mesure') return { mesure: { rapport: detail.rapport, seuil: detail.seuil, modes: detail.modes, echantillon: detail.echantillon } };
      if (detail.sorte === 'autres-modes-sous-le-seuil') return { texte: detail.texte };
      return { lignes: detail.lignes };
    });
    assert.deepEqual(details, (cas.attendu.faits ?? []).map(({ libelle: _libelle, ...reste }) => reste), 'détails');
    assert.deepEqual(phrase.modele ?? null, cas.attendu.modele ?? null, 'modèle');
  });
}

for (const cas of informations) {
  test(`phrase du kit, information : ${cas.nom}`, () => {
    const information = phraseDInformation(cas.constat, contexteDe(cas));
    assert.equal(aplatirLesMorceaux(information.quoi), cas.attendu.phrase);
    assert.deepEqual(mentionsDe(information.quoi), mentionsAttendues(cas.attendu.morceaux), 'mentions');
    if (information.lieu.sorte === 'texte') assert.equal(information.lieu.morceaux.length === 0, (cas.attendu.lieu ?? []).length === 0, 'lieu fixe vide');
  });
}

test('le kit rend une phrase pour les codes que l’instantané couvre, et l’instantané couvre chaque code qui en a une', () => {
  const codes = new Set(CODES_DES_CONSTATS.map(({ code }) => code));
  const rendus = new Set<string>();
  for (const cas of instantane.cas) {
    const contexte = contexteDe(cas);
    const rendu = cas.type === 'carte' ? phraseDeConstat(cas.constat, contexte, cas.groupe ?? [cas.constat]) !== null : true;
    if (rendu) rendus.add(cas.constat.code);
  }
  for (const code of rendus) assert.ok(codes.has(code as never), `${code} n’est pas au catalogue`);
  // Chaque code que `phraseDeConstat` ou `phraseDInformation` traite par son code est dans l'instantané.
  const attendus = [
    'C7', 'C8', 'C9', 'C10', 'C15', 'C16', 'C17', 'C18', 'C19', 'C20', 'C21', 'C22', 'C24', 'C25', 'C29', 'C31', 'C32', 'C33', 'C42', 'C43', 'C45',
    'C49', 'C50', 'C51', 'C52', 'C53', 'C59', 'C60', 'C63', 'C64', 'C65', 'C66', 'C67', 'C80', 'C81', 'C83', 'C84', 'C85', 'C86', 'C87', 'C88',
    'C89', 'C90', 'C91', 'C92', 'C93', 'C94',
  ];
  for (const code of attendus) assert.ok(rendus.has(code), `${code} n’est pas dans l’instantané`);
});

for (const [champ, libelle] of [
  ['fontStyle', 'font style'],
  ['paragraphSpacing', 'paragraph spacing'],
  ['paragraphIndent', 'paragraph indent'],
] as const) {
  test(`C65 nomme ${champ} sans identifiant API dans la phrase`, () => {
    const phrase = phraseDeConstat({
      id: `C65:${champ}`, code: 'C65', type: 'verifier', famille: 'typographie',
      variants: ['v1'], layers: ['l1'],
      faits: { champ, motif: 'sans-liaison-comme-les-autres' },
    }, {
      composant: 'Bouton', variants: [{ id: 'v1', nom: 'State=Default' }],
      layers: new Map([['l1', 'label']]),
    });
    assert.ok(phrase);
    assert.equal(aplatirLesMorceaux(phrase.quoi),
      `Le ${libelle} du layer label n’a pas de variable, contrairement aux autres variantes.`);
  });
}
