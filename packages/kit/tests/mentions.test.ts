import assert from 'node:assert/strict';
import test from 'node:test';
import type { LayerLu, ReleveDeComposant, VariantLu, WrapperLu } from '../src/controles/releve.js';
import {
  SIGNES,
  SIGNES_DES_TYPES_DE_LAYER,
  VARIANTES_MONTREES_AVANT_LE_RESTE,
  mentionDeComposantImbrique,
  mentionDeLayer,
  mentionDeMode,
  mentionDeVariantes,
  signeDuTypeDeLayer,
  valeursAPrefixer,
  type JeuDeMention,
} from '../src/referentiel/index.js';

type Propriete = ReleveDeComposant['proprietes'][number];
const variante = (nom: string, valeurs: string[]): Propriete => ({ nom, type: 'VARIANT', valeurs, defaut: valeurs[0]! });

/** Pastille : quatre propriétés de variant, aucune valeur n'y est écrite deux fois. */
const PROPRIETES_PASTILLE = [
  variante('Teinte', ['Primaire', 'Neutre', 'Danger']),
  variante('Forme', ['Ronde', 'Carree']),
  variante('Etat', ['Repos', 'Survol', 'Inactif']),
  variante('Taille', ['Petite', 'Moyenne', 'Grande']),
];

/** Le produit des valeurs de chaque propriété : un variant par combinaison, dans l'ordre des propriétés. */
const produit = (proprietes: readonly Propriete[]): Record<string, string>[] =>
  proprietes.reduce<Record<string, string>[]>(
    (acc, p) => acc.flatMap((valeurs) => (p.valeurs ?? []).map((v) => ({ ...valeurs, [p.nom]: v }))),
    [{}],
  );

const jeuDe = (nom: string, proprietes: readonly Propriete[]): JeuDeMention => ({
  jeu: { nom },
  proprietes: [...proprietes],
  variants: produit(proprietes).map((valeurs, i) => ({ id: `${nom}:${i}`, valeurs })),
});

const PASTILLE = jeuDe('Pastille', PROPRIETES_PASTILLE);
const ETIQUETTE = jeuDe('Etiquette', [variante('Type', ['Default', 'Info']), variante('Size', ['Default', 'Large'])]);

const textes = (mention: { segments: readonly { texte: string }[] } | null): string[] => (mention ?? { segments: [] }).segments.map((s) => s.texte);
const variantsOu = (jeu: JeuDeMention, filtre: Partial<Record<string, string[]>>) =>
  jeu.variants.filter((v) => Object.entries(filtre).every(([nom, valeurs]) => valeurs!.includes(v.valeurs[nom]!)));

// 1
test('une variante de Pastille rend ses quatre valeurs sans préfixe', () => {
  const [une] = variantsOu(PASTILLE, { Teinte: ['Primaire'], Forme: ['Ronde'], Etat: ['Repos'], Taille: ['Petite'] });
  const mention = mentionDeVariantes(PASTILLE, [une!]);
  assert.deepEqual(textes(mention), ['Pastille', 'Primaire', 'Ronde', 'Repos', 'Petite']);
  assert.equal(mention.sorte, 'variante');
  assert.equal(mention.role, 'sujet');
  assert.equal(mention.survol, 'Teinte=Primaire, Forme=Ronde, Etat=Repos, Taille=Petite');
  assert.equal(mention.liste, undefined, 'une variante seule n’est pas dépliable');
});

// 2
test('une variante d’Etiquette rend Type=Default et Size=Default, la valeur existant dans deux propriétés', () => {
  const [une] = variantsOu(ETIQUETTE, { Type: ['Default'], Size: ['Default'] });
  const mention = mentionDeVariantes(ETIQUETTE, [une!]);
  assert.deepEqual(textes(mention), ['Etiquette', 'Type=Default', 'Size=Default']);
  assert.equal(mention.survol, 'Type=Default, Size=Default');
});

test('le préfixe se calcule sur le jeu : une valeur citée seule garde son préfixe, une autre n’en prend pas', () => {
  const [info] = variantsOu(ETIQUETTE, { Type: ['Info'], Size: ['Default'] });
  assert.deepEqual(textes(mentionDeVariantes(ETIQUETTE, [info!])), ['Etiquette', 'Info', 'Size=Default']);
  const [grande] = variantsOu(ETIQUETTE, { Type: ['Default'], Size: ['Large'] });
  assert.deepEqual(textes(mentionDeVariantes(ETIQUETTE, [grande!])), ['Etiquette', 'Type=Default', 'Large']);
});

