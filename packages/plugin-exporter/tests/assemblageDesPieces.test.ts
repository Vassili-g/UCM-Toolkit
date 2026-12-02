/**
 * L'assemblage du contrat 15.0 d'un hôte à pièces (P22, case 5.3, FORME-CONTRAT-15 §2.1 à §2.4, §2.7 pour les clés, §5.2 et F28).
 *
 * `assemblerEn15` range l'hôte à la racine, une entrée de `pieces` par pièce citée et un renvoi par occurrence, dans les mêmes
 * catalogues. `publierLeContrat` publie ce contrat : chaque test lit aussi la sortie publiée du même document.
 *
 * Les dessins sont ceux des laboratoires, aux noms inventés ; aucun contrat commité. Le jugement des couleurs d'une pièce (5.4), le
 * routage des icônes d'une dépendance (5.5), les règles des pièces (5.6) et les pertes (5.10) ne sont pas de ce lot : les contrats
 * qui les exigent (point 6, 7 ou 14 du §2.13) n'entrent pas dans les listes ci-dessous.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { champsInvalidesDuContrat, refusDesPieces, valideurDeSchema } from '@ucm-kit/core/lecteurs';
import { joindreNodeIds } from '@ucm-kit/core/lecteurs/navigateur';
import type { Contract, ContractVariant, ExtractedContractVariant, ExtractedPropertyBinding, PieceReference } from '@ucm-kit/core/format';
import { CONTRACT_VERSION } from '@ucm-kit/core/format';
import { creerLesTables, compacterLesVariants, cataloguesDe, finirLaCompaction } from 'ucm-plugin-socle/src/composant/contract/compactVariants';
import { clesDesFeuilles } from 'ucm-plugin-socle/src/composant/contract/colorKeys';
import { dessinerLaboratoire, peintureLaboratoire, type DessinLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { calqueDe, idDeCopie, poserUnCalque } from '../../plugin-socle/tests/generateur/capacites';
import { actualiserInventaires, actualiserLesCouleurs, alias } from '../../plugin-socle/tests/generateur/modele';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import { analyserLeDocument, assemblerLeDocument, verifierLaPublicationInchangee } from './aides/documentDuBanc';

/** Les cinq dessins que le critère de fin 3 du lot nomme : chacun passe le schéma 15.0 et les refus des pièces. */
const DESSINS_VALIDES: DessinLaboratoire[] = ['boite', 'imbrique', 'deux-expositions', 'apercu', 'slot-hote'];

/** Les dessins dont le contrat 15.0 ne dépend d'aucun lot suivant : le banc des identifiants et des renvois les parcourt tous. */
const DESSINS_SANS_ATTENTE: DessinLaboratoire[] = [
  ...DESSINS_VALIDES, 'deux-tailles', 'non-expose', 'prefixe', 'detail', 'exposition-partielle', 'partage', 'effacement', 'liaison', 'valeurs',
  'slot-piece', 'icones', 'sans-choix', 'contours', 'source-deux-niveaux', 'trois-niveaux', 'axe-trois-niveaux', 'echange-piece', 'echange-expose',
  'structure-differente', 'structure-imposee', 'etat-impose', 'etat-commun', 'collision-axe', 'textes-differents', 'textes-meme-valeur', 'bascule',
  'bascule-imposee', 'bascule-commune', 'intermediaire', 'valeur-par-variant', 'mode-inerte', 'mode-efficace', 'glyphe', 'piece-absente', 'pose-arrivee',
  'axe-impose', 'axe-egal', 'perte-regroupee', 'exposition-interieure',
];

const assembler = (doc: DocumentGenere) => assemblerLeDocument(doc);

/** Les renvois d'une liste, imbriqués compris. */
const aplatir = (renvois: readonly PieceReference[] = []): PieceReference[] => renvois.flatMap((renvoi) => [renvoi, ...aplatir(renvoi.pieces)]);

/** Tous les renvois d'un contrat 15.0 : ceux de l'hôte et ceux de ses pièces. */
function tousLesRenvois(contrat: Contract): PieceReference[] {
  const variants = [...contrat.variants, ...Object.values(contrat.pieces ?? {}).flatMap((entree) => entree.variants)];
  return variants.flatMap((variant) => aplatir(variant.pieces));
}

