/**
 * C104 (P57, lot 2.3) : un texte du composant sans propriété de texte reçoit sa question. « Ce texte doit être modifiable » crée la
 * propriété à Appliquer et la relie à chaque homologue ; « Ce texte reste toujours le même » ne tire aucune écriture. Le moteur du socle
 * exporte le composant après l'écriture pour prouver que la propriété est publiée.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { lectureComplete, phraseDeConstat, type LayerLu, type ReleveDeComposant, type VariantLu } from '@ucm-kit/core/controles';
import { aplatirLesMorceaux } from '@ucm-kit/core/referentiel';

import { ecrireLeLot, type ApiDeLiaisons } from '../src/ecriture/liaisons';
import { controlerLesTextesSansPropriete, correctionDuTexteModifiable, REPONSE_FIXE, REPONSE_MODIFIABLE } from '../src/textesSansPropriete';
import { resumeDuLot } from '../src/sandbox/corrections';
import { carteDeQuestionCommune } from '../src/ui/questions';
import { carteDeQuestion, regrouperLesCartes } from '../src/ui/questions/modele';
import { analyserLeDessin } from '../../plugin-socle/tests/generateur/analyse';
import { instancier, poserUnCalque, poserUnePropriete } from '../../plugin-socle/tests/generateur/capacites';
import { dessinerLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { ignorerUnConstat } from '../src/ecriture/ignores';
import { texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';
import { lireLeReleve } from '../src/releveDuComposant';
import { atelierDeCalques, atelierDEcriture, portDeTest } from './figmaDeTest';

const dims = { x: 0, y: 0, largeur: 100, hauteur: 48 };
const layer = (id: string, parent: string | null, nom: string, type: string, over: Partial<LayerLu> = {}): LayerLu => ({
  id, nom, type, parent, visible: true, opacite: 1, dimensions: dims, peintures: [], liaisons: [], valeursEnDur: [], ...over,
});
const racine = (id: string) => layer(id, null, 'Root', 'FRAME', { autoLayout: true });
const texte = (id: string, parent: string, nom: string, contenu: string | undefined, over: Partial<LayerLu> = {}): LayerLu =>
  layer(id, parent, nom, 'TEXT', { texte: { style: null, plages: [], ...(contenu === undefined ? {} : { contenu }) }, ...over });
const variant = (id: string, layers: LayerLu[]): VariantLu => ({ id, nom: `Type=${id}`, valeurs: { Type: id }, layers, modesEffectifs: {} });
const releve = (variants: VariantLu[], manquees: ReleveDeComposant['lecture']['manquees'] = [], variantsNonLus: string[] = []): ReleveDeComposant => ({
  version: 1, jeu: { cle: 'k', id: 'jeu', nom: 'Alert' }, proprietes: [], variants, wrappers: [],
  lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus, manquees }, espaceDeCouleur: 'srgb',
});
const deuxVariants = (over: Partial<LayerLu> = {}, contenuB = 'Titre') => releve([
  variant('a', [racine('ra'), texte('a-label', 'ra', 'label', 'Titre', over)]),
  variant('b', [racine('rb'), texte('b-label', 'rb', 'label', contenuB, over)]),
]);

test('un calque label sans propriété dans deux variants donne un seul constat, dont la phrase cite le calque et son texte', () => {
  const constats = controlerLesTextesSansPropriete(deuxVariants());
  assert.equal(constats.length, 1);
  const [constat] = constats;
  assert.equal(constat.code, 'C104');
  assert.deepEqual(constat.variants, ['a', 'b']);
  assert.deepEqual(constat.layers, ['a-label', 'b-label']);
  assert.equal(constat.gardable, true);
  assert.deepEqual(constat.question?.candidats.map(({ cle }) => cle), [REPONSE_MODIFIABLE, REPONSE_FIXE]);
  const phrase = phraseDeConstat(constat, { composant: 'Alert', variants: [{ id: 'a', nom: 'Type=a' }, { id: 'b', nom: 'Type=b' }], layers: new Map() }, [constat]);
  assert.equal(aplatirLesMorceaux(phrase!.quoi), 'Le texte label (« Titre ») n’a pas de propriété de texte.');
  assert.equal(aplatirLesMorceaux(phrase!.consequence!), 'Il ne sera pas modifiable.');
  assert.equal(aplatirLesMorceaux(phrase!.geste!), 'Dites si ce texte peut changer');
});

test('un calque relié à une propriété de texte, masqué, sous un calque masqué ou à la lecture refusée ne donne aucun constat', () => {
  assert.deepEqual(controlerLesTextesSansPropriete(deuxVariants({ references: { characters: 'label#1:0' } })), []);
  assert.deepEqual(controlerLesTextesSansPropriete(deuxVariants({ visible: false })), []);
  const sousMasque = releve([variant('a', [racine('ra'), layer('cadre', 'ra', 'Cadre', 'FRAME', { visible: false }), texte('t', 'cadre', 'label', 'Titre')])]);
  assert.deepEqual(controlerLesTextesSansPropriete(sousMasque), []);
  assert.deepEqual(controlerLesTextesSansPropriete(releve([variant('a', [racine('ra'), texte('t', 'ra', 'label', 'Titre')])], [{ layer: 't', champ: 'componentPropertyReferences', motif: 'refusée' }])), []);
  const sousInstance = releve([variant('a', [racine('ra'), layer('i', 'ra', 'Icon', 'INSTANCE'), texte('t', 'i', 'label', 'Titre')])]);
  assert.deepEqual(controlerLesTextesSansPropriete(sousInstance), []);
});

test('un texte qui diffère d’un variant à l’autre, un relevé borné ou deux homonymes gardent le constat sans question', () => {
  const differents = controlerLesTextesSansPropriete(deuxVariants({}, 'Autre'));
  assert.equal(differents[0].question, undefined);
  assert.equal(differents[0].faits.textesDifferents, 1);
  assert.equal(controlerLesTextesSansPropriete(releve([variant('a', [racine('ra'), texte('t', 'ra', 'label', 'Titre')])], [], ['z']))[0].question, undefined);
  const homonymes = controlerLesTextesSansPropriete(releve([variant('a', [racine('ra'), texte('t1', 'ra', 'label', 'Titre'), texte('t2', 'ra', 'label', 'Titre')])]));
  assert.equal(homonymes[0].question, undefined);
  assert.equal(homonymes[0].faits.homonymes, 1);
});

/** Une instance de Button posée dans chaque variant, avec les textes que l'hôte y écrit. */
const instance = (id: string, parent: string, exposee: boolean | undefined, valeur: string, over: Partial<LayerLu> = {}) => layer(id, parent, 'close', 'INSTANCE', {
  instanceDe: { cle: 'k-btn', nom: 'Button', distante: false, pilotee: null, ...(exposee === undefined ? {} : { exposee }), ...(exposee === false ? { textesPoses: [{ propriete: 'Label#9:0', valeur }] } : {}) }, ...over,
});

