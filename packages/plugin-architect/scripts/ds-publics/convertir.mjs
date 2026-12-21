/**
 * Reconstruit les fixtures de `tests/fixtures/ds-publics/` depuis les paquets npm des design systems publics.
 * Lancement, depuis n'importe où (réseau requis) : `node packages/plugin-architect/scripts/ds-publics/convertir.mjs [primer|spectrum]`.
 * Chaque paquet est récupéré par `npm pack` dans un dossier temporaire neuf, extrait, converti en fichier de tokens DTCG
 * (une racine par collection, `com.ucm.axes` pour les modes), puis écrit avec sa licence et un `SOURCE.json`.
 * Les scopes Figma que le paquet ne publie pas sont posés ici, comme le ferait un designer ; chaque règle est dans `SCOPES_SPECTRUM`.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../tests/fixtures/ds-publics');

/** Les paquets et leurs versions figées : une nouvelle version se choisit ici, puis la fixture se régénère. */
const PAQUETS = {
  primer: { paquet: '@primer/primitives', version: '11.10.1', licence: 'MIT', depot: 'https://github.com/primer/primitives' },
  spectrum: { paquet: '@adobe/spectrum-tokens', version: '15.9.1', licence: 'Apache-2.0', depot: 'https://github.com/adobe/spectrum-design-data' },
};

const SCOPES_COULEUR = ['ALL_FILLS', 'STROKE_COLOR'];
/** Les scopes d'un nombre de Spectrum : le premier motif qui reconnaît le nom du token l'emporte (ce que le designer déclare à la main). */
const SCOPES_SPECTRUM = [
  [/corner-radius|-radius/, ['CORNER_RADIUS']],
  [/border-width|thickness|stroke/, ['STROKE_FLOAT']],
  [/gap|spacing|padding|-to-|margin|offset/, ['GAP']],
  [/./, ['WIDTH_HEIGHT']],
];

const OBJET = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function recuperer(cle) {
  const { paquet, version } = PAQUETS[cle];
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), `ds-${cle}-`));
  const sortie = execFileSync('npm', ['pack', `${paquet}@${version}`, '--pack-destination', dossier, '--silent'], { shell: true, encoding: 'utf8', cwd: dossier }).trim().split(/\r?\n/).at(-1);
  execFileSync('tar', ['-xzf', sortie], { cwd: dossier });
  const brutTemps = JSON.parse(execFileSync('npm', ['view', paquet, 'time', '--json'], { shell: true, encoding: 'utf8', cwd: dossier }));
  const temps = Array.isArray(brutTemps) ? brutTemps[0] : brutTemps;
  return { dossier: path.join(dossier, 'package'), publie: String(temps[version]).slice(0, 10) };
}

const lire = (fichier) => JSON.parse(fs.readFileSync(fichier, 'utf8'));
const arrondi = (n) => Math.round(n * 1e6) / 1e6;
const couleurDtcg = ({ r, g, b, a }) => ({ colorSpace: 'srgb', components: [arrondi(r), arrondi(g), arrondi(b)], alpha: arrondi(a) });
const dimensionDtcg = (valeur) => ({ value: valeur, unit: 'px' });

// ---------- Primer : les exports Figma du paquet (`dist/figma`) ----------

