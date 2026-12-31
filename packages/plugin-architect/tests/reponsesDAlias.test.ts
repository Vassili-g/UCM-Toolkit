/**
 * Les gestes des cartes d'alias en structure libre (P58, étape 11), de l'écran au fichier : Valider écrit la réponse et garde les liens
 * qu'elle nomme, Garder range tout un défaut, et l'Historique rend ce que la réponse a écrit. Collections et noms inventés.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { CatalogueDeReference, ChoixDePaire, VariableDuCatalogue } from '@ucm-kit/core/controles';

import { comme, poserLeDom, ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';
import { lireLesGardes } from 'ucm-plugin-socle/src/sceau/ignores';
import { brute, catalogueDe, collection, deuxModes, entree, regle, variable } from './outils/cataloguesDAlias';
import { modeTokensDuFichier } from './outils/ecranDesAlias';
import { constatsDAlias } from './outils/ecranDesAlias';
import { dossiersDeComposantsAProposer, rangerLesAlias } from '@ucm-kit/core/controles';
import { demandeLesDossiers } from '../src/ui/structure/dossiersDeComposants';

poserLeDom();

test('12.4.6 la même couleur et le lien des autres modes s’écrivent chacun jusqu’au double de Figma', async () => {
  for (const [choix, attendu] of [['Teintes/ton/a', 'ton/a'], ['comme les autres modes', 'ton/c']]) {
    const catalogue = catalogueDe(brute('ton/a', '#112233'), brute('ton/b', '#112233'), brute('ton/c', '#445566'), deuxModes('secondaire/clair', '#112233', 'ton/c'));
    catalogue.collections[1].modes.push({ id: 'bois', nom: 'Bois' });
    catalogue.variables.at(-1)!.valeurs!.bois = { alias: 'ton/c' };
    const b = await modeTokensDuFichier(catalogue, { regles: [regle] });
    b.repondre(b.cartes()[0], choix);
    b.bouton(b.cartes()[0], 'Valider').clic();
    await b.repartir();
    assert.equal(b.lien('secondaire/clair', 'clair'), attendu);
    assert.equal(b.lien('secondaire/clair', 'sombre'), 'ton/c');
  }
});

test('12.4.1 et 12.4.8 décocher une valeur conserve ce mode dans une carte réunie', async () => {
  const b = await modeTokensDuFichier(catalogueDe(brute('ton/a', '#112233'), brute('ton/b', '#445566'), deuxModes('carte/a', '#112233', '#445566')), { regles: [regle] });
  assert.equal(casesDeLignes(b.hote('alias')).length, 2);
  casesDeLignes(b.hote('alias'))[1].clic();
  b.appliquer(); await b.repartir();
  assert.equal(b.lien('carte/a', 'clair'), 'ton/a');
  assert.equal(b.lien('carte/a', 'sombre'), undefined);
});

test('12.4.8 choisir depuis une valeur écrit seulement les modes de cette ligne', async () => {
  const b = await modeTokensDuFichier(catalogueDe(brute('ton/a', '#112233'), brute('ton/b', '#445566'), brute('ton/c', '#778899'), deuxModes('carte/a', '#112233', '#445566')), { regles: [regle] });
  b.bouton(b.cartes()[0], 'Choisir la variable').clic();
  b.repondre(b.cartes()[0], 'ton/c');
  b.bouton(b.cartes()[0], 'Valider').clic(); await b.repartir();
  assert.equal(b.lien('carte/a', 'clair'), 'ton/c');
  assert.equal(b.lien('carte/a', 'sombre'), undefined);
});

test('12.4.8 Garder compte les seules lignes cochées et le choix d’une ligne ouvre cette variable', async () => {
  const b = await modeTokensDuFichier(catalogueDe(brute('ton/a', '#112233'), deuxModes('carte/a', '#223344'), deuxModes('carte/b', '#556677')), { regles: [regle] });
  casesDeLignes(b.hote('alias'))[0].clic();
  b.bouton(b.cartes()[0], 'Garder cette variable').clic(); await b.repartir();
  assert.equal(b.cartes().length, 1);
  assert.match(b.cartes()[0].textContent, /#223344/);
  b.bouton(b.cartes()[0], 'Choisir la variable').clic();
  b.repondre(b.cartes()[0], 'ton/a');
  b.bouton(b.cartes()[0], 'Valider').clic(); await b.repartir();
  assert.equal(b.lien('carte/a', 'clair'), 'ton/a');
  assert.equal(b.lien('carte/b', 'clair'), undefined);
});

/** Les cases des lignes, sans celle qui les coche toutes. */
const casesDeLignes = (dans: ElementDeTest): ElementDeTest[] =>
  dans.querySelectorAll('.carte-constat-objet').filter((ligne) => !ligne.classes.has('carte-constat-objets-ensemble')).flatMap((ligne) => ligne.querySelectorAll('input'));

