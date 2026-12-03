/**
 * Le banc des pièces, premier parcours : un composant généré sans pièce s'exporte, le kit résout chaque variant (`vueExacteDuVariant`),
 * et le comparateur rapproche cette vue du rendu que le modèle de vérité attend, sans contrat de référence.
 *
 * Borne : ce parcours juge le moteur sur un composant sans pièce. Une occurrence se juge avec le sous-lot 1.10 ; son erreur d'adresse
 * est testée dans `plugin-socle/tests/comparateurDuBanc.test.ts`.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { comparer } from '../../plugin-socle/tests/generateur/comparateur';
import { adressesDesOccurrences, renduLu, variantsDuContrat } from '../../plugin-socle/tests/generateur/lecture';
import { occurrencesAtteignables, renduAttendu, variantsDeLHote } from '../../plugin-socle/tests/generateur/verite';
import { aUnePieceInterne, ecartsDuDocument, graineDuTirage, lancerLeBanc, resumerLeBanc } from './aides/banc';
import { composantDuBanc, exporterLeDocument } from './aides/documentDuBanc';
import { FAMILLES_DE_PIECES, genererComposantAPieces } from '../../plugin-socle/tests/generateur/pieces';
import { generer, tirerSpec } from '../../plugin-socle/tests/generateur/generateur';
import { doubleDuDocument } from '../../plugin-socle/tests/generateur/double';
import { CAS_STRESS_TEST, construireStressTest } from '../../plugin-socle/tests/generateur/casStressTest';

for (let numero = 1; numero <= 25; numero++) {
  test(`StressTest construction ${numero} : le modèle porte le dessin et l’attente de la forme`, () => {
    const { document: doc, cellules, pastilles } = construireStressTest(numero);
    const cas = CAS_STRESS_TEST.find((c) => c.numero === numero)!;
    const n = (id: string) => doc.noeuds.find((n) => n.id === id)!;
    assert.equal(new Set(doc.noeuds.map((n) => n.id)).size, doc.noeuds.length, 'chaque layer garde une identité unique');
    assert.equal(new Set(doc.variables.map((v) => `${v.variableCollectionId}/${v.name}`)).size, doc.variables.length, 'chaque variable garde un nom unique dans sa collection');
    assert.ok(cas.nom.length > 0);
    assert.equal(doc.spec.nom, numero === 19 ? 'StressTestRefus' : 'StressTest');
    assert.equal(cas.attente.type, numero === 13 ? 'ouverte' : numero === 19 ? 'refus' : 'rendu');
    const cellule = (coordonnees: Record<string, string>) => renduAttendu(doc, { variant: 'v', occurrence: { adresse: ['.Cellule#0'], coordonnees } });
    const pastille = () => renduAttendu(doc, { variant: 'v', occurrence: { adresse: ['.Pastille#0'], etat: 'Hover' } });
    switch (numero) {
      case 1: assert.notDeepEqual(cellule({ Selected: 'True' }).calques['(racine)'].couleurs, cellule({ Selected: 'False' }).calques['(racine)'].couleurs); break;
      case 2:
        for (const Taille of ['Small', 'Large']) assert.equal(cellule({ Taille, Selected: 'True' }).nonResolu, 'selection-non-unique');
        assert.notDeepEqual(n('c-Small-True').props.fills[0].color, n('c-double').props.fills[0].color);
        break;
      case 3: assert.equal(cellules.filter((id) => n(id).parent === 'v').length, 2); break;
      case 4:
        assert.equal(n('jeu').props.componentPropertyDefinitions.Size.variantOptions.length, 2);
        assert.ok(n('cellule').props.componentPropertyDefinitions.Size);
        break;
      case 5:
        assert.notEqual(n(cellules[0]).main, n(cellules[1]).main);
        assert.equal(n(cellules[1]).props.componentProperties['Afficher#1:0'].value, false);
        break;
      case 6: {
        const double = doubleDuDocument(doc);
        const pose = double.calque(cellules[0]);
        const puce = pose.exposedInstances[0];
        assert.equal(puce.exposedInstances[0].isExposedInstance, true);
        assert.deepEqual(cellule({ Selected: 'True' }).calques['.Puce#0 › .Perle#0 › Fond#0'].couleurs, ['{components.stresstest.color.primary.filled.impose.background}']);
        break;
      }
      case 7:
        assert.equal(n('c-Small-False-puce').props.isExposedInstance, true);
        assert.equal(n('c-Large-False-puce').props.isExposedInstance, false);
        assert.equal(n(cellules[1]).props.isExposedInstance, false);
        assert.deepEqual(cas.attente.pertes, ['L6']);
        break;
      case 8:
        assert.deepEqual(pastille().calques['Cadre#0'].couleurs, ['{components.stresstest.color.primary.filled.impose.background}']);
        assert.deepEqual(pastille().calques['Commun#0'].couleurs, ['{components.stresstest.color.primary.filled.impose.background}']);
        break;
      case 9:
        assert.equal(pastille().calques['Sous-titre#0'], undefined);
        assert.ok(pastille().calques['Ajout#0']);
        assert.deepEqual(pastille().calques['Cadre#0'].couleurs, ['{components.stresstest.color.primary.filled.impose.background}']);
        assert.deepEqual(cas.attente.pertes, []);
        break;
      case 10: assert.deepEqual(pastille().calques['Sous-titre#0'].couleurs, ['{components.stresstest.color.primary.filled.default.background}']); break;
      case 11: assert.equal(pastille().nonResolu, 'appariement-ambigu'); break;
      case 12:
        assert.equal(n(pastilles[0]).main, 'p-Hover');
        assert.equal(n(pastilles[1]).main, 'p-Default');
        assert.deepEqual(renduAttendu(doc, { variant: 'v-bis', occurrence: { adresse: ['.Pastille#0'], etat: 'Hover' } }).calques['Aperçu#0'].couleurs, ['{primitives.grey.300}']);
        break;
      case 13:
        assert.ok(n(pastilles[0]).props.overrides.some((o: any) => o.overriddenFields.includes('fills')));
        assert.equal(cas.attente.attend, '1.6');
        break;
      case 14:
        assert.equal(pastille().calques['Glyphe#0'].compose, 'SigneBis');
        assert.notEqual(n('signe-a-fond').type, n('signe-b-fond').type);
        break;
      case 15:
        assert.equal(pastille().calques['Cadre#0'], undefined);
        assert.equal(pastille().calques['Titre#0'].texte, 'Texte saisi');
        assert.equal(pastille().calques['Glyphe#0'].compose, 'SigneBis');
        assert.deepEqual(cas.attente.pertes, []);
        break;
      case 16:
        assert.equal(n(pastilles[0]).props.explicitVariableModes.t, 't:Dark');
        assert.ok(n(pastilles[1]).props.explicitVariableModes['sans-lien']);
        break;
      case 17:
        assert.ok(n('cellule-slot-rempli').parent?.startsWith('I'));
        assert.ok(n(cellules[0]).props.componentProperties['Contenu#4:0']);
        break;
      case 18:
        assert.equal(n('cellule').props.componentPropertyDefinitions['Choix#4:0'].preferredValues[0].key, 'cle-puce');
        assert.equal(n('cellule').props.componentPropertyDefinitions['Choix#4:0'].preferredValues[0].type, n('puce').type);
        for (const variante of n('cellule').children) {
          assert.ok(n(variante).children.some((id) => n(id).props.componentPropertyReferences?.mainComponent === 'Choix#4:0'), 'la propriété d’échange commande une instance de chaque variante');
        }
        assert.equal(n('echange-non-expose').main, 'u-Left');
        break;
      case 19:
        assert.equal(doc.noeuds.filter((n) => n.type === 'COMPONENT' && n.name === '.Item').length, 2);
        assert.equal(cas.attente.refus, 'F29');
        break;
      case 20: assert.equal(n('button-pose').props.isExposedInstance, true); break;
      case 21:
        assert.equal(n(cellules[0]).props.scaleFactor, 2);
        assert.equal(n('c-Small-False-cadre').props.relativeTransform[0][0], -1);
        break;
      case 22:
        assert.equal(n('c-Small-False').props.layoutMode, 'NONE');
        assert.equal(n('c-Small-False').props.height, 44);
        break;
      case 23:
        assert.deepEqual(doc.styles.find((s) => s.id === 'effets-stress')!.props.effects.map((e: any) => e.type), ['DROP_SHADOW', 'NOISE', 'LAYER_BLUR']);
        break;
      case 24:
        assert.ok(doc.noeuds.some((n) => n.type === 'TEXT_PATH') && doc.noeuds.some((n) => n.type === 'TRANSFORM_GROUP'));
        assert.equal(typeof doubleDuDocument(doc).calque('texte-chemin').getStyledTextSegments, 'function');
        break;
      case 25:
        for (const variante of n('cellule').children) assert.equal(n(`${variante}-contour`).props.strokeTopWeight, 2);
        {
          const double = doubleDuDocument(doc);
          assert.equal(double.calque('c-Small-False-contour').strokeWeight, double.figma.mixed);
        }
        break;
    }
  });
}

for (const famille of ['exposition', 'etats', 'echanges', 'slot', 'modes-forces', 'homonymes', 'selection-absente', 'selection-double', 'imbrication'] as const) {
  test(`famille à pièces ${famille} : un document déterministe lisible par le double`, async () => {
    const spec = { ...tirerSpec(1717, 1), anatomie: ['texte', 'piece-interne'], construction: ['direct'], variantes: 1, wrapperTaille: undefined };
    const doc = genererComposantAPieces(1717, spec, { famille, profondeur: 12 });
    assert.deepEqual(genererComposantAPieces(1717, spec, { famille, profondeur: 12 }), doc);
    assert.ok(FAMILLES_DE_PIECES.includes(famille));
    assert.equal(aUnePieceInterne(doc), true);
    const occurrence = doc.noeuds.find((n) => n.id === 'piece-pose-v')!;
    assert.ok(occurrence?.main, 'la famille pose une occurrence dans le variant de l’hôte');
    const double = doubleDuDocument(doc);
    const calque = double.calque(occurrence.id);
    assert.equal((await calque.getMainComponentAsync()).parent.name, '.Cellule');
    if (famille === 'exposition') {
      assert.equal(calque.isExposedInstance, true);
      assert.equal(doc.noeuds.filter((n) => n.parent === 'v' && n.main === occurrence.main).length, 2);
    }
    if (famille === 'etats') {
      assert.equal(calque.isExposedInstance, false);
      const etats = occurrencesAtteignables(doc, 'v', ['.Cellule#0']);
      assert.equal(etats.length, 2);
    }
    if (famille === 'echanges') assert.ok(Object.values(calque.componentProperties).some((p: any) => p.type === 'INSTANCE_SWAP' && p.value === 'signe-b'));
    if (famille === 'slot') assert.ok(calque.findOne((n: any) => n.type === 'SLOT')?.children.length > 0);
    if (famille === 'modes-forces') assert.equal(calque.explicitVariableModes.t, 't:Dark');
    const cible = { variant: 'v', occurrence: { adresse: ['.Cellule#0'], coordonnees: { Size: 'Large' }, etat: 'Hover' } };
    const rendu = renduAttendu(doc, cible);
    if (famille.startsWith('selection-')) assert.equal(rendu.nonResolu, 'selection-non-unique');
    else if (famille === 'homonymes') assert.equal(rendu.nonResolu, 'appariement-ambigu');
    else assert.equal(rendu.nonResolu, undefined);
    if (famille === 'imbrication') {
      const profondeur = Math.max(...Object.keys(rendu.calques).map((id) => id === '(racine)' ? 2 : id.split(' › ').length + 2));
      assert.equal(profondeur, 12, 'hôte et racine de la pièce compris');
    }
  });
}

test('les composants sans pièce gardent exactement le document du générateur commun', () => {
  const spec = { ...tirerSpec(82, 1), anatomie: ['texte'] };
  assert.deepEqual(genererComposantAPieces(82, spec), generer(82, spec));
});

/** Deux `Label` frères sous la racine : le rang départage leurs identités. L'icône est masquable et la couleur d'un anneau est un contour. */
const document = () => composantDuBanc(['texte', 'icone', 'texte', 'anneau'], ['visibilite', 'homonymes'], 2);

