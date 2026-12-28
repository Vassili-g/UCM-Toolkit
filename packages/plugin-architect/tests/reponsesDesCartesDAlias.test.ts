/**
 * Les réponses d'une carte d'alias, de l'écran au sandbox : le choix ouvert sur une ligne ne dépend pas des autres cartes et se ferme une fois
 * écrit, « Garder la valeur » clôt une question à plusieurs variables, et un nom de mode qui porte `, ` reste entier.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { CatalogueDeReference, ChoixDePaire, RegleDAlias, VariableDuCatalogue } from '@ucm-kit/core/controles';
import { lireLesGardes } from 'ucm-plugin-socle/src/sceau/ignores';

import { poserLeDom, type ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';
import { brute, catalogueDe, collection, deuxModes, modes, regle } from './outils/cataloguesDAlias';
import { modeTokensDuFichier } from './outils/ecranDesAlias';

poserLeDom();

const PAIRE: ChoixDePaire = { collection: 'Ambiance', a: 'jour', b: 'nuit', choix: 'comparer', exceptions: [] };

/** Carte A : `carte/a`, à corriger, une ligne par mode. Carte B : une correction sans effet qui mêle un alias attendu et un lien entre groupes, donc avec « Choisir une variable ». */
const catalogue = (): CatalogueDeReference => ({ version: 1, architecture: 'libre', library: null, collections: [collection('Teintes'), collection('Ambiance', modes)], variables: [
  brute('ton/a', '#112233'), brute('ton/c', '#778899'),
  deuxModes('carte/a', '#223344', '#556677'),
  deuxModes('jour/ton/fond', 'ton/a'), deuxModes('nuit/ton/fond', 'ton/a'), deuxModes('nuit/bloc/fond', 'jour/ton/fond'),
  deuxModes('jour/x', '#112233'),
] });