test('un texte écrit dans une instance non exposée donne une carte qui dit d’exposer l’instance, sans question ni correction', () => {
  const lu = releve([variant('a', [racine('ra'), instance('ia', 'ra', false, 'Fermer')]), variant('b', [racine('rb'), instance('ib', 'rb', false, 'Annuler')])]);
  const constats = controlerLesTextesSansPropriete(lu);
  assert.equal(constats.length, 1);
  const [constat] = constats;
  assert.equal(constat.id, 'C104:Alert:close:Label#9:0');
  assert.equal(constat.type, 'verifier');
  assert.equal(constat.gardable, true);
  assert.equal(constat.question, undefined);
  assert.deepEqual([constat.variants, constat.layers], [['a', 'b'], ['ia', 'ib']]);
  assert.equal(correctionDuTexteModifiable(constat, lu), null);
  const phrase = phraseDeConstat(constat, { composant: 'Alert', variants: [{ id: 'a', nom: 'Type=a' }, { id: 'b', nom: 'Type=b' }], layers: new Map() }, [constat]);
  assert.equal(aplatirLesMorceaux(phrase!.quoi), 'L’instance close écrit « Fermer » dans la propriété `Label`.');
  assert.equal(aplatirLesMorceaux(phrase!.consequence!), 'L’instance n’est pas exposée, donc ce texte ne sera pas modifiable.');
  assert.equal(aplatirLesMorceaux(phrase!.geste!), 'Exposez l’instance dans Figma si ce texte doit être modifiable');
});

