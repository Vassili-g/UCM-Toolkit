/** Le choix de variables et la feuille de revue de P49, hors du runtime Figma. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { comme, ElementDeTest, poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';
import { createCarteTokens } from '../src/ui/components/CarteTokens';
import { createBandeDesChangements, nombreDeChangements } from '../src/ui/components/BandeDesChangements';
import { TEXTES } from '../src/ui/textes';
import { rapprocherLeChoix } from '../src/tokens/choix';
import type { ReleveDesCollections } from '../src/tokens/collections';
import type { ChangementsDuContenu } from '../src/tokens/baseDesChangements';
import type { ChangementDeToken } from '../src/tokens/changements';
import { completerLeDomDeRevue } from './aides/interfaceMontee';
import { svgDuSigne } from '@ucm-kit/core/referentiel';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { lectureDuFichier } from './aides/lectureDuFichier';
import { releverLesCollections } from '../src/tokens/collections';
import { cocherUneCollection, cocherUnDossierDeStyles } from '../src/tokens/choix';
import { vueDuChoix } from '../src/tokens/vueDuChoix';
import { collection, variable, alias } from './fichierDeVariables';

/** La puce rouge des bloquants d'une carte : sans nombre, qu'elle porte dans son titre. */
const pucesRouges = (racine: ElementDeTest, selecteur = '.puce-constat') => [...racine.querySelectorAll(selecteur)].filter((puce) => puce.classList.contains('ton-bloquant'));

function fichierAvecStyles() {
  const c = collection('mesures', 'Mesures', ['Base']);
  const l = lectureDuFichier({ collections: [c], variables: [variable(c, 'taille', 'taille', 'FLOAT', [16])], textStyles: [] });
  l.stylesDeTexte.push({ id: 'texte', key: 'kt', name: 'Écrans/Corps', fontSize: 16, description: '',
    lineHeight: { unit: 'PERCENT', value: 150 }, letterSpacing: { unit: 'PIXELS', value: 0 },
    textCase: 'ORIGINAL', textDecoration: 'NONE', leadingTrim: 'NONE', paragraphSpacing: 0, paragraphIndent: 0,
    fontName: { family: 'Orbe', style: 'Regular' }, boundVariables: { fontSize: alias('taille') } });
  l.stylesDEffet.push({ id: 'ombre', key: 'ko', name: 'Flottant', description: '', effects: [{ type: 'LAYER_BLUR', radius: 4, visible: true }] });
  l.stylesDePeinture.push({ id: 'peinture', key: 'kp', name: 'Aube', description: '', paints: [{ type: 'GRADIENT_LINEAR' }] });
  return l;
}

test('P47 3.7 les cartes reprennent les valeurs et les classes de la maquette validée', () => {
  dom();
  const proposition = readFileSync(join(__dirname, '../../../docs/notes/Recherches/Refonte de l\'Exporter/Maquettes/proposition.js'), 'utf8');
  const signes = runInNewContext(`(${proposition.match(/P\.sortes = (\{[^;]+\});/)![1]})`) as Record<string, string>;
  const donnees = JSON.parse(JSON.stringify(runInNewContext(`(${proposition.slice(proposition.indexOf('const donnees = {') + 'const donnees = '.length, proposition.indexOf('}[nom];') + 1)})`))) as Record<string, { nombre: number; dossiers: [string, number][]; styles: string[] }>;
  const sortes = ['typography', 'shadow', 'gradient'] as const;
  const styles = Object.entries(donnees).map(([nom, d], i) => ({ sorte: sortes[i], dossiers: d.dossiers.map(([dossier, n]) => ({
    segment: dossier === 'Sans dossier' ? '' : dossier.toLowerCase(), nom: dossier === 'Sans dossier' ? '' : dossier,
    nombreDeStyles: n, noms: [...d.styles],
  })) }));
  const r = { collections: [], libraries: [], constats: [], styles };
  const ui = createCarteTokens();
  ui.recevoirCollections(r);
  ui.recevoirChoix({ type: 'choix', etat: rapprocherLeChoix(r, null), nonLu: false, source: 'poste' });
  assert.equal(ui.aucuneCollection(), false);
  const cartes = comme(ui.element.querySelector('.tokens-collections')).querySelectorAll('.carte');
  assert.deepEqual(cartes.map(c => comme(c.querySelector('.nom')).textContent), Object.keys(signes));
  cartes.forEach((carte, i) => {
    const nom = Object.keys(signes)[i];
    const attendu = donnees[nom];
    assert.equal(comme(carte.querySelector('.signe')).innerHTML, svgDuSigne(signes[nom], 12));
    assert.equal(comme(carte.querySelector('.meta')).textContent, `${attendu.nombre} ${attendu.nombre === 1 ? 'style' : 'styles'}`);
    assert.equal(comme(carte.querySelector('.case')).getAttribute('aria-label'), `Publier les styles ${nom}`);
    assert.equal(comme(carte.querySelector('.noms-corps')).hidden, nom !== 'Textes');
    assert.equal(comme(carte.querySelector('.sous')).textContent, 'Dossiers');
    assert.deepEqual(carte.querySelectorAll('.rang').map(l => l.textContent), attendu.dossiers.map(([n, total]) => `${n}${total}`));
    assert.ok(carte.querySelectorAll('.case').every(c => c.checked));
    assert.ok(carte.querySelector('.tete .pile'));
    assert.ok(carte.querySelector('.tete .droite'));
  });
});

