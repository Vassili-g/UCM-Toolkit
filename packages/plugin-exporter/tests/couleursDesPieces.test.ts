/**
 * Les couleurs d'une pièce selon D2 (P22, case 5.4 ; FORME-CONTRAT-15 §2.7, F13 à F15, F17, F18).
 *
 * Chaque emplacement du maître d'une pièce (chemin du calque, champ, token) reçoit un verdict : réelle (token du composant hôte),
 * aperçu (remplacé par chaque occurrence qui peut montrer la variante, au moins une la montrant) ou anomalie (tout le reste). Une
 * couleur d'aperçu ne se publie nulle part ; une anomalie se publie comme une couleur réelle, sans diagnostic. Sans dossier désigné
 * (fichier libre), seul le remplacement compte.
 *
 * Les dessins sont ceux des laboratoires, aux noms inventés : `apercu` (A21), `apercus-remplaces` et `apercu-sans-instance`. Le
 * gris d'aperçu est la primitive `grey/300`, hors du composant. Aucun contrat commité.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { champsInvalidesDuContrat, refusDesPieces, valideurDeSchema } from '@ucm-kit/core/lecteurs';
import type { Contract, PieceReference } from '@ucm-kit/core/format';
import { CONTRACT_VERSION } from '@ucm-kit/core/format';
import { jugerLesCouleursDesPieces } from 'ucm-plugin-socle/src/composant/contract/jugementDesCouleurs';
import type { Verdict } from 'ucm-plugin-socle/src/composant/contract/jugementDesCouleurs';
import { dessinerLaboratoire, peintureLaboratoire, type DessinLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import { enDur, repeindre } from '../../plugin-socle/tests/generateur/enDur';
import { calqueDe, idDeCopie, surcharger } from '../../plugin-socle/tests/generateur/capacites';
import { peinturesLibresDe } from '../../plugin-socle/tests/generateur/verite';
import { assemblerLeDocument } from './aides/documentDuBanc';

const GRIS = '{primitives.grey.300}';
const HOTE = '{components.lanternon.color.fond}';
const DOSSIER = { dossierDesComposants: 'components' };

/** Le gris d'aperçu devient une variable du dossier de l'hôte : le composant `Lanternon` le possède. */
function grisDeLHote(doc: DocumentGenere): DocumentGenere {
  const variable = doc.variables.find(({ id }) => id === 'gris');
  assert.ok(variable, 'le dessin pose la variable gris');
  Object.assign(variable, { name: 'Lanternon/color/fond', variableCollectionId: 'c', valuesByMode: { 'c:Valeur': { r: 0.5, g: 0.5, b: 0.5, a: 1 } } });
  return doc;
}

const aplatir = (renvois: readonly PieceReference[] = []): PieceReference[] => renvois.flatMap((renvoi) => [renvoi, ...aplatir(renvoi.pieces)]);

/** Les références d'une feuille de couleurs et de contours. */
function referencesDe(tokens: Record<string, unknown> = {}, strokes: Record<string, unknown> = {}): string[] {
  return [
    ...Object.values(tokens).map(String),
    ...Object.values(strokes).map((contour) => String((contour as { color: unknown }).color)),
  ];
}

/** Les références que publient les variantes de l'entrée d'une pièce. */
const dansLEntree = (contrat: Contract, piece = 'Cellule') => (contrat.pieces?.[piece]?.variants ?? []).flatMap(({ tokens, strokes }) => referencesDe(tokens, strokes));

/** Les références que publient les renvois de l'hôte et des entrées, imbriqués compris. */
function dansLesRenvois(contrat: Contract): string[] {
  const variants = [...contrat.variants, ...Object.values(contrat.pieces ?? {}).flatMap((entree) => entree.variants)];
  return variants.flatMap((variant) => aplatir(variant.pieces)).flatMap(({ tokens, strokes }) => referencesDe(tokens, strokes));
}

/** Les références que publie la variante de ce `nodeId` dans l'entrée. */
const dansLaVariante = (contrat: Contract, nodeId: string, piece = 'Cellule') => {
  const variante = contrat.pieces?.[piece]?.variants.find((entree) => entree.nodeId === nodeId);
  assert.ok(variante, `variante ${nodeId}`);
  return referencesDe(variante.tokens, variante.strokes);
};

