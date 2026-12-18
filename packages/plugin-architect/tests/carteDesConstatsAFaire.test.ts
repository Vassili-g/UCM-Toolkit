/**
 * P43, lot 4.1 : les constats à faire, les informations, les bloquants et les ignorés passent par la carte commune. Les archétypes A1, A2,
 * A7 à A10, A14 et A15 de la maquette sont rendus sur les composants inventés de la maquette (`Pastille`, `Pictogramme`), chacun comme
 * `CarteDeConstat` du kit puis comme DOM du socle. Chaque carte est valide, ne cite aucun objet deux fois, et pose ses places dans l'ordre.
 * Les défauts B1, B3 et B6 de `GENERALISATION-DES-RETOURS.md` ont leur test ; B4 et B5 n'ont pas de cause dans ces cartes (voir plus bas).
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat } from '@ucm-kit/core/controles';
import { aplatirLesMorceaux, erreursDeCarte, objetsRepetes, type CarteDeConstat, type Mention } from '@ucm-kit/core/referentiel';

import { poserLeDom, comme, type ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

// Les modules de l'interface lisent `document` à l'appel, pas à l'import : ils se chargent après `poserLeDom`.
import { creerCarteDeConstat } from 'ucm-plugin-socle/src/ui/CarteDeConstat';
import { carteDeConstat, carteDInformation, carteIgnoree, carteSansTokens } from '../src/ui/ignores/carte';
import { carteDAFaire, cartesDAFaire, lieuDe, type ContexteDAFaire } from '../src/ui/ignores/modele';
import { ligneDInformation } from '../src/ui/panneau/informations';
import { TEXTES } from '../src/ui/textes';

const SEVERITES = ['info', 'success', 'warning', 'error'];
const STYLES = ['standard', 'outlined'];
const VARIANTS = SEVERITES.flatMap((severite) => STYLES.map((style) => ({ id: `${severite}-${style}`, nom: `Severity=${severite}, Variant=${style}` })));
const CONTEXTE: ContexteDAFaire = { composant: 'Pastille', variants: VARIANTS, layers: new Map([['container', 'container'], ['picto', 'Pictogramme'], ['contour', 'Contour']]) };
const OPTIONS = { selectionnes: [] as string[], inactif: false };

const constat = (id: string, code: Constat['code'], type: Constat['type'], famille: Constat['famille'], faits: Constat['faits'], variants: string[], layers: string[], reste: Partial<Constat> = {}): Constat =>
  ({ id, code, type, famille, variants, layers, faits, ...reste });

const carteDe = (c: Constat, groupe: readonly Constat[] = [c]): CarteDeConstat => carteDeConstat(carteDAFaire(c, CONTEXTE, groupe), CONTEXTE, OPTIONS);
const texteDe = (mention: Mention): string => mention.segments.map(({ texte }) => texte).join(' ');
const marquesDe = (mention: Mention): string[] => mention.segments.flatMap((segment) => (segment.parties ?? []).flatMap((partie) => (partie.marque === undefined ? [] : [`${partie.marque}:${partie.texte}`])));
const sortes = (carte: CarteDeConstat): string[] => carte.ou.map(({ sorte }) => sorte);
const idsDActions = (carte: CarteDeConstat): string[] => (carte.actions ?? []).map(({ id }) => id);

/** Les propriétés communes à chaque carte d'Architect : valide, sans objet cité deux fois. */
function verifier(carte: CarteDeConstat): void {
  assert.deepEqual(erreursDeCarte(carte), [], carte.id);
  assert.deepEqual(objetsRepetes(carte).map(texteDe), [], `${carte.id} : un objet paraît une fois par carte`);
}

const A1 = constat('C17:strokes', 'C17', 'corriger', 'liaisons', { token: 'Pastille/color/info/standard/background', role: 'background', attendu: 'border', champ: 'strokes', calque: 'container' }, ['info-standard'], ['container']);
const A2 = ['success', 'warning', 'info'].map((severite) => constat(`C24:${severite}`, 'C24', 'corriger', 'liaisons',
  { token: `Pastille/color/${severite}/foreground`, role: 'foreground', attendu: 'background', champ: 'fills', calque: 'container' }, [`${severite}-standard`], ['container'], { question: { id: `C24:${severite}`, candidats: [] } }));
