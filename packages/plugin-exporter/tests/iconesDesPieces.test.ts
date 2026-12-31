/**
 * Couleur et glyphe posés dans une dépendance (P22, case 5.5 ; FORME-CONTRAT-15 §2.8, §2.5, §2.2, F16, F19 à F21, décision D3).
 *
 * Une icône est une dépendance (`Signe`, un jeu à règles qui contient un glyphe). Le composant qui la pose publie la couleur qu'il lui
 * donne, jugée contre le maître du composant placé après échange ; la règle `@icons` vise le slot de la dépendance et garde sa prop
 * runtime ; une règle de l'hôte qui nomme l'icône d'une pièce exposée la range dans l'entrée de la pièce, avec la prop de l'hôte
 * sourcée vers elle ; une pièce non exposée lit la règle de son propre bloc.
 *
 * Les dessins sont ceux des laboratoires, aux noms inventés : `icones-bouton` (la forme de Button), `icones-bloc-propre` et
 * `icone-hote`. Aucun contrat commité.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { champsInvalidesDuContrat, refusDesPieces, valideurDeSchema } from '@ucm-kit/core/lecteurs';
import type { Contract, IconDefinition, PieceEntry, PieceReference } from '@ucm-kit/core/format';
import { CONTRACT_VERSION } from '@ucm-kit/core/format';
import { ajouterUneRegleIcone, dessinerLaboratoire, exposerLeSigne, GLYPHE_DE_SIGNE, type DessinLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { ajouterUnJeu, calqueDe, echanger, idDeCopie, instancier, poserUnCalque } from '../../plugin-socle/tests/generateur/capacites';
import { actualiserInventaires, actualiserLesCouleurs, ref, resoudreLesModes } from '../../plugin-socle/tests/generateur/modele';
import { ecrireReglesDuBanc } from '../../plugin-socle/tests/generateur/regles';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import { assemblerLeDocument as assemblerLeDocumentBrut } from './aides/documentDuBanc';

type Assemble = { contrat: Contract; republie: Contract; contrat15: Contract };
const assemblerLeDocument = (doc: DocumentGenere): Promise<Assemble> => assemblerLeDocumentBrut(doc) as unknown as Promise<Assemble>;

const IMPOSE = '{components.laboratoire.impose}';
const TROISIEME = '{components.laboratoire.troisieme}';
const ARRIVEE = '{components.laboratoire.arrivee}';

function estValide(contrat: Contract, message: string): void {
  const valide = valideurDeSchema(CONTRACT_VERSION);
  assert.equal(valide(contrat), true, `${message} : ${JSON.stringify((valide as unknown as { errors?: unknown[] }).errors?.slice(0, 3))}`);
  assert.deepEqual(refusDesPieces(contrat), [], message);
  assert.deepEqual(champsInvalidesDuContrat(contrat), [], message);
}

/** Ce qui porte des props : l'hôte (la racine) ou l'entrée d'une pièce. */
type Porteur = Pick<Contract, 'props' | 'icons' | 'variants'>;

/** L'entrée de pièce dont une variante a cet identifiant. */
function entreeDeLaVariante(contrat: Contract, nodeId: string): PieceEntry | undefined {
  return Object.values(contrat.pieces ?? {}).find(({ variants }) => variants.some((variant) => variant.nodeId === nodeId));
}

/**
 * La définition d'icône qu'une prop d'icône désigne : celle de son porteur quand elle est propre, sinon celle que sa `source` atteint
 * en suivant les renvois de porteur en porteur. Vide quand aucune définition ne la décrit.
 */
function definitionDeLaProp(contrat: Contract, porteur: Porteur, cle: string): IconDefinition | undefined {
  const prop = porteur.props?.[cle];
  if (prop?.type !== 'icon') return undefined;
  if (!prop.source) return Object.values(porteur.icons ?? {}).find((definition) => definition.runtimeProp === cle);
  const { slotPath, prop: cleDeLaPiece } = prop.source;
  const renvoi = porteur.variants.flatMap((variant) => variant.pieces ?? []).find((candidat) => JSON.stringify(candidat.slotPath) === JSON.stringify(slotPath));
  const cible = renvoi && entreeDeLaVariante(contrat, renvoi.variant);
  return cible ? definitionDeLaProp(contrat, cible, cleDeLaPiece) : undefined;
}

/** Les props d'icône, de l'hôte ou d'une pièce, qu'aucune définition d'icône ne décrit. */
function iconesSansDefinition(contrat: Contract): string[] {
  const porteurs: Array<[string, Porteur]> = [['hôte', contrat], ...Object.entries(contrat.pieces ?? {})];
  return porteurs.flatMap(([nom, porteur]) => Object.entries(porteur.props ?? {})
    .filter(([cle, prop]) => prop.type === 'icon' && !definitionDeLaProp(contrat, porteur, cle))
    .map(([cle]) => `${nom}.${cle}`));
}

/** Les props d'icône de l'hôte, par clé. */
const iconesDeLHote = (contrat: Contract) => Object.entries(contrat.props ?? {}).filter(([, prop]) => prop.type === 'icon');