/** Le texte et le fond de `nuit/bloc` citent `jour`. Relier les deux corrige Lune et Mer, et rend Bois illisible : seul le fond doit changer. */
const PAIRE: ChoixDePaire = { collection: 'Marque', a: 'jour', b: 'nuit', choix: 'comparer', exceptions: [] };
const MARQUES = ['Lune', 'Mer', 'Bois'];
const parMarque = (nom: string, ...valeurs: string[]): VariableDuCatalogue => variable(nom, nom, 'Marque', Object.fromEntries(MARQUES.map((mode, rang) => [mode, entree(valeurs[rang] ?? valeurs[0])])));
const fichierDePaire = (): CatalogueDeReference => ({
  version: 1, architecture: 'libre', library: null, collections: [collection('Marque', MARQUES.map((id) => ({ id, nom: id })))],
  variables: [
    parMarque('jour/ton/encre', '#FFFFFF', '#FFFFFF', '#AF9974'), parMarque('nuit/ton/encre', '#FFFFFF', '#FFFFFF', '#202939'),
    parMarque('jour/ton/fond', '#FFFFFF', '#FFFFFF', '#202939'), parMarque('nuit/ton/fond', '#202939'),
    parMarque('nuit/bloc/texte', 'jour/ton/encre'), parMarque('nuit/bloc/fond', 'jour/ton/fond'),
  ],
});

test('une réponse partielle relie une couleur et garde l’autre lien ; l’Historique rend le lien d’avant', async () => {
  const b = await modeTokensDuFichier(fichierDePaire(), { paires: [PAIRE] });
  const [carte] = b.cartes();
  assert.equal(b.cartes().length, 1);
  assert.equal(b.bouton(carte, 'Valider').disabled, true);
  b.repondre(carte, 'Relier fond à nuit et garder texte');
  b.bouton(b.cartes()[0], 'Valider').clic();
  const demande = b.envoyes[0];
  assert.ok(demande.type === 'appliquer-structure');
  assert.deepEqual([demande.ids.length, demande.garder?.length], [3, 1]);
  await b.repartir();
  for (const mode of MARQUES) assert.deepEqual([b.lien('nuit/bloc/fond', mode), b.lien('nuit/bloc/texte', mode)], ['nuit/ton/fond', 'jour/ton/encre'], mode);
  assert.deepEqual(b.exceptions(), ['alias:nuit/bloc/texte']);
  assert.equal(b.cartes().length, 0, 'la relecture ne pose plus la question');
  assert.equal((await b.annuler()).defaites, 3);
  assert.equal(b.lien('nuit/bloc/fond', 'Lune'), 'jour/ton/fond');
});

test('choisir une variable dans la question l’écrit dans chaque mode', async () => {
  const b = await modeTokensDuFichier(catalogueDe(brute('jour/rose', '#e04080'), brute('nuit/rose', '#e04080'), deuxModes('accent/fond', '#e04080')), { regles: [regle] });
  b.repondre(b.cartes()[0], 'nuit/rose');
  b.bouton(b.cartes()[0], 'Valider').clic();
  await b.repartir();
  assert.deepEqual([b.lien('accent/fond', 'clair'), b.lien('accent/fond', 'sombre')], ['nuit/rose', 'nuit/rose']);
  assert.equal(b.cartes().length, 0);
  assert.equal((await b.annuler()).defaites, 2);
  assert.equal(b.lien('accent/fond', 'clair'), undefined);
});