const A7 = constat('C10:md', 'C10', 'corriger', 'tailles', { token: 'Pastille/size/md/padding-x', segment: 'md', attendu: 'medium', tokens: 1 }, [], []);
const A8 = constat('moteur:C35', 'C35', 'verifier', 'export', { titre: 'Ce layer est masqué, et aucune propriété ne l’affiche.', action: 'Reliez sa visibilité à une propriété booléenne, ou supprimez-le.', calque: 'Pictogramme' }, ['info-standard'], ['picto']);
const A9 = constat('C49:melange', 'C49', 'info', 'contraste', { cause: 'mode-de-fusion', champ: 'fills', calque: 'Pastille' }, ['info-standard'], ['container']);
const A10 = constat('C49:dark', 'C49', 'verifier', 'contraste', {
  usage: 'texte', champ: 'fills', calque: 'Libellé', rapport: 1.2, seuil: 4.5, mode: 'Theme en Dark', premierPlan: '#1a1a1a', fond: '#000000',
  rapports: JSON.stringify([['Theme en Light', 17.4]]),
}, ['info-standard'], ['container']);
const A15 = constat('moteur:C30', 'C30', 'bloquant', 'export', { titre: 'Le stroke n’est lié à aucune variable.', impact: 'Le contrat ne peut pas décrire ce stroke.', action: 'Liez le stroke à un token border du composant.', calque: 'Contour' }, ['info-standard'], ['contour']);

test('A1, constat à faire sur un layer : gravité, ligne Où variante puis layer, phrase, geste, Sélectionner puis Ignorer ce layer', () => {
  const carte = carteDe(A1);
  verifier(carte);
  assert.equal(carte.tete.gravite, 'corriger');
  assert.deepEqual(sortes(carte), ['variante', 'layer']);
  assert.match(texteDe(carte.ou[1]), /container/);
  assert.ok(carte.quoi !== undefined && aplatirLesMorceaux(carte.quoi).length > 0);
  assert.ok(carte.geste !== undefined && aplatirLesMorceaux(carte.geste).length > 0, 'le geste est sa propre place');
  assert.deepEqual(idsDActions(carte), ['selectionner', 'ignorer']);
  assert.equal(carte.actions?.[0].principale, true);
  assert.equal(carte.actions?.[1].libelle, TEXTES.aFaireDuComposant.ignorerCeLayer);
  const encart = carte.encart;
  assert.equal(encart?.forme, 'valeurs', 'le token d’aujourd’hui face au token à créer');
  if (encart?.forme !== 'valeurs') return;
  assert.deepEqual([encart.titreAvant, encart.titreApres], ['Aujourd’hui', 'À créer']);
  assert.equal(encart.lignes.length, 1);
  const [avant, apres] = [encart.lignes[0].avant, encart.lignes[0].apres].map((morceaux) => ('mention' in morceaux[0] ? morceaux[0].mention : null));
  assert.equal(texteDe(avant!), 'Pastille/color/info/standard/background');
  assert.equal(texteDe(apres!), 'Pastille/color/info/standard/border');
  assert.deepEqual(marquesDe(avant!), ['cause:background']);
  assert.deepEqual(marquesDe(apres!), ['retenu:border']);
  assert.equal(aplatirLesMorceaux(carte.quoi ?? []), 'Le stroke est lié à un token background. Il faut un token border pour ce layer.', 'la phrase ne cite pas le token une seconde fois');
});

test('A2, trois constats C24 de trois variantes regroupés : une carte, Sélectionner vise les trois layers, Ignorer écarte les trois', () => {
  const [carte] = cartesDAFaire(A2, CONTEXTE);
  assert.equal(carte.groupe.length, 3);
  const donnees = carteDeConstat(carte, CONTEXTE, OPTIONS);
  verifier(donnees);
  assert.deepEqual(sortes(donnees), ['variantes', 'layer'], 'la ligne Où cite les trois variantes en une mention');
  assert.equal(donnees.tete.gravite, 'corriger');
  assert.deepEqual(idsDActions(donnees), ['selectionner', 'ignorer']);
  assert.equal(donnees.actions?.[1].libelle, TEXTES.aFaireDuComposant.ignorer, 'plusieurs constats : le libellé ne dit pas « ce layer »');
});

