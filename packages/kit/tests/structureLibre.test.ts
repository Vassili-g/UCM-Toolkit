/** La reconnaissance libre et C25, C29, C24 et C81 suivent les trois rangements sans grammaire UCM. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clesDesTokensDeCouleurAttendus, clesDesTokensDeTailleAttendus, proposerLesCorrections } from '../src/controles/corrections.js';
import { candidatsDeModele, proposerLaPropagation } from '../src/controles/propagation.js';
import { convientALaVariante, nomLibrePourLaVariante, segmentDeValeurLibre, varianteSansTokenLibre, tokensDuComposant, tokensDuComposantParEtapes, variablesDuComposantLibre, choixDeCollectionsApplicable } from '../src/controles/nommage.js';
import { couleurLibre, FORMES_LIBRES, structureLibre } from './aides/structuresLibres.js';
import { CONSTATS_DE_LA_STRUCTURE_LIBRE, avecLeMotDeLaValeur, avecLePremierMotDeLaValeur, estUnTokenDuComposantLibre, motsDeLaValeur, variantesLibresAConfigurer } from '../src/controles/index.js';
import { controlerMapping } from '../src/controles/mapping.js';
import type { MotsDesVariants } from '../src/controles/catalogue.js';

function alertAvecMots(mots = { Severity: { success: 'positive', warning: 'caution', error: 'danger' } } as MotsDesVariants) {
  const jeu = structureLibre('C');
  jeu.releve.jeu.nom = 'Alert';
  jeu.releve.proprietes = [{ nom: 'Severity', type: 'VARIANT', valeurs: ['info', 'success', 'warning', 'error'], defaut: 'info' }];
  const modele = jeu.releve.variants[0];
  jeu.releve.variants = ['info', 'success', 'warning', 'error'].map((valeur) => ({
    ...modele, id: valeur, nom: `Severity=${valeur}`, valeurs: { Severity: valeur },
    layers: modele.layers.map((layer, rang) => ({ ...layer, id: `${valeur}-${rang}`, parent: rang === 0 ? null : `${valeur}-0`, liaisons: [] })),
  }));
  jeu.catalogue.collections[0].nom = 'Tokens';
  Object.assign(jeu.catalogue, { collectionsDuComposant: ['Tokens/feedback'], motsDesVariants: mots });
  for (const mot of ['info', 'positive', 'caution', 'danger']) {
    const token = jeu.couleur(mot); token.nom = `feedback/${mot}/background`;
  }
  const lier = (valeur: string, mot: string) => {
    const variable = jeu.catalogue.variables.find((v) => v.cle === mot)!;
    const layer = jeu.releve.variants.find((v) => v.id === valeur)!.layers[1];
    layer.liaisons.push({ champ: 'fills', indice: 0, porteur: layer.id, variable: { id: mot, cle: mot, nom: variable.nom, collection: 'Tokens', distante: false } });
  };
  const analyser = () => proposerLesCorrections(jeu.releve, jeu.catalogue, controlerMapping(jeu.releve, jeu.catalogue));
  return { ...jeu, lier, analyser };
}

test('5.7-B : les mots reconnaissent chaque valeur au même rang', () => {
  assert.ok(CONSTATS_DE_LA_STRUCTURE_LIBRE.includes('C22'));
  for (const avec of [false, true]) {
    const jeu = alertAvecMots(avec ? undefined : {});
    const tokens = tokensDuComposant(jeu.releve, jeu.catalogue);
    assert.deepEqual(tokens.filter((t) => t.valeursLibres?.length).map((t) => t.variable.cle), avec ? ['info', 'positive', 'caution', 'danger'] : ['info']);
    if (avec) for (const variant of jeu.releve.variants) assert.equal(tokens.filter((t) => convientALaVariante(t, variant)).length, 1);
  }
});

for (const cas of ['exact', 'sans-mot', 'double', 'absent', 'autre-type', 'autre-collection'] as const) test(`5.7-B : C22 libre ${cas}`, () => {
  const jeu = alertAvecMots(cas === 'sans-mot' ? { Severity: { error: 'danger' } } : undefined);
  jeu.lier('success', 'danger');
  const cible = jeu.catalogue.variables.find((v) => v.cle === 'positive')!;
  if (cas === 'double') jeu.catalogue.variables.push({ ...cible, cle: 'positive-2' });
  if (cas === 'absent') cible.etat = 'inaccessible';
  if (cas === 'autre-type') cible.type = 'FLOAT';
  if (cas === 'autre-collection') cible.collection = 'Btn';
  const constat = jeu.analyser().find((c) => c.code === 'C22' && c.variants.includes('success'));
  assert.ok(constat);
  assert.equal(constat.correction?.apres.cle, cas === 'exact' ? 'positive' : undefined);
  assert.equal(!!constat.question, cas !== 'exact');
  if (cas === 'exact') assert.equal(constat.faits.mot, 'positive');
});

test('5.7-B : Aucun token retire les demandes et les modèles de cette valeur', () => {
  const jeu = alertAvecMots({ Severity: { success: 'positive', warning: 'caution', error: null } });
  jeu.lier('error', 'positive');
  assert.equal(jeu.analyser().some((c) => c.variants.includes('error') && (c.correction || c.question)), false);
  assert.deepEqual(proposerLaPropagation(jeu.releve, jeu.catalogue, 'error'), []);
  assert.deepEqual(candidatsDeModele(jeu.releve, jeu.catalogue), []);
  jeu.lier('success', 'positive');
  assert.equal(proposerLaPropagation(jeu.releve, jeu.catalogue, 'success').some((c) => c.variants.includes('error')), false);
});

test('5.7-B : C24 et C81 reprennent les mots de la reconnaissance libre', () => {
  const jeu = alertAvecMots(); jeu.lier('info', 'info');
  assert.deepEqual(proposerLaPropagation(jeu.releve, jeu.catalogue, 'info').map((c) => c.correction?.apres.cle), ['positive', 'caution', 'danger']);
  assert.equal(candidatsDeModele(jeu.releve, jeu.catalogue)[0]?.liaisons, 3);
});

test('5.7-B : sans valeur reconnue, seuls les segments variables de frères sont proposés', () => {
  const jeu = alertAvecMots({});
  jeu.releve.proprietes[0].valeurs = ['success', 'warning', 'error'];
  jeu.releve.variants = jeu.releve.variants.filter((v) => v.id !== 'info');
  const collections = [{ nom: 'Tokens', variables: jeu.catalogue.variables.filter((v) => v.cle !== 'info') }];
  const choix = variantesLibresAConfigurer(jeu.releve, collections, ['Tokens/feedback']);
  assert.deepEqual(choix[0].valeurs[0], { nom: 'success', memeNom: false, mots: ['positive', 'caution', 'danger'] });
  assert.deepEqual(variantesLibresAConfigurer(jeu.releve, collections, [])[0].valeurs[0].mots, []);
});

test('5.7-B : les listes gardent le mot choisi et retirent les mots pris par les autres valeurs', () => {
  const jeu = alertAvecMots();
  const listes = variantesLibresAConfigurer(jeu.releve, [{ nom: 'Tokens', variables: jeu.catalogue.variables }], ['Tokens/feedback'], { Severity: { success: 'positive' } });
  assert.deepEqual(listes[0].valeurs.map((v) => v.mots), [[], ['positive', 'caution', 'danger'], ['caution', 'danger'], ['caution', 'danger']]);
});

test('5.7-B : C22 garde la casse du token frère pour le mot déclaré', () => {
  const jeu = alertAvecMots(); jeu.lier('success', 'danger');
  jeu.catalogue.variables.find((v) => v.cle === 'positive')!.nom = 'feedback/Positive/background';
  assert.equal(jeu.analyser().find((c) => c.code === 'C22')?.correction?.apres.nom, 'feedback/Positive/background');
});

test('5.7-B : un segment partagé qui convient à une propriété ne reçoit pas C22', () => {
  const jeu = alertAvecMots(); jeu.lier('success', 'danger');
  jeu.releve.proprietes.push({ nom: 'Aspect', type: 'VARIANT', valeurs: ['error'], defaut: 'error' });
  jeu.releve.variants.forEach((v) => { v.valeurs.Aspect = 'error'; });
  Object.assign(jeu.catalogue, { motsDesVariants: { Severity: { success: 'positive', error: 'danger' }, Aspect: { error: 'danger' } } });
  assert.equal(jeu.analyser().some((c) => c.code === 'C22'), false);
});

test('la reconnaissance libre lit chaque segment ou la collection avec la forme du jeu', () => {
  for (const [nom, collection] of [
    ['composants/carte-info/accent/survol/fond', 'Couleurs'],
    ['CARTE_INFO/taille/petite/radius', 'Tokens'],
    ['Accent/Survol/Fill', 'Carte Info'],
  ]) assert.equal(estUnTokenDuComposantLibre(nom, collection, 'Carte info'), true);
  assert.equal(estUnTokenDuComposantLibre('composants/carte-infos/fond', 'Couleurs', 'Carte info'), false);
  assert.equal(estUnTokenDuComposantLibre('carte-info-accent-survol-bg', 'Tokens', 'Carte info'), false);
});

for (const forme of FORMES_LIBRES) {
  const constat = (jeu: ReturnType<typeof structureLibre>, code = 'C25') => {
    const trouve = proposerLesCorrections(jeu.releve, jeu.catalogue, []).find((c) => c.code === code && c.layers.includes(jeu.layer.id));
    assert.ok(trouve, `${code} sur Fond`);
    return trouve;
  };
  test(`${forme} C25 choisit le token du composant et du variant`, () => {
    const jeu = structureLibre(forme);
    jeu.couleur('cible');
    jeu.couleur('repos', 'accent', 'repos', '445566');
    const autre = jeu.couleur('autre');
    autre.nom = 'autre/accent/survol/fond'; autre.collection = 'Autre';
    const c = constat(jeu);
    assert.equal(c.correction?.apres.cle, 'cible');
    assert.equal(c.correction?.aRelire.regle, 'Le token du composant porte la même couleur que la peinture, dans le mode du calque.');
    assert.equal(c.question, undefined);
  });
  test(`${forme} C25 pose une question pour deux couleurs exactes`, () => {
    const jeu = structureLibre(forme);
    jeu.couleur('fond'); jeu.couleur('bord', 'accent', 'survol', '112233', 'bord');
    const c = constat(jeu);
    assert.equal(c.correction, undefined);
    assert.deepEqual(c.question?.candidats.map((c) => c.cle), ['fond', 'bord']);
  });
  test(`${forme} C25 ne propose rien pour un canal différent`, () => {
    const jeu = structureLibre(forme);
    jeu.couleur('fond'); jeu.layer.peintures[0].couleur = couleurLibre('112234');
    const c = constat(jeu);
    assert.equal(c.correction, undefined); assert.equal(c.question, undefined);
  });
  for (const [mode, peinture, attendue] of [[undefined, '112233', true], ['sombre', '112233', false], ['sombre', '000000', true]] as const) {
    test(`${forme} C25 compare le mode ${mode ?? 'par défaut'} avec ${peinture}`, () => {
      const jeu = structureLibre(forme);
      const token = jeu.couleur('fond'); token.valeurs!.sombre = { valeur: couleurLibre('000000') };
      if (mode) jeu.layer.modesExplicites = { [token.collection]: mode };
      jeu.layer.peintures[0].couleur = couleurLibre(peinture);
      const c = constat(jeu);
      assert.equal(c.correction?.apres.cle, attendue ? 'fond' : undefined);
      assert.equal(c.question, undefined);
    });
  }
  test(`${forme} C25 charge les candidats non chargés du variant`, () => {
    const jeu = structureLibre(forme);
    const token = jeu.couleur('fond'); token.etat = 'non-chargee'; delete token.valeurs;
    jeu.couleur('repos', 'accent', 'repos');
    assert.deepEqual(clesDesTokensDeCouleurAttendus(jeu.releve, jeu.catalogue), ['fond']);
  });
  test(`${forme} C25 suit les alias et le mode du plus proche ancêtre`, () => {
    const jeu = structureLibre(forme);
    const token = jeu.couleur('fond');
    token.valeurs = { clair: { alias: 'source' }, sombre: { alias: 'source' } };
    const source = jeu.couleur('source', 'accent', 'repos');
    source.valeurs!.sombre = { valeur: couleurLibre('000000') };
    const parent = { ...jeu.variant.layers[0], id: 'parent', parent: jeu.variant.id, modesExplicites: { [token.collection]: 'sombre' } };
    jeu.variant.layers.push(parent); jeu.layer.parent = parent.id;
    jeu.layer.peintures[0].couleur = couleurLibre('000000');
    assert.equal(constat(jeu).correction?.apres.cle, 'fond');
  });
  test(`${forme} C25 prend le défaut déclaré avant le premier mode`, () => {
    const jeu = structureLibre(forme);
    const token = jeu.couleur('fond'); token.valeurs!.sombre = { valeur: couleurLibre('000000') };
    jeu.catalogue.collections.find((c) => c.cle === token.collection)!.modeParDefaut = 'sombre';
    jeu.layer.peintures[0].couleur = couleurLibre('000000');
    assert.equal(constat(jeu).correction?.apres.cle, 'fond');
  });
  test(`${forme} C25 arrondit les canaux et l'alpha effectif à huit bits`, () => {
    const jeu = structureLibre(forme);
    const token = jeu.couleur('fond');
    token.valeurs = { clair: { valeur: { ...couleurLibre(), a: 0.2 } }, sombre: { valeur: { ...couleurLibre(), a: 0.2 } } };
    jeu.layer.peintures[0].couleur!.r += 0.1 / 255;
    jeu.layer.peintures[0].couleur!.a = 0.999; jeu.layer.peintures[0].opacite = 0.2;
    assert.equal(constat(jeu).correction?.apres.cle, 'fond');
  });
  // L'opacité de la peinture multiplie le seul alpha de la peinture : 0,5 × 0,5 donne 0,25, que seul un token d'alpha 0,25 rend.
  for (const [alpha, attendue] of [[0.25, true], [0.5, false], [1, false]] as const) {
    test(`${forme} C25 compare l'alpha effectif ${alpha}`, () => {
      const jeu = structureLibre(forme);
      const token = jeu.couleur('fond');
      token.valeurs = { clair: { valeur: { ...couleurLibre(), a: alpha } }, sombre: { valeur: { ...couleurLibre(), a: alpha } } };
      jeu.layer.peintures[0].couleur!.a = 0.5; jeu.layer.peintures[0].opacite = 0.5;
      const c = constat(jeu);
      assert.equal(c.correction?.apres.cle, attendue ? 'fond' : undefined);
      assert.equal(c.question, undefined);
    });
  }
  for (const cas of ['exact', 'double', 'proche'] as const) {
    test(`${forme} C29 traite le rayon ${cas}`, () => {
      const jeu = structureLibre(forme);
      jeu.layer.valeursEnDur = [{ champ: 'cornerRadius', valeur: 4 }];
      jeu.taille('petite', cas === 'proche' ? 5 : 4);
      jeu.taille('grande', 8, 'grande');
      if (cas === 'double') jeu.taille('seconde', 4, 'petite', 'autre');
      const c = constat(jeu, 'C29');
      assert.equal(c.correction?.apres.cle, cas === 'exact' ? 'petite' : undefined);
      assert.deepEqual(c.question?.candidats.map((c) => c.cle), cas === 'double' ? ['petite', 'seconde'] : undefined);
      assert.deepEqual(clesDesTokensDeTailleAttendus(jeu.releve, jeu.catalogue), cas === 'double' ? ['petite', 'grande', 'seconde'] : ['petite', 'grande']);
    });
  }
  test(`${forme} C24 et C81 propagent le ton du variant visé`, () => {
    const jeu = structureLibre(forme);
    const source = jeu.couleur('accent'); jeu.couleur('neutre', 'neutre');
    jeu.layer.liaisons.push({ champ: 'fills', indice: 0, porteur: jeu.layer.id, variable: { id: 'accent', cle: source.cle, nom: source.nom, collection: source.collection, distante: false } });
    const propositions = proposerLaPropagation(jeu.releve, jeu.catalogue, jeu.variant.id);
    assert.equal(propositions[0]?.correction?.apres.cle, 'neutre');
    assert.equal(candidatsDeModele(jeu.releve, jeu.catalogue)[0]?.liaisons, 1);
  });
  test(`${forme} sans architecture libre les noms restent hors UCM`, () => {
    const jeu = structureLibre(forme);
    jeu.couleur('fond'); jeu.taille('petite', 4); delete jeu.catalogue.architecture;
    assert.deepEqual(tokensDuComposant(jeu.releve, jeu.catalogue), []);
    assert.equal(constat(jeu).correction, undefined);
  });
  test(`${forme} les voies de lecture des tokens libres concordent`, () => {
    const jeu = structureLibre(forme); jeu.couleur('fond');
    const calcul = tokensDuComposantParEtapes(jeu.releve, jeu.catalogue);
    let etape = calcul.next(); while (!etape.done) etape = calcul.next();
    assert.equal(etape.value.length, 1);
    assert.deepEqual(etape.value, tokensDuComposant(jeu.releve, jeu.catalogue));
    assert.deepEqual(etape.value[0].lecture, []);
  });
}

test('Un segment libre peut désigner les valeurs de deux propriétés', () => {
  const jeu = structureLibre('B');
  jeu.releve.proprietes.push({ nom: 'Aspect', type: 'VARIANT', valeurs: ['Accent', 'Uni'], defaut: 'Uni' });
  jeu.couleur('fond');
  const token = tokensDuComposant(jeu.releve, jeu.catalogue)[0];
  assert.deepEqual(token.valeursLibres, [{ rang: 2, proprietes: ['Ton', 'Aspect'] }, { rang: 3, proprietes: ['État'] }]);
  assert.ok(convientALaVariante(token, { valeurs: { Ton: 'Neutre', Aspect: 'Accent', État: 'Survol' } }));
  assert.equal(convientALaVariante(token, { valeurs: { Ton: 'Neutre', Aspect: 'Uni', État: 'Survol' } }), false);
  assert.equal(convientALaVariante(token, { valeurs: { Ton: 'Accent', État: 'Repos' } }), false);
});

test('Les valeurs absentes des options se lisent dans les variants et les noms se comparent par formeReconnue', () => {
  const jeu = structureLibre('C');
  jeu.releve.jeu.nom = 'Car te'; jeu.catalogue.collections[0].nom = 'car_te';
  jeu.releve.proprietes.forEach((p) => { delete p.valeurs; });
  jeu.variant.valeurs.Ton = 'Ac cent'; jeu.variant.valeurs.État = 'Sur vol';
  const variable = jeu.couleur('fond'); variable.nom = 'AC_CENT/Sur-vol/Fill';
  const token = tokensDuComposant(jeu.releve, jeu.catalogue)[0];
  assert.ok(convientALaVariante(token, jeu.variant));
  assert.equal(token.valeursLibres?.length, 2);
});

test('La propagation reprend la casse des tokens au même rang puis la valeur de la variante en repli', () => {
  const jeu = structureLibre('B');
  jeu.couleur('accent'); const neutre = jeu.couleur('neutre', 'NEUTRE');
  const tokens = tokensDuComposant(jeu.releve, jeu.catalogue);
  assert.equal(nomLibrePourLaVariante(tokens[0], jeu.releve.variants[1], tokens), neutre.nom);
  assert.equal(nomLibrePourLaVariante(tokens[0], jeu.releve.variants[1], [tokens[0]]), 'carte/plein/Neutre/survol/bg');
});

test('Un token libre sans valeur de variant ne sert pas de modèle', () => {
  const jeu = structureLibre('C'); const token = jeu.couleur('fond'); token.nom = 'Commun/Fill';
  jeu.layer.liaisons.push({ champ: 'fills', indice: 0, porteur: jeu.layer.id, variable: { id: 'fond', cle: token.cle, nom: token.nom, collection: token.collection, distante: false } });
  assert.deepEqual(proposerLaPropagation(jeu.releve, jeu.catalogue, jeu.variant.id), []);
  assert.deepEqual(candidatsDeModele(jeu.releve, jeu.catalogue), []);
});

test('La recherche libre cède après 256 variables hors du composant', () => {
  const jeu = structureLibre('B');
  for (let rang = 0; rang < 512; rang++) { const variable = jeu.couleur(`autre${rang}`); variable.nom = `autre/${rang}`; }
  const calcul = tokensDuComposantParEtapes(jeu.releve, jeu.catalogue);
  let pauses = 0; let etape = calcul.next();
  while (!etape.done) { pauses++; etape = calcul.next(); }
  assert.equal(pauses, 2); assert.deepEqual(etape.value, []);
});

/** Un fichier libre à trois collections : `Couleurs` porte des noms de Carte, `Btn` des noms sans le nom du jeu, `Autre` un nom de Carte hors choix. */
function jeuAvecDesCollections() {
  const jeu = structureLibre('A');
  const dans = (cle: string, nom: string, collection: string) => jeu.catalogue.variables.push({ cle, nom, collection, type: 'COLOR', etat: 'presente', valeurs: {} });
  jeu.couleur('carte-fond');
  dans('carte-seule', 'neutre/repos/fond', 'Couleurs');
  jeu.catalogue.collections.push({ cle: 'Btn', nom: 'Btn', role: null, etat: 'lue', modes: [{ id: 'clair', nom: 'Clair' }] });
  dans('btn-fond', 'accent/survol/fond', 'Btn');
  dans('btn-bord', 'accent/survol/bord', 'Btn');
  dans('autre-carte', 'composants/carte/accent/survol/fond', 'Autre');
  const cles = (choix?: readonly string[]) => {
    const catalogue = choix === undefined ? jeu.catalogue : { ...jeu.catalogue, collectionsDuComposant: choix };
    return tokensDuComposant(jeu.releve, catalogue).map(({ variable }) => variable.cle);
  };
  return { cles };
}

