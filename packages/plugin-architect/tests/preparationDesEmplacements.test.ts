/**
 * P31, 3.21 (A1) : un texte, une icône et un fond de bout en bout. Le parcours rejoue Préparer, ranger, relire la préparation, `lier-preparation`
 * puis `appliquer-corrections` jusqu'à `src/ecriture/liaisons.ts`, avec les vraies fonctions et un atelier d'écriture pour Figma. Le relevé est
 * fabriqué : le relevé réel d'un composant est prouvé dans `peinturesDesInstances.test.ts` (9). Aucune donnée d'un fichier client.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { preparerLesTokens, type CatalogueDeReference, type EmplacementInventorie, type LayerLu, type ReleveDeComposant } from '@ucm-kit/core/controles';
import { CLE_ARCHITECTURE_DU_FICHIER, ESPACE_ARCHITECT, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import type { ApiDeLiaisons } from '../src/ecriture/liaisons';
import type { PluginMessage } from '../src/messages';
import { lireLeTexte, texteDeLaPreparation } from '../src/preparations';
import { commencerUneAnalyse, reinitialiserLAnalyse, retenirLesCorrections } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';
import { ecrituresDeFigma, traiterAvec as traiterLesCorrections } from '../src/sandbox/corrections';
import { traiterAvec, type Acces } from '../src/sandbox/preparation';
import { atelierDEcriture } from './figmaDeTest';

type Noeud = Record<string, unknown>;
type Atelier = ReturnType<typeof atelierDEcriture>;

const rouge = { r: 1, g: 0, b: 0, a: 1 };
const gris = { r: 0.5, g: 0.5, b: 0.5, a: 1 };
const peinture = (couleur = gris, indice = 0): LayerLu['peintures'][number] => ({ champ: 'fills', indice, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur });
const solide = (): Noeud => ({ type: 'SOLID', color: { r: 0.5, g: 0.5, b: 0.5 }, boundVariables: {} });

const CIBLE = 'theme/danger/soft/surface/foreground';
const CATALOGUE: CatalogueDeReference = {
  version: 1, library: null,
  collections: (['theme', 'layout', 'components'] as const).map((role) => ({
    cle: role, nom: role, role, modes: role === 'components' ? [{ id: 'l', nom: 'Light' }, { id: 'd', nom: 'Dark' }] : [], etat: 'lue' as const,
  })),
  variables: ['surface/default', 'surface/foreground', 'surface/border', 'solid/default'].map((fin, rang) => ({
    cle: `t${rang}`, nom: `theme/danger/soft/${fin}`, collection: 'theme', type: 'COLOR' as const, etat: 'presente' as const,
  })),
};
const REPONSES = { 'dossier:soft': 'surface' };

/** L'emplacement d'une peinture que le maître garde telle quelle (`inchangee`), ou que l'hôte a repeinte (`changee`). */
function sousInstance(id: string, nom: string, type: string, extras: Partial<EmplacementInventorie> = {}): EmplacementInventorie {
  const indice = extras.indice ?? 0;
  return { calque: { id, nom, type }, champ: 'fills', indice, etat: 'inchangee', posee: { peinture: peinture(gris, indice), liaison: null }, attendue: { peinture: peinture(gris, indice), liaison: null }, ...extras };
}
const liaisonDe = (nom: string) => ({ champ: 'fills', indice: 0, porteur: 'p', variable: { id: `id-${nom}`, cle: `cle-${nom}`, nom, collection: 'components', distante: false } });

interface Occurrence { id: string; nom: string; piece: string; valeurs?: Record<string, string>; inventaire: EmplacementInventorie[] }

