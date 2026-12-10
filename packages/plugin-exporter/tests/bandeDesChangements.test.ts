/**
 * La bande des changements du mode Tokens (6.2), pilotée par les messages réels du sandbox : `contenu-construit`, puis `changements`.
 * Les tests de la fin comparent les valeurs visuelles de la maquette (section 3) aux règles de `styles.css`, et vérifient qu'aucune
 * donnée de la maquette n'est écrite dans `src/ui`.
 */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import { comme, textes } from '../../plugin-socle/tests/aides/domDeTest';
import type { ChangementsDuContenu } from '../src/tokens/baseDesChangements';
import { rapprocherLeChoix } from '../src/tokens/choix';
import type { ChangementDeToken, FeuilleAplatie } from '../src/tokens/changements';
import type { ReleveDesCollections } from '../src/tokens/collections';
import { LIGNES_PAR_COLLECTION, abregerUnMode, nombreDeChangements, rangerLesChangements } from '../src/ui/components/BandeDesChangements';
import { TEXTES } from '../src/ui/textes';
import { monter } from './aides/interfaceMontee';

const releve: ReleveDesCollections = {
  collections: ['primitives', 'theme', 'components'].map((nom, i) => ({
    id: nom, key: nom, nom, prefixe: nom, nombreDeVariables: (i + 1) * 10,
    modes: [{ modeId: 'base', name: 'Light' }], modeParDefaut: 'base', extensions: [], dossiers: [],
  })), libraries: [], constats: [],
};
const contenuConstruit = { type: 'contenu-construit', contenu: '{}', empreinte: 'aaaabbbb', verdict: { jumeau: null, refus: null }, depot: 'lu', erreur: null, warnings: [], bloquants: [] };

function ouvrir() {
  const t = monter();
  t.recevoir(t.reglages(true));
  t.recevoir({ type: 'collections', releve });
  t.recevoir({ type: 'choix', etat: rapprocherLeChoix(releve, null), source: 'poste', nonLu: false });
  t.recevoir(contenuConstruit);
  return t;
}
const section = (t: ReturnType<typeof ouvrir>) => comme(t.vue('tokens').querySelector('.chg-section'));
const lignes = (t: ReturnType<typeof ouvrir>) => t.vue('tokens').querySelectorAll('.chg-rang');
const puce = (t: ReturnType<typeof ouvrir>, libelle: string) => comme(t.vue('tokens').querySelectorAll('.puce-element').find((candidat) => candidat.textContent.startsWith(libelle)));
const bande = (t: ReturnType<typeof ouvrir>) => comme(t.vue('tokens').querySelector('.chg-section .bande-element'));

/** Des feuilles inventées, sans rapport avec celles de la maquette. */
const feuille = (p: string, v = 'aaaa1111', reste: Partial<FeuilleAplatie> = {}): FeuilleAplatie => ({ p, t: 'number', v: { '': v }, ...reste });
const modifiee = (p: string, avant = '24', apres = '32', mode = ''): ChangementDeToken => ({
  nature: 'modifiee', avant: { ...feuille(p, 'aaaa1111', { a: { [mode]: avant } }), v: { [mode]: 'aaaa1111' } },
  apres: { ...feuille(p, 'bbbb2222', { a: { [mode]: apres } }), v: { [mode]: 'bbbb2222' } }, modifiee: true, ...(mode === '' ? {} : { mode }),
});
const nouvelle = (p: string, texte = '2'): ChangementDeToken => ({ nature: 'nouvelle', apres: feuille(p, 'cccc3333', { a: { '': texte } }) });
const retiree = (p: string, texte = '12'): ChangementDeToken => ({ nature: 'retiree', avant: feuille(p, 'dddd4444', { a: { '': texte } }) });
const changements = (reste: Partial<ChangementsDuContenu>): ChangementsDuContenu => ({
  source: 'demande', historiqueNonLu: false, posteTropGrand: false, identique: false, rienAPublier: false, entrees: [], ...reste,
});
const envoyer = (t: ReturnType<typeof ouvrir>, reste: Partial<ChangementsDuContenu>) => t.recevoir({ type: 'changements', changements: changements(reste) });
const deplier = (t: ReturnType<typeof ouvrir>) => bande(t).clic();