test('Sans choix rangé, la règle 1 reste seule : un choix absent ou vide ne change rien', () => {
  const { cles } = jeuAvecDesCollections();
  assert.deepEqual(cles(), ['carte-fond', 'autre-carte']);
  assert.deepEqual(cles([]), ['carte-fond', 'autre-carte']);
});

test('Une collection non cochée est écartée, même quand un nom y porte celui du jeu', () => {
  const { cles } = jeuAvecDesCollections();
  assert.deepEqual(cles(['Couleurs']), ['carte-fond']);
});

test('Une collection cochée garde seulement les variables qui passent la règle 1 quand il y en a', () => {
  const { cles } = jeuAvecDesCollections();
  assert.deepEqual(cles(['Couleurs', 'Autre']), ['carte-fond', 'autre-carte']);
});

test('Une collection cochée dont aucune variable ne passe la règle 1 tient lieu de collection du composant', () => {
  const { cles } = jeuAvecDesCollections();
  assert.deepEqual(cles(['Btn']), ['btn-fond', 'btn-bord']);
  assert.deepEqual(cles(['Couleurs', 'Btn']), ['carte-fond', 'btn-fond', 'btn-bord']);
});

test('Le choix de collections fait trouver un token que la détection manquait, et la mémoire ne rend pas l’ancien résultat', () => {
  const jeu = structureLibre('A');
  jeu.catalogue.collections.push({ cle: 'Btn', nom: 'Btn', role: null, etat: 'lue', modes: [{ id: 'clair', nom: 'Clair' }] });
  jeu.catalogue.variables.push({ cle: 'btn-fond', nom: 'accent/survol/fond', collection: 'Btn', type: 'COLOR', etat: 'presente', valeurs: {} });
  assert.deepEqual(tokensDuComposant(jeu.releve, jeu.catalogue), []);
  const choisi = { ...jeu.catalogue, collectionsDuComposant: ['Btn'] };
  assert.deepEqual(tokensDuComposant(jeu.releve, choisi).map(({ variable }) => variable.cle), ['btn-fond']);
  assert.deepEqual(tokensDuComposant(jeu.releve, choisi, { types: ['COLOR'] }).map(({ variable }) => variable.cle), ['btn-fond']);
  assert.deepEqual(tokensDuComposant(jeu.releve, choisi, { types: ['FLOAT'] }), []);
});

