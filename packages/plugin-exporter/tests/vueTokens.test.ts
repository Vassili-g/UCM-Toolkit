/** La liste des collections est pilotée par les messages réels du sandbox. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { comme, textes } from '../../plugin-socle/tests/aides/domDeTest';
import { rapprocherLeChoix, rangerLeChoix, cocherUneCollection, cocherUnDossier } from '../src/tokens/choix';
import type { ReleveDesCollections } from '../src/tokens/collections';
import { monter } from './aides/interfaceMontee';
import { TEXTES } from '../src/ui/textes';
import { cocherUnMode, cocherUneExtension } from '../src/tokens/choix';
import { etatDuDepot } from '../src/connexion';

const releve: ReleveDesCollections = {
  collections: ['primitives', 'theme', 'components'].map((nom, i) => ({
    id: nom, key: nom, nom, prefixe: nom, nombreDeVariables: (i + 1) * 10,
    modes: [{ modeId: 'base', name: 'Light' }], modeParDefaut: 'base', extensions: [],
    dossiers: [{ segment: 'text', nom: 'text', nombreDeVariables: 4, nombreDeVariablesQuiCitent: 0 }],
  })), libraries: [], constats: [],
};
const initial = () => rapprocherLeChoix(releve, null);
/** Le contenu que le sandbox construit pour le choix affiché (5.7) : le pied s'ouvre dessus. */
const contenuConstruit = { type: 'contenu-construit', contenu: '{}', empreinte: 'aaaabbbb', verdict: { jumeau: null, refus: null }, depot: 'lu', erreur: null, warnings: [], bloquants: [], aVerifier: [] };
function ouvrir(etat = initial(), options: Record<string, unknown> = {}, lecture = releve) {
  const t = monter();
  t.recevoir(t.reglages(true));
  t.recevoir({ type: 'collections', releve: lecture });
  t.recevoir({ type: 'choix', etat, source: 'poste', nonLu: false, ...options });
  t.recevoir(contenuConstruit);
  return t;
}
const cartes = (t: ReturnType<typeof ouvrir>) => t.vue('tokens').querySelectorAll('.carte');
const pied = (t: ReturnType<typeof ouvrir>) => comme(t.app.querySelector('.pied-de-publication'));