const cellule = (contrat: Contract): PieceEntry => (contrat.pieces as Record<string, PieceEntry>).Cellule;
const references = (tokens: Record<string, unknown> = {}): string[] => Object.values(tokens).map(String);

/** La vue d'un renvoi ou d'une variante, résolue dans les catalogues du contrat. */
function vue(contrat: Contract, cle: string) {
  const entree = contrat.variantViews[cle];
  return {
    structure: contrat.viewStructures[entree.structure],
    icones: entree.icons ? contrat.viewIcons?.[entree.icons] : undefined,
    placements: entree.paintPlacements ? contrat.viewPaintPlacements?.[entree.paintPlacements] : undefined,
  };
}

/** Les chemins où la vue place la clé de couleur `cle` dans ses remplissages. */
const placeeA = (contrat: Contract, vueCle: string, cle: string | undefined): string[] => (cle ? vue(contrat, vueCle).placements?.fills?.[cle] ?? [] : []).map((chemin: string[]) => chemin.join('/'));

/** La clé que le contrat donne à une référence de token dans une feuille. */
const cleDe = (tokens: Record<string, string> | undefined, reference: string): string | undefined => Object.entries(tokens ?? {}).find(([, valeur]) => valeur === reference)?.[0];

const renvoiDe = (contrat: Contract, variant: string): PieceReference => {
  const renvoi = contrat.variants.find(({ nodeId }) => nodeId === variant)?.pieces?.[0];
  assert.ok(renvoi, `renvoi de ${variant}`);
  return renvoi;
};

// ---- Les couleurs d'une icône dépendance (D3, F19, F20) ---------------------------------------------------------------------------

test('une icône échangée sans repeint ne publie aucune couleur, ni dans la pièce ni dans l’occurrence', async () => {
  const { contrat15 } = await assemblerLeDocument(dessinerLaboratoire('icones-bouton'));
  estValide(contrat15, 'icones-bouton');
  // Le glyphe de la première icône est celui de Lune, dont le tracé porte `arrivee` : c'est la couleur de son maître, pas une couleur posée.
  assert.equal(JSON.stringify(contrat15).includes(ARRIVEE), false, 'la couleur du maître du glyphe échangé n’est publiée nulle part');
  const secondeOccurrence = renvoiDe(contrat15, 'v-bis');
  assert.equal(references(secondeOccurrence.tokens).includes(IMPOSE), false);
  assert.deepEqual(placeeA(contrat15, secondeOccurrence.view, cleDe(secondeOccurrence.tokens, IMPOSE)), []);
});

test('une icône repeinte par un token de l’hôte publie ce token, placé au slot de la dépendance', async () => {
  const { contrat15 } = await assemblerLeDocument(dessinerLaboratoire('icones-bouton'));
  const renvoi = renvoiDe(contrat15, 'v');
  assert.ok(references(renvoi.tokens).includes(IMPOSE), 'le renvoi porte la couleur que l’hôte pose sur le glyphe échangé');
  assert.deepEqual(placeeA(contrat15, renvoi.view, cleDe(renvoi.tokens, IMPOSE)), ['icone-gauche']);
  const { structure } = vue(contrat15, renvoi.view);
  const slot = structure.children?.find(({ slot: nom }) => nom === 'icone-gauche');
  assert.equal(slot?.composes, 'Signe', 'le chemin désigne le slot qui porte la dépendance');
});

test('une surcharge héritée du maître de la pièce se lit malgré overrides vide, et se publie dans la variante et dans chaque occurrence', async () => {
  const doc = dessinerLaboratoire('icones-bouton');
  assert.deepEqual(calqueDe(doc, 'Ipose;icone-droite').props.overrides, [], 'l’occurrence ne rapporte aucune surcharge sur la seconde icône');
  const { contrat15 } = await assemblerLeDocument(doc);
  const variante = cellule(contrat15).variants[0];
  assert.ok(references(variante.tokens).includes(TROISIEME), 'la variante de la pièce publie la couleur posée dans son maître');
  const cle = cleDe(variante.tokens, TROISIEME) as string;
  assert.deepEqual(placeeA(contrat15, variante.view, cle), ['icone-droite']);
  assert.equal((cellule(contrat15).rendering?.keyRoles?.fills as Record<string, string> | undefined)?.[cle], 'icon', 'le rôle d’un tracé est icon');
  for (const nodeId of ['v', 'v-bis']) {
    const renvoi = renvoiDe(contrat15, nodeId);
    assert.ok(references(renvoi.tokens).includes(TROISIEME), `${nodeId} : l’occurrence garde la couleur héritée`);
    assert.deepEqual(placeeA(contrat15, renvoi.view, cleDe(renvoi.tokens, TROISIEME)), ['icone-droite']);
  }
});

