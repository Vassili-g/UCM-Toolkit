/**
 * [P49, 4.8] Les parcours de la destination et des Réglages, sur le bundle réel de l'interface : le pied de publication, son tiroir
 * (liste des destinations, formulaire d'ajout, gestion des dépôts), l'export local devenu une destination, les erreurs d'un dépôt
 * refusé et les Réglages sans onglets. Les dépôts de ces tests portent des noms inventés.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { comme, ElementDeTest, NoeudDeTest, textes } from '../../plugin-socle/tests/aides/domDeTest';
import { cocherUneCollection, rapprocherLeChoix } from '../src/tokens/choix';
import type { ReleveDesCollections } from '../src/tokens/collections';
import { TEXTES } from '../src/ui/textes';
import { cible, monter } from './aides/interfaceMontee';
import type { InterfaceMontee } from './aides/interfaceMontee';

const releve: ReleveDesCollections = {
  collections: ['primitives', 'theme', 'components'].map((nom, i) => ({
    id: nom, key: nom, nom, prefixe: nom, nombreDeVariables: (i + 1) * 10,
    modes: [{ modeId: 'base', name: 'Light' }], modeParDefaut: 'base', extensions: [], dossiers: [],
  })), libraries: [], constats: [],
};
const sujet = cible([{ type: 'COMPONENT_SET', name: 'Button / Primary' }], '2:2');

/** Le mode Composant, après l'analyse d'un composant qui a quelque chose à publier. */
function ouvrirLeComposant(depots: Depot[], actif: string | null, exportLocal = false) {
  const t = monter('composant');
  t.recevoir(reglages(depots, actif, exportLocal, false));
  t.recevoir({ type: 'status', state: 'loading', text: 'Analyse…', composantId: '2:2', operation: 1 });
  t.recevoir(sujet);
  t.recevoir({ type: 'resume-composant', filename: 'Button.contract.json', chemin: 'Button.contract.json', variants: 24, tokens: 12, pieces: 1, controles: [], operation: 1 });
  t.recevoir({ type: 'verdict', code: 'a-publier', etat: '', texte: 'Prêt.', action: 'Publier le composant', operation: 1 });
  return t;
}

const choixComplet = () => rapprocherLeChoix(releve, null);
const choixSansTheme = () => cocherUneCollection(choixComplet(), 'theme', false);

const GITHUB = { id: 'github:atelier/systeme-de-test', forge: 'github', projet: 'atelier/systeme-de-test', nom: 'systeme-de-test', repoUrl: 'https://github.com/atelier/systeme-de-test', baseBranch: 'principale', jeton: true };
const GITLAB = { id: 'gitlab:atelier/gabarit-de-test', forge: 'gitlab', projet: 'atelier/gabarit-de-test', nom: 'gabarit-de-test', repoUrl: 'https://gitlab.com/atelier/gabarit-de-test', baseBranch: 'recette', jeton: true };
type Depot = typeof GITHUB;

/** Les réglages que le sandbox enverrait, avec la clé de destination que la configuration en déduit. */
function reglages(depots: Depot[], actif: string | null, exportLocal = false, tokens = true) {
  const depot = depots.find(({ id }) => id === actif);
  const destination = exportLocal ? ['local', tokens] : depot ? [depot.forge, depot.projet, depot.baseBranch, tokens] : ['aucune', tokens];
  return { type: 'settings', settings: { depots, actif, exportLocal, tokens, destination: JSON.stringify(destination) } };
}

/** Ce que le sandbox envoie quand la destination change : les collections, le choix rangé pour elle, puis le contenu construit. */
function lireLeFichier(t: InterfaceMontee, etat = choixComplet()) {
  t.recevoir({ type: 'collections', releve });
  t.recevoir({ type: 'choix', etat, source: 'poste', nonLu: false });
  t.recevoir({ type: 'contenu-construit', contenu: '{}', empreinte: 'aaaabbbb', verdict: { jumeau: null, refus: null }, depot: 'lu', erreur: null, warnings: [], bloquants: [], aVerifier: [] });
}

const pied = (t: InterfaceMontee) => comme(t.app.querySelector('.pied-de-publication'));
const selecteur = (t: InterfaceMontee) => comme(pied(t).querySelector('.selecteur-de-destination'));
const tiroir = (t: InterfaceMontee) => comme(pied(t).querySelector('.tiroir-de-destination'));
const etat = (t: InterfaceMontee) => comme(pied(t).querySelector('.etat-de-publication'));
const actions = (t: InterfaceMontee) => pied(t).querySelectorAll('.pied-de-publication-ligne')[1].querySelectorAll('.btn');
const options = (t: InterfaceMontee) => tiroir(t).querySelectorAll('.option-de-destination');
const actif = (): unknown => (document as unknown as { activeElement: unknown }).activeElement;
const nom = (t: InterfaceMontee) => comme(selecteur(t).querySelector('.nom-de-destination')).textContent;
const lignes = (t: InterfaceMontee) => options(t).map((option) => option.querySelector('.option-de-destination-detail')?.textContent);