test('A7, constat sur un token du composant : la ligne Où nomme la collection Components, sans layer ni variante', () => {
  const carte = carteDe(A7);
  verifier(carte);
  assert.deepEqual(sortes(carte), ['collection']);
  assert.equal(texteDe(carte.ou[0]), 'Components');
  assert.deepEqual(idsDActions(carte), ['ignorer']);
  assert.equal(carte.actions?.[0].libelle, TEXTES.aFaireDuComposant.ignorer);
  const encart = carte.encart;
  assert.equal(encart?.forme, 'valeurs');
  if (encart?.forme !== 'valeurs') return;
  assert.deepEqual([encart.titreAvant, encart.titreApres], ['Aujourd’hui', 'Attendu par UCM']);
  const [avant, apres] = [encart.lignes[0].avant, encart.lignes[0].apres].map((morceaux) => ('mention' in morceaux[0] ? morceaux[0].mention : null));
  assert.equal(texteDe(avant!), 'Pastille/size/md/padding-x');
  assert.equal(texteDe(apres!), 'Pastille/size/medium/padding-x');
  assert.deepEqual([marquesDe(avant!), marquesDe(apres!)], [['retire:md'], ['retenu:medium']]);
  assert.equal(aplatirLesMorceaux(carte.quoi ?? []), 'Ce token écrit `md`. UCM écrit `medium`.');
});

test('A8, constat du moteur de l’Exporter : le titre est le quoi, l’action est le geste, le calque est dans la ligne Où', () => {
  const carte = carteDe(A8);
  verifier(carte);
  assert.equal(carte.tete.gravite, 'verifier');
  assert.equal(aplatirLesMorceaux(carte.quoi ?? []), 'Ce layer est masqué, et aucune propriété ne l’affiche.');
  assert.equal(aplatirLesMorceaux(carte.geste ?? []), 'Reliez sa visibilité à une propriété booléenne, ou supprimez-le.');
  assert.equal(texteDe(carte.ou.at(-1)!), 'Pictogramme');
  assert.deepEqual(idsDActions(carte), ['selectionner', 'ignorer']);
});

test('A9, information : tête info, pas de geste, pas d’Ignorer, Sélectionner quand elle vise des layers', () => {
  const carte = carteDInformation(ligneDInformation(A9, CONTEXTE), CONTEXTE, OPTIONS);
  verifier(carte);
  assert.equal(carte.tete.gravite, 'info');
  assert.equal(carte.geste, undefined);
  assert.deepEqual(idsDActions(carte), ['selectionner']);
  const sansLayer = carteDInformation(ligneDInformation({ ...A9, layers: [] }, CONTEXTE), CONTEXTE, OPTIONS);
  assert.equal(sansLayer.actions, undefined, 'sans layer, aucune rangée d’actions');
});

test('A10, mesure de contraste dans un mode : une ligne par mode, la ligne courante avec son aperçu, le rapport, le seuil et l’état', () => {
  const carte = carteDe(A10);
  verifier(carte);
  const encart = carte.encart;
  assert.equal(encart?.forme, 'mesure');
  if (encart?.forme !== 'mesure') return;
  assert.equal(encart.seuil, '4,5:1');
  assert.deepEqual(encart.titres, { gauche: 'Mode', apercu: 'Aperçu', contraste: 'Contraste', seuil: 'Seuil' });
  assert.deepEqual(encart.lignes.map((ligne) => [ligne.gauche === undefined ? null : texteDe(ligne.gauche), ligne.ratio, ligne.tenu, ligne.courante === true]), [
    ['Dark', '1,20:1', false, true],
    ['Light', '17,40:1', true, false],
  ]);
  assert.deepEqual([encart.lignes[0].fond, encart.lignes[0].encre], ['#000000', '#1a1a1a'], 'l’aperçu de la ligne courante');
  assert.equal(encart.lignes[1].fond, undefined, 'le relevé ne garde pas les couleurs des autres modes');
  assert.ok(carte.geste !== undefined);
});

