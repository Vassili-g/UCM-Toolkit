/**
 * 8.3 (F20, P-a de P31) : le relevé garde, sur le layer d'une instance de dépendance ou de pièce, les emplacements où l'hôte a changé la
 * peinture d'un calque, avec la peinture attendue du maître du composant placé. Un glyphe échangé se compare au maître de son nouveau
 * composant. Le jugement est celui du kit (`constatsDesCouleursDInstance`).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { constatsDesCouleursDInstance, couvertureDesEmplacements, type NonLuSousInstance, type CatalogueDeReference, type Constat as ConstatDuKit, type EmplacementInventorie, type LayerLu, type ReleveDeComposant, type VariantLu } from '@ucm-kit/core/controles';
import { creerMemoireDeChamps } from 'ucm-plugin-socle/src/composant/analyse/inventaires';
import { calqueDe, idDeCopie } from '../../plugin-socle/tests/generateur/capacites';
import { dessinerLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import type { Constat } from '../src/messages/commun';
import type { NoeudLu } from '../src/consommateurs';
import { carteDAFaire, type ContexteDAFaire } from '../src/ui/ignores/modele';
import { analyserDocument } from './generateur/analyserDocument';
import { lireLeReleve } from '../src/releveDuComposant';
import { atelierDeCalques, atelierDEcriture, collectionFigma, portDeTest, variableFigma } from './figmaDeTest';
import { ecrireLeLot, type ApiDeLiaisons } from '../src/ecriture/liaisons';
import { cartesDeCorrections } from '../src/ui/corrections/modele';
import { PAIRES_PAR_INSTANCE, PAIRES_PAR_RELEVE, peinturesDeLInstance, type LecteurDePeintures } from '../src/peinturesDesInstances';
import { statutDe } from './outils/statutDeCarte';

const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });
const boite = { x: 0, y: 0, width: 24, height: 24 };
const lie = (variable: string) => [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, boundVariables: { color: alias(variable) } }];
const GRIS = { type: 'SOLID', color: { r: 0.5, g: 0.5, b: 0.5 } };
const enDur = () => [{ ...GRIS }];

function lecteurDirect(): LecteurDePeintures {
  return {
    cooperation: { cederSiBesoin: async () => {} } as LecteurDePeintures['cooperation'],
    lire: (noeud, champ) => Reflect.get(noeud, champ), pairesRestantes: 100,
    maitre: async (noeud) => {
      const maitre = await (Reflect.get(noeud, 'getMainComponentAsync')?.() ?? null);
      return maitre ? { natif: maitre } : { motif: 'maître absent' };
    },
    enfants: (noeud) => Reflect.get(noeud, 'children') ?? [],
    peinturesDuCalque: async (noeud) => ({
      fills: ((Reflect.get(noeud, 'fills') as any[]) ?? []).map((p: any, indice: number) => ({
        peinture: { champ: 'fills', indice, type: p.type, visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { ...p.color, a: 1 } }, liaison: null,
      })), strokes: [],
    }),
  };
}

test('lecture directe, une peinture surchargée garde le calque et la peinture du maître', async () => {
  const d = dessin();
  const maitre = d.composant('maitre', 'Signe', enDur());
  const instance = d.instance('pose', maitre, [d.trace('trace-pose', [{ ...GRIS, color: { r: 1, g: 0, b: 0 } }])]);
  const manquees: any[] = [];
  const peintures = await peinturesDeLInstance('pose', instance, maitre, lecteurDirect(), manquees);
  assert.equal(peintures.length, 1);
  assert.equal(peintures[0].calque.id, 'trace-pose');
  assert.equal(peintures[0].posee.peinture.couleur?.r, 1);
  assert.equal(peintures[0].attendue?.peinture.couleur?.r, 0.5);
  assert.deepEqual(manquees, []);
});

test('lecture directe, une pièce imbriquée masquée ne produit aucune peinture', async () => {
  const d = dessin();
  const maitre = d.composant('maitre', 'Signe', enDur());
  const interieur = d.instance('interieur', maitre, [d.trace('trace-pose', [{ ...GRIS, color: { r: 1, g: 0, b: 0 } }])], { visible: false });
  const attendu = d.piece(d.instance('modele', maitre, [d.trace('trace-modele', enDur())]));
  const pose = d.instance('pose', attendu, [interieur]);
  assert.deepEqual(await peinturesDeLInstance('pose', pose, attendu, lecteurDirect(), []), []);
});

test('lecture directe, un maître imbriqué absent laisse une lecture manquée', async () => {
  const d = dessin();
  const maitre = d.composant('maitre', 'Signe', enDur());
  const attendu = d.piece(d.instance('modele', maitre, [d.trace('trace-modele', enDur())]));
  const detachee = d.atelier.calque('detachee', 'INSTANCE', { getMainComponentAsync: async () => null }, [d.trace('trace-pose', enDur())]);
  const pose = d.instance('pose', attendu, [detachee]);
  const manquees: any[] = [];
  assert.deepEqual(await peinturesDeLInstance('pose', pose, attendu, lecteurDirect(), manquees), []);
  assert.deepEqual(manquees, [{ layer: 'detachee', champ: 'instanceDe', motif: 'maître absent' }]);
});

test('lecture directe, un budget épuisé retire aussi les peintures déjà comparées', async () => {
  const d = dessin();
  const maitre = d.composant('maitre', 'Signe', enDur());
  const pose = d.instance('pose', maitre, [d.trace('trace-pose', [{ ...GRIS, color: { r: 1, g: 0, b: 0 } }])], { fills: enDur() });
  const lecteur = lecteurDirect();
  lecteur.pairesRestantes = 1;
  const manquees: any[] = [];
  assert.deepEqual(await peinturesDeLInstance('pose', pose, maitre, lecteur, manquees), []);
  assert.equal(manquees.length, 1);
});

test('lecture directe, avec l’option, une icône qui garde la couleur du maître garde l’emplacement marqué inchangé', async () => {
  const d = dessin();
  const maitre = d.composant('maitre', 'Icon', lie('icon-token'));
  const pose = d.instance('pose', maitre, [d.trace('trace-pose', lie('icon-token'))]);
  const emplacements = await peinturesDeLInstance('pose', pose, maitre, lecteurDirect(), [], { garderInchangees: true });
  assert.deepEqual(emplacements.map(({ calque, inchangee }) => [calque.id, inchangee]), [['trace-pose', true]]);
});

test('lecture directe, sans l’option, la même instance ne garde aucun emplacement', async () => {
  const d = dessin();
  const maitre = d.composant('maitre', 'Icon', lie('icon-token'));
  const pose = d.instance('pose', maitre, [d.trace('trace-pose', lie('icon-token'))]);
  assert.deepEqual(await peinturesDeLInstance('pose', pose, maitre, lecteurDirect(), []), []);
});

test('lecture directe, l’option ne change pas le nombre de paires consommées', async () => {
  const d = dessin();
  const maitre = d.composant('maitre', 'Icon', lie('icon-token'));
  const pose = d.instance('pose', maitre, [d.trace('trace-pose', lie('icon-token'))]);
  const sans = lecteurDirect();
  const avec = lecteurDirect();
  await peinturesDeLInstance('pose', pose, maitre, sans, []);
  await peinturesDeLInstance('pose', pose, maitre, avec, [], { garderInchangees: true });
  assert.equal(avec.pairesRestantes, sans.pairesRestantes);
  assert.ok(avec.pairesRestantes < 100);
});

function dessin(options: { reglesDeIcone?: boolean } = {}) {
  const atelier = atelierDeCalques({ recherches: true });
  const couleur = { r: 0, g: 0, b: 0, a: 1 };
  const variables = portDeTest([collectionFigma('c', 'components', ['Valeur'], ['etoile-token', 'lune-token', 'icon-token', 'hote-token', 'fg-token'])], [
    variableFigma('etoile-token', 'c', 'Etoile/color/icon', 'COLOR', { 'c:Valeur': couleur }),
    variableFigma('lune-token', 'c', 'Lune/color/icon', 'COLOR', { 'c:Valeur': couleur }),
    variableFigma('icon-token', 'c', 'Icon/color/icon', 'COLOR', { 'c:Valeur': couleur }),
    variableFigma('hote-token', 'c', 'Hote/color/signe', 'COLOR', { 'c:Valeur': couleur }),
    variableFigma('fg-token', 'c', 'Pastille/color/foreground', 'COLOR', { 'c:Valeur': couleur }),
  ]);
  const port = atelier.port(variables.port);
  const trace = (id: string, fills: unknown, champs: Record<string, unknown> = {}) => atelier.calque(id, 'VECTOR', { name: 'Trace', fills, absoluteBoundingBox: boite, ...champs });
  const composant = (id: string, nom: string, fills: unknown) => atelier.calque(id, 'COMPONENT', { name: nom, key: `cle-${id}`, remote: false, absoluteBoundingBox: boite }, [trace(`${id}-trace`, fills)]);
  const instance = (id: string, maitre: NoeudLu, enfants: NoeudLu[] = [], champs: Record<string, unknown> = {}) =>
    atelier.calque(id, 'INSTANCE', { name: id, overrides: [], absoluteBoundingBox: boite, getMainComponentAsync: async () => maitre, ...champs }, enfants);
  const piece = (signe: NoeudLu) => atelier.calque('cellule', 'COMPONENT', { name: '.Cellule', key: 'cle-cellule', absoluteBoundingBox: boite }, [signe]);
  const hote = (enfants: NoeudLu[], nom = 'Hote') => atelier.calque('hote', 'COMPONENT_SET', { name: nom, key: 'cle-hote' }, [
    atelier.calque('hote-0', 'COMPONENT', { name: 'State=Default', absoluteBoundingBox: boite }, enfants),
  ]);
  const relever = async (jeu: NoeudLu): Promise<ReleveDeComposant> => {
    const issue = await lireLeReleve(port, jeu, { champs: creerMemoireDeChamps(), reglesTrouvees: (maitre) => options.reglesDeIcone === false ? false : ['Icon', 'Etoile', 'Lune', 'Pastille'].includes(maitre.name) });
    assert.equal(issue.statut, 'lu');
    if (issue.statut !== 'lu') throw new Error('relevé attendu');
    return issue.releve;
  };
  return { atelier, trace, composant, instance, piece, hote, relever };
}

const layerDe = (releve: ReleveDeComposant, dans: 'hote' | 'piece', id: string): LayerLu => {
  const variants = dans === 'hote' ? releve.variants : releve.wrappers?.[0].variants ?? [];
  const layer = variants.flatMap((variant) => variant.layers ?? []).find((candidat) => candidat.id === id);
  assert.ok(layer, `le layer ${id} est relevé`);
  return layer;
};

test('T83-1 une icône dont la liaison a sauté dans une pièce garde l’emplacement, avec la liaison du maître', async () => {
  const d = dessin();
  const icone = d.composant('icon-main', 'Icon', lie('icon-token'));
  const signe = d.instance('signe', icone, [d.trace('trace-signe', enDur())]);
  const poseH = d.instance('pose', d.piece(signe), [d.instance('signe-h', icone, [d.trace('trace-h', enDur())])]);
  const releve = await d.relever(d.hote([poseH]));
  const emplacements = layerDe(releve, 'piece', 'signe').peinturesDInstance ?? [];
  assert.equal(emplacements.length, 1);
  assert.deepEqual(emplacements[0].calque, { id: 'trace-signe', nom: 'Trace', type: 'VECTOR' });
  assert.deepEqual([emplacements[0].champ, emplacements[0].indice], ['fills', 0]);
  assert.equal(emplacements[0].posee.liaison, null);
  assert.equal(emplacements[0].attendue?.liaison?.variable.id, 'icon-token');
  // L'hôte garde la couleur en dur que le maître de la pièce a posée : le tracé de l'icône garde son emplacement inchangé, que C92 juge (P41, décision 8).
  assert.deepEqual(layerDe(releve, 'hote', 'pose').peinturesDInstance?.map(({ calque, inchangee }) => [calque.id, inchangee]), [['trace-h', true]]);
  const constats = constatsDesCouleursDInstance(releve, 'components');
  assert.deepEqual(constats.map(({ code, layers, faits }) => [code, layers, faits.piece, faits.calque, faits.origine]), [['C92', ['pose'], undefined, 'Trace', 'en-dur'], ['C88', ['signe'], '.Cellule', 'Trace', 'en-dur']]);
});

test('T83-2 un glyphe échangé sans repeint garde la couleur de son nouveau maître : aucun emplacement', async () => {
  const d = dessin();
  const etoile = d.composant('etoile-main', 'Etoile', lie('etoile-token'));
  const lune = d.composant('lune-main', 'Lune', lie('lune-token'));
  const signe = d.instance('signe', etoile, [d.trace('trace-signe', lie('etoile-token'))]);
  const poseH = d.instance('pose', d.piece(signe), [d.instance('signe-h', lune, [d.trace('trace-h', lie('lune-token'))])]);
  const releve = await d.relever(d.hote([poseH]));
  assert.equal(layerDe(releve, 'hote', 'pose').peinturesDInstance, undefined);
  assert.equal(layerDe(releve, 'piece', 'signe').peinturesDInstance, undefined);
  assert.deepEqual(constatsDesCouleursDInstance(releve, 'components'), []);
});

test('T83-3 le glyphe échangé puis repeint en dur se juge contre son nouveau maître, jamais contre l’ancien', async () => {
  const d = dessin();
  const etoile = d.composant('etoile-main', 'Etoile', lie('etoile-token'));
  const lune = d.composant('lune-main', 'Lune', lie('lune-token'));
  const signe = d.instance('signe', etoile, [d.trace('trace-signe', lie('etoile-token'))]);
  const poseH = d.instance('pose', d.piece(signe), [d.instance('signe-h', lune, [d.trace('trace-h', enDur())])]);
  const releve = await d.relever(d.hote([poseH]));
  const emplacements = layerDe(releve, 'hote', 'pose').peinturesDInstance ?? [];
  assert.equal(emplacements.length, 1);
  assert.equal(emplacements[0].calque.id, 'trace-h');
  assert.equal(emplacements[0].attendue?.liaison?.variable.id, 'lune-token');
  assert.deepEqual(constatsDesCouleursDInstance(releve, 'components').map(({ layers, faits }) => [layers, faits.piece, faits.hote]), [[['pose'], undefined, 'Hote']]);
});

test('T83-4 une dépendance posée dans l’hôte reçoit le même emplacement, sur son layer', async () => {
  const d = dessin();
  const icone = d.composant('icon-main', 'Icon', lie('icon-token'));
  const releve = await d.relever(d.hote([d.instance('signe-h', icone, [d.trace('trace-h', enDur())])]));
  assert.deepEqual(layerDe(releve, 'hote', 'signe-h').peinturesDInstance?.map(({ calque }) => calque.id), ['trace-h']);
  assert.deepEqual(constatsDesCouleursDInstance(releve, 'components').map(({ variants, layers }) => [variants, layers]), [[['hote-0'], ['signe-h']]]);
});

test('T83-4b une instance qui n’est ni une pièce ni une dépendance n’est pas comparée', async () => {
  const d = dessin({ reglesDeIcone: false });
  const icone = d.composant('icon-main', 'Icon', lie('icon-token'));
  const releve = await d.relever(d.hote([d.instance('signe-h', icone, [d.trace('trace-h', enDur())])]));
  assert.equal(layerDe(releve, 'hote', 'signe-h').sorte, 'detail');
  assert.equal(layerDe(releve, 'hote', 'signe-h').peinturesDInstance, undefined);
});

test('T83-5 fills et strokes, deux indices et le calque racine de l’instance gardent leurs emplacements', async () => {
  const d = dessin();
  const maitre = d.atelier.calque('icon-main', 'COMPONENT', { name: 'Icon', key: 'cle-icon', absoluteBoundingBox: boite, fills: lie('icon-token'), strokes: lie('icon-token') }, [
    d.trace('icon-trace', [...lie('icon-token'), ...lie('icon-token')]),
  ]);
  const signe = d.instance('signe-h', maitre, [d.trace('trace-h', [...lie('icon-token'), ...enDur()])], { fills: enDur(), strokes: lie('icon-token') });
  const releve = await d.relever(d.hote([signe]));
  const emplacements = (layerDe(releve, 'hote', 'signe-h').peinturesDInstance ?? []).filter(({ inchangee }) => !inchangee);
  assert.deepEqual(emplacements.map(({ calque, champ, indice }) => [calque.id, champ, indice]), [['signe-h', 'fills', 0], ['trace-h', 'fills', 1]]);
});

test('T83-6 une peinture que le maître tient avec la même liaison, ou libre de même couleur, ne donne aucun emplacement', async () => {
  const d = dessin();
  const libre = d.composant('libre-main', 'Icon', enDur());
  const lie1 = d.composant('lie-main', 'Etoile', lie('icon-token'));
  const releve = await d.relever(d.hote([
    d.instance('libre-h', libre, [d.trace('libre-trace', enDur())]), d.instance('lie-h', lie1, [d.trace('lie-trace', lie('icon-token'))]),
  ]));
  const changes = (id: string) => (layerDe(releve, 'hote', id).peinturesDInstance ?? []).filter(({ inchangee }) => !inchangee);
  assert.deepEqual(changes('libre-h'), []);
  assert.deepEqual(changes('lie-h'), []);
});

test('T83-7 une peinture illisible ou des enfants en nombre différent ne fabriquent aucun emplacement, la lecture est consignée', async () => {
  const d = dessin();
  const icone = d.composant('icon-main', 'Icon', lie('icon-token'));
  const refus = d.instance('refus-h', icone, [d.atelier.calque('trace-refus', 'VECTOR', { name: 'Trace', absoluteBoundingBox: boite, get fills() { throw new Error('remplissage refusé'); } })]);
  const autreNombre = d.instance('autre-h', icone, [d.trace('trace-a', enDur()), d.trace('trace-b', enDur())]);
  const releve = await d.relever(d.hote([refus, autreNombre]));
  assert.equal(layerDe(releve, 'hote', 'refus-h').peinturesDInstance, undefined);
  assert.equal(layerDe(releve, 'hote', 'autre-h').peinturesDInstance, undefined);
  assert.ok(releve.lecture.manquees.some(({ layer, champ }) => layer === 'trace-refus' && champ === 'fills'));
});

test('T83-8 un calque masqué de l’instance n’est pas comparé', async () => {
  const d = dessin();
  const icone = d.composant('icon-main', 'Icon', lie('icon-token'));
  const releve = await d.relever(d.hote([d.instance('signe-h', icone, [d.trace('trace-h', enDur(), { visible: false })])]));
  assert.equal(layerDe(releve, 'hote', 'signe-h').peinturesDInstance, undefined);
});

test('T83-9 une liaison posée au token de l’hôte reste un emplacement relevé, que le kit juge sans constat', async () => {
  const d = dessin();
  const icone = d.composant('icon-main', 'Icon', lie('icon-token'));
  const releve = await d.relever(d.hote([d.instance('signe-h', icone, [d.trace('trace-h', lie('hote-token'))])]));
  assert.equal(layerDe(releve, 'hote', 'signe-h').peinturesDInstance?.length, 1);
  assert.deepEqual(constatsDesCouleursDInstance(releve, 'components'), []);
});

/**
 * P22 12.15 : `Pastille`, une dépendance de l'hôte `Hote`, pose un glyphe `Etoile` dont le tracé est lié à son token (`Pastille/color/foreground`). L'hôte
 * y pose la dépendance avec le glyphe par défaut ou échangé contre `Lune`, dont le maître est lié à un autre token, puis peint le tracé.
 */
