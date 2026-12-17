/**
 * [P49, 4.7] La zone de publication du kit d'interface : un pied qui réunit la destination, l'état et l'action, et un tiroir qui monte
 * au-dessus de lui. Les textes viennent de l'appelant ; ces tests posent des noms inventés.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { feuilleDuLangage } from '../lois/styles';
import { iconeDeLigne } from '../src/ui/LigneFixe';
import {
  creerEtatDePublication,
  creerOptionDeDestination,
  creerPiedDePublication,
  creerSelecteurDeDestination,
  creerTiroirDeDestination,
  poserLaDestination,
  type EtatDePublication,
  type OptionsDuPied,
} from '../src/ui/Publication';
import { comme, ElementDeTest, poserLeDom, type NoeudDeTest } from './aides/domDeTest';

poserLeDom();

/** Les écouteurs que la zone pose sur `document` : le faux DOM n'en a pas, le test les tient et les déclenche. */
const surDocument = new Map<string, Array<(evenement: Event) => void>>();
Object.assign(document, {
  addEventListener: (type: string, ecouteur: (evenement: Event) => void) => surDocument.set(type, [...(surDocument.get(type) ?? []), ecouteur]),
  removeEventListener: (type: string, ecouteur: (evenement: Event) => void) => surDocument.set(type, (surDocument.get(type) ?? []).filter((e) => e !== ecouteur)),
});
const cliquerAilleurs = (cible: NoeudDeTest): void => {
  for (const ecouteur of surDocument.get('pointerdown') ?? []) ecouteur({ type: 'pointerdown', target: cible } as unknown as Event);
};
const echap = (cible: ElementDeTest): void => {
  cible.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { key: 'Escape' }));
};
const actif = (): unknown => (document as unknown as { activeElement: unknown }).activeElement;

function selecteur(options: { depot?: boolean } = {}) {
  return creerSelecteurDeDestination({
    signe: options.depot === false ? 'telecharger' : 'depot',
    nom: 'depot-de-test',
    detail: 'principale',
    nomAccessible: 'Destination, depot-de-test, principale',
    infobulle: 'depot-de-test · principale',
  });
}

function tiroir() {
  const options = [
    creerOptionDeDestination({ signe: 'depot', nom: 'depot-de-test', detail: 'principale · GitHub', active: true, auClic: () => {} }),
    creerOptionDeDestination({ signe: 'telecharger', nom: 'Sur ce poste', detail: 'Aucun envoi', active: false, auClic: () => {} }),
  ];
  return creerTiroirDeDestination({ id: 'tiroir-de-test', titre: 'Destination', libelleFermer: 'Fermer', contenu: options });
}

function pied(etat: EtatDePublication, surcharge: Partial<OptionsDuPied> = {}) {
  const appels = { publier: 0, blocage: 0 };
  const zone = creerPiedDePublication({
    etat,
    texteEtat: etat === 'bloque' ? '1 point à corriger' : etat === 'publie' ? 'Publié' : etat === 'envoi' ? 'Envoi en cours' : '12 variables',
    infobulleDuBlocage: 'Voir le point',
    auClicSurLeBlocage: () => { appels.blocage += 1; },
    libellePublier: 'Publier',
    auPublier: () => { appels.publier += 1; },
    selecteur: selecteur(),
    ...surcharge,
  });
  return { zone, element: comme(zone.element), appels };
}

test('le pied réunit la destination, puis l’état et l’action', () => {
  const { element } = pied('pret');
  assert.equal(element.tagName, 'SECTION');
  assert.ok(element.classes.has('pied-de-publication'));
  const rangees = element.querySelectorAll('.pied-de-publication-ligne');
  assert.equal(rangees.length, 2);
  assert.ok(rangees[0].querySelector('.selecteur-de-destination'));
  assert.ok(rangees[1].querySelector('.etat-de-publication'));
  assert.equal(rangees[1].querySelector('.btn-primary')?.textContent, 'Publier');
  assert.equal(rangees[1].children[0].classes.has('etat-de-publication'), true, 'l’état précède l’action');
});

