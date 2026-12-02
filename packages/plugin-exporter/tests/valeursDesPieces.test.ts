/**
 * Les props des occurrences de pièce (P22, case 5.2c, forme §2.4 et §2.5) : `values` du renvoi, et le partage des liaisons natives entre
 * l'hôte et la variante de la pièce. Les dessins sont ceux des laboratoires ; aucun contrat commité.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { nodeIdDeLiaison } from '@ucm-kit/core/lecteurs';
import type { ExtractedPropertyBinding } from '@ucm-kit/core/format';
import { CONTRACT_VERSION } from '@ucm-kit/core/format';
import type { RenvoiDePiece } from 'ucm-plugin-socle/src/composant/contract/renvoisDesPieces';
import { dessinerLaboratoire, type DessinLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { calqueDe, idDeCopie } from '../../plugin-socle/tests/generateur/capacites';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import { analyserLeDocument, piece, renvoisDe } from './aides/documentDuBanc';

type Interne = Awaited<ReturnType<typeof analyserLeDocument>>['interne'];

/** L'analyse d'un laboratoire, avec le document qui l'a produite. */
async function analyserLeLaboratoire(dessin: DessinLaboratoire, retoucher: (doc: DocumentGenere) => void = () => {}) {
  const doc = dessinerLaboratoire(dessin);
  retoucher(doc);
  return { doc, ...(await analyserLeDocument(doc)) };
}

/** Les valeurs d'un renvoi, sans l'identité de l'occurrence. */
const valeursDe = (interne: Interne, variant: string, rang = 0) => renvoisDe(interne, variant)[rang].values;

test('la valeur et la liaison atteignent le propriétaire terminal sur trois niveaux', async () => {
  const { interne, doc } = await analyserLeLaboratoire('trois-niveaux');
  const [cellule] = renvoisDe(interne, 'v');
  for (const renvoi of [cellule, cellule.pieces[0], cellule.pieces[0].pieces[0]]) assert.deepEqual(renvoi.values, { voir: false });
  const [passee] = interne.pourLaPublication.liaisonsDesPieces.passees;
  assert.ok(passee);
  assert.equal(passee.nodeId, 'Ipose;milieu;bas;perle-fond');
  assert.ok(calqueDe(doc, passee.nodeId));
  assert.equal(passee.liaison.prop, 'voir');
  const axe = await analyserLeLaboratoire('axe-trois-niveaux');
  for (const renvoi of aplatir(renvoisDe(axe.interne, 'v'))) assert.equal(renvoi.values, undefined);
});

/** Une liaison, réduite à ce que les tests comparent. */
const resume = (liaison: ExtractedPropertyBinding) => ({ prop: liaison.prop, nodeId: liaison.nodeId, variantNodeId: liaison.variantNodeId });

/** Le parcours de tous les renvois d'une liste, imbriqués compris. */
function aplatir(renvois: readonly RenvoiDePiece[]): RenvoiDePiece[] {
  return renvois.flatMap((renvoi) => [renvoi, ...aplatir(renvoi.pieces)]);
}

test('values porte les booléens et les échanges que l’hôte pose à l’occurrence, jamais l’axe d’états de la pièce', async () => {
  const { interne } = await analyserLeLaboratoire('valeurs');
  // `valeurs` pose Voir à faux et l'échange Motif sur « Gemme » ; la pièce a aussi un axe « État », qui reste à la variante citée.
  assert.deepEqual(valeursDe(interne, 'v'), { voir: false, motif: 'Gemme' });
  assert.equal(renvoisDe(interne, 'v')[0].variant, 'cellule-0');

  const echange = await analyserLeLaboratoire('echange-piece');
  assert.deepEqual(valeursDe(echange.interne, 'v'), { voir: false, motif: '.Puce' }, 'un échange vaut le nom du composant placé, même quand c’est une pièce');
});