test('P47 3.7 trois sortes ordonnées portent les signes et un dossier répond sans sandbox', () => {
  dom();
  const l = fichierAvecStyles();
  const r = releverLesCollections(l);
  const envois: unknown[] = [];
  let calculsSandbox = 0;
  Object.assign(globalThis, { parent: { postMessage() { calculsSandbox++; } } });
  const ui = createCarteTokens({ onChoix: c => envois.push(c) });
  ui.recevoirCollections(r);
  ui.recevoirChoix({ type: 'choix', etat: rapprocherLeChoix(r, null), nonLu: false, source: 'poste' });
  const liste = comme(ui.element.querySelector('.tokens-collections'));
  assert.deepEqual(liste.querySelectorAll('.nom').map(n => n.textContent), ['Mesures', 'Textes', 'Ombres', 'Dégradés']);
  assert.deepEqual(liste.querySelectorAll('.signe').map(s => s.innerHTML), ['variable', 'text-style', 'usage-effet', 'degrade'].map(s => svgDuSigne(s, 12)));
  assert.match(liste.querySelectorAll('.carte')[2].textContent, /Sans dossier/);
  const texte = liste.querySelectorAll('.carte')[1];
  const caseDossier = comme(texte.querySelector('.rang input'));
  caseDossier.checked = false;
  caseDossier.dispatchEvent(new Event('change'));
  assert.equal(envois.length, 1);
  assert.equal(calculsSandbox, 0);
  assert.equal(comme(liste.querySelectorAll('.carte')[1].querySelector('.rang input')).checked, false);
  assert.match(ui.resumeDuChoix()!, /2 styles/);
});

test('P47 3.7 seule une collection dont dépend un style choisi se dit dans sa tête', () => {
  dom();
  const l = fichierAvecStyles();
  const r = releverLesCollections(l);
  let etat = cocherUneCollection(rapprocherLeChoix(r, null), 'mesures', false);
  const ui = createCarteTokens();
  ui.recevoirCollections(r);
  ui.recevoirChoix({ type: 'choix', etat, source: 'poste', nonLu: false });
  ui.recevoirVue(vueDuChoix(l, etat));
  const metas = () => comme(ui.element.querySelector('.tokens-collections')).querySelectorAll('.carte').slice(1).map(c => comme(c.querySelector('.pile')).textContent);
  assert.match(metas()[0], /Reçoit les valeurs de Mesures, non publiée/);
  assert.doesNotMatch(metas()[1], /Reçoit/);
  etat = cocherUnDossierDeStyles(etat, 'typography', 'écrans', false);
  ui.recevoirChoix({ type: 'choix', etat, source: 'poste', nonLu: false });
  ui.recevoirVue(vueDuChoix(l, etat));
  assert.doesNotMatch(metas()[0], /Reçoit/);
});