test('la liste d’un jeu de deux variantes écrit Default de la même façon que la variante seule', () => {
  const deux = variantsOu(ETIQUETTE, { Type: ['Default', 'Info'], Size: ['Default'] });
  const mention = mentionDeVariantes(ETIQUETTE, deux);
  assert.deepEqual(textes(mention), ['Etiquette', 'Size=Default', '2 variantes']);
  const entrees = (mention.liste?.visibles ?? []).map(textes);
  assert.deepEqual(entrees, [['Type=Default', 'Size=Default'], ['Info', 'Size=Default']]);
});

test('valeursAPrefixer lit les propriétés du jeu et ignore les propriétés qui ne sont pas des variants', () => {
  const proprietes: ReleveDeComposant['proprietes'] = [
    variante('Type', ['Default', 'Info']),
    variante('Size', ['Default', 'Large']),
    { nom: 'Label', type: 'TEXT', defaut: 'Default' },
    { nom: 'Actif', type: 'BOOLEAN', defaut: true },
  ];
  assert.deepEqual([...valeursAPrefixer(proprietes)], ['Default']);
  assert.deepEqual([...valeursAPrefixer([variante('Type', ['Default', 'Default', 'Info'])])], [], 'une valeur répétée dans une seule propriété ne se préfixe pas');
});

// 3
test('dix-huit variantes de Pastille qui partagent une valeur rendent cette valeur et 18', () => {
  const dixHuit = variantsOu(PASTILLE, { Forme: ['Ronde'], Etat: ['Repos', 'Survol'] });
  assert.equal(dixHuit.length, 18);
  const mention = mentionDeVariantes(PASTILLE, dixHuit);
  assert.deepEqual(textes(mention), ['Pastille', 'Ronde', '18 variantes']);
  assert.equal(mention.sorte, 'variantes');
  assert.equal(mention.survol, undefined);
  const liste = mention.liste;
  assert.ok(liste, 'plusieurs variantes se déplient');
  assert.equal(liste.visibles.length, VARIANTES_MONTREES_AVANT_LE_RESTE);
  assert.equal(liste.visibles.length + liste.autres.length, 18);
  assert.deepEqual(textes(liste.visibles[0]!), ['Primaire', 'Ronde', 'Repos', 'Petite']);
  assert.equal(liste.visibles[0]!.sorte, 'variante');
  assert.equal(liste.visibles[0]!.survol, 'Teinte=Primaire, Forme=Ronde, Etat=Repos, Taille=Petite');
});

test('plusieurs variantes sans valeur commune, sans que le jeu entier soit concerné, rendent le nombre seul', () => {
  const quelques = variantsOu(PASTILLE, { Teinte: ['Primaire', 'Neutre'], Forme: ['Ronde', 'Carree'], Etat: ['Repos'], Taille: ['Petite', 'Grande'] });
  const mention = mentionDeVariantes(PASTILLE, quelques);
  assert.deepEqual(textes(mention), ['Pastille', 'Repos', '8 variantes']);
  const sansCommune = mentionDeVariantes(PASTILLE, [...variantsOu(PASTILLE, { Teinte: ['Primaire'], Forme: ['Ronde'], Etat: ['Repos'], Taille: ['Petite'] }), ...variantsOu(PASTILLE, { Teinte: ['Danger'], Forme: ['Carree'], Etat: ['Inactif'], Taille: ['Grande'] })]);
  assert.deepEqual(textes(sansCommune), ['Pastille', '2 variantes']);
  assert.ok(sansCommune.liste);
});

// 4
test('toutes les variantes de Pastille, sans valeur commune, rendent « toutes les variantes » sans liste', () => {
  const mention = mentionDeVariantes(PASTILLE, PASTILLE.variants);
  assert.deepEqual(textes(mention), ['Pastille', 'toutes les variantes']);
  assert.equal(mention.sorte, 'variantes');
  assert.equal(mention.liste, undefined, 'rien à déplier');
});

