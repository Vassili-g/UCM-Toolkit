/**
 * P46, lot 5.5 : C49 mesure le texte en structure libre, sur des composants inventés. Le catalogue `architecture: 'libre'` règle le
 * producteur : fond prouvé par le fichier seul, seuils WCAG sans rôle, type `verifier`. La structure UCM garde ses résultats sur les mêmes données.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CONSTATS_DE_LA_STRUCTURE_LIBRE, controlerLAccessibilite, phraseDeConstat, proposerLesCorrections,
  type CatalogueDeReference, type Constat, type LayerLu, type PeintureLue, type ReleveDeComposant, type VariantLu,
} from '../src/controles/index.js';

const gris = (v: number) => ({ r: v, g: v, b: v, a: 1 });
const peinture = (champ: 'fills' | 'strokes', couleur: ReturnType<typeof gris>): PeintureLue =>
  ({ champ, indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur });
const dims = { x: 0, y: 0, largeur: 100, hauteur: 48 };
const cadre = (id: string, parent: string | null, peintures: PeintureLue[] = []): LayerLu =>
  ({ id, nom: parent === null ? 'Racine' : 'Cadre', type: 'FRAME', parent, visible: true, opacite: 1, dimensions: dims, peintures, liaisons: [], valeursEnDur: [] });
const texte = (couleur: PeintureLue[], fontSize = 14, over: Partial<LayerLu> = {}, fontWeight = 400, liaisons: LayerLu['liaisons'] = []): LayerLu => ({
  id: 't', nom: 'Libellé', type: 'TEXT', parent: 'p', visible: true, opacite: 1, dimensions: { ...dims, largeur: 40, hauteur: 16 }, peintures: [], liaisons: [], valeursEnDur: [],
  texte: { style: null, plages: [{ debut: 0, fin: 5, fontSize, fontWeight, peintures: couleur, liaisons }] }, ...over,
});
const variant = (nom: string, layers: LayerLu[], valeurs: Record<string, string> = {}): VariantLu => ({ id: nom, nom, valeurs, layers, modesEffectifs: {} });
const releve = (variants: VariantLu[], etats: string[] = []): ReleveDeComposant => ({
  version: 1, jeu: { cle: 'k', id: '1', nom: 'Carte' },
  proprietes: etats.length ? [{ nom: 'State', type: 'VARIANT', valeurs: etats, defaut: etats[0] }] : [],
  variants, lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
});
const catalogue = (libre: boolean, extra: Partial<CatalogueDeReference> = {}): CatalogueDeReference =>
  ({ version: 1, library: null, ...(libre ? { architecture: 'libre' as const } : {}), collections: [], variables: [], ...extra });
const mesures = (constats: readonly Constat[]) => constats.filter(({ code, limite, faits }) => code === 'C49' && !limite && faits.rapport !== undefined);
const limites = (constats: readonly Constat[]) => constats.filter(({ code, limite }) => code === 'C49' && limite === true);
/** Le texte sur un cadre parent peint de `fond`, dans une racine sans remplissage. */
const surUnCadre = (fond: ReturnType<typeof gris>, couleur: ReturnType<typeof gris>, fontSize = 14, fontWeight = 400, over: Partial<LayerLu> = {}) =>
  [cadre('r', null), cadre('p', 'r', [peinture('fills', fond)]), texte([peinture('fills', couleur)], fontSize, over, fontWeight)];
const contexteDePhrase = { composant: 'Carte', variants: [], layers: new Map(), citer: (mention: unknown) => JSON.stringify(mention) } as unknown as Parameters<typeof phraseDeConstat>[1];

test('C49 est un constat de la structure libre', () => {
  assert.ok(CONSTATS_DE_LA_STRUCTURE_LIBRE.includes('C49'));
});

test('texte noir sur un cadre blanc : aucun C49 ; texte gris clair de 14 px : C49 à vérifier, sans correction, qui cite ratio, seuil et variantes inactives', () => {
  const r = catalogue(true);
  assert.deepEqual(controlerLAccessibilite(releve([variant('a', surUnCadre(gris(1), gris(0)))]), r, { niveau: 'AA' }), []);
  const rel = releve([variant('a', surUnCadre(gris(1), gris(0.6)))]);
  const constats = controlerLAccessibilite(rel, r, { niveau: 'AA' });
  const [c49, ...autres] = mesures(constats);
  assert.deepEqual(autres, []);
  assert.equal(c49.type, 'verifier');
  assert.equal(c49.faits.seuil, 4.5);
  assert.ok(Number(c49.faits.rapport) < 4.5);
  assert.deepEqual(proposerLesCorrections(rel, r, constats).filter((constat) => constat.code === 'C49' && (constat.correction || constat.question)), []);
  const phrase = phraseDeConstat(c49, contexteDePhrase);
  assert.ok(phrase, 'la phrase se rend');
  const texteDeLaCarte = JSON.stringify([phrase.quoi, phrase.geste, phrase.details]);
  assert.match(texteDeLaCarte, /4,5:1/);
  assert.match(texteDeLaCarte, /Une variante inactive n’est pas tenue à ce seuil\./);
  assert.doesNotMatch(texteDeLaCarte, /sur la page|Palettes|ignorez/i);
});