for (const nature of ['retiree', 'renommee'] as const) {
  test(`6.6 un token ${nature} cité porte le contrat et le nouveau chemin au survol`, () => {
    const t = ouvrir();
    const entree: ChangementDeToken = nature === 'retiree' ? retiree('theme.ancien')
      : { nature, avant: feuille('theme.ancien'), apres: feuille('theme.nouveau') };
    envoyer(t, { entrees: [entree], contrats: { etat: 'lu', parToken: { 'theme.ancien': ['composants/Cadran.contract.json'] } } });
    deplier(t);
    const icone = comme(lignes(t)[0].querySelector('[data-contrats]'));
    assert.equal(icone.getAttribute('aria-label'), 'À vérifier');
    assert.match(icone.title, /composants\/Cadran.contract.json/);
    if (nature === 'renommee') assert.match(icone.title, /theme.nouveau/);
  });
}
test('6.6 un token sans contrat cité n’a aucune icône', () => {
  const t = ouvrir();
  envoyer(t, { entrees: [retiree('theme.ancien')], contrats: { etat: 'lu', parToken: {} } });
  deplier(t);
  assert.equal(lignes(t)[0].querySelector('[data-contrats]'), null);
});
for (const cause of ['plafond', 'forge'] as const) {
  test(`6.6 la recherche arrêtée (${cause}) laisse Publier actif`, () => {
    const t = ouvrir();
    envoyer(t, { entrees: [retiree('theme.ancien')], contrats: { etat: 'arretee', cause } });
    assert.match(section(t).textContent, cause === 'plafond' ? /200/ : /recherche|recherch/i);
    deplier(t);
    assert.equal(lignes(t)[0].querySelector('[data-contrats]'), null);
    assert.equal(comme(t.app.querySelector('.pied-publication .btn-primary')).disabled, false);
  });
}

test('sans publication précédente, aucune bande ne se dessine', () => {
  const t = ouvrir();
  envoyer(t, { source: 'aucune' });
  assert.equal(section(t).childElementCount, 0);
  assert.equal(t.vue('tokens').querySelectorAll('.bande-element').length, 0);
});

test('un message `changements` à `null` efface la bande', () => {
  const t = ouvrir();
  envoyer(t, { entrees: [modifiee('theme.jauge')] });
  assert.equal(t.vue('tokens').querySelectorAll('.bande-element').length, 1);
  t.recevoir({ type: 'changements', changements: null });
  assert.equal(section(t).childElementCount, 0);
});

for (const source of ['demande', 'base', 'historique', 'poste'] as const) {
  test(`la source « ${source} » dessine la bande repliée avec le nombre total, et son nom au survol`, () => {
    const t = ouvrir();
    envoyer(t, { source, entrees: [modifiee('theme.jauge'), nouvelle('theme.ombre'), { nature: 'collection-exclue', prefixe: 'brands', nombre: 44 }] });
    const bandeDessinee = bande(t);
    assert.equal(bandeDessinee.getAttribute('aria-expanded'), 'false');
    assert.equal(comme(bandeDessinee.querySelector('.nombre')).textContent, '46');
    assert.equal(comme(bandeDessinee.querySelector('.titre')).textContent, TEXTES.changements.titre);
    assert.equal(bandeDessinee.title, TEXTES.changements.source[source]);
    assert.equal(t.vue('tokens').querySelectorAll('.chg-liste').length, 0);
    // La bande nomme sa source en clair seulement pour l'historique et le poste.
    assert.equal(t.vue('tokens').querySelectorAll('.chg-source').length, source === 'historique' || source === 'poste' ? 1 : 0);
  });
}

test('la bande n’écrit pas la date de la dernière publication (M9)', () => {
  const t = ouvrir();
  envoyer(t, { source: 'historique', entrees: [modifiee('theme.jauge')] });
  deplier(t);
  assert.doesNotMatch(section(t).textContent, /\d{4}|il y a|publié le/);
});

for (const [source, texte, rienAPublier] of [
  ['demande', TEXTES.changements.aucun, true],
  ['base', TEXTES.changements.aucun, true],
  ['poste', TEXTES.changements.identique.poste, false],
  ['historique', TEXTES.changements.identique.historique, false],
] as const) {
  test(`sans changement, la bande tenue verte dit « ${source} » (M16)`, () => {
    const t = ouvrir();
    envoyer(t, { source, identique: true, rienAPublier });
    const tenue = comme(t.vue('tokens').querySelector('.chg-section .bande-element.tenue'));
    assert.equal(comme(tenue.querySelector('.titre')).textContent, texte);
    assert.equal(tenue.querySelectorAll('button').length, 0);
    assert.equal(t.vue('tokens').querySelectorAll('.puce-element').length, 0);
  });
}

test('la bande dépliée montre cinq puces avec leur compte, puis une ligne par entrée', () => {
  const t = ouvrir();
  envoyer(t, { entrees: [modifiee('theme.jauge'), modifiee('theme.cadran'), nouvelle('theme.ombre'), retiree('components.vieux'),
    { nature: 'renommee', avant: feuille('theme.ancien', 'eeee5555'), apres: feuille('theme.nouveau', 'eeee5555') },
    { nature: 'collection-exclue', prefixe: 'brands', nombre: 44 }] });
  deplier(t);
  assert.equal(bande(t).getAttribute('aria-expanded'), 'true');
  const puces = t.vue('tokens').querySelectorAll('.puce-element');
  assert.deepEqual(puces.map((p) => p.textContent), ['Tout49', 'Modifiées2', 'Renommées1', 'Nouvelles1', 'Retirées45']);
  assert.deepEqual(puces.map((p) => p.getAttribute('aria-pressed')), ['true', 'false', 'false', 'false', 'false']);
  assert.equal(lignes(t).length, 6);
});