test('5.7-A : une unité de groupe limite la reconnaissance à ses variables', () => {
  const variables = ['feedback/Alert/base', 'feedback/base', 'button/Alert/base', 'base'].map((nom) => ({ nom }));
  assert.deepEqual(variablesDuComposantLibre('Tokens', variables, 'Alert', ['Tokens/feedback']), [variables[0]]);
  assert.deepEqual(variablesDuComposantLibre('Tokens', variables, 'Alert', ['Tokens']), [variables[0], variables[2]]);
});

test('5.7-A : chaque groupe sans nom du composant donne toutes ses variables', () => {
  const variables = ['feedback/base', 'feedback/button', 'button/Alert/base', 'base'].map((nom) => ({ nom }));
  assert.deepEqual(variablesDuComposantLibre('Tokens', variables, 'Alert', ['Tokens/feedback', 'Tokens/button']), variables.slice(0, 3));
  assert.deepEqual(choixDeCollectionsApplicable(['Tokens/feedback'], ['Tokens']), ['Tokens/feedback']);
});

test('5.7-A : tokensDuComposant applique le choix des groupes du catalogue', () => {
  const jeu = structureLibre('A');
  jeu.catalogue.collections.push({ cle: 'Tokens', nom: 'Tokens', role: null, etat: 'lue', modes: [] });
  jeu.catalogue.variables.push(...['feedback/base', 'button/Carte/base', 'base'].map((nom) => ({ cle: nom, nom, collection: 'Tokens', type: 'COLOR' as const, etat: 'presente' as const, valeurs: {} })));
  const catalogue = { ...jeu.catalogue, collectionsDuComposant: ['Tokens/feedback'] };
  assert.deepEqual(tokensDuComposant(jeu.releve, catalogue).map(({ variable }) => variable.cle), ['feedback/base']);
});