test('un composant sans pièce : le comparateur ne rend aucun écart sur chaque variant', async () => {
  const doc = document();
  const { contrat } = await exporterLeDocument(doc);
  const variants = variantsDeLHote(doc);
  assert.equal(variants.length, 2, 'le document pose deux variants');
  assert.deepEqual(variantsDuContrat(contrat), variants, 'le contrat publie les mêmes variants que l’hôte');
  for (const variant of variants) {
    const attendu = renduAttendu(doc, { variant });
    const lu = renduLu(contrat, variant);
    assert.ok(Object.keys(attendu.calques).length >= 8, `le rendu de ${variant} ne doit pas être vide : ${Object.keys(attendu.calques).join(' | ')}`);
    assert.deepEqual(comparer(attendu, lu, contrat.meta.diagnostics ?? []), [], variant);
  }
});

test('un layer porte l’identité de son chemin et du rang de son nom parmi ses frères', async () => {
  const doc = document();
  const { calques } = renduAttendu(doc, { variant: 'v' });
  assert.deepEqual(Object.keys(calques).filter((k) => k.startsWith('Label#')), ['Label#0', 'Label#1']);
  assert.ok(calques['Header#0 › Label#0'] && calques['Body#0 › Label#0'], 'deux Label sous des parents différents gardent le rang 0');
});