function pastilleAuGlypheEchange(d: ReturnType<typeof dessin>, glypheEchange: boolean, tracePose: unknown) {
  const etoile = d.composant('etoile-main', 'Etoile', lie('etoile-token'));
  const lune = d.composant('lune-main', 'Lune', lie('lune-token'));
  const maitre = d.atelier.calque('pastille-main', 'COMPONENT', { name: 'Pastille', key: 'cle-pastille', absoluteBoundingBox: boite }, [
    d.instance('signe-m', etoile, [d.trace('trace-m', lie('fg-token'))]),
  ]);
  const pose = d.instance('pose', maitre, [d.instance('signe-p', glypheEchange ? lune : etoile, [d.trace('trace-p', tracePose)])]);
  return d.hote([pose], 'Hote');
}

test('12.15 un glyphe échangé dans une dépendance garde le token que la dépendance pose à cet emplacement : aucun emplacement changé, aucun C88', async () => {
  const d = dessin();
  const releve = await d.relever(pastilleAuGlypheEchange(d, true, lie('fg-token')));
  assert.equal(layerDe(releve, 'hote', 'pose').sorte, 'dependance');
  assert.deepEqual((layerDe(releve, 'hote', 'pose').peinturesDInstance ?? []).filter(({ inchangee }) => !inchangee), []);
  assert.deepEqual(constatsDesCouleursDInstance(releve, 'components'), []);
});