/** L'hôte à un variant, dont l'identifiant et le nom sont ceux que `jeuDeVariants` donne au premier variant de l'atelier. */
function hote(nom: string, occurrences: Occurrence[], manquees: ReleveDeComposant['lecture']['manquees'] = []): ReleveDeComposant {
  const dessin = { x: 0, y: 0, largeur: 24, hauteur: 24 };
  const layer = (id: string, nomDuLayer: string, type: string, extras: Partial<LayerLu> = {}): LayerLu => ({ id, nom: nomDuLayer, type, parent: null, visible: true, opacite: 1, dimensions: dessin, peintures: [], liaisons: [], valeursEnDur: [], ...extras });
  return {
    version: 1, jeu: { cle: 'jeu-1', id: 'jeu', nom },
    proprietes: [
      { nom: 'Palette', type: 'VARIANT', valeurs: ['danger'], defaut: 'danger' }, { nom: 'Style', type: 'VARIANT', valeurs: ['soft'], defaut: 'soft' },
      { nom: 'State', type: 'VARIANT', valeurs: ['Default', 'Hover', 'Pressed'], defaut: 'Default' },
    ],
    variants: [{
      id: 'jeu-v0', nom: 'Palette=danger, Style=soft, State=Pressed', valeurs: { Palette: 'danger', Style: 'soft', State: 'Pressed' }, modesEffectifs: {},
      layers: [layer('racine', 'racine', 'FRAME'), ...occurrences.map(({ id, nom: nomDeLInstance, piece, valeurs, inventaire }) => layer(id, nomDeLInstance, 'INSTANCE', {
        parent: 'racine', sorte: 'piece-interne', instanceDe: { cle: `cle-${piece}`, nom: piece, distante: false, pilotee: null, ...(valeurs ? { valeurs } : {}) }, inventaireDInstance: inventaire,
      }))],
    }],
    lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees }, espaceDeCouleur: 'srgb',
  };
}

/** Le fichier de l'atelier : le variant de l'hôte, ce que `construire` y pose, et les variables de la préparation que la library publie. */
interface Fichier { atelier: Atelier; noeuds: Record<string, Noeud>; variant: Noeud }

interface Parcours {
  fichier: Fichier;
  messages: PluginMessage[];
  stockage: Map<string, unknown>;
  preparation: string | null;
  liaisons: Extract<PluginMessage, { type: 'liaisons-preparees' }> | null;
  bilan: Extract<PluginMessage, { type: 'corrections-appliquees' }> | null;
  analyse: ReturnType<typeof commencerUneAnalyse>;
  traiter: ReturnType<typeof traiterAvec>;
  contexte: Contexte;
}

/** Un banc de la préparation et de la correction, sur le même contexte et le même atelier d'écriture. */
function ouvrir(releve: ReleveDeComposant, reponses: Record<string, string>, construire: (atelier: Atelier, variant: Noeud) => Record<string, Noeud>): Parcours {
  reinitialiserLAnalyse();
  const plan = preparerLesTokens(releve, CATALOGUE, reponses);
  const importables = plan.variables.map(({ nom }, rang) => ({ id: `V:c${rang}`, key: `cle-${rang}`, name: nom.split('/').slice(1).join('/') }));
  const atelier = atelierDEcriture({ importables, lisibles: [{ id: 'V:autre', key: 'cle-autre', name: 'Autre/color/icon' }] });
  const variant = (atelier.jeuDeVariants('jeu', ['Palette=danger, Style=soft, State=Pressed']).children as Noeud[])[0];
  const noeuds = construire(atelier, variant);
  const stockage = new Map<string, unknown>();
  const messages: PluginMessage[] = [];
  const figma = {
    clientStorage: { async getAsync(cle: string) { return stockage.get(cle); }, async setAsync(cle: string, valeur: unknown) { stockage.set(cle, valeur); } },
    root: { getSharedPluginData: (espace: string, cle: string) => (espace === ESPACE_ARCHITECT && cle === CLE_ARCHITECTURE_DU_FICHIER ? texteDeLArchitectureDuFichier(true) : '') },
  };
  const contexte: Contexte = { figma: figma as unknown as PluginAPI, envoyer: (message) => messages.push(message), surveillerLeDocument() {} };
  const publiees = new Map(plan.variables.map(({ nom }, rang) => [nom, `cle-${rang}`] as const));
  const acces: Acces = {
    catalogue: async () => CATALOGUE, publiees: async () => publiees,
    creer: async () => { throw new Error('la création des variables n’est pas rejouée ici'); },
    renommer: async () => ({ ecrites: [], sautees: [] }),
    fichier: () => ({ nom: 'Composants', cle: 'abc' }), identifiant: () => 'prep-1', maintenant: () => '2026-12-09T10:00:00.000Z',
  };
  const analyse = commencerUneAnalyse('jeu-1', ['jeu'], contexte);
  retenirLesCorrections(analyse, [], releve);
  return { fichier: { atelier, noeuds, variant }, messages, stockage, preparation: null, liaisons: null, bilan: null, analyse, traiter: traiterAvec(acces), contexte };
}

