/**
 * Le budget de layers et le jeton d'annulation de l'analyse d'un composant.
 *
 * Le faux `figma` est un modèle : ces tests prouvent le câblage (qui est lu,
 * qui est compté, quand l'analyse s'arrête), pas la fidélité à Figma.
 */
import { refusDesPieces } from '@ucm-kit/core/lecteurs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyserLeComposant,
  handleExportComponent,
  PublicationPartielleRefusee,
} from 'ucm-plugin-socle/src/composant/contract/exportComponent';
import {
  BUDGET_DE_LAYERS_PAR_DEFAUT,
  bornerLesVariants, bornerLesVariantsParTranches, parcourirLesLayers,
} from 'ucm-plugin-socle/src/composant/contract/budget';
import {
  AnalyseAnnulee, calculerParTranches, dansUnePorteeDAnalyse, respirerSiBesoin,
} from 'ucm-plugin-socle/src/composant/contract/porteeDAnalyse';
import { compactVariants, compactVariantsParEtapes, signature, signatureParEtapes } from 'ucm-plugin-socle/src/composant/contract/compactVariants';
import { elideNeutrals, elideNeutralsParEtapes } from 'ucm-plugin-socle/src/composant/contract/elideNeutrals';
import { serializeJson, serializeJsonParEtapes } from 'ucm-plugin-socle/src/composant/contract/serializeJson';
import type { ExtractedContractVariant } from '@ucm-kit/core/format';
import { CONTRACT_VERSION } from '@ucm-kit/core/format';
import { indexVariables, indexVariablesParEtapes } from 'ucm-plugin-socle/src/composant/variables';
import { getAllNodes, getAllNodesParEtapes, contientUneInstanceRendue, contientUneInstanceRendueParEtapes } from 'ucm-plugin-socle/src/composant/contract/exportableNodes';
import { buildVariantMatrix, buildVariantMatrixParEtapes, findMissingVariantCombinations, findMissingVariantCombinationsParEtapes } from 'ucm-plugin-socle/src/composant/contract/componentTree';
import { extractVariantSample, extractVariantSampleParEtapes } from 'ucm-plugin-socle/src/composant/contract/extractSamples';
import { extractPropertyBindings, extractPropertyBindingsParEtapes } from 'ucm-plugin-socle/src/composant/contract/propertyBindings';
import { monterUnHoteAvecPieces, node } from './aides/figmaFaux';
import { oublierLIndexDuDocument } from 'ucm-plugin-socle/src/composant/contract/composedComponents';
import { creerInventairesDeLaDemande } from 'ucm-plugin-socle/src/composant/analyse/inventaires';

const OPTIONS = ['A', 'B', 'C', 'D'];
const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });

test('les pièces chargent seulement leur page avant leur matrice et analysent les variants non posés une fois par set', async () => {
  const dessin = monterUnHoteAvecPieces();
  oublierLIndexDuDocument();
  try {
    const resultat = await analyserLeComposant(() => {}, { publier: false });
    assert.equal(resultat.etat, 'calculee');
    if (resultat.etat !== 'calculee') return;
    const pieces = (resultat.interne.pourLaPublication as any).pieces as Map<string, any>;
    assert.equal(pieces?.size, 1);
    const piece = pieces.get(dessin.pieces.get('B').id);
    assert.deepEqual(piece.pourLaPublication.extracted.variants.map((v: any) => v.figmaName), ['Choix=Un', 'Choix=Deux', 'Choix=Trois']);
    assert.deepEqual(dessin.lectures.pages, ['pieces']);
  } finally { dessin.restaurer(); oublierLIndexDuDocument(); }
});

for (const [budget, couverture] of [
  [7, { etat: 'partielle', lus: 6, nonLus: 4 }],
  [4, { etat: 'partielle', lus: 4, nonLus: 6 }],
  [10, { etat: 'complete' }],
] as const) {
  test(`le budget commun de ${budget} layers couvre l’hôte et les trois variants de sa pièce`, async () => {
    const dessin = monterUnHoteAvecPieces();
    oublierLIndexDuDocument();
    try {
      // Une analyse partielle se lit sans publication : seul son résultat interne dit ce que le budget a admis.
      const resultat = await analyserLeComposant(() => {}, { budgetDeLayers: budget, publier: false });
      assert.equal(resultat.etat, 'calculee');
      if (resultat.etat !== 'calculee') return;
      assert.deepEqual(resultat.interne.couverture, couverture);
      const lues = resultat.interne.pourLaPublication.pieces.get(dessin.pieces.get('B').id)?.pourLaPublication.extracted.variants.length;
      // Les variants de la pièce que le budget a lus sont ceux de son analyse ; une pièce que le budget n'a pas atteinte n'en a pas.
      assert.equal(lues, budget === 10 ? 3 : budget === 7 ? 1 : undefined);
      // Seule une analyse complète se publie : le contrat de l'hôte cite alors des variantes toutes lues, que le kit accepte.
      if (couverture.etat === 'complete') {
        const publiee = await analyserLeComposant(() => {}, { budgetDeLayers: budget });
        assert.equal(publiee.etat, 'complete');
        if (publiee.etat !== 'complete') return;
        const contrat = JSON.parse(publiee.export.content);
        assert.equal(contrat.meta.contractVersion, CONTRACT_VERSION);
        assert.equal(contrat.variants.length, 2);
        assert.equal(contrat.pieces?.B?.variants.length, 3);
        assert.deepEqual(refusDesPieces(contrat), []);
      }
    } finally { dessin.restaurer(); oublierLIndexDuDocument(); }
  });
}