test('un booléen ou un échange laissé à sa valeur par défaut est écrit, pour qu’une absence n’ait qu’un sens', async () => {
  const { interne } = await analyserLeLaboratoire('valeurs');
  assert.deepEqual(valeursDe(interne, 'v-bis'), { voir: true, motif: 'Signe' }, 'pose-bis ne règle rien : les défauts de Voir et de Motif sont publiés');

  // Une pièce sans booléen ni échange (un seul axe) n'a aucun values : l'absence dit qu'il n'y a rien à poser.
  const sans = await analyserLeLaboratoire('boite');
  assert.equal(valeursDe(sans.interne, 'v'), undefined);
  assert.equal('values' in renvoisDe(sans.interne, 'v')[0], false, 'la clé est absente, pas vide');
});

test('une prop de la pièce exposée sur l’hôte passe à la variante de la pièce avec l’identifiant joint, et garde sa source', async () => {
  const analyse = await analyserLeLaboratoire('deux-expositions');
  const { doc, interne, contrat } = analyse;
  assert.deepEqual(interne.props.voir.source, { slotPath: ['cellule'], prop: 'voir' }, 'la source de la prop de l’hôte reste la clé publique de 4.2');
  assert.deepEqual(interne.props.cellule2Voir.source, { slotPath: ['cellule-2'], prop: 'voir' });

  const { restantes, passees } = interne.pourLaPublication.liaisonsDesPieces;
  assert.deepEqual(restantes, [], 'les trois liaisons de l’hôte visent un calque de la pièce et suivent une prop exposée');
  assert.deepEqual(passees.map(({ liaison }) => resume(liaison)), [
    { prop: 'voir', nodeId: 'Ipose;texte-0', variantNodeId: 'v' },
    { prop: 'cellule2Voir', nodeId: 'Ipose-seconde;texte-0', variantNodeId: 'v' },
    { prop: 'voir', nodeId: 'Ipose-bis;texte-0', variantNodeId: 'v-bis' },
  ]);
  const cellule = piece(analyse, 'cellule').pourLaPublication;
  for (const passee of passees) {
    assert.equal(passee.renvoi.variant, 'cellule-0');
    assert.ok(cellule.propertyBindings.includes(passee.liaisonDeLaPiece), 'la liaison citée est celle de la variante de la pièce');
    assert.equal(passee.liaisonDeLaPiece.nodeId, 'texte-0', 'la variante cite le calque du maître');
    assert.equal(passee.nodeId, idDeCopie(passee.renvoi.nodeId, 'texte-0'), 'l’identifiant joint reprend celui de l’occurrence');
    assert.equal(passee.nodeId, passee.liaison.nodeId, 'et redonne l’identifiant exact que la 14.0 publie');
    assert.ok(calqueDe(doc, passee.nodeId), 'le calque existe dans le document');
  }
  assert.deepEqual(passees.map(({ renvoi }) => renvoi.slotPath), [['cellule'], ['cellule-2'], ['cellule']]);

  // Le contrat publié ne garde plus ces liaisons dans les variants de l'hôte : la variante de la pièce les porte, avec son identifiant.
  const publies = contrat.variants.flatMap((variant: any) => (variant.bindings ?? []).map((placement: any) => nodeIdDeLiaison(contrat, placement)));
  assert.deepEqual(publies, []);
  const deLaPiece = contrat.pieces.Cellule.variants.flatMap((variant: any) => variant.bindings ?? []);
  assert.ok(deLaPiece.length >= 1, 'la variante de la pièce porte la liaison');

  // Les valeurs posées suivent les mêmes occurrences : chaque variant de l'hôte pose la sienne.
  assert.deepEqual(renvoisDe(interne, 'v').map(({ values }) => values), [{ voir: true }, { voir: false }]);
  assert.deepEqual(valeursDe(interne, 'v-bis'), { voir: false });
});

