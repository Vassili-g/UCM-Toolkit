import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FOND_DE_CARTE,
  SIGNES,
  SIGNES_DES_CHAMPS,
  SIGNES_DES_SCOPES,
  SIGNES_DES_TYPES_DE_LAYER,
  contraste,
  mentionDeChamp,
  mentionDeCollection,
  mentionDeFichier,
  mentionDeMode,
  mentionDePalette,
  mentionDeRole,
  mentionDeScope,
  mentionDeToken,
  mentionDeValeurEnDur,
  mentionDeVariable,
  mentionDeVariantes,
  signeDuTypeDeLayer,
  svgDuSigne,
  type JeuDeMention,
  type Mention,
  type Rgb8,
} from '../src/referentiel/index.js';

const textes = (mention: Mention | null): string[] => (mention?.segments ?? []).map((s) => s.texte);
const rvb = (hexa: string): Rgb8 => [1, 3, 5].map((i) => parseInt(hexa.slice(i, i + 2), 16)) as unknown as Rgb8;

/** Les rampes de la maquette de P43, du plus clair au plus foncé ; le cran 500 est au rang 5. */
const RAMPES: Record<string, string[]> = {
  primary: ['#eff6ff', '#dbeafe', '#bfdbfe', '#93c5fd', '#60a5fa', '#3b82f6', '#2563eb', '#1d4ed8', '#1e40af', '#1e3a8a', '#172554'],
  ambre: ['#fffbeb', '#fef3c7', '#fde68a', '#fcd34d', '#fbbf24', '#f59e0b', '#d97706', '#b45309', '#92400e', '#78350f', '#451a03'],
  cobalt: ['#eef2ff', '#e0e7ff', '#c7d2fe', '#a5b4fc', '#818cf8', '#6366f1', '#4f46e5', '#4338ca', '#3730a3', '#312e81', '#1e1b4b'],
  granite: ['#f8fafc', '#f1f5f9', '#e2e8f0', '#cbd5e1', '#94a3b8', '#64748b', '#475569', '#334155', '#1e293b', '#0f172a', '#020617'],
  orchidee: ['#fdf4ff', '#fae8ff', '#f5d0fe', '#f0abfc', '#e879f9', '#d946ef', '#c026d3', '#a21caf', '#86198f', '#701a75', '#4a044e'],
  sapin: ['#f0fdf4', '#dcfce7', '#bbf7d0', '#86efac', '#4ade80', '#22c55e', '#16a34a', '#15803d', '#166534', '#14532d', '#052e16'],
};

// 1. Chaque sorte nouvelle rend ses segments et son signe.

test('un champ de Figma rend son nom et le signe de sa propriété', () => {
  const fill = mentionDeChamp('fill');
  assert.deepEqual([fill.sorte, fill.role, textes(fill)], ['champ', 'champ', ['fill']]);
  assert.equal(fill.segments[0]!.signe, SIGNES_DES_CHAMPS.fill);
  assert.equal(mentionDeChamp('padding-x').segments[0]!.signe, 'padding-x');
  assert.equal(mentionDeChamp('épaisseur du stroke').segments[0]!.signe, 'stroke-weight');
  assert.equal(mentionDeChamp('couleur du texte').segments[0]!.signe, 'usage-texte');
});

test('fill et stroke prennent un pictogramme qui a un tracé, pas le signe de leur couleur', () => {
  const ids = new Map(SIGNES.map((s) => [s.id, s]));
  for (const champ of ['fill', 'stroke'] as const) {
    const id = SIGNES_DES_CHAMPS[champ];
    assert.notEqual(id, `usage-${champ}`);
    assert.ok(ids.get(id)?.trace, `${id} a un tracé`);
  }
  assert.equal(ids.get('usage-fill')?.trace, '');
  assert.equal(ids.get('usage-stroke')?.trace, '');
  assert.equal(ids.get(SIGNES_DES_CHAMPS.fill)?.trace, '<rect x="3" y="3" width="10" height="10" rx="2" fill="currentColor" stroke="none"/>');
  assert.equal(ids.get(SIGNES_DES_CHAMPS.stroke)?.trace, '<rect x="3.5" y="3.5" width="9" height="9" rx="2" stroke-width="2.2"/>');
});