for (const budget of [7, 4]) {
  test(`P22 10.4f-R : publier une analyse que le budget de ${budget} layers a arrêtée lève PublicationPartielleRefusee`, async () => {
    const dessin = monterUnHoteAvecPieces();
    oublierLIndexDuDocument();
    try {
      await assert.rejects(
        () => analyserLeComposant(() => {}, { budgetDeLayers: budget }),
        (erreur: Error) => erreur instanceof PublicationPartielleRefusee && erreur.name === 'PublicationPartielleRefusee' && /publier: false/.test(erreur.message),
      );
    } finally { dessin.restaurer(); oublierLIndexDuDocument(); }
  });
}

test('la première rencontre B,A,B garde B,A par id de set et partage les ressources sans joindre les canaux', async () => {
  const dessin = monterUnHoteAvecPieces({ ordre: ['B', 'A', 'B'], unSeulVariant: true });
  oublierLIndexDuDocument();
  const inventaires = creerInventairesDeLaDemande();
  const regles = inventaires.reglesDeLaPage;
  const lues: string[] = [];
  inventaires.reglesDeLaPage = (page, composant, lire) => regles(page, composant, async () => {
    lues.push(String(composant.id));
    return lire();
  });
  try {
    const resultat = await analyserLeComposant(() => {}, { publier: false, inventaires });
    assert.equal(resultat.etat, 'calculee');
    if (resultat.etat !== 'calculee') return;
    const pieces = (resultat.interne.pourLaPublication as any).pieces as Map<string, any>;
    assert.deepEqual([...pieces.keys()], [dessin.pieces.get('B').id, dessin.pieces.get('A').id]);
    assert.deepEqual(lues, [dessin.hote.id, ...pieces.keys()]);
    assert.equal(dessin.lectures.collections, 1);
    assert.equal(dessin.lectures.variables, 1);
    assert.equal(dessin.lectures.nomsDeVariable, 1, 'l’index des variables se construit une seule fois');
    assert.equal(dessin.lectures.noms, 2, 'un index de noms et un seul parcours des règles pour les deux pièces');
    assert.deepEqual(dessin.lectures.pages, ['pieces']);
    assert.deepEqual([...dessin.lectures.maitres.values()], [1, 1, 1]);
    for (const piece of pieces.values()) {
      assert.notEqual(piece.warnings, resultat.interne.warnings);
      assert.notEqual(piece.parties, resultat.interne.parties);
      assert.ok([...piece.localisations.values()].flat().every((id) => !dessin.hote.children.some((v: any) => v.id === id)));
    }
  } finally { dessin.restaurer(); oublierLIndexDuDocument(); }
});

test('deux sets de pièce homonymes conservent leurs deux analyses par identifiant', async () => {
  const dessin = monterUnHoteAvecPieces({ ordre: ['B', 'A', 'B'], unSeulVariant: true, homonymes: true });
  oublierLIndexDuDocument();
  try {
    const resultat = await analyserLeComposant(() => {}, { publier: false });
    assert.equal(resultat.etat, 'calculee');
    if (resultat.etat !== 'calculee') return;
    assert.deepEqual([...resultat.interne.pourLaPublication.pieces.keys()], [dessin.pieces.get('B').id, dessin.pieces.get('A').id]);
  } finally { dessin.restaurer(); oublierLIndexDuDocument(); }
});

test('une pièce présente seulement dans un variant de pièce jamais posé rejoint la file d’analyse', async () => {
  const dessin = monterUnHoteAvecPieces({ pieceImbriquee: true });
  oublierLIndexDuDocument();
  try {
    const resultat = await analyserLeComposant(() => {}, { publier: false });
    assert.equal(resultat.etat, 'calculee');
    if (resultat.etat !== 'calculee') return;
    const pieces = resultat.interne.pourLaPublication.pieces;
    assert.deepEqual([...pieces.keys()], [dessin.pieces.get('B').id, dessin.pieces.get('C').id]);
    assert.equal(pieces.get(dessin.pieces.get('C').id)!.pourLaPublication.extracted.variants.length, 3);
    assert.deepEqual(dessin.lectures.pages, ['pieces']);
  } finally { dessin.restaurer(); oublierLIndexDuDocument(); }
});