test('le contrat publié range la définition d’une icône dépendance dans l’entrée de sa pièce, et l’assemblage ne le change pas', async () => {
  for (const dessin of ['icones-bouton', 'icones-bloc-propre', 'icone-hote'] as DessinLaboratoire[]) {
    const { contrat, republie } = await assemblerLeDocument(dessinerLaboratoire(dessin));
    delete (contrat.meta as { exportedAt?: string }).exportedAt;
    delete (republie.meta as { exportedAt?: string }).exportedAt;
    assert.deepEqual(republie, contrat, dessin);
    assert.equal(contrat.meta.contractVersion, CONTRACT_VERSION, dessin);
    if (dessin === 'icone-hote') {
      assert.deepEqual(Object.keys(contrat.pieces ?? {}), [], dessin);
      assert.ok(Object.keys(contrat.icons ?? {}).length > 0, `${dessin} : l’icône de l’hôte est décrite à la racine`);
    } else {
      assert.equal(contrat.icons, undefined, `${dessin} : l’hôte ne décrit pas l’icône de sa pièce`);
      assert.ok(Object.keys(contrat.pieces?.Cellule.icons ?? {}).length > 0, `${dessin} : l’entrée de la pièce décrit l’icône`);
    }
  }
});

// ---- La règle @icons vise le slot d'une dépendance (F21) ---------------------------------------------------------------------------

test('une règle @icons sur une instance d’Icon garde sa prop runtime, son glyphe et sa visibilité', async () => {
  const { contrat15 } = await assemblerLeDocument(dessinerLaboratoire('icone-hote'));
  estValide(contrat15, 'icone-hote');
  const definition = contrat15.icons?.iconeGauche;
  assert.ok(definition, 'la définition d’icône de la dépendance');
  assert.equal(definition.runtimeProp, 'iconLeftName');
  assert.equal(definition.visibilityProp, 'iconLeft');
  assert.equal(definition.slot, 'icone-gauche');
  assert.equal(definition.figmaName, 'Etoile', 'le glyphe que la dépendance affiche, lu sur son instance intérieure');
  assert.equal('size' in definition, false, 'la taille d’une dépendance appartient à son contrat');
  assert.deepEqual(contrat15.props?.iconLeftName, { type: 'icon', policy: 'modifiable', visibilityProp: 'iconLeft' });
  const placements = Object.values(contrat15.viewIcons ?? {}).flatMap((icones) => Object.values(icones));
  assert.ok(placements.length > 0 && placements.every(({ figmaName, slotPath }) => figmaName === 'Etoile' && slotPath.join('/') === 'icone-gauche'), 'chaque vue place l’icône au slot de la dépendance');
});

test('Button garde iconLeftName et iconRightName : la pièce les décrit, l’hôte les source', async () => {
  const { contrat15 } = await assemblerLeDocument(dessinerLaboratoire('icones-bouton'));
  const piece = cellule(contrat15);
  assert.deepEqual(Object.keys(piece.icons ?? {}).sort(), ['iconeDroite', 'iconeGauche']);
  assert.equal(piece.icons?.iconeGauche.runtimeProp, 'iconLeftName');
  assert.equal(piece.icons?.iconeGauche.visibilityProp, 'iconLeft', 'la clé de visibilité est celle de la pièce');
  assert.equal(piece.icons?.iconeGauche.figmaName, 'Lune', 'le glyphe échangé dans le maître de la pièce');
  assert.equal(piece.icons?.iconeDroite.figmaName, 'Etoile');
  assert.equal(piece.icons?.iconeDroite.runtimeProp, 'iconRightName');
  assert.deepEqual(piece.props?.iconLeftName, { type: 'icon', policy: 'modifiable', visibilityProp: 'iconLeft' });
  assert.deepEqual(contrat15.props?.iconLeftName, { type: 'icon', policy: 'modifiable', visibilityProp: 'iconLeft', source: { slotPath: ['cellule'], prop: 'iconLeftName' } });
  assert.deepEqual(contrat15.props?.iconRightName, { type: 'icon', policy: 'modifiable', visibilityProp: 'iconRight', source: { slotPath: ['cellule'], prop: 'iconRightName' } });
  assert.equal(contrat15.icons?.iconeGauche, undefined, 'l’hôte ne décrit pas une icône que ses vues ne placent pas');
  // Chaque vue de la pièce, et chaque vue d'occurrence, place l'icône au slot de la dépendance.
  const vues = [...piece.variants.map(({ view }) => view), ...contrat15.variants.map((variant) => (variant.pieces ?? [])[0].view)];
  for (const cle of vues) {
    const icones = vue(contrat15, cle).icones;
    assert.deepEqual(icones?.iconeGauche, { figmaName: 'Lune', slotPath: ['icone-gauche'] }, cle);
    assert.deepEqual(icones?.iconeDroite, { figmaName: 'Etoile', slotPath: ['icone-droite'] }, cle);
  }
});

test('une pièce non exposée lit la règle de son bloc, et la règle de l’hôte ne la touche pas', async () => {
  const { contrat15 } = await assemblerLeDocument(dessinerLaboratoire('icones-bloc-propre'));
  estValide(contrat15, 'icones-bloc-propre');
  const piece = cellule(contrat15);
  assert.deepEqual(Object.keys(piece.icons ?? {}), ['iconeGauche'], 'seule la règle du bloc de la pièce décrit son icône');
  assert.equal(piece.icons?.iconeGauche.runtimeProp, 'iconLeftName');
  assert.deepEqual(piece.props?.iconLeftName, { type: 'icon', policy: 'modifiable', visibilityProp: 'iconLeft' });
  assert.deepEqual(Object.keys(contrat15.props ?? {}).filter((cle) => cle.endsWith('Name')), [], 'la prop d’une pièce non exposée n’entre pas dans l’API de l’hôte');
});