/** Une saisie : la valeur change, puis `input` part, comme au clavier. */
function saisir(champ: ElementDeTest, valeur: string): void {
  champ.value = valeur;
  champ.dispatchEvent(new Event('input'));
}
const champ = (t: InterfaceMontee, nomDuChamp: string) => comme(tiroir(t).querySelectorAll('input').find((saisie) => (saisie as unknown as { name: string }).name === nomDuChamp));
const enregistrer = (t: InterfaceMontee) => comme(tiroir(t).querySelector('.carte-depot-actions .btn-primary'));
const echap = (cible: ElementDeTest): void => {
  cible.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { key: 'Escape' }));
};

test('le premier dépôt se publie en 5 gestes : ouvrir, adresse, jeton, enregistrer, publier', () => {
  const t = monter('tokens');
  t.recevoir(reglages([], null));
  lireLeFichier(t);
  const gestes: string[] = [];

  selecteur(t).clic();
  gestes.push('ouvrir la destination');
  assert.equal(tiroir(t).hidden, false);
  assert.equal(tiroir(t).getAttribute('aria-label'), TEXTES.depots.ajouterTitre, 'sans aucun dépôt, le tiroir s’ouvre sur le formulaire');
  assert.equal(options(t).length, 0);
  assert.equal(champ(t, 'jeton').type, 'password');

  saisir(champ(t, 'repoUrl'), 'https://github.com/atelier/systeme-de-test');
  gestes.push('adresse');
  saisir(champ(t, 'jeton'), 'github_pat_inventeDeTest');
  gestes.push('jeton');
  enregistrer(t).clic();
  gestes.push('enregistrer');
  const envoi = t.envois.filter((message) => message.type === 'enregistrer-depot').at(-1) as Record<string, unknown>;
  assert.deepEqual(envoi.settings, { repoUrl: 'https://github.com/atelier/systeme-de-test', baseBranch: 'main', jeton: 'github_pat_inventeDeTest' });
  assert.equal(envoi.id, null);

  t.recevoir({ type: 'depot-enregistre', requete: envoi.requete, carte: envoi.carte, id: GITHUB.id, erreurs: {} });
  t.recevoir(reglages([GITHUB], GITHUB.id));
  assert.equal(tiroir(t).hidden, true, 'le dépôt devenu la destination referme le tiroir');
  assert.equal(nom(t), 'systeme-de-test');
  assert.equal(comme(selecteur(t).querySelector('.branche-de-destination')).textContent, 'principale');
  lireLeFichier(t);
  assert.equal(actions(t)[0].textContent, TEXTES.publication.publier);
  actions(t)[0].clic();
  gestes.push('publier');
  assert.deepEqual(t.envois.at(-1), { type: 'publier', genre: 'tokens', operation: 1, empreinte: 'aaaabbbb' });
  assert.equal(gestes.length, 5);
});

test('un jeton collé ne survit pas à la fermeture du tiroir : le formulaire est neuf à chaque ouverture', () => {
  const t = monter('tokens');
  t.recevoir(reglages([], null));
  lireLeFichier(t);
  selecteur(t).clic();
  saisir(champ(t, 'jeton'), 'github_pat_inventeDeTest');
  echap(tiroir(t));
  assert.equal(tiroir(t).hidden, true);
  assert.equal(actif(), selecteur(t), 'Échap rend le focus à la destination');
  selecteur(t).clic();
  assert.equal(champ(t, 'jeton').value, '');
});

test('un formulaire incomplet pose ses erreurs sur ses champs sans rien envoyer, et les efface à la saisie', () => {
  const t = monter('tokens');
  t.recevoir(reglages([], null));
  lireLeFichier(t);
  selecteur(t).clic();
  const avant = t.envois.length;
  enregistrer(t).clic();
  assert.equal(t.envois.length, avant);
  assert.ok(tiroir(t).querySelectorAll('.field-error').length >= 1);
  assert.equal(champ(t, 'repoUrl').getAttribute('aria-invalid'), 'true');
  saisir(champ(t, 'repoUrl'), 'https://github.com/atelier/systeme-de-test');
  assert.equal(champ(t, 'repoUrl').getAttribute('aria-invalid'), 'false');
});