test('une référence de pièce hors du préfixe admis ne se lit pas en supplément du budget', async () => {
  const dessin = monterUnHoteAvecPieces({ referencePiece: 2 });
  oublierLIndexDuDocument();
  try {
    const resultat = await analyserLeComposant(() => {}, { budgetDeLayers: 7, publier: false });
    assert.equal(resultat.etat, 'calculee');
    if (resultat.etat !== 'calculee') return;
    const piece = resultat.interne.pourLaPublication.pieces.get(dessin.pieces.get('B').id)!;
    assert.deepEqual(piece.pourLaPublication.extracted.variants.map((v) => v.figmaName), ['Choix=Un']);
    assert.deepEqual(piece.pourLaPublication.extracted.structure.children?.map((slot) => slot.figmaLayer), ['ContenuUn']);
    assert.deepEqual(resultat.interne.couverture, { etat: 'partielle', lus: 6, nonLus: 4 });
  } finally { dessin.restaurer(); oublierLIndexDuDocument(); }
});

test('un compte de pièce refusé rend les layers non lus inconnus sans seconde exemption de référence', async () => {
  let matrices = 0;
  const dessin = monterUnHoteAvecPieces({ lireLesEnfants: (nom, rang) => { if (matrices === 2 && nom === 'B' && rang === 1) throw new Error('compte illisible'); } });
  oublierLIndexDuDocument();
  try {
    const resultat = await analyserLeComposant((texte) => { if (texte === 'Lecture des variants…') matrices += 1; }, { budgetDeLayers: 7, publier: false });
    assert.equal(resultat.etat, 'calculee');
    if (resultat.etat !== 'calculee') return;
    assert.deepEqual(resultat.interne.couverture, { etat: 'partielle', lus: 6, nonLus: 'inconnu' });
  } finally { dessin.restaurer(); oublierLIndexDuDocument(); }
});

for (const moment of ['page', 'compte'] as const) {
  test(`l’annulation pendant le ${moment} d’une pièce arrête le propriétaire suivant sans publication`, async () => {
    const jeton = { leve: false };
    let comptes = 0;
    let matrices = 0;
    const dessin = monterUnHoteAvecPieces({ ordre: ['B', 'A', 'B'],
      chargerLaPage: async () => { if (moment === 'page') jeton.leve = true; },
      lireLesEnfants: (nom) => { if (nom === 'B' && matrices === 2) { comptes += 1; if (moment === 'compte') jeton.leve = true; } },
    });
    oublierLIndexDuDocument();
    const annonces: string[] = [];
    try {
      const resultat = await analyserLeComposant((texte) => { annonces.push(texte); if (texte === 'Lecture des variants…') matrices += 1; }, { budgetDeLayers: 20, jeton });
      assert.deepEqual(resultat, { etat: 'annulee' });
      assert.equal(annonces.some((texte) => texte.startsWith('Écriture')), false);
      assert.equal(comptes, moment === 'page' ? 0 : 1);
    } finally { dessin.restaurer(); oublierLIndexDuDocument(); }
  });
}

test('P22 10.4e sans budget, l’annulation levée pendant la lecture des variants d’une pièce arrête l’analyse sans publication', async () => {
  const jeton = { leve: false };
  let leve = 0;
  const dessin = monterUnHoteAvecPieces({ lireLesEnfants: (nom, rang) => { if (nom === 'B' && rang === 1 && leve++ === 0) jeton.leve = true; } });
  oublierLIndexDuDocument();
  const annonces: string[] = [];
  try {
    const resultat = await analyserLeComposant((texte) => { annonces.push(texte); }, { jeton });
    assert.deepEqual(resultat, { etat: 'annulee' });
    assert.equal(annonces.some((texte) => texte.startsWith('Écriture')), false);
    // Le jeton levé n'a rien laissé dans la portée : l'analyse suivante, sans jeton, va au bout.
    jeton.leve = false;
    const suite = await analyserLeComposant(() => {}, { jeton });
    assert.equal(suite.etat, 'complete');
    assert.equal(suite.interne?.pourLaPublication.pieces.size, 1);
  } finally { dessin.restaurer(); oublierLIndexDuDocument(); }
});

/** Un variant de 3 layers : lui, son texte et un cadre vide. */
function variant(valeur: string) {
  return node('COMPONENT', `Variant=${valeur}`, [
    node('TEXT', 'Label', [], { characters: 'Label' }),
    node('FRAME', 'Fond', []),
  ], {
    layoutMode: 'HORIZONTAL',
    primaryAxisAlignItems: 'MIN',
    counterAxisAlignItems: 'CENTER',
    variantProperties: { Variant: valeur },
    boundVariables: { itemSpacing: alias('gap') },
  });
}