test('un défaut injecté dans le contrat (la couleur d’un seul layer) fait rendre exactement cet écart', async () => {
  const doc = document();
  const { contrat } = await exporterLeDocument(doc);
  const variant = 'v';
  const attendu = renduAttendu(doc, { variant });
  const jeton = '{components.compose.color.primary.filled.default.divider}';
  const abime = structuredClone(contrat);
  const donnee = abime.variants.find((v: { nodeId: string }) => v.nodeId === variant);
  // La vue du variant se copie : l'autre variant partage le même catalogue et ne doit pas bouger.
  const vue = structuredClone(abime.variantViews[donnee.view]);
  const placements = structuredClone(abime.viewPaintPlacements[vue.paintPlacements]);
  const cle = Object.keys(placements.fills).find((k) => placements.fills[k].some((c: string[]) => c.join('/') === 'label'));
  assert.ok(cle, 'un layer Label est peint par un jeton de la feuille');
  placements.fills[cle] = placements.fills[cle].filter((c: string[]) => c.join('/') !== 'label');
  placements.fills.defautInjecte = [['label']];
  donnee.tokens = { ...donnee.tokens, defautInjecte: jeton };
  abime.viewPaintPlacements.ppDefaut = placements;
  abime.variantViews.vDefaut = { ...vue, paintPlacements: 'ppDefaut' };
  donnee.view = 'vDefaut';

  const ecarts = comparer(attendu, renduLu(abime, variant), []);
  assert.equal(ecarts.length, 1, JSON.stringify(ecarts));
  assert.deepEqual(ecarts[0], { variant, identite: 'Label#0', champ: 'couleurs', attendu: [contrat.variants.find((v: { nodeId: string }) => v.nodeId === variant).tokens[cle]], lu: [jeton], normatif: true });
  const intact = 'v-bis';
  assert.deepEqual(comparer(renduAttendu(doc, { variant: intact }), renduLu(abime, intact), []), [], 'l’autre variant garde son contrat');
});