test('5.5 trois collections locales donnent trois cartes cochées avec leurs comptes', () => {
  const t = ouvrir();
  assert.equal(cartes(t).length, 3);
  assert.deepEqual(cartes(t).map(c => comme(c.querySelector('.case')).checked), [true, true, true]);
  for (const n of [10, 20, 30]) assert.ok(cartes(t).some(c => c.textContent.includes(`${n} variables`)));
  assert.equal(t.vue('tokens').querySelector('.btn-secondary'), null);
  assert.equal(comme(pied(t).querySelector('.etat-de-publication')).textContent, '60 variables · 3 collections');
});
test('5.5 une collection décochée porte non publiée et l’état écarté', () => {
  const t = ouvrir(cocherUneCollection(initial(), 'theme', false));
  assert.ok(cartes(t).some(c => c.classList.contains('ecartee') && c.textContent.includes('20 variables · non publiée')));
});
test('5.5 un dossier exclu réduit le compte et pose une case partielle', () => {
  const t = ouvrir(cocherUnDossier(initial(), 'theme', 'text', false));
  const carte = cartes(t).find(c => c.textContent.includes('16 variables sur 20'))!;
  assert.ok(carte);
  assert.equal(comme(carte.querySelector('.case')).indeterminate, true);
  assert.equal(comme(pied(t).querySelector('.etat-de-publication')).textContent, '56 variables · 3 collections');
});
const puceRouge = (carte: { querySelectorAll(selecteur: string): Iterable<unknown> }) => ([...carte.querySelectorAll('.puce-constat')] as { title: string; classList: { contains(nom: string): boolean } }[]).find((puce) => puce.classList.contains('ton-bloquant'));
test('5.5 les constats sont comptés sur la collection concernée, par une puce rouge sans nombre', () => {
  const t = ouvrir(initial(), {}, { ...releve, constats: [{ genre: 'alias-sans-cible', cibleId: 'absent', bloquant: true,
    variables: [{ id: 'v', nom: 'text', collectionId: 'theme', collectionNom: 'theme' }] }] });
  assert.deepEqual(cartes(t).map(c => puceRouge(c)?.title ?? ''), ['', '', '1 point à corriger']);
  assert.equal(cartes(t).some((c) => c.querySelector('.pastille-compte')), false);
});
test('une collection ou une library apparue porte sa mention sur sa carte, pas en tête', () => {
  const lecture: ReleveDesCollections = { ...releve, libraries: [{ key: 'L1', nom: 'Socle partagé', modes: [], nombreDeVariables: 1 }] };
  const etat = rapprocherLeChoix(lecture, null);
  etat.apparues = { collections: ['theme'], libraries: ['Socle partagé'] };
  const lignes = (t: ReturnType<typeof ouvrir>, nom: string) =>
    [...comme([...cartes(t)].find(c => c.querySelector('.nom')?.textContent.startsWith(nom))).querySelectorAll('.meta')].map(m => m.textContent);
  for (const [source, mention] of [['publication', TEXTES.tokens.apparueDepuisLaPublication], ['poste', TEXTES.tokens.apparueDepuisLeChoix]] as const) {
    const t = ouvrir(etat, { source }, lecture);
    assert.ok(!comme(t.vue('tokens').querySelector('.tokens-alertes')).textContent.includes('theme'));
    assert.ok(lignes(t, 'theme').includes(mention));
    assert.ok(lignes(t, 'Socle partagé').includes(mention));
    assert.ok(!lignes(t, 'primitives').includes(mention));
  }
});
test('5.5 le choix différent de la publication est signalé sans changer les cases', () => {
  const etat = cocherUneCollection(initial(), 'theme', false);
  const t = ouvrir(etat, { publication: rangerLeChoix(initial()) });
  assert.ok(comme(t.vue('tokens').querySelector('.tokens-alertes')).textContent.includes('diffère'));
  assert.equal(comme(cartes(t).find(c => c.textContent.includes('theme'))!.querySelector('.case')).checked, false);
});
test('5.5 tout coché face à une exclusion locale avertit en tête et dans le pied', () => {
  const publication = rangerLeChoix(cocherUnDossier(initial(), 'theme', 'text', false));
  const t = ouvrir(initial(), { publication });
  assert.ok(comme(t.vue('tokens').querySelector('.tokens-alertes')).textContent.includes('Tout est coché'));
  assert.ok(pied(t).textContent.includes('Tout est coché'));
});
test('5.5 une case envoie le choix entier par le geste partagé et actualise le compte', () => {
  const t = ouvrir();
  const caseACocher = comme(cartes(t).find(c => c.textContent.includes('theme'))!.querySelector('.case'));
  caseACocher.checked = false;
  caseACocher.dispatchEvent(new Event('change'));
  assert.deepEqual(t.envois.filter(e => e.type === 'choix').at(-1), { type: 'choix', choix: rangerLeChoix(cocherUneCollection(initial(), 'theme', false)) });
  assert.equal(comme(pied(t).querySelector('.etat-de-publication')).textContent, '40 variables · 2 collections');
});
test('5.5 aucune collection cochée désactive le pied avec sa raison', () => {
  const etat = initial();
  etat.collections.forEach(c => { c.exportee = false; });
  const t = ouvrir(etat);
  assert.equal(comme(pied(t).querySelector('.btn-primary')).disabled, true);
  assert.deepEqual(textes(pied(t).querySelectorAll('.pub-notes .pub-repli')), [TEXTES.publication.raisons.aucuneCollection]);
  assert.equal(comme(pied(t).querySelector('.etat-de-publication')).dataset.ton, 'neutre');
});
test('5.5 un choix non lu verrouille les cases et ignore un changement', () => {
  const t = ouvrir(initial(), { nonLu: true });
  const caseACocher = comme(cartes(t)[0].querySelector('.case'));
  assert.equal(caseACocher.disabled, true);
  const avant = t.envois.length;
  caseACocher.checked = false;
  caseACocher.dispatchEvent(new Event('change'));
  assert.equal(t.envois.length, avant);
});