function convertirPrimer(dossier) {
  const figma = path.join(dossier, 'dist/figma');
  const sources = [
    ['scales/light.json', 'base/color/light'], ['scales/dark.json', 'base/color/dark'],
    ['themes/light.json', 'mode'], ['themes/dark.json', 'mode'], ['dimension/dimension.json', null],
  ];
  const parCollection = new Map(); // collection -> { modes: Set, jetons: Map(nom -> { type, scopes, parMode }) }
  const refs = new Map(); // refId -> entrée, pour l'alpha de la cible
  for (const [fichier, collectionDuFichier] of sources) {
    for (const entree of lire(path.join(figma, fichier))) {
      const propre = collectionDuFichier === null || entree.collection === collectionDuFichier;
      const collection = parCollection.get(entree.collection) ?? { modes: [], jetons: new Map() };
      parCollection.set(entree.collection, collection);
      if (!collection.modes.includes(entree.mode)) collection.modes.push(entree.mode);
      const jeton = collection.jetons.get(entree.name) ?? { type: entree.type, scopes: entree.scopes, parMode: {} };
      // Une entrée d'une collection voisine (le fichier clair porte un jeton de la collection sombre) n'écrase pas l'entrée du fichier propre.
      if (propre || !(entree.mode in jeton.parMode)) jeton.parMode[entree.mode] = entree;
      collection.jetons.set(entree.name, jeton);
      refs.set(`${entree.collection}/${entree.name}`, entree);
    }
  }
  const collections = [...parCollection.keys()].sort((a, b) => b.length - a.length);
  const cheminDeRef = (ref) => {
    const racine = collections.find((nom) => ref.startsWith(`${nom}/`));
    if (!racine) throw new Error(`Cible inconnue : ${ref}`);
    return `{${racine}.${ref.slice(racine.length + 1).split('/').join('.')}}`;
  };
  const axes = {};
  const sortie = {};
  const nbOpacites = { alias: 0 };
  for (const [nomCollection, { modes, jetons }] of parCollection) {
    axes[nomCollection] = { modes };
    const racine = {};
    for (const [nom, jeton] of jetons) {
      const valeurs = {};
      const opacites = {};
      for (const mode of modes) {
        const entree = jeton.parMode[mode] ?? jeton.parMode[modes[0]];
        const couleur = jeton.type === 'COLOR';
        const final = couleur ? couleurDtcg(entree.value) : dimensionDtcg(entree.value);
        if (entree.reference) {
          valeurs[mode] = cheminDeRef(entree.reference);
          const cible = refs.get(entree.reference);
          if (couleur && cible && entree.value.a < cible.value.a) {
            opacites[mode] = { reference: valeurs[mode], opacity: arrondi(entree.value.a / cible.value.a) };
            valeurs[mode] = final;
            nbOpacites.alias += 1;
          }
        } else valeurs[mode] = final;
      }
      const extensions = { 'com.figma.scopes': jeton.scopes };
      if (modes.length > 1) extensions['com.ucm.modes'] = Object.fromEntries(modes.slice(1).map((mode) => [mode, valeurs[mode]]));
      if (Object.keys(opacites).length > 0) extensions['com.ucm.aliasOpacity'] = opacites;
      const feuille = { $type: jeton.type === 'COLOR' ? 'color' : 'dimension', $value: valeurs[modes[0]], $extensions: extensions };
      const segments = nom.split('/');
      let noeud = racine;
      for (const segment of segments.slice(0, -1)) noeud = noeud[segment] ??= {};
      noeud[segments.at(-1)] = feuille;
    }
    sortie[nomCollection] = racine;
  }
  return { fichier: { $extensions: { 'com.ucm.axes': axes }, ...sortie }, notes: { fichiersLus: sources.map(([f]) => `dist/figma/${f}`), aliasAvecOpacite: nbOpacites.alias, collections: [...parCollection.keys()] } };
}

// ---------- Spectrum : les fichiers sources du paquet (`src/*.json`) ----------