function estValide(contrat: Contract, message: string): void {
  const valide = valideurDeSchema(CONTRACT_VERSION);
  assert.equal(valide(contrat), true, `${message} : ${JSON.stringify((valide as unknown as { errors?: unknown[] }).errors?.slice(0, 3))}`);
  assert.deepEqual(refusDesPieces(contrat), [], message);
  assert.deepEqual(champsInvalidesDuContrat(contrat), [], message);
}

/** Les verdicts d'un token, tels que le jugement les range, par variante. */
function verdictsDe(jugement: ReturnType<typeof jugerLesCouleursDesPieces>, token: string): Record<string, Verdict[]> {
  const parVariante: Record<string, Verdict[]> = {};
  for (const couleur of jugement.couleurs.filter((entree) => entree.token === token)) (parVariante[couleur.variant] ??= []).push(couleur.verdict);
  return parVariante;
}

// ---- Une couleur d'aperçu ne se publie nulle part --------------------------------------------------------------------------------

test('trois variantes à aperçus remplacés par toutes les occurrences ne publient rien', async () => {
  const { contrat15, interne } = await assemblerLeDocument(dessinerLaboratoire('apercus-remplaces'));
  estValide(contrat15, 'apercus-remplaces');
  assert.equal(contrat15.pieces.Cellule.variants.length, 3, 'la pièce garde ses trois variantes');
  assert.equal(dansLEntree(contrat15).includes(GRIS), false, 'le gris est absent de l’entrée');
  assert.equal(dansLesRenvois(contrat15).includes(GRIS), false, 'le gris est absent des renvois');
  assert.equal(JSON.stringify(contrat15).includes('grey'), false, 'le gris n’est cité nulle part dans le contrat');
  assert.deepEqual(verdictsDe(jugerLesCouleursDesPieces(interne), GRIS.slice(1, -1)), { 'cellule-0': ['apercu'], 'cellule-1': ['apercu'], 'cellule-2': ['apercu'] });
});

test('l’aperçu écarté laisse aux variantes leurs autres couleurs et aux renvois les couleurs que l’hôte pose', async () => {
  const { contrat15 } = await assemblerLeDocument(dessinerLaboratoire('apercus-remplaces'));
  const attendues = ['{components.laboratoire.depart}', '{components.laboratoire.arrivee}', '{components.laboratoire.troisieme}'];
  for (const [rang, reference] of attendues.entries()) assert.ok(dansLaVariante(contrat15, `cellule-${rang}`).includes(reference), `cellule-${rang} garde son fond`);
  const renvois = dansLesRenvois(contrat15);
  assert.ok(renvois.includes('{components.laboratoire.impose}'), 'la couleur que la première occurrence pose');
  assert.ok(renvois.includes('{components.laboratoire.arrivee}'), 'la couleur que la seconde occurrence pose');
});

test('une couleur d’aperçu n’apparaît dans aucun renvoi, pour aucune des variantes citées', async () => {
  for (const dessin of ['apercus-remplaces', 'apercu-sans-instance'] as DessinLaboratoire[]) {
    const { contrat15 }: { contrat15: Contract } = await assemblerLeDocument(dessinerLaboratoire(dessin));
    for (const renvoi of Object.values(contrat15.pieces ?? {}).flatMap((entree) => entree.variants).flatMap((variant) => aplatir(variant.pieces))) {
      assert.equal(referencesDe(renvoi.tokens, renvoi.strokes).includes(GRIS), false, `${dessin} : ${renvoi.nodeId}`);
    }
    for (const renvoi of contrat15.variants.flatMap((variant) => aplatir(variant.pieces))) {
      assert.equal(referencesDe(renvoi.tokens, renvoi.strokes).includes(GRIS), false, `${dessin} : ${renvoi.nodeId}`);
    }
  }
});

// ---- Une variante atteinte sans repeint publie sa couleur (A21) -------------------------------------------------------------------

test('A21 : le second renvoi atteint le gris du maître au survol sans le repeindre, donc la variante le publie', async () => {
  const { contrat15, contrat, interne } = await assemblerLeDocument(dessinerLaboratoire('apercu'), DOSSIER);
  estValide(contrat15, 'apercu');
  assert.ok(dansLaVariante(contrat15, 'cellule-1').includes(GRIS), 'la variante Hover garde son gris');
  assert.equal(dansLaVariante(contrat15, 'cellule-0').includes(GRIS), false, 'la variante Default n’en a pas');
  assert.deepEqual(verdictsDe(jugerLesCouleursDesPieces(interne, DOSSIER), GRIS.slice(1, -1)), { 'cellule-1': ['anomalie'] });
  assert.equal(contrat15.meta.diagnostics.some(({ message }: { message: string }) => message.includes(GRIS.slice(1, -1))), false, 'une anomalie ne reçoit aucun diagnostic de perte');
});

