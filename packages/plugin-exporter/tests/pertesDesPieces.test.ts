/**
 * Les pertes du contrat 15.0 d'un hôte à pièces (P22, case 5.10, FORME-CONTRAT-15 §2.11, §2.13 points 6, 7, 14 et 15).
 *
 * `assemblerEn15` range dans `meta.diagnostics` les pertes de l'hôte, de chaque pièce (variantes non posées comprises), de chaque
 * occurrence, des échanges exposés et de l'état des sélections. Chaque contrat assemblé passe le schéma 15.0 explicite, les refus des
 * pièces et les champs du contrat ; `constatsNonCouverts` juge ensuite le dessin contre ces pertes. La 14.0 reste celle que le moteur
 * publie : un test relit sa sortie après l'assemblage.
 *
 * Les dessins sont ceux des laboratoires, aux noms inventés ; aucun contrat commité. La pièce de 90 variantes sort de
 * `dessinerUnePieceALargeurAbsente`.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { CODE_APPARIEMENT_AMBIGU, CODE_SELECTION_NON_UNIQUE } from '@ucm-kit/core/format';
import type { Contract, ContractDiagnostic } from '@ucm-kit/core/format';
import { refusDuGrapheDesContrats, resoudreSource } from '@ucm-kit/core/lecteurs';
import { dessinerLaboratoire, dessinerUnePieceALargeurAbsente, type DessinLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { calqueDe, idDeCopie } from '../../plugin-socle/tests/generateur/capacites';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import { assemblerEnVerifiant, assemblerLeDocument, verifierLaPublicationInchangee } from './aides/documentDuBanc';
import { constatsNonCouverts } from './aides/constatsDuDessin';

const PERTE = 'UCM_PORTABLE_PROJECTION_WARNING';

const assembler = assemblerEnVerifiant;

const diagnosticsDe = (contrat: Contract): ContractDiagnostic[] => contrat.meta.diagnostics ?? [];
const aLaPropriete = (propriete: string) => (diagnostic: ContractDiagnostic) => diagnostic.figma?.property === propriete;

// ---- Pertes de maître : un mock de 90 variantes sans largeur de contour --------------------------------------------------------

test('90 variantes sans largeur de stroke publient une seule perte regroupée, au tableau de la pièce', async () => {
  const doc = dessinerUnePieceALargeurAbsente(90);
  const { contrat15 } = await assembler(doc, 'pièce de 90 variantes');
  const pertes = diagnosticsDe(contrat15).filter(aLaPropriete('strokeWeight'));
  assert.equal(pertes.length, 1, 'une classe, pas 90 pertes');
  const [perte] = pertes;
  assert.equal(perte.code, PERTE);
  assert.equal(perte.contractPath, 'pieces.Cellule.variants');
  assert.deepEqual(perte.slotPath, ['cadre']);
  assert.match(perte.message, /^stroke weight n’est pas transmis au chemin du layer \["cadre"\]\./);
  assert.match(perte.message, / Dans 90 variantes\.$/);
  assert.equal(contrat15.meta.coverage.portable, 'partial');
  assert.deepEqual(constatsNonCouverts(doc, contrat15), []);
});

test('une perte qui dépend de la valeur reste par variante : les variantes liées à une variable n’en portent aucune', async () => {
  const doc = dessinerUnePieceALargeurAbsente(90, [5, 6]);
  const { contrat15 } = await assembler(doc, 'pièce à deux variantes liées');
  const pertes = diagnosticsDe(contrat15).filter(aLaPropriete('strokeWeight'));
  assert.equal(pertes.length, 88);
  assert.ok(pertes.every((perte) => perte.slotPath === undefined && !/Dans \d+ variantes\.$/.test(perte.message)));
  const chemins = pertes.map((perte) => perte.contractPath);
  assert.equal(new Set(chemins).size, 88);
  assert.equal(chemins.includes('pieces.Cellule.variants[5]'), false);
  assert.equal(chemins.includes('pieces.Cellule.variants[6]'), false);
  assert.ok(chemins.includes('pieces.Cellule.variants[0]') && chemins.includes('pieces.Cellule.variants[89]'));
  assert.deepEqual(constatsNonCouverts(doc, contrat15), []);
});

test('l’hôte ne publie pas la perte d’un layer de sa pièce : la pièce l’a déjà', async () => {
  const { contrat15 } = await assembler(dessinerUnePieceALargeurAbsente(3), 'pièce de 3 variantes');
  const duCadre = diagnosticsDe(contrat15).filter((perte) => /stroke weight|strokeWeight/.test(perte.message));
  assert.deepEqual(duCadre.map((perte) => perte.contractPath), ['pieces.Cellule.variants']);
  assert.match(duCadre[0].message, / Dans 3 variantes\.$/);
});

// ---- Pertes d'occurrence --------------------------------------------------------------------------------------------------------

test('une occurrence qui garde la largeur de sa variante ne reçoit aucune perte ; celle qui la change reçoit la sienne', async () => {
  const doc = dessinerUnePieceALargeurAbsente(3);
  const { contrat15: gardee } = await assembler(doc, 'occurrence inchangée');
  assert.deepEqual(diagnosticsDe(gardee).filter((perte) => /\.pieces\[/.test(perte.contractPath ?? '')), []);

  const modifie = dessinerUnePieceALargeurAbsente(3);
  calqueDe(modifie, idDeCopie('pose', 'contour-0')).props.strokeWeight = 5;
  const { contrat15 } = await assembler(modifie, 'occurrence à stroke changé');
  const deLOccurrence = diagnosticsDe(contrat15).filter((perte) => /\.pieces\[/.test(perte.contractPath ?? ''));
  assert.equal(deLOccurrence.length, 1);
  assert.equal(deLOccurrence[0].contractPath, 'variants[0].pieces[0]');
  assert.equal(deLOccurrence[0].figma?.property, 'strokeWeight');
  assert.match(deLOccurrence[0].message, /^stroke weight n’est pas transmis au chemin du layer \["cadre"\]\./);
  assert.equal(deLOccurrence[0].slotPath, undefined, 'une perte d’instance ne se regroupe pas');
  assert.deepEqual(constatsNonCouverts(modifie, contrat15), []);
});

test('un `SLOT` de pièce rempli par l’hôte a sa perte, au renvoi', async () => {
  const doc = dessinerLaboratoire('slot-piece');
  const { contrat15 } = await assembler(doc, 'slot-piece');
  const pertes = diagnosticsDe(contrat15).filter((perte) => perte.contractPath === 'variants[0].pieces[0]');
  assert.equal(pertes.length, 1);
  assert.match(pertes[0].message, /slot/);
  assert.match(pertes[0].message, /ajoutez/);
  assert.deepEqual(constatsNonCouverts(doc, contrat15), []);
});

test('un mode forcé efficace a sa perte, un mode forcé inerte n’en a aucune', async () => {
  const efficace = dessinerLaboratoire('mode-efficace');
  const { contrat15 } = await assembler(efficace, 'mode-efficace');
  const pertes = diagnosticsDe(contrat15).filter(aLaPropriete('explicitVariableModes'));
  assert.deepEqual(pertes.map((perte) => perte.contractPath), ['variants[1].pieces[0]']);
  assert.match(pertes[0].message, /mode de variables/);
  assert.deepEqual(constatsNonCouverts(efficace, contrat15), []);

  const inerte = dessinerLaboratoire('mode-inerte');
  const { contrat15: sansPerte } = await assembler(inerte, 'mode-inerte');
  assert.deepEqual(diagnosticsDe(sansPerte).filter(aLaPropriete('explicitVariableModes')), []);
  assert.deepEqual(constatsNonCouverts(inerte, sansPerte), []);
});

test('une couleur posée sans variable dans une dépendance reçoit une perte nommant la surcharge, dans la variante comme dans l’occurrence', async () => {
  const libre = { type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', color: { r: 0.9, g: 0.1, b: 0.1 } };
  const surchargesDe = async (variante: boolean, dessin: string) => {
    const doc = dessinerLaboratoire('glyphe');
    calqueDe(doc, idDeCopie('pose', 'glyphe-0')).props.fills = [structuredClone(libre)];
    if (variante) calqueDe(doc, 'glyphe-0').props.fills = [structuredClone(libre)];
    const { contrat15 } = await assembler(doc, dessin);
    const surcharges = diagnosticsDe(contrat15).filter((perte) => /composant référencé.*couleur sans variable/.test(perte.message));
    assert.ok(surcharges.every((perte) => perte.code === PERTE));
    return surcharges.map((perte) => perte.contractPath);
  };
  // L'occurrence seule repeinte : sa perte est au renvoi.
  assert.deepEqual(await surchargesDe(false, 'occurrence repeinte'), ['variants[0].pieces[0]']);
  // La variante et l'occurrence repeintes de même : la perte est à la variante, l'occurrence n'en reçoit aucune (§2.11).
  assert.deepEqual(await surchargesDe(true, 'glyphe repeint à la main'), ['pieces.Cellule.variants[0]']);
});

// ---- Props et échanges ----------------------------------------------------------------------------------------------------------

test('une instance exposée a sa prop complète et sa source dans l’API, sans perte sauf L6 pour une exposition partielle', async () => {
  const doc = dessinerLaboratoire('deux-expositions');
  const { contrat15 } = await assembler(doc, 'deux-expositions');
  const sourcees = Object.entries(contrat15.props).filter(([, prop]) => (prop as { source?: unknown }).source !== undefined);
  assert.deepEqual(sourcees.map(([cle]) => cle), ['voir', 'cellule2Voir']);
  for (const [cle, prop] of sourcees) assert.ok((prop as { type?: string }).type, `${cle} garde son type`);
  // La première instance est exposée dans tous les variants : aucune perte. La seconde ne l'est que dans une partie : L6.
  const deProps = diagnosticsDe(contrat15).filter(({ contractPath }) => /^props./.test(contractPath ?? ''));
  assert.deepEqual(deProps.map(({ contractPath }) => contractPath), ['props.cellule2Voir']);
  assert.deepEqual(constatsNonCouverts(doc, contrat15), []);
});

test('une exposition partielle reçoit la perte L6, à sa propriété', async () => {
  const { contrat15 } = await assembler(dessinerLaboratoire('exposition-partielle'), 'exposition-partielle');
  const perte = diagnosticsDe(contrat15).find(({ contractPath }) => contractPath === 'props.format');
  assert.ok(perte);
  assert.equal(perte.code, PERTE);
  const dansLaPiece = await assembler(dessinerLaboratoire('exposition-interieure'), 'exposition-interieure');
  assert.ok(diagnosticsDe(dansLaPiece.contrat15).some(({ contractPath }) => contractPath === 'pieces.Cellule.props.voir'), 'L6 d’un composant interne, à la propriété du composant interne');
});

test('une valeur préférée d’échange exposé qui désigne une pièce reçoit sa perte, et la pièce posée par échange reçoit un renvoi sans perte', async () => {
  const exposee = dessinerLaboratoire('echange-expose');
  const { contrat15 } = await assembler(exposee, 'echange-expose');
  const perte = diagnosticsDe(contrat15).find(({ contractPath }) => contractPath === 'props.motif');
  assert.ok(perte, 'perte sur la propriété de l’hôte');
  assert.match(perte.message, /\.Puce/);
  assert.deepEqual(constatsNonCouverts(exposee, contrat15), []);

  const posee = dessinerLaboratoire('echange-piece');
  const { contrat15: sansValeurPreferee } = await assembler(posee, 'echange-piece');
  assert.deepEqual(diagnosticsDe(sansValeurPreferee).filter(({ contractPath }) => /\.pieces\[/.test(contractPath ?? '')), [], 'le renvoi du composant interne échangée n’a aucune perte');
  assert.equal(diagnosticsDe(sansValeurPreferee).some(({ contractPath }) => contractPath === 'props.motif'), false);
});

test('F10 : un échange que l’export ne sait pas nommer manque à `values`, et une perte du renvoi l’excuse', async () => {
  const doc = dessinerLaboratoire('echange-illisible');
  const { contrat15 } = await assembler(doc, 'echange-illisible');
  const renvoi = contrat15.variants[0].pieces?.[0];
  assert.ok(renvoi);
  assert.equal(renvoi.values?.motif, undefined, 'la clé de l’échange est absente');
  const pertes = diagnosticsDe(contrat15).filter(({ contractPath }) => contractPath === 'variants[0].pieces[0]');
  assert.equal(pertes.length, 1);
  assert.match(pertes[0].message, /l’échange/);
  assert.equal(contrat15.meta.coverage.portable, 'partial');
});

// ---- Les deux pertes d'état ---------------------------------------------------------------------------------------------------------

for (const dessin of ['selection-absente', 'selection-double', 'selection-double-identique', 'matrice-clairsemee'] as DessinLaboratoire[]) {
  test(`${dessin} : la sélection sans variante unique porte la perte de sélection, à chaque renvoi concerné`, async () => {
    const doc = dessinerLaboratoire(dessin);
    const { contrat15 } = await assembler(doc, dessin);
    const pertes = diagnosticsDe(contrat15).filter(({ code }) => code === CODE_SELECTION_NON_UNIQUE);
    assert.ok(pertes.length >= 1);
    assert.ok(pertes.every(({ contractPath }) => /^variants\[\d+\]\.pieces\[0\]$/.test(contractPath ?? '')));
    assert.equal(diagnosticsDe(contrat15).some(({ code }) => code === CODE_APPARIEMENT_AMBIGU), false);
    assert.equal(contrat15.meta.coverage.portable, 'partial');
  });
}

test('appariement : deux layers frères de même nom portent la perte d’appariement, au renvoi', async () => {
  const doc = dessinerLaboratoire('appariement');
  const { contrat15 } = await assembler(doc, 'appariement');
  const pertes = diagnosticsDe(contrat15).filter(({ code }) => code === CODE_APPARIEMENT_AMBIGU);
  assert.deepEqual(pertes.map(({ contractPath }) => contractPath), ['variants[0].pieces[0]']);
  assert.equal(diagnosticsDe(contrat15).some(({ code }) => code === CODE_SELECTION_NON_UNIQUE), false);
});

test('une perte regroupée au tableau d’une pièce, dite à l’adresse d’un slot, porte son `slotPath`, une perte de pièce porte son `contractPath`', async () => {
  const contrats = [(await assembler(dessinerUnePieceALargeurAbsente(90), 'pièce de 90 variantes')).contrat15];
  for (const dessin of ['perte-regroupee', 'mode-efficace', 'slot-piece', 'echange-expose', 'selection-double', 'appariement'] as DessinLaboratoire[]) {
    contrats.push((await assembler(dessinerLaboratoire(dessin), dessin)).contrat15);
  }
  let regroupees = 0;
  let dePiece = 0;
  for (const contrat of contrats) {
    for (const diagnostic of diagnosticsDe(contrat)) {
      if (/^pieces\.[^.]+\.variants$/.test(diagnostic.contractPath ?? '') && / Dans \d+ variantes\.$/.test(diagnostic.message) && /au chemin du layer \[/.test(diagnostic.message)) {
        regroupees += 1;
        assert.ok(Array.isArray(diagnostic.slotPath) && diagnostic.slotPath.length > 0, `perte regroupée sans slotPath : ${diagnostic.message}`);
      }
      if (diagnostic.contractPath?.startsWith('pieces.')) dePiece += 1;
    }
  }
  assert.ok(regroupees > 0, 'au moins une perte regroupée est jugée');
  assert.ok(dePiece > 0, 'au moins une perte de composant interne porte son contractPath');
});

// ---- Les dessins invalides en 15.0 faute de ces pertes ---------------------------------------------------------------------------

test('les dessins que les pertes d’état, F10 et le point 7 refusaient passent le schéma 15.0 et les refus des pièces', async () => {
  for (const dessin of ['selection-absente', 'selection-double', 'selection-double-identique', 'matrice-clairsemee', 'appariement', 'echange-illisible', 'dependance-exposee'] as DessinLaboratoire[]) {
    await assembler(dessinerLaboratoire(dessin), dessin);
  }
});

test('une source vers une dépendance reste relative', async () => {
  const doc = dessinerLaboratoire('dependance-exposee');
  const { contrat15 } = await assembler(doc, 'dependance-exposee');
  const motif = contrat15.pieces?.Cellule.props?.motif as { source?: { slotPath: string[]; prop: string; component?: string } } | undefined;
  assert.deepEqual(motif?.source, { slotPath: ['glyphe'], prop: 'motif', component: 'Signe' });
  assert.deepEqual(contrat15.props?.motif.source, { slotPath: ['cellule'], prop: 'motif' });
  assert.equal(contrat15.pieces?.Signe, undefined);
  assert.equal(resoudreSource(contrat15, 'motif').nonResolu, 'dependance-indisponible');
  const graphe = refusDuGrapheDesContrats([{ chemin: 'Hote.contract.json', contrat: contrat15 }]);
  assert.ok(graphe.incomplets.some(({ point, chemin }: { point: number; chemin: string }) => point === 7 && chemin === 'pieces.Cellule.props.motif.source'));
  assert.deepEqual(constatsNonCouverts(doc, contrat15), []);
});

// ---- Ce qui ne se publie pas ----------------------------------------------------------------------------------------------------------

test('le rôle contradictoire d’une couleur d’aperçu ne se publie pas, ni celui du relevé de l’hôte qui traverse la pièce', async () => {
  const { contrat15, contrat } = await assembler(dessinerLaboratoire('apercu'), 'apercu');
  const dePiece = (contrat.meta.diagnostics as ContractDiagnostic[]).filter(({ message }) => /peint (un|ici le rôle)/.test(message));
  assert.ok(dePiece.length >= 1, 'le composant interne dit les siens');
  const hote = diagnosticsDe(contrat15).filter(({ contractPath, message }) => !(contractPath ?? '').startsWith('pieces.') && /peint (un|ici le rôle)/.test(message));
  assert.deepEqual(hote, [], 'l’hôte n’en publie aucun : ses layers ne sont pas ceux du composant interne');
});

test('la publication relue après l’assemblage est identique à celle d’avant, et le contrat publié est le contrat assemblé', async () => {
  for (const dessin of ['perte-regroupee', 'mode-efficace', 'slot-piece', 'echange-expose', 'selection-double', 'appariement'] as DessinLaboratoire[]) {
    verifierLaPublicationInchangee(await assemblerLeDocument(dessinerLaboratoire(dessin)), dessin);
  }
});