test('une erreur du sandbox à l’enregistrement reste sur le champ et le formulaire reste ouvert', () => {
  const t = monter('tokens');
  t.recevoir(reglages([GITHUB], GITHUB.id));
  lireLeFichier(t);
  selecteur(t).clic();
  comme(tiroir(t).querySelectorAll('.action-du-tiroir').find((bouton) => bouton.textContent === TEXTES.destination.ajouter)).clic();
  saisir(champ(t, 'repoUrl'), 'https://github.com/atelier/systeme-de-test');
  saisir(champ(t, 'jeton'), 'github_pat_inventeDeTest');
  enregistrer(t).clic();
  const envoi = t.envois.filter((message) => message.type === 'enregistrer-depot').at(-1) as Record<string, unknown>;
  t.recevoir({ type: 'depot-enregistre', requete: envoi.requete, carte: envoi.carte, id: null, erreurs: { repoUrl: 'Ce repository est déjà dans la liste.' } });
  assert.equal(tiroir(t).hidden, false);
  assert.ok(comme(tiroir(t).querySelector('.field-error')).textContent.includes('déjà dans la liste'));
  assert.equal(enregistrer(t).disabled, false);
});

test('Annuler rend la liste des destinations quand des dépôts existent, et referme le tiroir sinon', () => {
  const t = monter('tokens');
  t.recevoir(reglages([GITHUB], GITHUB.id));
  lireLeFichier(t);
  selecteur(t).clic();
  comme(tiroir(t).querySelectorAll('.action-du-tiroir')[0]).clic();
  assert.equal(tiroir(t).getAttribute('aria-label'), TEXTES.depots.ajouterTitre);
  comme(tiroir(t).querySelector('.carte-depot-actions .btn-secondary')).clic();
  assert.equal(tiroir(t).getAttribute('aria-label'), TEXTES.destination.titre);
  assert.equal(options(t).length, 2);

  const sans = monter('tokens');
  sans.recevoir(reglages([], null));
  lireLeFichier(sans);
  selecteur(sans).clic();
  comme(tiroir(sans).querySelector('.carte-depot-actions .btn-secondary')).clic();
  assert.equal(tiroir(sans).hidden, true);
});

test('un second dépôt rangé rend la liste des destinations, où il attend d’être choisi', () => {
  const t = monter('tokens');
  t.recevoir(reglages([GITHUB], GITHUB.id));
  lireLeFichier(t);
  selecteur(t).clic();
  comme(tiroir(t).querySelectorAll('.action-du-tiroir')[0]).clic();
  saisir(champ(t, 'repoUrl'), 'https://gitlab.com/atelier/gabarit-de-test');
  saisir(champ(t, 'jeton'), 'glpat-inventeDeTest');
  enregistrer(t).clic();
  const envoi = t.envois.filter((message) => message.type === 'enregistrer-depot').at(-1) as Record<string, unknown>;
  t.recevoir({ type: 'depot-enregistre', requete: envoi.requete, carte: envoi.carte, id: GITLAB.id, erreurs: {} });
  t.recevoir(reglages([GITHUB, GITLAB], GITHUB.id));
  assert.equal(tiroir(t).hidden, false);
  assert.equal(tiroir(t).getAttribute('aria-label'), TEXTES.destination.titre);
  assert.equal(options(t).length, 3);
  assert.equal(nom(t), 'systeme-de-test', 'la destination ne change pas d’elle-même');
});

test('changer de destination par le tiroir : chaque destination retrouve son propre choix de tokens', () => {
  const t = monter('tokens');
  const choix = new Map<string, ReturnType<typeof choixComplet>>();
  const cle = (message: ReturnType<typeof reglages>) => message.settings.destination;
  const sur = (message: ReturnType<typeof reglages>, etatDuChoix: ReturnType<typeof choixComplet>) => {
    choix.set(cle(message), etatDuChoix);
    t.recevoir(message);
    lireLeFichier(t, choix.get(cle(message)));
  };
  // Le sandbox range un choix par destination : le dépôt GitHub garde tout, le dépôt GitLab écarte « theme », le poste garde tout.
  sur(reglages([GITHUB, GITLAB], GITHUB.id), choixComplet());
  const resume = (t2: InterfaceMontee) => etat(t2).textContent;
  const complet = resume(t);
  assert.equal(complet, '60 variables · 3 collections');

  selecteur(t).clic();
  assert.deepEqual(options(t).map((option) => option.getAttribute('aria-pressed')), ['true', 'false', 'false']);
  assert.deepEqual(lignes(t), [TEXTES.destination.ligneDuDepot(GITHUB.baseBranch, 'GitHub'), TEXTES.destination.ligneDuDepot(GITLAB.baseBranch, 'GitLab'), TEXTES.destination.detailDuPoste]);
  assert.deepEqual(textes(options(t).map((option) => comme(option.querySelector('.option-de-destination-texte')).children[0])), ['systeme-de-test', 'gabarit-de-test', TEXTES.destination.telechargerSurCePoste]);

  options(t)[1].clic();
  assert.deepEqual(t.envois.at(-1), { type: 'activer-depot', id: GITLAB.id });
  assert.equal(tiroir(t).hidden, true, 'choisir referme le tiroir');
  assert.equal(actif(), selecteur(t));
  choix.set(JSON.stringify(['gitlab', 'atelier/gabarit-de-test', 'recette', true]), choixSansTheme());
  sur(reglages([GITHUB, GITLAB], GITLAB.id), choixSansTheme());
  assert.equal(nom(t), 'gabarit-de-test');
  assert.equal(resume(t), '40 variables · 2 collections');

  selecteur(t).clic();
  assert.deepEqual(options(t).map((option) => option.getAttribute('aria-pressed')), ['false', 'true', 'false']);
  options(t)[2].clic();
  assert.deepEqual(t.envois.at(-1), { type: 'export-local', valeur: true });
  sur(reglages([GITHUB, GITLAB], GITLAB.id, true), choixComplet());
  assert.equal(nom(t), TEXTES.destination.surCePoste);
  assert.equal(selecteur(t).querySelector('.branche-de-destination'), null);
  assert.equal(actions(t)[0].textContent, TEXTES.publication.telecharger);
  selecteur(t).clic();
  assert.deepEqual(options(t).map((option) => option.getAttribute('aria-pressed')), ['false', 'false', 'true']);

  options(t)[0].clic();
  assert.deepEqual(t.envois.at(-1), { type: 'activer-depot', id: GITHUB.id });
  sur(reglages([GITHUB, GITLAB], GITHUB.id), choixComplet());
  assert.equal(nom(t), 'systeme-de-test');
  assert.equal(resume(t), complet, 'le premier dépôt retrouve son choix');
  assert.equal(actions(t)[0].textContent, TEXTES.publication.publier);
});