// ---- Les icônes qu'une règle de l'hôte nomme dans une pièce exposée (§2.5, report de 5.3) --------------------------------------------

/** Un hôte dont la pièce contient le calque `Cadre` (ou `calque`), qu'une règle `@icons` de l'hôte nomme. */
function regleDeLHote(dessin: DessinLaboratoire, calque = 'Cadre'): DocumentGenere {
  const doc = dessinerLaboratoire(dessin);
  ajouterUneRegleIcone(doc, 'Lanternon', calque);
  return doc;
}

test('une règle de l’hôte qui nomme un calque d’une pièce exposée range la définition dans l’entrée et la prop sourcée dans l’hôte', async () => {
  const { contrat15, contrat } = await assemblerLeDocument(regleDeLHote('valeur-par-variant'));
  estValide(contrat15, 'règle de l’hôte');
  const piece = cellule(contrat15);
  assert.equal(piece.icons?.cadre.figmaName, 'Cadre', 'la définition est dans l’entrée de la pièce');
  assert.equal(contrat15.icons?.cadre, undefined, 'l’hôte ne la décrit pas');
  assert.equal(contrat.icons?.cadre, undefined, 'le contrat publié ne la décrit pas non plus dans l’hôte');
  assert.equal(contrat.pieces?.Cellule.icons?.cadre?.figmaName, 'Cadre', 'il la range dans l’entrée de la pièce');
  const cle = piece.icons?.cadre.runtimeProp as string;
  assert.ok(piece.props?.[cle], 'la pièce porte la prop du glyphe');
  const propDeLHote = contrat15.props?.[cle] as { source?: { prop: string; slotPath: string[] } };
  assert.equal(propDeLHote?.source?.prop, cle, 'l’hôte garde la prop, sourcée vers celle de la pièce');
  assert.deepEqual(propDeLHote?.source?.slotPath, contrat15.variants[0].pieces?.[0].slotPath);
  assert.deepEqual(vue(contrat15, piece.variants[0].view).icones?.cadre?.slotPath, ['icon'], 'le slot porte le nom d’une icône');
});

test('une règle de l’hôte ne touche pas une pièce non exposée, et ne laisse aucune prop sans définition', async () => {
  for (const [dessin, calque] of [['boite', 'Cadre'], ['non-expose', 'Motif']] as const) {
    const doc = dessinerLaboratoire(dessin);
    ajouterUneRegleIcone(doc, 'Lanternon', calque);
    const { contrat15 } = await assemblerLeDocument(doc);
    estValide(contrat15, dessin);
    assert.equal(cellule(contrat15).icons?.cadre, undefined, dessin);
    assert.equal(contrat15.icons?.cadre, undefined, dessin);
    assert.deepEqual(iconesDeLHote(contrat15), [], `${dessin} : la pièce non exposée ne donne aucune prop d’icône à l’hôte`);
    assert.deepEqual(iconesSansDefinition(contrat15), [], dessin);
  }
});

test('le bloc d’une pièce qui nomme un calque de sa pièce exposée la lui prête, sans prop orpheline', async () => {
  const doc = dessinerLaboratoire('trois-niveaux');
  ajouterUneRegleIcone(doc, '.Cellule', 'Pastille');
  const { contrat15 } = await assemblerLeDocument(doc);
  estValide(contrat15, 'bloc de Cellule');
  assert.deepEqual(iconesSansDefinition(contrat15), []);
  assert.equal(contrat15.pieces?.Perle.icons?.pastille?.figmaName, 'Pastille', 'le calque vit dans Perle : Perle décrit l’icône');
  assert.deepEqual(iconesDeLHote(contrat15), [], 'la règle du bloc de Cellule ne passe pas à l’hôte');
});

// ---- Une instance exposée a sa prop d'icône, à la clé de la règle des clés (§2.5) -----------------------------------------------

test('une règle de l’hôte sur une pièce exposée à deux slots pose une prop par instance, aux clés de la surface', async () => {
  const { contrat15 } = await assemblerLeDocument(regleDeLHote('deux-expositions'));
  estValide(contrat15, 'deux expositions');
  const icones = iconesDeLHote(contrat15);
  assert.deepEqual(icones.map(([cle]) => cle), ['cadreName', 'cellule2CadreName']);
  const voir = Object.entries(contrat15.props ?? {}).filter(([, prop]) => prop.source?.prop === 'voir');
  assert.deepEqual(icones.map(([, prop]) => prop.source?.slotPath), voir.map(([, prop]) => prop.source?.slotPath), 'une prop par instance exposée, dans le même ordre');
  for (const [, prop] of icones) assert.equal(prop.source?.prop, 'cadreName', 'la source garde la clé de la pièce');
  assert.deepEqual(iconesSansDefinition(contrat15), []);
});