test('le sélecteur de destination porte le signe, le nom coupé, la branche et le chevron', () => {
  const bouton = comme(selecteur());
  assert.equal(bouton.tagName, 'BUTTON');
  assert.deepEqual(bouton.children.map((enfant) => [...enfant.classes][0] ?? enfant.tagName.toLowerCase()), ['signe-de-destination', 'nom-de-destination', 'branche-de-destination', 'chevron-svg']);
  assert.equal(bouton.querySelector('.nom-de-destination')?.textContent, 'depot-de-test');
  assert.equal(bouton.querySelector('.branche-de-destination')?.textContent, 'principale');
  assert.equal(bouton.getAttribute('aria-label'), 'Destination, depot-de-test, principale');
  assert.equal(bouton.getAttribute('aria-expanded'), 'false');
  assert.equal(bouton.getAttribute('aria-haspopup'), 'dialog');
  const local = comme(selecteur({ depot: false }));
  assert.equal(local.querySelector('svg')?.getAttribute('viewBox'), '0 0 16 16');
});

test('la destination est grisée pendant l’envoi, et Publier avec elle', () => {
  const { element } = pied('envoi');
  assert.equal(element.querySelector('.selecteur-de-destination')?.disabled, true);
  assert.equal(element.querySelector('.btn-primary')?.disabled, true);
  assert.equal(element.querySelector('.etat-de-publication')?.dataset.ton, 'neutre');
  const pret = pied('pret').element;
  assert.equal(pret.querySelector('.selecteur-de-destination')?.disabled, false);
  assert.equal(pret.querySelector('.btn-primary')?.disabled, false);
});

test('prêt : Publier appelle son rappel', () => {
  const { element, appels } = pied('pret');
  element.querySelector('.btn-primary')?.clic();
  assert.equal(appels.publier, 1);
});

test('bloqué : l’état est un bouton en ton danger qui appelle son rappel, et Publier est grisé', () => {
  const { element, appels } = pied('bloque');
  const etat = element.querySelector('.etat-de-publication');
  assert.equal(etat?.dataset.ton, 'danger');
  const bouton = etat?.querySelector('button');
  assert.equal(bouton?.textContent, '1 point à corriger');
  assert.equal(bouton?.title, 'Voir le point');
  bouton?.clic();
  assert.equal(appels.blocage, 1);
  assert.equal(element.querySelector('.btn-primary')?.disabled, true);
  element.querySelector('.btn-primary')?.clic();
  assert.equal(appels.publier, 0);
});

test('publié : l’état tenu remplace l’action, sans bouton Publier et sans geste possible', () => {
  const { element } = pied('publie');
  const etat = element.querySelector('.etat-de-publication');
  assert.equal(etat?.dataset.ton, 'tenu');
  assert.equal(etat?.querySelectorAll('button').length, 0);
  assert.equal(etat?.textContent, 'Publié');
  assert.equal(element.querySelectorAll('.btn-primary').length, 0);
});

test('un état sans rappel n’est pas un bouton, même en ton danger', () => {
  const etat = comme(creerEtatDePublication({ ton: 'danger', texte: 'Constat' }));
  assert.equal(etat.querySelectorAll('button').length, 0);
  assert.equal(etat.querySelector('.ligne-fixe-texte')?.tagName, 'SPAN');
});

test('poser change l’état : un blocage corrigé rend Publier, une publication le retire', () => {
  const { zone, element } = pied('bloque');
  zone.poser({ etat: 'pret', texteEtat: '12 variables' });
  assert.equal(element.querySelector('.etat-de-publication')?.dataset.ton, 'neutre');
  assert.equal(element.querySelector('.btn-primary')?.disabled, false);
  zone.poser({ etat: 'publie', texteEtat: 'Publié' });
  assert.equal(element.querySelectorAll('.btn-primary').length, 0);
  zone.poser({ etat: 'pret', texteEtat: '12 variables' });
  assert.equal(element.querySelectorAll('.btn-primary').length, 1);
});

test('attente : ton neutre, Publier grisé, l’infobulle porte le texte entier', () => {
  const { element, appels } = pied('attente', { texteEtat: 'Rien de nouveau à publier', infobulleDeLEtat: 'Rien de nouveau à publier, le dépôt est à jour.' });
  const etat = element.querySelector('.etat-de-publication');
  assert.equal(etat?.dataset.ton, 'neutre');
  assert.equal(etat?.querySelector('.ligne-fixe-texte')?.title, 'Rien de nouveau à publier, le dépôt est à jour.');
  assert.equal(element.querySelector('.btn-primary')?.disabled, true);
  assert.equal(element.querySelector('.selecteur-de-destination')?.disabled, false, 'la destination reste libre hors envoi');
  element.querySelector('.btn-primary')?.clic();
  assert.equal(appels.publier, 0);
});