test('aucune information perdue : chaque constat de contraste garde son rapport et son seuil dans la carte', () => {
  const cas: Constat[] = [
    A10,
    constat('C49:texte', 'C49', 'verifier', 'contraste', { usage: 'texte', champ: 'fills', calque: 'Libellé', rapport: 3.9, seuil: 4.5, mode: 'Theme en Dark', premierPlan: '#777777', fond: '#111111', rapports: JSON.stringify([['Theme en Light', 7.1], ['Theme en Dark', 3.9]]) }, ['info-standard'], ['container']),
    constat('C49:icone', 'C49', 'verifier', 'contraste', { usage: 'icone', rapport: 2.5, seuil: 3, calque: 'Pictogramme' }, ['info-standard'], ['picto']),
    constat('C49:sur-la-page', 'C49', 'verifier', 'contraste', { usage: 'texte', rapport: 3.1, seuil: 4.5, fondNomme: 'page', variableDuTheme: 'Color/Text/muted', garanti: 'oui', mode: 'Theme en Light', premierPlan: '#888888', fond: '#ffffff', rapports: JSON.stringify([['Theme en Dark', 5]]) }, ['info-standard'], ['container']),
    constat('C50:stroke', 'C50', 'verifier', 'contraste', { usage: 'stroke', rapport: 2.7, seuil: 3, mode: 'Theme en Dark', premierPlan: '#222222', fond: '#333333' }, ['info-standard'], ['contour']),
    constat('C50:anneau', 'C50', 'verifier', 'contraste', { usage: 'anneau', rapport: 1.5, seuil: 3, calque: 'Ring' }, ['info-standard'], ['container']),
  ];
  for (const c of cas) {
    const carte = carteDe(c);
    verifier(carte);
    const encart = carte.encart;
    const rapport = `${String(c.faits.rapport).replace('.', ',').replace(/^(\d+)$/, '$1,00').replace(/^(\d+,\d)$/, '$10')}:1`;
    const seuil = `${String(c.faits.seuil).replace('.', ',')}:1`;
    if (encart?.forme === 'liste') {
      // Une mesure sans mode lisible : une ligne de liste dit le rapport et le seuil.
      assert.equal(aplatirLesMorceaux(encart.lignes[0]), `\`${rapport}\`, seuil ${seuil}`, c.id);
      continue;
    }
    assert.equal(encart?.forme, 'mesure', c.id);
    if (encart?.forme !== 'mesure') continue;
    const courante = encart.lignes.find((ligne) => ligne.courante === true)!;
    assert.equal(courante.ratio, rapport, `${c.id} : le rapport`);
    assert.equal(encart.seuil, seuil, `${c.id} : le seuil`);
  }
});

test('A14, constat ignoré : état ignoré, gravité gardée, Ne plus ignorer est la seule action et passe l’analyse périmée', () => {
  const carte = carteIgnoree(carteDAFaire(A1, CONTEXTE), CONTEXTE, OPTIONS);
  verifier(carte);
  assert.equal(carte.etat, 'ignoree');
  assert.equal(carte.tete.gravite, 'corriger');
  assert.deepEqual(idsDActions(carte), ['ne-plus-ignorer']);
  assert.equal(carte.geste, undefined, 'une carte ignorée n’a que sa phrase');
  assert.equal(carteIgnoree(carteDAFaire(A1, CONTEXTE), CONTEXTE, { ...OPTIONS, inactif: true }).actions?.[0].inactive, true);
});

test('A15, bloquant : tête bloquant, conséquence en gris, geste, Sélectionner du layer Contour', () => {
  const carte = carteDe(A15);
  verifier(carte);
  assert.equal(carte.tete.gravite, 'bloquant');
  assert.equal(texteDe(carte.ou.at(-1)!), 'Contour');
  assert.deepEqual(idsDActions(carte), ['selectionner', 'ignorer']);
});

test('Sélectionner dit « Sélectionnés » et se grise quand les layers le sont déjà ; l’analyse périmée grise Sélectionner et Ignorer', () => {
  const fait = carteDeConstat(carteDAFaire(A1, CONTEXTE), CONTEXTE, { selectionnes: ['container'], inactif: false });
  assert.equal(fait.actions?.[0].libelle, TEXTES.elementsDuPanneau.selectionnes);
  assert.equal(fait.actions?.[0].inactive, true);
  assert.equal(fait.actions?.[1].inactive, false);
  const perimee = carteDeConstat(carteDAFaire(A1, CONTEXTE), CONTEXTE, { selectionnes: [], inactif: true });
  assert.deepEqual((perimee.actions ?? []).map((action) => action.inactive), [true, true]);
});