test('variablesDuComposantLibre applique la même règle à une collection de library', () => {
  const noms = [{ nom: 'accent/fond' }, { nom: 'carte/bord' }];
  assert.deepEqual(variablesDuComposantLibre('Tokens', noms, 'Carte'), [{ nom: 'carte/bord' }]);
  assert.deepEqual(variablesDuComposantLibre('Tokens', noms, 'Carte', ['Tokens']), [{ nom: 'carte/bord' }]);
  assert.deepEqual(variablesDuComposantLibre('Tokens', noms, 'Carte', ['Autre']), []);
  assert.deepEqual(variablesDuComposantLibre('Btn', noms.slice(0, 1), 'Carte', ['Btn']), [{ nom: 'accent/fond' }]);
});

test('Un choix dont aucun nom ne désigne une collection lue (collection renommée) est ignoré : la règle 1 vaut seule', () => {
  const { cles } = jeuAvecDesCollections();
  assert.deepEqual(cles(['Btn-ancien-nom']), cles(), 'le choix périmé ne retire aucun token');
  assert.deepEqual(cles(['Btn-ancien-nom', 'Btn']), ['btn-fond', 'btn-bord'], 'un seul nom lu suffit à garder le choix');
  assert.equal(choixDeCollectionsApplicable(['Ancien'], ['Btn', 'Couleurs']), undefined);
  assert.deepEqual(choixDeCollectionsApplicable(['Ancien', 'Btn'], ['Btn']), ['Ancien', 'Btn']);
  assert.equal(choixDeCollectionsApplicable([], ['Btn']), undefined);
  assert.equal(choixDeCollectionsApplicable(undefined, ['Btn']), undefined);
});

