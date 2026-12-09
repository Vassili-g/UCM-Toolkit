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
import { CLE_DES_PREPARATIONS, lireLeTexte, texteDeLaPreparation, type PreparationRangee } from '../src/preparations';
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

interface Occurrence { id: string; nom: string; piece: string; valeurs?: Record<string, string>; inventaire: EmplacementInventorie[]; nonLu?: NonNullable<LayerLu['nonLuSousInstance']> }

/** L'hôte à un variant, dont l'identifiant et le nom sont ceux que `jeuDeVariants` donne au premier variant de l'atelier. */
function hote(nom: string, occurrences: Occurrence[], manquees: ReleveDeComposant['lecture']['manquees'] = [], wrappers?: ReleveDeComposant['wrappers']): ReleveDeComposant {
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
      layers: [layer('racine', 'racine', 'FRAME'), ...occurrences.map(({ id, nom: nomDeLInstance, piece, valeurs, inventaire, nonLu }) => layer(id, nomDeLInstance, 'INSTANCE', {
        parent: 'racine', sorte: 'piece-interne', instanceDe: { cle: `cle-${piece}`, nom: piece, distante: false, pilotee: null, ...(valeurs ? { valeurs } : {}) }, inventaireDInstance: inventaire,
        ...(nonLu ? { nonLuSousInstance: nonLu } : {}),
      }))],
    }],
    ...(wrappers ? { wrappers } : {}),
    lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees, emplacementsLus: true }, espaceDeCouleur: 'srgb',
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
function ouvrir(
  releve: ReleveDeComposant, reponses: Record<string, string>, construire: (atelier: Atelier, variant: Noeud) => Record<string, Noeud>,
  { catalogue = CATALOGUE, nomDuVariant = 'Palette=danger, Style=soft, State=Pressed' }: { catalogue?: CatalogueDeReference; nomDuVariant?: string } = {},
): Parcours {
  reinitialiserLAnalyse();
  const plan = preparerLesTokens(releve, catalogue, reponses);
  const importables = plan.variables.map(({ nom }, rang) => ({ id: `V:c${rang}`, key: `cle-${rang}`, name: nom.split('/').slice(1).join('/') }));
  const atelier = atelierDEcriture({ importables, lisibles: [{ id: 'V:autre', key: 'cle-autre', name: 'Autre/color/icon' }] });
  const variant = (atelier.jeuDeVariants('jeu', [nomDuVariant]).children as Noeud[])[0];
  const noeuds = construire(atelier, variant);
  const stockage = new Map<string, unknown>();
  const messages: PluginMessage[] = [];
  const figma = {
    clientStorage: { async getAsync(cle: string) { return stockage.get(cle); }, async setAsync(cle: string, valeur: unknown) { stockage.set(cle, valeur); } },
    root: { getSharedPluginData: (espace: string, cle: string) => (espace === ESPACE_ARCHITECT && cle === CLE_ARCHITECTURE_DU_FICHIER ? texteDeLArchitectureDuFichier(true) : '') },
  };
  const contexte: Contexte = { figma: figma as unknown as PluginAPI, envoyer: (message) => messages.push(message), surveillerLeDocument() {} };
  const publiees = new Map(plan.variables.map(({ nom }, rang) => [nom, [`cle-${rang}`]] as const));
  const acces: Acces = {
    catalogue: async () => catalogue, publiees: async () => publiees,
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
  const ecritures = ecrituresDeFigma({ liaisons: { ...p.fichier.atelier.api, clientStorage: p.contexte.figma.clientStorage } as unknown as ApiDeLiaisons });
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

/**
 * P31, 3.22 (A2) : un wrapper que le designer déclare propre à l'hôte reçoit l'écriture dans son maître local. Le maître est un jeu de variants du
 * fichier ouvert (`wrap`) ; le relevé le lit comme `lireUnWrapper` le rend, avec ses variants et leurs calques.
 */
const MAITRE = 'cle-.Etiquette';
const REPONSES_DU_MAITRE = { ...REPONSES, [`maitre:${MAITRE}`]: 'oui' };
const NOMS_DU_MAITRE = ['Palette=danger, Style=soft, State=Default', 'Palette=danger, Style=soft, State=Hover'];

/** Les deux variants du maître : chacun pose une icône d'Icon, que le maître garde telle quelle. */
function maitre(extras: { distante?: boolean; deuxIcones?: boolean } = {}): NonNullable<ReleveDeComposant['wrappers']>[number] {
  const dessin = { x: 0, y: 0, largeur: 24, hauteur: 24 };
  const layer = (id: string, nom: string, type: string, extras: Partial<LayerLu> = {}): LayerLu => ({ id, nom, type, parent: null, visible: true, opacite: 1, dimensions: dessin, peintures: [], liaisons: [], valeursEnDur: [], ...extras });
  const icone = (id: string, calque: string, valeurs?: Record<string, string>): LayerLu => layer(id, id, 'INSTANCE', {
    parent: 'racine-m', sorte: 'piece-interne', instanceDe: { cle: 'cle-Icon', nom: 'Icon', distante: false, pilotee: null, ...(valeurs ? { valeurs } : {}) },
    inventaireDInstance: [sousInstance(calque, 'Trace', 'VECTOR')],
  });
  return {
    id: 'wrap', cle: MAITRE, nom: '.Etiquette', proprietes: [], distante: extras.distante ?? false,
    variants: NOMS_DU_MAITRE.map((nom, rang) => ({
      id: `wrap-v${rang}`, nom, valeurs: { Palette: 'danger', Style: 'soft', State: rang === 0 ? 'Default' : 'Hover' }, liaisons: [], modesEffectifs: {},
      layers: [
        layer(`racine-m${rang}`, 'racine', 'FRAME'),
        { ...icone(`n${rang}`, `In${rang};t1`, extras.deuxIcones ? { State: rang === 0 ? 'Default' : 'Hover' } : undefined), parent: `racine-m${rang}` },
      ],
    })),
  };
}

/** Le maître dans le fichier : un jeu de variants local, ses icônes et leurs tracés, et le composant principal d'Icon que rien ne doit atteindre. */
function fichierDuMaitre(a: Atelier, variant: Noeud): Record<string, Noeud> {
  const jeu = a.jeuDeVariants('wrap', NOMS_DU_MAITRE);
  const [v0, v1] = jeu.children as Noeud[];
  for (const noeud of [jeu, v0, v1]) noeud.remote = false;
  const n0 = a.layer('n0', 'INSTANCE', {}, v0);
  const n1 = a.layer('n1', 'INSTANCE', {}, v1);
  return {
    jeu, v0, v1, n0, n1, hote: variant,
    trace0: a.layer('In0;t1', 'VECTOR', { fills: [solide()] }, n0),
    trace1: a.layer('In1;t1', 'VECTOR', { fills: [solide()] }, n1),
    maitreDIcon: a.layer('M:trace', 'VECTOR', { fills: [solide()] }),
  };
}
/** L'hôte, qui ne pose rien lui-même : seuls les emplacements du maître sont en jeu. */
const boutonAvecMaitre = (extras: Parameters<typeof maitre>[0] = {}, wrappers = [maitre(extras)]): ReleveDeComposant => hote('BoutonBalise', [], [], wrappers);
/** Une préparation rangée et liée, prête pour Appliquer. */
async function pret(releve = boutonAvecMaitre(), reponses: Record<string, string> = REPONSES_DU_MAITRE): Promise<Parcours> {
  const p = ouvrir(releve, reponses, fichierDuMaitre);
  await preparerEtLier(p, reponses);
  return p;
}
const jalonsDeLEcriture = (p: Parcours): string[] => p.fichier.atelier.journal.filter((ligne) => ligne.startsWith('fills:'));
/** Le texte échangé de la préparation rangée, modifié, puis relu à sa place : le retour ne le distingue pas d'un texte reçu d'ailleurs. */
async function remplacerLaPreparation(p: Parcours, modifier: (texte: { maitres?: unknown }) => void): Promise<void> {
  await p.traiter({ type: 'copier-preparation', preparation: p.preparation! }, p.contexte);
  const texte = JSON.parse(dernier(p, 'preparation-texte')!.texte);
  modifier(texte);
  await p.traiter({ type: 'abandonner-preparation', preparation: p.preparation! }, p.contexte);
  await p.traiter({ type: 'lire-texte', texte: JSON.stringify(texte) }, p.contexte);
}

test('P31 3.22 (3) : Appliquer écrit les tokens de l’hôte dans le maître local que le designer a déclaré propre à l’hôte, et rien dans le composant d’Icon', async () => {
  const p = await pret();
  const { noeuds, atelier } = p.fichier;
  const fillsDeLIcone = noeuds.maitreDIcon.fills;
  assert.notEqual(p.preparation, null, 'la préparation est rangée');
  assert.equal(p.liaisons?.refus, null);
  const rangee = (p.stockage.get(CLE_DES_PREPARATIONS) as PreparationRangee[])[0];
  assert.deepEqual(rangee.maitres, [{ cle: MAITRE, hote: 'jeu-1' }], 'la déclaration est gardée avec la préparation, par clé de maître et clé d’hôte');
  assert.deepEqual(rangee.variables.flatMap(({ layers }) => layers.map(({ id, variant, instance, maitre: cle }) => [id, variant, instance, cle])), [
    ['In0;t1', 'wrap-v0', 'n0', MAITRE], ['In1;t1', 'wrap-v1', 'n1', MAITRE],
  ]);
  assert.deepEqual(p.liaisons?.corrections.map(({ cible, aRelire }) => [cible.layer, aRelire.proprietaire, aRelire.occurrence, aRelire.maitre]), [
    ['In0;t1', 'wrap-v0', 'n0', { preparation: 'prep-1', cle: MAITRE, hote: 'jeu-1' }], ['In1;t1', 'wrap-v1', 'n1', { preparation: 'prep-1', cle: MAITRE, hote: 'jeu-1' }],
  ]);

  await appliquer(p);
  assert.deepEqual(p.bilan?.sautees, []);
  assert.equal(p.bilan?.ecrites, 2);
  assert.deepEqual(enAlias(noeuds.trace0, 0), { type: 'VARIABLE_ALIAS', id: 'V:c0' });
  assert.deepEqual(enAlias(noeuds.trace1, 0), { type: 'VARIABLE_ALIAS', id: 'V:c1' });
  assert.deepEqual(jalonsDeLEcriture(p), ['fills:In0;t1', 'fills:In1;t1']);
  assert.equal(atelier.journal.filter((ligne) => ligne === 'commitUndo').length, 1);
  assert.equal(noeuds.maitreDIcon.fills, fillsDeLIcone, 'le composant principal d’Icon ne change pas');
  assert.ok(!atelier.journal.some((ligne) => ligne.includes('M:trace')));
});

test('P31 3.22 (4) : Appliquer ne change ni un maître que le designer dit partagé, ni un maître distant, ni un maître sans déclaration', async () => {
  const sansReponse = ouvrir(boutonAvecMaitre(), REPONSES, fichierDuMaitre);
  await preparerEtLier(sansReponse, REPONSES);
  assert.equal(dernier(sansReponse, 'plan-de-preparation')?.refus, 'questions-ouvertes');
  assert.deepEqual(dernier(sansReponse, 'plan-de-preparation')?.plan?.questions.map(({ id }) => id), [`maitre:${MAITRE}`]);
  assert.equal(sansReponse.stockage.size, 0);
  await appliquer(sansReponse);
  assert.deepEqual(sansReponse.fichier.atelier.journal, []);

  const partage = { ...REPONSES, [`maitre:${MAITRE}`]: 'non' };
  const q = ouvrir(boutonAvecMaitre(), partage, fichierDuMaitre);
  await preparerEtLier(q, partage);
  assert.equal(dernier(q, 'plan-de-preparation')?.refus, 'rien-a-preparer');
  assert.equal(q.stockage.size, 0);
  await appliquer(q);
  assert.deepEqual(q.fichier.atelier.journal, []);

  const distant = ouvrir(boutonAvecMaitre({ distante: true }), REPONSES_DU_MAITRE, fichierDuMaitre);
  await preparerEtLier(distant, REPONSES_DU_MAITRE);
  assert.equal(dernier(distant, 'plan-de-preparation')?.refus, 'rien-a-preparer');
  assert.equal(distant.stockage.size, 0);
  await appliquer(distant);
  assert.deepEqual(distant.fichier.atelier.journal, []);

  // Une préparation reçue en texte sans déclaration : le retour écarte les lieux du maître, rien ne s'écrit.
  const p = await pret();
  await remplacerLaPreparation(p, (texte) => { delete texte.maitres; });
  await p.traiter({ type: 'lier-preparation', analyse: p.analyse, preparation: p.preparation! }, p.contexte);
  const apres = dernier(p, 'liaisons-preparees');
  assert.deepEqual(apres?.corrections, []);
  assert.equal(apres?.ecartees, 2);
  const avant = p.fichier.atelier.journal.length;
  await appliquer(p, []);
  assert.deepEqual(p.fichier.atelier.journal.slice(avant), []);
});

test('P31 3.22 (5) : une déclaration retirée ou donnée à un autre hôte, un maître devenu distant ou un propriétaire changé après l’analyse font sauter l’écriture', async () => {
  const essais: [string, (p: Parcours) => Promise<void> | void, string][] = [
    ['la déclaration est retirée du texte', (p) => remplacerLaPreparation(p, (texte) => { delete texte.maitres; }), 'objet-change'],
    ['la déclaration vaut pour un autre hôte', (p) => remplacerLaPreparation(p, (texte) => { texte.maitres = [{ cle: MAITRE, hote: 'autre-jeu' }]; }), 'objet-change'],
    ['la déclaration vise un autre maître', (p) => remplacerLaPreparation(p, (texte) => { texte.maitres = [{ cle: 'cle-autre', hote: 'jeu-1' }]; }), 'objet-change'],
    ['la préparation est abandonnée', (p) => p.traiter({ type: 'abandonner-preparation', preparation: p.preparation! }, p.contexte), 'objet-change'],
    ['le maître devient distant', (p) => { p.fichier.noeuds.v0.remote = true; }, 'maitre-distant'],
    ['le maître ne dit plus s’il est local', (p) => { delete p.fichier.noeuds.v0.remote; }, 'maitre-distant'],
    ['l’occurrence change de variant', (p) => { p.fichier.noeuds.n0.parent = p.fichier.noeuds.v1; }, 'objet-change'],
    ['le calque quitte son occurrence', (p) => { p.fichier.noeuds.trace0.parent = p.fichier.noeuds.n1; }, 'objet-change'],
  ];
  for (const [nom, muter, motif] of essais) {
    const p = await pret();
    const [premiere] = p.liaisons?.corrections ?? [];
    assert.equal(premiere?.cible.layer, 'In0;t1', nom);
    await muter(p);
    const avant = p.fichier.atelier.journal.length;
    await appliquer(p, [premiere.id]);
    assert.deepEqual(p.bilan?.sautees.map(({ motif: m }) => m), [motif], nom);
    assert.equal(p.bilan?.ecrites, 0, nom);
    assert.deepEqual(p.fichier.atelier.journal.slice(avant), [], `${nom} : rien ne s'écrit`);
  }
});

test('P31 3.22 (6) : le même wrapper lu deux fois et posé par deux occurrences de l’hôte garde ses cibles et n’écrit chaque champ du maître qu’une fois', async () => {
  const dessin = maitre({ deuxIcones: true });
  // Deux fois le même wrapper dans le relevé, et deux occurrences de l'hôte qui le posent : leurs calques sont ceux du maître vus sous l'instance.
  const occurrences: Occurrence[] = ['a', 'b'].map((nom) => ({
    id: nom, nom, piece: '.Etiquette', inventaire: [sousInstance(`I${nom};n0;t1`, 'Trace', 'VECTOR'), sousInstance(`I${nom};n1;t1`, 'Trace', 'VECTOR')],
  }));
  const releve = hote('BoutonBalise', occurrences, [], [dessin, dessin]);
  const reponses = { ...REPONSES_DU_MAITRE, 'piece:cle-.Etiquette': 'neutre' };
  const p = ouvrir(releve, reponses, (a, variant) => {
    const noeuds = fichierDuMaitre(a, variant);
    for (const nom of ['a', 'b']) a.layer(nom, 'INSTANCE', {}, variant);
    return noeuds;
  });
  await preparerEtLier(p, reponses);
  assert.notEqual(p.preparation, null);
  // Une cible par occurrence du maître, d'après les valeurs qu'elle cite : Default pour la première icône, Hover pour la seconde.
  const rangee = (p.stockage.get(CLE_DES_PREPARATIONS) as PreparationRangee[])[0];
  assert.deepEqual(rangee.variables.map(({ nom, layers }) => [nom.split('/').slice(3).join('/'), layers.map(({ id }) => id)]), [
    ['danger/soft/default/icon', ['In0;t1']], ['danger/soft/hover/icon', ['In1;t1']],
  ]);
  assert.deepEqual(p.liaisons?.corrections.map(({ cible }) => cible.layer), ['In0;t1', 'In1;t1'], 'chaque champ du maître n’a qu’une correction');
  const plan = preparerLesTokens(releve, CATALOGUE, reponses);
  assert.deepEqual(plan?.emplacements?.filter(({ verdict }) => verdict === 'dans-le-maitre').map(({ occurrence, calque }) => [occurrence, calque]), [
    ['a', 'Ia;n0;t1'], ['a', 'Ia;n1;t1'], ['b', 'Ib;n0;t1'], ['b', 'Ib;n1;t1'],
  ]);

  await appliquer(p);
  assert.deepEqual(p.bilan?.sautees, []);
  assert.equal(p.bilan?.ecrites, 2);
  assert.deepEqual(jalonsDeLEcriture(p), ['fills:In0;t1', 'fills:In1;t1'], 'aucun champ du maître n’est écrit deux fois');
});

/**
 * P31, 3.24 (A4) : une préparation partielle lie les lignes lues, affiche les instances non lues et ne se dit jamais complète. Rien ne s'écrit sur un
 * emplacement non lu : la lecture n'en donne aucune ligne.
 */
test('P31 3.24 (5) : après Appliquer sur les lignes lues, la relecture garde l’instance non lue comme inconnue, sans la compter comme reliée ni complète', async () => {
  const nonLu = [{ cause: 'plafond-instance' as const, motif: 'l’instance dépasse 500 calques comparés' }];
  const releveDe = (liee?: string): ReleveDeComposant => hote('BoutonBalise', [
    {
      id: 'icone', nom: 'icone', piece: 'Icon',
      inventaire: [sousInstance('I100;200;300', 'Trace', 'VECTOR', { indice: 1, ...(liee ? { etat: 'changee' as const, posee: { peinture: peinture(gris, 1), liaison: liaisonDe(liee) } } : {}) })],
    },
    // La lecture n'a pas atteint l'instance : aucune ligne ne la désigne, ses calques existent pourtant dans le fichier.
    { id: 'pastille', nom: 'pastille', piece: 'Icon', inventaire: [], nonLu },
  ]);
  const p = ouvrir(releveDe(), REPONSES, (a, variant) => {
    const icone = a.layer('icone', 'INSTANCE', {}, variant);
    const interieure = a.layer('I100;200', 'INSTANCE', {}, icone);
    const pastille = a.layer('pastille', 'INSTANCE', {}, variant);
    return {
      icone, interieure, pastille,
      trace: a.layer('I100;200;300', 'VECTOR', { fills: [solide(), solide()] }, interieure),
      nonLu: a.layer('I900;1', 'VECTOR', { fills: [solide()] }, pastille),
    };
  });
  const { noeuds, atelier } = p.fichier;
  await preparerEtLier(p, REPONSES);
  assert.notEqual(p.preparation, null, 'la préparation partielle se range');
  const attendue = { etat: 'partielle', nonLues: [{ variant: 'jeu-v0', occurrence: 'pastille', nom: 'pastille', piece: 'Icon', causes: nonLu }] };
  assert.deepEqual(p.liaisons?.couverture, attendue);
  assert.deepEqual(p.liaisons?.corrections.map(({ cible }) => cible.layer), ['I100;200;300'], 'seule la ligne lue se lie');

  await appliquer(p);
  assert.deepEqual(p.bilan?.sautees, []);
  assert.equal(p.bilan?.ecrites, 1);
  assert.deepEqual(enAlias(noeuds.trace, 1), { type: 'VARIABLE_ALIAS', id: 'V:c0' });
  assert.deepEqual(enAlias(noeuds.nonLu, 0), undefined, 'le calque de l’instance non lue reste libre');
  assert.deepEqual(atelier.journal.filter((ligne) => ligne.startsWith('fills:')), ['fills:I100;200;300']);
  assert.ok(!atelier.journal.some((ligne) => ligne.includes('I900')), 'aucune écriture n’atteint l’instance non lue');

  // La relecture voit la liaison posée sur la ligne lue : plus rien à lier, et l'instance non lue reste inconnue, la couverture partielle.
  const nom = ((p.stockage.get(CLE_DES_PREPARATIONS) as PreparationRangee[])[0]).variables[0].nom;
  const suivante = commencerUneAnalyse('jeu-1', ['jeu'], p.contexte);
  retenirLesCorrections(suivante, [], releveDe(nom));
  await p.traiter({ type: 'lier-preparation', analyse: suivante, preparation: p.preparation! }, p.contexte);
  const apres = dernier(p, 'liaisons-preparees');
  assert.deepEqual(apres?.corrections, [], 'la ligne lue est déjà reliée');
  assert.equal(apres?.ecartees, 1);
  assert.deepEqual(apres?.couverture, attendue, 'l’instance non lue n’est ni reliée ni complète');
});

/**
 * P31, 3.33 (B3) : l'état Focus. Le fond d'un layer de l'hôte vise le fond par défaut, le contour d'un calque nommé `Ring` sous une instance neutre
 * vise `ring`. Appliquer écrit ces clés et laisse la ligne décochée intacte.
 */
test('P31 3.33 (6) : Appliquer écrit le fond de Focus et l’anneau, y compris sous une instance, et laisse la ligne décochée intacte', async () => {
  const catalogue: CatalogueDeReference = {
    ...CATALOGUE,
    variables: ['surface/default', 'surface/foreground', 'surface/border', 'ring'].map((fin, rang) => ({
      cle: `t${rang}`, nom: `theme/danger/vivid/${fin}`, collection: 'theme', type: 'COLOR' as const, etat: 'presente' as const,
    })),
  };
  const contour = (): LayerLu['peintures'][number] => ({ ...peinture(), champ: 'strokes' });
  const releve = hote('BoutonBalise', [
    { id: 'anneau', nom: 'anneau', piece: '.Anneau', inventaire: [sousInstance('I700;800', 'Ring', 'FRAME', { champ: 'strokes', posee: { peinture: contour(), liaison: null }, attendue: { peinture: contour(), liaison: null } })] },
  ]);
  const [variantDeLHote] = releve.variants;
  variantDeLHote.nom = 'Palette=danger, Style=soft, State=Focus';
  variantDeLHote.valeurs = { Palette: 'danger', Style: 'soft', State: 'Focus' };
  variantDeLHote.layers.push({
    id: 'fond', nom: 'container', type: 'FRAME', parent: 'racine', visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 24, hauteur: 24 },
    peintures: [peinture()], liaisons: [], valeursEnDur: [],
  });
  const reponses = { ...REPONSES, 'piece:cle-.Anneau': 'neutre' };
  const p = ouvrir(releve, reponses, (a, variant) => {
    const anneau = a.layer('anneau', 'INSTANCE', {}, variant);
    return {
      anneau, fond: a.layer('fond', 'FRAME', { fills: [solide()] }, variant),
      ring: a.layer('I700;800', 'FRAME', { strokes: [solide()] }, anneau),
    };
  }, { catalogue, nomDuVariant: 'Palette=danger, Style=soft, State=Focus' });
  const { noeuds, atelier } = p.fichier;
  await preparerEtLier(p, reponses);
  assert.notEqual(p.preparation, null, 'la préparation est rangée');
  assert.deepEqual(dernier(p, 'plan-de-preparation')?.plan?.questions ?? [], []);
  const cibles = new Map(p.liaisons?.corrections.map(({ id, cible }) => [cible.layer, id]));
  assert.deepEqual([...cibles.keys()].sort(), ['I700;800', 'fond']);

  // Seule la ligne de l'anneau est cochée : le fond reste libre et aucune écriture ne l'atteint.
  await appliquer(p, [cibles.get('I700;800')!]);
  assert.equal(p.bilan?.ecrites, 1);
  assert.deepEqual(p.bilan?.sautees, []);
  const vise = (nom: string) => ((p.stockage.get(CLE_DES_PREPARATIONS) as PreparationRangee[])[0].variables.find(({ layers }) => layers.some(({ id }) => id === nom)))?.cibles;
  assert.deepEqual(Object.values(vise('I700;800') ?? {}), ['theme/danger/vivid/ring', 'theme/danger/vivid/ring']);
  assert.deepEqual(Object.values(vise('fond') ?? {}), ['theme/danger/vivid/surface/default', 'theme/danger/vivid/surface/default']);
  const alias = (noeud: Noeud) => ((noeud.strokes as Array<{ boundVariables: { color?: { id: string } } }>)[0].boundVariables.color);
  assert.ok(alias(noeuds.ring), 'le contour de l’anneau est lié');
  assert.deepEqual(enAlias(noeuds.fond, 0), undefined, 'la ligne décochée reste intacte');
  assert.deepEqual(atelier.journal.filter((ligne) => ligne.startsWith('strokes:') || ligne.startsWith('fills:')), ['strokes:I700;800']);
});