test('12.15 un glyphe échangé dont le tracé porte un autre token que celui de la dépendance reste un C88', async () => {
  const d = dessin();
  const releve = await d.relever(pastilleAuGlypheEchange(d, true, lie('icon-token')));
  assert.deepEqual(constatsDesCouleursDInstance(releve, 'components').map(({ code, layers, faits }) => [code, layers, faits.token]), [['C88', ['pose'], 'components.icon.color.icon']]);
});

test('12.15 un glyphe échangé peint en dur reste un C88', async () => {
  const d = dessin();
  const releve = await d.relever(pastilleAuGlypheEchange(d, true, enDur()));
  assert.deepEqual(constatsDesCouleursDInstance(releve, 'components').map(({ code, layers, faits }) => [code, layers, faits.origine]), [['C88', ['pose'], 'en-dur']]);
});

test('12.15 un glyphe échangé qui garde le token de son propre maître ne change pas', async () => {
  const d = dessin();
  const releve = await d.relever(pastilleAuGlypheEchange(d, true, lie('lune-token')));
  assert.deepEqual((layerDe(releve, 'hote', 'pose').peinturesDInstance ?? []).filter(({ inchangee }) => !inchangee), []);
  assert.deepEqual(constatsDesCouleursDInstance(releve, 'components'), []);
});