test('la limite de lecture n’a pas d’Ignorer', () => {
  const limite = carteDe({ ...A10, limite: true });
  assert.deepEqual(idsDActions(limite), ['selectionner']);
});

test('chaque carte rendue par le socle pose ses places dans l’ordre : tête, ligne Où, phrase, encart, geste, actions', () => {
  const rendue = comme(creerCarteDeConstat(carteDe(A1), {}, TEXTES.carteDeConstat));
  const classes = rendue.children.map((enfant) => (enfant as ElementDeTest).className);
  assert.equal(classes[0], 'carte-constat-contexte');
  assert.deepEqual(classes.slice(1), ['carte-constat-quoi', 'carte-constat-encart carte-constat-valeurs', 'carte-constat-geste', 'carte-constat-actions']);
  const actions = rendue.querySelectorAll('.carte-constat-actions button');
  assert.deepEqual(actions.map((bouton) => bouton.textContent), ['Sélectionner', 'Ignorer ce layer']);
});

test('la carte du composant sans token : variantes dans la ligne Où, quoi, nombre de layers, geste', () => {
  const carte = carteSansTokens('Pastille', carteDe(A1).ou[0], 8, 12);
  verifier(carte);
  assert.equal(carte.tete.gravite, 'corriger');
  assert.deepEqual(sortes(carte), ['variante']);
  assert.equal(aplatirLesMorceaux(carte.consequence ?? []), '12 layers');
  assert.equal(aplatirLesMorceaux(carte.geste ?? []), 'Préparez les tokens de Pastille');
  const sansVariantes = carteSansTokens('Pastille', null, 8, 12);
  assert.deepEqual(sansVariantes.ou, []);
  assert.equal(aplatirLesMorceaux(sansVariantes.consequence ?? []), '8 variantes, 12 layers');
});

// B1 : la variante « Severity= » n'a pas de segment vide.
test('B1 : un constat C22 dont la variante n’a pas de valeur ne cite aucune mention de segment vide', () => {
  const sansValeur = { id: 'severity-vide', nom: 'Severity=' };
  const contexte: ContexteDAFaire = { ...CONTEXTE, variants: [...VARIANTS, sansValeur] };
  const c22 = constat('C22:vide', 'C22', 'corriger', 'liaisons', { axe: 'Severity', valeur: 'success', segment: '', token: 'Pastille/color/info/standard/background', champ: 'fills', calque: 'container' }, ['severity-vide'], ['container']);
  const carte = carteDeConstat(carteDAFaire(c22, contexte), contexte, OPTIONS);
  const citees = [...carte.ou, ...(carte.quoi ?? []).flatMap((morceau) => ('mention' in morceau ? [morceau.mention] : []))];
  for (const mention of citees) for (const segment of mention.segments) assert.notEqual(segment.texte.trim(), '', `${mention.sorte} : segment vide`);
});

// B3 : pas de virgule en tête du lieu quand le composant n'a pas de variantes à citer.
test('B3 : le lieu d’un composant sans variantes ne commence pas par une virgule', () => {
  const sans: ContexteDAFaire = { composant: 'Medaille', variants: [], layers: new Map([['contour', 'Contour']]) };
  const lieu = lieuDe(constat('C49:trait', 'C49', 'verifier', 'contraste', { usage: 'stroke', champ: 'strokes', calque: 'Contour', rapport: 1.41, seuil: 3 }, [], ['contour']), sans, { apres: ['1,41:1 au lieu de 3:1'] });
  assert.notEqual(lieu[0], ', ');
  const carte = carteDeConstat(carteDAFaire(constat('C49:trait', 'C49', 'verifier', 'contraste', { usage: 'stroke', champ: 'strokes', calque: 'Contour', rapport: 1.41, seuil: 3 }, [], ['contour']), sans), sans, OPTIONS);
  verifier(carte);
  assert.ok(carte.ou.length > 0);
  for (const place of carte.ou) assert.notEqual(texteDe(place).trim(), '');
});