test('une pièce que deux propriétaires exposent donne à l’hôte une prop par chemin d’exposition', async () => {
  const doc = dessinerLaboratoire('trois-niveaux');
  ajouterUneRegleIcone(doc, 'Lanternon', 'Pastille');
  instancier(doc, { id: 'pose-pastille', parent: 'v', maitre: 'pastille-0', name: '.Pastille', props: { isExposedInstance: true } });
  (calqueDe(doc, 'v').props.exposedInstances ??= []).push(ref('pose-pastille'));
  const { contrat15 } = await assemblerLeDocument(doc);
  estValide(contrat15, 'deux exposants');
  const icones = iconesDeLHote(contrat15);
  assert.deepEqual(icones.map(([cle]) => cle), ['voirName', 'pastilleVoirName']);
  assert.deepEqual(icones.map(([, prop]) => prop.source?.slotPath), [['cellule'], ['pastille']]);
  assert.deepEqual(icones.map(([, prop]) => (prop as { visibilityProp?: string }).visibilityProp), ['voir', 'pastilleVoir']);
  assert.deepEqual(iconesSansDefinition(contrat15), []);
});

// ---- Une pièce est exposée dès qu'une occurrence l'est, quel que soit l'ordre des variants (L6) ---------------------------------------

for (const [nom, exposees] of [
  ['les deux variants exposent la pièce', ['pose', 'pose-bis']],
  ['seul le second variant l’expose', ['pose-bis']],
  ['seul le premier variant l’expose', ['pose']],
] as const) {
  test(`${nom} : la pièce reçoit la règle de l’hôte`, async () => {
    const doc = regleDeLHote('valeur-par-variant');
    for (const [id, variant] of [['pose', 'v'], ['pose-bis', 'v-bis']] as const) {
      const expose = (exposees as readonly string[]).includes(id);
      calqueDe(doc, id).props.isExposedInstance = expose;
      calqueDe(doc, variant).props.exposedInstances = expose ? [ref(id)] : [];
    }
    const { contrat15 } = await assemblerLeDocument(doc);
    estValide(contrat15, nom);
    assert.equal(cellule(contrat15).icons?.cadre?.figmaName, 'Cadre', 'la pièce décrit l’icône quel que soit le variant qui l’expose');
    assert.equal(iconesDeLHote(contrat15).length, 1, 'l’hôte garde la prop de l’instance exposée');
    assert.deepEqual(iconesSansDefinition(contrat15), []);
  });
}

// ---- La règle de l'hôte suit la chaîne des instances exposées (R4) ----------------------------------------------------------------

test('une règle de l’hôte atteint la pièce d’une pièce exposée, et chaque propriétaire de la chaîne source la prop', async () => {
  const { contrat15 } = await assemblerLeDocument(regleDeLHote('trois-niveaux', 'Pastille'));
  estValide(contrat15, 'trois niveaux');
  const perle = contrat15.pieces?.Perle as PieceEntry;
  assert.equal(perle.icons?.pastille?.runtimeProp, 'voirName', 'le calque vit dans Perle : Perle reçoit la règle de l’hôte');
  assert.equal(contrat15.pieces?.Pastille.icons, undefined);
  assert.equal(contrat15.pieces?.Cellule.icons, undefined);
  const attendu = (slotPath: string[]) => ({ type: 'icon', policy: 'modifiable', visibilityProp: 'voir', source: { slotPath, prop: 'voirName' } });
  assert.deepEqual(contrat15.pieces?.Pastille.props?.voirName, attendu(['perle']));
  assert.deepEqual(contrat15.pieces?.Cellule.props?.voirName, attendu(['pastille']));
  assert.deepEqual(contrat15.props?.voirName, attendu(['cellule']));
  assert.deepEqual(iconesSansDefinition(contrat15), []);
});

// ---- Les noms d'icône d'une occurrence sont ceux du propriétaire de la pièce (report de 5.3) ------------------------------------------

test('le slot d’une icône que la pièce déclare porte le même nom dans l’occurrence et dans la variante citée', async () => {
  const doc = dessinerLaboratoire('boite');
  ajouterUneRegleIcone(doc, '.Cellule', 'Cadre', true);
  const { contrat15 } = await assemblerLeDocument(doc);
  estValide(contrat15, 'bloc de la pièce');
  const renvoi = renvoiDe(contrat15, 'v');
  const variante = cellule(contrat15).variants.find(({ nodeId }) => nodeId === renvoi.variant);
  assert.ok(variante);
  const occurrence = vue(contrat15, renvoi.view);
  const propre = vue(contrat15, variante.view);
  assert.deepEqual(occurrence.icones?.cadre?.slotPath, propre.icones?.cadre?.slotPath, 'la même adresse dans les deux vues');
  assert.deepEqual(occurrence.structure.children?.map(({ slot }) => slot), propre.structure.children?.map(({ slot }) => slot), 'les mêmes noms de slots');
});

// ---- Le glyphe qu'une icône affiche, et le glyphe qui change selon le variant (F21, étendue le 17 décembre) ------------------------

const ECHANGE = 'Glyphe#2:2';