const dernier = <T extends PluginMessage['type']>(p: Parcours, type: T): Extract<PluginMessage, { type: T }> | undefined =>
  p.messages.filter((message) => message.type === type).at(-1) as Extract<PluginMessage, { type: T }> | undefined;

/** Préparer et ranger, relire la préparation, puis lier : ce que le designer fait avant de cocher Appliquer. */
async function preparerEtLier(p: Parcours, reponses: Record<string, string>): Promise<void> {
  await p.traiter({ type: 'preparer', analyse: p.analyse, reponses, ranger: true }, p.contexte);
  await p.traiter({ type: 'lire-preparations' }, p.contexte);
  const rangees = dernier(p, 'preparations');
  p.preparation = rangees?.preparations[0]?.id ?? null;
  if (p.preparation === null) return;
  await p.traiter({ type: 'lier-preparation', analyse: p.analyse, preparation: p.preparation }, p.contexte);
  p.liaisons = dernier(p, 'liaisons-preparees') ?? null;
}

/** Un clic sur Appliquer : le traitement réel du domaine des corrections, branché sur l'écriture réelle de l'atelier. */
async function appliquer(p: Parcours, ids = p.liaisons?.corrections.map(({ id }) => id) ?? []): Promise<void> {
  const ecritures = ecrituresDeFigma({ liaisons: p.fichier.atelier.api as unknown as ApiDeLiaisons });
  await traiterLesCorrections(ecritures)({ type: 'appliquer-corrections', analyse: p.analyse, ids }, p.contexte);
  p.bilan = dernier(p, 'corrections-appliquees') ?? null;
}

const enAlias = (noeud: Noeud, indice: number): unknown => ((noeud.fills as Array<{ boundVariables: { color?: { id: string } } }>)[indice].boundVariables.color);

/** Le Button : une icône neutre dont le tracé imbriqué a deux remplissages, un texte d'étiquette à deux plages dans une pièce que le designer déclare neutre. */
const bouton = (): ReleveDeComposant => hote('BoutonBalise', [
  { id: 'icone', nom: 'icone', piece: 'Icon', inventaire: [sousInstance('I100;200;300', 'Trace', 'VECTOR', { indice: 1 })] },
  { id: 'etiquette', nom: 'etiquette', piece: '.Etiquette', inventaire: [sousInstance('I400;500', 'Libelle', 'TEXT', { plage: { debut: 5, fin: 9 } })] },
]);
const REPONSES_DU_BOUTON = { ...REPONSES, 'piece:cle-.Etiquette': 'neutre' };

function fichierDuBouton(a: Atelier, variant: Noeud): Record<string, Noeud> {
  const icone = a.layer('icone', 'INSTANCE', {}, variant);
  const interieure = a.layer('I100;200', 'INSTANCE', {}, icone);
  const etiquette = a.layer('etiquette', 'INSTANCE', {}, variant);
  return {
    icone, interieure, etiquette,
    trace: a.layer('I100;200;300', 'VECTOR', { fills: [solide(), solide()] }, interieure),
    texte: a.layer('I400;500', 'TEXT', { segments: [{ start: 0, end: 5, fills: [solide()] }, { start: 5, end: 9, fills: [solide()] }] }, etiquette),
    // Le composant principal d'Icon : un autre arbre, que l'instance reprend. Aucune écriture ne doit l'atteindre.
    maitre: a.layer('M:trace', 'VECTOR', { fills: [solide(), solide()] }),
  };
}