test('5.5 une library et une entrée sans paire exclues ne déclenchent pas tout coché', () => {
  const publication = rangerLeChoix(initial());
  publication.libraries.push({ prefixe: 'socle', key: 'library', exportee: false });
  publication.collections.push({ prefixe: 'disparue', ids: ['disparue'], exportee: false });
  const t = ouvrir(initial(), { publication });
  assert.equal(t.vue('tokens').querySelector('.alerte'), null);
});

test('5.5 les exclusions de modes et d’extensions publiées déclenchent tout coché', () => {
  for (const champ of ['modes', 'extensions'] as const) {
    const publication = rangerLeChoix(initial());
    publication.collections[0][champ] = ['sombre'];
    const t = ouvrir(initial(), { publication });
    assert.ok(comme(t.vue('tokens').querySelector('.tokens-alertes')).textContent.includes('Tout est coché'));
  }
});

test('5.5 l’ouverture n’envoie aucune analyse, et une case grise le pied jusqu’au contenu construit du nouveau choix', () => {
  const t = ouvrir();
  assert.equal(t.envois.some(e => e.type === 'analyser-tokens'), false);
  assert.equal(comme(pied(t).querySelector('.btn-primary')).disabled, false);
  const caseACocher = comme(cartes(t)[0].querySelector('.case'));
  caseACocher.checked = false;
  caseACocher.dispatchEvent(new Event('change'));
  assert.equal(t.envois.at(-1)?.type, 'choix');
  assert.equal(t.envois.some(e => e.type === 'analyser-tokens'), false);
  assert.equal(comme(pied(t).querySelector('.btn-primary')).disabled, true);
  t.recevoir({ ...contenuConstruit, empreinte: 'ccccdddd' });
  assert.equal(comme(pied(t).querySelector('.btn-primary')).disabled, false);
});

test('5.5 Actualiser reste accessible quand le choix n’est pas lu', () => {
  const t = ouvrir(initial(), { nonLu: true });
  assert.equal(t.bouton('Actualiser')!.hidden, false);
  t.bouton('Actualiser')!.clic();
  assert.ok(t.envois.some(e => e.type === 'actualiser'));
});

const releveDeplie: ReleveDesCollections = {
  collections: [{
    id: 'theme', key: 'theme', nom: 'theme', prefixe: 'theme', nombreDeVariables: 12,
    modes: [{ modeId: 'base', name: 'Light' }, { modeId: 'dark', name: 'Dark' }], modeParDefaut: 'base',
    dossiers: [
      { segment: 'texte', nom: 'Texte', nombreDeVariables: 4, nombreDeVariablesQuiCitent: 7 },
      { segment: 'fond', nom: 'Fond', nombreDeVariables: 8, nombreDeVariablesQuiCitent: 0 },
    ],
    extensions: [{ id: 'marque', nom: 'Marque', parentId: 'theme', descendantes: [
      { id: 'filiale', nom: 'Filiale', parentId: 'marque', descendantes: [] },
    ] }],
  }], libraries: [], constats: [],
};
const choixDeplie = () => rapprocherLeChoix(releveDeplie, null);
function ouvrirDeplie(options: Record<string, unknown> = {}, etat = choixDeplie()) {
  const t = ouvrir(etat, options, releveDeplie);
  comme(cartes(t)[0].querySelector('.tete-bouton')).clic();
  return t;
}
const rangees = (t: ReturnType<typeof ouvrir>) => cartes(t)[0].querySelectorAll('.rang');
const rangee = (t: ReturnType<typeof ouvrir>, nom: string) => rangees(t).find(r => comme(r.querySelector('input')).getAttribute('aria-label') === nom)!;
function changer(t: ReturnType<typeof ouvrir>, nom: string, coche: boolean) {
  const caseACocher = comme(rangee(t, nom).querySelector('input'));
  caseACocher.checked = coche;
  caseACocher.dispatchEvent(new Event('change'));
}
function recevoirLeContenu(t: ReturnType<typeof ouvrir>) {
  t.recevoir(contenuConstruit);
}

