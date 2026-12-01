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
import { champsInvalidesDuContrat, refusDesPieces, valideurDeSchema } from '@ucm-kit/core/lecteurs';
import { CODE_APPARIEMENT_AMBIGU, CODE_SELECTION_NON_UNIQUE } from '@ucm-kit/core/format';
import type { Contract, ContractDiagnostic } from '@ucm-kit/core/format';
import { dessinerLaboratoire, dessinerUnePieceALargeurAbsente, type DessinLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { calqueDe, idDeCopie } from '../../plugin-socle/tests/generateur/capacites';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import { assemblerLeDocument } from './aides/documentDuBanc';
import { constatsNonCouverts } from './aides/constatsDuDessin';

const PERTE = 'UCM_PORTABLE_PROJECTION_WARNING';

/** Le contrat 15.0 d'un document, déjà relu comme un fichier, après les trois contrôles du kit. */
async function assembler(doc: DocumentGenere, dessin: string) {
  const resultat = await assemblerLeDocument(doc);
  const valide = valideurDeSchema('15.0');
  assert.equal(valide(resultat.contrat15), true, `${dessin} : ${JSON.stringify((valide as unknown as { errors?: unknown[] }).errors?.slice(0, 3))}`);
  assert.deepEqual(refusDesPieces(resultat.contrat15), [], dessin);
  assert.deepEqual(champsInvalidesDuContrat(resultat.contrat15), [], dessin);
  return resultat;
}

const diagnosticsDe = (contrat: Contract): ContractDiagnostic[] => contrat.meta.diagnostics ?? [];
const aLaPropriete = (propriete: string) => (diagnostic: ContractDiagnostic) => diagnostic.figma?.property === propriete;

// ---- Pertes de maître : un mock de 90 variantes sans largeur de contour --------------------------------------------------------

test('90 variantes sans largeur de contour publient une seule perte regroupée, au tableau de la pièce', async () => {
  const doc = dessinerUnePieceALargeurAbsente(90);
  const { contrat15 } = await assembler(doc, 'pièce de 90 variantes');
  const pertes = diagnosticsDe(contrat15).filter(aLaPropriete('strokeWeight'));
  assert.equal(pertes.length, 1, 'une classe, pas 90 pertes');
  const [perte] = pertes;
  assert.equal(perte.code, PERTE);
  assert.equal(perte.contractPath, 'pieces.Cellule.variants');
  assert.deepEqual(perte.slotPath, ['cadre']);
  assert.match(perte.message, /^strokeWeight manque à l'adresse \["cadre"\]\./);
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

test('l’hôte ne publie pas la perte d’un calque de sa pièce : la pièce l’a déjà', async () => {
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
  const { contrat15 } = await assembler(modifie, 'occurrence à contour changé');
  const deLOccurrence = diagnosticsDe(contrat15).filter((perte) => /\.pieces\[/.test(perte.contractPath ?? ''));
  assert.equal(deLOccurrence.length, 1);
  assert.equal(deLOccurrence[0].contractPath, 'variants[0].pieces[0]');
  assert.equal(deLOccurrence[0].figma?.property, 'strokeWeight');
  assert.match(deLOccurrence[0].message, /^strokeWeight manque à l'adresse \["cadre"\]\./);
  assert.equal(deLOccurrence[0].slotPath, undefined, 'une perte d’occurrence ne se regroupe pas');
  assert.deepEqual(constatsNonCouverts(modifie, contrat15), []);
});

test('un `SLOT` de pièce rempli par l’hôte a sa perte, au renvoi', async () => {
  const doc = dessinerLaboratoire('slot-piece');
  const { contrat15 } = await assembler(doc, 'slot-piece');
  const pertes = diagnosticsDe(contrat15).filter((perte) => perte.contractPath === 'variants[0].pieces[0]');
  assert.equal(pertes.length, 1);
  assert.match(pertes[0].message, /SLOT/);
  assert.match(pertes[0].message, /Ajout/);
  assert.deepEqual(constatsNonCouverts(doc, contrat15), []);
});

test('un mode forcé efficace a sa perte, un mode forcé inerte n’en a aucune', async () => {
  const efficace = dessinerLaboratoire('mode-efficace');
  const { contrat15 } = await assembler(efficace, 'mode-efficace');
  const pertes = diagnosticsDe(contrat15).filter(aLaPropriete('explicitVariableModes'));
  assert.deepEqual(pertes.map((perte) => perte.contractPath), ['variants[1].pieces[0]']);
  assert.match(pertes[0].message, /explicitVariableModes/);
  assert.deepEqual(constatsNonCouverts(efficace, contrat15), []);

  const inerte = dessinerLaboratoire('mode-inerte');
  const { contrat15: sansPerte } = await assembler(inerte, 'mode-inerte');
  assert.deepEqual(diagnosticsDe(sansPerte).filter(aLaPropriete('explicitVariableModes')), []);
  assert.deepEqual(constatsNonCouverts(inerte, sansPerte), []);
});

test('une couleur posée sans variable dans une dépendance reçoit une perte nommant la surcharge, dans la variante comme dans l’occurrence', async () => {
  const doc = dessinerLaboratoire('glyphe');
  const libre = { type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', color: { r: 0.9, g: 0.1, b: 0.1 } };
  calqueDe(doc, idDeCopie('pose', 'glyphe-0')).props.fills = [libre];
  calqueDe(doc, 'glyphe-0').props.fills = [libre];
  const { contrat15 } = await assembler(doc, 'glyphe repeint à la main');
  const surcharges = diagnosticsDe(contrat15).filter((perte) => /surcharge/.test(perte.message));
  assert.ok(surcharges.length >= 1, 'au moins une surcharge de peinture est dite');
  assert.ok(surcharges.every((perte) => perte.code === PERTE && perte.contractPath !== undefined));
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
  assert.ok(diagnosticsDe(dansLaPiece.contrat15).some(({ contractPath }) => contractPath === 'pieces.Cellule.props.voir'), 'L6 d’une pièce, à la propriété de la pièce');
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
  assert.deepEqual(diagnosticsDe(sansValeurPreferee).filter(({ contractPath }) => /\.pieces\[/.test(contractPath ?? '')), [], 'le renvoi de la pièce échangée n’a aucune perte');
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
  assert.match(pertes[0].message, /INSTANCE_SWAP/);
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

test('appariement : deux calques frères de même nom portent la perte d’appariement, au renvoi', async () => {
  const doc = dessinerLaboratoire('appariement');
  const { contrat15 } = await assembler(doc, 'appariement');
  const pertes = diagnosticsDe(contrat15).filter(({ code }) => code === CODE_APPARIEMENT_AMBIGU);
  assert.deepEqual(pertes.map(({ contractPath }) => contractPath), ['variants[0].pieces[0]']);
  assert.equal(diagnosticsDe(contrat15).some(({ code }) => code === CODE_SELECTION_NON_UNIQUE), false);
});

// ---- Les dessins invalides en 15.0 faute de ces pertes ---------------------------------------------------------------------------

test('les dessins que les pertes d’état, F10 et le point 7 refusaient passent le schéma 15.0 et les refus des pièces', async () => {
  for (const dessin of ['selection-absente', 'selection-double', 'selection-double-identique', 'matrice-clairsemee', 'appariement', 'echange-illisible', 'dependance-exposee'] as DessinLaboratoire[]) {
    await assembler(dessinerLaboratoire(dessin), dessin);
  }
});

test('dependance-exposee : la source d’une dépendance nomme son contrat ; la prop de l’hôte qui la traverse attend le lot 4.3', async () => {
  const doc = dessinerLaboratoire('dependance-exposee');
  const { contrat15 } = await assembler(doc, 'dependance-exposee');
  const motif = contrat15.pieces?.Cellule.props?.motif as { source?: { slotPath: string[]; prop: string; component?: string } } | undefined;
  assert.deepEqual(motif?.source, { slotPath: ['glyphe'], prop: 'motif', component: 'Signe' });
  // L'exposition sur plusieurs niveaux (§2.5) est le lot 4.3 : l'hôte n'y reçoit pas encore `props.motif`.
  assert.deepEqual(constatsNonCouverts(doc, contrat15).map(({ objet, chemin }) => `${objet} ${chemin}`), ['prop-exposee props.motif', 'prop-exposee props.motif']);
});

// ---- Ce qui ne se publie pas ----------------------------------------------------------------------------------------------------------

test('le rôle contradictoire d’une couleur d’aperçu ne se publie pas, ni celui du relevé 14.0 qui traverse la pièce', async () => {
  const { contrat15, contrat } = await assembler(dessinerLaboratoire('apercu'), 'apercu');
  const du14 = (contrat.meta.diagnostics as ContractDiagnostic[]).filter(({ message }) => /peint (un|ici le rôle)/.test(message));
  assert.ok(du14.length >= 1, 'la 14.0 les publie');
  const hote = diagnosticsDe(contrat15).filter(({ contractPath, message }) => !(contractPath ?? '').startsWith('pieces.') && /peint (un|ici le rôle)/.test(message));
  assert.deepEqual(hote, [], 'l’hôte n’en publie aucun : ses calques ne sont pas ceux de la pièce');
});

test('la 14.0 publiée garde sa forme après l’assemblage, sans pièce ni perte regroupée', async () => {
  for (const dessin of ['perte-regroupee', 'mode-efficace', 'slot-piece', 'echange-expose', 'selection-double', 'appariement'] as DessinLaboratoire[]) {
    const { contrat, republie } = await assemblerLeDocument(dessinerLaboratoire(dessin));
    delete contrat.meta.exportedAt;
    delete republie.meta.exportedAt;
    assert.deepEqual(republie, contrat, dessin);
    assert.equal(contrat.meta.contractVersion, '14.0', dessin);
    assert.equal('pieces' in contrat, false, dessin);
    assert.equal((contrat.meta.diagnostics ?? []).some((d: ContractDiagnostic) => d.slotPath !== undefined || d.code !== PERTE && d.code !== 'UCM_EXPORT_NOTICE'), false, dessin);
  }
});