test('Garder range toutes les variables du défaut sans relire Figma, et Ne plus garder les rend', async () => {
  const b = await modeTokensDuFichier(catalogueDe(brute('ton/bleu', '#1f63e0'), deuxModes('fond/a', '#e04080'), deuxModes('fond/b', '#e04081')), { regles: [regle] });
  b.bouton(b.cartes()[0], 'Garder ces 2 variables').clic();
  assert.deepEqual(b.envoyes.map(({ type }) => type), ['garder-les-constats'], 'un seul message pour les deux variables');
  await b.repartir();
  assert.equal(b.lectures(), 1, 'aucune variable n’a changé : le catalogue ne se relit pas');
  assert.equal(b.cartes().length, 0);
  assert.equal(lireLesGardes(b.api as never).length, 2);
  const gardes = comme(b.tokens.ignores);
  comme(gardes.querySelector('.bande-element')).clic();
  assert.deepEqual(gardes.querySelectorAll('.carte-constat').map((carte) => carte.querySelector('.carte-constat-quoi')!.textContent), ['1 couleur sans lien vers Teintes', '1 couleur sans lien vers Teintes']);
  b.bouton(gardes, 'Ne plus garder').clic();
  await b.repartir();
  assert.equal(b.cartes().length, 1);
  assert.equal(lireLesGardes(b.api as never).length, 1);
});

test('la réponse « garder » d’une question de lien range l’exception de chaque variable', async () => {
  const b = await modeTokensDuFichier(fichierDePaire(), { paires: [PAIRE] });
  b.repondre(b.cartes()[0], 'Garder les liens vers jour');
  b.bouton(b.cartes()[0], 'Valider').clic();
  await b.repartir();
  assert.deepEqual([...b.exceptions()].sort(), ['alias:nuit/bloc/fond', 'alias:nuit/bloc/texte']);
  assert.equal(b.cartes().length, 0);
  assert.deepEqual(b.atelier.journal.filter((ligne) => ligne.startsWith('mode:')), [], 'aucun lien ne s’écrit');
});

test('les corrections de même couleur arrivent cochées, le pied dit que rien ne change, et Appliquer écrit les seules lignes cochées', async () => {
  const b = await modeTokensDuFichier(catalogueDe(brute('ton/bleu', '#1f63e0'), brute('ton/vert', '#1f8040'), deuxModes('lien/a', '#1f63e0'), deuxModes('lien/b', '#1f8040')), { regles: [regle] });
  assert.deepEqual(casesDeLignes(b.hote('alias')).map(({ checked }) => checked), [true, true]);
  assert.match(comme(b.tokens.pied).textContent, /4 corrections cochées\. Rien ne change à l’écran\./);
  casesDeLignes(b.hote('alias'))[1].clic();
  assert.match(comme(b.tokens.pied).textContent, /2 corrections cochées/);
  assert.equal(b.cartes().length, 1);
  b.appliquer();
  await b.repartir();
  assert.deepEqual([b.lien('lien/a', 'clair'), b.lien('lien/a', 'sombre'), b.lien('lien/b', 'clair')], ['ton/bleu', 'ton/bleu', undefined]);
  assert.equal(b.cartes().length, 1, 'la variable décochée reste proposée');
});

test('une réponse choisie reste choisie quand la lecture se périme, et rien ne s’envoie tant qu’elle est périmée', async () => {
  const b = await modeTokensDuFichier(fichierDePaire(), { paires: [PAIRE] });
  b.repondre(b.cartes()[0], 'Garder les liens vers jour');
  b.tokens.poserLAttente({ texte: '', structure: true, noms: false });
  assert.equal(b.bouton(b.cartes()[0], 'Valider').disabled, true);
  b.tokens.poserLAttente(null);
  assert.equal(b.bouton(b.cartes()[0], 'Valider').disabled, false);
  assert.equal(b.cartes()[0].querySelectorAll('.carte-constat-reponse input').filter(({ checked }) => checked).length, 1);
  assert.deepEqual(b.envoyes, []);
});