test('choisir la destination déjà active n’envoie rien', () => {
  const t = monter('tokens');
  t.recevoir(reglages([GITHUB], GITHUB.id));
  lireLeFichier(t);
  const avant = t.envois.length;
  selecteur(t).clic();
  options(t)[0].clic();
  assert.equal(t.envois.length, avant);
  assert.equal(tiroir(t).hidden, true);
});

test('sans dépôt actif, la destination est le poste et son option est celle qui est choisie', () => {
  const t = monter('tokens');
  t.recevoir(reglages([GITHUB], null));
  lireLeFichier(t);
  assert.equal(nom(t), TEXTES.destination.surCePoste);
  selecteur(t).clic();
  assert.deepEqual(options(t).map((option) => option.getAttribute('aria-pressed')), ['false', 'true']);
  const avant = t.envois.length;
  options(t)[1].clic();
  assert.equal(t.envois.length, avant, 'le poste est déjà la destination');
});

test('« Gérer les dépôts » montre une carte par dépôt, et « Se connecter » active le dépôt', () => {
  const t = monter('tokens');
  t.recevoir(reglages([GITHUB, GITLAB], GITHUB.id));
  lireLeFichier(t);
  selecteur(t).clic();
  comme(tiroir(t).querySelectorAll('.action-du-tiroir')[1]).clic();
  assert.equal(tiroir(t).getAttribute('aria-label'), TEXTES.depots.gererTitre);
  const cartes = tiroir(t).querySelectorAll('.carte-depot');
  assert.deepEqual(cartes.map((carte) => comme(carte.querySelector('.carte-depot-nom')).textContent), ['systeme-de-test', 'gabarit-de-test']);
  comme(cartes[1].querySelector('.carte-depot-entete .btn')).clic();
  assert.deepEqual(t.envois.at(-1), { type: 'activer-depot', id: GITLAB.id });
});

test('jeton refusé sur GitHub puis sur GitLab : la cause, la réponse brute et le téléchargement de secours', () => {
  for (const [depot, forge] of [[GITHUB, 'GitHub'], [GITLAB, 'GitLab']] as const) {
    const t = ouvrirLeComposant([depot], depot.id);
    actions(t)[0].clic();
    t.recevoir({ type: 'echec-publication', cause: `${forge} refuse ce jeton.`, geste: 'Créez-en un nouveau.', reponse: '401 : jeton inconnu', forge, operation: 2 });
    t.recevoir({ type: 'download', filename: 'Button.contract.json', content: '{}', operation: 2 });
    t.recevoir({ type: 'status', state: 'error', text: 'Échec.', operation: 2 });
    const vue = comme(t.vue('composant'));
    for (const texte of [`${forge} refuse ce jeton.`, 'Créez-en un nouveau.', TEXTES.composant.reponseForge(forge), '401 : jeton inconnu', TEXTES.composant.telechargerDeNouveau]) {
      assert.ok(vue.textContent.includes(texte), `${forge} : ${texte}`);
    }
    // La connexion du dépôt est refusée : le pied le dit sous la destination, et son clic ouvre la carte du dépôt avec son geste.
    t.recevoir({ type: 'connection', state: 'disconnected', pastille: `${depot.nom} Jeton refusé`, geste: 'Créez-en un nouveau.' });
    t.recevoir({ type: 'depot-teste', id: depot.id, generation: 1, etat: 'disconnected', statut: 'Jeton refusé', geste: `${forge} refuse ce jeton.`, destination: null });
    const lien = comme(pied(t).querySelector('.pub-connexion'));
    assert.equal(lien.textContent, `${depot.nom} Jeton refusé`);
    lien.clic();
    assert.equal(tiroir(t).hidden, false);
    assert.equal(tiroir(t).getAttribute('aria-label'), TEXTES.depots.gererTitre);
    const carte = comme(tiroir(t).querySelector('.carte-depot'));
    assert.equal(comme(carte.querySelector('.carte-depot-corps')).hidden, false, 'la carte du dépôt en échec est dépliée');
    assert.equal(comme(carte.querySelector('.carte-depot-geste')).textContent, `${forge} refuse ce jeton.`);
    assert.equal(champ(t, 'jeton').type, 'password');
  }
});