test('P31 3.21 (4) : Appliquer écrit le token de l’hôte sur le calque intérieur d’Icon, au bon indice et à la bonne plage, et le maître ne change pas', async () => {
  const p = ouvrir(bouton(), REPONSES_DU_BOUTON, fichierDuBouton);
  const { noeuds, atelier } = p.fichier;
  const fillsDuMaitre = noeuds.maitre.fills;
  await preparerEtLier(p, REPONSES_DU_BOUTON);
  assert.notEqual(p.preparation, null, 'la préparation est rangée');
  assert.equal(p.liaisons?.refus, null);
  assert.deepEqual(p.liaisons?.corrections.map(({ cible }) => [cible.layer, cible.champ, cible.indice, cible.plage]), [
    ['I100;200;300', 'fills', 1, undefined], ['I400;500', 'fills', 0, { debut: 5, fin: 9 }],
  ]);
  assert.deepEqual(p.liaisons?.corrections.map(({ aRelire }) => [aRelire.proprietaire, aRelire.occurrence, aRelire.avant]), [['jeu-v0', 'icone', null], ['jeu-v0', 'etiquette', null]]);

  await appliquer(p);
  assert.deepEqual(p.bilan?.sautees, []);
  assert.equal(p.bilan?.ecrites, 2);
  // Le tracé intérieur reçoit la variable du composant de l'hôte à l'indice 1 seul ; le premier remplissage reste libre.
  assert.deepEqual(enAlias(noeuds.trace, 1), { type: 'VARIABLE_ALIAS', id: 'V:c0' });
  assert.deepEqual(enAlias(noeuds.trace, 0), undefined);
  const segments = noeuds.texte.segments as Array<{ fills: Array<{ boundVariables: { color?: unknown } }> }>;
  assert.deepEqual(segments[1].fills[0].boundVariables.color, { type: 'VARIABLE_ALIAS', id: 'V:c1' });
  assert.deepEqual(segments[0].fills[0].boundVariables, {});
  // Le maître d'Icon reste identique : même tableau, mêmes peintures, aucune écriture à son identifiant.
  assert.equal(noeuds.maitre.fills, fillsDuMaitre);
  assert.deepEqual(enAlias(noeuds.maitre, 0), undefined);
  assert.deepEqual(atelier.journal.filter((ligne) => ligne.startsWith('fills:') || ligne.startsWith('plage:')), ['fills:I100;200;300', 'plage:I400;500[5-9]']);
  assert.equal(atelier.journal.filter((ligne) => ligne === 'commitUndo').length, 1);
  assert.ok(!atelier.journal.some((ligne) => ligne.includes('M:trace')));
});

/** Le Input : un label dont les peintures sont liées aux tokens de sa pièce, et une icône neutre. */
const champ = (): ReleveDeComposant => hote('ChampBalise', [
  { id: 'icone', nom: 'icone', piece: 'Icon', inventaire: [sousInstance('I10;20', 'Trace', 'VECTOR')] },
  {
    id: 'libelle', nom: 'libelle', piece: 'Libelle',
    inventaire: [sousInstance('I30;40', 'Texte', 'TEXT', { posee: { peinture: peinture(), liaison: liaisonDe('Libelle/color/foreground') }, attendue: { peinture: peinture(), liaison: liaisonDe('Libelle/color/foreground') } })],
  },
]);

function fichierDuChamp(a: Atelier, variant: Noeud): Record<string, Noeud> {
  const icone = a.layer('icone', 'INSTANCE', {}, variant);
  const libelle = a.layer('libelle', 'INSTANCE', {}, variant);
  const lie = [{ type: 'SOLID', color: { r: 0.5, g: 0.5, b: 0.5 }, boundVariables: { color: { type: 'VARIABLE_ALIAS', id: 'V:libelle' } } }];
  return { icone, libelle, trace: a.layer('I10;20', 'VECTOR', { fills: [solide()] }, icone), texte: a.layer('I30;40', 'TEXT', { fills: lie }, libelle) };
}