// ---------- Choisir une variable dans la carte ----------

/** Tape dans le champ de recherche de la carte ; les réponses encore visibles. */
function chercher(carte: ElementDeTest, texte: string): string[] {
  const champ = carte.querySelectorAll('input').find(({ type }) => type === 'search')!;
  champ.value = texte;
  champ.dispatchEvent(new Event('input', { bubbles: true }));
  return carte.querySelectorAll('.carte-constat-reponse').filter(({ hidden }) => !hidden).map(({ textContent }) => textContent);
}

test('sans variable proposée, le designer cherche et relie une variable à la fois depuis la carte', async () => {
  const b = await modeTokensDuFichier(catalogueDe(brute('ton/bleu', '#1f63e0'), brute('ton/vert', '#1f8040'), deuxModes('fond/a', '#e04080'), deuxModes('fond/b', '#e04081')), { regles: [regle] });
  b.bouton(b.cartes()[0], 'Choisir la variable').clic();
  const carte = () => b.cartes()[0];
  assert.match(carte().textContent, /Choisissez la variable de Teintes à relier\./);
  assert.equal(carte().querySelectorAll('.carte-constat-reponse input').some(({ checked }) => checked), false, 'aucune variable choisie d’avance');
  assert.equal(b.bouton(carte(), 'Valider').disabled, true);
  assert.deepEqual(chercher(carte(), 'VERT'), ['ton/vert']);
  assert.deepEqual(chercher(carte(), 'rouge'), []);
  assert.equal(carte().querySelector('.carte-constat-recherche-vide')!.hidden, false);
  chercher(carte(), 'vert');
  b.repondre(carte(), 'ton/vert');
  assert.match(carte().textContent, /La couleur de ton\/vert est différente\./);
  assert.equal(carte().querySelectorAll('input').find(({ type }) => type === 'search')!.value, 'vert', 'la recherche reste');
  b.bouton(carte(), 'Valider').clic();
  await b.repartir();
  assert.deepEqual([b.lien('fond/a', 'clair'), b.lien('fond/a', 'sombre'), b.lien('fond/b', 'clair')], ['ton/vert', 'ton/vert', undefined]);
  assert.match(carte().textContent, /fond/);
  b.bouton(carte(), 'Choisir la variable').clic();
  assert.match(carte().textContent, /Choisissez la variable de Teintes à relier\.(?! \d)/, 'la carte passe à la variable suivante');
  b.bouton(carte(), 'Annuler').clic();
  assert.ok(b.bouton(carte(), 'Garder cette variable'));
  assert.equal((await b.annuler()).defaites, 2);
});

test('Annuler le choix d’une ligne rend la carte réunie sans écriture', async () => {
  const b = await modeTokensDuFichier(catalogueDe(brute('ton/bleu', '#1f63e0'), deuxModes('fond/a', '#e04080'), deuxModes('fond/b', '#e04081')), { regles: [regle] });
  b.bouton(b.cartes()[0], 'Choisir la variable').clic();
  b.bouton(b.cartes()[0], 'Annuler').clic();
  assert.equal(casesDeLignes(b.hote('alias')).length, 2);
  assert.deepEqual(b.envoyes, []);
});

// ---------- La même réponse ----------

/** Quatre composants dont le fond de `nuit` cite `jour`, d'une autre couleur ; « champ » y perdrait la lisibilité de son texte. */
function memeCas(): CatalogueDeReference {
  const noms = ['bouton', 'puce', 'onglet', 'champ'];
  return {
    version: 1, architecture: 'libre', library: null, collections: [collection('Marque', MARQUES.map((id) => ({ id, nom: id })))],
    variables: [
      parMarque('jour/ton/fond', '#FFFFFF'), parMarque('nuit/ton/fond', '#202939'), parMarque('nuit/ton/encre', '#101010'),
      ...noms.map((nom) => parMarque(`nuit/${nom}/fond`, 'jour/ton/fond')), parMarque('nuit/champ/texte', 'nuit/ton/encre'),
    ],
  };
}
const DOSSIERS = [{ collection: 'Marque', dossier: 'nuit' }];