/** Le jeu Pastille par défaut ; un test peut poser ses propres variants et définitions. */
function monterFigma(
  variants: ReturnType<typeof node>[] = OPTIONS.map(variant),
  componentPropertyDefinitions: Record<string, unknown> = { Variant: { type: 'VARIANT', variantOptions: OPTIONS, defaultValue: 'A' } },
) {
  const componentSet = node('COMPONENT_SET', 'Pastille', variants, {
    key: 'cle-pastille',
    componentPropertyDefinitions,
    defaultVariant: variants[0],
  });
  const page = node('PAGE', 'Composants', [componentSet]);
  const collection = {
    id: 'collection',
    name: 'Tokens',
    defaultModeId: 'mode',
    modes: [{ modeId: 'mode', name: 'Défaut' }],
  };
  const gap = {
    id: 'gap',
    name: 'sizes/gap',
    variableCollectionId: 'collection',
    resolvedType: 'FLOAT',
    scopes: ['GAP'],
    valuesByMode: { mode: 8 },
  };
  const precedent = (globalThis as { figma?: unknown }).figma;
  (globalThis as { figma?: unknown }).figma = {
    currentPage: Object.assign(page, { selection: [componentSet] }),
    root: { name: 'Design System' },
    fileKey: null,
    getStyleByIdAsync: async () => null,
    variables: {
      getLocalVariableCollectionsAsync: async () => [collection],
      getLocalVariablesAsync: async () => [gap],
      getVariableByIdAsync: async () => null,
      getVariableCollectionByIdAsync: async () => collection,
    },
  };
  return () => { (globalThis as { figma?: unknown }).figma = precedent; };
}

/** Le contrat sans sa date : deux exports du même composant diffèrent par elle. */
const sansDate = (contenu: string) => contenu.replace(/"exportedAt":\s*"[^"]*"/, '"exportedAt": "-"');

/** Un variant de `layers` layers : sa racine et des cadres vides, que `lire` compte à chaque lecture de ses enfants. */
const variantDe = (id: string, layers: number, lire: (id: string) => void = () => {}) => ({
  id, type: 'COMPONENT',
  get children() { lire(id); return Array.from({ length: layers - 1 }, (_, rang) => ({ id: `${id}-${rang}`, type: 'FRAME', children: [] })); },
});

test('le budget coopératif cède pendant 90 comptes de variants et garde le préfixe de la voie synchrone', async () => {
  let horloge = 0;
  let comptes = 0;
  const variants = Array.from({ length: 90 }, (_, rang) => ({
    component: variantDe(`v-${rang}`, 1, () => { comptes += 1; horloge += 1; }),
  })) as unknown as Parameters<typeof bornerLesVariants>[0];
  const cessions: number[] = [];
  const courant = await dansUnePorteeDAnalyse({
    horloge: () => horloge, budgetDeCalculMs: 25,
    respirer: async () => { cessions.push(comptes); },
  }, () => bornerLesVariantsParTranches(variants, variants[0].component, 50, () => {}));
  assert.equal(comptes, 90);
  assert.deepEqual(cessions, [25, 50, 75]);
  const reference = bornerLesVariants(variants, variants[0].component, 50, () => {});
  assert.deepEqual(courant, reference);
});

test('le budget rend le même bilan dans une portée et hors portée, et reprend le relevé d’un variant déjà lu', async () => {
  let relevesNatifs = 0;
  const variants = Array.from({ length: 6 }, (_, rang) => ({
    component: variantDe(`b-${rang}`, rang + 1, () => { relevesNatifs += 1; }),
  })) as unknown as Parameters<typeof bornerLesVariants>[0];
  const borner = () => bornerLesVariants(variants, variants[0].component, 12, () => {});
  const horsPortee = borner();
  assert.equal(relevesNatifs, 6);
  relevesNatifs = 0;
  let dansLaPortee!: ReturnType<typeof borner>;
  let deuxieme!: ReturnType<typeof borner>;
  await dansUnePorteeDAnalyse({}, async () => { dansLaPortee = borner(); deuxieme = borner(); });
  assert.deepEqual(dansLaPortee, horsPortee);
  assert.deepEqual(deuxieme, horsPortee);
  assert.equal(relevesNatifs, 6);
  assert.deepEqual(horsPortee.bilan, { lus: 10, nonLus: 11 });
});

test('un décompte qui lève après la coupe donne le même nonLus inconnu dans une portée et hors portée, sans arrêter le budget', async () => {
  const variants = Array.from({ length: 6 }, (_, rang) => ({
    component: variantDe(`c-${rang}`, rang + 1, () => { if (rang === 4) throw new Error('illisible'); }),
  })) as unknown as Parameters<typeof bornerLesVariants>[0];
  const borner = () => bornerLesVariants(variants, variants[0].component, 7, () => {});
  const horsPortee = borner();
  let dansLaPortee!: ReturnType<typeof borner>;
  await dansUnePorteeDAnalyse({}, async () => { dansLaPortee = borner(); });
  assert.deepEqual(horsPortee.bilan, { lus: 6, nonLus: 'inconnu' });
  assert.deepEqual(dansLaPortee, horsPortee);
});