test('une variante qu’aucune occurrence ne peut montrer publie sa couleur, une autre déjà remplacée partout ne la publie pas (F15)', async () => {
  const { contrat15, contrat, interne } = await assemblerLeDocument(dessinerLaboratoire('apercu-sans-instance'), DOSSIER);
  estValide(contrat15, 'apercu-sans-instance');
  assert.equal(dansLaVariante(contrat15, 'cellule-0').includes(GRIS), false, 'Court est remplacé par ses deux occurrences');
  assert.ok(dansLaVariante(contrat15, 'cellule-1').includes(GRIS), 'Long n’est montré par aucune occurrence');
  assert.deepEqual(verdictsDe(jugerLesCouleursDesPieces(interne, DOSSIER), GRIS.slice(1, -1)), { 'cellule-0': ['apercu'], 'cellule-1': ['anomalie'] });
  assert.equal(contrat15.meta.diagnostics.some(({ message }: { message: string }) => message.includes(GRIS.slice(1, -1))), false, 'aucune couleur d’aperçu ne reçoit de diagnostic');
});

test('une occurrence qui ne peut pas montrer une variante ne l’empêche pas d’être d’aperçu ; celle qui la cite sans repeindre la publie', async () => {
  const { contrat15, interne } = await assemblerLeDocument(dessinerLaboratoire('apercu-poses-separees'), DOSSIER);
  estValide(contrat15, 'apercu-poses-separees');
  assert.equal(dansLaVariante(contrat15, 'cellule-0').includes(GRIS), false, 'seule la première occurrence peut montrer Court, et elle le repeint');
  assert.ok(dansLaVariante(contrat15, 'cellule-1').includes(GRIS), 'la seconde occurrence montre Long avec son gris');
  assert.deepEqual(verdictsDe(jugerLesCouleursDesPieces(interne, DOSSIER), GRIS.slice(1, -1)), { 'cellule-0': ['apercu'], 'cellule-1': ['anomalie'] });
});

test('un axe que l’hôte expose à ce slot rend l’autre variante atteignable : le gris d’aperçu de Court se publie', async () => {
  const { contrat15, interne } = await assemblerLeDocument(dessinerLaboratoire('apercu-axe-expose'), DOSSIER);
  estValide(contrat15, 'apercu-axe-expose');
  assert.ok(dansLaVariante(contrat15, 'cellule-0').includes(GRIS), 'la seconde occurrence atteint Court par l’axe exposé sans le repeindre');
  assert.ok(dansLaVariante(contrat15, 'cellule-1').includes(GRIS));
  assert.deepEqual(verdictsDe(jugerLesCouleursDesPieces(interne, DOSSIER), GRIS.slice(1, -1)), { 'cellule-0': ['anomalie'], 'cellule-1': ['anomalie'] });
});

// ---- Une couleur liée au dossier de l'hôte se publie ------------------------------------------------------------------------------

test('une couleur liée au dossier de l’hôte se publie même remplacée par toutes les occurrences', async () => {
  const { contrat15, interne } = await assemblerLeDocument(grisDeLHote(dessinerLaboratoire('apercus-remplaces')), DOSSIER);
  estValide(contrat15, 'gris de l’hôte');
  for (const rang of [0, 1, 2]) assert.ok(dansLaVariante(contrat15, `cellule-${rang}`).includes(HOTE), `cellule-${rang}`);
  assert.deepEqual(verdictsDe(jugerLesCouleursDesPieces(interne, DOSSIER), HOTE.slice(1, -1)), { 'cellule-0': ['reelle'], 'cellule-1': ['reelle'], 'cellule-2': ['reelle'] });
});