test('une collection ordonne ses lignes par chemin, et les collections suivent l’ordre des cartes (Q10)', () => {
  const t = ouvrir();
  const etat = rapprocherLeChoix(releve, null);
  const ordre = ['theme', 'primitives', 'components'];
  t.recevoir({ type: 'choix', etat: { ...etat, collections: ordre.map((nom) => etat.collections.find((carte) => carte.nom === nom)!) }, source: 'poste', nonLu: false });
  envoyer(t, { entrees: [modifiee('components.zeta'), modifiee('theme.beta'), modifiee('primitives.zz'), modifiee('theme.alpha'), modifiee('components.alpha'),
    modifiee('inconnue.chose')] });
  deplier(t);
  const ordreDesCartes = t.vue('tokens').querySelectorAll('.tokens-collections .carte').map((carte) => ['primitives', 'theme', 'components'].find((nom) => carte.textContent.includes(nom)));
  const nombres: Record<string, number> = { primitives: 1, theme: 2, components: 2 };
  const premiers: Record<string, string[]> = { primitives: ['zz'], theme: ['alpha', 'beta'], components: ['alpha', 'zeta'] };
  assert.deepEqual(textes(t.vue('tokens').querySelectorAll('.chg-collection')), [...ordreDesCartes.map((nom) => `${nom} · ${nombres[nom!]}`), 'inconnue · 1']);
  assert.deepEqual(lignes(t).map((ligne) => comme(ligne.querySelector('.ch')).textContent), [...ordreDesCartes.flatMap((nom) => premiers[nom!]), 'chose']);
  assert.deepEqual(ordreDesCartes, ['theme', 'primitives', 'components'], 'l’ordre des cartes, pas l’ordre alphabétique');
});

test('le rangement du moteur d’affichage est pur : cartes, puis collections sans carte, puis collections décochées', () => {
  const sortie = rangerLesChangements([retiree('b.x'), { nature: 'collection-exclue', prefixe: 'a', nombre: 3 }, modifiee('theme.y'), modifiee('a.z')],
    [{ prefixe: 'theme', nom: 'Thème' }]);
  assert.deepEqual(sortie.groupes.map(({ nom, lignes }) => [nom, lignes.length]), [['Thème', 1], ['a', 1], ['b', 1]]);
  assert.equal(sortie.decochees.length, 1);
  assert.equal(nombreDeChangements([{ nature: 'collection-exclue', prefixe: 'a', nombre: 3 }, modifiee('a.z')], 'retiree'), 3);
});

test('au-delà de cinq lignes, une collection se replie sur un lien qui compte les autres', () => {
  const t = ouvrir();
  const sept = Array.from({ length: 7 }, (_, rang) => modifiee(`theme.v${rang}`));
  envoyer(t, { entrees: [...sept, ...Array.from({ length: LIGNES_PAR_COLLECTION }, (_, rang) => modifiee(`components.c${rang}`))] });
  deplier(t);
  assert.equal(LIGNES_PAR_COLLECTION, 5);
  assert.equal(lignes(t).length, 5 + 5, 'cinq lignes de theme, les cinq de components');
  const lien = comme(t.vue('tokens').querySelector('.chg-liste .btn-texte'));
  assert.equal(lien.textContent, TEXTES.changements.autres(2));
  assert.equal(t.vue('tokens').querySelectorAll('.chg-liste .btn-texte').length, 1, 'cinq lignes exactement ne se replient pas');
  lien.clic();
  assert.equal(lignes(t).length, 7 + 5);
  const replier = comme(t.vue('tokens').querySelector('.chg-liste .btn-texte'));
  assert.equal(replier.textContent, TEXTES.changements.replier);
  replier.clic();
  assert.equal(lignes(t).length, 5 + 5);
});

test('chaque filtre garde les lignes de sa nature, et une collection décochée compte comme retirée', () => {
  const t = ouvrir();
  envoyer(t, { entrees: [modifiee('theme.a'), modifiee('theme.b'), nouvelle('theme.c'), retiree('theme.d'),
    { nature: 'renommee', avant: feuille('theme.e', 'eeee5555'), apres: feuille('theme.f', 'eeee5555') },
    { nature: 'collection-exclue', prefixe: 'brands', nombre: 44 }] });
  deplier(t);
  const attendus: Record<string, number> = { Modifiées: 2, Renommées: 1, Nouvelles: 1, Retirées: 2, Tout: 6 };
  for (const [libelle, nombre] of Object.entries(attendus)) {
    puce(t, libelle).clic();
    assert.equal(lignes(t).length, nombre, libelle);
    assert.equal(puce(t, libelle).getAttribute('aria-pressed'), 'true', libelle);
  }
  puce(t, 'Retirées').clic();
  assert.deepEqual(lignes(t).map((ligne) => ligne.getAttribute('data-nature')), ['retiree', 'retiree']);
  assert.match(lignes(t)[1].textContent, new RegExp(`brands.*${TEXTES.changements.collectionDecochee(44)}`));
});