function convertirSpectrum(dossier) {
  const fichiers = {
    'color-palette': ['light', 'dark', 'wireframe'], 'semantic-color-palette': ['light', 'dark', 'wireframe'],
    'color-aliases': ['light', 'dark', 'wireframe'], layout: ['desktop', 'mobile'], 'layout-component': ['desktop', 'mobile'],
  };
  const lus = Object.fromEntries(Object.keys(fichiers).map((nom) => [nom, lire(path.join(dossier, 'src', `${nom}.json`))]));
  const collectionDe = new Map();
  for (const [collection, jetons] of Object.entries(lus)) for (const nom of Object.keys(jetons)) collectionDe.set(nom, collection);
  const schema = (entree) => String(entree.$schema ?? '').split('/').pop();
  const valeursDuJeton = (entree, modes) => (schema(entree) === 'color-set.json' || schema(entree) === 'scale-set.json'
    ? Object.fromEntries(modes.map((mode) => [mode, entree.sets[mode]])) : Object.fromEntries(modes.map((mode) => [mode, entree])));
  const alias = (valeur) => (typeof valeur === 'string' && /^\{[^{}]+\}$/.test(valeur) ? valeur.slice(1, -1) : null);

  // Le type de chaque jeton, par son premier mode ; un alias prend le type de sa cible.
  const types = new Map();
  const typeDe = (nom, vus = new Set()) => {
    if (types.has(nom)) return types.get(nom);
    const collection = collectionDe.get(nom);
    if (!collection || vus.has(nom)) return null;
    vus.add(nom);
    const premier = Object.values(valeursDuJeton(lus[collection][nom], fichiers[collection]))[0];
    let type = null;
    const cible = alias(premier.value);
    if (cible) type = typeDe(cible, vus);
    else if (schema(premier) === 'color.json') type = 'color';
    else if (schema(premier) === 'dimension.json') type = /^-?[\d.]+px$/.test(String(premier.value)) ? 'dimension' : null;
    else if (schema(premier) === 'opacity.json') type = 'number';
    types.set(nom, type);
    return type;
  };

  const analyseCouleur = (texte) => {
    const m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(String(texte).trim());
    if (m) return { colorSpace: 'srgb', components: [arrondi(m[1] / 255), arrondi(m[2] / 255), arrondi(m[3] / 255)], alpha: m[4] === undefined ? 1 : Number(m[4]) };
    const h = /^#([0-9a-f]{6})$/i.exec(String(texte).trim());
    if (h) return { colorSpace: 'srgb', components: [0, 2, 4].map((i) => arrondi(parseInt(h[1].slice(i, i + 2), 16) / 255)), alpha: 1 };
    throw new Error(`Couleur illisible : ${texte}`);
  };
  const valeurLitterale = (type, entree) => (type === 'color' ? analyseCouleur(entree.value) : type === 'dimension' ? dimensionDtcg(Number.parseFloat(entree.value)) : Number(entree.value));
  const scopesDe = (type, nom) => (type === 'color' ? SCOPES_COULEUR : type === 'number' ? ['OPACITY'] : SCOPES_SPECTRUM.find(([motif]) => motif.test(nom))[1]);

  const axes = {};
  const sortie = {};
  const sautes = {};
  for (const [collection, modes] of Object.entries(fichiers)) {
    axes[collection] = { modes };
    const racine = {};
    for (const [nom, entree] of Object.entries(lus[collection])) {
      const type = typeDe(nom);
      if (!type) { const cle = schema(entree) || '(sans schéma)'; sautes[cle] = (sautes[cle] ?? 0) + 1; continue; }
      const parMode = valeursDuJeton(entree, modes);
      const valeurs = {};
      for (const mode of modes) {
        const cible = alias(parMode[mode].value);
        valeurs[mode] = cible ? `{${collectionDe.get(cible)}.${cible}}` : valeurLitterale(type, parMode[mode]);
      }
      const extensions = { 'com.figma.scopes': scopesDe(type, nom) };
      if (modes.length > 1) extensions['com.ucm.modes'] = Object.fromEntries(modes.slice(1).map((mode) => [mode, valeurs[mode]]));
      racine[nom] = { $type: type, $value: valeurs[modes[0]], $extensions: extensions };
    }
    sortie[collection] = racine;
  }
  return { fichier: { $extensions: { 'com.ucm.axes': axes }, ...sortie }, notes: { fichiersLus: Object.keys(fichiers).map((n) => `src/${n}.json`), jetonsSautesParSchema: sautes, fichiersNonLus: ['src/typography.json', 'src/icons.json', 'src/color-*.json de composants'] } };
}

const demande = process.argv[2];
for (const cle of Object.keys(PAQUETS)) {
  if (demande && demande !== cle) continue;
  const { dossier, publie } = recuperer(cle);
  const { fichier, notes } = cle === 'primer' ? convertirPrimer(dossier) : convertirSpectrum(dossier);
  const cible = path.join(RACINE, cle);
  fs.mkdirSync(cible, { recursive: true });
  fs.writeFileSync(path.join(cible, 'tokens.json'), `${JSON.stringify(fichier)}\n`, 'utf8');
  fs.copyFileSync(path.join(dossier, 'LICENSE'), path.join(cible, 'LICENSE.txt'));
  const { paquet, version, licence, depot } = PAQUETS[cle];
  const source = { paquet, version, publieLe: publie, licence, depot, recuperePar: `npm pack ${paquet}@${version}`, convertiPar: 'packages/plugin-architect/scripts/ds-publics/convertir.mjs', ...notes };
  fs.writeFileSync(path.join(cible, 'SOURCE.json'), `${JSON.stringify(source, null, 2)}\n`, 'utf8');
  console.log(cle, fs.statSync(path.join(cible, 'tokens.json')).size, 'octets');
}