test('12.15 sans échange de glyphe, la comparaison ne change pas : le token de la dépendance est tenu, un autre token est un C88', async () => {
  const garde = dessin();
  const releveGarde = await garde.relever(pastilleAuGlypheEchange(garde, false, lie('fg-token')));
  assert.deepEqual(constatsDesCouleursDInstance(releveGarde, 'components'), []);
  const change = dessin();
  const releveChange = await change.relever(pastilleAuGlypheEchange(change, false, lie('icon-token')));
  assert.deepEqual(constatsDesCouleursDInstance(releveChange, 'components').map(({ code, layers }) => [code, layers]), [['C88', ['pose']]]);
});

test('C92 : une icône posée dans BaliseAction qui garde la liaison de son maître est jugée ; une Pastille qui n’est pas une icône ne l’est pas', async () => {
  const d = dessin();
  const icone = d.composant('icon-main', 'Icon', lie('icon-token'));
  const pastille = d.composant('pastille-main', 'Pastille', lie('icon-token'));
  const releve = await d.relever(d.hote([
    d.instance('icone-h', icone, [d.trace('trace-icone', lie('icon-token'))]), d.instance('pastille-h', pastille, [d.trace('trace-pastille', lie('icon-token'))]),
  ], 'BaliseAction'));
  assert.deepEqual(layerDe(releve, 'hote', 'icone-h').peinturesDInstance?.map(({ calque, inchangee }) => [calque.id, inchangee]), [['trace-icone', true]]);
  assert.equal(layerDe(releve, 'hote', 'pastille-h').peinturesDInstance, undefined);
  assert.deepEqual(constatsDesCouleursDInstance(releve, 'components').map(({ code, layers }) => [code, layers]), [['C92', ['icone-h']]]);
});

test('C92 : un relevé ancien, dont les emplacements n’ont pas `inchangee`, ne rend aucun constat', async () => {
  const d = dessin();
  const icone = d.composant('icon-main', 'Icon', lie('icon-token'));
  const releve = await d.relever(d.hote([d.instance('icone-h', icone, [d.trace('trace-icone', lie('icon-token'))])], 'BaliseAction'));
  const emplacements = layerDe(releve, 'hote', 'icone-h').peinturesDInstance ?? [];
  assert.equal(emplacements.length, 1);
  for (const emplacement of emplacements) delete emplacement.inchangee;
  assert.deepEqual(constatsDesCouleursDInstance(releve, 'components'), []);
});