test('le relevé lit les textes que l’hôte écrit dans une instance non exposée, montrés et différents du défaut', async () => {
  const lire = async (options: { exposee?: boolean; valeur?: string; visible?: boolean; propriete?: boolean } = {}) => {
    const a = atelierDeCalques();
    const definitions = options.propriete === false ? {} : { 'Label#9:0': { type: 'TEXT', defaultValue: 'Label' } };
    const maitre = a.calque('btn', 'COMPONENT', { name: 'Button', key: 'k-btn', remote: false, componentPropertyDefinitions: definitions });
    let lectures = 0;
    const posee = a.calque('i', 'INSTANCE', {
      name: 'close', isExposedInstance: options.exposee ?? false, overrides: [], getMainComponentAsync: async () => maitre,
      get componentProperties() { lectures += 1; return { 'Label#9:0': { type: 'TEXT', value: options.valeur ?? 'Fermer' } }; },
    }, [a.calque('i-label', 'TEXT', { name: 'label', visible: options.visible ?? true, characters: options.valeur ?? 'Fermer', componentPropertyReferences: { characters: 'Label#9:0' } })]);
    const issue = await lireLeReleve(a.port(portDeTest([], []).port), a.calque('variant', 'COMPONENT', { name: 'Alert' }, [posee]));
    assert.equal(issue.statut, 'lu');
    if (issue.statut !== 'lu') throw new Error('relevé absent');
    return { lectures, textes: issue.releve.variants[0].layers.find(({ id }) => id === 'i')?.instanceDe?.textesPoses, constats: controlerLesTextesSansPropriete(issue.releve) };
  };
  const ecrit = await lire();
  assert.deepEqual(ecrit.textes, [{ propriete: 'Label#9:0', valeur: 'Fermer' }]);
  assert.deepEqual(ecrit.constats.map(({ id, layers }) => [id, layers]), [['C104:Alert:close:Label#9:0', ['i']]]);
  for (const options of [{ exposee: true }, { valeur: 'Label' }, { visible: false }]) assert.deepEqual((await lire(options)).constats, [], JSON.stringify(options));
  assert.equal((await lire({ propriete: false })).lectures, 0, 'un composant sans propriété de texte ne coûte aucune lecture');
});

/** L'hôte publie le texte d'une instance exposée en prop, et celui d'une instance non exposée en simple exemple : c'est ce que la carte dit. */
test('l’export publie en prop le texte écrit dans une instance exposée, jamais celui d’une instance non exposée', async () => {
  for (const isExposedInstance of [false, true]) {
    const doc = dessinerLaboratoire('contours');
    poserUnCalque(doc, doc.noeuds.find(({ type }) => type === 'PAGE')!.id, { id: 'btn', type: 'COMPONENT', name: '.Button', props: { key: 'k-btn', remote: false, layoutMode: 'HORIZONTAL', componentPropertyDefinitions: { 'Label#9:0': { type: 'TEXT', defaultValue: 'Label' } } } });
    poserUnCalque(doc, 'btn', { id: 'btn-label', type: 'TEXT', name: 'label', props: { characters: 'Label', componentPropertyReferences: { characters: 'Label#9:0' } } });
    for (const variantId of ['v', 'v-bis']) {
      if (!doc.noeuds.some(({ id }) => id === variantId)) continue;
      instancier(doc, { id: `b-${variantId}`, parent: variantId, maitre: 'btn', props: { isExposedInstance } });
      poserUnePropriete(doc, `b-${variantId}`, 'Label#9:0', 'Fermer');
    }
    const { contrat } = await analyserLeDessin(doc);
    assert.equal('label' in contrat.props, isExposedInstance);
    assert.match(JSON.stringify(contrat.samples), /"label":"Fermer"/);
  }
});

test('une instance exposée dans un variant, d’exposition non lue ou masquée ne donne aucune carte de texte', () => {
  assert.deepEqual(controlerLesTextesSansPropriete(releve([variant('a', [racine('ra'), instance('ia', 'ra', false, 'Fermer')]), variant('b', [racine('rb'), instance('ib', 'rb', true, 'Fermer')])])), []);
  assert.deepEqual(controlerLesTextesSansPropriete(releve([variant('a', [racine('ra'), instance('ia', 'ra', undefined, 'Fermer')])])), []);
  assert.deepEqual(controlerLesTextesSansPropriete(releve([variant('a', [racine('ra'), layer('c', 'ra', 'Cadre', 'FRAME', { visible: false }), instance('ia', 'c', false, 'Fermer')])])), []);
});