test('Q-F89-19 : un décompte qui lève avant la coupe manque ce variant et laisse lire les suivants', () => {
  const variants = Array.from({ length: 6 }, (_, rang) => ({
    component: variantDe(`d-${rang}`, 3, () => { if (rang === 2) throw new Error('illisible'); }),
  })) as unknown as Parameters<typeof bornerLesVariants>[0];
  const borne = bornerLesVariants(variants, variants[0].component, 100, () => {});
  assert.deepEqual(borne.gardes.map((entree) => entree.component.id), ['d-0', 'd-1', 'd-3', 'd-4', 'd-5']);
  assert.deepEqual(borne.bilan, { lus: 15, nonLus: 'inconnu' });
});

test('Q-F89-19 : le variant de référence se lit sans borne, et le décompte s’arrête à une instance sous la racine', () => {
  const instance = { id: 'i', type: 'INSTANCE', get children() { throw new Error('une instance ne se descend pas'); } };
  const variants = [
    { component: { id: 'premier', type: 'COMPONENT', children: Array.from({ length: 2600 }, (_, rang) => ({ id: `p-${rang}`, type: 'FRAME', children: [] })) } },
    { component: { id: 'avec-instance', type: 'COMPONENT', children: [instance] } },
    { component: variantDe('suivant', 2) },
  ] as unknown as Parameters<typeof bornerLesVariants>[0];
  const borne = bornerLesVariants(variants, variants[0].component, 2000, () => {});
  assert.deepEqual(borne.gardes.map((entree) => entree.component.id), ['premier']);
  assert.deepEqual(borne.bilan, { lus: 2601, nonLus: 4 });
});

test('Q-F89-19 : le relevé et le moteur comptent les layers d’un variant avec la même fonction', () => {
  const enfants = [{ id: 'a', type: 'FRAME', children: [{ id: 'a1', type: 'TEXT', children: [] }] }, { id: 'inst', type: 'INSTANCE', children: [{ id: 'dedans', type: 'FRAME', children: [] }] }];
  const racine = { id: 'racine', type: 'COMPONENT', children: enfants };
  const etapes = [...parcourirLesLayers<{ id: string; type: string; children: unknown[] }>(racine, (noeud) => noeud.children as never, (noeud) => noeud.type === 'INSTANCE')];
  assert.deepEqual(etapes.map(({ noeud, parent, frontiere }) => [noeud.id, parent, frontiere]), [['racine', null, false], ['a', 'racine', false], ['a1', 'a', false], ['inst', 'racine', true]]);
  const borne = bornerLesVariants([{ component: racine }] as never, racine as never, 100, () => {});
  assert.equal(borne.bilan, null);
  const serre = bornerLesVariants([{ component: racine }, { component: racine }] as never, racine as never, 4, () => {});
  assert.deepEqual(serre.bilan, { lus: 4, nonLus: 4 });
});

test('le budget interrompt son décompte dès le retour de la pause annulée', async () => {
  let horloge = 0;
  let comptes = 0;
  const jeton = { leve: false };
  const variants = Array.from({ length: 90 }, (_, rang) => ({
    component: variantDe(`v-${rang}`, 1, () => { comptes += 1; horloge += 1; }),
  })) as unknown as Parameters<typeof bornerLesVariants>[0];
  await assert.rejects(dansUnePorteeDAnalyse({
    jeton, horloge: () => horloge, budgetDeCalculMs: 25,
    respirer: async () => { jeton.leve = true; },
  }, () => bornerLesVariantsParTranches(variants, variants[0].component, 50, () => {})), AnalyseAnnulee);
  assert.equal(comptes, 25);
});

test('sans budget ni jeton, l’analyse rend la sortie de l’export, complète', async () => {
  const restaurer = monterFigma();
  try {
    const attendu = await handleExportComponent();
    const resultat = await analyserLeComposant();
    assert.equal(resultat.etat, 'complete');
    if (resultat.etat !== 'complete') return;
    assert.equal(sansDate(resultat.export.content), sansDate(attendu.content));
    assert.deepEqual(resultat.export.warnings, attendu.warnings);
    assert.equal(JSON.parse(resultat.export.content).variants.length, OPTIONS.length);
  } finally { restaurer(); }
});

test('un budget qui couvre tous les variants rend la même sortie, complète', async () => {
  const restaurer = monterFigma();
  try {
    const attendu = await handleExportComponent();
    const resultat = await analyserLeComposant(undefined, { budgetDeLayers: BUDGET_DE_LAYERS_PAR_DEFAUT });
    assert.equal(resultat.etat, 'complete');
    if (resultat.etat !== 'complete') return;
    assert.equal(sansDate(resultat.export.content), sansDate(attendu.content));
  } finally { restaurer(); }
});