test('une action secondaire suit Publier, et reste seule une fois publié', () => {
  let appels = 0;
  const secondaire = { libelle: 'Télécharger', auClic: () => { appels += 1; } };
  const { zone, element } = pied('attente', { actionSecondaire: secondaire });
  const boutons = element.querySelectorAll('.pied-de-publication-ligne')[1].querySelectorAll('.btn');
  assert.deepEqual(boutons.map((bouton) => bouton.textContent), ['Publier', 'Télécharger']);
  assert.ok(boutons[1].classes.has('btn-secondary'));
  boutons[1].clic();
  assert.equal(appels, 1);
  zone.poser({ etat: 'publie', texteEtat: 'Publié' });
  const apres = element.querySelectorAll('.pied-de-publication-ligne')[1].querySelectorAll('.btn');
  assert.deepEqual(apres.map((bouton) => bouton.textContent), ['Télécharger'], 'publié : le lien seul, sans Publier ni bouton gris');
  zone.poser({ actionSecondaire: null });
  assert.equal(element.querySelectorAll('.pied-de-publication-ligne')[1].querySelectorAll('.btn').length, 0);
});

test('gelé : la destination, Publier et l’action secondaire sont grisés et le tiroir se referme', () => {
  const lui = tiroir();
  const bouton = comme(selecteur());
  const { zone, element } = pied('pret', { selecteur: bouton as unknown as HTMLButtonElement, tiroir: lui, actionSecondaire: { libelle: 'Télécharger', auClic: () => {} } });
  bouton.clic();
  zone.poser({ gele: true });
  assert.equal(comme(lui.element).hidden, true);
  assert.equal(bouton.disabled, true);
  const actions = () => element.querySelectorAll('.pied-de-publication-ligne')[1].querySelectorAll('.btn').map((b) => b.disabled);
  assert.deepEqual(actions(), [true, true]);
  zone.ouvrirLeTiroir();
  assert.equal(comme(lui.element).hidden, true, 'un pied gelé n’ouvre pas son tiroir');
  zone.poser({ gele: false });
  assert.equal(bouton.disabled, false);
  assert.deepEqual(actions(), [false, false]);
});

test('ouvrirLeTiroir ouvre le tiroir sans clic, après auOuvrirLeTiroir ; le tiroir change de titre et de contenu par poser', () => {
  const lui = tiroir();
  const bouton = comme(selecteur());
  const ordre: string[] = [];
  const { zone } = pied('pret', { selecteur: bouton as unknown as HTMLButtonElement, tiroir: lui, auOuvrirLeTiroir: () => { ordre.push(`ouverture, caché : ${comme(lui.element).hidden}`); lui.poser('Ajouter un dépôt', [new ElementDeTest('FORM') as unknown as Node]); } });
  zone.ouvrirLeTiroir();
  assert.deepEqual(ordre, ['ouverture, caché : true']);
  const noeud = comme(lui.element);
  assert.equal(noeud.hidden, false);
  assert.equal(noeud.getAttribute('aria-label'), 'Ajouter un dépôt');
  assert.equal(noeud.querySelector('.intertitre h2')?.textContent, 'Ajouter un dépôt');
  assert.deepEqual(noeud.querySelector('.corps-du-tiroir')?.children.map((enfant) => enfant.tagName), ['FORM']);
  zone.ouvrirLeTiroir();
  assert.equal(ordre.length, 1, 'un tiroir déjà ouvert ne rappelle pas auOuvrirLeTiroir');
});

test('poserLaDestination remplace le contenu du sélecteur sans toucher à aria-expanded', () => {
  const bouton = comme(selecteur());
  bouton.setAttribute('aria-expanded', 'true');
  poserLaDestination(bouton as unknown as HTMLButtonElement, { signe: 'telecharger', nom: 'Sur ce poste', nomAccessible: 'Destination, Sur ce poste', infobulle: 'Sur ce poste' });
  assert.deepEqual(bouton.children.map((enfant) => [...enfant.classes][0] ?? enfant.tagName.toLowerCase()), ['signe-de-destination', 'nom-de-destination', 'chevron-svg']);
  assert.equal(bouton.querySelector('.nom-de-destination')?.textContent, 'Sur ce poste');
  assert.equal(bouton.getAttribute('aria-label'), 'Destination, Sur ce poste');
  assert.equal(bouton.title, 'Sur ce poste');
  assert.equal(bouton.getAttribute('aria-expanded'), 'true');
});