test('5.6 la tête déplie les dossiers comptés, les modes et les extensions', () => {
  const t = ouvrirDeplie();
  assert.equal(comme(cartes(t)[0].querySelector('.noms-corps')).hidden, false);
  assert.deepEqual(rangees(t).map(r => r.textContent), ['Texte4', 'Fond8', 'Lightpar défaut', 'Dark', 'Marque', 'Filiale']);
  assert.deepEqual(cartes(t)[0].querySelectorAll('.sous').map(r => r.textContent), ['Dossiers', 'Modes', 'Collections étendues']);
});

test('5.6 le mode par défaut est verrouillé avec sa raison et ignore le changement', () => {
  const t = ouvrirDeplie();
  const r = rangee(t, 'Light');
  assert.ok(r.title);
  assert.equal(comme(r.querySelector('input')).disabled, true);
  const avant = t.envois.length;
  changer(t, 'Light', false);
  assert.equal(t.envois.length, avant);
});

test('5.6 les gestes de dossier et de mode envoient le choix partagé et réduisent le compte', () => {
  const t = ouvrirDeplie();
  changer(t, 'Texte', false);
  const etat = cocherUnDossier(choixDeplie(), 'theme', 'texte', false);
  assert.deepEqual(t.envois.filter(e => e.type === 'choix').at(-1), { type: 'choix', choix: rangerLeChoix(etat) });
  assert.ok(cartes(t)[0].textContent.includes('8 variables sur 12'));
  recevoirLeContenu(t);
  changer(t, 'Dark', false);
  assert.deepEqual(t.envois.filter(e => e.type === 'choix').at(-1), { type: 'choix', choix: rangerLeChoix(cocherUnMode(etat, 'theme', 'Dark', false, releveDeplie)) });
});

test('5.6 seul un dossier décoché cité affiche le nombre de variables et la conséquence', () => {
  const t = ouvrirDeplie({}, cocherUnDossier(choixDeplie(), 'theme', 'texte', false));
  const alerte = cartes(t)[0].querySelector('.alerte')!;
  assert.ok(alerte.classList.contains('ton-info'));
  assert.ok(alerte.textContent.includes('7 variables'));
  assert.ok(alerte.textContent.includes('Texte'));
  assert.ok(alerte.textContent.includes('Elles gardent leur valeur.'));
  const sansCitation = ouvrirDeplie({}, cocherUnDossier(choixDeplie(), 'theme', 'fond', false));
  assert.equal(cartes(sansCitation)[0].querySelector('.alerte'), null);
  assert.equal(cartes(ouvrirDeplie())[0].querySelector('.alerte'), null);
});

test('5.6 décocher une extension verrouille sa descendante et la recocher la libère (M10)', () => {
  const t = ouvrirDeplie();
  changer(t, 'Marque', false);
  assert.deepEqual(t.envois.filter(e => e.type === 'choix').at(-1), { type: 'choix', choix: rangerLeChoix(cocherUneExtension(choixDeplie(), 'theme', 'Marque', false, releveDeplie)) });
  recevoirLeContenu(t);
  assert.equal(comme(rangee(t, 'Filiale').querySelector('input')).checked, false);
  assert.equal(comme(rangee(t, 'Filiale').querySelector('input')).disabled, true);
  assert.ok(rangee(t, 'Filiale').title);
  const avant = t.envois.length;
  changer(t, 'Filiale', true);
  assert.equal(t.envois.length, avant);
  changer(t, 'Marque', true);
  recevoirLeContenu(t);
  assert.equal(comme(rangee(t, 'Filiale').querySelector('input')).disabled, false);
  assert.equal(comme(rangee(t, 'Filiale').querySelector('input')).checked, true);
});