test('un budget dépassé arrête la lecture des variants et compte les layers lus et non lus', async () => {
  const restaurer = monterFigma();
  try {
    // 3 layers par variant : 7 en laissent lire deux, et deux restent, soit 6 layers.
    const resultat = await analyserLeComposant(() => {}, { budgetDeLayers: 7, publier: false });
    assert.equal(resultat.etat, 'calculee');
    if (resultat.etat !== 'calculee') return;
    assert.deepEqual(resultat.interne.couverture, { etat: 'partielle', lus: 6, nonLus: 6 });
    assert.equal(resultat.interne.pourLaPublication.extracted.variants.length, 2);
    // Rien n'est inventé pour la partie non lue : aucun point ne nomme les variants C et D.
    assert.ok(!resultat.interne.warnings.some((message) => /Variant=[CD]/.test(message)));
  } finally { restaurer(); }
});

test('un budget plus petit que le variant de référence lit ce variant seul', async () => {
  const restaurer = monterFigma();
  try {
    const resultat = await analyserLeComposant(() => {}, { budgetDeLayers: 1, publier: false });
    assert.equal(resultat.etat, 'calculee');
    if (resultat.etat !== 'calculee') return;
    assert.deepEqual(resultat.interne.couverture, { etat: 'partielle', lus: 3, nonLus: 9 });
    assert.equal(resultat.interne.pourLaPublication.extracted.variants.length, 1);
  } finally { restaurer(); }
});

test('un compte impossible des variants non lus se dit inconnu', async () => {
  const restaurer = monterFigma();
  try {
    const set = (globalThis as any).figma.currentPage.selection[0];
    const enfants = set.children[3].children;
    // Seul le décompte du budget voit Figma refuser le parcours de ce variant : le reste de l'analyse le lit.
    Object.defineProperty(set.children[3], 'children', { get() { if (new Error().stack?.includes('compterLesLayers')) throw new Error('illisible'); return enfants; } });
    const resultat = await analyserLeComposant(() => {}, { budgetDeLayers: 7, publier: false });
    assert.equal(resultat.etat, 'calculee');
    if (resultat.etat !== 'calculee') return;
    assert.deepEqual(resultat.interne.couverture, { etat: 'partielle', lus: 6, nonLus: 'inconnu' });
  } finally { restaurer(); }
});

test('un jeton levé pendant l’analyse la rend annulée, sans exception ni point', async () => {
  const restaurer = monterFigma();
  try {
    const jeton = { leve: false };
    const resultat = await analyserLeComposant(
      async (etape) => { if (etape.startsWith('Lecture des composants')) jeton.leve = true; },
      { jeton },
    );
    assert.deepEqual(resultat, { etat: 'annulee' });
  } finally { restaurer(); }
});

test('un jeton levé pendant le décompte du budget rend l’analyse annulée', async () => {
  const restaurer = monterFigma();
  try {
    const jeton = { leve: false };
    const set = (globalThis as any).figma.currentPage.selection[0];
    const enfants = set.children[1].children;
    Object.defineProperty(set.children[1], 'children', { get() { jeton.leve = true; return enfants; } });
    const resultat = await analyserLeComposant(undefined, { jeton, budgetDeLayers: 7 });
    assert.deepEqual(resultat, { etat: 'annulee' });
  } finally { restaurer(); }
});

test('un jeton jamais levé laisse l’analyse aller au bout', async () => {
  const restaurer = monterFigma();
  try {
    const resultat = await analyserLeComposant(undefined, { jeton: { leve: false } });
    assert.equal(resultat.etat, 'complete');
  } finally { restaurer(); }
});

test('un point de respiration lève sur un jeton levé, avant la fin du budget de calcul', async () => {
  const jeton = { leve: false };
  await dansUnePorteeDAnalyse({ jeton }, async () => {
    await respirerSiBesoin();
    jeton.leve = true;
    await assert.rejects(respirerSiBesoin(), AnalyseAnnulee);
  });
});