test('l’icône d’un ton : aucune au ton neutre, l’alerte du socle aux autres', () => {
  assert.deepEqual(iconeDeLigne('neutre'), []);
  const [danger] = iconeDeLigne('danger');
  const [tenu] = iconeDeLigne('tenu');
  assert.ok(comme(danger).classes.has('ton-bloquant'));
  assert.ok(comme(tenu).classes.has('ton-tenu'));
});

test('le tiroir fermé, puis ouvert : aria-expanded, aria-controls, focus au premier élément, et ce n’est pas un dialogue modal', () => {
  const lui = tiroir();
  const bouton = selecteur();
  const { element } = pied('pret', { selecteur: bouton, tiroir: lui });
  const noeud = comme(lui.element);
  assert.equal(noeud.id, 'tiroir-de-test');
  assert.equal(noeud.hidden, true);
  assert.equal(comme(bouton).getAttribute('aria-expanded'), 'false');
  assert.equal(comme(bouton).getAttribute('aria-controls'), 'tiroir-de-test');
  assert.ok(element.contains(noeud), 'le tiroir est posé dans le pied');
  assert.equal(noeud.getAttribute('aria-modal'), null);
  comme(bouton).clic();
  assert.equal(noeud.hidden, false);
  assert.equal(comme(bouton).getAttribute('aria-expanded'), 'true');
  assert.equal(actif(), comme(lui.fermer), 'le focus va au premier élément du tiroir, son bouton fermer');
  comme(bouton).clic();
  assert.equal(noeud.hidden, true, 'un second clic sur la destination referme');
});

test('Échap et le bouton fermer referment le tiroir et rendent le focus au sélecteur', () => {
  const lui = tiroir();
  const bouton = comme(selecteur());
  pied('pret', { selecteur: bouton as unknown as HTMLButtonElement, tiroir: lui });
  const noeud = comme(lui.element);
  bouton.clic();
  echap(noeud);
  assert.equal(noeud.hidden, true);
  assert.equal(bouton.getAttribute('aria-expanded'), 'false');
  assert.equal(actif(), bouton);
  bouton.clic();
  comme(lui.fermer).clic();
  assert.equal(noeud.hidden, true);
  assert.equal(actif(), bouton);
  bouton.clic();
  echap(bouton);
  assert.equal(noeud.hidden, true, 'Échap, le focus sur le sélecteur, referme aussi');
});

test('un clic hors du tiroir le referme, un clic dedans ou sur le sélecteur le laisse', () => {
  const lui = tiroir();
  const bouton = comme(selecteur());
  pied('pret', { selecteur: bouton as unknown as HTMLButtonElement, tiroir: lui });
  const noeud = comme(lui.element);
  bouton.clic();
  cliquerAilleurs(comme(lui.corps));
  cliquerAilleurs(bouton);
  assert.equal(noeud.hidden, false);
  cliquerAilleurs(new ElementDeTest('DIV'));
  assert.equal(noeud.hidden, true);
  assert.deepEqual(surDocument.get('pointerdown'), [], 'l’écouteur du document part avec le tiroir');
});

test('un envoi referme le tiroir ouvert', () => {
  const lui = tiroir();
  const bouton = comme(selecteur());
  const { zone } = pied('pret', { selecteur: bouton as unknown as HTMLButtonElement, tiroir: lui });
  bouton.clic();
  zone.poser({ etat: 'envoi', texteEtat: 'Envoi en cours' });
  assert.equal(comme(lui.element).hidden, true);
  assert.equal(bouton.disabled, true);
});

test('le tiroir : tête en intertitre avec son bouton fermer, corps qui défile seul', () => {
  const lui = tiroir();
  const noeud = comme(lui.element);
  assert.ok(noeud.classes.has('tiroir-de-destination'));
  assert.equal(noeud.getAttribute('aria-label'), 'Destination');
  assert.deepEqual(noeud.children.map((enfant) => [...enfant.classes][0]), ['intertitre', 'corps-du-tiroir']);
  assert.equal(noeud.querySelector('.intertitre h2')?.textContent, 'Destination');
  assert.equal(comme(lui.fermer).getAttribute('aria-label'), 'Fermer');
  assert.equal(noeud.querySelectorAll('.corps-du-tiroir .option-de-destination').length, 2);
});