test('la bande garde sa forme et son filtre quand un nouveau message arrive', () => {
  const t = ouvrir();
  envoyer(t, { entrees: [modifiee('theme.a'), nouvelle('theme.b')] });
  deplier(t);
  puce(t, 'Nouvelles').clic();
  envoyer(t, { entrees: [modifiee('theme.a'), nouvelle('theme.b'), nouvelle('theme.c')] });
  assert.equal(bande(t).getAttribute('aria-expanded'), 'true');
  assert.equal(lignes(t).length, 2);
  envoyer(t, { entrees: [modifiee('theme.a')] });
  assert.equal(puce(t, 'Tout').getAttribute('aria-pressed'), 'true', 'un filtre sans ligne revient à Tout');
});

test('chaque nature écrit son signe et ses classes, une variable renommée sa paire barrée puis verte', () => {
  const t = ouvrir();
  envoyer(t, { entrees: [modifiee('theme.a'), nouvelle('theme.b'), retiree('theme.c'),
    { nature: 'renommee', avant: feuille('theme.groupe.ancien', 'eeee5555'), apres: feuille('theme.groupe.nouveau', 'eeee5555') }] });
  deplier(t);
  const par = (nature: string) => comme(lignes(t).find((ligne) => ligne.getAttribute('data-nature') === nature));
  assert.equal(comme(par('modifiee').querySelector('.chg-signe')).textContent, '•');
  assert.equal(comme(par('nouvelle').querySelector('.chg-signe')).textContent, '+');
  assert.ok(par('nouvelle').classes.has('chg-nouveau'));
  assert.equal(comme(par('nouvelle').querySelector('.seg-nouveau')).textContent, 'b');
  assert.equal(comme(par('retiree').querySelector('.chg-signe')).textContent, '−');
  assert.ok(par('retiree').classes.has('chg-retire'));
  assert.equal(comme(par('retiree').querySelector('.seg-ancien')).textContent, 'c');
  const renomee = par('renommee');
  assert.equal(comme(renomee.querySelector('.chg-signe')).textContent, '→');
  assert.equal(comme(renomee.querySelector('.ch')).textContent, 'groupe/ancien → nouveau');
  assert.equal(comme(renomee.querySelector('.seg-ancien')).textContent, 'ancien');
  assert.equal(comme(renomee.querySelector('.seg-nouveau')).textContent, 'nouveau');
  assert.equal(renomee.querySelectorAll('.chg-val > *').length, 0, 'sa valeur paraît seulement si elle change aussi');
});

test('une couleur se lit en deux pastilles, la valeur exacte au survol ; un alias en jeton avec sa pastille', () => {
  const t = ouvrir();
  const couleur = (p: string, avant: string, apres: string): ChangementDeToken => ({
    nature: 'modifiee', modifiee: true,
    avant: { ...feuille(p, 'aaaa1111', { t: 'color', h: { '': avant } }) }, apres: { ...feuille(p, 'bbbb2222', { t: 'color', h: { '': apres } }) },
  });
  const alias = (p: string): ChangementDeToken => ({
    nature: 'modifiee', modifiee: true,
    avant: feuille(p, 'aaaa1111', { t: 'color', h: { '': '#112233FF' }, a: { '': '@gris.500' } }),
    apres: feuille(p, 'bbbb2222', { t: 'color', h: { '': '#445566FF' }, a: { '': '@ardoise.500' } }),
  });
  envoyer(t, { entrees: [couleur('theme.a', '#112233FF', '#44556680'), alias('theme.b')] });
  deplier(t);
  const [directe, aliasee] = lignes(t);
  const pastilles = directe.querySelectorAll('.puce-couleur');
  assert.deepEqual(pastilles.map((p) => p.style.background), ['#112233FF', '#44556680']);
  assert.deepEqual(pastilles.map((p) => p.title), ['#112233', '#44556680']);
  assert.equal(directe.querySelectorAll('.chg-val .fleche').length, 1);
  assert.equal(directe.querySelectorAll('.chg-val .avant .puce-couleur').length, 1, 'l’ancienne pastille est dans le segment estompé');
  const jetons = aliasee.querySelectorAll('.chg-val .jeton');
  assert.deepEqual(jetons.map((j) => j.textContent), ['gris/500', 'ardoise/500']);
  assert.ok(jetons.every((j) => j.querySelectorAll('.puce-couleur').length === 1));
});

test('une valeur simple se lit en texte, et un mode seul se nomme en abrégé avec son nom entier au survol', () => {
  const t = ouvrir();
  envoyer(t, { entrees: [modifiee('theme.a', '24', '32', 'desktop')] });
  deplier(t);
  const [ligne] = lignes(t);
  assert.deepEqual(textes(ligne.querySelectorAll('.chg-val > *')).filter(Boolean), ['24', '→', '32']);
  const mode = comme(ligne.querySelector('.chg-mode'));
  assert.equal(mode.textContent, 'desk.');
  assert.equal(mode.title, TEXTES.changements.modeSeulement('desktop'));
  assert.equal(abregerUnMode('dark'), 'dark');
  assert.equal(abregerUnMode('light'), 'light');
});