test('025 : une valeur garde un mot (chaîne) ou plusieurs (liste), sans doublon, et null cède la place', () => {
  assert.deepEqual(motsDeLaValeur('a'), ['a']);
  assert.deepEqual(motsDeLaValeur(['a', 'b', 'a']), ['a', 'b']);
  assert.deepEqual(motsDeLaValeur(null), []);
  assert.deepEqual(motsDeLaValeur(undefined), []);
  assert.equal(avecLeMotDeLaValeur(undefined, 'a'), 'a');
  assert.equal(avecLeMotDeLaValeur('a', 'a'), 'a');
  assert.deepEqual(avecLeMotDeLaValeur('a', 'b'), ['a', 'b']);
  assert.deepEqual(avecLeMotDeLaValeur(['a', 'b'], 'a'), ['a', 'b']);
  assert.equal(avecLeMotDeLaValeur(null, 'a'), 'a');
  assert.equal(avecLePremierMotDeLaValeur('a', 'c'), 'c');
  assert.deepEqual(avecLePremierMotDeLaValeur(['a', 'b'], 'c'), ['c', 'b']);
  assert.equal(avecLePremierMotDeLaValeur(['a', 'b'], 'b'), 'b');
  assert.equal(avecLePremierMotDeLaValeur(null, 'c'), 'c');
});