test('P31 3.21 (5) : le label déjà lié à ses tokens de pièce reste dans son maître, sans surcharge, même quand une préparation le désigne', async () => {
  const p = ouvrir(champ(), REPONSES, fichierDuChamp);
  const { noeuds, atelier } = p.fichier;
  await preparerEtLier(p, REPONSES);
  assert.notEqual(p.preparation, null);
  await p.traiter({ type: 'copier-preparation', preparation: p.preparation! }, p.contexte);
  const prete = dernier(p, 'preparation-texte')!.texte;
  const lue = lireLeTexte(prete);
  assert.ok(lue.lue);
  assert.deepEqual(lue.preparation.variables.flatMap(({ layers }) => layers.map(({ id }) => id)), ['I10;20'], 'le label n’entre dans aucune variable');
  assert.deepEqual(p.liaisons?.corrections.map(({ cible }) => cible.layer), ['I10;20']);

  // Un texte échangé qui désigne le label à la main : le retour écarte l'emplacement, la sorte étant relue dans le relevé.
  const forgee = JSON.parse(prete);
  forgee.variables[0].layers.push({ id: 'I30;40', variant: 'jeu-v0', champ: 'fills', indice: 0, instance: 'libelle' });
  await p.traiter({ type: 'abandonner-preparation', preparation: p.preparation! }, p.contexte);
  await p.traiter({ type: 'lire-texte', texte: JSON.stringify(forgee) }, p.contexte);
  await p.traiter({ type: 'lier-preparation', analyse: p.analyse, preparation: p.preparation! }, p.contexte);
  const apres = dernier(p, 'liaisons-preparees');
  assert.deepEqual(apres?.corrections.map(({ cible }) => cible.layer), ['I10;20']);
  assert.equal(apres?.ecartees, 1);

  await appliquer(p, apres?.corrections.map(({ id }) => id));
  assert.equal(p.bilan?.ecrites, 1);
  assert.deepEqual((noeuds.texte.fills as Array<{ boundVariables: { color: unknown } }>)[0].boundVariables.color, { type: 'VARIABLE_ALIAS', id: 'V:libelle' });
  assert.ok(!atelier.journal.some((ligne) => ligne.includes('I30;40')), 'aucune écriture sur le label');
});

test('P31 3.21 (6) : une sorte indéterminée ou des axes illisibles donnent une question, rien ne se range et rien ne s’écrit', async () => {
  const indeterminee = hote('ChampBalise', [{ id: 'aide', nom: 'aide', piece: '.Aide', inventaire: [sousInstance('I50;60', 'Fond', 'FRAME')] }]);
  const p = ouvrir(indeterminee, REPONSES, (a, variant) => {
    const aide = a.layer('aide', 'INSTANCE', {}, variant);
    return { aide, fond: a.layer('I50;60', 'FRAME', { fills: [solide()] }, aide) };
  });
  await preparerEtLier(p, REPONSES);
  const plan = dernier(p, 'plan-de-preparation');
  assert.equal(plan?.refus, 'questions-ouvertes');
  assert.deepEqual(plan?.plan?.questions.map(({ id }) => id), ['piece:cle-.Aide']);
  assert.equal(p.stockage.size, 0);
  assert.equal(p.preparation, null);
  await appliquer(p);
  assert.deepEqual(p.fichier.atelier.journal, []);

  const illisibles = hote('BoutonBalise', [{ id: 'icone', nom: 'icone', piece: 'Icon', inventaire: [sousInstance('I1;2', 'Trace', 'VECTOR')] }], [{ layer: 'icone', champ: 'variantProperties', motif: 'refusé' }]);
  const q = ouvrir(illisibles, REPONSES, (a, variant) => ({ icone: a.layer('icone', 'INSTANCE', {}, variant) }));
  await preparerEtLier(q, REPONSES);
  assert.deepEqual(dernier(q, 'plan-de-preparation')?.plan?.questions.map(({ id }) => id), ['axes:jeu-v0:icone']);
  assert.equal(q.stockage.size, 0);
  assert.deepEqual(q.fichier.atelier.journal, []);
});