test('un aplati rangé avant 6.2, sans lecture des valeurs, laisse la cellule de valeur vide sans la casser', () => {
  const t = ouvrir();
  envoyer(t, { source: 'poste', entrees: [{ nature: 'modifiee', modifiee: true, avant: feuille('theme.a'), apres: feuille('theme.a', 'bbbb2222') }] });
  deplier(t);
  assert.equal(lignes(t).length, 1);
  assert.equal(lignes(t)[0].querySelectorAll('.chg-val > *').length, 0);
});

test('historique non lu : la bande le dit en tête, propose Actualiser, et le clic envoie la demande d’actualisation', () => {
  const t = ouvrir();
  envoyer(t, { source: 'historique-non-lu', historiqueNonLu: true });
  assert.equal(t.vue('tokens').querySelectorAll('.bande-element').length, 0, 'aucun changement compté sans aplati');
  const alerte = comme(section(t).querySelector('.alerte'));
  assert.equal(comme(alerte.querySelector('.alerte-titre')).textContent, TEXTES.changements.historiqueNonLu);
  const actualiser = comme(alerte.querySelector('button'));
  assert.equal(actualiser.textContent, TEXTES.enTete.actualiser);
  const avant = t.envois.length;
  actualiser.clic();
  assert.deepEqual(t.envois.slice(avant), [{ type: 'actualiser' }]);
});

test('historique non lu comparé à l’aplati du poste : la mention passe avant la bande, qui nomme le poste', () => {
  const t = ouvrir();
  envoyer(t, { source: 'poste', historiqueNonLu: true, entrees: [modifiee('theme.a')] });
  const enfants = section(t).children;
  assert.ok(enfants[0].classes.has('alerte'));
  assert.ok(enfants[1].classes.has('bande-element'));
  assert.equal(comme(section(t).querySelector('.chg-source')).textContent, TEXTES.changements.source.poste);
});

test('un dernier envoi du poste trop gros pour être gardé : la bande dit qu’aucune comparaison n’est possible à partir de lui', () => {
  const t = ouvrir();
  envoyer(t, { source: 'aucune', posteTropGrand: true });
  assert.equal(comme(section(t).querySelector('.alerte-titre')).textContent, TEXTES.changements.posteTropGrand);
  assert.equal(t.vue('tokens').querySelectorAll('.bande-element').length, 0);
  envoyer(t, { source: 'historique', posteTropGrand: true, entrees: [modifiee('theme.a')] });
  assert.equal(section(t).querySelectorAll('.alerte').length, 1);
  assert.equal(section(t).querySelectorAll('.bande-element').length, 1);
});

const alertes = (t: ReturnType<typeof ouvrir>) => t.vue('tokens').querySelectorAll('.tokens-alertes .alerte');

test('les avertissements non bloquants de l’export s’affichent à vérifier après une construction', () => {
  const t = ouvrir();
  assert.equal(alertes(t).length, 0);
  const phrase = 'Fichier « Inventé » : aucun profil de couleur n’est choisi. Choisissez-en un, puis réexportez.';
  t.recevoir({ ...contenuConstruit, warnings: [phrase] });
  assert.equal(alertes(t).length, 1);
  assert.ok(alertes(t)[0].classes.has('ton-verifier'));
  assert.equal(alertes(t)[0].textContent, phrase);
  t.recevoir({ ...contenuConstruit, warnings: [phrase] });
  assert.equal(alertes(t).length, 1, 'le même message ne double pas l’alerte');
  t.recevoir({ ...contenuConstruit, warnings: [] });
  assert.equal(alertes(t).length, 0);
});

test('un clic sur une case de collection garde la bande affichée jusqu’au message du nouveau choix', () => {
  const t = ouvrir();
  envoyer(t, { entrees: [modifiee('theme.a')] });
  deplier(t);
  const avant = t.envois.length;
  comme(t.vue('tokens').querySelector('.carte .case')).clic();
  assert.equal(t.envois.slice(avant).some(({ type }) => type === 'choix'), true, 'le clic a bien envoyé le choix');
  assert.equal(lignes(t).length, 1);
});