/** L'analyse complète sur le laboratoire de 5.5 : `.Cellule` pose deux `Signe`, dont l'un a son glyphe échangé sans repeint. */
async function c88DuLaboratoire(avant: (doc: DocumentGenere) => void = () => {}): Promise<ConstatDeTest[]> {
  const doc = dessinerLaboratoire('icones-bouton');
  for (const variable of doc.variables) variable.name = variable.name.replace(/^Laboratoire\//, 'Lanternon/');
  avant(doc);
  const resultat = await analyserDocument(doc);
  assert.equal(resultat.statut, 'complete');
  return (resultat.constats as ConstatDeTest[]).filter(({ code }) => code === 'C88');
}

type ConstatDeTest = { code: string; id: string; type: string; layers: string[]; variants: string[]; faits: Record<string, string | number>; correction?: unknown };

test('T83-10 l’analyse d’une pièce dont le glyphe est échangé sans repeint ne signale aucun C88', async () => {
  assert.deepEqual(await c88DuLaboratoire(), []);
});

test('T83-11 l’analyse relève C88 sur le layer de l’icône dont la liaison a sauté dans la pièce, sans correction', async () => {
  const GRIS_DUR = { type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', color: { r: 0.5, g: 0.5, b: 0.5, a: 1 } };
  const trace = idDeCopie('icone-droite', idDeCopie('glyphe-0', 'etoile-trace'));
  const constats = await c88DuLaboratoire((doc) => { calqueDe(doc, trace).props.fills = [GRIS_DUR]; });
  assert.equal(constats.length, 1);
  const [constat] = constats;
  assert.equal(constat.type, 'corriger');
  assert.equal(constat.correction, undefined);
  assert.deepEqual(constat.layers, ['icone-droite']);
  assert.deepEqual([constat.faits.piece, constat.faits.hote, constat.faits.composant, constat.faits.calque, constat.faits.champ, constat.faits.indice, constat.faits.origine], ['.Cellule', 'Lanternon', 'Signe', 'Tracé', 'fills', 0, 'en-dur']);
});

test('T83-12 la carte de C88 nomme la variante, le layer, l’instance et le composant, puis dit le geste', () => {
  const contexte: ContexteDAFaire = { composant: 'Lanternon', variants: [{ id: 'hote-0', nom: 'State=Default' }], layers: new Map() };
  const faits = { piece: '.Cellule', hote: 'Lanternon', variante: 'Format=Long', instance: 'icone-droite', composant: 'Signe', calque: 'Tracé', champ: 'fills', indice: 0, origine: 'en-dur' };
  const constat = { id: 'C88:x', code: 'C88', type: 'corriger', famille: 'liaisons', variants: [], layers: ['icone-droite'], faits } as Constat;
  const carte = carteDAFaire(constat, contexte);
  assert.equal(carte.phrase, 'Dans le composant interne .Cellule, variante Lanternon Long, le layer Tracé appartient à l’instance icone-droite. Son fill a une couleur qui n’est liée à aucune variable. Cette couleur remplace celle de « Signe ».');
  assert.equal(statutDe(carte), 'Reliez cette couleur à un token de « Lanternon », ou rétablissez celle de « Signe »');
  assert.deepEqual(carte.aSelectionner, ['icone-droite']);
  assert.match(carteDAFaire({ ...constat, faits: { ...faits, piece: undefined, origine: 'autre-composant', token: 'components.autre.color.fond' } } as unknown as Constat, contexte).phrase, /^Dans la variante Lanternon Long, le layer Tracé appartient à l’instance icone-droite\. Son fill est lié à `components.autre.color.fond`, un token d’un autre composant\./);
  assert.match(carteDAFaire({ ...constat, faits: { ...faits, origine: 'hors-composant', token: 'theme.color.primary' } } as Constat, contexte).phrase, /est lié à `theme.color.primary`, qui n’est pas un token de « Lanternon »\./);
});

/**
 * P41, lot 3.6 (décision 8) : les tracés d'icône sous une pièce posée gardent leur peinture inchangée et reçoivent C92. L'hôte `Pastille`
 * pose `.enveloppePastille`, qui pose une icône `Icon` et un texte. Aucun nom du cas d'étude n'entre ici.
 */
const FOREGROUND = 'Pastille/color/foreground';
const CATALOGUE: CatalogueDeReference = {
  version: 1, library: null,
  collections: [{ cle: 'components', nom: 'components', role: 'components', modes: [{ id: 'm', nom: 'Light' }], etat: 'lue' }],
  variables: [['cle-icon-token', 'Icon/color/icon'], ['cle-fg-token', FOREGROUND]].map(([cle, nom]) => ({ cle, nom, collection: 'components', type: 'COLOR' as const, etat: 'presente' as const })),
};

function pastille(d: ReturnType<typeof dessin>, enveloppeNeutre = true) {
  const icone = d.composant('icon-main', 'Icon', lie('icon-token'));
  const texte = (id: string) => d.atelier.calque(id, 'TEXT', { name: 'Label', characters: 'Ok', fills: lie('fg-token'), absoluteBoundingBox: boite });
  const enveloppe = d.atelier.calque('enveloppe', 'COMPONENT', { name: enveloppeNeutre ? '.enveloppePastille' : 'Pastille', key: 'cle-enveloppe', absoluteBoundingBox: boite }, [
    d.instance('signe-m', icone, [d.trace('trace-m', lie('icon-token'))]), texte('libelle-m'),
  ]);
  const pose = d.instance('pose', enveloppe, [d.instance('signe-p', icone, [d.trace('trace-p', lie('icon-token'))]), texte('libelle-p')]);
  return { pose, enveloppe, icone };
}

test('P41 3.6 (1) : une icône dans la pièce posée par l’hôte garde son emplacement inchangé et reçoit C92', async () => {
  const d = dessin();
  const releve = await d.relever(d.hote([pastille(d).pose], 'Pastille'));
  const emplacements = layerDe(releve, 'hote', 'pose').peinturesDInstance ?? [];
  assert.deepEqual(emplacements.map(({ calque, champ, indice, inchangee }) => [calque.id, calque.type, champ, indice, inchangee]), [['trace-p', 'VECTOR', 'fills', 0, true]]);
  const constats = constatsDesCouleursDInstance(releve, 'components');
  // Le maître de la pièce a le même défaut dans son propre variant : son icône directe reçoit C92 comme avant.
  assert.deepEqual(constats.map(({ code, layers, faits }) => [code, layers, faits.instance, faits.calque, faits.origine]), [['C92', ['pose'], 'pose', 'Trace', 'autre-composant'], ['C92', ['signe-m'], 'signe-m', 'Trace', 'autre-composant']]);
});

test('P41 3.6 (2) : un texte inchangé de la même pièce n’est pas gardé, et la comparaison consomme les mêmes paires', async () => {
  const d = dessin();
  const { pose, enveloppe } = pastille(d);
  const lecteur = lecteurDirect();
  const avec = await peinturesDeLInstance('pose', pose, enveloppe, lecteur, [], { imbriques: async (instance) => (instance.id === 'signe-p' ? { icone: 'Icon' } : null) });
  assert.deepEqual(avec.map(({ calque }) => calque.id), ['trace-p']);
  const sans = lecteurDirect();
  assert.deepEqual(await peinturesDeLInstance('pose', pose, enveloppe, sans, []), []);
  assert.equal(lecteur.pairesRestantes, sans.pairesRestantes);
});

test('P41 3.6 (2) : une dépendance qui garde ses couleurs (Pastille posée dans Hote) ne garde pas les tracés inchangés de son icône', async () => {
  const d = dessin();
  const releve = await d.relever(d.hote([pastille(d, false).pose], 'Hote'));
  assert.equal(layerDe(releve, 'hote', 'pose').sorte, 'dependance');
  assert.equal(layerDe(releve, 'hote', 'pose').peinturesDInstance, undefined);
  assert.deepEqual(constatsDesCouleursDInstance(releve, 'components'), []);
});

test('P41 3.6 (3) : une icône posée directement dans le variant rend C92 comme avant', async () => {
  const d = dessin();
  const { icone } = pastille(d);
  const releve = await d.relever(d.hote([d.instance('icone-h', icone, [d.trace('trace-h', lie('icon-token'))])], 'Pastille'));
  assert.deepEqual(layerDe(releve, 'hote', 'icone-h').peinturesDInstance?.map(({ calque, inchangee }) => [calque.id, inchangee]), [['trace-h', true]]);
  assert.deepEqual(constatsDesCouleursDInstance(releve, 'components').map(({ code, layers }) => [code, layers]), [['C92', ['icone-h']]]);
});

test('P31 3.21 (9) : l’inventaire de Préparation est plus large que peinturesDInstance, et C88 comme C92 gardent les attendus de P38', async () => {
  const d = dessin();
  const releve = await d.relever(d.hote([pastille(d).pose], 'Pastille'));
  const pose = layerDe(releve, 'hote', 'pose');
  // Le tracé de l'icône et le texte de la pièce, inchangés : le texte n'est pas une icône, il n'entre que dans l'inventaire.
  assert.deepEqual(pose.inventaireDInstance?.map(({ calque, etat }) => [calque.id, calque.type, etat]).sort(), [['libelle-p', 'TEXT', 'inchangee'], ['trace-p', 'VECTOR', 'inchangee']]);
  assert.deepEqual(pose.peinturesDInstance?.map(({ calque, inchangee }) => [calque.id, inchangee]), [['trace-p', true]]);
  assert.ok(pose.inventaireDInstance?.every((emplacement) => emplacement.inchangee === undefined), 'l’inventaire ne porte jamais `inchangee`, que C92 réserve aux tracés d’icône');
  const sansInventaire: ReleveDeComposant = {
    ...releve,
    variants: releve.variants.map((variant) => ({ ...variant, layers: variant.layers.map(({ inventaireDInstance: _inventaire, ...reste }) => reste) })),
    wrappers: releve.wrappers?.map((piece) => ({ ...piece, variants: piece.variants.map((variant) => ({ ...variant, layers: variant.layers?.map(({ inventaireDInstance: _inventaire, ...reste }) => reste) })) })),
  };
  const attendus = constatsDesCouleursDInstance(sansInventaire, 'components', undefined, CATALOGUE);
  assert.deepEqual(attendus.map(({ code, layers }) => [code, layers]), [['C92', ['pose']], ['C92', ['signe-m']]]);
  assert.deepEqual(constatsDesCouleursDInstance(releve, 'components', undefined, CATALOGUE), attendus);

  // La lecture directe rend le même résultat avec l'inventaire, et consomme les mêmes paires.
  const { pose: posee, enveloppe } = pastille(d);
  const imbriques = async (instance: NoeudLu) => (instance.id === 'signe-p' ? { icone: 'Icon' } : null);
  const sans = lecteurDirect();
  const avec = lecteurDirect();
  const inventaire: EmplacementInventorie[] = [];
  const resultatSans = await peinturesDeLInstance('pose', posee, enveloppe, sans, [], { imbriques });
  const resultatAvec = await peinturesDeLInstance('pose', posee, enveloppe, avec, [], { imbriques, inventaire });
  assert.deepEqual(resultatAvec, resultatSans);
  assert.equal(avec.pairesRestantes, sans.pairesRestantes);
  assert.deepEqual(inventaire.map(({ calque }) => calque.id).sort(), ['libelle-p', 'trace-p']);
});

test('P31 3.21 (9) : une dépendance qui n’est pas une icône garde ses couleurs, sans inventaire', async () => {
  const d = dessin();
  const releve = await d.relever(d.hote([pastille(d, false).pose], 'Hote'));
  assert.equal(layerDe(releve, 'hote', 'pose').sorte, 'dependance');
  assert.equal(layerDe(releve, 'hote', 'pose').inventaireDInstance, undefined);
});

/** Le fichier d'écriture du test : le variant de l'hôte, l'instance de la pièce, l'icône et son tracé, que `liee` lie à la variable de l'icône. */
function fichierEcrit(liee: string) {
  const a = atelierDEcriture({
    lisibles: [{ id: 'V:icone', key: 'cle-icon-token', name: 'Icon/color/icon' }, { id: 'V:autre', key: 'cle-autre-token', name: 'Autre/color/icon' }],
    importables: [{ id: 'V:fg', key: 'cle-fg-token', name: FOREGROUND }],
  });
  const jeu = a.jeuDeVariants('jeu', ['State=Default']);
  const variant = (jeu.children as Record<string, unknown>[])[0];
  const pose = a.layer('pose', 'INSTANCE', {}, variant);
  const signe = a.layer('signe-p', 'INSTANCE', {}, pose);
  const trace = a.layer('trace-p', 'VECTOR', { fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, boundVariables: { color: { type: 'VARIABLE_ALIAS', id: liee } } }] }, signe);
  return { a, trace };
}