test('« Ouvrir la configuration » du mode Composant ouvre la gestion des dépôts dans le tiroir', () => {
  const t = ouvrirLeComposant([GITHUB], GITHUB.id);
  actions(t)[0].clic();
  t.recevoir({ type: 'echec-publication', cause: 'GitHub refuse ce jeton.', geste: 'Créez-en un nouveau.', reponse: '401', forge: 'GitHub', operation: 2 });
  t.recevoir({ type: 'status', state: 'error', text: 'Échec.', operation: 2 });
  comme(t.vue('composant')).querySelectorAll('button').find((bouton) => bouton.textContent === TEXTES.publication.ouvrirConfiguration)!.clic();
  assert.equal(tiroir(t).hidden, false);
  assert.equal(tiroir(t).getAttribute('aria-label'), TEXTES.depots.gererTitre);
});

test('pendant un envoi, la destination est grisée et le tiroir fermé, y compris après un changement de mode', () => {
  const t = monter('tokens');
  t.recevoir(reglages([GITHUB, GITLAB], GITHUB.id));
  lireLeFichier(t);
  selecteur(t).clic();
  assert.equal(tiroir(t).hidden, false);
  actions(t)[0].clic();
  assert.equal(tiroir(t).hidden, true, 'l’envoi referme le tiroir');
  assert.equal(selecteur(t).disabled, true);
  assert.equal(etat(t).textContent, TEXTES.composant.publicationEnCours);

  // Le designer passe au mode Composant pendant l'envoi des tokens : la destination reste grisée.
  t.bouton('Composant')!.clic();
  t.recevoir({ type: 'mode', mode: 'composant' });
  t.recevoir(sujet);
  assert.equal(selecteur(t).disabled, true);
  selecteur(t).clic();
  assert.equal(tiroir(t).hidden, true);
  assert.equal(actions(t).every((bouton) => bouton.disabled), true);

  t.recevoir({ type: 'status', state: 'success', text: 'Fini', operation: 1 });
  assert.equal(selecteur(t).disabled, false, 'la destination se libère à la fin de l’envoi');
});

test('publié : l’état tenu remplace le bouton Publier, sans bouton gris', () => {
  const t = ouvrirLeComposant([GITHUB], GITHUB.id);
  actions(t)[0].clic();
  t.recevoir({ type: 'status', state: 'success', text: 'Demande ouverte.', operation: 2 });
  assert.equal(etat(t).dataset.ton, 'tenu');
  assert.equal(etat(t).textContent, TEXTES.publication.publie);
  assert.equal(actions(t).length, 0);
  assert.equal(selecteur(t).disabled, false);
});

test('bloqué : « 1 point à corriger » est un bouton en ton danger, Publier est grisé, et son clic n’envoie rien au sandbox', () => {
  const t = monter('tokens');
  t.recevoir(reglages([GITHUB], GITHUB.id));
  t.recevoir({ type: 'collections', releve });
  t.recevoir({ type: 'choix', etat: choixComplet(), source: 'poste', nonLu: false });
  t.recevoir({ type: 'contenu-construit', contenu: '{}', empreinte: 'aaaabbbb', verdict: { jumeau: null, refus: null }, depot: 'lu', erreur: null, warnings: [], bloquants: [{
    severite: 'danger', famille: 'fichier', titre: 'Deux variables partagent un chemin :', elements: ['primitives / color/red', 'primitives / color/red'],
    impact: 'Une valeur est perdue.', action: 'Renommez l’une des deux variables.',
  }], aVerifier: [] });
  assert.equal(etat(t).dataset.ton, 'danger');
  assert.equal(actions(t)[0].disabled, true);
  const bouton = comme(etat(t).querySelector('button'));
  assert.equal(bouton.textContent, TEXTES.publication.pointsACorriger(1));
  assert.equal(bouton.title, TEXTES.destination.voirLePoint);
  for (const carte of t.vue('tokens').querySelectorAll('.carte')) Object.assign(carte, { scrollIntoView() {} });
  const avant = t.envois.length;
  bouton.clic();
  assert.equal(t.envois.length, avant);
});