/** Chaque état de galerie de la bande se rejoue sur l'interface réelle, et dessine ce que son titre annonce. */
{
  type Etape = { message?: Record<string, unknown> & { type: string }; clic?: string };
  const { ETATS } = createRequire(import.meta.url)('../galerie/etats.cjs') as { ETATS: { id: string; atteinte?: Etape[] }[] };
  const attendus: Record<string, { lignes?: number; bande?: 'repliee' | 'depliee' | 'tenue' | 'aucune'; alertes?: number; liens?: number }> = {
    'tokens-changements-demande': { bande: 'repliee', lignes: 0 },
    'tokens-changements-contrats-cites': { bande: 'depliee', lignes: 2 },
    'tokens-changements-contrats-plafond': { bande: 'depliee', lignes: 9, alertes: 1 },
    'tokens-changements-contrats-forge': { bande: 'depliee', lignes: 9, alertes: 1 },
    'tokens-changements-depliee': { bande: 'depliee', lignes: 5 + 3 + 1 },
    'tokens-changements-modifiees': { bande: 'depliee', lignes: 4 },
    'tokens-changements-renommees': { bande: 'depliee', lignes: 1 },
    'tokens-changements-nouvelles': { bande: 'depliee', lignes: 2 },
    'tokens-changements-retirees': { bande: 'depliee', lignes: 2 },
    'tokens-changements-replie': { bande: 'depliee', lignes: 5, liens: 1 },
    'tokens-changements-replie-deplie': { bande: 'depliee', lignes: 8, liens: 1 },
    'tokens-changements-rien-a-publier': { bande: 'tenue' },
    'tokens-changements-historique': { bande: 'tenue' },
    'tokens-changements-poste-identique': { bande: 'tenue' },
    'tokens-changements-historique-liste': { bande: 'depliee', lignes: 9 },
    'tokens-changements-poste': { bande: 'depliee', lignes: 9 },
    'tokens-changements-historique-non-lu-poste': { bande: 'depliee', lignes: 9, alertes: 1 },
    'tokens-changements-historique-non-lu': { bande: 'aucune', alertes: 1 },
    'tokens-changements-poste-trop-grand': { bande: 'aucune', alertes: 1 },
    'tokens-changements-aucune': { bande: 'aucune', alertes: 0 },
    'tokens-avertissements': { bande: 'repliee' },
  };
  for (const [id, attendu] of Object.entries(attendus)) {
    test(`l’état de galerie « ${id} » dessine ce qu’il annonce`, () => {
      const etat = ETATS.find((candidat) => candidat.id === id);
      assert.ok(etat?.atteinte, `${id} n'existe pas`);
      const t = monter();
      for (const etape of etat.atteinte) {
        if (etape.message) t.recevoir(etape.message);
        if (etape.clic) {
          // Le DOM de test ne reflète pas `dataset` en attribut : une puce se retrouve par son identifiant.
          const puceVisee = /^\.chg-liste \.puce-element\[data-element="(\w+)"\]$/.exec(etape.clic)?.[1];
          const cible = puceVisee === undefined ? t.app.querySelector(etape.clic)
            : t.app.querySelectorAll('.chg-liste .puce-element').find((candidat) => candidat.dataset.element === puceVisee) ?? null;
          comme(cible ?? assert.fail(`${id} : ${etape.clic} introuvable`)).clic();
        }
      }
      const vue = t.vue('tokens');
      assert.equal(vue.querySelectorAll('.chg-section .alerte').length, attendu.alertes ?? 0, 'alertes de la bande');
      if (id === 'tokens-avertissements') assert.equal(vue.querySelectorAll('.tokens-alertes .alerte.ton-verifier').length, 1);
      if (id === 'tokens-changements-contrats-cites') {
        const icones = vue.querySelectorAll('[data-contrats]');
        assert.equal(icones.length, 2);
        assert.ok(icones.every((icone) => icone.title.includes('composants/Cadran.contract.json')));
        assert.ok(icones.some((icone) => icone.title.includes('theme.bordure.base')));
      }
      if (attendu.bande === 'aucune') assert.equal(vue.querySelectorAll('.chg-section .bande-element').length, 0);
      if (attendu.bande === 'tenue') assert.equal(vue.querySelectorAll('.chg-section .bande-element.tenue').length, 1);
      if (attendu.bande === 'repliee' || attendu.bande === 'depliee') {
        assert.equal(bandeDe(vue).getAttribute('aria-expanded'), String(attendu.bande === 'depliee'));
      }
      if (attendu.lignes !== undefined) assert.equal(vue.querySelectorAll('.chg-rang').length, attendu.lignes);
      if (attendu.liens !== undefined) assert.equal(vue.querySelectorAll('.chg-liste .btn-texte').length, attendu.liens);
    });
  }
  test('la galerie porte un état par écran de la section 3, et aucun état de changements sans test', () => {
    const ids = ETATS.map(({ id }) => id).filter((id) => id.startsWith('tokens-changements-') || id === 'tokens-avertissements');
    assert.deepEqual(ids.sort(), Object.keys(attendus).sort());
  });
}
const bandeDe = (vue: ReturnType<typeof comme>) => comme(vue.querySelector('.chg-section .bande-element'));

/**
 * Les valeurs visuelles de la section 3 de la maquette, et la règle de `styles.css` qui les porte. `m` : la déclaration dans la maquette ;
 * `p` : sa déclaration dans le plugin. Elles diffèrent seulement là où la brique du socle remplace une classe de la maquette.
 */