test('chaque champ cité a un signe qui existe', () => {
  const ids = new Set(SIGNES.map((s) => s.id));
  for (const [champ, signe] of Object.entries(SIGNES_DES_CHAMPS)) assert.ok(ids.has(signe), `${champ} → ${signe}`);
  for (const [scope, signe] of Object.entries(SIGNES_DES_SCOPES)) assert.ok(ids.has(signe), `${scope} → ${signe}`);
  assert.equal(Object.keys(SIGNES_DES_CHAMPS).length, 14);
});

test('un rôle de token est le dernier segment du chemin, et porte le drapeau attendu', () => {
  const role = mentionDeRole('Button/Primary/background');
  assert.deepEqual([role.sorte, role.role, textes(role)], ['role', 'role', ['background']]);
  assert.equal(role.attendu, undefined);
  assert.equal(mentionDeRole('icon', { attendu: true }).attendu, true);
  assert.deepEqual(textes(mentionDeRole('icon')), ['icon']);
});

test('une collection rend le signe de sa couche et son nom, sans tenir compte de la casse', () => {
  const brands = mentionDeCollection('Brands');
  assert.deepEqual([brands.sorte, brands.role, textes(brands)], ['collection', 'collection', ['Brands']]);
  assert.equal(brands.segments[0]!.signe, 'couche-layout');
  assert.equal(mentionDeCollection('primitives').segments[0]!.signe, 'couche-primitives');
  assert.equal(mentionDeCollection('Theme').segments[0]!.signe, 'couche-theme');
  assert.equal(mentionDeCollection('Components').segments[0]!.signe, 'couche-components');
  assert.equal(mentionDeCollection('Collection du designer').segments[0]!.signe, 'couche-theme', 'une collection inconnue prend le signe du thème');
});

test('un scope prend le signe de la propriété qu’il ouvre, et « Show in all » garde le signe scope', () => {
  assert.equal(mentionDeScope('Corner radius').segments[0]!.signe, 'radius');
  assert.equal(mentionDeScope('Text fill').segments[0]!.signe, 'usage-texte');
  assert.equal(mentionDeScope('Show in all').segments[0]!.signe, 'scope');
  const gap = mentionDeScope('Gap');
  assert.deepEqual([gap.sorte, gap.role, textes(gap)], ['scope', 'scope', ['Gap']]);
  assert.equal(mentionDeScope('Scope inconnu').segments[0]!.signe, 'scope');
});

test('un scope de couleur prend le pictogramme du champ, qui a un tracé', () => {
  const tracee = (id: string | undefined): boolean => SIGNES.find((s) => s.id === id)?.trace !== '';
  assert.ok(tracee(mentionDeScope('All fills').segments[0]!.signe));
  assert.ok(tracee(mentionDeScope('Stroke').segments[0]!.signe));
});

test('une valeur en dur rend le signe en-dur et sa valeur', () => {
  const dur = mentionDeValeurEnDur('#1a73e8');
  assert.deepEqual([dur.sorte, dur.role, textes(dur)], ['en-dur', 'en-dur', ['#1a73e8']]);
  assert.equal(dur.segments[0]!.signe, 'en-dur');
});

test('un fichier du dépôt rend le signe fichier et son chemin entier', () => {
  const fichier = mentionDeFichier('ucm.config.json');
  assert.deepEqual([fichier.sorte, fichier.role, textes(fichier)], ['fichier', 'fichier', ['ucm.config.json']]);
  assert.equal(fichier.segments[0]!.signe, 'fichier');
  assert.deepEqual(textes(mentionDeFichier('contrats/Button.contract.json')), ['contrats/Button.contract.json']);
});