test('la réponse « modifiable » tire la correction du constat ; un relevé qui a changé n’en tire aucune', () => {
  const lu = deuxVariants();
  const [constat] = controlerLesTextesSansPropriete(lu);
  const correction = correctionDuTexteModifiable(constat, lu);
  assert.equal(correction?.sorte, 'texte-modifiable');
  assert.deepEqual(correction?.cible.layers, ['a-label', 'b-label']);
  assert.equal(correction?.apres.nom, 'label');
  assert.equal(correctionDuTexteModifiable(constat, deuxVariants({ references: { characters: 'label#1:0' } })), null);
  assert.equal(correctionDuTexteModifiable(constat, null), null);
});

test('la carte de la question dit la phrase, offre les deux réponses sans en cocher, porte le geste, sans bouton Retenir', () => {
  const [constat] = controlerLesTextesSansPropriete(deuxVariants());
  const contexte = { composant: 'Alert', variants: [{ id: 'a', nom: 'Type=a' }, { id: 'b', nom: 'Type=b' }], layers: new Map<string, string>() };
  const groupe = regrouperLesCartes([carteDeQuestion(constat, contexte)!], {})[0];
  const sans = carteDeQuestionCommune(groupe, contexte, { selectionnes: [], inactif: false, plusTard: false });
  assert.equal(aplatirLesMorceaux(sans.quoi!), 'Le texte label (« Titre ») n’a pas de propriété de texte.');
  assert.equal(aplatirLesMorceaux(sans.consequence!), 'Il ne sera pas modifiable.');
  assert.equal(aplatirLesMorceaux(sans.geste!), 'Dites si ce texte peut changer');
  const { encart } = sans;
  assert.equal(encart?.forme, 'choix');
  if (encart?.forme !== 'choix') return;
  assert.deepEqual(encart.reponses.map(({ id, texte }) => [id, aplatirLesMorceaux(texte)]), [[REPONSE_MODIFIABLE, 'Ce texte doit être modifiable'], [REPONSE_FIXE, 'Ce texte reste toujours le même']]);
  assert.equal(encart.propose, undefined);
  assert.equal(sans.actions!.some(({ id }) => id === 'lier' || id === 'garder' || id === 'appliquer'), false);
  assert.equal(sans.actions!.some(({ principale }) => principale === true), false);
  assert.ok(sans.actions!.some(({ id }) => id === 'selectionner'));
  const choisie = carteDeQuestionCommune(groupe, contexte, { selectionnes: [], inactif: false, plusTard: false, choisie: REPONSE_FIXE });
  assert.deepEqual(choisie.actions!.filter(({ principale }) => principale === true).map(({ id, libelle }) => [id, libelle]), [['garder', 'Garder tel quel']]);
});

/** Un jeu de variants Alert dont chaque variant porte un texte `label`, sur le double qui écrit : la propriété et les liaisons entrent dans le journal. */
function jeuDAlert(options: { proprietes?: Record<string, unknown>; refuserLaLiaison?: string; texteDeB?: string } = {}) {
  const a = atelierDEcriture();
  const definitions: Record<string, unknown> = { ...options.proprietes };
  let compte = 0;
  const jeu = a.layer('jeu', 'COMPONENT_SET', {
    name: 'Alert', remote: false, componentPropertyDefinitions: definitions,
    addComponentProperty(nom: string, type: string, defaut: string): string {
      compte += 1;
      const cle = `${nom}#9:${compte}`;
      a.journal.push(`propriete:${cle}:${type}:${defaut}`);
      definitions[cle] = { type, defaultValue: defaut };
      return cle;
    },
    deleteComponentProperty(cle: string): void {
      a.journal.push(`retirer:${cle}`);
      delete definitions[cle];
    },
  });
  const textes = ['v', 'v-bis'].map((variantId) => {
    const hote = a.layer(variantId, 'COMPONENT', { name: `Type=${variantId}`, remote: false }, jeu);
    let references: Record<string, string> | null = {};
    const calque = a.layer(`${variantId}-label`, 'TEXT', { name: 'label', remote: false, characters: variantId === 'v-bis' ? options.texteDeB ?? 'Titre' : 'Titre' }, hote);
    // L'écriture des références entre dans le journal : le double d'un layer copie ses champs, il faut définir l'accesseur ensuite.
    Object.defineProperty(calque, 'componentPropertyReferences', {
      enumerable: true,
      get: () => references,
      set: (suivantes: Record<string, string> | null) => {
        if (options.refuserLaLiaison === variantId) throw new Error('Figma refuse');
        a.journal.push(`lier:${variantId}-label:${JSON.stringify(suivantes)}`);
        references = suivantes;
      },
    });
    return calque;
  });
  (jeu as { defaultVariant?: unknown }).defaultVariant = textes[0].parent;
  const correction = { id: 'C104:Alert:label', sorte: 'texte-modifiable', cible: { layer: 'v-label', layers: ['v-label', 'v-bis-label'] }, avant: null, apres: { nom: 'label' }, aRelire: { avant: null, regle: 'r' } } as never;
  return { a, definitions, textes, correction };
}