test('le clic sur le blocage Tokens ouvre, montre et marque la collection bloquante', () => {
  const t = monter('tokens');
  t.recevoir(reglages([GITHUB], GITHUB.id));
  lireLeFichier(t);
  t.recevoir({ type: 'contenu-construit', contenu: '{}', empreinte: 'aaaabbbb', verdict: { jumeau: null, refus: null }, depot: 'lu', erreur: null, warnings: [], bloquants: [{
    severite: 'danger', famille: 'fichier', titre: 'Une valeur manque.', elements: ['primitives / color/red'],
    impact: 'La valeur manque dans le code.', action: 'Donnez une valeur à la variable.',
  }], aVerifier: [] });
  const collection = comme(t.vue('tokens').querySelectorAll('.carte').find(carte => carte.querySelector('.nom')?.textContent === 'primitives'));
  comme(collection.querySelector('.tete-bouton')).clic();
  assert.equal(comme(collection.querySelector('.noms-corps')).hidden, true);
  let defilement: unknown;
  Object.assign(collection, { scrollIntoView(options: unknown) { defilement = options; } });
  const avant = t.envois.length;
  assert.equal(etat(t).querySelector('button')?.textContent, TEXTES.publication.pointsACorriger(1));
  comme(etat(t).querySelector('button')).clic();
  assert.equal(comme(collection.querySelector('.noms-corps')).hidden, false);
  assert.equal(collection.classList.contains('carte-ciblee'), true);
  assert.deepEqual(defilement, { block: 'nearest', behavior: 'smooth' });
  assert.equal(t.envois.length, avant);
});

test('le clic sur le blocage Composant amène le constat dans la vue', () => {
  const t = ouvrirLeComposant([GITHUB], GITHUB.id);
  t.recevoir({ type: 'resume-composant', filename: 'Button.contract.json', chemin: 'Button.contract.json', variants: 24, tokens: 12, pieces: 1,
    controles: [{ cle: 'variables', etat: 'bloquant', texte: 'Des variables manquent dans le dépôt.' }], operation: 1 });
  const constat = comme(t.vue('composant').querySelector('.ton-bloquant'));
  let defilement: unknown;
  Object.assign(constat, { scrollIntoView(options: unknown) { defilement = options; } });
  assert.equal(etat(t).dataset.ton, 'danger');
  assert.equal(actions(t)[0].disabled, true);
  const avant = t.envois.length;
  comme(etat(t).querySelector('button')).clic();
  assert.deepEqual(JSON.parse(JSON.stringify(defilement)), { block: 'nearest', behavior: 'smooth' });
  assert.equal(t.envois.length, avant);
});

test('Réglages : une page sans onglets ni export local, ouverte par l’engrenage et fermée par son bouton à icône', () => {
  const t = monter('tokens');
  t.recevoir(reglages([GITHUB], GITHUB.id));
  lireLeFichier(t);
  const page = comme(t.app.querySelector('.reglages'));
  assert.equal(page.hidden, true);
  comme(t.barre().querySelector('[aria-label="Réglages"]')).clic();
  assert.equal(page.hidden, false);
  assert.equal(comme(t.app.querySelector('.travail')).hidden, true);
  assert.equal(page.querySelectorAll('[role="tab"]').length, 0);
  assert.deepEqual(page.querySelectorAll('.reglage button').map((bouton) => bouton.id), ['gerer-tokens', 'fichiers-code']);
  assert.equal(page.querySelectorAll('.reglage').length, 2);
  assert.equal(page.querySelectorAll('.reglage')[1].hidden, true, 'les fichiers pour le code attendent le réglage du dépôt');
  assert.equal(actif(), comme(page.querySelector('.header-topline .icon-button')), 'le focus va au bouton fermer');
  comme(page.querySelector('.header-topline .icon-button')).clic();
  assert.equal(page.hidden, true);
  assert.equal(comme(t.app.querySelector('.travail')).hidden, false);
  assert.equal(actif(), comme(t.barre().querySelector('[aria-label="Réglages"]')), 'le focus revient à l’engrenage');
});

test('Réglages : un clic sur la bascule ou sur Actualiser les ferme et agit', () => {
  const t = monter('tokens');
  t.recevoir(reglages([GITHUB], GITHUB.id));
  lireLeFichier(t);
  const page = comme(t.app.querySelector('.reglages'));
  comme(t.barre().querySelector('[aria-label="Réglages"]')).clic();
  t.bouton('Composant')!.clic();
  assert.equal(page.hidden, true);
  assert.deepEqual(t.envois.at(-1), { type: 'mode', mode: 'composant' });
});