test('5.6 les axes du dépôt verrouillent la collection, ses modes et son dernier dossier', () => {
  const t = ouvrirDeplie();
  t.recevoir({ type: 'depot', resume: null, ligne: null, repli: null, modes: { theme: 'data-theme' } });
  const collection = comme(cartes(t)[0].querySelector('input'));
  assert.equal(collection.disabled, true);
  assert.ok(collection.title);
  for (const nom of ['Light', 'Dark']) {
    assert.equal(comme(rangee(t, nom).querySelector('input')).disabled, true);
    assert.ok(rangee(t, nom).title);
  }
  assert.equal(comme(rangee(t, 'Texte').querySelector('input')).disabled, false);
  changer(t, 'Texte', false);
  recevoirLeContenu(t);
  assert.equal(comme(rangee(t, 'Fond').querySelector('input')).disabled, true);
  assert.ok(rangee(t, 'Fond').title);
  const avant = t.envois.length;
  changer(t, 'Fond', false);
  changer(t, 'Dark', false);
  collection.checked = false;
  collection.dispatchEvent(new Event('change'));
  assert.equal(t.envois.length, avant);
  t.recevoir({ type: 'depot', resume: null, ligne: null, repli: 'aucun-depot' });
  assert.equal(comme(cartes(t)[0].querySelector('input')).disabled, false);
  assert.equal(comme(rangee(t, 'Fond').querySelector('input')).disabled, false);
  assert.equal(comme(rangee(t, 'Dark').querySelector('input')).disabled, false);
});

test('5.6 le message du dépôt porte les axes déclarés sans requête supplémentaire', () => {
  const modes = { theme: 'data-theme' };
  assert.deepEqual(etatDuDepot({ components: 'src/components', tokens: 'tokens.json', source: 'ucm.config.json', modes }).modes, modes);
});

test('5.6 un choix non lu rend toutes les rangées inactives', () => {
  const t = ouvrirDeplie({ nonLu: true });
  assert.equal(rangees(t).length, 6);
  const avant = t.envois.length;
  for (const r of rangees(t)) {
    const caseACocher = comme(r.querySelector('input'));
    assert.equal(caseACocher.disabled, true);
    caseACocher.checked = false;
    caseACocher.dispatchEvent(new Event('change'));
  }
  assert.equal(t.envois.length, avant);
});

test('5.6 le dépliage survit au message choix', () => {
  const t = ouvrirDeplie();
  t.recevoir({ type: 'choix', etat: choixDeplie(), source: 'poste', nonLu: false });
  assert.equal(comme(cartes(t)[0].querySelector('.noms-corps')).hidden, false);
  assert.equal(comme(cartes(t)[0].querySelector('.tete-bouton')).getAttribute('aria-expanded'), 'true');
});


const pointBloquant = {
  severite: 'danger', famille: 'fichier', titre: 'Deux variables partagent le chemin « primitives.color.red » :',
  elements: ['Primitives / color/red', 'Primitives / color/red'],
  impact: 'Le développeur ne reçoit que l’une des deux valeurs.',
  action: 'Dans Figma, renommez l’une des deux variables, puis actualisez.',
};

test('7.3 un point bloquant de l’export s’affiche en tête des alertes du fichier et grise le pied, sans clic sur Publier', () => {
  const t = ouvrir();
  t.recevoir({ ...contenuConstruit, bloquants: [pointBloquant] });
  const alertes = comme(t.vue('tokens').querySelector('.tokens-alertes'));
  const carte = comme(alertes.querySelector('.carte-constat'));
  assert.equal(alertes.firstChild, carte, 'le point bloquant précède les autres alertes');
  assert.ok(carte.textContent.includes(pointBloquant.titre));
  assert.ok(carte.textContent.includes(pointBloquant.action));
  assert.ok(carte.textContent.includes(pointBloquant.impact));
  assert.ok(pointBloquant.elements.every((ligne) => carte.textContent.includes(ligne)));
  assert.equal(comme(pied(t).querySelector('.btn-primary')).disabled, true);
  assert.equal(comme(pied(t).querySelector('.etat-de-publication')).textContent, '1 point à corriger');
  assert.equal(pied(t).querySelectorAll('.pied-de-publication-ligne')[1].querySelectorAll('.btn-secondary').length, 0, 'le téléchargement suit la règle de Publier');
});