/** Pose, dans chaque variant de l'hôte, un calque ordinaire `nom` : une instance d'un glyphe, que `pilote` relie à une INSTANCE_SWAP. */
function poserUnGlypheOrdinaire(doc: DocumentGenere, nom: string, pilote: boolean): void {
  if (pilote) calqueDe(doc, 'jeu').props.componentPropertyDefinitions[ECHANGE] = { type: 'INSTANCE_SWAP', defaultValue: 'etoile-maitre', preferredValues: [] };
  for (const variant of ['v', 'v-bis']) {
    instancier(doc, { id: `${nom}-${variant}`, parent: variant, maitre: 'etoile-maitre', name: nom, props: pilote ? { componentPropertyReferences: { mainComponent: ECHANGE } } : {} });
  }
  ajouterUneRegleIcone(doc, 'Lanternon', nom);
}

/** Les vues de l'hôte qui placent des icônes, par variante : les clés des icônes que chacune place. */
const iconesPlaceesParVariante = (contrat: Contract): string[][] => contrat.variants.map(({ view }) => Object.keys(vue(contrat, view).icones ?? {}).sort());

test('un glyphe qui change selon le variant donne une définition par glyphe, placée dans les seules vues où il s’affiche', async () => {
  const doc = dessinerLaboratoire('icone-hote');
  echanger(doc, idDeCopie('icone-v-bis', 'glyphe-0'), 'lune-maitre');
  const { contrat15 } = await assemblerLeDocument(doc);
  estValide(contrat15, 'icone-hote, glyphe changé');
  assert.deepEqual(Object.keys(contrat15.icons ?? {}).sort(), ['etoile', 'lune'], 'une définition par glyphe, à la clé du glyphe, et aucune au nom du calque');
  const [etoile, lune] = [contrat15.icons?.etoile, contrat15.icons?.lune];
  assert.ok(etoile && lune);
  for (const [definition, glyphe] of [[etoile, 'Etoile'], [lune, 'Lune']] as const) {
    assert.equal(definition.figmaName, glyphe);
    assert.equal(definition.slot, 'icone-gauche', 'le slot est celui de l’instance, partagé par les glyphes qui s’excluent');
    assert.equal(definition.policy, 'modifiable');
    assert.equal(definition.visibilityProp, 'iconLeft');
    assert.equal(definition.runtimeProp, 'iconLeftName', 'une seule prop runtime pour tous les glyphes de la règle');
  }
  const variantes = contrat15.variants.map(({ values }) => values);
  assert.equal(variantes.length, 2);
  assert.deepEqual(etoile.variants, [variantes[0]], 'Etoile s’affiche dans la première variante seulement');
  assert.deepEqual(lune.variants, [variantes[1]], 'Lune s’affiche dans la seconde seulement');
  assert.deepEqual(iconesPlaceesParVariante(contrat15), [['etoile'], ['lune']], 'chaque vue ne place que son glyphe');
  assert.deepEqual(Object.keys(contrat15.props ?? {}).filter((cle) => contrat15.props?.[cle].type === 'icon'), ['iconLeftName'], 'aucune prop de plus');
});

test('un glyphe qui ne change pas garde une seule définition, à la clé de la règle', async () => {
  const { contrat15 } = await assemblerLeDocument(dessinerLaboratoire('icone-hote'));
  assert.deepEqual(Object.keys(contrat15.icons ?? {}), ['iconeGauche']);
  assert.equal(contrat15.icons?.iconeGauche.variants, undefined);
  assert.deepEqual(iconesPlaceesParVariante(contrat15), [['iconeGauche'], ['iconeGauche']]);
});

test('un calque ordinaire que pilote une INSTANCE_SWAP publie le glyphe qu’il affiche, pas le nom du calque', async () => {
  const doc = dessinerLaboratoire('icone-hote');
  poserUnGlypheOrdinaire(doc, 'glyph', true);
  const { contrat15 } = await assemblerLeDocument(doc);
  estValide(contrat15, 'calque ordinaire piloté');
  const definition = contrat15.icons?.glyph;
  assert.ok(definition, 'la clé reste celle de la règle quand le glyphe est le même partout');
  assert.equal(definition.figmaName, 'Etoile', 'le glyphe affiché, pas « glyph »');
  assert.equal(definition.slot, 'icon', 'le slot d’une icône ordinaire porte le rôle du calque');
  assert.equal(definition.runtimeProp, 'glyphe', 'la prop runtime est l’INSTANCE_SWAP du composant, sans seconde prop');
  assert.deepEqual(iconesPlaceesParVariante(contrat15).map((cles) => cles.filter((cle) => cle === 'glyph')), [['glyph'], ['glyph']]);
  const placements = Object.values(contrat15.viewIcons ?? {}).flatMap((icones) => Object.entries(icones)).filter(([cle]) => cle === 'glyph');
  assert.ok(placements.length > 0 && placements.every(([, { figmaName, slotPath }]) => figmaName === 'Etoile' && slotPath.join('/') === 'icon'), 'la vue place le calque par son nom, avec le glyphe pour figmaName');
});