test('un jeu dont toutes les variantes partagent une valeur garde cette valeur et le nombre', () => {
  const jeu = jeuDe('Jeton', [variante('Genre', ['Plein']), variante('Taille', ['Petite', 'Grande'])]);
  assert.deepEqual(textes(mentionDeVariantes(jeu, jeu.variants)), ['Jeton', 'Plein', '2 variantes']);
});

test('aucune variante citée rend le composant analysé, au signe du composant', () => {
  const mention = mentionDeVariantes(PASTILLE, []);
  assert.deepEqual(textes(mention), ['Pastille']);
  assert.equal(mention.sorte, 'composant');
  assert.equal(mention.role, 'sujet');
  assert.equal(mention.segments[0]!.signe, 'component');
});

test('une variante répétée dans la citation compte une fois', () => {
  const [une] = PASTILLE.variants;
  const mention = mentionDeVariantes(PASTILLE, [une!, une!]);
  assert.equal(mention.sorte, 'variante');
});

test('le nom et les valeurs d’une variante portent le signe de la variante, rôle sujet', () => {
  const [une] = PASTILLE.variants;
  const mention = mentionDeVariantes(PASTILLE, [une!]);
  assert.equal(mention.segments[0]!.signe, 'variant');
  assert.ok(mention.segments.every((s) => s.role === 'sujet'));
  assert.equal(mention.segments[1]!.genre, 'valeur');
});

// Layers

const calque = (id: string, nom: string, type: string, parent: string | null, plus: Partial<LayerLu> = {}): LayerLu => ({
  id, nom, type, parent, visible: true, opacite: 1,
  dimensions: { x: 0, y: 0, largeur: 16, hauteur: 16 }, peintures: [], liaisons: [], valeursEnDur: [], ...plus,
});
const instanceDe = (nom: string) => ({ cle: `cle-${nom}`, nom, distante: false, pilotee: null });
const variantDe = (id: string, layers: LayerLu[], dansInstances: LayerLu[] = []): VariantLu => ({ id, nom: id, valeurs: {}, layers, dansInstances, modesEffectifs: {} });
const piece = (nom: string, layers: LayerLu[], dansInstances: LayerLu[] = []): WrapperLu => ({
  id: `piece:${nom}`, cle: nom, nom, proprietes: [],
  variants: [{ id: `${nom}:v`, nom: 'v', valeurs: {}, liaisons: [], layers, dansInstances }],
});

// 5
test('Trait dans Pictogramme dans .enveloppePastille rend deux porteurs, pièce puis dépendance', () => {
  const racine = calque('w1', 'Racine', 'FRAME', null);
  const pictogramme = calque('w2', 'Picto', 'INSTANCE', 'w1', { sorte: 'dependance', instanceDe: instanceDe('Pictogramme') });
  const trait = calque('w3', 'Trait', 'VECTOR', 'w2');
  const releve = { variants: [variantDe('p1', [calque('h1', 'Pastille', 'COMPONENT', null)])], wrappers: [piece('.enveloppePastille', [racine, pictogramme], [trait])] };
  const mention = mentionDeLayer(releve, trait);
  assert.deepEqual(textes(mention), ['.enveloppePastille', 'Pictogramme', 'Trait']);
  assert.deepEqual(mention.segments.map((s) => s.genre), ['porteur', 'porteur', 'nom']);
  assert.deepEqual(mention.segments.map((s) => s.role), ['piece', 'dependance', 'layer']);
  assert.equal(mention.segments[2]!.signe, 'vector');
  assert.equal(mention.role, 'layer');
  assert.equal(mention.survol, undefined, 'le chemin complet n’est dit qu’en cas d’ellipse');
});

test('une pièce que l’hôte instancie est un porteur, reconnue par son préfixe quand la sorte manque', () => {
  const enveloppe = calque('h2', 'Enveloppe', 'INSTANCE', 'h1', { instanceDe: instanceDe('.enveloppePastille') });
  const texte = calque('h3', 'Etiquette', 'TEXT', 'h2');
  const releve = { variants: [variantDe('p1', [calque('h1', 'Pastille', 'COMPONENT', null), enveloppe], [texte])] };
  const mention = mentionDeLayer(releve, texte);
  assert.deepEqual(textes(mention), ['.enveloppePastille', 'Etiquette']);
  assert.deepEqual(mention.segments.map((s) => s.role), ['piece', 'layer']);
  assert.equal(mention.segments[1]!.signe, 'text');
});