test('P47 3.7 un style bloquant ouvre sa carte et le rappel du pied la cible', () => {
  dom();
  const ui = createCarteTokens();
  const r = releverLesCollections(fichierAvecStyles());
  ui.recevoirCollections(r);
  ui.recevoirChoix({ type: 'choix', etat: rapprocherLeChoix(r, null), nonLu: false, source: 'poste' });
  ui.recevoirBloquants([{ severite: 'danger', famille: 'fichier', titre: 'Style « Écrans/Corps », interligne Auto.',
    impact: 'La publication de ce style est refusée.', action: 'Choisissez un interligne en pixels.' }]);
  const texte = comme(ui.element.querySelector('.tokens-collections')).querySelectorAll('.carte')[1];
  assert.equal(pucesRouges(texte)[0]?.title, TEXTES.publication.pointsACorriger(1));
  assert.equal(comme(texte.querySelector('.noms-corps')).hidden, false);
  assert.equal(ui.element.querySelectorAll('.tokens-alertes .carte-constat').length, 0);
  comme(texte.querySelector('.tete-bouton')).clic();
  Object.assign(texte, { scrollIntoView() {} });
  ui.montrerPremierBloquant();
  assert.ok(texte.classes.has('carte-ciblee'));
  assert.equal(comme(texte.querySelector('.noms-corps')).hidden, false);
});

test('P47 3.7 un point de style homonyme reste visible dans chaque sorte concernée', () => {
  dom();
  const l = fichierAvecStyles();
  l.stylesDEffet[0].name = 'Écrans/Corps';
  const r = releverLesCollections(l);
  const ui = createCarteTokens();
  ui.recevoirCollections(r);
  ui.recevoirChoix({ type: 'choix', etat: rapprocherLeChoix(r, null), nonLu: false, source: 'poste' });
  ui.recevoirBloquants([{ severite: 'danger', famille: 'fichier', titre: 'Style « Écrans/Corps », champ illisible.',
    impact: 'Le style manque.', action: 'Vérifiez le style dans Figma.' }]);
  assert.equal(pucesRouges(comme(ui.element), '.tokens-collections .puce-constat').length, 2);
  assert.equal(ui.element.querySelectorAll('.tokens-alertes .carte-constat').length, 0);
});

const releve: ReleveDesCollections = {
  collections: [{ id: 'c1', key: 'k1', nom: 'Nuancier', prefixe: 'nuancier', nombreDeVariables: 9,
    modes: [{ modeId: 'm1', name: 'Clair' }], modeParDefaut: 'm1', extensions: [], dossiers: [] }],
  libraries: [{ key: 'l1', nom: 'Base', nomDeLibrary: 'Fondation', nombreDeVariables: 3, modes: [] }], constats: [],
};
const modifiee = (rang: number): ChangementDeToken => ({ nature: 'modifiee', modifiee: true, mode: 'Sombre',
  avant: { p: `nuancier.c${rang}`, t: 'color', v: { Sombre: 'a' }, h: { Sombre: '#112233FF' } },
  apres: { p: `nuancier.c${rang}`, t: 'color', v: { Sombre: 'b' }, h: { Sombre: '#445566FF' } } });