async function correctionDeLaTrace(): Promise<ConstatDuKit> {
  const d = dessin();
  const releve = await d.relever(d.hote([pastille(d).pose], 'Pastille'));
  const constat = constatsDesCouleursDInstance(releve, 'components', undefined, CATALOGUE).find(({ layers }) => layers[0] === 'pose');
  assert.ok(constat, 'la pièce posée reçoit C92');
  return constat;
}

test('P41 3.6 (4) : Appliquer lie le tracé imbriqué au foreground de l’hôte, du relevé jusqu’à l’écriture', async () => {
  const constat = await correctionDeLaTrace();
  assert.equal(constat.question, undefined);
  assert.deepEqual([constat.correction?.cible.layer, constat.correction?.avant, constat.correction?.apres.nom], ['trace-p', 'Icon/color/icon', FOREGROUND]);
  const { a, trace } = fichierEcrit('V:icone');
  const resultat = await ecrireLeLot([constat.correction!], {}, a.api as unknown as ApiDeLiaisons);
  assert.deepEqual([resultat.ecrites, resultat.sautees], [[constat.correction!.id], []]);
  assert.deepEqual((trace.fills as Array<{ boundVariables: { color: { id: string } } }>)[0].boundVariables.color.id, 'V:fg');
  assert.deepEqual(a.journal, ['locales', 'import:cle-fg-token', 'peinture:cle-fg-token', 'fills:trace-p', 'commitUndo']);
});

