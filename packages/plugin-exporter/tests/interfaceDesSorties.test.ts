/**
 * L'interface des fichiers pour le code (P52, 4.3) : la galerie joue chaque écran de la maquette par l'interface réelle, et ce test lit
 * dans le DOM les faits de la maquette (classes, textes, attributs, présence). Les signes sont ceux du kit, comparés à leur tracé.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { createRequire } from 'node:module';

import { svgDuSigne } from '@ucm-kit/core/referentiel';
import { comme, ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';
import { TEXTES } from '../src/ui/textes';
import { monter } from './aides/interfaceMontee';
import type { InterfaceMontee, Message } from './aides/interfaceMontee';

type Etape = { message?: Message; clic?: string };
type Etat = { id: string; atteinte?: Etape[] };
const require_ = createRequire(import.meta.url);
const { ETATS } = require_('../galerie/etats.cjs') as { ETATS: Etat[] };
const css = fs.readFileSync(path.resolve(__dirname, '../src/ui/styles.css'), 'utf8');

const DEPLIAGE = '.carte-fichiers .tete-bouton';
// Le clic sur l'étiquette du pied fait défiler la carte du point : le DOM de test ne mesure rien.
Object.assign(ElementDeTest.prototype, { scrollIntoView() {} });

/** Joue l'état de la galerie par l'interface réelle. Un clic au sélecteur que le DOM de test ne lit pas (`:last-child`) est sauté. */
function jouer(id: string, { sans }: { sans?: string } = {}): InterfaceMontee {
  const etat = ETATS.find((candidat) => candidat.id === id);
  assert.ok(etat?.atteinte, id);
  const ui = monter();
  for (const etape of etat.atteinte) {
    if (etape.message) ui.recevoir(etape.message);
    if (!etape.clic || etape.clic === sans || etape.clic.includes(':')) continue;
    const cible = comme(ui.app.querySelector(etape.clic));
    assert.ok(cible, etape.clic);
    cible.clic();
  }
  return ui;
}

/** Le tracé d'un signe du kit à la taille de la tuile, comme `creerSigne` le pose. */
const trace = (id: string): string => svgDuSigne(id, 12);
const texte = (element: ElementDeTest | null): string | undefined => element?.textContent;

