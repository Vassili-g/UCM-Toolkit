/** Le relevé des propriétaires de pièces, de leurs variants non posés et du budget partagé avec l'hôte. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerOublis, type CatalogueDeReference, type ReleveDeComposant, type VariantLu } from '@ucm-kit/core/controles';
import { creerInventairesDeLaDemande, creerMemoireDeChamps } from 'ucm-plugin-socle/src/composant/analyse/inventaires';
import type { NoeudLu } from '../src/consommateurs';
import { lireLeReleve, type OptionsDuReleve } from '../src/releveDuComposant';
import { catalogueDeFigma, LECTEURS_DE_FIGMA, prelireLeReleve } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';
import { atelierDeCalques, collectionFigma, portDeTest, variableFigma } from './figmaDeTest';

const globale = globalThis as { figma?: unknown };

function dessin() {
  const atelier = atelierDeCalques({ recherches: true, permises: ['loadAsync', 'on', 'off'] });
  const variables = portDeTest([collectionFigma('composants', 'components', ['Value'], ['gap'])], [
    variableFigma('gap', 'composants', 'Hote/Size/Large/gap', 'FLOAT', { 'composants:Value': 8 }),
  ]);
  const port = atelier.port(variables.port);
  const boite = { x: 0, y: 0, width: 40, height: 24 };
  const instance = (id: string, maitre: NoeudLu, champs: Record<string, unknown> = {}) => atelier.calque(id, 'INSTANCE', { absoluteBoundingBox: boite, getMainComponentAsync: async () => maitre, ...champs });
  const piece = (id: string, nombre = 3, enfants?: (rang: number) => NoeudLu[], champs: Record<string, unknown> = {}) => {
    const variants = Array.from({ length: nombre }, (_, rang) => atelier.calque(`${id}-${rang}`, 'COMPONENT', {
      name: `Size=${['Small', 'Medium', 'Large'][rang] ?? rang}`, key: `cle-${id}-${rang}`, absoluteBoundingBox: boite,
    }, enfants?.(rang) ?? [atelier.calque(`${id}-${rang}-contenu`, 'FRAME', {
      layoutMode: 'HORIZONTAL', itemSpacing: 8, paddingLeft: 5, absoluteBoundingBox: boite,
      boundVariables: rang === 2 ? { itemSpacing: { type: 'VARIABLE_ALIAS', id: 'gap' } } : {},
      fills: [{ type: 'SOLID', color: { r: 0.2, g: 0.3, b: 0.4 } }],
    })]));
    const definition = Object.defineProperties({
      name: `.${id}`, key: `cle-${id}`,
      componentPropertyDefinitions: { Size: { type: 'VARIANT', defaultValue: 'Small', variantOptions: ['Small', 'Medium', 'Large'].slice(0, nombre) } },
    }, Object.getOwnPropertyDescriptors(champs));
    const jeu = atelier.calque(id, 'COMPONENT_SET', definition, variants);
    return { jeu, variants };
  };
  const hote = (poses: NoeudLu[][]) => atelier.calque('hote', 'COMPONENT_SET', { name: 'Hote', key: 'cle-hote' }, poses.map((enfants, rang) =>
    atelier.calque(`hote-${rang}`, 'COMPONENT', { name: `State=${rang}`, absoluteBoundingBox: boite }, enfants)));
  const relever = async (jeu: NoeudLu, options: OptionsDuReleve = {}): Promise<ReleveDeComposant> => {
    const issue = await lireLeReleve(port, jeu, { champs: creerMemoireDeChamps(), ...options });
    assert.equal(issue.statut, 'lu');
    if (issue.statut !== 'lu') throw new Error('relevé attendu');
    return issue.releve;
  };
  return { atelier, variables, port, instance, piece, hote, relever };
}

test('T81-1 les trois variants de pièce gardent leurs layers complets sans entrer dans la matrice de l’hôte', async () => {
  const d = dessin();
  const p = d.piece('Fourreau');
  const releve = await d.relever(d.hote([[d.instance('pose', p.variants[0])]]));
  assert.deepEqual(releve.jeu, { id: 'hote', cle: 'cle-hote', nom: 'Hote' });
  assert.deepEqual(releve.variants.map(({ id }) => id), ['hote-0']);
  const piece = releve.wrappers?.[0];
  assert.equal(piece?.id, 'Fourreau');
  const dernier = piece?.variants[2] as VariantLu | undefined;
  assert.deepEqual(dernier?.layers.map(({ id, parent }) => [id, parent]), [['Fourreau-2', null], ['Fourreau-2-contenu', 'Fourreau-2']]);
  const contenu = dernier!.layers[1];
  assert.equal(contenu.liaisons[0].variable.nom, 'Hote/Size/Large/gap');
  assert.equal(contenu.peintures[0].couleur?.r, 0.2);
  assert.ok(contenu.valeursEnDur.some(({ champ, valeur }) => champ === 'paddingLeft' && valeur === 5));
  assert.deepEqual(dernier!.modesEffectifs, {});
});

test('T81-2 deux maîtres du même set se dédupliquent par propriétaire et un set homonyme reste distinct', async () => {
  const d = dessin();
  let definitionsLues = 0;
  const p = d.piece('P', 2, undefined, { get componentPropertyDefinitions() { definitionsLues += 1; return {}; } });
  const homonyme = d.piece('Autre', 1, undefined, { name: '.P' });
  const releve = await d.relever(d.hote([[d.instance('p1', p.variants[0]), d.instance('p2', p.variants[1]), d.instance('p3', homonyme.variants[0])]]));
  assert.deepEqual(releve.wrappers?.map(({ id }) => id), ['P', 'Autre']);
  assert.equal(definitionsLues, 1);
  assert.equal(releve.lecture.layersLus, 10);
});

test('T81-3 les rencontres B A B donnent B A puis C rencontré seulement dans le troisième variant de B', async () => {
  const d = dessin();
  const c = d.piece('C', 1);
  const b = d.piece('B', 3, (rang) => rang === 2 ? [d.instance('c-dans-b', c.variants[0])] : []);
  const a = d.piece('A', 1);
  const releve = await d.relever(d.hote([[d.instance('b1', b.variants[0]), d.instance('a1', a.variants[0]), d.instance('b2', b.variants[1])]]));
  assert.deepEqual(releve.wrappers?.map(({ id }) => id), ['B', 'A', 'C']);
});

for (const [budget, lus, nonLus, variantsDePiece] of [[7, 6, 4, 1], [4, 4, 6, 0], [10, 10, 0, 3]]) {
  test(`T81-4 le budget commun ${budget} admet ${lus} layers et en laisse ${nonLus}`, async () => {
    const d = dessin();
    const p = d.piece('P');
    const releve = await d.relever(d.hote([[d.instance('p1', p.variants[0])], [d.instance('p2', p.variants[0])]]), { budgetDeLayers: budget });
    assert.deepEqual([releve.lecture.layersLus, releve.lecture.layersNonLus], [lus, nonLus]);
    assert.equal(releve.wrappers?.[0]?.variants.length ?? 0, variantsDePiece);
    assert.equal(releve.variants.length, 2);
    assert.deepEqual(releve.lecture.manquees, []);
  });
}

test('T81-5 un compte de pièce refusé laisse le bilan inconnu et les variants suivants se lisent avant la coupe', async () => {
  const d = dessin();
  const p = d.piece('P', 3, (rang) => [d.atelier.calque(`contenu-${rang}`, 'FRAME', rang === 1
    ? { get children() { throw new Error('compte refusé'); } }
    : {})]);
  const releve = await d.relever(d.hote([[d.instance('p1', p.variants[0])]]));
  assert.equal(releve.lecture.layersNonLus, 'inconnu');
  assert.deepEqual(releve.wrappers?.[0].variants.map(({ id }) => id), ['P-0', 'P-2']);
  assert.ok(releve.lecture.manquees.some(({ layer, champ }) => layer === 'P-1' && champ === 'children'));
});

test('T81-6 une pièce composant seul garde son propriétaire et sa propre référence ne crée pas de boucle', async () => {
  const d = dessin();
  let maitre: NoeudLu;
  const retour = d.atelier.calque('retour', 'INSTANCE', { getMainComponentAsync: async () => maitre });
  maitre = d.atelier.calque('seule', 'COMPONENT', { name: '.Seule', key: 'cle-seule' }, [retour]);
  const releve = await d.relever(d.hote([[d.instance('pose', maitre)]]));
  assert.deepEqual(releve.wrappers?.map(({ id }) => id), ['seule']);
  assert.deepEqual(releve.wrappers?.[0].variants.map(({ id }) => id), ['seule']);
  assert.equal(releve.lecture.layersLus, 4);
});

test('T81-8 le token du variant non posé appartient à l’hôte et C32 comme C83 gardent les axes de la pièce', async () => {
  const d = dessin();
  const p = d.piece('P');
  const releve = await d.relever(d.hote([[d.instance('pose', p.variants[0], { isExposedInstance: false })]]));
  const catalogue: CatalogueDeReference = {
    version: 1, library: null,
    collections: [{ cle: 'composants', nom: 'components', role: 'components', modes: [{ id: 'Value', nom: 'Value' }], etat: 'lue' }],
    variables: [{ cle: 'cle-gap', nom: 'Hote/Size/Large/gap', collection: 'composants', type: 'FLOAT', etat: 'presente' }],
  };
  const constats = controlerOublis(releve, catalogue);
  assert.deepEqual(constats.filter(({ code }) => code === 'C32'), []);
  assert.deepEqual(constats.filter(({ code }) => code === 'C83').map(({ layers, faits }) => [layers, faits.composant, faits.proprietes]), [[['pose'], 'Hote', 'Size']]);
  assert.equal(releve.proprietes.length, 0);
});

test('T81-9 le maître attend la préparation de sa page avant de lire ses children et une annulation arrête le relevé', async () => {
  const d = dessin();
  let chargee = false;
  let lecturesAvantChargement = 0;
  const contenu = d.atelier.calque('contenu', 'FRAME');
  const maitre = d.atelier.calque('maitre', 'COMPONENT', {
    name: '.P', get children() { if (!chargee) lecturesAvantChargement += 1; return [contenu]; },
  }, [contenu]);
  const jeu = d.hote([[d.instance('pose', maitre)]]);
  let preparations = 0;
  const preparerLeMaitre = async () => { preparations += 1; chargee = true; };
  const releve = await d.relever(jeu, { preparerLeMaitre });
  assert.equal(lecturesAvantChargement, 0);
  assert.equal(preparations, 1);
  assert.equal(releve.wrappers?.[0].id, 'maitre');
  const jeton = { leve: false };
  const issue = await lireLeReleve(d.port, jeu, { jeton, preparerLeMaitre: async () => { jeton.leve = true; } });
  assert.deepEqual(issue, { statut: 'annule' });
});

test('T81-10 la prélecture reprend la variable du variant de pièce non posé sans doubler les appels', async () => {
  const d = dessin();
  const p = d.piece('P');
  const hote = d.hote([[d.instance('pose', p.variants[0])]]);
  const retenu = await d.relever(hote);
  d.variables.appels.clear();
  const inventaires = creerInventairesDeLaDemande({ ressources: { lectures: () => d.port.variables } });
  const contexte = { figma: { variables: d.port.variables } } as unknown as Contexte;
  const sujet = { cle: 'cle-hote', noeud: hote, noeuds: [hote.id] };
  await prelireLeReleve(retenu, sujet, contexte, { leve: false }, inventaires);
  await prelireLeReleve(retenu, sujet, contexte, { leve: false }, inventaires);
  assert.equal(d.variables.appels.get('gap'), 1);
  assert.equal(d.variables.appels.get('collection:composants'), 1);
});

test('T81-10 le catalogue lit par identifiant la variable du maître de pièce sans import ni liste locale doublée', async () => {
  const d = dessin();
  const p = d.piece('P');
  const releve = await d.relever(d.hote([[d.instance('pose', p.variants[0])]]));
  d.variables.appels.clear();
  const contexte = { figma: {
    variables: d.port.variables, root: { getSharedPluginData: () => '' },
    teamLibrary: {
      async getAvailableLibraryVariableCollectionsAsync() { return [{ key: 'cle-composants', name: 'components', libraryName: 'Library inventée' }]; },
      async getVariablesInLibraryCollectionAsync() { return [{ key: 'cle-gap', name: 'Hote/Size/Large/gap', resolvedType: 'FLOAT' }]; },
    },
  } } as unknown as Contexte;
  const inventaires = creerInventairesDeLaDemande();
  const catalogue = await catalogueDeFigma(releve, { leve: false }, contexte, undefined, undefined, inventaires);
  assert.equal(catalogue.variables.find(({ cle }) => cle === 'cle-gap')?.etat, 'presente');
  assert.equal(d.variables.appels.get('gap'), 1);
  assert.equal(d.variables.appels.get('import:cle-gap'), undefined);
  assert.equal(d.variables.appels.get('local:variables'), undefined);
});

test('T81-9 le sandbox charge seulement la page de pièce avant les variants et réutilise ses noms de règles', async (t) => {
  const d = dessin();
  let chargee = false;
  let pagesChargees = 0;
  let abonnements = 0;
  let piece: ReturnType<typeof d.piece>;
  piece = d.piece('P', 3, undefined, { get children() {
    assert.ok(chargee, 'les children du set de pièce attendent sa page');
    return piece.variants;
  } });
  d.atelier.calque('page-piece', 'PAGE', { async loadAsync() { pagesChargees += 1; chargee = true; }, on() { abonnements += 1; }, off() {} }, [piece.jeu]);
  d.atelier.calque('page-inutile', 'PAGE', { async loadAsync() { throw new Error('page inutile chargée'); } });
  const hote = d.hote([[d.instance('pose1', piece.variants[0]), d.instance('pose2', piece.variants[1])]]);
  const avant = globale.figma;
  const figma = { root: { documentColorProfile: 'SRGB' }, skipInvisibleInstanceChildren: false, variables: d.port.variables,
    getNodeByIdAsync: d.port.getNodeByIdAsync, getStyleByIdAsync: d.port.getStyleByIdAsync } as unknown as PluginAPI;
  globale.figma = figma;
  t.after(() => { globale.figma = avant; });
  const inventaires = creerInventairesDeLaDemande();
  const issue = await LECTEURS_DE_FIGMA.releve({ cle: 'cle-hote', noeud: hote, noeuds: [hote.id] }, { leve: false }, { figma } as Contexte, undefined, undefined, inventaires);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  assert.equal(issue.releve.wrappers?.[0].variants.length, 3);
  assert.equal(pagesChargees, 1);
  assert.deepEqual(inventaires.nomsDeLaPage({ id: 'page-piece' }, () => { throw new Error('noms relus'); }), new Set());
  assert.equal(inventaires.pagesDeLaDemande.size, 1, 'le moteur reprend cette promesse de page');
  assert.equal(abonnements, 0, 'la page de la demande ne s’abonne à aucun changement');
  const suivante = await LECTEURS_DE_FIGMA.releve({ cle: 'cle-hote', noeud: hote, noeuds: [hote.id] }, { leve: false }, { figma } as Contexte, undefined, undefined, creerInventairesDeLaDemande());
  assert.equal(suivante.statut, 'lu');
  assert.equal(pagesChargees, 2, 'la demande suivante recharge la page : aucune mémoire ne survit à la demande');
});

test('T81-2 le propriétaire de pièce relit son parent par la mémoire de champs du relevé', async () => {
  const d = dessin();
  let parentsLus = 0;
  const maitre = d.atelier.calque('seule', 'COMPONENT', {
    name: '.Seule', key: 'cle-seule', get parent() { parentsLus += 1; return null; },
  });
  const champs = creerMemoireDeChamps();
  champs(maitre, 'parent');
  parentsLus = 0;
  const releve = await d.relever(d.hote([[d.instance('pose', maitre)]]), { champs });
  assert.equal(releve.wrappers?.[0].id, 'seule');
  assert.equal(parentsLus, 1, 'seule la copie du fait de maître lit encore le parent natif');
});

test('10.4d : une pièce imbriquée sur trois niveaux entre au relevé, chaque variant une seule fois dans le budget', async () => {
  const d = dessin();
  const profonde = d.piece('D', 3);
  const c = d.piece('C', 3, (rang) => rang === 2 ? [d.instance('d-dans-c', profonde.variants[0])] : []);
  const b = d.piece('B', 3, (rang) => rang === 1 ? [d.instance('c-dans-b', c.variants[0])] : []);
  const a = d.piece('A', 1);
  const releve = await d.relever(d.hote([[d.instance('b1', b.variants[0]), d.instance('a1', a.variants[0])]]));
  assert.deepEqual(releve.wrappers?.map(({ id, variants }) => [id, variants.length]), [['B', 3], ['A', 1], ['C', 3], ['D', 3]]);
  assert.deepEqual(releve.lecture.manquees, []);
  const deuxPoses = await d.relever(d.hote([[d.instance('b1', b.variants[0]), d.instance('a1', a.variants[0]), d.instance('b2', b.variants[1])]]));
  assert.equal(deuxPoses.lecture.layersLus, releve.lecture.layersLus + 1, 'une pose de plus compte son seul layer d’hôte : les variants de la pièce ne se relisent pas');
});

test('10.4d : une pièce d’une autre library entre au relevé comme distante, une pièce masquée aussi, une instance détachée ou sans maître n’en crée aucune', async () => {
  const d = dessin();
  const boite = { x: 0, y: 0, width: 40, height: 24 };
  const variant = d.atelier.calque('R-0', 'COMPONENT', { name: 'Size=Small', key: 'cle-R-0', remote: true, absoluteBoundingBox: boite }, [d.atelier.calque('R-0-contenu', 'FRAME', { layoutMode: 'HORIZONTAL', itemSpacing: 8, absoluteBoundingBox: boite })]);
  d.atelier.calque('R', 'COMPONENT_SET', { name: '.R', key: 'cle-R', remote: true, componentPropertyDefinitions: {} }, [variant]);
  const masquee = d.piece('M', 1);
  const detachee = d.atelier.calque('detache', 'FRAME', { name: '.P' });
  const sansMaitre = d.atelier.calque('sans-maitre', 'INSTANCE', { getMainComponentAsync: async () => null });
  const releve = await d.relever(d.hote([[d.instance('distante', variant), d.instance('cachee', masquee.variants[0], { visible: false }), detachee, sansMaitre]]));
  assert.deepEqual(releve.wrappers?.map(({ id }) => id), ['R', 'M']);
  const layers = releve.variants[0].layers;
  assert.deepEqual([layers.find(({ id }) => id === 'distante')?.instanceDe?.distante, layers.find(({ id }) => id === 'cachee')?.visible], [true, false]);
  assert.ok(layers.filter(({ id }) => id === 'detache' || id === 'sans-maitre').every(({ instanceDe }) => instanceDe === undefined));
});

test('10.4d : un hôte posé dans sa propre pièce ne devient pas sa propre pièce', async () => {
  const d = dessin();
  let hote: NoeudLu | undefined;
  const p = d.piece('P', 2, (rang) => rang === 0 ? [d.atelier.calque('retour', 'INSTANCE', { getMainComponentAsync: async () => hote })] : []);
  const jeu = d.hote([[d.instance('pose', p.variants[0])]]);
  hote = (jeu as unknown as { children: NoeudLu[] }).children[0];
  const releve = await d.relever(jeu);
  assert.deepEqual(releve.wrappers?.map(({ id }) => id), ['P']);
});