test('le comparateur voit un layer manquant, un espacement changé et un texte changé, chacun une fois', async () => {
  const doc = document();
  const { contrat } = await exporterLeDocument(doc);
  const variant = 'v';
  const attendu = renduAttendu(doc, { variant });
  const structure = (c: { variantViews: Record<string, { structure: string }>; viewStructures: Record<string, any> }) => c.viewStructures[c.variantViews[contrat.variants[0].view].structure];

  const sansAnneau = structuredClone(contrat);
  structure(sansAnneau).children = structure(sansAnneau).children.filter((s: { figmaLayer: string }) => s.figmaLayer !== 'Ring');
  assert.deepEqual(comparer(attendu, renduLu(sansAnneau, variant), []), [
    { variant, identite: '(racine)', champ: 'enfants', attendu: attendu.calques['(racine)'].enfants, lu: attendu.calques['(racine)'].enfants!.filter(nom => nom !== 'Ring#0'), normatif: true },
    { variant, identite: 'Ring#0', champ: 'calque', attendu: 'présent', lu: 'absent', normatif: true },
  ]);

  const autreGap = structuredClone(contrat);
  structure(autreGap).gap = '{components.compose.size.small.padding-x}';
  const [ecartGap, ...restes] = comparer(attendu, renduLu(autreGap, variant), []);
  assert.deepEqual(restes, []);
  assert.deepEqual([ecartGap.identite, ecartGap.champ, ecartGap.lu], ['(racine)', 'flux', { ...attendu.calques['(racine)'].flux, gap: '{components.compose.size.small.padding-x}' }]);

  const autreTexte = structuredClone(contrat);
  autreTexte.samples[contrat.variants[0].sample].text[0].value = 'Autre texte';
  assert.deepEqual(comparer(attendu, renduLu(autreTexte, variant), []), [{ variant, identite: 'Label#0', champ: 'texte', attendu: 'Exemple', lu: 'Autre texte', normatif: false }]);
});

/** Le tirage 4 de la graine 1729 : un hôte à wrapper exposé, dont la pièce `Cellule` porte un texte par une propriété TEXT (case 5.14). */
async function tirage4() {
  const graine = graineDuTirage(1729, 4);
  return genererComposantAPieces(graine, tirerSpec(graine, 4));
}

