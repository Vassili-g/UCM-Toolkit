/** Les mutations du corpus éprouvent les signaux du rapport sans bloquer sur les candidats du moteur. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { champsInvalidesDuContrat, refusDesPieces } from '@ucm-kit/core/lecteurs';
import { chargerCorpus } from './aides/corpusRedondance';
import { detecterRedondance, releverRedondance, releverPertesAdmises, type FamilleAdmise } from './aides/redondance';
import { lireReference } from './aides/corpusRedondance';

let reference: FamilleAdmise[];
// Le témoin est relevé au moment du test : une évolution du moteur reste un rapport, sans rendre les tests bloquants.
const corpus = chargerCorpus().then((contrats) => {
  reference = [...new Set(contrats.flatMap(({ contrat }) => releverRedondance(contrat)
    .filter((entree) => !['perte', 'meta/diagnostics/[]'].includes(entree.famille)).map((entree) => entree.famille)))]
    .map((famille) => ({ famille, raison: 'La famille appartient au témoin avant mutation.' }));
  reference.push({ famille: 'meta/diagnostics/[]', raison: 'Le §2.11 laisse les pertes de renvois distinctes.', pertes: releverPertesAdmises(contrats) });
  return contrats;
});
const pastille = async () => structuredClone((await corpus).find(({ nom }) => nom === '.Pastille')!.contrat);
const juger = (nom: string, contrat: any) => detecterRedondance([{ nom, contrat }], reference);

function verifierAjout(original: any, contrat: any): void {
  assert.deepEqual(champsInvalidesDuContrat(contrat), champsInvalidesDuContrat(original));
  assert.deepEqual(refusDesPieces(contrat), refusDesPieces(original));
  assert.deepEqual(juger('.Pastille', contrat).candidats, []);
}

test('une classe dépliée en pertes individuelles est signalée', async () => {
  const contrat = await pastille();
  const rang = contrat.meta.diagnostics.findIndex((perte: any) => Array.isArray(perte.slotPath) && perte.contractPath === 'variants');
  assert.ok(rang >= 0, 'le corpus porte une classe de pertes');
  const classe = contrat.meta.diagnostics[rang];
  const { slotPath: _slot, ...perte } = classe;
  contrat.meta.diagnostics.splice(rang, 1, ...contrat.variants.map((_: unknown, index: number) => ({
    ...perte, contractPath: `variants[${index}]`, message: perte.message.replace(/ Dans \d+ variantes\.$/, ''),
  })));
  const candidats = juger('.Pastille', contrat).candidats;
  assert.ok(candidats.some(({ famille, occurrences }) => famille === 'perte' && occurrences === contrat.variants.length));
});

test('deux copies de couleurs sous un champ inventé sont signalées', async () => {
  const contrat = await pastille();
  const couleurs = contrat.variants.find((variant: any) => variant.tokens)?.tokens;
  assert.ok(couleurs);
  contrat.variants[0].couleursRecopiees = [structuredClone(couleurs), structuredClone(couleurs)];
  const candidats = juger('.Pastille', contrat).candidats;
  const copie = candidats.find(({ famille }) => famille === 'variants/[]/couleursRecopiees/[]');
  assert.ok(copie);
  assert.equal(copie.occurrences, 2);
  assert.equal(copie.chemins.length, 2);
  assert.match(copie.empreinte, /^[a-f0-9]{64}$/);
  assert.equal(typeof copie.gainTable, 'number');
});

test('une valeur d’axe et une variante inventées restent silencieuses', async () => {
  const original = await pastille();
  const contrat = structuredClone(original);
  const variante = structuredClone(contrat.variants[0]);
  const axe = Object.keys(variante.values).find((cle) => contrat.props[cle]?.type === 'enum' && !contrat.props[cle].source && cle !== contrat.stateModel?.axis)!;
  assert.ok(axe);
  variante.values[axe] = 'ajoutInvente';
  contrat.props[axe].values.push('ajoutInvente');
  if (contrat.figmaVariantLabels?.values[axe]) contrat.figmaVariantLabels.values[axe].ajoutInvente = 'Ajout inventé';
  variante.nodeId = '950000:100';
  contrat.variants.push(variante);
  for (const perte of contrat.meta.diagnostics) {
    if (perte.contractPath === 'variants' && Array.isArray(perte.slotPath)) {
      perte.message = perte.message.replace(/Dans \d+ variantes\.$/, `Dans ${contrat.variants.length} variantes.`);
    }
  }
  verifierAjout(original, contrat);
});

test('une pièce inventée avec vue et renvoi atteignables reste silencieuse', async () => {
  const original = await pastille();
  const contrat = structuredClone(original);
  const variante = contrat.variants[0];
  const vue = contrat.variantViews[variante.view];
  const structure = structuredClone(contrat.viewStructures[vue.structure]);
  contrat.pieces ??= {};
  contrat.pieces.Inventee = { name: '.Inventee', nodeId: '950001:1', variants: [{ nodeId: '950001:2', figmaName: '.Inventee', view: 'essaiVue' }], structure: { view: 'essaiStructure' } };
  contrat.viewStructures.essaiStructure = { sizing: structuredClone(structure.sizing) };
  contrat.variantViews.essaiVue = { structure: 'essaiStructure' };
  structure.children ??= [];
  structure.children.push({ slot: 'essaiPiece', figmaLayer: 'Pièce inventée', piece: 'Inventee' });
  contrat.viewStructures.essaiHoteStructure = structure;
  contrat.variantViews.essaiHoteVue = { ...structuredClone(vue), structure: 'essaiHoteStructure' };
  variante.view = 'essaiHoteVue';
  variante.pieces ??= [];
  variante.pieces.push({ slotPath: ['essaiPiece'], nodeId: '950001:3', variant: '950001:2', view: 'essaiVue' });
  verifierAjout(original, contrat);
});

test('le corpus actuel ne donne aucun candidat', async () => {
  assert.deepEqual(detecterRedondance(await corpus, reference).candidats, []);
});

test('une entrée absente du corpus est rendue comme inutile', async () => {
  const entree = { famille: 'variants/[]/absente', raison: 'Le témoin ne figure dans aucun contrat.' };
  assert.ok(detecterRedondance(await corpus, [...reference, entree]).inutiles.includes(entree));
});

test('le chargement refuse les familles qui couvrent la racine ou ses descendants', () => {
  for (const famille of ['', '*', '**', 'variants', 'variants/[]', 'viewStructures/*']) {
    assert.throws(() => lireReference(JSON.stringify([{ famille, raison: 'Famille trop large.' }])));
  }
});

test('un bloc nouveau et unique reste silencieux', async () => {
  const contrat = await pastille();
  contrat.variants[0].blocUniqueInvente = { texte: 'Un bloc inventé sans seconde occurrence dans le contrat.'.repeat(3) };
  assert.deepEqual(juger('.Pastille', contrat).candidats, []);
});

test('une famille admise cesse de servir quand son bloc ne se répète plus', () => {
  const entree = { famille: 'variants/[]/bloc', raison: 'Le témoin répète ce bloc dans chaque variante.' };
  const bloc = { texte: 'Un bloc inventé de plus de soixante-quatre octets pour éprouver le seuil.' };
  const unique = [{ nom: 'Invente', contrat: { variants: [{ bloc }] } }];
  assert.deepEqual(detecterRedondance(unique, [entree]).candidats, []);
  assert.deepEqual(detecterRedondance(unique, [entree]).inutiles, [entree]);
});

test('une famille admise ne couvre pas un champ inventé sous ce chemin', () => {
  const bloc = { texte: 'Un bloc inventé de plus de soixante-quatre octets pour éprouver le seuil.' };
  const reference = [{ famille: 'variants/[]/tokens', raison: 'Chaque variante publie sa feuille complète.' }];
  const contrat = { variants: [{ tokens: { invente: [bloc, bloc] } }] };
  assert.ok(detecterRedondance([{ nom: 'Invente', contrat }], reference).candidats
    .some(({ famille }) => famille === 'variants/[]/tokens/*/[]'));
});