for (const passe of ['signature', 'élision', 'compaction', 'sérialisation'] as const) {
  test(`${passe} découpe un bloc croissant et conserve la sortie synchrone`, async () => {
    for (const nombre of [128, 256]) {
      let lectures = 0;
      const bloc = { valeurs: Array.from({ length: nombre }, (_, rang) => ({ get valeur() { lectures += 1; return rang; } })) };
      const extrait = {
        nodeId: 'v', figmaName: 'Etat=Repos', values: { etat: 'repos' },
        structure: { children: Array.from({ length: nombre }, (_, rang) => ({ get slot() { lectures += 1; return `s${rang}`; } })) },
        typography: [], composes: [], icons: {}, paintPlacements: { fills: {}, strokes: {} },
      } as unknown as ExtractedContractVariant;
      const reference = () => passe === 'signature' ? signature(bloc)
        : passe === 'élision' ? elideNeutrals(bloc)
          : passe === 'compaction' ? compactVariants([extrait], []) : serializeJson({ catalogue: { entree: bloc } });
      const calcul = (): Generator<void, unknown> => passe === 'signature' ? signatureParEtapes(bloc)
        : passe === 'élision' ? elideNeutralsParEtapes(bloc)
          : passe === 'compaction' ? compactVariantsParEtapes([extrait], []) : serializeJsonParEtapes({ catalogue: { entree: bloc } });
      const attendu = reference();
      assert.equal(lectures, nombre);
      lectures = 0;
      const parEtapes = calcul();
      let avant = 0;
      let etape = parEtapes.next();
      while (!etape.done) {
        assert.ok(lectures - avant <= 1, `${passe}: ${lectures - avant} lectures dans une avancée`);
        avant = lectures;
        etape = parEtapes.next();
      }
      assert.deepEqual(etape.value, attendu);
      lectures = 0;
      let precedent = 0;
      const cessions: number[] = [];
      const courant = await dansUnePorteeDAnalyse({
        horloge: () => lectures, budgetDeCalculMs: 25,
        respirer: async () => {
          cessions.push(lectures);
          assert.ok(lectures - precedent <= 25);
          precedent = lectures;
        },
      }, () => calculerParTranches(calcul()));
      assert.deepEqual(courant, attendu);
      assert.equal(cessions[0], 25);
      assert.equal(lectures, nombre);
      lectures = 0;
      const jeton = { leve: false };
      await assert.rejects(dansUnePorteeDAnalyse({
        jeton, horloge: () => lectures, budgetDeCalculMs: 25,
        respirer: async () => { jeton.leve = true; },
      }, () => calculerParTranches(calcul())), AnalyseAnnulee);
      assert.equal(lectures, 25);
    }
  });
}

test('la fin du moteur conserve le contrat avec cessions et annule avant de le rendre', async () => {
  const restaurer = monterFigma();
  try {
    const attendu = await analyserLeComposant();
    assert.equal(attendu.etat, 'complete');
    if (attendu.etat !== 'complete') return;
    let ecriture = false;
    let horloge = 0;
    let cessions = 0;
    const annoncer = (message: string) => { if (message.startsWith('Écriture')) ecriture = true; };
    const courant = await analyserLeComposant(annoncer, {
      horloge: () => ecriture ? horloge++ : 0, budgetDeCalculMs: 25,
      respirer: async () => { assert.equal(ecriture, true); cessions += 1; },
    });
    assert.ok(cessions > 0);
    assert.equal(courant.etat, 'complete');
    if (courant.etat !== 'complete') return;
    assert.equal(sansDate(courant.export.content), sansDate(attendu.export.content));
    assert.deepEqual(courant.export.warnings, attendu.export.warnings);
    ecriture = false;
    horloge = 0;
    const jeton = { leve: false };
    const annule = await analyserLeComposant(annoncer, {
      jeton, horloge: () => ecriture ? horloge++ : 0, budgetDeCalculMs: 25,
      respirer: async () => { jeton.leve = true; },
    });
    assert.deepEqual(annule, { etat: 'annulee' });
  } finally { restaurer(); }
});