/** Le calque d'une pièce et ses copies dans les occurrences `pose` et `pose-bis` : Figma ne les met pas à jour après coup, le document inventé non plus. */
const avecSesCopies = (id: string): string[] => [id, idDeCopie('pose', id), idDeCopie('pose-bis', id)];

/** Une variable de couleur du composant, dans la collection des laboratoires. */
function poserUneVariable(doc: DocumentGenere, nom: string): void {
  doc.variables.push({ id: `labo-${nom}`, key: `cle-labo-${nom}`, name: `Laboratoire/${nom.replace('-', '/')}`, variableCollectionId: 'c', resolvedType: 'COLOR', scopes: ['ALL_FILLS'], valuesByMode: { 'c:Valeur': { r: 0.2, g: 0.3, b: 0.6, a: 1 } } });
}

// ---- Critère de fin 3 : le contrat assemblé passe le schéma 15.0 et les refus des pièces -------------------------------------

for (const dessin of DESSINS_VALIDES) {
  test(`${dessin} : le contrat 15.0 assemblé passe le schéma 15.0, les refus des pièces et les champs du contrat`, async () => {
    const { contrat15 } = await assembler(dessinerLaboratoire(dessin));
    const valide = valideurDeSchema(CONTRACT_VERSION);
    assert.equal(valide(contrat15), true, JSON.stringify((valide as unknown as { errors?: unknown[] }).errors?.slice(0, 3)));
    assert.deepEqual(refusDesPieces(contrat15), []);
    assert.deepEqual(champsInvalidesDuContrat(contrat15), []);
    assert.equal(contrat15.meta.contractVersion, CONTRACT_VERSION);
    assert.equal(contrat15.structure.sizes, undefined, 'structure.sizes est retiré (§2.6)');
  });
}

test('le contrat publié est le contrat assemblé, et la publication relue après l’assemblage est identique à celle d’avant', async () => {
  for (const dessin of ['boite', 'imbrique', 'deux-expositions', 'slot-piece', 'liaison'] as DessinLaboratoire[]) {
    const resultat = await assembler(dessinerLaboratoire(dessin));
    verifierLaPublicationInchangee(resultat, dessin);
    assert.equal('pieces' in resultat.contrat, true, dessin);
  }
});

// ---- Critère de fin 1 : une pièce posée dans une seule variante publie toutes ses variantes et toutes ses propriétés --------------

test('une pièce à trois variantes dont l’hôte n’en pose qu’une publie les trois variantes et toutes ses propriétés', async () => {
  const { interne, contrat15 } = await assembler(dessinerLaboratoire('matrice-clairsemee'));
  const entree = contrat15.pieces.Cellule;
  assert.deepEqual(entree.variants.map(({ values }: ContractVariant) => values), [
    { size: 'small', selected: 'false' },
    { size: 'small', selected: 'true' },
    { size: 'large', selected: 'false' },
  ].map((valeurs) => ({ size: valeurs.size, selected: valeurs.selected })));
  const posees = new Set(tousLesRenvois(contrat15).map((renvoi) => renvoi.variant));
  assert.equal(posees.size, 1, 'les occurrences de l’hôte citent une seule variante');
  assert.equal(entree.variants.length, 3);
  const analyseDeLaPiece = interne.pourLaPublication.pieces.get('cellule');
  assert.deepEqual(Object.keys(entree.props).sort(), Object.keys(analyseDeLaPiece?.props ?? {}).sort());
  assert.ok(Object.keys(entree.props).length > 0, 'la pièce a des propriétés');
});

// ---- Critère de fin 2 : chaque occurrence renvoie à sa variante sans recopier sa description -----------------------------------

const CLES_D_UN_RENVOI = new Set(['slotPath', 'nodeId', 'variant', 'values', 'view', 'tokens', 'strokes', 'pieces']);