test('la hausse de pertes de renvois distincts se compare au témoin', async () => {
  const original = (await corpus).find(({ contrat }) => releverRedondance(contrat)
    .some(({ famille, occurrences }) => famille === 'perte' && occurrences === 2))!;
  const contrat = structuredClone(original.contrat);
  const groupe = releverRedondance(contrat).find(({ famille, occurrences }) => famille === 'perte' && occurrences === 2)!;
  const perte = contrat.meta.diagnostics[groupe.chemins[0][2]];
  contrat.meta.diagnostics.push({ ...structuredClone(perte), contractPath: 'variants[999].pieces[0]' });
  assert.ok(juger(original.nom, contrat).candidats.some(({ famille, empreinte, occurrences }) =>
    famille === 'perte' && empreinte === groupe.empreinte && occurrences === 3));
});

test('une hausse de pertes identiques déjà admises est signalée', async () => {
  const contrat = await pastille();
  const avant = releverRedondance(contrat).filter(({ famille }) => famille === 'perte');
  const perte = contrat.meta.diagnostics[0];
  assert.ok(perte);
  contrat.meta.diagnostics.push({ ...structuredClone(perte), contractPath: 'variants[0]' });
  assert.ok(juger('.Pastille', contrat).candidats.some(({ famille, empreinte, occurrences }) =>
    famille === 'perte' && avant.some((entree) => entree.empreinte === empreinte && occurrences > entree.occurrences)));
});