test('un layer du composant analysé n’a aucun porteur, et un cadre n’en est pas un', () => {
  const cadre = calque('h2', 'Contenu', 'FRAME', 'h1');
  const texte = calque('h3', 'Libelle', 'TEXT', 'h2');
  const releve = { variants: [variantDe('p1', [calque('h1', 'Pastille', 'COMPONENT', null), cadre, texte])] };
  const mention = mentionDeLayer(releve, texte);
  assert.deepEqual(textes(mention), ['Libelle']);
  assert.equal(mention.sorte, 'layer');
});

test('l’instance d’une dépendance, posée par l’hôte, est un layer sans porteur', () => {
  const picto = calque('h2', 'Picto', 'INSTANCE', 'h1', { sorte: 'dependance', instanceDe: instanceDe('Pictogramme') });
  const releve = { variants: [variantDe('p1', [calque('h1', 'Pastille', 'COMPONENT', null), picto])] };
  const mention = mentionDeLayer(releve, picto);
  assert.deepEqual(textes(mention), ['Picto']);
  assert.equal(mention.segments[0]!.signe, 'instance');
});

// 6
test('quatre porteurs rendent le premier, « … » et le dernier, le chemin complet au survol', () => {
  const racine = calque('w1', 'Racine', 'FRAME', null);
  const a = calque('w2', 'A', 'INSTANCE', 'w1', { sorte: 'dependance', instanceDe: instanceDe('Pictogramme') });
  const b = calque('w3', 'B', 'INSTANCE', 'w2', { sorte: 'dependance', instanceDe: instanceDe('Cadre') });
  const c = calque('w4', 'C', 'INSTANCE', 'w3', { sorte: 'dependance', instanceDe: instanceDe('Gabarit') });
  const trait = calque('w5', 'Trait', 'VECTOR', 'w4');
  const releve = { variants: [variantDe('p1', [calque('h1', 'Pastille', 'COMPONENT', null)])], wrappers: [piece('.enveloppePastille', [racine, a, b, c], [trait])] };
  const mention = mentionDeLayer(releve, trait);
  assert.deepEqual(textes(mention), ['.enveloppePastille', '…', 'Gabarit', 'Trait']);
  assert.deepEqual(mention.segments.map((s) => s.genre), ['porteur', 'ellipse', 'porteur', 'nom']);
  assert.equal(mention.survol, '.enveloppePastille › Pictogramme › Cadre › Gabarit › Trait');
});

test('trois porteurs sont aussi abrégés, deux ne le sont pas', () => {
  const racine = calque('w1', 'Racine', 'FRAME', null);
  const a = calque('w2', 'A', 'INSTANCE', 'w1', { sorte: 'dependance', instanceDe: instanceDe('Pictogramme') });
  const b = calque('w3', 'B', 'INSTANCE', 'w2', { sorte: 'dependance', instanceDe: instanceDe('Cadre') });
  const trait = calque('w4', 'Trait', 'VECTOR', 'w3');
  const releve = { variants: [], wrappers: [piece('.enveloppePastille', [racine, a, b], [trait])] };
  assert.deepEqual(textes(mentionDeLayer(releve, trait)), ['.enveloppePastille', '…', 'Cadre', 'Trait']);
  const sansPiece = { variants: [variantDe('p1', [racine, a, b], [trait])] };
  assert.deepEqual(textes(mentionDeLayer(sansPiece, trait)), ['Pictogramme', 'Cadre', 'Trait'], 'deux porteurs, aucune ellipse');
});

test('un parent qui boucle ne fait pas boucler la mention', () => {
  const a = calque('a', 'A', 'INSTANCE', 'b', { sorte: 'dependance', instanceDe: instanceDe('Pictogramme') });
  const b = calque('b', 'B', 'INSTANCE', 'a', { sorte: 'dependance', instanceDe: instanceDe('Cadre') });
  const trait = calque('t', 'Trait', 'VECTOR', 'a');
  const mention = mentionDeLayer({ variants: [variantDe('p1', [a, b, trait])] }, trait);
  assert.equal(mention.segments[mention.segments.length - 1]!.texte, 'Trait');
});