for (const dessin of DESSINS_SANS_ATTENTE) {
  test(`${dessin} : chaque renvoi cite une variante de son entrée et ne recopie rien d’elle`, async () => {
    const { contrat15 } = await assembler(dessinerLaboratoire(dessin));
    const variantes = new Set((Object.values(contrat15.pieces ?? {}) as Array<{ variants: ContractVariant[] }>).flatMap((entree) => entree.variants.map(({ nodeId }) => nodeId)));
    const renvois = tousLesRenvois(contrat15);
    for (const renvoi of renvois) {
      assert.ok(variantes.has(renvoi.variant), `${renvoi.nodeId} cite ${renvoi.variant}`);
      assert.ok(contrat15.variantViews[renvoi.view], `${renvoi.nodeId} : vue ${renvoi.view}`);
      for (const cle of Object.keys(renvoi)) assert.ok(CLES_D_UN_RENVOI.has(cle), `${renvoi.nodeId} recopie « ${cle} »`);
    }
    const entrees = Object.keys(contrat15.pieces ?? {}).length;
    const citees = new Set(renvois.map(({ view }) => view)).size;
    assert.ok(entrees === 0 || citees >= 1, 'chaque entrée est atteinte');
  });
}

test('deux occurrences de la même pièce partagent une entrée et une vue ; l’entrée ne se recopie pas', async () => {
  const { contrat15 } = await assembler(dessinerLaboratoire('deux-expositions'));
  assert.deepEqual(Object.keys(contrat15.pieces), ['Cellule']);
  const [premier, second] = contrat15.variants[0].pieces;
  assert.deepEqual(premier.variant, second.variant);
  assert.notEqual(premier.nodeId, second.nodeId);
  assert.equal(premier.view, second.view, 'deux occurrences identiques partagent la vue exacte');
});

// ---- Critère 4 : la vue d'une occurrence est celle que la 14.0 relève d'une variante ----------------------------------------------

/** La vue d'un renvoi, résolue dans les catalogues du contrat. */
function vueDe(contrat: Contract, cle: string) {
  const vue = contrat.variantViews[cle];
  return {
    structure: contrat.viewStructures[vue.structure],
    typographie: vue.typography ? contrat.viewTypographies?.[vue.typography] : undefined,
    effets: vue.effects ? contrat.viewEffects?.[vue.effects] : undefined,
    icones: vue.icons ? contrat.viewIcons?.[vue.icons] : undefined,
    placements: vue.paintPlacements ? contrat.viewPaintPlacements?.[vue.paintPlacements] : undefined,
  };
}

test('la vue d’une occurrence porte la typographie de sa variante, aux chemins de la pièce', async () => {
  const { contrat15 } = await assembler(dessinerLaboratoire('boite'));
  const renvoi = contrat15.variants[0].pieces[0];
  const variante = contrat15.pieces.Cellule.variants.find(({ nodeId }: ContractVariant) => nodeId === renvoi.variant);
  const occurrence = vueDe(contrat15, renvoi.view);
  assert.deepEqual(occurrence.typographie, vueDe(contrat15, variante.view).typographie);
  assert.deepEqual(occurrence.typographie?.[0].slotPath, ['label']);
  assert.ok(contrat15.textStyles?.[occurrence.typographie?.[0].style ?? ''], 'le style cité est publié, une seule fois');
});

/** Un style d'effet sur le cadre de chaque variante de `.Cellule`. */
function avecUneOmbre(doc: DocumentGenere): DocumentGenere {
  poserUneVariable(doc, 'ombre');
  const effects = [{ type: 'DROP_SHADOW', visible: true, color: { r: 0, g: 0, b: 0, a: 0.2 }, offset: { x: 0, y: 2 }, radius: 4, spread: 0, blendMode: 'NORMAL', boundVariables: { color: alias('labo-ombre') } }];
  doc.styles.push({ id: 'ombre-test', name: 'Ombre/Test', type: 'EFFECT', props: { effects } });
  for (const cadre of [...avecSesCopies('cadre-0'), 'cadre-1']) Object.assign(calqueDe(doc, cadre).props, { effects, effectStyleId: 'ombre-test' });
  actualiserLesCouleurs(doc);
  actualiserInventaires(doc);
  return doc;
}

test('la vue d’une occurrence porte les effets de sa variante', async () => {
  const { contrat15 } = await assembler(avecUneOmbre(dessinerLaboratoire('boite')));
  const renvoi = contrat15.variants[0].pieces[0];
  const variante = contrat15.pieces.Cellule.variants.find(({ nodeId }: ContractVariant) => nodeId === renvoi.variant);
  const effets = vueDe(contrat15, renvoi.view).effets;
  assert.deepEqual(effets, [{ slotPath: ['cadre'], style: 'ombre.test' }]);
  assert.deepEqual(effets, vueDe(contrat15, variante.view).effets);
  assert.deepEqual(Object.keys(contrat15.effectStyles ?? {}), ['ombre.test']);
  assert.equal(valideurDeSchema(CONTRACT_VERSION)(contrat15), true);
});