test('P41 3.6 (5) : une liaison changée depuis l’analyse n’est pas écrite', async () => {
  const constat = await correctionDeLaTrace();
  const { a, trace } = fichierEcrit('V:autre');
  const resultat = await ecrireLeLot([constat.correction!], {}, a.api as unknown as ApiDeLiaisons);
  assert.deepEqual([resultat.ecrites, resultat.sautees], [[], [{ id: constat.correction!.id, motif: 'fait-faux' }]]);
  assert.equal((trace.fills as Array<{ boundVariables: { color: { id: string } } }>)[0].boundVariables.color.id, 'V:autre');
  assert.deepEqual(a.journal, [], 'rien ne s’écrit : ni import, ni peinture, ni point d’annulation');
});

/** 90 variants de l'hôte qui posent chacun une pièce portant deux icônes : le relevé que les lots précédents laissaient sans C92. */
function releveDeQuatreVingtDixVariants(): ReleveDeComposant {
  const gris = { champ: 'fills' as const, indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r: 0.5, g: 0.5, b: 0.5, a: 1 } };
  const lien = { champ: 'fills' as const, indice: 0, porteur: 'p', variable: { id: 'icon', cle: 'Icon/color/icon', nom: 'Icon/color/icon', collection: 'components', distante: false } };
  const variants: VariantLu[] = Array.from({ length: 90 }, (_, rang) => ({
    id: `v${rang}`, nom: `State=S${rang}`, valeurs: { State: `S${rang}` }, modesEffectifs: {},
    layers: [{
      id: `pose-${rang}`, nom: 'pose', type: 'INSTANCE', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 24, hauteur: 24 }, peintures: [], liaisons: [], valeursEnDur: [],
      sorte: 'piece-interne', instanceDe: { cle: 'enveloppe', nom: '.enveloppePastille', distante: false, pilotee: null },
      peinturesDInstance: ['gauche', 'droite'].map((cote) => ({
        calque: { id: `I${rang};${cote};trace`, nom: 'Trace', type: 'VECTOR' }, champ: 'fills' as const, indice: 0, posee: { peinture: gris, liaison: lien }, attendue: { peinture: gris, liaison: lien }, inchangee: true as const,
      })),
    }],
  }));
  return {
    version: 1, jeu: { cle: 'pastille', id: 'jeu', nom: 'Pastille' },
    proprietes: [{ nom: 'State', type: 'VARIANT', valeurs: variants.map(({ valeurs }) => valeurs.State), defaut: 'S0' }],
    variants, lecture: { layersLus: 90, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  };
}

test('P41 3.6 (6) : 90 variants de Pastille à deux icônes donnent une seule carte de 180 corrections, décochées par défaut', () => {
  const releve = releveDeQuatreVingtDixVariants();
  const constats = constatsDesCouleursDInstance(releve, 'components', undefined, CATALOGUE);
  assert.equal(constats.length, 180);
  assert.ok(constats.every(({ code, correction }) => code === 'C92' && correction?.apres.nom === FOREGROUND));
  const cartes = cartesDeCorrections(constats, { composant: 'Pastille', variants: releve.variants, layers: new Map(), constats });
  assert.equal(cartes.length, 1);
  assert.equal(cartes[0].lignes.length, 180);
});

/**
 * P31, 3.24 (A4) : les instances que la comparaison ne lit pas en entier se consignent avec leur cause, et le relevé ne dit jamais complet
 * ce qu'il n'a pas lu. Les plafonds restent 500 calques par instance et 10 000 par relevé.
 */
function celluleDeTraces(d: ReturnType<typeof dessin>, traces: number) {
  const lesTraces = (prefixe: string) => Array.from({ length: traces }, (_, rang) => d.trace(`${prefixe}-${rang}`, enDur()));
  const maitre = d.atelier.calque('cellule', 'COMPONENT', { name: '.Cellule', key: 'cle-cellule', remote: false, absoluteBoundingBox: boite }, lesTraces('m'));
  return { maitre, pose: d.instance('pose', maitre, lesTraces('p')) };
}

test('P31 3.24 (1) : 500 calques comparés se lisent, le 501e laisse l’instance non lue avec sa cause, et les lignes déjà lues restent', async () => {
  const juste = celluleDeTraces(dessin(), PAIRES_PAR_INSTANCE - 1);
  const inventaireJuste: EmplacementInventorie[] = [];
  const nonLuesJuste: NonLuSousInstance[] = [];
  const manqueesJuste: any[] = [];
  const lecteurJuste = lecteurDirect();
  lecteurJuste.pairesRestantes = PAIRES_PAR_RELEVE;
  await peinturesDeLInstance('pose', juste.pose, juste.maitre, lecteurJuste, manqueesJuste, { inventaire: inventaireJuste, nonLues: nonLuesJuste });
  assert.equal(inventaireJuste.length, PAIRES_PAR_INSTANCE - 1, 'l’instance et ses 499 traces font 500 calques comparés');
  assert.deepEqual([nonLuesJuste, manqueesJuste], [[], []]);

  const trop = celluleDeTraces(dessin(), PAIRES_PAR_INSTANCE);
  const inventaire: EmplacementInventorie[] = [];
  const nonLues: NonLuSousInstance[] = [];
  const manquees: any[] = [];
  const lecteur = lecteurDirect();
  lecteur.pairesRestantes = PAIRES_PAR_RELEVE;
  assert.deepEqual(await peinturesDeLInstance('pose', trop.pose, trop.maitre, lecteur, manquees, { inventaire, nonLues }), [], 'la comparaison tout ou rien ne rend aucun emplacement changé');
  assert.deepEqual(nonLues.map(({ cause, calque }) => [cause, calque]), [['plafond-instance', undefined]]);
  assert.match(nonLues[0].motif, /dépasse 500 calques/);
  assert.equal(manquees.length, 1, 'la manquée du relevé reste');
  assert.equal(inventaire.length, PAIRES_PAR_INSTANCE - 1, 'les 499 traces lues restent dans l’inventaire, sans ligne pour la 500e');
});