test('Réglages ouverts : le tiroir se referme et la destination est grisée', () => {
  const t = monter('tokens');
  t.recevoir(reglages([GITHUB], GITHUB.id));
  lireLeFichier(t);
  selecteur(t).clic();
  comme(t.barre().querySelector('[aria-label="Réglages"]')).clic();
  assert.equal(tiroir(t).hidden, true);
  assert.equal(selecteur(t).disabled, true);
});

// [P49, 4.14] Écarts à la maquette corrigés par la revue de conformité.

test('revue 4.14, S6 : le formulaire d’ajout range Annuler avant Enregistrer, la carte d’un dépôt garde Enregistrer d’abord', () => {
  const t = monter('tokens');
  t.recevoir(reglages([GITHUB], GITHUB.id));
  lireLeFichier(t);
  selecteur(t).clic();
  comme(tiroir(t).querySelectorAll('.action-du-tiroir')[0]).clic();
  const formulaire = tiroir(t).querySelectorAll('.carte-depot-actions .btn');
  assert.deepEqual(formulaire.map((bouton) => [bouton.classList.contains('btn-secondary'), bouton.textContent]), [[true, TEXTES.depots.annuler], [false, TEXTES.depots.carte.enregistrer]]);
  comme(tiroir(t).querySelector('.icon-button')).clic();
  selecteur(t).clic();
  comme(tiroir(t).querySelectorAll('.action-du-tiroir')[1]).clic();
  const carte = tiroir(t).querySelectorAll('.carte-depot-actions .btn');
  assert.deepEqual(carte.map((bouton) => bouton.classList.contains('btn-primary')), [true, false]);
});

test('revue 4.14, S7 : la liste des destinations sépare les dépôts, le poste et les actions par des filets', () => {
  const t = monter('tokens');
  t.recevoir(reglages([GITHUB, GITLAB], GITHUB.id));
  lireLeFichier(t);
  selecteur(t).clic();
  const liste = comme(tiroir(t).querySelector('.destinations-du-tiroir'));
  assert.deepEqual(liste.children.map((enfant) => enfant.className.split(' ')[0]), [
    'option-de-destination', 'option-de-destination', 'filet-du-tiroir', 'option-de-destination', 'filet-du-tiroir', 'actions-du-tiroir',
  ]);
  assert.equal(comme(liste.querySelector('.actions-du-tiroir')).querySelectorAll('svg').length, 2);
});

test('revue 4.14, S7 : « Ajouter un dépôt » de la gestion porte son signe', () => {
  const t = monter('tokens');
  t.recevoir(reglages([GITHUB], GITHUB.id));
  lireLeFichier(t);
  selecteur(t).clic();
  comme(tiroir(t).querySelectorAll('.action-du-tiroir')[1]).clic();
  const ajouter = comme(tiroir(t).querySelectorAll('.btn-secondary').find((bouton) => bouton.textContent === TEXTES.destination.ajouter));
  assert.equal(ajouter.textContent, TEXTES.destination.ajouter);
  assert.equal(ajouter.querySelectorAll('svg').length, 1);
  assert.equal(comme(ajouter.querySelector('svg')).getAttribute('width'), '14');
});

test('revue 4.14, S7 : les cartes repliées identifient la branche et la forge et suivent les réglages reçus', () => {
  const t = monter('tokens');
  t.recevoir(reglages([GITHUB, GITLAB], GITHUB.id));
  lireLeFichier(t);
  selecteur(t).clic();
  comme(tiroir(t).querySelectorAll('.action-du-tiroir')[1]).clic();
  const details = () => tiroir(t).querySelectorAll('.carte-depot > .field-help').map((ligne) => ligne.textContent);
  assert.deepEqual(details(), [TEXTES.destination.ligneDuDepot('principale', 'GitHub'), TEXTES.destination.ligneDuDepot('recette', 'GitLab')]);
  t.recevoir(reglages([{ ...GITHUB, baseBranch: 'integration' }, GITLAB], GITHUB.id));
  assert.deepEqual(details(), [TEXTES.destination.ligneDuDepot('integration', 'GitHub'), TEXTES.destination.ligneDuDepot('recette', 'GitLab')]);
  assert.ok(tiroir(t).querySelectorAll('.carte-depot-corps').every((corps) => comme(corps).hidden));
});