test('Appliquer crée la propriété de texte sur le jeu, avec le texte pour défaut, et la relie à chaque calque label', async () => {
  const { a, definitions, textes, correction } = jeuDAlert();
  const resultat = await ecrireLeLot([correction], {}, a.api as unknown as ApiDeLiaisons);
  assert.deepEqual(resultat.ecrites, ['C104:Alert:label']);
  assert.deepEqual(a.journal, ['propriete:label#9:1:TEXT:Titre', 'lier:v-label:{"characters":"label#9:1"}', 'lier:v-bis-label:{"characters":"label#9:1"}', 'commitUndo']);
  assert.deepEqual(definitions['label#9:1'], { type: 'TEXT', defaultValue: 'Titre' });
  assert.ok(textes.every((calque) => (calque.componentPropertyReferences as { characters: string }).characters === 'label#9:1'));
  assert.equal(resumeDuLot(0, [], [], 0, 0, 0, 0, 0, 0, 1), '1 propriété de texte créée');
});

test('l’export du même composant publie la propriété de texte que l’écriture a créée', async () => {
  const doc = dessinerLaboratoire('deux-tailles');
  for (const variantId of ['v', 'v-bis']) poserUnCalque(doc, variantId, { id: `${variantId}-label`, type: 'TEXT', name: 'label', props: { characters: 'Titre', componentPropertyReferences: {} } });
  const nom = (contrat: { props?: Record<string, unknown> }): string[] => Object.keys(contrat.props ?? {});
  const { contrat: avant } = await analyserLeDessin(doc);
  assert.equal(nom(avant).includes('label'), false);

  const { a, definitions, correction } = jeuDAlert();
  const resultat = await ecrireLeLot([correction], {}, a.api as unknown as ApiDeLiaisons);
  assert.deepEqual(resultat.ecrites, ['C104:Alert:label']);
  // Ce que l'écriture a posé dans le double revient dans le dessin que le moteur exporte.
  const [cle] = Object.keys(definitions);
  doc.noeuds.find((noeud) => noeud.id === 'jeu')!.props.componentPropertyDefinitions[cle] = definitions[cle];
  for (const variantId of ['v', 'v-bis']) doc.noeuds.find((noeud) => noeud.id === `${variantId}-label`)!.props.componentPropertyReferences = { characters: cle };
  const { contrat: apres } = await analyserLeDessin(doc);
  assert.equal(nom(apres).includes('label'), true, JSON.stringify(Object.keys(apres.props ?? {})));
  assert.equal(apres.props.label.type, 'string');
});

test('« Ce texte reste toujours le même » ne tire aucune écriture : la carte se garde sans correction', async () => {
  const lu = deuxVariants();
  const [constat] = controlerLesTextesSansPropriete(lu);
  assert.equal(constat.gardable, true);
  const { a, definitions, textes } = jeuDAlert();
  const resultat = await ecrireLeLot([], {}, a.api as unknown as ApiDeLiaisons);
  assert.deepEqual(resultat.ecrites, []);
  assert.deepEqual(a.journal, []);
  assert.deepEqual(definitions, {});
  assert.ok(textes.every((calque) => Object.keys(calque.componentPropertyReferences as object).length === 0));
});

test('« Ce texte reste toujours le même » range le constat parmi les gardés, dans un fichier UCM comme dans un fichier libre', () => {
  const [constat] = controlerLesTextesSansPropriete(deuxVariants());
  for (const declaration of [texteDeLArchitectureDuFichier(true), texteDeLArchitectureDuFichier(false)]) {
    const a = atelierDEcriture({ declaration });
    const resultat = ignorerUnConstat(a.api as never, constat, 'garde');
    assert.equal(resultat.ecrit, true, declaration);
    assert.deepEqual(resultat.cles, [constat.id]);
  }
});