test('case 5.14 : le wrapper exposé par son drapeau publie sa prop size, sans exposedInstances sur le variant', async () => {
  const doc = await tirage4();
  assert.equal(doc.noeuds.some((n) => n.type === 'COMPONENT' && n.props.exposedInstances?.length), false, 'le dessin ne pose aucune liste exposedInstances');
  assert.equal(doc.noeuds.find((n) => n.id === 'wrapper')?.props.isExposedInstance, true);
  const { contrat } = await exporterLeDocument(doc);
  assert.deepEqual(contrat.variants[0].pieces.find((r: any) => r.nodeId === 'wrapper')?.slotPath, ['sizewrappercompose397']);
  assert.deepEqual(contrat.props.size?.source, { slotPath: ['sizewrappercompose397'], prop: 'size' });
  assert.deepEqual((await ecartsDuDocument(doc)).filter((e) => e.identite.startsWith('prop-exposee')), []);
});

test('case 5.14 : le texte d’une occurrence porté par args se lit par la liaison characters de sa pièce', async () => {
  const doc = await tirage4();
  const { contrat } = await exporterLeDocument(doc);
  const variant = contrat.variants[0].nodeId;
  const adresse = adressesDesOccurrences(contrat, variant).find((a) => a.join('/').startsWith('.Cellule'))!;
  const lu = renduLu(contrat, variant, { adresse });
  assert.equal(lu.calques['Texte#0']?.texte, 'Texte inventé');
  assert.deepEqual((await ecartsDuDocument(doc)).filter((e) => e.champ === 'texte'), []);
});

test('case 5.14 : le générateur ne dessine pas deux variables dont les noms ne diffèrent que par la casse', async () => {
  const graine = graineDuTirage(1729, 84);
  const doc = genererComposantAPieces(graine, tirerSpec(graine, 84));
  const noms = doc.variables.map((v) => v.name.toLowerCase());
  assert.deepEqual(noms.filter((nom, rang) => noms.indexOf(nom) !== rang), []);
  const { contrat } = await exporterLeDocument(doc);
  assert.equal(JSON.stringify(contrat.meta.diagnostics).includes('donne le même token'), false, 'aucune collision de token');
  assert.deepEqual(await ecartsDuDocument(doc), []);
});

test('case 5.14 : un cadre vide, seul ou enveloppant d’autres cadres vides, est une feuille facultative du contrat', async () => {
  for (const rang of [2384, 2544]) {
    const graine = graineDuTirage(1729, rang);
    const doc = genererComposantAPieces(graine, tirerSpec(graine, rang));
    const { contrat } = await exporterLeDocument(doc);
    const vide = Object.values<any>(contrat.viewStructures).flatMap((vue) => vue.children ?? []).find((c: any) => c.optional && !c.children && /^(Enveloppe 1|Mode local)$/.test(c.figmaLayer));
    assert.ok(vide, `rang ${rang} : le contrat publie le cadre vide comme slot facultatif`);
    const attendu = renduAttendu(doc, { variant: contrat.variants[0].nodeId });
    assert.deepEqual(attendu.calques[`${vide.figmaLayer}#0`], { visible: true }, `rang ${rang} : le modèle le rend comme une feuille`);
    assert.deepEqual(await ecartsDuDocument(doc), [], `rang ${rang}`);
  }
});

test('200 tirages à graine fixe : aucun écart non couvert, pièces internes comprises', async () => {
  const resultat = await lancerLeBanc({ graine: 1729, nombre: 200 });
  assert.equal(resultat.juges, 200);
  assert.deepEqual(resumerLeBanc(resultat).filter((l) => !l.startsWith('Banc des pièces') && !l.startsWith('Jugés')), [], 'aucun écart non couvert');
  assert.equal(resultat.enEcart.length, 0);
});

test('une pièce de 90 variantes (trois tailles, cinq états, six tons) s’exporte sans écart dans chaque famille', async () => {
  for (const famille of FAMILLES_DE_PIECES) {
    const spec = tirerSpec(1729, 3);
    spec.anatomie = ['texte', 'piece-interne'];
    const doc = genererComposantAPieces(1729, spec, { famille, grandJeu: true });
    const cellule = doc.noeuds.find((n) => n.id === 'piece-cellule')!;
    const attendues = 90 - (famille === 'selection-absente' ? 1 : 0) + (famille === 'selection-double' ? 1 : 0);
    assert.equal(cellule.children.length, attendues, famille);
    assert.deepEqual(await ecartsDuDocument(doc), [], famille);
  }
});

test('sans l’option, le générateur garde le jeu de quatre variantes des graines existantes', () => {
  const spec = tirerSpec(1729, 3);
  spec.anatomie = ['texte', 'piece-interne'];
  assert.equal(genererComposantAPieces(1729, spec, { famille: 'etats' }).noeuds.find((n) => n.id === 'piece-cellule')!.children.length, 4);
});