test('changer de destination garde la vue des tokens : cases et Publier grisés, chargement dans le pied jusqu’au contenu de la nouvelle destination', () => {
  const t = monter('tokens');
  t.recevoir(reglages([GITHUB], GITHUB.id));
  lireLeFichier(t);
  const cartes = () => t.vue('tokens').querySelectorAll('.tokens-collections .carte');
  const cases = () => cartes().map((carte) => comme(carte.querySelector('.case')));
  const nombre = cartes().length;
  assert.ok(nombre > 0);
  const enLecture = (etape: string) => {
    assert.equal(cartes().length, nombre, `${etape} : les cartes restent`);
    assert.equal(comme(t.vue('tokens').querySelector('.tokens-collections')).hidden, false, `${etape} : la liste reste visible`);
    assert.ok(cases().every((c) => c.disabled), `${etape} : les cases sont grisées`);
    assert.equal(pied(t).hidden, false, `${etape} : le pied reste`);
    assert.equal(etat(t).textContent, TEXTES.publication.lectureEnCours, etape);
    assert.ok(etat(t).querySelector('.chargeur'), `${etape} : le pied montre le chargement`);
    assert.ok(actions(t).every((bouton) => bouton.disabled), `${etape} : Publier est grisé`);
  };
  t.recevoir(reglages([GITHUB], GITHUB.id, true));
  enLecture('réglages reçus');
  t.recevoir({ type: 'collections', releve });
  enLecture('collections reçues');
  t.recevoir({ type: 'choix', etat: choixComplet(), source: 'poste', nonLu: false });
  enLecture('choix reçu');
  t.recevoir({ type: 'contenu-construit', contenu: '{}', empreinte: 'aaaabbbb', verdict: { jumeau: null, refus: null }, depot: 'lu', erreur: null, warnings: [], bloquants: [], aVerifier: [] });
  assert.equal(etat(t).querySelector('.chargeur'), null);
  assert.equal(etat(t).textContent, '60 variables · 3 collections');
  assert.ok(cases().every((c) => !c.disabled));
  assert.equal(actions(t)[0].disabled, false);
});

test('changer de destination referme le tiroir et ne fait pas remonter l’écran', () => {
  const t = monter('tokens');
  t.recevoir(reglages([GITHUB, GITLAB], GITHUB.id));
  lireLeFichier(t);
  const page = { scrollTop: 300 };
  Object.defineProperty(document, 'scrollingElement', { value: page, configurable: true });
  // Le navigateur borne le défilement quand une liste se vide un instant : le double du DOM le simule à chaque remplacement.
  const remplacer = NoeudDeTest.prototype.replaceChildren;
  NoeudDeTest.prototype.replaceChildren = function (this: NoeudDeTest, ...enfants: Parameters<typeof remplacer>) {
    page.scrollTop = 0;
    return remplacer.apply(this, enfants);
  };
  try {
    selecteur(t).clic();
    options(t)[1].clic();
    page.scrollTop = 300;
    t.recevoir(reglages([GITHUB, GITLAB], GITLAB.id));
    lireLeFichier(t, choixSansTheme());
    assert.equal(page.scrollTop, 300);
    assert.equal(tiroir(t).hidden, true);
  } finally {
    NoeudDeTest.prototype.replaceChildren = remplacer;
    Reflect.deleteProperty(document, 'scrollingElement');
  }
});

test('en mode Composant, changer de destination garde l’analyse affichée, la relance et fait tourner le pied jusqu’au nouveau verdict', () => {
  const t = ouvrirLeComposant([GITHUB], GITHUB.id, true);
  const vue = () => comme(t.vue('composant'));
  assert.ok(vue().textContent.includes(TEXTES.composant.publicationPossible));
  assert.equal(etat(t).querySelector('.chargeur'), null);

  t.recevoir(reglages([GITHUB], GITHUB.id));
  const relance = t.envois.at(-1) as { type: string; operation: number; composantId: string };
  assert.equal(relance.type, 'analyser-composant');
  assert.equal(relance.composantId, '2:2');
  const enVerification = (etape: string) => {
    assert.ok(vue().textContent.includes(TEXTES.composant.publicationPossible), `${etape} : l’analyse précédente reste affichée`);
    assert.ok(vue().textContent.includes('Button / Primary'), `${etape} : le sujet reste`);
    assert.equal(pied(t).hidden, false, etape);
    assert.equal(etat(t).textContent, TEXTES.publication.verificationEnCours, etape);
    assert.ok(etat(t).querySelector('.chargeur'), `${etape} : le pied tourne`);
    assert.ok(actions(t).every((bouton) => bouton.disabled), `${etape} : Publier est grisé`);
  };
  enVerification('réglages reçus');
  const operation = relance.operation;
  t.recevoir({ type: 'status', state: 'loading', text: 'Analyse…', composantId: '2:2', operation });
  enVerification('analyse commencée');
  t.recevoir({ type: 'avancement', fraction: 0.5, operation });
  t.recevoir(sujet);
  t.recevoir({ type: 'resume-composant', filename: 'Button.contract.json', chemin: 'Button.contract.json', variants: 24, tokens: 12, pieces: 1, controles: [], depot: 'systeme-de-test', operation });
  enVerification('résumé reçu');
  t.recevoir({ type: 'verdict', code: 'a-publier', etat: '', texte: 'Prêt.', action: 'Publier le composant', operation });
  assert.equal(etat(t).querySelector('.chargeur'), null);
  assert.ok(vue().textContent.includes(TEXTES.composant.destinationDepot('systeme-de-test')));
  assert.equal(actions(t)[0].disabled, false);
});
