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
import type { Contract, PieceEntry, PieceReference } from '@ucm-kit/core/format';
import { CONTRACT_VERSION } from '@ucm-kit/core/format';
import { ajouterUneRegleIcone, dessinerLaboratoire, type DessinLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { calqueDe } from '../../plugin-socle/tests/generateur/capacites';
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

/** Un hôte dont la pièce contient le calque `Cadre`, qu'une règle `@icons` de l'hôte nomme. */
function regleDeLHote(dessin: DessinLaboratoire): DocumentGenere {
  const doc = dessinerLaboratoire(dessin);
  ajouterUneRegleIcone(doc, 'Lanternon', 'Cadre');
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

test('une règle de l’hôte ne touche pas une pièce non exposée', async () => {
  const { contrat15 } = await assemblerLeDocument(regleDeLHote('boite'));
  assert.equal(cellule(contrat15).icons?.cadre, undefined);
  assert.equal(contrat15.icons?.cadre, undefined);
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