test('un nom de propriété déjà pris saute la carte sans rien écrire ni suffixer le nom', async () => {
  const { a, definitions, correction } = jeuDAlert({ proprietes: { 'label#1:0': { type: 'TEXT', defaultValue: 'x' } } });
  const resultat = await ecrireLeLot([correction], {}, a.api as unknown as ApiDeLiaisons);
  assert.deepEqual(resultat.ecrites, []);
  assert.deepEqual(resultat.sautees, [{ id: 'C104:Alert:label', motif: 'propriete-existante' }]);
  assert.deepEqual(a.journal, []);
  assert.deepEqual(Object.keys(definitions), ['label#1:0']);
  assert.equal(resumeDuLot(0, [], resultat.sautees), 'Aucune correction écrite. 1 correction sautée : 1 car une propriété du composant porte déjà ce nom.');
});

test('un texte qui diffère d’un variant à l’autre saute la correction : relier le texte à la propriété effacerait l’un des deux', async () => {
  const { a, correction } = jeuDAlert({ texteDeB: 'Autre' });
  const resultat = await ecrireLeLot([correction], {}, a.api as unknown as ApiDeLiaisons);
  assert.deepEqual(resultat.sautees, [{ id: 'C104:Alert:label', motif: 'fait-faux' }]);
  assert.deepEqual(a.journal, []);
});

test('une liaison que Figma refuse retire la propriété créée et saute la carte', async () => {
  const { a, definitions, correction } = jeuDAlert({ refuserLaLiaison: 'v-bis' });
  const resultat = await ecrireLeLot([correction], {}, a.api as unknown as ApiDeLiaisons);
  assert.deepEqual(resultat.sautees, [{ id: 'C104:Alert:label', motif: 'erreur' }]);
  assert.deepEqual(definitions, {});
  assert.ok(a.journal.includes('retirer:label#9:1'));
});

test('un calque TEXT « close:Label#9:0 » et une instance « close » écrivant Label#9:0 gardent deux identifiants distincts', () => {
  const lu = releve([variant('a', [
    layer('ra', null, 'Root', 'FRAME', { autoLayout: true }),
    layer('t', 'ra', 'close:Label#9:0', 'TEXT', { texte: { style: null, plages: [], contenu: 'X' } }),
    layer('i', 'ra', 'close', 'INSTANCE', { instanceDe: { cle: 'k-btn', nom: 'Button', distante: false, pilotee: null, exposee: false, textesPoses: [{ propriete: 'Label#9:0', valeur: 'Fermer' }] } }),
  ])]);
  const constats = controlerLesTextesSansPropriete(lu);
  assert.equal(constats.length, 2);
  assert.deepEqual(constats.map(({ layers }) => layers).sort(), [['i'], ['t']]);
  assert.equal(new Set(constats.map(({ id }) => id)).size, 2, constats.map(({ id }) => id).join(' | '));
});

test('des textes qui ne diffèrent qu’au caractère 201 retirent la question, comme l’écriture les refuserait', async () => {
  const a = atelierDeCalques();
  const variants = ['a'.repeat(200) + 'X', 'a'.repeat(200) + 'Y'].map((characters, i) => a.calque(`variant-${i}`, 'COMPONENT', { name: `Etat=${i}`, variantProperties: { Etat: String(i) } }, [
    a.calque(`texte-${i}`, 'TEXT', { name: 'Description', characters, componentPropertyReferences: {}, visible: true }),
  ]));
  const jeu = a.calque('jeu', 'COMPONENT_SET', { name: 'Notice', key: 'notice', componentPropertyDefinitions: {} }, variants);
  const issue = await lireLeReleve(a.port(portDeTest([], []).port), jeu);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  assert.equal(lectureComplete(issue.releve), true);
  const [constat] = controlerLesTextesSansPropriete(issue.releve);
  assert.deepEqual({ type: constat.type, question: constat.question, textesDifferents: constat.faits.textesDifferents, citation: String(constat.faits.texte).length },
    { type: 'verifier', question: undefined, textesDifferents: 1, citation: 200 });
});

test('un calque texte nommé comme l’identifiant d’une instance garde trois constats aux identifiants distincts', () => {
  const lu = releve([variant('a', [
    racine('ra'), texte('t1', 'ra', 'close:Label#9:0', 'Un'), texte('t2', 'ra', 'close:Label#9:0:instance', 'Deux'), instance('ia', 'ra', false, 'Fermer'),
  ])]);
  const ids = controlerLesTextesSansPropriete(lu).map(({ id }) => id);
  assert.equal(ids.length, 3);
  assert.equal(new Set(ids).size, 3, JSON.stringify(ids));
});