// 2. Un token garde le composant en tête de chemin et ses marques.

test('un token garde le composant en tête de chemin, avec le signe de Components', () => {
  const token = mentionDeToken('Button/Size/Large/radius');
  assert.deepEqual([token.sorte, token.role], ['token', 'token']);
  assert.equal(token.segments.length, 1);
  const [chemin] = token.segments;
  assert.equal(chemin!.genre, 'chemin');
  assert.equal(chemin!.signe, 'couche-components');
  assert.equal(chemin!.texte, 'Button/Size/Large/radius');
  assert.deepEqual(chemin!.parties?.map((p) => p.texte), ['Button', 'Size', 'Large', 'radius']);
  assert.ok(chemin!.parties?.every((p) => p.marque === undefined));
});

test('un token porte la marque du segment retiré, retenu ou en cause', () => {
  const retire = mentionDeToken('Button/Size/lg/radius', { retire: 'lg', retenu: 'Large' });
  assert.deepEqual(retire.segments[0]!.parties?.map((p) => [p.texte, p.marque]), [['Button', undefined], ['Size', undefined], ['lg', 'retire'], ['radius', undefined]]);
  const retenu = mentionDeToken('Button/Size/Large/radius', { retenu: 'Large', cause: 'radius' });
  assert.deepEqual(retenu.segments[0]!.parties?.map((p) => p.marque), [undefined, undefined, 'retenu', 'cause']);
});

// 3. Une variable sans collection quand la ligne Où la nomme.

test('une variable rend son segment de collection, puis son chemin', () => {
  const variable = mentionDeVariable('Theme', 'color/background/primary');
  assert.deepEqual([variable.sorte, variable.role], ['variable', 'variable']);
  assert.deepEqual(variable.segments.map((s) => [s.genre, s.texte, s.signe]), [
    ['collection', 'Theme', 'couche-theme'],
    ['chemin', 'color/background/primary', undefined],
  ]);
});

test('une variable sans collection garde le signe de la collection sur son chemin', () => {
  const variable = mentionDeVariable('Brands', 'color/primary', { sansCollection: true });
  assert.equal(variable.segments.length, 1);
  assert.deepEqual([variable.segments[0]!.genre, variable.segments[0]!.texte, variable.segments[0]!.signe], ['chemin', 'color/primary', 'couche-layout']);
});

test('une variable porte la marque d’un segment de son chemin', () => {
  const variable = mentionDeVariable('Theme', 'color/bg/primary', { marque: { cause: 'bg' } });
  assert.deepEqual(variable.segments[1]!.parties?.map((p) => p.marque), [undefined, 'cause', undefined]);
});

// 4. Les types de layer.

test('les quinze types de layer ont un signe qui existe, et les sept formes simples n’ont plus vector', () => {
  const ids = new Set(SIGNES.map((s) => s.id));
  assert.equal(Object.keys(SIGNES_DES_TYPES_DE_LAYER).length, 15);
  for (const [type, signe] of Object.entries(SIGNES_DES_TYPES_DE_LAYER)) assert.ok(ids.has(signe), `${type} → ${signe}`);
  for (const type of ['RECTANGLE', 'ELLIPSE', 'LINE', 'POLYGON', 'STAR', 'BOOLEAN_OPERATION', 'SECTION']) {
    assert.notEqual(signeDuTypeDeLayer(type), 'vector', type);
    assert.notEqual(signeDuTypeDeLayer(type), 'frame', type);
  }
  assert.equal(signeDuTypeDeLayer('VECTOR'), 'vector');
  assert.equal(new Set(Object.values(SIGNES_DES_TYPES_DE_LAYER)).size, 15, 'chaque type a son propre signe');
});