test('025 : un mot de la liste vaut la valeur comme un mot seul, pour la reconnaissance et les listes de Configuration', () => {
  const mots = { Severity: { success: ['positive', 'danger'], warning: 'caution', error: null } };
  for (const segment of ['success', 'positive', 'danger']) assert.equal(segmentDeValeurLibre(segment, 'Severity', 'success', mots), true);
  assert.equal(segmentDeValeurLibre('caution', 'Severity', 'success', mots), false);
  assert.equal(segmentDeValeurLibre('caution', 'Severity', 'warning', mots), true);
  assert.equal(varianteSansTokenLibre({ valeurs: { Severity: 'success' } }, mots), false);
  assert.equal(varianteSansTokenLibre({ valeurs: { Severity: 'error' } }, mots), true);
  const jeu = alertAvecMots(mots);
  jeu.lier('success', 'danger');
  assert.equal(jeu.analyser().some((c) => c.code === 'C22' && c.variants.includes('success')), false);
  const autre = alertAvecMots(mots);
  autre.lier('success', 'caution');
  assert.equal(autre.analyser().some((c) => c.code === 'C22' && c.variants.includes('success')), true);
  const listes = variantesLibresAConfigurer(jeu.releve, [{ nom: 'Tokens', variables: jeu.catalogue.variables }], ['Tokens/feedback'], { Severity: { success: ['positive', 'danger'], warning: 'caution' } });
  assert.deepEqual(listes[0].valeurs.map((v) => v.mots), [[], ['positive', 'danger'], ['caution'], []]);
});