test('une instance exposée d’un autre composant dans un second variant ne tait pas le texte Fermer de Button non exposé', async () => {
  const a = atelierDeCalques();
  const bouton = a.calque('bouton', 'COMPONENT', { name: 'Button', key: 'button', remote: false, componentPropertyDefinitions: { 'Label#9:0': { type: 'TEXT', defaultValue: 'Label' } } });
  const icone = a.calque('icone', 'COMPONENT', { name: 'Icon', key: 'icon', remote: false, componentPropertyDefinitions: { 'Tooltip#8:0': { type: 'TEXT', defaultValue: 'Aide' } } });
  const posee = a.calque('posee', 'INSTANCE', { name: 'close', isExposedInstance: false, overrides: [], getMainComponentAsync: async () => bouton, componentProperties: { 'Label#9:0': { type: 'TEXT', value: 'Fermer' } } }, [
    a.calque('posee-texte', 'TEXT', { name: 'label', visible: true, characters: 'Fermer', componentPropertyReferences: { characters: 'Label#9:0' } }),
  ]);
  const autre = a.calque('autre', 'INSTANCE', { name: 'close', isExposedInstance: true, overrides: [], getMainComponentAsync: async () => icone, componentProperties: { 'Tooltip#8:0': { type: 'TEXT', value: 'Aide' } } }, [
    a.calque('autre-texte', 'TEXT', { name: 'tooltip', visible: true, characters: 'Aide', componentPropertyReferences: { characters: 'Tooltip#8:0' } }),
  ]);
  const variants = [
    a.calque('v', 'COMPONENT', { name: 'Type=a', variantProperties: { Type: 'a' } }, [posee]),
    a.calque('v-bis', 'COMPONENT', { name: 'Type=b', variantProperties: { Type: 'b' } }, [autre]),
  ];
  const jeu = a.calque('jeu', 'COMPONENT_SET', { name: 'Alert', key: 'alert', componentPropertyDefinitions: {} }, variants);
  const lu = await lireLeReleve(a.port(portDeTest([], []).port), jeu);
  assert.equal(lu.statut, 'lu');
  if (lu.statut !== 'lu') return;

  // L'Exporter ne publie pas Label : seul Tooltip l'est.
  const doc = dessinerLaboratoire('deux-tailles');
  const page = doc.noeuds.find(n => n.type === 'PAGE')!.id;
  poserUnCalque(doc, page, { id: 'bouton', type: 'COMPONENT', name: '.Button', props: { key: 'button', remote: false, layoutMode: 'HORIZONTAL', componentPropertyDefinitions: { 'Label#9:0': { type: 'TEXT', defaultValue: 'Label' } } } });
  poserUnCalque(doc, 'bouton', { id: 'bouton-texte', type: 'TEXT', name: 'label', props: { characters: 'Label', componentPropertyReferences: { characters: 'Label#9:0' } } });
  poserUnCalque(doc, page, { id: 'icone', type: 'COMPONENT', name: '.Icon', props: { key: 'icon', remote: false, layoutMode: 'HORIZONTAL', componentPropertyDefinitions: { 'Tooltip#8:0': { type: 'TEXT', defaultValue: 'Aide' } } } });
  poserUnCalque(doc, 'icone', { id: 'icone-texte', type: 'TEXT', name: 'tooltip', props: { characters: 'Aide', componentPropertyReferences: { characters: 'Tooltip#8:0' } } });
  instancier(doc, { id: 'posee', parent: 'v', maitre: 'bouton', props: { isExposedInstance: false } });
  poserUnePropriete(doc, 'posee', 'Label#9:0', 'Fermer');
  instancier(doc, { id: 'autre', parent: 'v-bis', maitre: 'icone', props: { isExposedInstance: true } });
  doc.noeuds.find(n => n.id === 'posee')!.name = 'close';
  doc.noeuds.find(n => n.id === 'autre')!.name = 'close';
  const { contrat } = await analyserLeDessin(doc);
  assert.equal('label' in contrat.props, false, 'le contrat ne publie pas label');

  const ids = controlerLesTextesSansPropriete(lu.releve).map((c) => c.id);
  assert.deepEqual(ids, ['C104:Alert:close:Label#9:0']);
});