test('un constat à vérifier de l’export sans collection s’affiche en orange dans les alertes, sans griser le pied', () => {
  const t = ouvrir();
  const { severite: _severite, ...pointAVerifier } = pointBloquant;
  t.recevoir({ ...contenuConstruit, aVerifier: [pointAVerifier] });
  const cartes = t.vue('tokens').querySelectorAll('.tokens-alertes .carte-constat');
  assert.equal(cartes.length, 1);
  assert.ok(cartes[0].textContent.includes(pointBloquant.titre));
  assert.equal(comme(pied(t).querySelector('.btn-primary')).disabled, false);
  assert.notEqual(comme(pied(t).querySelector('.etat-de-publication')).textContent, TEXTES.publication.pointsACorriger(1));
  t.recevoir(contenuConstruit);
  assert.equal(t.vue('tokens').querySelectorAll('.tokens-alertes .carte-constat').length, 0);
});

test('7.3 le pied compte les points bloquants', () => {
  const t = ouvrir();
  t.recevoir({ ...contenuConstruit, bloquants: [pointBloquant, { ...pointBloquant, titre: 'Un autre point :' }] });
  assert.equal(comme(pied(t).querySelector('.etat-de-publication')).textContent, TEXTES.publication.pointsACorriger(2));
  assert.equal(TEXTES.publication.pointsACorriger(2), '2 points à corriger');
});

test('7.3 sans point bloquant, le pied reste actif ; un contenu neuf sans point efface les cartes', () => {
  const t = ouvrir();
  assert.equal(comme(pied(t).querySelector('.btn-primary')).disabled, false);
  t.recevoir({ ...contenuConstruit, bloquants: [pointBloquant] });
  assert.equal(t.vue('tokens').querySelectorAll('.tokens-alertes .carte-constat').length, 1);
  t.recevoir(contenuConstruit);
  assert.equal(t.vue('tokens').querySelectorAll('.tokens-alertes .carte-constat').length, 0);
  assert.equal(comme(pied(t).querySelector('.btn-primary')).disabled, false);
});
test('une collection repliée par le designer le reste au rendu suivant, et sa tête garde une puce orange pour ses constats à vérifier', () => {
  const lecture: ReleveDesCollections = { ...releve, constats: [{ genre: 'alias-sans-cible', cibleId: 'absent', bloquant: false,
    variables: [{ id: 'v', nom: 'text', collectionId: 'theme', collectionNom: 'theme' }] }] };
  const t = ouvrir(initial(), {}, lecture);
  const theme = () => comme([...cartes(t)].find(c => c.querySelector('.nom')?.textContent === 'theme'));
  const bouton = () => comme(theme().querySelector('.tete-bouton'));
  assert.equal(bouton().getAttribute('aria-expanded'), 'true', 'un constat ouvre la carte la première fois');
  const orange = () => theme().querySelectorAll('.puce-constat').filter(p => p.classList.contains('ton-verifier')).map(p => p.getAttribute('aria-label'));
  assert.deepEqual(orange(), [TEXTES.publication.constatsAVerifier(1)]);
  bouton().clic();
  assert.equal(bouton().getAttribute('aria-expanded'), 'false');
  t.recevoir({ type: 'choix', etat: initial(), source: 'poste', nonLu: false });
  assert.equal(bouton().getAttribute('aria-expanded'), 'false', 'le rendu suivant garde la carte repliée');
  assert.deepEqual(orange(), [TEXTES.publication.constatsAVerifier(1)]);
  bouton().clic();
  t.recevoir({ type: 'choix', etat: initial(), source: 'poste', nonLu: false });
  assert.equal(bouton().getAttribute('aria-expanded'), 'true');
});