test('P31 3.24 (2) : 10 000 calques comparés épuisent le budget du relevé, l’instance suivante reste visible comme non lue', async () => {
  const d = dessin();
  const { maitre, pose } = celluleDeTraces(d, PAIRES_PAR_INSTANCE - 1);
  const lecteur = lecteurDirect();
  lecteur.pairesRestantes = PAIRES_PAR_RELEVE;
  for (let rang = 0; rang < PAIRES_PAR_RELEVE / PAIRES_PAR_INSTANCE; rang += 1) {
    const nonLues: NonLuSousInstance[] = [];
    await peinturesDeLInstance('pose', pose, maitre, lecteur, [], { inventaire: [], nonLues });
    assert.deepEqual(nonLues, [], `l’instance ${rang + 1} tient dans le budget`);
  }
  assert.equal(lecteur.pairesRestantes, 0);
  const suivante = celluleDeTraces(dessin(), 2);
  const nonLues: NonLuSousInstance[] = [];
  const inventaire: EmplacementInventorie[] = [];
  const manquees: any[] = [];
  assert.deepEqual(await peinturesDeLInstance('suivante', suivante.pose, suivante.maitre, lecteur, manquees, { inventaire, nonLues }), []);
  assert.deepEqual(nonLues.map(({ cause }) => cause), ['plafond-releve']);
  assert.match(nonLues[0].motif, /10000 calques/);
  assert.deepEqual([inventaire.length, manquees.length], [0, 1]);
});

test('P31 3.24 (3) : une peinture illisible, des enfants illisibles et un maître illisible gardent chacun leur cause et leur calque ; le relevé réel porte la cause sur l’instance', async () => {
  const d = dessin();
  const { maitre, pose } = celluleDeTraces(d, 2);
  // Une peinture que Figma refuse : le calque reste inconnu, l'autre trace se lit.
  const refuseParLaPeinture = lecteurDirect();
  const lire = refuseParLaPeinture.peinturesDuCalque;
  refuseParLaPeinture.peinturesDuCalque = async (noeud, manquees) => {
    if (noeud.id !== 'p-0') return lire(noeud, manquees);
    manquees.push({ layer: noeud.id, champ: 'fills', motif: 'refusée' });
    return null;
  };
  const peinture: NonLuSousInstance[] = [];
  const inventaire: EmplacementInventorie[] = [];
  await peinturesDeLInstance('pose', pose, maitre, refuseParLaPeinture, [], { inventaire, nonLues: peinture });
  assert.deepEqual(peinture, [{ cause: 'peinture-illisible', calque: 'p-0', motif: 'refusée' }]);
  assert.deepEqual(inventaire.map(({ calque }) => calque.id), ['p-1'], 'la peinture lue reste, l’illisible n’a pas de ligne');

  // Les enfants de l'instance que Figma refuse.
  const sansEnfants = lecteurDirect();
  const enfants = sansEnfants.enfants;
  sansEnfants.enfants = (noeud, manquees) => {
    if (noeud.id !== 'pose') return enfants(noeud, manquees);
    manquees.push({ layer: noeud.id, champ: 'children', motif: 'refusés' });
    return [];
  };
  const sansListe: NonLuSousInstance[] = [];
  await peinturesDeLInstance('pose', pose, maitre, sansEnfants, [], { inventaire: [], nonLues: sansListe });
  assert.deepEqual(sansListe, [{ cause: 'enfants-illisibles', calque: 'pose', motif: 'refusés' }]);

  // Le maître d'une instance imbriquée absent.
  const dMaitre = dessin();
  const attendu = dMaitre.piece(dMaitre.instance('modele', dMaitre.composant('maitre-signe', 'Signe', enDur()), [dMaitre.trace('trace-modele', enDur())]));
  const detachee = dMaitre.atelier.calque('detachee', 'INSTANCE', { getMainComponentAsync: async () => null }, [dMaitre.trace('trace-detachee', enDur())]);
  const sansMaitre: NonLuSousInstance[] = [];
  await peinturesDeLInstance('pose-d', dMaitre.instance('pose-d', attendu, [detachee]), attendu, lecteurDirect(), [], { inventaire: [], nonLues: sansMaitre });
  assert.deepEqual(sansMaitre, [{ cause: 'maitre-illisible', calque: 'detachee', motif: 'maître absent' }]);

  // Le relevé réel : l'instance qui dépasse le plafond porte sa cause, le relevé porte la preuve de lecture, et la couverture est partielle.
  const dReel = dessin();
  const reel = celluleDeTraces(dReel, PAIRES_PAR_INSTANCE);
  const releve = await dReel.relever(dReel.hote([reel.pose]));
  const layer = layerDe(releve, 'hote', 'pose');
  assert.equal(layer.sorte, 'piece-interne');
  assert.deepEqual(layer.nonLuSousInstance?.map(({ cause }) => cause), ['plafond-instance']);
  assert.equal(releve.lecture.emplacementsLus, true);
  const couverture = couvertureDesEmplacements(releve);
  assert.equal(couverture.etat, 'partielle');
  assert.deepEqual(couverture.nonLues.map(({ occurrence, piece }) => [occurrence, piece]), [['pose', '.Cellule']]);

  // Une pièce lue en entier ne laisse aucune instance non lue : la couverture est complète.
  const dPetite = dessin();
  const petite = celluleDeTraces(dPetite, 3);
  const entier = await dPetite.relever(dPetite.hote([petite.pose]));
  assert.equal(layerDe(entier, 'hote', 'pose').nonLuSousInstance, undefined);
  assert.deepEqual(couvertureDesEmplacements(entier), { etat: 'complete', nonLues: [] });
});