// B6 : le contexte ne contredit pas la phrase.
test('B6 : un constat du moteur qui nomme son calque garde ce calque dans la ligne Où, même quand layers désigne un autre layer', () => {
  const c42 = constat('moteur:C42', 'C42', 'verifier', 'export', { titre: 'Layer « Contour » : l’alignement du stroke est illisible.', impact: 'Le contrat de Pastille omet ce champ.', action: 'Corrigez ce champ dans Figma.', calque: 'Contour' }, [], ['container']);
  const carte = carteDe(c42);
  assert.equal(texteDe(carte.ou.at(-1)!), 'Contour', 'la ligne Où dit le calque de la phrase, pas le layer de `layers`');
  assert.ok(!carte.ou.some((mention) => texteDe(mention) === 'container'));
});

test('B6 : sans fait `calque`, le constat du moteur prend le nom du layer qu’il vise (cas fabriqué du catalogue)', () => {
  const c42 = constat('moteur:C42', 'C42', 'verifier', 'export', { titre: 'Layer « Contour » : l’alignement du stroke est illisible.', action: 'Corrigez ce champ dans Figma.' }, [], ['container']);
  assert.equal(texteDe(carteDe(c42).ou.at(-1)!), 'container');
});

// B4 et B5 : le catalogue fabrique « creer », « v0 », « state » et la paire Pastille/Pastille ; aucun ne vient d'une carte du panneau.
test('B4 : une variante que le contexte ne connaît pas garde son identifiant, jamais un nom inventé : aucune valeur interne n’est ajoutée', () => {
  const c33 = constat('C33:v0', 'C33', 'verifier', 'variants', { variant: 'v0', famille: 'color' }, ['v0'], []);
  const carte = carteDe(c33);
  assert.ok(!aplatirLesMorceaux(carte.quoi ?? []).includes('creer'));
  verifier(carte);
});

test('la carte du C42 affiche l’effet de la propriété dans les variants sans instance', () => {
  const impact = 'La propriété « color » n’agit pas dans ces variants.';
  const carte = carteDe(constat('moteur:C42:absence', 'C42', 'verifier', 'export', {
    titre: 'L’instance « Button-a-exposer » manque dans les variants suivants :', impact,
    action: 'Si cette absence est voulue, gardez ces variants sans l’instance.',
    elements: '« Size=Petit »',
  }, ['info-standard'], []));
  assert.equal(aplatirLesMorceaux(carte.consequence ?? []), impact);
  const rendue = comme(creerCarteDeConstat(carte, {}, TEXTES.carteDeConstat));
  assert.ok(rendue.textContent.includes('n’agit pas dans ces variants.'));
  const contenu = rendue.textContent;
  const positions = ['manque dans', 'Petit', 'n’agit pas', 'Si cette absence'].map((t) => contenu.indexOf(t));
  assert.ok(positions.every((p, i) => p >= 0 && (i === 0 || p > positions[i - 1])), JSON.stringify(positions));
});

test('le C42 validé propose C’est voulu seulement quand le geste est offert', () => {
  const c = constat('moteur:C42:valide', 'C42', 'verifier', 'export', {
    titre: '« .Pastille » n’est que dans 1 variant sur 2 : « Size=Small ».',
    impact: 'Dans « Size=Large », la propriété exposée de « .Pastille » (« Size ») n’a donc aucun effet.',
    action: 'Si c’est un oubli, ajoutez « .Pastille » dans ce variant, puis réexportez.',
  }, [], ['picto'], { gardable: true });
  for (const sansIgnorer of [false, true]) {
    const carte = carteDeConstat(carteDAFaire(c, CONTEXTE), CONTEXTE, { ...OPTIONS, sansIgnorer });
    const dom = comme(creerCarteDeConstat(carte, {}, TEXTES.carteDeConstat));
    assert.equal(dom.textContent.includes('Si c’est voulu, cliquez sur'), !sansIgnorer);
    assert.equal(carte.actions?.some((a) => a.libelle === 'C’est voulu'), !sansIgnorer);
    assert.equal(carte.encart, undefined);
    assert.equal(aplatirLesMorceaux(carte.quoi ?? []), c.faits.titre);
    assert.equal(aplatirLesMorceaux(carte.consequence ?? []), c.faits.impact);
  }
});