test('un calque ordinaire qu’aucune INSTANCE_SWAP ne pilote garde son nom', async () => {
  const doc = dessinerLaboratoire('icone-hote');
  poserUnGlypheOrdinaire(doc, 'logo', false);
  const { contrat15 } = await assemblerLeDocument(doc);
  estValide(contrat15, 'calque ordinaire fixe');
  assert.equal(contrat15.icons?.logo.figmaName, 'logo');
});

test('un calque ordinaire piloté dont le glyphe change selon le variant donne une définition par glyphe', async () => {
  const doc = dessinerLaboratoire('icone-hote');
  poserUnGlypheOrdinaire(doc, 'glyph', true);
  echanger(doc, 'glyph-v-bis', 'lune-maitre');
  const { contrat15 } = await assemblerLeDocument(doc);
  estValide(contrat15, 'calque ordinaire, glyphe changé');
  const glyphes = Object.entries(contrat15.icons ?? {}).filter(([, definition]) => definition.slot === 'icon');
  assert.deepEqual(glyphes.map(([cle, definition]) => [cle, definition.figmaName]).sort(), [['etoile', 'Etoile'], ['lune', 'Lune']].sort());
  assert.ok(glyphes.every(([, definition]) => definition.runtimeProp === 'glyphe' && definition.variants?.length === 1));
  const placees = iconesPlaceesParVariante(contrat15).map((cles) => cles.filter((cle) => cle === 'etoile' || cle === 'lune'));
  assert.deepEqual(placees, [['etoile'], ['lune']]);
});

// ---- Une icône exposée garde la prop d'échange que son propriétaire publie déjà (P57 1.2, D4 et D9) ---------------------------------


/** Les props d'un porteur dont la `source` vise le slot `slot`, par clé. */
const propsDuSlot = (porteur: Porteur, slot: string) => Object.entries(porteur.props ?? {}).filter(([, prop]) => prop.source?.slotPath.join('/') === slot);

test('une icône de dépendance exposée garde la prop d’échange exposée, sans prop d’icône de synthèse', async () => {
  const doc = dessinerLaboratoire('icone-hote');
  exposerLeSigne(doc, [['icone-v', 'v'], ['icone-v-bis', 'v-bis']]);
  const { contrat15 } = await assemblerLeDocument(doc);
  estValide(contrat15, 'icône exposée de l’hôte');
  const echanges = Object.entries(contrat15.props ?? {}).filter(([, prop]) => prop.type === 'instance-swap');
  assert.equal(echanges.length, 1, 'l’instance exposée publie une prop d’échange');
  const [cle, prop] = echanges[0];
  assert.deepEqual(prop.source?.slotPath, ['icone-gauche']);
  assert.equal(contrat15.icons?.iconeGauche.runtimeProp, cle, 'la règle reprend la prop exposée');
  assert.equal(contrat15.icons?.iconeGauche.visibilityProp, 'iconLeft');
  assert.deepEqual(iconesDeLHote(contrat15), [], 'aucune seconde prop pour la même icône');
  assert.deepEqual(propsDuSlot(contrat15, 'icone-gauche').filter(([, p]) => p.type === 'icon'), []);
});

