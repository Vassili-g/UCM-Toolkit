/** La perte d'un dégradé posé sur le tracé d'une dépendance reste dans le contrat. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { analyserLeDessin } from './generateur/analyse';
import { releveDesPeintures } from '../src/composant/contract/extractSlotTokens';
import { dessin, document, TRACE } from './dessinDuTraceDeDependance';

test('le contrat signale la perte du dégradé ajouté au tracé de la dépendance', async () => {
  const { contrat, interne } = await analyserLeDessin(document('gradient'));
  const peintures = [...interne.pourLaPublication.pieces.values()].flatMap(piece => [...piece.pourLaPublication.extracted.vuesParVariant.values()].flatMap(vue => releveDesPeintures(vue.feuille).peintures)).filter(p => p.nodeId === TRACE);
  const p = peintures.find(p => p.signature === 'type:GRADIENT_LINEAR');
  assert.ok(p);
  assert.equal(p.heritee, undefined);
  assert.equal(p.visible, true);
  assert.equal(p.libre, false);
  assert.equal(p.jeton, undefined);
  const pertes = (contrat.meta.diagnostics ?? []).filter((d: any) => /dégradé|gradient/i.test(d.message));
  assert.ok(pertes.length > 0, 'le contrat ne transmet pas le dégradé et ne signale aucune perte de dégradé');
});

test('un dégradé masqué ne produit aucune perte de dégradé', async () => {
  const doc = document('gradient');
  for (const noeud of doc.noeuds) {
    for (const peinture of noeud.props.fills ?? []) if (peinture.type === 'GRADIENT_LINEAR') peinture.visible = false;
  }
  const { contrat } = await analyserLeDessin(doc);
  assert.deepEqual((contrat.meta.diagnostics ?? []).filter((perte: any) => /dégradé|gradient/i.test(perte.message)), []);
});

test('un dégradé identique à celui du maître ne produit aucune perte de repeint', async () => {
  const doc = document('gradient');
  const peinture = doc.noeuds.find((noeud: any) => noeud.id === TRACE).props.fills;
  for (const noeud of doc.noeuds) if (/(^|;)lune-trace$/.test(noeud.id)) noeud.props.fills = structuredClone(peinture);
  const { contrat } = await analyserLeDessin(doc);
  assert.deepEqual((contrat.meta.diagnostics ?? []).filter((perte: any) => /dégradé|gradient/i.test(perte.message)), []);
});

const arrets = [{ position: 0, color: { r: 1, g: 0, b: 0, a: 1 } }, { position: 1, color: { r: 0, g: 0, b: 1, a: 1 } }];
const degrade = (transformation: number[][]) => ({ type: 'GRADIENT_LINEAR', visible: true, opacity: 1, blendMode: 'NORMAL', gradientTransform: transformation, gradientStops: arrets });
const image = (extra: object = {}) => ({ type: 'IMAGE', visible: true, opacity: 1, blendMode: 'NORMAL', scaleMode: 'FILL', imageHash: 'abc', ...extra });
const estOccurrence = (id: string) => id === TRACE || /^Ipose(-bis)?;icone-gauche;glyphe-0;lune-trace$/.test(id);

async function diagnostics(poser: (doc: any) => void): Promise<string[]> {
  const doc = dessin(['apercu'], false);
  poser(doc);
  const { contrat } = await analyserLeDessin(doc);
  return (contrat.meta.diagnostics ?? []).map((d: any) => d.message as string);
}

/** Les messages que la peinture posée sur les occurrences du tracé ajoute à ceux du dessin sans elle. */
async function nouveaux(champ: 'fills' | 'strokes', peintures: object[]): Promise<string[]> {
  const base = await diagnostics(() => undefined);
  const apres = await diagnostics((doc) => {
    for (const n of doc.noeuds) if (estOccurrence(n.id)) {
      n.props[champ] = structuredClone(peintures);
      if (champ === 'strokes') n.props.strokeWeight = 2;
    }
  });
  return apres.filter((message) => !base.includes(message));
}

test('une image que l\'hôte pose sur le tracé de la dépendance est une perte du contrat', async () => {
  assert.ok((await nouveaux('fills', [image()])).length > 0, 'l\'image disparaît sans perte');
});

test('une image posée en contour du tracé de la dépendance est une perte du contrat', async () => {
  assert.ok((await nouveaux('strokes', [image()])).length > 0, 'le contour en image disparaît sans perte');
});

test('une image masquée ou d\'opacité nulle sur le tracé de la dépendance ne produit aucune perte', async () => {
  assert.deepEqual(await nouveaux('fills', [image({ visible: false })]), []);
  assert.deepEqual(await nouveaux('fills', [image({ opacity: 0 })]), []);
});

test('la perte d\'une image de dépendance est celle d\'un calque publié : réglages compris', async () => {
  const sans = await nouveaux('fills', [image()]);
  const recadree = await nouveaux('fills', [image({ scaleMode: 'FIT' })]);
  assert.ok(recadree.length > sans.length, 'le mode de mise à l\'échelle ajoute sa perte, comme sur un calque publié');
});

/** Le dégradé du maître, et celui de l\'occurrence : même arrêts, transformations données. */
async function pertesDeDegrade(maitre: number[][], occurrence: number[][]): Promise<string[]> {
  const messages = await diagnostics((doc) => {
    for (const n of doc.noeuds) if (/(^|;)lune-trace$/.test(n.id)) {
      n.props.fills = [degrade(estOccurrence(n.id) ? occurrence : maitre)];
      n.props.boundVariables = {};
    }
  });
  return messages.filter((message) => /dégradé|gradient/i.test(message));
}

test('un dégradé que l\'hôte retourne ou déplace est une perte, un dégradé de même orientation n\'en est pas une', async () => {
  const droit = [[1, 0, 0], [0, 1, 0]];
  assert.deepEqual(await pertesDeDegrade(droit, [[1, 0, 0], [0, 1, 0]]), []);
  assert.ok((await pertesDeDegrade(droit, [[0, 1, 0], [-1, 0, 1]])).length > 0, 'le dégradé retourné passe sans perte');
  assert.ok((await pertesDeDegrade(droit, [[1, 0, 0.25], [0, 1, 0]])).length > 0, 'le dégradé déplacé passe sans perte');
});

test('un remplissage d\'ellipse repeint dans une dépendance se lit comme celui des autres tracés : un « icon »', async () => {
  const messages = async (type: string) => (await analyserLeDessin(dessin(['apercu'], true, type))).contrat.meta.diagnostics.map((d: any) => d.message as string);
  const ellipse = await messages('ELLIPSE');
  assert.deepEqual(ellipse, await messages('STAR'));
  assert.ok(ellipse.some((message: string) => /« icon »/.test(message)), 'l\'ellipse n\'est pas lue comme un tracé');
});