/** Une règle `@icons` stricte sur le calque `Cadre`, dans le bloc de règles de `.Cellule`. */
function avecUneIcone(doc: DocumentGenere): DocumentGenere {
  const conteneur = doc.noeuds.find((noeud) => noeud.name === '.componentRules' && noeud.type === 'INSTANCE'
    && noeud.children.some((id) => calqueDe(doc, id).props.characters === '.Cellule'));
  const modele = doc.noeuds.find((noeud) => noeud.name === '.ruleItem' && noeud.type === 'COMPONENT');
  assert.ok(conteneur && modele, 'le bloc de règles de la pièce');
  const regle = poserUnCalque(doc, conteneur.id, { id: 'regle-icone', type: 'INSTANCE', name: '.ruleItem', props: { componentPropertyReferences: {}, componentProperties: {}, overrides: [] } });
  regle.main = modele.id;
  const texte = (id: string, nom: string, caracteres: string, visible = true) => poserUnCalque(doc, regle.id, { id, type: 'TEXT', name: nom, props: { characters: caracteres, visible } });
  texte('regle-icone-tag', '@icons', '@icons');
  texte('regle-icone-nom', 'icon', 'Cadre');
  texte('regle-icone-strict', 'strict', 'strict');
  texte('regle-icone-modifiable', 'modifiable', 'modifiable', false);
  return doc;
}

/** Le calque que ce chemin de slots désigne dans une structure. */
function slotA(structure: { children?: Array<{ slot: string; figmaLayer?: string; children?: unknown[] }> }, chemin: string[]) {
  let courant: { slot: string; figmaLayer?: string; children?: any[] } | undefined;
  let enfants = structure.children;
  for (const segment of chemin) {
    courant = enfants?.find(({ slot }) => slot === segment);
    enfants = courant?.children;
  }
  return courant;
}

test('la vue d’une occurrence porte les icônes que la pièce déclare, aux slots de sa propre vue', async () => {
  const { contrat15 } = await assembler(avecUneIcone(dessinerLaboratoire('boite')));
  const renvoi = contrat15.variants[0].pieces[0];
  assert.deepEqual(Object.keys(contrat15.pieces.Cellule.icons), ['cadre']);
  const occurrence = vueDe(contrat15, renvoi.view);
  assert.equal(occurrence.icones?.cadre.figmaName, 'Cadre');
  assert.equal(slotA(occurrence.structure, occurrence.icones?.cadre.slotPath ?? [])?.figmaLayer, 'Cadre', 'le chemin désigne le calque de l’icône dans la vue de l’occurrence');
  const variante = contrat15.pieces.Cellule.variants.find(({ nodeId }: ContractVariant) => nodeId === renvoi.variant);
  const propre = vueDe(contrat15, variante.view);
  assert.equal(slotA(propre.structure, propre.icones?.cadre.slotPath ?? [])?.figmaLayer, 'Cadre');
  assert.equal(valideurDeSchema(CONTRACT_VERSION)(contrat15), true);
  assert.deepEqual(refusDesPieces(contrat15), []);
});

test('le contenu d’un SLOT que l’hôte remplit n’entre ni dans la vue, ni dans la feuille, ni dans les dépendances de l’occurrence', async () => {
  const { interne, contrat, contrat15 } = await assembler(dessinerLaboratoire('slot-piece'));
  assert.equal(JSON.stringify(contrat).includes('components.laboratoire.impose'), false, 'le contrat publié coupe le contenu du SLOT');
  assert.equal(JSON.stringify(contrat15).includes('components.laboratoire.impose'), false, 'le contrat assemblé le coupe');
  const renvois = [...interne.pourLaPublication.renvoisDesPieces.values()].flat();
  const [rempli, vide] = renvois;
  assert.equal(rempli.pertes.length, 1);
  assert.equal(vide.pertes.length, 0);
  const slot = rempli.structure.children?.find(({ slot: nom }) => nom === 'ajout');
  assert.ok(slot, 'le SLOT reste un calque de la vue');
  assert.equal(slot.children, undefined, 'sans enfant');
  assert.equal(slot.composes, undefined, 'et sans dépendance');
  assert.deepEqual(rempli.feuille.paints, []);
  assert.deepEqual(rempli.composes, []);
  assert.deepEqual(rempli.pieces, []);
  assert.equal(rempli.pertes[0].slotPath?.join('/'), 'ajout');
  // L'occurrence qui ne remplit rien a la même vue : le contenu retiré n'ajoute rien au renvoi qui ne le porte pas.
  assert.deepEqual(rempli.structure, vide.structure);
});