test('une liaison partagée garde la partition complète : restantes et passées ne perdent ni ne doublent aucune liaison', async () => {
  for (const dessin of ['deux-expositions', 'liaison', 'valeurs', 'piece-absente', 'exposition-partielle', 'icones', 'dependance-exposee', 'trois-niveaux', 'source-deux-niveaux'] as DessinLaboratoire[]) {
    const { interne } = await analyserLeLaboratoire(dessin);
    const proprietaires = [interne, ...interne.pourLaPublication.pieces.values()];
    for (const proprietaire of proprietaires) {
      const { propertyBindings, liaisonsDesPieces } = proprietaire.pourLaPublication;
      const rangees = [...liaisonsDesPieces.restantes, ...liaisonsDesPieces.passees.map(({ liaison }) => liaison)];
      assert.equal(rangees.length, propertyBindings.length, dessin);
      assert.equal(new Set(rangees).size, rangees.length, `${dessin} : aucune liaison en double`);
      for (const liaison of propertyBindings) assert.ok(rangees.includes(liaison), `${dessin} : ${liaison.nodeId}`);
    }
  }
});

test('une prop exposée à deux niveaux enchaîne les identifiants : la pièce haute passe sa liaison à la pièce basse, l’hôte joint la sienne', async () => {
  const analyse = await analyserLeLaboratoire('piece-absente');
  const { doc, interne } = analyse;
  const cellule = piece(analyse, 'cellule');
  const perle = piece(analyse, 'perle-0');
  // Cellule expose Perle (prop `voir`, source vers Perle) : sa liaison de `Iinterieur-0;pastille-0` revient à la variante de Perle.
  const { passees, restantes } = cellule.pourLaPublication.liaisonsDesPieces;
  assert.deepEqual(restantes, []);
  assert.equal(passees.length, 1);
  const [passee] = passees;
  assert.deepEqual(resume(passee.liaison), { prop: 'voir', nodeId: 'Iinterieur-0;pastille-0', variantNodeId: 'cellule-0' });
  assert.equal(passee.renvoi.nodeId, 'interieur-0');
  assert.equal(passee.renvoi.variant, 'perle-0');
  assert.equal(passee.liaisonDeLaPiece.nodeId, 'pastille-0');
  assert.ok(perle.pourLaPublication.propertyBindings.includes(passee.liaisonDeLaPiece));
  assert.equal(passee.nodeId, 'Iinterieur-0;pastille-0');
  assert.deepEqual(perle.pourLaPublication.liaisonsDesPieces.passees, [], 'Perle ne pose aucune pièce : ses liaisons restent les siennes');
  assert.equal(perle.pourLaPublication.liaisonsDesPieces.restantes.length, 1);

  // L'hôte, qui pose Cellule, joint son identifiant à celui de Cellule : la chaîne garde un seul I initial et nomme le calque du document.
  const [occurrence] = renvoisDe(interne, 'v');
  const chaine = idDeCopie(occurrence.nodeId, passee.nodeId);
  assert.equal(chaine, idDeCopie(idDeCopie('pose', 'interieur-0'), 'pastille-0'));
  assert.equal(chaine, 'Ipose;interieur-0;pastille-0');
  assert.ok(calqueDe(doc, chaine), 'le calque de la chaîne existe');
  assert.equal(occurrence.pieces[0].nodeId, idDeCopie('pose', 'interieur-0'), 'le renvoi imbriqué porte la chaîne de ses parents');
  assert.deepEqual(interne.pourLaPublication.liaisonsDesPieces, { restantes: [], passees: [] }, 'l’hôte n’expose rien de Cellule et n’a aucune liaison');

  // Les valeurs de la prop exposée remontent des deux renvois : l'hôte pose Voir à faux sur le Perle intérieur, et pas dans v-bis.
  assert.deepEqual(occurrence.values, { voir: false });
  assert.deepEqual(occurrence.pieces[0].values, { voir: false });
  assert.deepEqual(valeursDe(interne, 'v-bis'), { voir: true });
  assert.deepEqual(renvoisDe(cellule, 'cellule-0')[0].values, { voir: true }, 'dans Cellule même, Perle garde le défaut de sa prop');
});