test('une couleur liée au dossier d’un autre composant n’est pas celle de l’hôte : remplacée partout, elle est d’aperçu', async () => {
  const doc = grisDeLHote(dessinerLaboratoire('apercus-remplaces'));
  doc.variables.find(({ id }) => id === 'gris')!.name = 'Girouette/color/fond';
  const { contrat15 } = await assemblerLeDocument(doc, DOSSIER);
  assert.equal(JSON.stringify(contrat15).includes('girouette'), false);
});

// ---- Sans dossier désigné, seul le remplacement compte (F17) ---------------------------------------------------------------------

test('dans un fichier libre sans dossier désigné, un emplacement remplacé partout est d’aperçu même sous le nom de l’hôte', async () => {
  const { contrat15, interne } = await assemblerLeDocument(grisDeLHote(dessinerLaboratoire('apercus-remplaces')));
  estValide(contrat15, 'sans dossier');
  assert.equal(JSON.stringify(contrat15).includes('lanternon.color'), false, 'la couleur de l’hôte est d’aperçu sans dossier désigné');
  assert.deepEqual(verdictsDe(jugerLesCouleursDesPieces(interne), HOTE.slice(1, -1)), { 'cellule-0': ['apercu'], 'cellule-1': ['apercu'], 'cellule-2': ['apercu'] });
});

test('dans un fichier libre sans dossier désigné, un emplacement non remplacé se publie comme en 14.0, sans constat d’anomalie', async () => {
  const { contrat15, interne } = await assemblerLeDocument(dessinerLaboratoire('apercu'));
  assert.ok(dansLaVariante(contrat15, 'cellule-1').includes(GRIS));
  assert.deepEqual(verdictsDe(jugerLesCouleursDesPieces(interne), GRIS.slice(1, -1)), { 'cellule-1': ['reelle'] });
});

// ---- La publication ne change pas ----------------------------------------------------------------------------------------------------

test('la publication relue après l’assemblage et son jugement est identique à celle d’avant', async () => {
  for (const dessin of ['apercu', 'apercus-remplaces', 'apercu-sans-instance'] as DessinLaboratoire[]) {
    for (const options of [undefined, DOSSIER]) {
      const { contrat, republie } = await assemblerLeDocument(dessinerLaboratoire(dessin), options);
      delete contrat.meta.exportedAt;
      delete republie.meta.exportedAt;
      assert.deepEqual(republie, contrat, dessin);
      assert.equal(contrat.meta.contractVersion, CONTRACT_VERSION, dessin);
      assert.equal('pieces' in contrat, true, dessin);
    }
  }
});

// ---- Une peinture en dur ne se publie jamais (Q1 de P41) -----------------------------------------------------------------------

const BLEU = (r: number) => ({ type: 'SOLID', visible: true, opacity: 1, color: { r, g: 0.5, b: 0.5 } });

test('un fond en dur remplacé par chaque occurrence reste absent des feuilles et des diagnostics', async () => {
  const doc = enDur(dessinerLaboratoire('apercus-remplaces'), 'fills', [BLEU(0.5)], ['halo-0', 'halo-1', 'halo-2']);
  repeindre(doc, 'pose', 'fills', [BLEU(0.1)]);
  repeindre(doc, 'pose-bis', 'fills', [BLEU(0.2)], 'halo-1');
  const { contrat15, interne } = await assemblerLeDocument(doc, DOSSIER);
  estValide(contrat15, 'apercus-remplaces en dur');
  const jugees = jugerLesCouleursDesPieces(interne, DOSSIER).couleurs.filter(({ enDur: libre }) => libre);
  assert.deepEqual(jugees.map(({ verdict }) => verdict), ['apercu', 'apercu', 'apercu']);
  assert.deepEqual(contrat15.meta.diagnostics.filter(({ message }: { message: string }) => /sans variable|fill|couleur/i.test(message)), [], 'aucun diagnostic de couleur non transmise');
});

test('un fond en dur que l’hôte ne remplace pas n’entre pas dans le contrat : le jugement le signale à Architect seul', async () => {
  const doc = enDur(dessinerLaboratoire('apercu-sans-instance'), 'fills', [BLEU(0.5)]);
  repeindre(doc, 'pose', 'fills', [BLEU(0.1)]);
  repeindre(doc, 'pose-bis', 'fills', [BLEU(0.2)]);
  const { contrat15, interne } = await assemblerLeDocument(doc, DOSSIER);
  estValide(contrat15, 'apercu-sans-instance en dur');
  assert.deepEqual(jugerLesCouleursDesPieces(interne, DOSSIER).couleurs.filter(({ enDur: libre }) => libre).map(({ variant, verdict }) => [variant, verdict]).sort(), [['cellule-0', 'apercu'], ['cellule-1', 'anomalie']]);
  assert.equal(dansLEntree(contrat15).some((reference) => reference.includes('libre')), false);
  assert.ok(contrat15.meta.diagnostics.some(({ message }: { message: string }) => /relié à aucune variable/.test(message)), 'la couleur non transmise de la variante en anomalie garde son diagnostic');
});