const amenees: ElementDeTest[] = [];
Object.assign(ElementDeTest.prototype, { scrollIntoView(this: ElementDeTest) { amenees.push(this); } });

test('après une réponse, une carte propose la même aux composants dans le même cas, sans celui dont un texte deviendrait illisible', async () => {
  const b = await modeTokensDuFichier(memeCas(), { paires: [PAIRE], dossiers: DOSSIERS });
  const carteDe = (nom: string) => b.cartes().find(({ textContent }) => textContent.includes(`nuit/${nom}`) || textContent.includes(nom))!;
  b.repondre(carteDe('bouton'), 'Relier à nuit');
  b.bouton(carteDe('bouton'), 'Valider').clic();
  assert.doesNotMatch(b.hote('alias').textContent, /La même réponse/, 'rien avant l’écriture');
  await b.repartir();
  const [memes] = b.cartes();
  assert.match(memes.textContent, /La même réponse pour 2 autres composants/);
  assert.deepEqual(amenees, [memes], 'la carte vient dans la vue, une seule fois');
  assert.match(memes.textContent, /La réponse était « Relier à nuit »\./);
  assert.deepEqual(memes.querySelectorAll('.carte-constat-objet').map(({ textContent }) => /puce|onglet|champ/.exec(textContent)?.[0]).sort(), ['onglet', 'puce']);
  b.bouton(memes, 'Appliquer aux 2 autres composants').clic();
  await b.repartir();
  for (const nom of ['bouton', 'puce', 'onglet']) assert.equal(b.lien(`nuit/${nom}/fond`, 'Lune'), 'nuit/ton/fond', nom);
  assert.equal(b.lien('nuit/champ/fond', 'Lune'), 'jour/ton/fond');
  assert.doesNotMatch(b.hote('alias').textContent, /La même réponse/);
  assert.equal((await b.annuler()).defaites, 6, 'une seule écriture pour les deux composants');
});

test('« Garder cette réponse ici » ferme la proposition et laisse les autres questions', async () => {
  const b = await modeTokensDuFichier(memeCas(), { paires: [PAIRE], dossiers: DOSSIERS });
  const premiere = b.cartes().find(({ textContent }) => textContent.includes('bouton'))!;
  b.repondre(premiere, 'Garder le lien vers jour');
  b.bouton(b.cartes().find(({ textContent }) => textContent.includes('bouton'))!, 'Valider').clic();
  await b.repartir();
  const avant = b.cartes().length;
  b.bouton(b.cartes()[0], 'Garder cette réponse ici').clic();
  assert.equal(b.cartes().length, avant - 1);
  assert.doesNotMatch(b.hote('alias').textContent, /La même réponse/);
});

// ---------- Les dossiers de composants ----------

const COMPOSANTS = ['bouton', 'puce', 'champ', 'onglet'];
/** Quatre composants à deux défauts chacun ; leurs noms reviennent dans la collection Mesures, ce qui propose leurs deux dossiers. */
function composants(): CatalogueDeReference {
  const catalogue = catalogueDe(
    brute('ton/bleu', '#1f63e0'), brute('jour/rose', '#e04080'), brute('nuit/rose', '#e04080'),
    ...COMPOSANTS.flatMap((nom) => [deuxModes(`composants/${nom}/fond`, '#1f63e0'), deuxModes(`composants/${nom}/trait`, '#e04080')]),
    ...COMPOSANTS.map((nom): VariableDuCatalogue => ({ ...variable(`mesure-${nom}`, `pieces/${nom}/rayon`, 'Mesures', { m: { valeur: 4 } }), type: 'FLOAT' })),
  );
  catalogue.collections.push(collection('Mesures'));
  return catalogue;
}