test('F8 : une prop de l’hôte qui masque un calque de la pièce garde sa liaison dans l’hôte, au figmaPath complet, hors de values', async () => {
  const lier = (doc: DocumentGenere) => {
    calqueDe(doc, 'jeu').props.componentPropertyDefinitions['Visible#7:7'] = { type: 'BOOLEAN', defaultValue: true };
    calqueDe(doc, idDeCopie('pose', 'texte-0')).props.componentPropertyReferences = { visible: 'Visible#7:7' };
  };
  const { interne, contrat } = await analyserLeLaboratoire('valeurs', lier);
  const hote = interne.pourLaPublication;
  assert.deepEqual(hote.liaisonsDesPieces.passees, []);
  const [liaison] = hote.liaisonsDesPieces.restantes;
  assert.deepEqual({ ...liaison }, {
    prop: 'visible', figmaPropName: 'Visible#7:7', target: 'visible', nodeId: 'Ipose;texte-0', variantNodeId: 'v', figmaPath: ['.Cellule', 'Texte'],
  });
  assert.ok(interne.props.visible && interne.props.visible.source === undefined, 'la prop appartient à l’hôte');
  // La valeur posée par l'hôte se lit sur son variant, et le renvoi ne porte que l'API de la pièce.
  assert.deepEqual(hote.appliedByVariant.get('v'), { visible: false });
  assert.deepEqual(valeursDe(interne, 'v'), { voir: false, motif: 'Gemme' });
  assert.ok(contrat.variants.some((variant: any) => (variant.bindings ?? []).length > 0), 'la liaison reste publiée comme en 14.0');
});

test('une visibilité surchargée sans propriété sur un calque de la pièce sort de la vue de l’occurrence : ni valeur, ni liaison, ni perte', async () => {
  const { interne, contrat } = await analyserLeLaboratoire('structure-imposee');
  const [occurrence] = renvoisDe(interne, 'v');
  const [temoin] = renvoisDe(interne, 'v-bis');
  const slots = (renvoi: RenvoiDePiece) => (renvoi.structure.children ?? []).map(({ slot }) => slot);
  assert.deepEqual(slots(temoin), ['cadre', 'label', 'ajout'], 'sans surcharge, la vue garde le calque');
  assert.deepEqual(slots(occurrence), ['cadre', 'label'], 'la surcharge masque « Ajout » dans la vue exacte de l’occurrence');
  assert.equal(occurrence.values, undefined);
  assert.deepEqual(interne.pourLaPublication.liaisonsDesPieces, { restantes: [], passees: [] });
  assert.equal(contrat.meta.diagnostics.some((d: any) => /visible|ajout/i.test(d.message) && /perd|manque/i.test(d.message)), false, 'aucune perte nouvelle');
});

test('la sortie publiée est un contrat 15.0 sans champ interne de liaison, et ses liaisons sont celles de l’hôte qui restent', async () => {
  for (const dessin of ['valeurs', 'deux-expositions', 'piece-absente', 'echange-piece'] as DessinLaboratoire[]) {
    const { interne, contrat } = await analyserLeLaboratoire(dessin);
    assert.equal(contrat.meta.contractVersion, CONTRACT_VERSION, dessin);
    assert.ok(contrat.pieces, dessin);
    assert.equal(/"liaisonsDesPieces"|"passees"|"proprietes"/.test(JSON.stringify(contrat)), false, dessin);
    // Une liaison passée à la pièce quitte les variants de l'hôte : l'hôte ne publie que les restantes.
    const publiees = contrat.variants.flatMap((variant: any) => variant.bindings ?? []).length;
    assert.equal(publiees, interne.pourLaPublication.liaisonsDesPieces.restantes.length, dessin);
    for (const renvoi of aplatir([...interne.pourLaPublication.renvoisDesPieces.values()].flat())) {
      assert.ok(renvoi.values === undefined || Object.keys(renvoi.values).length > 0, `${dessin} : un values vide ne s'écrit pas`);
    }
  }
});