test('les sept signes de layer ont le tracé de la maquette, et un signe fichier existe', () => {
  const trace = (type: string): string | undefined => SIGNES.find((s) => s.id === signeDuTypeDeLayer(type))?.trace;
  assert.equal(trace('RECTANGLE'), '<rect x="3" y="3" width="10" height="10" rx="1"/>');
  assert.equal(trace('ELLIPSE'), '<circle cx="8" cy="8" r="5.2"/>');
  assert.equal(trace('LINE'), '<path d="M3.5 12.5 12.5 3.5"/>');
  assert.equal(trace('POLYGON'), '<path d="M8 3 13.5 12.5h-11z"/>');
  assert.equal(trace('STAR'), '<path d="m8 2.6 1.6 3.4 3.7.5-2.7 2.6.7 3.7L8 11l-3.3 1.8.7-3.7-2.7-2.6 3.7-.5z"/>');
  assert.equal(trace('BOOLEAN_OPERATION'), '<rect x="2.5" y="2.5" width="7" height="7"/><rect x="6.5" y="6.5" width="7" height="7"/>');
  assert.equal(trace('SECTION'), '<path d="M2.5 6h11v7.5h-11zM2.5 6V3h5v3"/>');
  assert.equal(SIGNES.find((s) => s.id === 'fichier')?.trace, '<path d="M4 2.5h5l3 3v8H4z"/><path d="M9 2.5v3h3"/>');
  assert.match(svgDuSigne('fichier'), /^<svg /);
});

// 5. Les modes.

const THEME = { collection: 'Theme', mode: 'Light', modesDeLaCollection: 2, changeLeResultat: true };
const BRANDS = { collection: 'Brands', mode: 'Poppy', modesDeLaCollection: 3, changeLeResultat: true };

test('un mode de Brands garde sa collection en premier segment, sauf si la ligne Où la nomme', () => {
  const garde = mentionDeMode([BRANDS], { collectionsNommees: [] });
  assert.deepEqual(textes(garde), ['Brands', 'Poppy']);
  assert.equal(garde?.segments[0]!.signe, 'mode');
  assert.equal(garde?.segments[0]!.genre, 'collection');
  const nomme = mentionDeMode([BRANDS], { collectionsNommees: ['brands'] });
  assert.deepEqual(textes(nomme), ['Poppy']);
  assert.equal(nomme?.segments[0]!.signe, 'mode');
});

test('Light de Theme reste seul, que la ligne Où nomme Theme ou non', () => {
  assert.deepEqual(textes(mentionDeMode([THEME], { collectionsNommees: [] })), ['Light']);
  assert.deepEqual(textes(mentionDeMode([THEME], { collectionsNommees: ['Theme'] })), ['Light']);
});

test('sans option, mentionDeMode garde sa forme : valeurs seules et collections au survol', () => {
  assert.deepEqual(textes(mentionDeMode([BRANDS])), ['Poppy']);
  assert.equal(mentionDeMode([BRANDS])?.survol, 'Collection Brands');
});

// 6. L’encre de la palette.

test('l’encre des six rampes de la maquette tient 4,5:1 sur le fond du cran 500 mélangé à 20 %', () => {
  for (const [nom, rampe] of Object.entries(RAMPES)) {
    const palette = mentionDePalette(nom, { rampe });
    const couleurs = palette.couleurs;
    assert.ok(couleurs, nom);
    assert.equal(couleurs.point, rampe[5]);
    const fond = rvb(FOND_DE_CARTE).map((canal, i) => Math.round(rvb(rampe[5]!)[i]! * 0.2 + canal * 0.8));
    assert.deepEqual(rvb(couleurs.fond), fond, `${nom} : fond`);
    assert.ok(contraste(rvb(couleurs.encre), rvb(couleurs.fond)) >= 4.5, `${nom} : encre ${couleurs.encre} sur ${couleurs.fond}`);
  }
});