/** Les déclarations d'une règle de `styles.css` écrite seule sur son sélecteur. */
function declarations(selecteur: string): Record<string, string> {
  const echappe = selecteur.replace(/[.[\]'=]/g, '\\$&');
  const bloc = new RegExp(`(?:^|\\n)${echappe}\\s*\\{([^}]*)\\}`).exec(css);
  assert.ok(bloc, `règle ${selecteur} absente de styles.css`);
  return Object.fromEntries([...bloc[1].matchAll(/([\w-]+):\s*([^;]+);/g)].map(([, nom, valeur]) => [nom, valeur.trim()]));
}

// Écran 1 : Fichiers envoyés

test('la section Fichiers envoyés suit les collections, avec leur intertitre, et sa carte arrive repliée, sans case', () => {
  const ui = jouer('tokens-fichiers-envoyes', { sans: DEPLIAGE });
  const sections = ui.vue('tokens').querySelectorAll('.tokens-collections');
  assert.equal(sections.length, 2);
  const [, fichiers] = sections;
  assert.equal(texte(fichiers.querySelector('.intertitre h2')), 'Fichiers envoyés');
  assert.deepEqual(fichiers.querySelectorAll('.carte').length, 1);
  const carte = comme(fichiers.querySelector('.carte.carte-fichiers'));
  assert.equal(carte.querySelector('.case'), null);
  assert.equal(carte.querySelector('.tete input'), null);
  assert.equal(carte.querySelector('.tete-bouton')?.getAttribute('aria-expanded'), 'false');
  assert.equal(comme(carte.querySelector('.noms-corps')).hidden, true);
  assert.equal(carte.querySelector('.tete-bouton .signe')?.innerHTML, trace('fichiers-produits'));
  assert.equal(texte(carte.querySelector('.tete .nom')), '5 fichiers');
  assert.equal(texte(carte.querySelector('.tete .meta')), 'tokens.json et 4 fichiers TypeScript');
  assert.equal(carte.querySelector('.tete .compte-changements'), null);
});

test('la carte dépliée montre une rangée par fichier, son signe, son dossier en second plan, son nom et ce qu’il contient', () => {
  const ui = jouer('tokens-fichiers-envoyes');
  const carte = comme(ui.vue('tokens').querySelector('.carte-fichiers'));
  assert.equal(comme(carte.querySelector('.noms-corps')).hidden, false);
  const rangees = carte.querySelectorAll('.rang-fichier');
  assert.deepEqual(rangees.map((rangee) => texte(rangee.querySelector('.dossier-fichier'))), ['.ucm/', 'src/tokens/', 'src/tokens/', 'src/tokens/', 'src/tokens/']);
  assert.deepEqual(rangees.map((rangee) => texte(rangee.querySelector('.nom-fichier'))), [
    '.ucm/tokens.json', 'src/tokens/color.ts', 'src/tokens/dimension.ts', 'src/tokens/number.ts', 'src/tokens/typography.ts',
  ]);
  assert.deepEqual(rangees.map((rangee) => rangee.querySelector('.signe')?.innerHTML), [trace('dtcg'), ...Array(4).fill(trace('typescript'))]);
  assert.deepEqual(rangees.map((rangee) => texte(rangee.querySelector('.pile .meta'))), ['128 variables', '86 couleurs', '31 mesures', '6 nombres', '5 styles de texte']);
  assert.equal(carte.querySelector('.rang-fichier .compte-changements'), null);
  // Le nom suit le dossier dans le même élément, le nom seul est le texte en gras.
  assert.equal(comme(rangees[1].querySelector('.nom-fichier')).children[0].className, 'dossier-fichier');
});

test('le pied compte les variables et les fichiers qui partiront', () => {
  const ui = jouer('tokens-fichiers-envoyes');
  assert.equal(texte(ui.app.querySelector('.pied-de-publication .etat-de-publication .ligne-fixe-texte')), '128 variables · 5 fichiers');
});

test('sans sortie réglée, la section Fichiers envoyés n’apparaît pas et le pied compte les collections', () => {
  const ui = jouer('reglages-fichiers-eteints');
  assert.equal(ui.vue('tokens').querySelector('.carte-fichiers'), null);
  assert.equal(ui.vue('tokens').querySelectorAll('.tokens-collections')[1].childElementCount, 0);
  assert.match(texte(ui.app.querySelector('.pied-de-publication .etat-de-publication .ligne-fixe-texte'))!, /^128 variables · 3 collections$/);
});

// Écran 2 : Fichiers modifiés

test('un fichier modifié porte son nombre de changements, un fichier retiré le dit, et la tête compte les fichiers modifiés', () => {
  const ui = jouer('tokens-fichiers-modifies');
  const carte = comme(ui.vue('tokens').querySelector('.carte-fichiers'));
  const comptes = carte.querySelectorAll('.rang-fichier').map((rangee) => [texte(rangee.querySelector('.nom-fichier')), texte(rangee.querySelector('.compte-changements'))]);
  assert.deepEqual(comptes, [
    ['.ucm/tokens.json', '52 changements'], ['src/tokens/color.ts', '6 changements'], ['src/tokens/dimension.ts', '2 changements'],
    ['src/tokens/number.ts', undefined], ['src/tokens/typography.ts', undefined], ['src/tokens/gradient.ts', 'à retirer du dépôt'],
  ]);
  const retrait = comme(carte.querySelector('.compte-retraits'));
  assert.equal(retrait.className, 'compte-changements compte-retraits');
  assert.equal(carte.querySelectorAll('.rang-fichier .compte-retraits').length, 1);
  assert.equal(texte(carte.querySelectorAll('.rang-fichier')[5].querySelector('.meta')), 'plus aucune variable de ce type');
  assert.equal(texte(carte.querySelector('.tete .compte-changements')), '4 fichiers modifiés');
  assert.equal(texte(carte.querySelector('.tete .compte-changements .nombre')), '4');
  // Le retrait ne part pas : le pied ne le compte pas.
  assert.equal(texte(ui.app.querySelector('.pied-de-publication .etat-de-publication .ligne-fixe-texte')), '128 variables · 5 fichiers');
});

// Écran 3 : refus

test('un refus du kit se lit en orange dans la carte de sa collection, sans bloquer Publier', () => {
  const ui = jouer('tokens-fichiers-refus');
  const cartes = ui.vue('tokens').querySelectorAll('.tokens-collections .carte');
  const theme = comme(cartes.find((carte) => texte(carte.querySelector('.nom')) === 'theme'));
  assert.ok(theme.querySelector('.carte-constat'));
  const puces = theme.querySelectorAll('.puce-constat');
  const puce = comme(puces.find((element) => element.classList.contains('ton-verifier')));
  assert.equal(texte(puce), '');
  assert.equal(puce.title, TEXTES.publication.constatsAVerifier(1));
  assert.equal(puces.some((element) => element.classList.contains('ton-bloquant')), false, 'aucune puce rouge');
  assert.match(theme.textContent, /Un token de la collection « theme » ne peut pas s’écrire dans les fichiers pour le code/);
  assert.ok(theme.textContent.includes(TEXTES.sorties.refusLimiteAction));
  assert.ok(theme.textContent.includes(TEXTES.sorties.refusImpact));
  assert.equal(ui.vue('tokens').querySelectorAll('.tokens-alertes .carte-constat').length, 0);
  assert.equal(ui.vue('tokens').querySelector('.carte-fichiers'), null);
  const pied = comme(ui.app.querySelector('.pied-de-publication'));
  assert.notEqual(texte(pied.querySelector('.etat-de-publication')), '1 point à corriger');
  assert.equal(comme(pied.querySelector('.btn-primary')).disabled, false);
});

// Écrans 4, 5 et 6 : Réglages

/** Le bloc « Fichiers pour le code », le second réglage de la page. */
function bloc(ui: InterfaceMontee): ElementDeTest {
  const reglages = ui.app.querySelectorAll('.reglages > .reglage');
  assert.equal(reglages.length, 2);
  assert.equal(texte(reglages[0].querySelector('.field-label')), 'Gérer les tokens');
  return reglages[1];
}
const choix = (bascule: ElementDeTest) => bascule.querySelectorAll('.bascule-choix');

test('le réglage des fichiers suit « Gérer les tokens » avec l’aide, deux choix segmentés, le dossier et sa note', () => {
  const ui = jouer('reglages-fichiers-code');
  const reglage = bloc(ui);
  const interrupteur = comme(reglage.querySelector('.interrupteur'));
  assert.equal(interrupteur.id, 'fichiers-code');
  assert.equal(interrupteur.getAttribute('aria-checked'), 'true');
  assert.equal(interrupteur.getAttribute('aria-labelledby'), 'fichiers-code-libelle');
  assert.equal(interrupteur.getAttribute('aria-describedby'), 'fichiers-code-aide');
  assert.equal(texte(reglage.querySelector('.reglage-ligne .field-label')), 'Fichiers pour le code');
  assert.equal(texte(reglage.querySelector('[id="fichiers-code-aide"]')),
    'En plus de tokens.json, la publication dépose dans design-system-v3 des fichiers que le code emploie tels quels.');
  const sous = comme(reglage.querySelector('.reglage-sous'));
  assert.equal(sous.classes.has('reglage-impose'), false);
  const blocs = sous.querySelectorAll('.reglage-choix');
  assert.deepEqual(blocs.map((b) => texte(b.querySelector('.field-label'))), ['Format', 'Fichiers']);
  assert.deepEqual(blocs.map((b) => b.querySelector('.bascule')?.getAttribute('aria-label')), ['Format', 'Fichiers']);
  assert.equal(blocs[0].querySelector('.bascule')?.getAttribute('role'), 'group');
  assert.deepEqual(choix(blocs[0]).map((b) => [b.textContent, b.getAttribute('aria-pressed')]), [['TypeScript', 'true'], ['JSON', 'false']]);
  assert.deepEqual(choix(blocs[1]).map((b) => [b.textContent, b.getAttribute('aria-pressed')]), [['Un par type', 'true'], ['Un seul', 'false']]);
  const champ = comme(sous.querySelector('label.field'));
  assert.equal(texte(champ.querySelector('.field-label')), 'Dossier');
  const saisie = comme(champ.querySelector('input.input'));
  assert.equal(saisie.getAttribute('name') ?? (saisie as unknown as { name?: string }).name, 'dossier');
  assert.equal(saisie.value, 'src/tokens');
  assert.equal(saisie.hasAttribute('readonly'), false);
  assert.equal(texte(sous.children.at(-1)!), 'Ce choix vaut pour le dépôt design-system-v3, sauf si le dépôt impose ses propres réglages.');
  assert.equal(sous.children.at(-1)!.className, 'field-help');
  assert.equal(sous.querySelector('.field-error'), null);
});

test('chaque changement du réglage envoie regler-sorties avec le réglage entier', () => {
  const ui = jouer('reglages-fichiers-code');
  const sous = () => comme(bloc(ui).querySelector('.reglage-sous'));
  const dernier = () => ui.envois.filter((message) => message.type === 'regler-sorties').at(-1);
  assert.equal(dernier(), undefined);
  choix(sous().querySelectorAll('.bascule')[0])[1].clic();
  assert.deepEqual(dernier(), { type: 'regler-sorties', reglage: { actif: true, format: 'json', decoupage: 'type', dossier: 'src/tokens' } });
  assert.equal(choix(sous().querySelectorAll('.bascule')[0])[1].getAttribute('aria-pressed'), 'true');
  choix(sous().querySelectorAll('.bascule')[1])[1].clic();
  assert.deepEqual(dernier(), { type: 'regler-sorties', reglage: { actif: true, format: 'json', decoupage: 'fichier-unique', dossier: 'src/tokens' } });
  const saisie = comme(sous().querySelector('input.input'));
  saisie.value = 'src/design';
  saisie.dispatchEvent(new Event('change'));
  assert.deepEqual(dernier(), { type: 'regler-sorties', reglage: { actif: true, format: 'json', decoupage: 'fichier-unique', dossier: 'src/design' } });
  const avant = ui.envois.length;
  choix(sous().querySelectorAll('.bascule')[1])[1].clic();
  assert.equal(ui.envois.length, avant, 'un clic sur le choix déjà pressé n’envoie rien');
});

test('l’interrupteur éteint envoie le réglage, retire les choix et change l’aide', () => {
  const ui = jouer('reglages-fichiers-code');
  comme(bloc(ui).querySelector('.interrupteur')).clic();
  assert.deepEqual(ui.envois.filter((message) => message.type === 'regler-sorties').at(-1),
    { type: 'regler-sorties', reglage: { actif: false, format: 'typescript', decoupage: 'type', dossier: 'src/tokens' } });
  assert.equal(bloc(ui).querySelector('.reglage-sous'), null);
  assert.equal(texte(bloc(ui).querySelector('.field-help')), 'La publication dépose seulement tokens.json dans design-system-v3.');
});

test('le dossier que le kit refuse s’affiche sous le champ, tel que le designer l’a écrit', () => {
  const ui = jouer('reglages-fichiers-dossier-refuse');
  const champ = comme(bloc(ui).querySelector('label.field'));
  assert.equal(texte(champ.querySelector('.field-error')), TEXTES.sorties.reglage.dossierRefuse);
  assert.equal(comme(champ.querySelector('input')).value, 'src/tokens/');
  assert.equal(comme(champ.querySelector('input')).getAttribute('aria-invalid'), 'true');
});

test('un réglage imposé par le dépôt se montre grisé et ne s’envoie pas', () => {
  const ui = jouer('reglages-fichiers-par-depot');
  const reglage = bloc(ui);
  const sous = comme(reglage.querySelector('.reglage-sous'));
  assert.equal(sous.className, 'reglage-sous reglage-impose');
  const interrupteur = comme(reglage.querySelector('.interrupteur'));
  assert.equal(interrupteur.getAttribute('aria-checked'), 'true');
  assert.equal(interrupteur.disabled, true);
  assert.deepEqual(sous.querySelectorAll('.bascule-choix').map((b) => b.disabled), [true, true, true, true]);
  assert.deepEqual(sous.querySelectorAll('.bascule-choix').map((b) => b.getAttribute('aria-pressed')), ['true', 'false', 'true', 'false']);
  const saisie = comme(sous.querySelector('input.input'));
  assert.equal(saisie.hasAttribute('readonly'), true);
  assert.equal(saisie.value, 'src/tokens');
  assert.equal(texte(sous.children.at(-1)!),
    'Le dépôt design-system-v3 impose ces réglages. Pour les changer, demandez à un développeur de modifier ucm.config.json.');
  const avant = ui.envois.length;
  interrupteur.clic();
  sous.querySelectorAll('.bascule-choix')[1].clic();
  assert.equal(ui.envois.length, avant);
});

test('interrupteur éteint : l’aide seule change et les choix disparaissent', () => {
  const ui = jouer('reglages-fichiers-eteints');
  const reglage = bloc(ui);
  assert.equal(comme(reglage.querySelector('.interrupteur')).getAttribute('aria-checked'), 'false');
  assert.equal(texte(reglage.querySelector('[id="fichiers-code-aide"]')), 'La publication dépose seulement tokens.json dans design-system-v3.');
  assert.equal(reglage.querySelector('.reglage-sous'), null);
  assert.equal(reglage.querySelector('.bascule'), null);
  assert.equal(reglage.querySelector('input.input'), null);
});

test('le réglage est masqué sans dépôt actif, en export local et sans gestion des tokens', () => {
  const ui = jouer('reglages-fichiers-code');
  assert.equal(bloc(ui).hidden, false);
  const reglages = comme(ui.app.querySelector('.pied-de-publication'));
  assert.ok(reglages);
  const envoyes = (depots: unknown[], actif: string | null, exportLocal: boolean, tokens = true) => ui.recevoir({
    type: 'settings', settings: { destination: 'x', tokens, exportLocal, actif, depots },
  });
  const depot = { id: 'github:mon-org/design-system-v3', forge: 'github', projet: 'mon-org/design-system-v3', nom: 'design-system-v3', repoUrl: 'https://github.com/mon-org/design-system-v3', baseBranch: 'main', jeton: true };
  envoyes([depot], depot.id, true);
  assert.equal(bloc(ui).hidden, true, 'export local');
  envoyes([depot], null, false);
  assert.equal(bloc(ui).hidden, true, 'aucun dépôt actif');
  envoyes([depot], depot.id, false, false);
  assert.equal(bloc(ui).hidden, true, 'sans gestion des tokens');
});

// Écrans 10 et 11 : le point de connexion

const selecteur = (ui: InterfaceMontee) => comme(ui.app.querySelector('.pied-de-publication .selecteur-de-destination'));

test('le point de connexion suit le nom du dépôt, avec l’état de la connexion et son libellé', () => {
  const ui = jouer('pied-connexion-reussie');
  const sel = selecteur(ui);
  const point = comme(sel.querySelector('span.point-de-connexion'));
  assert.equal(point.getAttribute('data-state'), 'connected');
  assert.equal(point.title, 'Connecté');
  const enfants = sel.children;
  assert.equal(enfants[enfants.findIndex((enfant) => enfant.className === 'nom-de-destination') + 1], point);
  assert.equal(sel.title, 'design-system-v3, branche main, connecté');
  const verification = selecteur(jouer('pied-connexion-verification'));
  assert.equal(comme(verification.querySelector('.point-de-connexion')).getAttribute('data-state'), 'checking');
  assert.equal(comme(verification.querySelector('.point-de-connexion')).title, 'Connexion…');
  assert.equal(verification.title, 'design-system-v3, branche main, connexion…');
});

test('un refus colore le point en rouge et garde sa phrase sous le sélecteur ; l’export local n’a pas de point', () => {
  const ui = jouer('pied-connexion-reussie');
  ui.recevoir({ type: 'connection', state: 'disconnected', pastille: 'design-system-v3 Jeton refusé', geste: 'Collez un nouveau jeton.' });
  assert.equal(comme(selecteur(ui).querySelector('.point-de-connexion')).getAttribute('data-state'), 'disconnected');
  assert.equal(texte(ui.app.querySelector('.pied-de-publication .pub-connexion')), 'design-system-v3 Jeton refusé');
  ui.recevoir({ type: 'connection', state: 'connected', pastille: 'design-system-v3 connecté', geste: null });
  ui.recevoir({ type: 'settings', settings: { destination: 'local', tokens: true, exportLocal: true, actif: 'github:mon-org/design-system-v3', depots: [] } });
  assert.equal(selecteur(ui).querySelector('.point-de-connexion'), null);
});

test('Actualiser emploie le signe plein du kit', () => {
  const ui = jouer('tokens-fichiers-envoyes');
  const bouton = comme(ui.barre().querySelector('.icon-button[aria-label="Actualiser"]'));
  assert.equal(bouton.querySelector('svg')?.getAttribute('viewBox'), /viewBox="([^"]+)"/.exec(svgDuSigne('synchroniser', 12))![1]);
  assert.equal(bouton.querySelector('svg')?.getAttribute('viewBox'), '0 0 512 512');
});

// Les styles de la maquette

test('les règles de styles reprennent les valeurs de la maquette', () => {
  assert.deepEqual(declarations('.rang-fichier'), {
    display: 'grid', 'grid-template-columns': '12px 1fr auto', 'align-items': 'center', gap: 'var(--espace-controle)', padding: 'var(--espace-serre) 0',
  });
  assert.deepEqual(declarations('.dossier-fichier'), { color: 'var(--texte-second)', 'font-weight': '400' });
  assert.deepEqual(declarations('.nom-fichier'), { 'font-weight': '600', 'overflow-wrap': 'anywhere' });
  assert.deepEqual(declarations('.carte-fichiers .tete'), { 'grid-template-columns': '1fr' });
  assert.deepEqual(declarations('.point-de-connexion'), {
    'flex-shrink': '0', width: '7px', height: '7px', 'margin-left': '6px', 'border-radius': '50%', background: 'var(--texte-succes)',
  });
  assert.deepEqual(declarations(".point-de-connexion[data-state='checking']"), { background: 'var(--texte-second)' });
  assert.deepEqual(declarations(".point-de-connexion[data-state='disconnected']"), { background: 'var(--texte-danger)' });
  assert.match(css, /\.reglage-impose \.bascule,\s*\.reglage-impose \.input\s*\{\s*opacity: 0\.55;/);
});