async function scenario(avecLAutreCarte: boolean) {
  const b = await modeTokensDuFichier(catalogue(), { regles: [regle], paires: [PAIRE] });
  const carteA = (): ElementDeTest => b.cartes().find((c) => c.textContent.includes('À corriger'))!;
  const carteB = (): ElementDeTest => b.cartes().find((c) => c.textContent.includes('Correction'))!;
  // « Choisir la variable » sur la ligne du mode sombre (#556677) de A.
  const lignes = carteA().querySelectorAll('button').filter((x) => x.textContent === 'Choisir la variable');
  assert.equal(lignes.length, 2);
  lignes[1].clic();
  assert.match(carteA().textContent, /#556677/, 'la carte A montre la ligne du mode sombre');
  if (avecLAutreCarte) b.bouton(carteB(), 'Choisir une variable').clic();
  b.repondre(carteA(), 'ton/c');
  const montree = carteA().textContent;
  b.bouton(carteA(), 'Valider').clic();
  // Les écritures du sandbox sont faites avant que l'écran redessine ; un échec du redessin (autre défaut) ne touche pas ce qui est écrit.
  try { await b.repartir(); } catch { /* redessin après écriture */ }
  return { b, montree };
}

test('témoin : sans geste ailleurs, le choix de la ligne sombre n’écrit que sombre', async () => {
  const { b } = await scenario(false);
  assert.deepEqual([b.lien('carte/a', 'clair'), b.lien('carte/a', 'sombre')], [undefined, 'ton/c']);
});

test('ouvrir « Choisir une variable » dans une autre carte ne change ni la ligne montrée ni les modes écrits', async () => {
  const { b, montree } = await scenario(true);
  assert.deepEqual([b.lien('carte/a', 'clair'), b.lien('carte/a', 'sombre')], [undefined, 'ton/c'], 'seul le mode de la ligne choisie est relié');
  assert.match(montree, /#556677/, 'la carte A montre toujours la ligne du mode sombre');
});

test('choisir la variable de la ligne sombre, valider : la carte se redessine avec la ligne restante', async () => {
  const b = await modeTokensDuFichier(catalogueDe(brute('ton/a', '#112233'), brute('ton/b', '#445566'), brute('ton/c', '#778899'), deuxModes('carte/a', '#112233', '#445566')), { regles: [regle] });
  const boutons = b.cartes()[0].querySelectorAll('button').filter((candidat) => candidat.textContent === 'Choisir la variable');
  assert.equal(boutons.length, 2, 'une action par ligne');
  assert.deepEqual(boutons.map((bouton) => bouton.getAttribute('aria-label')), ['Choisir la variable : a, clair → Teintes/ton/a', 'Choisir la variable : a, sombre → Teintes/ton/b'], 'chaque bouton nomme sa ligne');
  boutons[1].clic();
  b.repondre(b.cartes()[0], 'ton/c');
  b.bouton(b.cartes()[0], 'Valider').clic();
  let erreur: unknown = null;
  try { await b.repartir(); } catch (e) { erreur = e; }
  assert.equal(b.lien('carte/a', 'sombre'), 'ton/c', 'le mode sombre est écrit');
  assert.equal(b.lien('carte/a', 'clair'), undefined, 'le mode clair reste saisi');
  assert.equal(erreur, null, `la relecture se redessine sans exception : ${String((erreur as Error | null)?.message)}`);
  assert.equal(b.cartes().length, 1);
  assert.match(b.cartes()[0].textContent, /#112233/);
});

test('« Garder la valeur » d’une question à candidates range le constat et la question ne revient pas', async () => {
  const b = await modeTokensDuFichier(catalogueDe(brute('jour/rose', '#e04080'), brute('nuit/rose', '#e04080'), deuxModes('accent/fond', '#e04080')), { regles: [regle] });
  assert.equal(b.cartes().length, 1);
  b.repondre(b.cartes()[0], 'Garder la valeur');
  b.bouton(b.cartes()[0], 'Valider').clic();
  assert.deepEqual(b.envoyes.map(({ type }) => type), ['garder-les-constats']);
  await b.repartir();
  assert.equal(lireLesGardes(b.api as never).length, 1, 'le constat rejoint les gardés');
  assert.equal(b.cartes().length, 0, 'la question ne revient pas');
});

test('une couleur blanche dans le seul mode « Dark, HC » : le titre nomme ce mode en entier', async () => {
  const trois = [{ id: 'clair', nom: 'Dark, HC' }, { id: 'sombre', nom: 'Sombre' }, { id: 'bois', nom: 'Bois' }];
  const couleur = deuxModes('carte/a', '#FFFFFF', 'ton/a');
  const surTroisModes: VariableDuCatalogue = { ...couleur, valeurs: { ...couleur.valeurs, bois: { alias: 'ton/a' } } };
  const b = await modeTokensDuFichier({ ...catalogueDe(brute('ton/a', '#112233'), surTroisModes), collections: [collection('Teintes'), collection('Ambiance', trois)] }, { regles: [regle] });
  assert.match(b.cartes()[0].textContent, /1 couleur est blanche dans Dark, HC seulement/);
});

test('la liste des variables à relier écarte celle qui cite déjà la variable, que le sandbox refuserait', async () => {
  const surElleMeme: RegleDAlias = { source: 'Ambiance', cible: 'Ambiance', type: 'COLOR' };
  const b = await modeTokensDuFichier(catalogueDe(deuxModes('puce/fond', '#1976D2'), deuxModes('puce/survol', 'puce/fond'), deuxModes('puce/texte', '#FFFFFF')), { regles: [surElleMeme] });
  b.bouton(b.cartes().find((c) => c.textContent.includes('dépend déjà de cette variable'))!, 'Choisir la variable').clic();
  const reponses = b.cartes().flatMap((c) => c.querySelectorAll('.carte-constat-reponse')).map((r) => r.textContent).join(' | ');
  assert.match(reponses, /puce\/texte/);
  assert.doesNotMatch(reponses, /puce\/survol/);
});