test('le contenu d’un SLOT rempli sort aussi de l’échantillon de l’occurrence', async () => {
  const doc = dessinerLaboratoire('slot-piece');
  poserUnCalque(doc, 'Ipose;ajout', { id: 'Ipose;ajout;contenu-texte', type: 'TEXT', name: 'Mot', props: { characters: 'Dans le SLOT', fills: [peintureLaboratoire('impose')] } });
  const { interne } = await analyserLeDocument(doc);
  for (const renvoi of [...interne.pourLaPublication.renvoisDesPieces.values()].flat()) {
    assert.equal(JSON.stringify(renvoi.echantillon ?? null).includes('Dans le SLOT'), false);
  }
});

// ---- F28 : une définition de liaison citée par l'hôte et par une pièce ---------------------------------------------------------

const definition = { prop: 'voir', figmaPropName: 'Voir#1:0', target: 'visible' as const, figmaPath: ['Cadre'] };

function variantNu(nodeId: string): ExtractedContractVariant {
  return {
    nodeId, figmaName: nodeId, values: {},
    structure: { layout: 'flex-row', sizing: { width: 'fit-content', height: 'fit-content' }, children: [] },
    tokens: {}, strokes: {}, typography: [], composes: [], icons: {}, paintPlacements: { fills: {}, strokes: {} },
  };
}

/** Compacte l'hôte puis la pièce dans les mêmes tables, comme l'assemblage, et rend leurs variants et le catalogue des définitions. */
function compacterEnsemble(hote: ExtractedPropertyBinding[], piece: ExtractedPropertyBinding[]) {
  const tables = creerLesTables();
  const pas = <T>(calcul: Generator<void, T>): T => {
    let etape = calcul.next();
    while (!etape.done) etape = calcul.next();
    return etape.value;
  };
  const variantsDeLHote = pas(compacterLesVariants(tables, [variantNu('h')], hote));
  const variantsDeLaPiece = pas(compacterLesVariants(tables, [variantNu('p')], piece));
  pas(finirLaCompaction(tables));
  return { hote: variantsDeLHote[0], piece: variantsDeLaPiece[0], definitions: cataloguesDe(tables).propertyBindingDefinitions };
}

test('F28 : une définition citée par l’hôte et par une pièce, de même fin d’identifiant, hisse une fin qui rend les deux identifiants exacts', () => {
  const { hote, piece, definitions } = compacterEnsemble(
    [{ ...definition, variantNodeId: 'h', nodeId: 'I10:1;3:429' }, { ...definition, variantNodeId: 'h', nodeId: 'I10:2;3:429' }],
    [{ ...definition, variantNodeId: 'p', nodeId: 'I20:1;3:429' }],
  );
  assert.deepEqual(Object.keys(definitions), ['b1'], 'une seule définition pour les deux propriétaires');
  assert.equal(definitions.b1.nodeSuffix, ';3:429');
  assert.deepEqual(hote.bindings, [{ definition: 'b1', nodeId: 'I10:1' }, { definition: 'b1', nodeId: 'I10:2' }]);
  assert.deepEqual(piece.bindings, [{ definition: 'b1', nodeId: 'I20:1' }]);
  for (const placement of [...(hote.bindings ?? []), ...(piece.bindings ?? [])]) assert.ok(`${placement.nodeId}${definitions.b1.nodeSuffix}`.endsWith(';3:429'));
});

