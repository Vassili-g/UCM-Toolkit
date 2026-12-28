/** Les dossiers sans alias demandent une décision commune et partagent le compte du contrôle. Noms inventés. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as alias from '../src/controles/aliasEntreCollections.js';
import type { CatalogueDeReference, VariableDuCatalogue } from '../src/controles/catalogue.js';

const modes = [{ id: 'a', nom: 'Atelier' }, { id: 'b', nom: 'Boreal' }];
const regle: alias.RegleDAlias = { source: 'Mise en page', cible: 'Tailles', type: null };
const variable = (cle: string, nom: string, liee = false): VariableDuCatalogue => ({
  cle, nom, collection: 'source', type: 'FLOAT', etat: 'presente',
  valeurs: Object.fromEntries(modes.map(({ id }) => [id, liee ? { alias: 'taille' } : { valeur: 12 }])),
});
function fichier(nombre = 24, aliasAilleurs = 150, totalAilleurs = 162): CatalogueDeReference {
  return {
    version: 1, architecture: 'libre', library: null,
    collections: [{ cle: 'source', nom: 'Mise en page', modes, role: null, etat: 'lue' },
      { cle: 'cible', nom: 'Tailles', modes: [modes[0]], role: null, etat: 'lue' }],
    variables: [{ ...variable('taille', '12'), collection: 'cible' },
      ...Array.from({ length: nombre }, (_, i) => variable(`texte${i}`, `texte/${i}`)),
      ...Array.from({ length: totalAilleurs }, (_, i) => variable(`autre${i}`, `autre/${i}`, i < aliasAilleurs))],
  };
}
function verifier(catalogue: CatalogueDeReference, regles: readonly alias.RegleDAlias[] = [regle]) {
  const constats = alias.controlerLesAliasAttendus(catalogue, regles);
  const variables = constats.filter(c => c.faits.genre === 'alias-attendu');
  const questions = constats.filter(c => c.faits.genre === 'dossier-hors-regle');
  assert.equal(alias.compterLesVariablesSignalees(catalogue, regles), variables.length);
  return { variables, questions };
}
test('24 variables sans alias donnent une question et laissent 12 constats', () => {
  const catalogue = fichier();
  const { variables, questions } = verifier(catalogue);
  assert.equal(variables.length, 12);
  assert.equal(questions.length, 1);
  assert.deepEqual(questions[0], {
    id: 'C63:dossier-hors-regle:["Mise en page",null,"texte"]', code: 'C63', type: 'verifier', famille: 'liaisons', variants: [], layers: [],
    faits: { genre: 'dossier-hors-regle', collection: regle.source, cibles: 'Tailles', nombreDeCibles: 1, sorte: 'variable',
      dossier: 'texte', nombre: 24, cles: Array.from({ length: 24 }, (_, i) => `texte${i}`).join('\n'), ailleurs: 150, ailleursSur: 162 },
  });
  assert.deepEqual(alias.dossiersHorsRegle(catalogue, [regle]), [{ source: regle.source, type: null, dossier: 'texte', nombre: 24, ailleurs: 150, ailleursSur: 162 }]);
});
test('voulu retire la question et signaler restaure les 36 constats', () => {
  for (const choix of ['voulu', 'signaler'] as const) {
    const regles = alias.choisirUnDossier([regle], regle.source, null, 'texte', choix);
    const { variables, questions } = verifier(fichier(), regles);
    assert.equal(variables.length, choix === 'voulu' ? 12 : 36);
    assert.equal(questions.length, 0);
    assert.equal(alias.dossiersHorsRegle(fichier(), regles)[0].choix, choix);
    assert.deepEqual(alias.choisirUnDossier(regles, regle.source, null, 'texte', null), [regle]);
  }
});
test('un dossier sans variable de même valeur dans la cible ne pose aucune question et reste dans la Configuration', () => {
  const catalogue = fichier();
  catalogue.variables.filter(v => v.nom.startsWith('texte/')).forEach(v => { v.valeurs = { a: { valeur: 13 }, b: { valeur: 13 } }; });
  assert.equal(verifier(catalogue).questions.length, 0);
  assert.deepEqual(alias.dossiersHorsRegle(catalogue, [regle]).map(d => [d.dossier, d.choix]), [['texte', undefined]]);
  // Une valeur commune dans un seul des deux modes ne suffit pas : la variable ne suivrait pas la règle partout.
  catalogue.variables.find(v => v.cle === 'texte0')!.valeurs = { a: { valeur: 12 }, b: { valeur: 13 } };
  assert.equal(verifier(catalogue).questions.length, 0);
  catalogue.variables.find(v => v.cle === 'texte0')!.valeurs = { a: { valeur: 12 }, b: { valeur: 12 } };
  assert.equal(verifier(catalogue).questions.length, 1);
});
test('le seuil porte sur trois variables et trois quarts ailleurs', () => {
  assert.equal(verifier(fichier(2, 75, 100)).questions.length, 0);
  assert.equal(verifier(fichier(3, 74, 100)).questions.length, 0);
  assert.equal(verifier(fichier(3, 75, 100)).questions.length, 1);
});
test('un alias dans un seul mode interdit le candidat, même transitif', () => {
  const catalogue = fichier();
  catalogue.variables.find(v => v.cle === 'texte0')!.valeurs!.b = { alias: 'taille' };
  assert.equal(verifier(catalogue).questions.length, 0);
  catalogue.variables.find(v => v.cle === 'texte0')!.valeurs!.b = { alias: 'autre0' };
  assert.equal(verifier(catalogue).questions.length, 0);
});
test('le dossier racine absorbe ses enfants et chaque voisin compte dans l’extérieur de l’autre', () => {
  const catalogue = fichier();
  catalogue.variables.filter(v => v.nom.startsWith('texte/')).forEach((v, i) => { v.nom = `texte/${i < 12 ? 'titre' : 'corps'}/${i}`; });
  assert.deepEqual(alias.dossiersHorsRegle(catalogue, [regle]).map(d => d.dossier), ['texte']);
  const voisins = fichier(24, 3, 4);
  voisins.variables.push(...Array.from({ length: 24 }, (_, i) => variable(`image${i}`, `image/${i}`)));
  const { questions } = verifier(voisins);
  assert.equal(questions.length, 2);
  assert.ok(questions.every(c => c.faits.ailleurs === 3 && c.faits.ailleursSur === 28));
});
test('une collection entière sans alias ne donne aucune question', () => {
  assert.equal(verifier(fichier(24, 0, 0)).questions.length, 0);
  assert.equal(verifier(fichier(24, 0, 162)).questions.length, 0);
});
test('un choix garde son effet et sa ligne même sous les seuils', () => {
  const regles = alias.choisirUnDossier([regle], regle.source, null, 'texte', 'voulu');
  const catalogue = fichier(2, 0, 2);
  assert.equal(verifier(catalogue, regles).variables.length, 2);
  assert.deepEqual(alias.dossiersHorsRegle(catalogue, regles), [{ source: regle.source, type: null, dossier: 'texte', nombre: 2, ailleurs: 0, ailleursSur: 2, choix: 'voulu' }]);
});
test('un dossier répondu dit qu’une de ses variables a reçu un alias depuis', () => {
  const regles = alias.choisirUnDossier([regle], regle.source, null, 'texte', 'voulu');
  const catalogue = fichier();
  catalogue.variables[1] = variable('texte0', 'texte/0', true);
  assert.equal(alias.dossiersHorsRegle(catalogue, regles)[0].avecAlias, true);
  assert.equal(alias.dossiersHorsRegle(fichier(), regles)[0].avecAlias, undefined);
});
test('les choix se lisent sans casser les anciennes règles et écartent les entrées mal formées', () => {
  assert.deepEqual(alias.lireLesReglesDAlias([regle]), [regle]);
  const dossiers = [{ dossier: 'texte', choix: 'voulu' as const }];
  const lues = alias.lireLesReglesDAlias([{ ...regle, dossiers: [...dossiers, null, { dossier: '', choix: 'voulu' }, { dossier: 'x', choix: 'non' }, { choix: 'signaler' }] }]);
  assert.deepEqual(lues[0].dossiers, dossiers);
  assert.deepEqual(alias.lireLesReglesDAlias(JSON.parse(alias.texteDesReglesDAlias(lues))), lues);
  assert.equal(alias.lireLesReglesDAlias([{ ...regle, dossiers: 'texte' }])[0].dossiers, undefined);
});
test('deux cibles partagent les choix et leur union juge les variables', () => {
  const catalogue = fichier();
  catalogue.collections.push({ cle: 'seconde', nom: 'Couleurs', modes: [modes[0]], etat: 'lue', role: null });
  catalogue.variables.push({ ...variable('seconde', 'atelier/bleu/500'), collection: 'seconde' });
  catalogue.variables.find(v => v.cle === 'autre0')!.valeurs = { a: { alias: 'seconde' }, b: { alias: 'seconde' } };
  const regles = [regle, { ...regle, cible: 'Couleurs' }];
  assert.equal(verifier(catalogue, regles).questions[0].faits.nombreDeCibles, 2);
  const choisies = alias.choisirUnDossier(regles, regle.source, null, 'texte', 'voulu');
  assert.ok(choisies.every(r => r.dossiers?.[0].choix === 'voulu'));
  assert.deepEqual(alias.regrouperLesReglesDAlias(choisies)[0].dossiers, [{ dossier: 'texte', choix: 'voulu' }]);
  assert.equal(verifier(catalogue, choisies).variables.length, 12);
});
test('les types absents des cibles et les variables non présentes ne votent pas', () => {
  const catalogue = fichier(2, 3, 4);
  catalogue.variables.push({ ...variable('absente', 'texte/absente'), etat: 'non-chargee' }, { ...variable('texte', 'texte/chaine'), type: 'STRING' });
  assert.equal(verifier(catalogue).questions.length, 0);
  assert.deepEqual(alias.dossiersHorsRegle({ ...catalogue, architecture: undefined }, [regle]), []);
  assert.equal(verifier({ ...catalogue, architecture: undefined }).variables.length, 0);
});

test('la Configuration et le compte ne lisent pas les valeurs des candidats', () => {
  const catalogue = fichier();
  Object.defineProperty(catalogue.variables[0], 'valeurs', { get() { throw new Error('Une recherche de candidats a été lancée'); } });
  assert.equal(alias.dossiersHorsRegle(catalogue, [regle])[0].nombre, 24);
  assert.equal(alias.compterLesVariablesSignalees(catalogue, [regle]), 12);
});

test('le compte partage le jugement des valeurs nulles et des alias illisibles', () => {
  const catalogue = fichier(0, 0, 0);
  catalogue.variables.push(
    { ...variable('nulle', 'nulle'), valeurs: { a: { valeur: null } } },
    { ...variable('inconnue', 'inconnue'), valeurs: { a: { alias: 'absente' } } },
    { ...variable('exterieure', 'exterieure'), valeurs: { a: { alias: 'ailleurs' } } },
    { ...variable('ailleurs', 'ailleurs'), collection: 'hors-regle' },
  );
  assert.deepEqual(verifier(catalogue).variables.map(c => c.faits.cle), ['exterieure']);
});

test('un choix ne change ni une autre source ni un autre type et le préfixe reste strict', () => {
  const couleur: alias.RegleDAlias = { ...regle, type: 'COLOR' };
  const autre: alias.RegleDAlias = { ...regle, source: 'Autre' };
  const choisies = alias.choisirUnDossier([regle, couleur, autre], regle.source, null, 'texte', 'voulu');
  assert.equal(choisies.find(r => r.source === autre.source)!.dossiers, undefined);
  assert.equal(choisies.find(r => r.type === 'COLOR')!.dossiers, undefined);
  const catalogue = fichier();
  catalogue.variables.push(variable('racine', 'texte'), variable('voisin', 'texte-copie/1'));
  assert.equal(verifier(catalogue, choisies).variables.length, 14);
});

test('la réponse à une question reste applicable dans un dossier à signaler', () => {
  const catalogue = fichier(3, 9, 9);
  catalogue.variables.push({ ...catalogue.variables[0], cle: 'autre-taille' });
  catalogue.variables.find(v => v.cle === 'autre1')!.valeurs = { a: { alias: 'autre-taille' }, b: { alias: 'autre-taille' } };
  const regles = alias.choisirUnDossier([regle], regle.source, null, 'texte', 'signaler');
  const constat = verifier(catalogue, regles).variables[0];
  assert.equal(constat.question?.candidats.length, 2);
  assert.equal(alias.corrigerLaQuestionDAlias(catalogue, constat, 'taille').length, 2);
});

test('la réponse sur un dossier vaut pour ses sous-dossiers, et une question y reste applicable', () => {
  const catalogue = fichier(3, 9, 9);
  catalogue.variables = catalogue.variables.map(v => v.cle.startsWith('texte') ? { ...v, nom: `composant/barre/${v.cle}` } : v.cle === 'autre0' ? { ...v, nom: 'composant/autre' } : v);
  catalogue.variables.push({ ...catalogue.variables[0], cle: 'autre-taille' });
  catalogue.variables.find(v => v.cle === 'autre1')!.valeurs = { a: { alias: 'autre-taille' }, b: { alias: 'autre-taille' } };
  assert.equal(verifier(catalogue).questions[0].faits.dossier, 'composant/barre');
  const duParent = alias.choisirUnDossier([regle], regle.source, null, 'composant', 'signaler');
  assert.equal(verifier(catalogue, duParent).questions.length, 0);
  assert.equal(verifier(catalogue, duParent).variables.length, 3);
  const regles = alias.choisirUnDossier([regle], regle.source, null, 'composant/barre', 'signaler');
  const constat = verifier(catalogue, regles).variables[0];
  assert.equal(alias.corrigerLaQuestionDAlias(catalogue, constat, 'taille').length, 2);
});