type Declaration = readonly [selecteur: string, propriete: string, valeur: string];
const meme = (selecteur: string, propriete: string, valeur: string): { m: Declaration; p: Declaration } => ({ m: [selecteur, propriete, valeur], p: [selecteur, propriete, valeur] });
const VALEURS_DE_LA_MAQUETTE: readonly { m: Declaration; p: Declaration }[] = [
  meme('.chg-liste', 'display', 'grid'),
  meme('.chg-liste', 'padding', '4px 2px 0'),
  meme('.chg-liste .sommaire-elements', 'flex-wrap', 'nowrap'),
  meme('.chg-liste .sommaire-elements', 'gap', '3px'),
  meme('.chg-liste .sommaire-elements', 'margin', '0 0 6px'),
  meme('.chg-liste .puce-element', 'gap', '4px'),
  meme('.chg-liste .puce-element', 'height', '22px'),
  meme('.chg-liste .puce-element', 'padding', '0 6px'),
  meme('.chg-liste .puce-element', 'font-size', '11px'),
  meme('.chg-liste .puce-element', 'white-space', 'nowrap'),
  meme('.chg-liste .puce-element .nombre', 'font-size', '11px'),
  meme('.chg-collection', 'margin', '8px 0 2px'),
  meme('.chg-collection', 'color', 'var(--texte-second)'),
  meme('.chg-collection', 'font-size', '10px'),
  meme('.chg-collection', 'font-weight', '600'),
  meme('.chg-collection', 'letter-spacing', '.04em'),
  meme('.chg-collection', 'text-transform', 'uppercase'),
  meme('.chg-rang', 'display', 'grid'),
  meme('.chg-rang', 'grid-template-columns', '10px minmax(0, 1fr) auto auto'),
  meme('.chg-rang', 'align-items', 'center'),
  meme('.chg-rang', 'gap', '6px'),
  meme('.chg-rang', 'height', '22px'),
  meme('.chg-rang:hover', 'background', 'var(--fond-survol)'),
  meme('.chg-signe', 'color', 'var(--texte-second)'),
  meme('.chg-signe', 'font-family', 'var(--police-code)'),
  meme('.chg-signe', 'font-size', '11px'),
  meme('.chg-signe', 'font-weight', '700'),
  meme('.chg-signe', 'text-align', 'center'),
  meme('.chg-nouveau .chg-signe', 'color', 'var(--texte-succes)'),
  meme('.chg-retire .chg-signe', 'color', 'var(--texte-danger)'),
  meme('.chg-rang .ch', 'overflow', 'hidden'),
  meme('.chg-rang .ch', 'text-overflow', 'ellipsis'),
  meme('.chg-rang .ch', 'white-space', 'nowrap'),
  { m: ['.chg-mode', 'border-radius', '3px'], p: ['.chg-mode', 'border-radius', '3px'] },
  { m: ['.chg-mode', 'font-family', 'inherit'], p: ['.chg-mode', 'font-family', 'inherit'] },
  { m: ['.chg-mode', 'background', 'var(--fond-note)'], p: ['.chg-mode', 'background', 'var(--fond-note)'] },
  { m: ['.chg-mode', 'color', 'var(--texte-second)'], p: ['.chg-mode', 'color', 'var(--texte-second)'] },
  { m: ['.chg-rang .chg-mode', 'margin', '0'], p: ['.chg-mode', 'margin', '0'] },
  { m: ['.chg-rang .chg-mode', 'padding', '0 4px'], p: ['.chg-mode', 'padding', '0 4px'] },
  { m: ['.chg-rang .chg-mode', 'font-size', '9px'], p: ['.chg-mode', 'font-size', '9px'] },
  { m: ['.chg-rang .chg-mode', 'line-height', '14px'], p: ['.chg-mode', 'line-height', '14px'] },
  meme('.chg-val', 'display', 'inline-flex'),
  meme('.chg-val', 'align-items', 'center'),
  meme('.chg-val', 'justify-content', 'flex-end'),
  meme('.chg-val', 'gap', '4px'),
  meme('.chg-val', 'font-family', 'var(--chasse-fixe)'),
  meme('.chg-val', 'font-size', '10px'),
  meme('.chg-val', 'white-space', 'nowrap'),
  meme('.chg-val .fleche', 'color', 'var(--texte-second)'),
  meme('.chg-val .avant', 'opacity', '.5'),
  { m: ['.chg-val .pastille', 'width', '12px'], p: ['.chg-val .puce-couleur', 'width', '12px'] },
  { m: ['.chg-val .pastille', 'height', '12px'], p: ['.chg-val .puce-couleur', 'height', '12px'] },
  { m: ['.chg-val .pastille', 'border-color', 'color-mix(in srgb, var(--texte) 35%, transparent)'], p: ['.chg-val .puce-couleur', 'box-shadow', 'inset 0 0 0 1px color-mix(in srgb, var(--texte) 35%, transparent)'] },
  { m: ['.chg-val .alias', 'padding', '0 5px'], p: ['.chg-val .jeton', 'padding', '0 5px'] },
  { m: ['.chg-val .alias', 'gap', '4px'], p: ['.chg-val .jeton', 'gap', '4px'] },
  { m: ['.chg-val .alias', 'font-size', '10px'], p: ['.chg-val .jeton', 'font-size', '10px'] },
  { m: ['.chg-val .alias', 'line-height', '16px'], p: ['.chg-val .jeton', 'line-height', '16px'] },
  { m: ['.chg-val .alias .pastille', 'width', '10px'], p: ['.chg-val .jeton .puce-couleur', 'width', '10px'] },
  { m: ['.chg-val .alias .pastille', 'height', '10px'], p: ['.chg-val .jeton .puce-couleur', 'height', '10px'] },
  meme('.chg-resume', 'color', 'var(--texte-second)'),
  meme('.chg-resume', 'font-size', '11px'),
  meme('.chg-liste > .chg-retire:last-child', 'margin-top', '8px'),
  { m: ['.bande-element.tenue', 'cursor', 'default'], p: ['.chg-section .bande-element.tenue', 'cursor', 'default'] },
  { m: ['.bande-element.tenue', 'grid-template-columns', '24px minmax(0, 1fr)'], p: ['.chg-section .bande-element.tenue', 'grid-template-columns', '24px minmax(0, 1fr)'] },
  { m: ['.bande-element.tenue .titre', 'color', 'var(--texte-succes)'], p: ['.chg-section .bande-element.tenue .titre', 'color', 'var(--texte-succes)'] },
];