test('une option active est aria-pressed, avec son signe, son nom et sa ligne grise ; son clic appelle son rappel', () => {
  let appels = 0;
  const option = comme(creerOptionDeDestination({ signe: 'depot', nom: 'depot-de-test', detail: 'principale · GitHub', active: true, auClic: () => { appels += 1; } }));
  assert.equal(option.getAttribute('aria-pressed'), 'true');
  assert.deepEqual(option.children.map((enfant) => [...enfant.classes][0] ?? enfant.tagName.toLowerCase()), ['signe-de-destination', 'option-de-destination-texte']);
  assert.equal(option.querySelector('.option-de-destination-texte')?.children[0].textContent, 'depot-de-test');
  assert.equal(option.querySelector('.option-de-destination-detail')?.textContent, 'principale · GitHub');
  option.clic();
  assert.equal(appels, 1);
  const autre = comme(creerOptionDeDestination({ signe: 'telecharger', nom: 'Sur ce poste', detail: 'Aucun envoi', active: false, auClic: () => {} }));
  assert.equal(autre.getAttribute('aria-pressed'), 'false');
});

/** Les déclarations de toutes les règles de la feuille du langage dont un sélecteur est `selecteur`, sans espace superflu. */
function regle(selecteur: string): string {
  const feuille = feuilleDuLangage().replace(/\/\*[\s\S]*?\*\//g, '');
  const trouvees = [...feuille.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, selecteurs]) => selecteurs.split(',').map((s) => s.trim().replace(/\s+/g, ' ')).includes(selecteur));
  assert.ok(trouvees.length > 0, `règle absente : ${selecteur}`);
  return trouvees.map(([, , corps]) => corps.replace(/\s+/g, ' ').trim()).join(' ');
}

test('la feuille du langage tient le pied renforcé, le tiroir, l’option et les deux tons de l’état', () => {
  const pied = regle('.pied-de-publication');
  assert.ok(pied.includes('background: var(--fond-bloc)'));
  assert.ok(pied.includes('padding: var(--espace-page)'));
  assert.ok(pied.includes('border-top: 1px solid var(--bordure)'));
  assert.ok(pied.includes('box-shadow: 0 -8px 24px color-mix(in srgb, var(--texte) 16%, transparent)'));
  const lui = regle('.tiroir-de-destination');
  assert.ok(lui.includes('max-height: min(460px, 62vh)'));
  assert.ok(lui.includes('bottom: 100%'));
  assert.ok(lui.includes('background: var(--fond-bloc)'));
  assert.ok(lui.includes('box-shadow: 0 -8px 24px color-mix(in srgb, var(--texte) 16%, transparent)'));
  assert.ok(regle('.corps-du-tiroir').includes('overflow-y: auto'));
  assert.ok(regle('.corps-du-tiroir').includes('min-height: 0'));
  const option = regle('.option-de-destination');
  assert.ok(option.includes('min-height: calc(var(--hauteur-action) + var(--espace-controle))'));
  assert.ok(option.includes('border: 1px solid var(--bordure)'));
  assert.ok(option.includes('padding: var(--espace-serre) var(--espace-bloc)'));
  assert.ok(regle(".option-de-destination[aria-pressed='true']").includes('background: var(--fond-selection)'));
  assert.ok(regle(".option-de-destination[aria-pressed='true']").includes('border-color: var(--bordure-marque)'));
  assert.ok(regle(".ligne-fixe[data-ton='danger']").includes('background: var(--fond-danger)'));
  assert.ok(regle(".ligne-fixe[data-ton='tenu']").includes('background: var(--fond-succes)'));
  assert.ok(regle(".ligne-fixe[data-ton='tenu']").includes('color: var(--texte-succes)'));
});

test('en chargement, l’état porte l’anneau décoratif à la place de son icône, et Publier reste grisé', () => {
  const { element, zone } = pied('attente', { chargement: true });
  const chargeur = element.querySelector('.etat-de-publication .chargeur');
  assert.ok(chargeur);
  assert.equal(chargeur.getAttribute('aria-hidden'), 'true');
  assert.equal(element.querySelector('.btn-primary')?.disabled, true);
  zone.poser({ etat: 'pret', chargement: false });
  assert.equal(element.querySelector('.etat-de-publication .chargeur'), null);
  assert.ok(feuilleDuLangage().includes('@keyframes chargeur-tourne'));
});

test('le pied reste collé au bas de la fenêtre, quoi que fasse le contenu au-dessus', () => {
  const regle = feuilleDuLangage().match(/\.pied-de-publication \{([^}]*)\}/)?.[1] ?? '';
  assert.match(regle, /position: sticky;/);
  assert.match(regle, /bottom: 0;/);
});