test('grand texte de 24 px : 3,5:1 passe, 2,5:1 échoue au seuil de 3:1', () => {
  const r = catalogue(true);
  // Sur blanc, le gris 0,55 donne 3,35:1 et le gris 0,7 donne 2,1:1.
  assert.deepEqual(mesures(controlerLAccessibilite(releve([variant('a', surUnCadre(gris(1), gris(0.55), 24))]), r, { niveau: 'AA' })), []);
  const [echec] = mesures(controlerLAccessibilite(releve([variant('a', surUnCadre(gris(1), gris(0.7), 24))]), r, { niveau: 'AA' }));
  assert.equal(echec.type, 'verifier');
  assert.equal(echec.faits.seuil, 3);
  assert.equal(echec.faits.usage, 'grand-texte');
});

test('texte lié : la valeur se lit dans chaque mode de la collection, ou dans le seul mode que le calque force ; une valeur non lue est une limite', () => {
  const liaison = { champ: 'fills', indice: 0, porteur: 't', variable: { id: 'v', cle: 'vk', nom: 'texte', collection: 'ck', distante: false } };
  const collection = (modeParDefaut: string): CatalogueDeReference['collections'][number] => ({
    cle: 'ck', nom: 'couleurs', role: null, etat: 'lue', modeParDefaut, modes: [{ id: 'clair', nom: 'Clair' }, { id: 'sombre', nom: 'Sombre' }],
  });
  const variable = (valeurs: Record<string, { valeur: unknown }>): CatalogueDeReference['variables'][number] =>
    ({ cle: 'vk', nom: 'texte', collection: 'ck', type: 'COLOR', etat: 'presente', valeurs });
  const lie = (over: Partial<LayerLu> = {}) => releve([variant('a', [cadre('r', null), cadre('p', 'r', [peinture('fills', gris(1))]), texte([peinture('fills', gris(0.5))], 14, over, 400, [liaison])])]);
  const valeurs = { clair: { valeur: gris(0) }, sombre: { valeur: gris(0.9) } };
  // Lisible dans le mode par défaut, illisible dans l'autre (P58, 13.2) : la carte cite le mode sous le seuil.
  const [autreMode, ...autres] = mesures(controlerLAccessibilite(lie(), catalogue(true, { collections: [collection('clair')], variables: [variable(valeurs)] }), { niveau: 'AA' }));
  assert.deepEqual(autres, []);
  assert.deepEqual([autreMode.type, autreMode.faits.premierPlan, autreMode.faits.autresModes], ['verifier', '#E6E6E6', 0]);
  assert.match(String(autreMode.faits.mode), /Sombre/);
  assert.match(JSON.stringify(phraseDeConstat(autreMode, contexteDePhrase)!.quoi), /1,24:1 en .*Sombre.* sur son fond/);
  // Le calque force le mode lisible : l'autre mode ne l'atteint jamais.
  assert.deepEqual(controlerLAccessibilite(lie({ modesExplicites: { couleurs: 'Clair' } }), catalogue(true, { collections: [collection('sombre')], variables: [variable(valeurs)] }), { niveau: 'AA' }), []);
  const [sombre] = mesures(controlerLAccessibilite(lie(), catalogue(true, { collections: [collection('sombre')], variables: [variable(valeurs)] }), { niveau: 'AA' }));
  assert.equal(sombre.faits.premierPlan, '#E6E6E6');
  const [force] = mesures(controlerLAccessibilite(lie({ modesExplicites: { couleurs: 'Sombre' } }), catalogue(true, { collections: [collection('clair')], variables: [variable(valeurs)] }), { niveau: 'AA' }));
  assert.equal(force.faits.premierPlan, '#E6E6E6');
  const sansValeur = controlerLAccessibilite(lie(), catalogue(true, { collections: [collection('sombre')], variables: [variable({ clair: { valeur: gris(0) } })] }), { niveau: 'AA' });
  assert.deepEqual(mesures(sansValeur), []);
  assert.deepEqual(limites(sansValeur).map(({ faits }) => [faits.cause, faits.raison]), [['mode-illisible', 'valeur-de-mode-absente']]);
});