/** Les déclarations de chaque sélecteur d'une feuille ; une règle à plusieurs sélecteurs les compte chacun. */
function declarationsDe(css: string): Map<string, Map<string, string>> {
  const sortie = new Map<string, Map<string, string>>();
  const sansCommentaires = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const [, selecteurs, corps] of sansCommentaires.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    for (const selecteur of selecteurs.split(',').map((brut) => brut.replace(/\s+/g, ' ').trim())) {
      const table = sortie.get(selecteur) ?? new Map<string, string>();
      for (const declaration of corps.split(';')) {
        const coupe = declaration.indexOf(':');
        if (coupe > 0) table.set(declaration.slice(0, coupe).trim(), declaration.slice(coupe + 1).replace(/\s+/g, ' ').trim());
      }
      sortie.set(selecteur, table);
    }
  }
  return sortie;
}
const racinePaquet = join(__dirname, '..');
const maquette = join(racinePaquet, '../../docs/notes/Recherches/Plugin Exporter/Maquettes/MAQUETTE-MODE-TOKENS.html');

test('chaque valeur visuelle de la section 3 de la maquette est une déclaration de styles.css', () => {
  const plugin = declarationsDe(readFileSync(join(racinePaquet, 'src/ui/styles.css'), 'utf8'));
  for (const { p: [selecteur, propriete, valeur] } of VALEURS_DE_LA_MAQUETTE) {
    assert.equal(plugin.get(selecteur)?.get(propriete), valeur, `${selecteur} { ${propriete} }`);
  }
});

test('le tableau des valeurs dit ce que la maquette écrit', { skip: !existsSync(maquette) && 'maquette absente de ce dépôt' }, () => {
  const source = readFileSync(maquette, 'utf8');
  const debut = source.indexOf('.chg { display: grid');
  const fin = source.indexOf('/* Le pied de publication');
  assert.ok(debut > 0 && fin > debut);
  const regles = declarationsDe(source.slice(debut, fin));
  for (const { m: [selecteur, propriete, valeur] } of VALEURS_DE_LA_MAQUETTE) {
    assert.equal(regles.get(selecteur)?.get(propriete), valeur, `maquette, ${selecteur} { ${propriete} }`);
  }
});

test('la ligne mesure 22 px et la collection se replie au-delà de cinq lignes, comme la maquette', () => {
  const regles = declarationsDe(readFileSync(join(racinePaquet, 'src/ui/styles.css'), 'utf8'));
  assert.equal(regles.get('.chg-rang')?.get('height'), '22px');
  assert.equal(LIGNES_PAR_COLLECTION, 5);
});

test('aucune donnée de la maquette n’est écrite dans src/ui', () => {
  const dossier = join(racinePaquet, 'src/ui');
  const fichiers = [join(dossier, 'index.ts'), join(dossier, 'textes.ts'), join(dossier, 'styles.css'),
    ...readdirSync(join(dossier, 'components')).map((nom) => join(dossier, 'components', nom))];
  const donnees = ['background/surface', 'background/raised', 'text/muted', 'text/subtle', 'border/subtle', 'border/strong', 'border/default', 'border/base',
    'focus/ring', 'chart/legacy', 'spacing/lg', 'button/radius', 'button/padding-x', 'button/height-sm', 'input/radius', 'input/border', 'card/padding',
    'card/shadow-blur', 'badge/radius', 'badge/padding-x', 'gray/500', 'slate/500', 'radius/md', '#1F2430', '#6B7280', '#3B82F6'];
  for (const fichier of fichiers) {
    const contenu = readFileSync(fichier, 'utf8');
    for (const donnee of donnees) assert.equal(contenu.includes(donnee), false, `${fichier} cite « ${donnee} »`);
  }
});