test('le fond de la mention s’écrit en majuscules, comme toute couleur de Figma que le kit écrit', () => {
  for (const [nom, rampe] of Object.entries(RAMPES)) assert.match(mentionDePalette(nom, { rampe }).couleurs!.fond, /^#[0-9A-F]{6}$/, nom);
});

test('l’encre est le cran le plus foncé des rangs 4 à 0 qui tient 4,5:1, sinon le blanc', () => {
  const claire = mentionDePalette('granite', { rampe: RAMPES.granite }).couleurs!;
  assert.ok(RAMPES.granite!.slice(0, 5).includes(claire.encre));
  const fond = rvb(claire.fond);
  const rang = RAMPES.granite!.slice(0, 5).indexOf(claire.encre);
  for (let plusFonce = 4; plusFonce > rang; plusFonce--) assert.ok(contraste(rvb(RAMPES.granite![plusFonce]!), fond) < 4.5, `le rang ${plusFonce} aurait suffi`);
  const sansRang = Array(11).fill('#2c2c2c');
  assert.equal(mentionDePalette('sombre', { rampe: sansRang }).couleurs!.encre, '#ffffff');
});

test('une palette sans rampe n’a aucune couleur', () => {
  const neutre = mentionDePalette('inconnue');
  assert.equal(neutre.couleurs, undefined);
  assert.deepEqual(textes(neutre), ['inconnue']);
});

// 7. Palette et intensité.

test('une palette rend son nom, puis son intensité en second segment', () => {
  const sans = mentionDePalette('primary', { rampe: RAMPES.primary });
  assert.deepEqual([sans.sorte, sans.role, textes(sans)], ['palette', 'palette', ['primary']]);
  const avec = mentionDePalette('primary', { rampe: RAMPES.primary, intensite: 'Soft' });
  assert.deepEqual(textes(avec), ['primary', 'Soft']);
  assert.deepEqual(avec.segments.map((s) => s.genre), ['nom', 'valeur']);
  assert.deepEqual(textes(mentionDePalette('primary', { intensite: 'Vivid' })), ['primary', 'Vivid']);
});

// 8. Les variantes en valeurs seules.

const JEU: JeuDeMention = {
  jeu: { nom: 'Pastille' },
  proprietes: [
    { nom: 'Severity', type: 'VARIANT', valeurs: ['info', 'error'], defaut: 'info' },
    { nom: 'Variant', type: 'VARIANT', valeurs: ['standard', 'outlined'], defaut: 'standard' },
  ],
  variants: [
    { valeurs: { Severity: 'info', Variant: 'standard' } },
    { valeurs: { Severity: 'error', Variant: 'standard' } },
    { valeurs: { Severity: 'info', Variant: 'outlined' } },
    { valeurs: { Severity: 'error', Variant: 'outlined' } },
  ],
};

test('mentionDeVariantes en valeurs seules ne rend pas le composant', () => {
  const seule = mentionDeVariantes(JEU, [JEU.variants[1]!], { sansComposant: true });
  assert.deepEqual(textes(seule), ['error', 'standard']);
  assert.equal(seule.segments[0]!.signe, 'variant');
  assert.equal(seule.sorte, 'variante');
  assert.equal(seule.survol, 'Severity=error, Variant=standard');
  assert.equal(seule.liste, undefined);
});

test('en valeurs seules, plusieurs variantes gardent leurs valeurs communes, leur nombre et leur liste', () => {
  const plusieurs = mentionDeVariantes(JEU, [JEU.variants[0]!, JEU.variants[1]!], { sansComposant: true });
  assert.deepEqual(textes(plusieurs), ['standard', '2 variantes']);
  assert.equal(plusieurs.sorte, 'variantes');
  assert.equal(plusieurs.liste?.visibles.length, 2);
  assert.ok(plusieurs.liste!.visibles.every((v) => !textes(v).includes('Pastille')));
});

test('sans option, mentionDeVariantes garde le composant en tête', () => {
  assert.deepEqual(textes(mentionDeVariantes(JEU, [JEU.variants[1]!])), ['Pastille', 'error', 'standard']);
});