for (const passe of ['variables', 'calques', 'instances', 'liaisons', 'matrice', 'combinaisons', 'échantillons'] as const) {
  test(`la passe ${passe} cède pendant 128 puis 256 lectures et conserve son résultat`, async () => {
    for (const nombre of [128, 256]) {
      let lectures = 0;
      const variables = Array.from({ length: nombre }, (_, rang) => ({
        id: `v${rang}`, variableCollectionId: 'c', get name() { lectures += 1; return `groupe/v${rang}`; },
      })) as Variable[];
      const enfants = Array.from({ length: nombre }, (_, rang) => {
        const enfant = node(passe === 'instances' ? 'INSTANCE' : 'TEXT', `n`, [], { characters: 'Label' });
        Object.defineProperty(enfant, passe === 'liaisons' ? 'componentPropertyReferences' : passe === 'échantillons' ? 'characters' : 'visible', {
          get() { lectures += 1; return passe === 'liaisons' ? { characters: 'Label#1' } : passe === 'échantillons' ? `Texte${rang}` : passe !== 'instances'; },
        });
        return enfant;
      });
      const composant = node('COMPONENT', 'Seul', enfants);
      const matrice = { axes: [], variants: [{ component: composant, values: {} }] };
      const variants = Array.from({ length: nombre }, (_, rang) => {
        const variant = node('COMPONENT', `State=V${rang}, Size=M`);
        Object.defineProperty(variant, 'variantProperties', { get() { lectures += 1; return { State: `V${rang}`, Size: 'M' }; } });
        return variant;
      });
      const jeu = node('COMPONENT_SET', 'Jeu', variants, { componentPropertyDefinitions: {
        State: { type: 'VARIANT', defaultValue: 'V0', variantOptions: ['V0'] },
        Size: { type: 'VARIANT', defaultValue: 'M', variantOptions: ['M', 'L'] },
      } });
      const reference = () => passe === 'variables' ? indexVariables(variables, new Map())
        : passe === 'calques' ? getAllNodes(composant)
          : passe === 'instances' ? contientUneInstanceRendue(composant)
            : passe === 'matrice' ? buildVariantMatrix(jeu, new Map([['state', 'status']]))
              : passe === 'combinaisons' ? findMissingVariantCombinations(jeu)
                : passe === 'échantillons' ? extractVariantSample({ component: composant, paths: new Map() }, undefined, new Set(), new Map(), new Map())
            : extractPropertyBindings(matrice, new Map([['Label#1', 'label']]), []);
      const calcul = (): Generator<void, unknown> => passe === 'variables' ? indexVariablesParEtapes(variables, new Map())
        : passe === 'calques' ? getAllNodesParEtapes(composant)
          : passe === 'instances' ? contientUneInstanceRendueParEtapes(composant)
            : passe === 'matrice' ? buildVariantMatrixParEtapes(jeu, new Map([['state', 'status']]))
              : passe === 'combinaisons' ? findMissingVariantCombinationsParEtapes(jeu)
                : passe === 'échantillons' ? extractVariantSampleParEtapes({ component: composant, paths: new Map() }, undefined, new Set(), new Map(), new Map())
            : extractPropertyBindingsParEtapes(matrice, new Map([['Label#1', 'label']]), []);
      const attendu = reference();
      if (passe === 'échantillons') assert.equal((attendu as { text?: unknown[] }).text?.length, nombre);
      assert.equal(lectures, nombre);
      lectures = 0;
      let precedent = 0;
      const cessions: number[] = [];
      const courant = await dansUnePorteeDAnalyse({
        horloge: () => lectures, budgetDeCalculMs: 25,
        respirer: async () => { cessions.push(lectures); assert.ok(lectures - precedent <= 25); precedent = lectures; },
      }, () => calculerParTranches(calcul()));
      assert.deepEqual(courant, attendu);
      assert.equal(cessions[0], 25);
      lectures = 0;
      const jeton = { leve: false };
      await assert.rejects(dansUnePorteeDAnalyse({
        jeton, horloge: () => lectures, budgetDeCalculMs: 25, respirer: async () => { jeton.leve = true; },
      }, () => calculerParTranches(calcul())), AnalyseAnnulee);
      assert.equal(lectures, 25);
    }
  });
}

test('le moteur annule pendant son index des variables locales', async () => {
  const restaurer = monterFigma();
  try {
    const api = (globalThis as any).figma.variables;
    const [modele] = await api.getLocalVariablesAsync();
    let lectures = 0;
    api.getLocalVariablesAsync = async () => Array.from({ length: 256 }, (_, rang) => ({
      ...modele, id: `v${rang}`, get name() { lectures += 1; return `groupe/v${rang}`; },
    }));
    const jeton = { leve: false };
    const issue = await analyserLeComposant(undefined, {
      jeton, horloge: () => lectures, budgetDeCalculMs: 25, respirer: async () => { jeton.leve = true; },
    });
    assert.deepEqual(issue, { etat: 'annulee' });
    assert.equal(lectures, 25);
  } finally { restaurer(); }
});

// Régression de l'audit analyse-du-composant-socle-013 : avec un budget qui coupe la matrice, le modèle d'états garde l'axe que le
// modèle de propriétés a réservé sur toutes les valeurs déclarées.
for (const budget of [undefined, 1] as const) {
  test(`budget ${budget ?? 'absent'} : props et stateModel lisent le même axe d'états`, async () => {
    const variantDEtats = (state: string, etat: string) => node('COMPONENT', `State=${state}, Etat=${etat}`, [], {
      layoutMode: 'HORIZONTAL', primaryAxisAlignItems: 'MIN', counterAxisAlignItems: 'CENTER', variantProperties: { State: state, Etat: etat },
    });
    const restaurer = monterFigma([variantDEtats('Default', 'Normal'), variantDEtats('Hover', 'Normal'), variantDEtats('Default', 'Disabled')], {
      State: { type: 'VARIANT', variantOptions: ['Default', 'Hover'], defaultValue: 'Default' },
      Etat: { type: 'VARIANT', variantOptions: ['Normal', 'Disabled'], defaultValue: 'Normal' },
    });
    oublierLIndexDuDocument();
    try {
      const resultat = await analyserLeComposant(() => {}, { budgetDeLayers: budget, publier: false });
      assert.equal(resultat.etat, 'calculee');
      if (resultat.etat !== 'calculee') return;
      const interne = resultat.interne as unknown as { couverture: { etat: string }; props: Record<string, { type: string } | undefined>; stateModel?: { axis: string } | null };
      if (budget === 1) assert.equal(interne.couverture.etat, 'partielle');
      // Etat porte la valeur désactivée : les props le réservent et publient State en enum, le modèle d'états lit le même axe.
      assert.equal(interne.props.state?.type, 'enum');
      assert.equal(interne.props.etat, undefined);
      assert.equal(interne.stateModel?.axis, 'etat');
    } finally { restaurer(); oublierLIndexDuDocument(); }
  });
}
