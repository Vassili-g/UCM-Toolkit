/**
 * Un composant généré, fixé, et son export par le moteur sur le double de Figma du socle. Le banc des pièces et le test du double s'en
 * servent : le même document passe par les mêmes mains.
 */
import assert from 'node:assert/strict';
import { analyserLeComposant, handleExportComponent } from 'ucm-plugin-socle/src/composant/contract/exportComponent';
import { oublierLIndexDuDocument } from 'ucm-plugin-socle/src/composant/contract/composedComponents';
import { assemblerEn15, type OptionsDAssemblage } from 'ucm-plugin-socle/src/composant/contract/assemblageDesPieces';
import { publierLeContrat } from 'ucm-plugin-socle/src/composant/contract/publication';
import { champsInvalidesDuContrat, refusDesPieces, valideurDeSchema } from '@ucm-kit/core/lecteurs';
import { generer, tirerSpec } from '../../../plugin-socle/tests/generateur/generateur';
import { doubleDuDocument } from '../../../plugin-socle/tests/generateur/double';
import { calqueDe, poserUnCalque } from '../../../plugin-socle/tests/generateur/capacites';
import type { ChildStructure } from '@ucm-kit/core/format';
import { CONTRACT_VERSION } from '@ucm-kit/core/format';
import type { RenvoiDePiece } from 'ucm-plugin-socle/src/composant/contract/renvoisDesPieces';
import type { DocumentGenere } from '../../../plugin-socle/tests/generateur/types';

export type Anatomie = 'texte' | 'icone' | 'indicateur' | 'anneau' | 'separateur';

/** Même graine, même spec, quel que soit l'ordre des tests. Un axe de taille (`Small`, `Large`), ou un wrapper de taille exposé pour une construction `wrapper…`, et, avec `variantes: 2`, un axe `Configuration`. */
export function composantDuBanc(anatomie: Anatomie[], construction: string[] = ['direct'], variantes: 1 | 2 = 1): DocumentGenere {
  const spec = tirerSpec(4242, 1);
  spec.nom = 'Compose';
  spec.anatomie = anatomie;
  spec.construction = construction;
  spec.variantes = variantes;
  spec.profondeur = 1;
  if (construction.some((c) => c.startsWith('wrapper'))) {
    spec.axes = spec.axes.filter((axe) => axe.role !== 'taille');
    spec.wrapperTaille = { nom: 'Size', valeur: 'Medium', commun: false };
  } else {
    spec.axes = [{ nom: 'Size', role: 'taille', valeurs: ['Small', 'Large'] }];
    spec.wrapperTaille = undefined;
  }
  return generer(4242, spec);
}

/** Monte le double sur `globalThis.figma`, exporte, et rend l'état d'avant. */
export async function exporterLeDocument(doc: DocumentGenere) {
  const double = doubleDuDocument(doc);
  const precedent = (globalThis as { figma?: unknown }).figma;
  (globalThis as { figma?: unknown }).figma = double.figma;
  oublierLIndexDuDocument();
  try {
    const sortie = await handleExportComponent();
    return { double, sortie, contrat: JSON.parse(sortie.content) };
  } finally {
    (globalThis as { figma?: unknown }).figma = precedent;
    oublierLIndexDuDocument();
  }
}

/** Monte le double sur `globalThis.figma` le temps de `travail`, et rend l'état d'avant. */
async function sousLeDouble<T>(doc: DocumentGenere, travail: () => Promise<T>): Promise<T> {
  const precedent = (globalThis as { figma?: unknown }).figma;
  (globalThis as { figma?: unknown }).figma = doubleDuDocument(doc).figma;
  oublierLIndexDuDocument();
  try {
    return await travail();
  } finally {
    (globalThis as { figma?: unknown }).figma = precedent;
    oublierLIndexDuDocument();
  }
}

/** Analyse le document monté, et rend le résultat interne : une analyse incomplète lève. */
async function analyser() {
  const resultat = await analyserLeComposant(async () => {}, {});
  if (resultat.etat !== 'complete' || !resultat.interne) throw new Error('analyse incomplète');
  return { interne: resultat.interne, contrat: JSON.parse(resultat.export.content) };
}

/** Monte le double, analyse, et rend le résultat interne avec le contrat publié ; l'état d'avant est rendu. */
export async function analyserLeDocument(doc: DocumentGenere) {
  return sousLeDouble(doc, async () => {
    const { interne, contrat } = await analyser();
    return { interne, contrat };
  });
}

/**
 * Comme `analyserLeDocument`, avec le contrat 15.0 que l'assemblage range, relu comme un fichier, et la publication refaite après
 * l'assemblage (`republie`) : l'assemblage ne doit pas la changer. Le contrat publié (`contrat`) et le contrat assemblé (`contrat15`)
 * partagent la même identité d'export : sans option de jugement, ils sont égaux.
 */
export async function assemblerLeDocument(doc: DocumentGenere, options?: OptionsDAssemblage) {
  return sousLeDouble(doc, async () => {
    const { interne, contrat } = await analyser();
    const { diagnostics: _diagnostics, coverage: _couverture, ...meta } = contrat.meta;
    const assemble = await assemblerEn15(interne, meta, options);
    const republie = JSON.parse((await publierLeContrat(interne, async () => {}, () => {})).content);
    return { interne, contrat, republie, contrat15: JSON.parse(JSON.stringify(assemble)) };
  });
}