test('F28 : la fin se décide sur toutes les occurrences : une pièce d’une autre fin retire la fin à l’hôte, et rien n’est raccourci', () => {
  const { hote, piece, definitions } = compacterEnsemble(
    [{ ...definition, variantNodeId: 'h', nodeId: 'I10:1;3:429' }, { ...definition, variantNodeId: 'h', nodeId: 'I10:2;3:429' }],
    [{ ...definition, variantNodeId: 'p', nodeId: 'I20:1;3:430' }],
  );
  assert.equal(definitions.b1.nodeSuffix, undefined);
  assert.deepEqual(hote.bindings, [{ definition: 'b1', nodeId: 'I10:1;3:429' }, { definition: 'b1', nodeId: 'I10:2;3:429' }]);
  assert.deepEqual(piece.bindings, [{ definition: 'b1', nodeId: 'I20:1;3:430' }]);
});

test('F28 : la pièce seule garde la fin que l’hôte seul aurait hissée quand les deux s’accordent, et une occurrence unique ne hisse rien', () => {
  const seule = compacterEnsemble([{ ...definition, variantNodeId: 'h', nodeId: 'I10:1;3:429' }], []);
  assert.equal(seule.definitions.b1.nodeSuffix, undefined, 'une seule occurrence : aucune fin prouvée');
  const deux = compacterEnsemble([{ ...definition, variantNodeId: 'h', nodeId: 'I10:1;3:429' }], [{ ...definition, variantNodeId: 'p', nodeId: 'I20:1;3:429' }]);
  assert.equal(deux.definitions.b1.nodeSuffix, ';3:429', 'deux occurrences de deux propriétaires prouvent la fin');
});

/** Les identifiants exacts de chaque liaison d'un variant 15.0, joints à ceux des occurrences, au nom Figma et à la cible près. */
function liaisonsExactes(contrat: Contract, variant: ContractVariant, piece?: { nodeId: string }): string[] {
  const exact = (liaison: { definition: string; nodeId: string }) => {
    const cle = contrat.propertyBindingDefinitions?.[liaison.definition];
    const id = `${liaison.nodeId}${cle?.nodeSuffix ?? ''}`;
    return `${cle?.figmaPropName}|${cle?.target}|${piece ? joindreNodeIds(piece.nodeId, id) : id}`;
  };
  const propres = (variant.bindings ?? []).map(exact);
  const interieures = (variant.pieces ?? []).flatMap((renvoi) => {
    const entree = Object.values(contrat.pieces ?? {}).flatMap((e: { variants: ContractVariant[] }) => e.variants).find(({ nodeId }) => nodeId === renvoi.variant);
    return entree ? liaisonsExactes(contrat, entree, renvoi) : [];
  });
  return [...propres, ...interieures];
}

test('les identifiants exacts des liaisons de l’hôte restent dans le contrat assemblé, ceux des pièces portent un seul I initial et se joignent par « ; »', async () => {
  let dePiece = 0;
  for (const dessin of ['liaison', 'valeurs', 'deux-expositions', 'trois-niveaux', 'valeur-par-variant', 'echange-piece'] as DessinLaboratoire[]) {
    const { contrat, contrat15 } = await assembler(dessinerLaboratoire(dessin));
    for (const [rang, ancien] of contrat.variants.entries()) {
      const exact14 = (ancien.bindings ?? []).map((liaison: { definition: string; nodeId: string }) => {
        const cle = contrat.propertyBindingDefinitions[liaison.definition];
        return `${cle.figmaPropName}|${cle.target}|${liaison.nodeId}${cle.nodeSuffix ?? ''}`;
      });
      // La 15.0 ajoute les liaisons des pièces que la 14.0 ne publiait pas : elle contient toutes celles de la 14.0.
      const exact15 = new Set(liaisonsExactes(contrat15, contrat15.variants[rang]));
      for (const exact of exact14) assert.ok(exact15.has(exact), `${dessin} variant ${rang} : ${exact}`);
      // Forme écrite à la main, indépendante de `joindreNodeIds` : I<instance de la pièce>;<liaison dans la pièce>.
      const propres = new Set((contrat15.variants[rang].bindings ?? []).map((liaison: { definition: string; nodeId: string }) => {
        const cle = contrat15.propertyBindingDefinitions?.[liaison.definition];
        return `${cle?.figmaPropName}|${cle?.target}|${liaison.nodeId}${cle?.nodeSuffix ?? ''}`;
      }));
      for (const exact of exact15) {
        if (propres.has(exact)) continue;
        dePiece += 1;
        assert.match(exact, /\|I[^I;][^;]*(;[^;]+)+$/, `${dessin} variant ${rang} : ${exact}`);
      }
    }
  }
  assert.ok(dePiece > 0, 'au moins une liaison de pièce est jointe');
});