test('un fond qui manque, qui ne couvre pas ou qui est un dégradé donne une limite, sans repli sur une page de thème ni sur la page Figma', () => {
  const theme: CatalogueDeReference['collections'][number] = { cle: 'th', nom: 'theme', role: 'theme', etat: 'lue', modes: [{ id: 'l', nom: 'Light' }] };
  const avecRepli = catalogue(true, { collections: [theme], fondsDElevation: { l: { page: gris(1), carte: gris(1) } }, fondDeLaPageFigma: gris(1) });
  const gris6 = [peinture('fills', gris(0.6))];
  const sansFond = releve([variant('a', [cadre('r', null), cadre('p', 'r'), texte(gris6)])]);
  const constats = controlerLAccessibilite(sansFond, avecRepli, { niveau: 'AA' });
  assert.deepEqual(mesures(constats), []);
  assert.deepEqual(limites(constats).map(({ faits }) => faits.cause), ['fond-indetermine']);
  const degrade = releve([variant('a', [cadre('r', null), cadre('p', 'r', [{ ...peinture('fills', gris(1)), type: 'GRADIENT_LINEAR' }]), texte(gris6)])]);
  assert.deepEqual(limites(controlerLAccessibilite(degrade, avecRepli, { niveau: 'AA' })).map(({ faits }) => faits.cause), ['degrade']);
  const couvre = (largeur: number): LayerLu => ({ ...cadre('f', 'p', [peinture('fills', gris(1))]), type: 'RECTANGLE', dimensions: { x: 0, y: 0, largeur, hauteur: 48 } });
  const partiel = releve([variant('a', [cadre('r', null), cadre('p', 'r'), couvre(10), texte(gris6)])]);
  const sansTheme = controlerLAccessibilite(partiel, catalogue(true), { niveau: 'AA' });
  assert.deepEqual(mesures(sansTheme), []);
  assert.deepEqual(limites(sansTheme).map(({ faits }) => faits.cause), ['fond-indetermine']);
  // La structure UCM, mêmes données : le texte se mesure sur la page du thème.
  assert.equal(mesures(controlerLAccessibilite(sansFond, catalogue(false, { collections: [theme], fondsDElevation: { l: { page: gris(1), carte: gris(1) } } }), { niveau: 'AA' })).length, 2);
});

test('une icône et un anneau de faible contraste ne donnent aucun C49 en structure libre ; la structure UCM les mesure', () => {
  const icone: LayerLu = {
    id: 'i', nom: 'Icon', type: 'INSTANCE', parent: 'p', visible: true, opacite: 1, dimensions: { ...dims, largeur: 20, hauteur: 20 },
    peintures: [peinture('fills', gris(0.8))], liaisons: [], valeursEnDur: [], instanceDe: { cle: 'lib', nom: 'Icon', distante: true, pilotee: null },
  };
  const anneau: LayerLu = {
    id: 'a', nom: 'Focus ring', type: 'RECTANGLE', parent: 'p', visible: true, opacite: 1, dimensions: dims,
    peintures: [peinture('strokes', gris(0.9))], strokeWeight: 2, liaisons: [], valeursEnDur: [],
  };
  const rel = releve([variant('a', [cadre('r', null), cadre('p', 'r', [peinture('fills', gris(1))]), icone, anneau])]);
  assert.deepEqual(controlerLAccessibilite(rel, catalogue(true), { niveau: 'AA' }).filter(({ code }) => code === 'C49' || code === 'C50'), []);
  const ucm = controlerLAccessibilite(rel, catalogue(false), { niveau: 'AA' });
  assert.deepEqual(ucm.filter(({ code }) => code === 'C49').map(({ faits }) => faits.usage), ['icone']);
  assert.deepEqual(ucm.filter(({ code }) => code === 'C50').map(({ faits }) => faits.usage), ['anneau']);
});

test('une variante nommée State=Disabled se mesure comme les autres, à vérifier et jamais bloquante ; la structure UCM l’exclut', () => {
  const rel = releve([variant('State=Disabled', surUnCadre(gris(1), gris(0.6)), { State: 'Disabled' })], ['Default', 'Disabled']);
  const constats = controlerLAccessibilite(rel, catalogue(true), { niveau: 'AA' });
  assert.deepEqual(mesures(constats).map(({ type }) => type), ['verifier']);
  assert.equal(constats.some(({ type }) => type === 'bloquant'), false);
  const ucm = controlerLAccessibilite(rel, catalogue(false), { niveau: 'AA' });
  assert.deepEqual(mesures(ucm), []);
  assert.deepEqual(ucm.filter(({ code }) => code === 'C53').map(({ faits }) => faits.variantsExclus), [1]);
});

test('texte de 10 px : C49 à vérifier en structure libre comme en structure UCM', () => {
  const rel = releve([variant('a', surUnCadre(gris(1), gris(0), 10))]);
  for (const libre of [true, false]) {
    const taille = controlerLAccessibilite(rel, catalogue(libre), { niveau: 'AA' }).filter(({ id }) => id.startsWith('C49:taille'));
    assert.deepEqual(taille.map(({ type, faits }) => [type, faits.fontSize]), [['verifier', 10]]);
  }
});

test('structure UCM, mêmes données : le type, les faits et le seuil d’aujourd’hui', () => {
  const rel = releve([variant('a', surUnCadre(gris(1), gris(0.6)))]);
  const [c49] = mesures(controlerLAccessibilite(rel, catalogue(false), { niveau: 'AA' }));
  assert.equal(c49.type, 'corriger');
  assert.equal(c49.faits.structureLibre, undefined);
  const phrase = phraseDeConstat(c49, contexteDePhrase);
  assert.doesNotMatch(JSON.stringify(phrase!.quoi), /variante inactive/);
});