test('une icône de dépendance exposée dans un cadre garde la prop d’échange exposée, sans prop d’icône de synthèse', async () => {
  const doc = dessinerLaboratoire('icone-hote');
  exposerLeSigne(doc, [['icone-v', 'v'], ['icone-v-bis', 'v-bis']]);
  for (const id of ['v', 'v-bis']) {
    const icone = calqueDe(doc, `icone-${id}`);
    const cadre = poserUnCalque(doc, id, { id: `cadre-${id}`, type: 'FRAME', name: 'Contenu', props: { layoutMode: 'HORIZONTAL', layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG' } } as never, 0);
    const variant = calqueDe(doc, id);
    variant.children = variant.children.filter((enfant: string) => enfant !== icone.id);
    icone.parent = cadre.id;
    cadre.children.push(icone.id);
  }
  const { contrat15 } = await assemblerLeDocument(doc);
  estValide(contrat15, 'icône exposée dans un cadre');
  const echanges = Object.entries(contrat15.props ?? {}).filter(([, prop]) => prop.type === 'instance-swap');
  assert.deepEqual(echanges.map(([, prop]) => prop.source?.slotPath), [['contenu', 'icone-gauche']]);
  assert.deepEqual(iconesDeLHote(contrat15), [], 'aucune seconde prop pour la même icône');
  assert.equal(contrat15.icons?.iconeGauche.runtimeProp, echanges[0][0], 'la règle reprend la prop exposée');
});

test('une icône de pièce exposée garde la prop d’échange de la pièce, et l’hôte ne reçoit aucune prop d’icône', async () => {
  const doc = dessinerLaboratoire('icones-bouton');
  // `Signe` vit sous la pièce `.Cellule`, que l'hôte expose : la pièce expose à son tour chacune de ses deux instances.
  calqueDe(doc, 'signe').props.componentPropertyDefinitions[GLYPHE_DE_SIGNE] = { type: 'INSTANCE_SWAP', defaultValue: 'etoile-maitre', preferredValues: [] };
  for (const rang of [0, 1]) calqueDe(doc, `glyphe-${rang}`).props.componentPropertyReferences = { mainComponent: GLYPHE_DE_SIGNE };
  for (const id of ['icone-gauche', 'icone-droite']) calqueDe(doc, id).props.isExposedInstance = true;
  calqueDe(doc, 'cellule-0').props.exposedInstances = [ref('icone-gauche'), ref('icone-droite')];
  const { contrat15 } = await assemblerLeDocument(doc);
  estValide(contrat15, 'icônes exposées d’une pièce');
  const piece = cellule(contrat15);
  const echanges = Object.entries(piece.props ?? {}).filter(([, prop]) => prop.type === 'instance-swap');
  assert.equal(echanges.length, 2, 'une prop d’échange par icône exposée');
  assert.deepEqual(Object.entries(piece.props ?? {}).filter(([, prop]) => prop.type === 'icon'), [], 'la pièce ne fabrique aucune prop d’icône');
  for (const [definition, slot] of [[piece.icons?.iconeGauche, 'icone-gauche'], [piece.icons?.iconeDroite, 'icone-droite']] as const) {
    const [[cle]] = propsDuSlot(piece, slot).filter(([, prop]) => prop.type === 'instance-swap');
    assert.equal(definition?.runtimeProp, cle, slot);
  }
  assert.deepEqual(iconesDeLHote(contrat15), [], 'l’hôte ne fabrique aucune prop d’icône : il source déjà les échanges de la pièce');
  assert.deepEqual(iconesSansDefinition(contrat15), []);
});

test('une icône de dépendance modifiable que nulle prop d’échange ne pilote garde sa prop d’icône de synthèse', async () => {
  const doc = dessinerLaboratoire('icone-hote');
  // `Signe` a une INSTANCE_SWAP, mais l'instance n'est pas exposée : l'hôte n'en publie aucune.
  exposerLeSigne(doc, []);
  const { contrat15 } = await assemblerLeDocument(doc);
  estValide(contrat15, 'icône non exposée');
  assert.equal(contrat15.icons?.iconeGauche.runtimeProp, 'iconLeftName');
  assert.deepEqual(contrat15.props?.iconLeftName, { type: 'icon', policy: 'modifiable', visibilityProp: 'iconLeft' });
});

/**
 * `.Branche` (Etat = Vide | Pleine) n'expose `.Perle` que dans son variant Pleine, que l'hôte ne pose pas, et porte `@icons Pastille`
 * modifiable. L'hôte pose `.Branche` Vide avant ou après `.Cellule`, qui expose `.Pastille`, qui expose `.Perle`.
 */
function dessinDeLaBranche(brancheAvant: boolean): DocumentGenere {
  const doc = dessinerLaboratoire('trois-niveaux');
  const racine = { layoutMode: 'HORIZONTAL', primaryAxisSizingMode: 'AUTO', counterAxisSizingMode: 'AUTO', layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG' };
  ajouterUnJeu(doc, {
    id: 'branche', nom: '.Branche',
    variantes: [
      { id: 'branche-0', valeurs: { Etat: 'Vide' }, props: { ...racine } },
      { id: 'branche-1', valeurs: { Etat: 'Pleine' }, props: { ...racine } },
    ],
  });
  instancier(doc, { id: 'perle-dans-branche', parent: 'branche-1', maitre: 'perle-0', name: '.Perle', props: { isExposedInstance: true } });
  calqueDe(doc, 'branche-1').props.exposedInstances = [ref('perle-dans-branche')];
  let compteur = 50000;
  ecrireReglesDuBanc(
    (id, type, name, parent, props = {}) => poserUnCalque(doc, parent, { id, type, name, props }),
    () => compteur++,
    '.Branche', 'bibliotheque',
    [{ nom: 'Etat', role: 'libre', valeurs: ['Vide', 'Pleine'] }],
    [],
    [{ nom: 'Pastille', strict: false }],
  );
  const pose = instancier(doc, { id: 'pose-branche', parent: 'v', maitre: 'branche-0', name: '.Branche' });
  if (brancheAvant) {
    const enfants = calqueDe(doc, 'v').children;
    enfants.splice(enfants.indexOf(pose.id), 1);
    enfants.unshift(pose.id);
  }
  resoudreLesModes(doc);
  actualiserLesCouleurs(doc);
  actualiserInventaires(doc);
  return doc;
}

for (const [ordre, brancheAvant] of [['avant', true], ['après', false]] as const) {
  test(`un poseur découvert dans un variant non posé prête sa règle @icons à la pièce, posé ${ordre} .Cellule`, async () => {
    const { contrat15 } = await assemblerLeDocument(dessinDeLaBranche(brancheAvant));
    assert.equal(contrat15.pieces?.Perle?.icons?.pastille?.figmaName, 'Pastille', 'Perle décrit l’icône que Branche lui prête');
    const sourcees = Object.values(contrat15.pieces?.Branche?.props ?? {}).filter((prop) => prop.type === 'icon' && prop.source);
    assert.equal(sourcees.length, 1, 'Branche source sa prop d’icône vers Perle');
  });
}