/** La publication relue après l'assemblage est celle d'avant, et le contrat publié est le contrat assemblé, hors date d'export. */
export function verifierLaPublicationInchangee(resultat: Awaited<ReturnType<typeof assemblerLeDocument>>, dessin: string): void {
  const { contrat, republie, contrat15 } = resultat;
  for (const sortie of [contrat, republie, contrat15]) delete (sortie.meta as { exportedAt?: string }).exportedAt;
  assert.deepEqual(republie, contrat, dessin);
  assert.deepEqual(contrat15, contrat, dessin);
  assert.equal(contrat.meta.contractVersion, CONTRACT_VERSION, dessin);
}

/**
 * Le contrat 15.0 d'un document, déjà relu comme un fichier, après les contrôles du kit : le schéma servi, les refus des pièces et les
 * champs du contrat. Le contrat publié est le contrat assemblé, hors date.
 */
export async function assemblerEnVerifiant(doc: DocumentGenere, dessin: string) {
  const resultat = await assemblerLeDocument(doc);
  const { exportedAt: _publie, ...publie } = resultat.contrat.meta;
  const { exportedAt: _assemble, ...assemble } = resultat.contrat15.meta;
  assert.deepEqual({ ...resultat.contrat, meta: publie }, { ...resultat.contrat15, meta: assemble }, `${dessin} : le contrat publié diffère du contrat assemblé`);
  const valide = valideurDeSchema();
  assert.equal(valide(resultat.contrat15), true, `${dessin} : ${JSON.stringify((valide as unknown as { errors?: unknown[] }).errors?.slice(0, 3))}`);
  assert.deepEqual(refusDesPieces(resultat.contrat15), [], dessin);
  assert.deepEqual(champsInvalidesDuContrat(resultat.contrat15), [], dessin);
  return resultat;
}

const VOIR = 'Voir#1:0';
const CADRE = { layoutMode: 'HORIZONTAL', primaryAxisSizingMode: 'AUTO', counterAxisSizingMode: 'AUTO', layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG' };

/** Pose un cadre auto layout entre chaque variant des laboratoires et sa pièce. */
export function sousUnCadre(doc: DocumentGenere): DocumentGenere {
  for (const [variant, pose] of [['v', 'pose'], ['v-bis', 'pose-bis']]) {
    const racine = calqueDe(doc, variant);
    const cadre = poserUnCalque(doc, variant, { id: `enveloppe-${variant}`, type: 'FRAME', name: 'Enveloppe', props: { ...CADRE } });
    racine.children = racine.children.filter((id) => id !== pose);
    cadre.children.push(pose);
    calqueDe(doc, pose).parent = cadre.id;
  }
  return doc;
}

/** La visibilité de la pièce de `v` suit une prop booléenne de l'hôte. */
export function masqueeParUneProp(doc: DocumentGenere): DocumentGenere {
  calqueDe(doc, 'jeu').props.componentPropertyDefinitions[VOIR] = { type: 'BOOLEAN', defaultValue: true };
  Object.assign(calqueDe(doc, 'pose').props, { visible: false, componentPropertyReferences: { visible: VOIR } });
  return doc;
}

/** La pièce de `v-bis` est masquée sans aucune prop. */
export function masqueeEnDur(doc: DocumentGenere): DocumentGenere {
  calqueDe(doc, 'pose-bis').props.visible = false;
  return doc;
}

type Analyse = Awaited<ReturnType<typeof analyserLeDocument>>;
type Interne = Analyse['interne'];

/** Les renvois du variant de ce nodeId. Un propriétaire qui ne pose aucune pièce n'a aucune entrée. */
export function renvoisDe(interne: Interne, nodeId: string): RenvoiDePiece[] {
  const { matrix, renvoisDesPieces } = interne.pourLaPublication;
  const entree = matrix.variants.find(({ component }) => component.id === nodeId);
  assert.ok(entree, `variant ${nodeId}`);
  return renvoisDesPieces.get(entree.component) ?? [];
}

/** L'analyse d'une pièce, par l'identifiant de son component set. */
export function piece(analyse: Analyse, id: string): Interne {
  const trouvee = analyse.interne.pourLaPublication.pieces.get(id);
  assert.ok(trouvee, `analyse de la pièce ${id}`);
  return trouvee;
}

/** La structure que le contrat publié range pour le variant de ce nodeId : l'hôte s'y arrête aux pièces. */
export function structureDuContrat(analyse: Analyse, nodeId: string): { children?: ChildStructure[] } {
  const { contrat } = analyse;
  const variant = contrat.variants.find((entree: { nodeId: string }) => entree.nodeId === nodeId);
  assert.ok(variant, `variant ${nodeId}`);
  const structure = contrat.viewStructures[contrat.variantViews[variant.view].structure];
  assert.ok(structure, `structure publiée de ${nodeId}`);
  return structure;
}