test('12.4.10 la question des dossiers arrive cochée en tête d’Alias, et sa réponse réunit les défauts d’un composant dans une carte', async () => {
  const b = await modeTokensDuFichier(composants(), { regles: [regle] });
  const [question] = b.cartes();
  assert.match(question.textContent, /Réunir les constats par composant \?/);
  assert.equal(b.bouton(question, 'Réunir').disabled, false);
  assert.ok(casesDeLignes(question).every(({ checked }) => checked));
  const c = composants(); const constats = constatsDAlias(c, [regle]); const proposes = dossiersDeComposantsAProposer(c);
  const phrase = (dossiers: typeof proposes) => `Le panneau passe de ${rangerLesAlias(constats).length} à ${rangerLesAlias(constats, dossiers).length} cartes.`;
  assert.ok(question.textContent.includes(phrase(proposes)));
  assert.equal(b.hote('alias').querySelectorAll('.carte-composant').length, 0);
  question.querySelectorAll('.carte-constat-objet').find((ligne) => ligne.textContent.includes('pieces'))!.querySelectorAll('input')[0].clic();
  assert.ok(b.cartes()[0].textContent.includes(phrase(proposes.filter(d => d.dossier !== 'pieces'))));
  b.bouton(b.cartes()[0], 'Réunir').clic();
  await b.repartir();
  assert.deepEqual(b.envoyes.map(({ type }) => type), ['repondre-aux-dossiers']);
  assert.doesNotMatch(b.hote('alias').textContent, /Réunir les constats par composant/);
  assert.equal(b.hote('alias').querySelectorAll('.carte-composant').length, 4);
  assert.equal(b.lectures(), 1);
});

test('12.4.10 le même nombre de cartes et une réponse partielle rangée ne posent aucune question', () => {
  const proposes = [{ collection: 'Ambiance', dossier: 'composants', sousDossiers: 4 }];
  assert.equal(demandeLesDossiers({ proposes, choisis: null }, []), false);
  assert.equal(demandeLesDossiers({ proposes, choisis: [proposes[0]] }, constatsDAlias(composants(), [regle])), false);
});

test('« Ne pas réunir par composant » range une réponse vide, et la question ne revient pas', async () => {
  const b = await modeTokensDuFichier(composants(), { regles: [regle] });
  b.bouton(b.cartes()[0], 'Ne pas réunir').clic();
  await b.repartir();
  assert.deepEqual(b.envoyes, [{ type: 'repondre-aux-dossiers', demande: b.envoyes[0].demande, dossiers: [] }]);
  assert.doesNotMatch(b.hote('alias').textContent, /Quels dossiers contiennent vos composants/);
  assert.equal(b.hote('alias').querySelectorAll('.carte-composant').length, 0);
});

test('la règle du fichier se dit une fois, en tête d’Alias', async () => {
  const b = await modeTokensDuFichier(composants(), { regles: [regle, { ...regle, source: 'Mesures', type: null }] });
  const textes = b.racine.querySelectorAll('.section-regle').map(({ textContent }) => textContent);
  assert.deepEqual(textes, ['2 règles d’alias s’appliquent dans ce fichier.']);
});

test('le choix annulé de la ligne claire ne se reporte pas sur la ligne sombre', async () => {
  const b = await modeTokensDuFichier(catalogueDe(
    brute('ton/a', '#112233'), brute('ton/b', '#445566'), brute('ton/c', '#778899'),
    deuxModes('carte/a', '#112233', '#445566'),
  ), { regles: [regle] });
  const ouvrir = (rang: number) => b.cartes()[0].querySelectorAll('button').filter(x => x.textContent === 'Choisir la variable')[rang].clic();
  ouvrir(0);
  b.repondre(b.cartes()[0], 'ton/c');
  b.bouton(b.cartes()[0], 'Annuler').clic();
  assert.equal(b.envoyes.length, 0, 'Annuler n’écrit rien');
  ouvrir(1);
  const cochees = b.cartes()[0].querySelectorAll('.carte-constat-reponse').filter(x => x.querySelector('input')?.checked).map(x => x.textContent);
  assert.deepEqual(cochees, [], 'aucune variable choisie d’avance sur la ligne sombre');
  assert.equal(b.bouton(b.cartes()[0], 'Valider').disabled, true, 'Valider reste inactif sans choix');
  b.bouton(b.cartes()[0], 'Valider').clic();
  await b.repartir();
  assert.notEqual(b.lien('carte/a', 'sombre'), 'ton/c', 'le mode sombre ne reçoit pas le lien annulé');
});