test('l’oracle du banc voit chaque peinture libre, et le jugement en rend une par emplacement', async () => {
  const doc = enDur(dessinerLaboratoire('apercu-sans-instance'), 'fills', [BLEU(0.5), BLEU(0.3)]);
  const { interne } = await assemblerLeDocument(doc, DOSSIER);
  const attendues = ['cellule-0', 'cellule-1'].flatMap((variant) => peinturesLibresDe(doc, variant).filter(({ identite }) => identite.startsWith('Halo')).map(({ champ, indice }) => `${variant}|${champ}|${indice}`));
  assert.deepEqual(attendues, ['cellule-0|fills|0', 'cellule-0|fills|1', 'cellule-1|fills|0', 'cellule-1|fills|1']);
  const jugees = jugerLesCouleursDesPieces(interne, DOSSIER).couleurs.filter(({ enDur: libre }) => libre);
  assert.deepEqual(jugees.map(({ variant, champ, indice }) => `${variant}|${champ}|${indice}`).sort(), attendues);
});

test('un fond en dur à la racine, remplacé par chaque occurrence, ne publie aucune perte de couleur', async () => {
  const doc = enDur(dessinerLaboratoire('apercus-remplaces'), 'fills', [BLEU(0.5)], ['cellule-0', 'cellule-1', 'cellule-2']);
  for (const [id, r] of [['pose', 0.1], ['pose-bis', 0.2]] as const) {
    const occurrence = calqueDe(doc, id);
    occurrence.props.fills = [BLEU(r)];
    occurrence.props.boundVariables = {};
    (occurrence.props.overrides ??= []).push({ id, overriddenFields: ['fills'] });
  }
  const { contrat15, interne } = await assemblerLeDocument(doc, DOSSIER);
  const jugement = jugerLesCouleursDesPieces(interne, DOSSIER);
  for (const id of ['cellule-0', 'cellule-1', 'cellule-2']) assert.ok(jugement.apercusEnDur.has(`${id}|fills`), `${id} est jugé d'aperçu`);
  const pertes = contrat15.meta.diagnostics.filter((d: { code: string; contractPath?: string; message: string }) =>
    d.code === 'UCM_PORTABLE_PROJECTION_WARNING' && d.contractPath?.startsWith('pieces.Cellule.') && /sans variable|couleur non transmise/.test(d.message));
  assert.deepEqual(pertes, []);
});

test('un fond en dégradé dont l’icône est recolorée n’annonce pas qu’aucune couleur n’est exportée', async () => {
  const degrade = { type: 'GRADIENT_LINEAR', visible: true, opacity: 1, blendMode: 'NORMAL', gradientTransform: [[1, 0, 0], [0, 1, 0]],
    gradientStops: [{ position: 0, color: { r: 0, g: 0, b: 0, a: 1 } }, { position: 1, color: { r: 1, g: 1, b: 1, a: 1 } }] };
  const notices = async (recolore: boolean) => {
    const doc = dessinerLaboratoire('icone-hote');
    const racine = calqueDe(doc, 'v');
    racine.props.fills = [degrade];
    racine.props.boundVariables = {};
    if (recolore) surcharger(doc, 'icone-v', idDeCopie('icone-v', idDeCopie('glyphe-0', 'etoile-trace')), 'fills', [peintureLaboratoire('troisieme')]);
    const { contrat15 } = await assemblerLeDocument(doc);
    return contrat15.meta.diagnostics.filter((d: { code: string; contractPath?: string; message: string }) =>
      d.code === 'UCM_EXPORT_NOTICE' && d.message.includes('Aucune couleur n’est exportée pour lui.') && d.message.includes(`« ${racine.name} »`));
  };
  assert.equal((await notices(false)).length, 1, 'le dégradé seul garde sa notice');
  assert.deepEqual(await notices(true), []);
});