// ---- Les clés de couleur sont celles de l'entrée --------------------------------------------------------------------------------

test('clesDesFeuilles : l’hôte et la pièce décident chacun leurs clés, une couleur de l’hôte n’allonge pas celle de la pièce', () => {
  const feuille = (...tokens: string[]) => ({ paints: tokens.map((token) => ({ token, role: 'background' })), strokes: [] });
  const ensemble = clesDesFeuilles([feuille('components.hote.fond', 'components.piece.fond')]);
  assert.deepEqual([...ensemble.values()].sort(), ['hote.fond', 'piece.fond'], 'dans une même feuille, les deux se disputent « fond »');
  assert.deepEqual([...clesDesFeuilles([feuille('components.hote.fond')]).values()], ['fond']);
  assert.deepEqual([...clesDesFeuilles([feuille('components.piece.fond')]).values()], ['fond']);
});

/** Le cadre de l'hôte et celui de la pièce se peignent chacun d'une couleur dont le dernier segment est « fond ». */
function avecDeuxFonds(doc: DocumentGenere): DocumentGenere {
  poserUneVariable(doc, 'hote-fond');
  poserUneVariable(doc, 'piece-fond');
  calqueDe(doc, 'v').props.fills = [peintureLaboratoire('hote-fond')];
  for (const cadre of [...avecSesCopies('cadre-0'), 'cadre-1']) calqueDe(doc, cadre).props.fills = [peintureLaboratoire('piece-fond')];
  actualiserLesCouleurs(doc);
  actualiserInventaires(doc);
  return doc;
}

test('une clé de la pièce ne s’allonge pas à cause d’une couleur de l’hôte, et celle de l’hôte non plus', async () => {
  const { contrat, contrat15 } = await assembler(avecDeuxFonds(dessinerLaboratoire('boite')));
  // Chaque entrée décide ses clés sur ses propres feuilles, dans le contrat publié comme dans le contrat assemblé.
  assert.deepEqual(contrat.variants[0].tokens, { fond: '{components.laboratoire.hote.fond}' });
  assert.deepEqual(contrat15.variants[0].tokens, { fond: '{components.laboratoire.hote.fond}' });
  const entree = contrat15.pieces.Cellule;
  assert.equal(entree.variants[0].tokens.fond, '{components.laboratoire.piece.fond}');
  const renvoi = contrat15.variants[0].pieces[0];
  assert.equal(renvoi.tokens.fond, '{components.laboratoire.piece.fond}');
  assert.equal(Object.keys(renvoi.tokens).some((cle) => cle.includes('.')), false, 'aucune clé du renvoi n’est allongée');
  assert.deepEqual(refusDesPieces(contrat15), []);
  assert.equal(valideurDeSchema(CONTRACT_VERSION)(contrat15), true);
});

test('les clés d’une entrée se décident sur ses variantes et sur ses renvois : une couleur que l’hôte pose à l’occurrence compte', async () => {
  // `etat-impose` repeint le cadre de `pose` avec « impose » : cette couleur n'est ni dans la pièce ni dans l'hôte, mais dans le renvoi.
  const doc = dessinerLaboratoire('etat-impose');
  poserUneVariable(doc, 'piece-impose');
  actualiserLesCouleurs(doc);
  actualiserInventaires(doc);
  const { contrat15 } = await assembler(doc);
  const renvoi = contrat15.variants[0].pieces[0];
  const variantes = contrat15.pieces.Cellule.variants;
  const cles = new Set([...variantes.flatMap((variante: ContractVariant) => Object.keys(variante.tokens ?? {})), ...Object.keys(renvoi.tokens ?? {})]);
  assert.ok(cles.has('impose'), 'la couleur posée par l’hôte garde sa clé de base');
  const placees = Object.keys(vueDe(contrat15, renvoi.view).placements?.fills ?? {}).sort();
  assert.deepEqual(Object.keys(renvoi.tokens).sort(), placees, 'les clés du renvoi sont celles que sa vue place (§2.13, point 5)');
  assert.deepEqual(contrat15.pieces.Cellule.rendering?.keyRoles?.fills?.impose ?? 'background', 'background');
});