test('un layer absent du relevé se cite sans porteur', () => {
  const orphelin = calque('x', 'Orphelin', 'FRAME', 'inconnu');
  assert.deepEqual(textes(mentionDeLayer({ variants: [] }, orphelin)), ['Orphelin']);
});

test('chaque type de layer a un signe du kit, et un type inconnu n’en a pas', () => {
  const ids = new Set(SIGNES.map((s) => s.id));
  for (const [type, signe] of Object.entries(SIGNES_DES_TYPES_DE_LAYER)) assert.ok(ids.has(signe), `${type} → ${signe}`);
  assert.equal(signeDuTypeDeLayer('TEXT'), 'text');
  assert.equal(signeDuTypeDeLayer('INSTANCE'), 'instance');
  assert.equal(signeDuTypeDeLayer('BOOLEAN_OPERATION'), 'boolean');
  assert.equal(signeDuTypeDeLayer('HEURE_INCONNUE'), undefined);
});

test('une pièce ou une dépendance citée seule porte son rôle et son signe', () => {
  const unePiece = mentionDeComposantImbrique('.enveloppePastille', 'piece-interne');
  assert.equal(unePiece.sorte, 'piece');
  assert.equal(unePiece.role, 'piece');
  assert.deepEqual(textes(unePiece), ['.enveloppePastille']);
  const uneDependance = mentionDeComposantImbrique('Pictogramme', 'dependance');
  assert.equal(uneDependance.sorte, 'dependance');
  assert.equal(uneDependance.role, 'dependance');
  assert.equal(uneDependance.segments[0]!.signe, 'instance');
});

// Modes

// 7
test('trois collections à un mode et une collection Theme rendent le seul mode de Theme', () => {
  const mention = mentionDeMode([
    { collection: 'Primitives', mode: 'Mode 1', modesDeLaCollection: 1, changeLeResultat: true },
    { collection: 'Theme', mode: 'Dark', modesDeLaCollection: 2, changeLeResultat: true },
    { collection: 'Layout', mode: 'Mode 1', modesDeLaCollection: 1, changeLeResultat: true },
    { collection: 'Components', mode: 'Mode 1', modesDeLaCollection: 1, changeLeResultat: true },
  ]);
  assert.ok(mention);
  assert.deepEqual(textes(mention), ['Dark']);
  assert.equal(mention.sorte, 'mode');
  assert.equal(mention.role, 'mode');
  assert.equal(mention.segments[0]!.signe, 'mode');
  assert.equal(mention.survol, 'Collection Theme');
});

test('une collection dont le mode ne change pas le résultat n’est pas citée, et sans reste la mention manque', () => {
  const inutile = { collection: 'Density', mode: 'Compact', modesDeLaCollection: 3, changeLeResultat: false };
  assert.equal(mentionDeMode([inutile]), null);
  assert.equal(mentionDeMode([]), null);
  assert.deepEqual(textes(mentionDeMode([inutile, { collection: 'Theme', mode: 'Light', modesDeLaCollection: 2, changeLeResultat: true }])), ['Light']);
});

test('deux collections qui comptent donnent deux segments dans l’ordre reçu, et les deux collections au survol', () => {
  const mention = mentionDeMode([
    { collection: 'Theme', mode: 'Dark', modesDeLaCollection: 2, changeLeResultat: true },
    { collection: 'Density', mode: 'Compact', modesDeLaCollection: 3, changeLeResultat: true },
  ]);
  assert.deepEqual(textes(mention), ['Dark', 'Compact']);
  assert.equal(mention?.survol, 'Collections Theme, Density');
  assert.equal(mention?.segments[1]!.signe, undefined, 'le signe n’est posé qu’une fois');
});

// Signe vector (Q6)

test('le signe vector est une courbe de Bézier et ses deux points d’ancrage, sans remplissage', () => {
  const vector = SIGNES.find((s) => s.id === 'vector');
  assert.ok(vector);
  assert.match(vector.trace, /<path[^>]* d="[^"]*[CcQqSs]/, 'une courbe');
  assert.equal((vector.trace.match(/<circle|<rect/g) ?? []).length >= 2, true, 'deux points d’ancrage');
  assert.doesNotMatch(vector.trace, /fill="currentColor"/, 'sans remplissage');
  assert.doesNotMatch(vector.trace, /M8 2 12\.5 9/, 'l’ancienne plume est retirée');
});
