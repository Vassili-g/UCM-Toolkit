/** C22 distingue un mot partagé par une valeur entière d'un token manquant. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { proposerLesCorrections } from '../src/controles/corrections.js';
import { controlerMapping } from '../src/controles/mapping.js';
import { phraseDeConstat } from '../src/controles/phrasesDesConstats.js';
import { structureLibre } from './aides/structuresLibres.js';

function jeton() {
  const jeu = structureLibre('B');
  jeu.releve.jeu.nom = 'Jeton';
  jeu.releve.proprietes = [
    { nom: 'Teinte', type: 'VARIANT', valeurs: ['Bleu', 'Vert'], defaut: 'Bleu' },
    { nom: 'Forme', type: 'VARIANT', valeurs: ['Plate', 'Bombee', 'Ronde'], defaut: 'Plate' },
  ];
  const modele = jeu.releve.variants[0];
  const ajouter = (teinte: string, forme: string) => {
    const nom = `jeton/${teinte.toLowerCase()}/${forme.toLowerCase()}/fond`;
    const token = jeu.couleur(nom); token.nom = nom;
    return token;
  };
  for (const teinte of ['Bleu', 'Vert']) for (const forme of ['Plate', 'Bombee']) ajouter(teinte, forme);
  jeu.releve.variants = ['Bleu', 'Vert'].flatMap((teinte) => ['Plate', 'Bombee', 'Ronde'].map((forme) => {
    const id = `${teinte}-${forme}`;
    return { ...modele, id, nom: `Teinte=${teinte}, Forme=${forme}`, valeurs: { Teinte: teinte, Forme: forme },
      layers: [{ ...modele.layers[1], id: `${id}-fond`, parent: null, liaisons: [] }] };
  }));
  const lier = (id: string, teinte: string, forme: string) => {
    const layer = jeu.releve.variants.find((v) => v.id === id)!.layers[0];
    const nom = `jeton/${teinte.toLowerCase()}/${forme.toLowerCase()}/fond`;
    layer.liaisons = [{ champ: 'fills', indice: 0, porteur: layer.id, variable: { id: nom, cle: nom, nom, collection: 'Tokens', distante: false } }];
  };
  for (const v of jeu.releve.variants) lier(v.id, v.valeurs.Teinte, v.valeurs.Forme === 'Ronde' ? 'Bombee' : v.valeurs.Forme);
  const analyser = () => proposerLesCorrections(jeu.releve, jeu.catalogue, controlerMapping(jeu.releve, jeu.catalogue)).filter((c) => c.code === 'C22');
  return { ...jeu, ajouter, lier, analyser };
}

test('Ronde reprend partout Bombee : une question recommande le mot pour les deux variantes', () => {
  const jeu = jeton();
  const constats = jeu.analyser();
  assert.equal(constats.length, 1);
  const [c] = constats;
  assert.equal(c.id, 'C22:mot:Forme:Ronde');
  assert.equal(c.type, 'corriger');
  assert.deepEqual(c.variants, ['Bleu-Ronde', 'Vert-Ronde']);
  assert.deepEqual(c.layers, ['Bleu-Ronde-fond', 'Vert-Ronde-fond']);
  assert.deepEqual(c.question?.candidats, [
    { cle: 'Forme\u0000Ronde', nom: 'Forme = Ronde prend le mot bombee', recommande: true },
    { cle: '', nom: 'Aucun' },
  ]);
  jeu.catalogue.motsDesVariants = { Forme: { Ronde: 'bombee' } };
  assert.deepEqual(jeu.analyser(), []);
});

test('Ronde mélange Bombee et Plate : chaque liaison garde son constat', () => {
  const jeu = jeton(); jeu.lier('Vert-Ronde', 'Vert', 'Plate');
  const constats = jeu.analyser();
  assert.equal(constats.length, 2);
  assert.ok(constats.every((c) => !c.id.startsWith('C22:mot:')));
});

test('une seule variante Ronde reprend Bombee : la phrase reste au singulier', () => {
  const jeu = jeton(); jeu.releve.variants = jeu.releve.variants.filter((v) => v.id !== 'Vert-Ronde');
  const c = jeu.analyser()[0];
  const phrase = phraseDeConstat(c, { composant: 'Jeton', variants: jeu.releve.variants, layers: new Map() });
  assert.match(JSON.stringify(phrase), /La variante Forme = Ronde lie les tokens de bombee/);
});

test('Ronde possède un token pour Bleu seulement : aucun regroupement', () => {
  const jeu = jeton(); jeu.ajouter('Bleu', 'Ronde');
  assert.equal(jeu.analyser().length, 2);
  assert.ok(jeu.analyser().every((c) => !c.id.startsWith('C22:mot:')));
});

test('une autre liaison de Ronde porte un mot inconnu au même rang : aucun regroupement', () => {
  const jeu = jeton(); jeu.ajouter('Vert', 'Souple');
  const layer = jeu.releve.variants.find((v) => v.id === 'Vert-Ronde')!.layers[0];
  const liaison = { ...layer.liaisons[0], variable: { ...layer.liaisons[0].variable,
    nom: 'jeton/vert/souple/fond', cle: 'jeton/vert/souple/fond' } };
  layer.liaisons.push(liaison);
  assert.ok(jeu.analyser().every((c) => !c.id.startsWith('C22:mot:')));
});

test('le mot déclaré pour Bombee devient le candidat commun de Ronde', () => {
  const jeu = jeton(); jeu.catalogue.motsDesVariants = { Forme: { Bombee: 'souple' } };
  for (const token of jeu.catalogue.variables) token.nom = token.nom.replace('/bombee/', '/souple/');
  for (const v of jeu.releve.variants) for (const layer of v.layers) for (const liaison of layer.liaisons) {
    liaison.variable.nom = liaison.variable.nom.replace('/bombee/', '/souple/');
  }
  assert.equal(jeu.analyser()[0]?.question?.candidats[0].nom, 'Forme = Ronde prend le mot souple');
});

test('Vert Plate sans token frère : la question et sa phrase nomment le token absent', () => {
  const jeu = jeton(); jeu.lier('Vert-Plate', 'Bleu', 'Plate');
  jeu.catalogue.variables = jeu.catalogue.variables.filter((v) => v.nom !== 'jeton/vert/plate/fond');
  const c = jeu.analyser().find((c) => c.variants.includes('Vert-Plate'))!;
  assert.deepEqual(c.question?.candidats, []);
  assert.equal(c.faits.attendu, 'jeton/vert/plate/fond');
  const phrase = phraseDeConstat(c, { composant: 'Jeton', variants: jeu.releve.variants, layers: new Map() });
  assert.match(JSON.stringify(phrase), /jeton\/vert\/plate\/fond/);
});

test('la structure UCM conserve son partage sans token frère et ne regroupe rien', () => {
  const jeu = jeton(); delete jeu.catalogue.architecture;
  assert.deepEqual(jeu.analyser(), []);
});