const changements = (entrees: ChangementsDuContenu['entrees']): ChangementsDuContenu => ({
  source: 'base', historiqueNonLu: false, posteTropGrand: false, identique: false, rienAPublier: false, entrees,
});
function dom() {
  poserLeDom();
  completerLeDomDeRevue();
  Object.defineProperty(globalThis, 'HTMLElement', { configurable: true, value: ElementDeTest });
  Object.assign(document, { body: new ElementDeTest('BODY'), addEventListener() {}, removeEventListener() {} });
}
function carte() {
  dom();
  const ui = createCarteTokens();
  ui.recevoirCollections(releve);
  ui.recevoirChoix({ type: 'choix', etat: rapprocherLeChoix(releve, null), nonLu: false, source: 'poste' });
  return ui;
}
function ouvrir(entrees = [modifiee(1)] as ChangementsDuContenu['entrees']) {
  dom();
  const ui = createBandeDesChangements({ onActualiser() {} });
  ui.mettre(changements(entrees), [{ prefixe: 'nuancier', nom: 'Nuancier' }]);
  comme(ui.element.querySelector('.bande-element')).clic();
  return { ui, voile: comme(document.body.querySelector('.feuille-voile-haut')) };
}
test('J3 la bande ouvre une feuille haute et ne déplie aucun contenu sur place', () => {
  const { ui, voile } = ouvrir();
  const bande = comme(ui.element.querySelector('.bande-element'));
  assert.equal(bande.getAttribute('aria-haspopup'), 'dialog');
  assert.equal(bande.getAttribute('aria-expanded'), null);
  assert.ok(bande.querySelector('.chevron-svg.suivant'));
  assert.equal(ui.element.querySelector('.sommaire-elements'), null);
  assert.equal(comme(voile.querySelector('[role="dialog"]')).getAttribute('aria-modal'), 'true');
});
test('J3 les filtres gardent la tête et son rang, le filtre vide utilise le socle', () => {
  const { voile } = ouvrir();
  const tete = comme(voile.querySelector('.tete-changements'));
  const parent = tete.parent;
  const rang = parent!.children.indexOf(tete);
  comme(voile.querySelectorAll('.puce-element').find(p => p.textContent.startsWith('Retirées'))).clic();
  assert.equal(tete.parent, parent);
  assert.equal(parent!.children.indexOf(tete), rang);
  assert.ok(voile.classes.has('feuille-voile-haut'));
  assert.ok(voile.querySelector('.vc-vide'));
  const css = readFileSync(join(__dirname, '../../plugin-socle/src/ui/socle.css'), 'utf8');
  assert.match(css, /\.feuille-voile-haut\s*\{[^}]*align-items: flex-start/);
  assert.match(css, /\.feuille-voile-haut \.feuille\s*\{[^}]*height: calc\(100vh - 2 \* var\(--espace-page\)\)/);
});
test('J3 chaque filtre compte les variables selon leur nature', () => {
  const entrees: ChangementsDuContenu['entrees'] = [modifiee(1), { nature: 'collection-exclue', prefixe: 'autre', nombre: 8 }];
  const { voile } = ouvrir(entrees);
  const filtres = ['tout', 'modifiee', 'renommee', 'nouvelle', 'retiree'] as const;
  assert.deepEqual(voile.querySelectorAll('.puce-element .nombre').map(p => Number(p.textContent)), filtres.map(f => nombreDeChangements(entrees, f)));
});
test('J3 le tableau montre le type, les valeurs colorées et le mode', () => {
  const { voile } = ouvrir();
  const ligne = comme(voile.querySelector('.ligne-changement'));
  assert.equal(comme(ligne.querySelector('.signe')).innerHTML, svgDuSigne('type-color', 12));
  assert.equal(comme(ligne.querySelector('.seg-ancien')).textContent, '#112233');
  assert.equal(comme(ligne.querySelector('.seg-nouveau')).textContent, '#445566');
  assert.equal(ligne.querySelectorAll('.puce-couleur').length, 2);
  assert.equal(comme(ligne.querySelector('.chg-mode')).textContent, 'Sombre');
});
test('J3 le signe suit le type primitif, y compris une famille de caractères', () => {
  const types = ['color', 'number', 'string', 'boolean', 'fontFamily'] as const;
  const { voile } = ouvrir(types.map((t, i) => ({ nature: 'nouvelle', apres: { p: 'nuancier.v' + i, t, v: { '': 'a' }, a: { '': 'valeur' } } })));
  assert.deepEqual(voile.querySelectorAll('.ligne-changement .signe').map(s => s.innerHTML),
    ['type-color', 'type-number', 'type-string', 'type-boolean', 'type-string'].map(s => svgDuSigne(s, 12)));
});
test('J3 une collection décochée montre le retrait groupé et aucune variable', () => {
  const { voile } = ouvrir([{ nature: 'collection-exclue', prefixe: 'nuancier', nombre: 9 }]);
  assert.equal(voile.querySelectorAll('.ligne-changement').length, 0);
  assert.equal(comme(voile.querySelector('.chg-retrait-collection')).textContent, TEXTES.tokensP49.retrait(9));
  assert.match(comme(voile.querySelector('.groupe-changements')).textContent, /Nuancier/);
});
test('J3 le compte de la carte suit les relevés sans remplacer la carte et se tait à zéro', () => {
  const ui = carte();
  const collection = comme(ui.element.querySelector('.carte'));
  assert.equal(collection.querySelector('.compte-changements'), null);
  ui.recevoirChangements(changements(Array.from({ length: 7 }, (_, i) => modifiee(i))));
  assert.equal(ui.element.querySelector('.carte'), collection);
  assert.equal(comme(collection.querySelector('.compte-changements .nombre')).textContent, '7');
  assert.ok(comme(collection.querySelector('.droite')).childNodes.at(-1) !== collection.querySelector('.compte-changements'));
  ui.recevoirChangements(changements([{ nature: 'collection-exclue', prefixe: 'nuancier', nombre: 9 }]));
  assert.equal(comme(collection.querySelector('.compte-changements')).textContent, `9 ${TEXTES.tokensP49.compte(9, true)}`);
  ui.recevoirChangements(changements([]));
  assert.equal(collection.querySelector('.compte-changements'), null);
});
test('J3 un bloquant nommé vit dans la collection, un point global reste en tête', () => {
  const ui = carte();
  ui.recevoirBloquants([{ severite: 'danger', famille: 'fichier', titre: 'Une valeur manque.', elements: ['Nuancier / rouge'], impact: 'La valeur manque dans le code.', action: 'Donnez une valeur à la variable.' },
    { severite: 'danger', famille: 'fichier', titre: 'Le fichier est illisible.', impact: 'Les tokens ne partent pas.', action: 'Actualisez.' }]);
  const collection = comme(ui.element.querySelector('.carte'));
  assert.equal(pucesRouges(collection)[0]?.title, TEXTES.publication.pointsACorriger(1));
  assert.match(comme(collection.querySelector('.noms-corps')).textContent, /Une valeur manque/);
  assert.equal(comme(collection.querySelector('.noms-corps')).hidden, false);
  const alertes = comme(ui.element.querySelector('.tokens-alertes'));
  assert.doesNotMatch(alertes.textContent, /Une valeur manque/);
  assert.match(alertes.textContent, /Le fichier est illisible/);
});
test('J3 le rappel ouvre et marque la première carte bloquante', () => {
  const ui = carte();
  ui.recevoirBloquants([{ severite: 'danger', famille: 'fichier', titre: 'Une valeur manque.', elements: ['Nuancier / rouge'], impact: 'La valeur manque dans le code.', action: 'Donnez une valeur à la variable.' }]);
  const collection = comme(ui.element.querySelector('.carte'));
  comme(collection.querySelector('.tete-bouton')).clic();
  let defilee = false;
  Object.assign(collection, { scrollIntoView() { defilee = true; } });
  (ui as typeof ui & { montrerPremierBloquant(): void }).montrerPremierBloquant();
  assert.equal(comme(collection.querySelector('.noms-corps')).hidden, false);
  assert.ok(collection.classes.has('carte-ciblee'));
  assert.equal(defilee, true);
});
test('J3 Variables contient les collections et libraries, Styles attend une carte', () => {
  const ui = carte();
  const liste = comme(ui.element.querySelector('.tokens-collections'));
  assert.deepEqual(liste.querySelectorAll('.intertitre h2').map(t => t.textContent), ['Variables']);
  assert.deepEqual(liste.querySelectorAll('.signe').map(s => s.innerHTML), ['variable', 'library'].map(s => svgDuSigne(s, 12)));
  assert.equal(liste.children[0].querySelector('input'), null);
  const style = document.createElement('div');
  (ui as typeof ui & { recevoirCartesDeStyles(cartes: readonly HTMLElement[]): void }).recevoirCartesDeStyles([style]);
  assert.deepEqual(liste.querySelectorAll('.intertitre h2').map(t => t.textContent), ['Variables', 'Styles']);
  assert.equal(liste.childNodes.at(-1), style);
});
test('J3 le pied de feuille nomme le dépôt et la branche reçus, même après un filtre', () => {
  const { ui, voile } = ouvrir();
  ui.recevoirBase('atelier/interface', 'livraison');
  assert.match(comme(voile.querySelector('.feuille-pied')).textContent, /atelier\/interface, branche livraison/);
  comme(voile.querySelectorAll('.puce-element').find(p => p.textContent.startsWith('Retirées'))).clic();
  assert.match(comme(voile.querySelector('.feuille-pied')).textContent, /atelier\/interface, branche livraison/);
});
test('J3 les cibles illisibles se lisent dans la collection, sans alerte en tête', () => {
  const ui = carte();
  ui.recevoirVue({ libraries: [], conflits: [], blocages: [{ genre: 'variable-de-library-illisible', cibleId: 'v0', bloquant: true,
    variables: [{ id: 'v1', nom: 'surface', collectionId: 'c1', collectionNom: 'Nuancier' }] }] });
  assert.ok(ui.libraryIllisible());
  assert.equal(ui.element.querySelectorAll('.tokens-alertes .carte-constat').length, 0);
  assert.equal(pucesRouges(comme(ui.element.querySelector('.carte')))[0]?.title, TEXTES.publication.pointsACorriger(1));
  assert.match(comme(ui.element.querySelector('.carte .noms-corps')).textContent, /surface/);
});
test('les avertissements d’un style ou d’une collection se lisent dans sa carte, sous la bande, et les champs en dur tiennent en une mention', () => {
  dom();
  const r = {
    collections: [{ id: 'c1', key: 'c1', nom: 'Mesures', prefixe: 'mesures', nombreDeVariables: 2, modes: [{ modeId: 'm', name: 'Base' }], modeParDefaut: 'm', extensions: [], dossiers: [] }],
    libraries: [], constats: [],
    styles: [
      { sorte: 'typography' as const, dossiers: [{ segment: 'ecrans', nom: 'Écrans', nombreDeStyles: 2, noms: ['Écrans/Corps', 'Écrans/Titre'] }] },
      { sorte: 'shadow' as const, dossiers: [{ segment: '', nom: '', nombreDeStyles: 1, noms: ['Flottant'] }] },
    ],
  };
  const ui = createCarteTokens();
  ui.recevoirCollections(r);
  ui.recevoirChoix({ type: 'choix', etat: rapprocherLeChoix(r, null), nonLu: false, source: 'poste' });
  const enDur = (style: string, champ: string) => `Style « ${style} », ${champ} : sa valeur est en dur, à vérifier. Le développeur recevra une valeur indépendante des variables. Liez ce champ à une variable dans Figma, puis actualisez dans le plugin.`;
  const collision = 'Variables « marge/-4 » et « marge/4 » : ces variables reçoivent le même nom dans le code du développeur, « --mesures-marge-4 ». Le signe « - » de « marge/-4 » disparaît dans le code. Le développeur ne pourra pas générer la feuille CSS des tokens. Renommez « marge/-4 » en « marge/negative-4 », puis réexportez.';
  const fichier = 'Le profil du fichier est à vérifier.';
  ui.recevoirAvertissements([enDur('Écrans/Corps', 'taille'), enDur('Écrans/Corps', 'interligne'), enDur('Écrans/Titre', 'taille'), enDur('Flottant', 'effet 1, couleur'), collision, fichier]);
  const tete = comme(ui.element.querySelector('.tokens-alertes'));
  assert.deepEqual(tete.querySelectorAll('.alerte').map(a => a.textContent.trim()), [fichier]);
  const cartes = comme(ui.element.querySelector('.tokens-collections')).querySelectorAll('.carte');
  const mentions = (nom: string) => comme(cartes.find(c => comme(c.querySelector('.nom')).textContent.startsWith(nom))).querySelectorAll('.noms-corps .alerte').map(a => a.textContent.trim());
  assert.deepEqual(mentions('Mesures'), [collision]);
  assert.deepEqual(mentions('Textes'), [TEXTES.tokens.valeursEnDur(2)]);
  assert.deepEqual(mentions('Ombres'), [TEXTES.tokens.valeursEnDur(1)]);
  assert.ok(cartes.every(c => !comme(c.querySelector('.noms-corps')).hidden));
});