test('P31 3.21 (7) : une peinture, une liaison, une occurrence ou un variant modifiés après l’analyse font sauter l’écriture', async () => {
  const essais: [string, (noeuds: Record<string, Noeud>) => void, string][] = [
    ['la peinture devient un dégradé', (n) => { n.trace.fills = [solide(), { type: 'GRADIENT_LINEAR' }]; }, 'fait-faux'],
    ['la peinture disparaît', (n) => { n.trace.fills = [solide()]; }, 'objet-change'],
    ['une liaison est posée', (n) => { (n.trace.fills as Array<{ boundVariables: object }>)[1].boundVariables = { color: { type: 'VARIABLE_ALIAS', id: 'V:autre' } }; }, 'fait-faux'],
    ['le calque quitte son occurrence', (n) => { n.trace.parent = n.etiquette; }, 'objet-change'],
    ['le variant change de valeurs', (n) => { (n.icone.parent as Noeud).name = 'Palette=danger, Style=soft, State=Hover'; }, 'objet-change'],
  ];
  for (const [nom, muter, motif] of essais) {
    const p = ouvrir(bouton(), REPONSES_DU_BOUTON, fichierDuBouton);
    await preparerEtLier(p, REPONSES_DU_BOUTON);
    const [premiere] = p.liaisons?.corrections ?? [];
    assert.equal(premiere?.cible.layer, 'I100;200;300');
    muter(p.fichier.noeuds);
    const avant = p.fichier.atelier.journal.length;
    await appliquer(p, [premiere.id]);
    assert.deepEqual(p.bilan?.sautees.map(({ motif: m }) => m), [motif], nom);
    assert.equal(p.bilan?.ecrites, 0, nom);
    assert.deepEqual(p.fichier.atelier.journal.slice(avant), [], `${nom} : rien ne s'écrit`);
  }
});

test('P31 3.21 (8) : le texte échangé puis relu garde l’identité de l’occurrence et la destination', async () => {
  const p = ouvrir(bouton(), REPONSES_DU_BOUTON, fichierDuBouton);
  await preparerEtLier(p, REPONSES_DU_BOUTON);
  const avant = p.liaisons?.corrections ?? [];
  assert.equal(avant.length, 2);
  await p.traiter({ type: 'copier-preparation', preparation: p.preparation! }, p.contexte);
  const texte = dernier(p, 'preparation-texte')!.texte;
  const lue = lireLeTexte(texte);
  assert.ok(lue.lue);
  const lieux = lue.preparation.variables.flatMap(({ layers }) => layers);
  assert.deepEqual(lieux.map(({ id, instance, indice, plage, declaree }) => [id, instance, indice, plage, declaree]), [
    ['I100;200;300', 'icone', 1, undefined, undefined], ['I400;500', 'etiquette', 0, { debut: 5, fin: 9 }, true],
  ]);
  assert.equal(texteDeLaPreparation(lue.preparation), texte, 'le texte relu se réécrit à l’identique');

  // La préparation retirée puis reçue en texte donne les mêmes corrections, au même calque, à la même occurrence.
  await p.traiter({ type: 'abandonner-preparation', preparation: p.preparation! }, p.contexte);
  await p.traiter({ type: 'lire-texte', texte }, p.contexte);
  await p.traiter({ type: 'lier-preparation', analyse: p.analyse, preparation: p.preparation! }, p.contexte);
  const apres = dernier(p, 'liaisons-preparees')?.corrections ?? [];
  assert.deepEqual(apres, avant);
  assert.deepEqual(apres.map(({ aRelire }) => aRelire.occurrence), ['icone', 'etiquette']);
});
