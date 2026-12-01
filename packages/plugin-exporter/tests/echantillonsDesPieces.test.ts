/**
 * L'échantillon des occurrences de pièce (P22, case 5.2e, forme §2.10). Un renvoi garde, dans `echantillon`, les seuls écarts de son
 * occurrence : le contenu indicatif que l'hôte change par rapport à la variante citée. Il ne reprend jamais l'échantillon de cette
 * variante et reste interne tant que le contrat publié est la 14.0.
 *
 * L'échantillon ne porte que des valeurs de props (règle 1 d'`extractSamples.ts`) : les textes de propriété `TEXT` que l'hôte n'expose
 * pas, les textes saisis sans propriété, l'usage des dépendances et les écarts des occurrences intérieures. Une couleur, une mise en
 * page ou une taille n'y entrent pas : la vue et la feuille du renvoi les portent. Les écarts de typographie, d'effets et d'icônes ne
 * se calculent pas encore, car la vue relevée d'une occurrence ne les a pas.
 *
 * Les dessins sont ceux des laboratoires ; aucun contrat commité.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { refusDesPieces } from '@ucm-kit/core/lecteurs';
import type { PieceSample } from '@ucm-kit/core/format';
import type { RenvoiDePiece } from 'ucm-plugin-socle/src/composant/contract/renvoisDesPieces';
// @ts-expect-error Les fabriques du banc sont du JavaScript sans déclaration.
import { boite, contrat15, entree, renvoi as renvoiDuBanc, slotPiece, variante } from '../../kit/tests/banc/contrats-15.mjs';
import { dessinerLaboratoire, type DessinLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { calqueDe, idDeCopie, poserUnCalque, poserUnePropriete, surcharger } from '../../plugin-socle/tests/generateur/capacites';
import { copie } from '../../plugin-socle/tests/generateur/modele';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import { analyserLeDocument, renvoisDe } from './aides/documentDuBanc';

const LABEL = 'Label#9:9';

type Interne = Awaited<ReturnType<typeof analyserLeDocument>>['interne'];

/** L'échantillon du renvoi de l'occurrence, sans rien d'autre que ce que le test compare. */
const echantillonDe = (interne: Interne, variant: string, rang = 0): PieceSample | undefined => renvoisDe(interne, variant)[rang].echantillon;

/** Le parcours de tous les renvois d'une liste, imbriqués compris. */
function aplatir(renvois: readonly RenvoiDePiece[]): RenvoiDePiece[] {
  return renvois.flatMap((renvoi) => [renvoi, ...aplatir(renvoi.pieces)]);
}

/** Le titre de l'occurrence de `pose` prend cette valeur, comme si l'hôte l'avait saisie dans l'instance. */
function titreSaisi(doc: DocumentGenere, instance: string, valeur: string): DocumentGenere {
  surcharger(doc, instance, idDeCopie(instance, 'titre'), 'characters', valeur);
  return doc;
}

/** Le texte de `.Cellule` suit une propriété `TEXT` de la pièce, que les occurrences reçoivent avec sa valeur par défaut. */
function avecUnTexteDePropriete(doc: DocumentGenere): DocumentGenere {
  calqueDe(doc, 'cellule').props.componentPropertyDefinitions[LABEL] = { type: 'TEXT', defaultValue: 'Texte' };
  calqueDe(doc, 'texte-0').props.componentPropertyReferences.characters = LABEL;
  for (const instance of ['pose', 'pose-bis']) {
    calqueDe(doc, instance).props.componentProperties[LABEL] = { type: 'TEXT', value: 'Texte' };
    calqueDe(doc, idDeCopie(instance, 'texte-0')).props.componentPropertyReferences = { characters: LABEL };
  }
  return doc;
}

/** Un mot de plus dans `.Perle`, et ses copies dans l'occurrence intérieure de chaque occurrence de `.Cellule`. */
function avecUnMotDansLaPerle(doc: DocumentGenere): DocumentGenere {
  const modele = copie(calqueDe(doc, 'texte-0').props);
  const mot = (parent: string, id: string) => poserUnCalque(doc, parent, { id, type: 'TEXT', name: 'Mot', props: { ...copie(modele), characters: 'Mot', componentPropertyReferences: {} } });
  mot('perle-0', 'mot-perle');
  mot('interieur-0', idDeCopie('interieur-0', 'mot-perle'));
  for (const instance of ['pose', 'pose-bis']) mot(idDeCopie(instance, 'interieur-0'), idDeCopie(idDeCopie(instance, 'interieur-0'), 'mot-perle'));
  return doc;
}

async function analyser(dessin: DessinLaboratoire, retoucher: (doc: DocumentGenere) => DocumentGenere = (doc) => doc) {
  return analyserLeDocument(retoucher(dessinerLaboratoire(dessin)));
}

test('une occurrence identique à sa variante citée n’a aucun écart, et la clé est absente plutôt que vide', async () => {
  const { interne } = await analyser('textes-meme-valeur');
  for (const variant of ['v', 'v-bis']) {
    const [occurrence] = renvoisDe(interne, variant);
    assert.equal(occurrence.echantillon, undefined, variant);
    assert.equal('echantillon' in occurrence, false, `${variant} : la clé est absente, pas vide`);
  }
});

test('aucun laboratoire ne produit un écart vide', async () => {
  const dessins: DessinLaboratoire[] = ['valeurs', 'deux-expositions', 'piece-absente', 'trois-niveaux', 'icones', 'slot-hote', 'slot-piece', 'boite', 'textes-differents', 'imbrique'];
  for (const dessin of dessins) {
    const { interne } = await analyser(dessin);
    for (const renvoi of aplatir([...interne.pourLaPublication.renvoisDesPieces.values()].flat())) {
      const { echantillon } = renvoi;
      if (echantillon === undefined) continue;
      const plein = [echantillon.args, echantillon.text, echantillon.composes, echantillon.pieces]
        .some((champ) => (Array.isArray(champ) ? champ.length > 0 : champ !== undefined && Object.keys(champ).length > 0));
      assert.ok(plein, `${dessin} : ${renvoi.nodeId} porte un écart vide`);
    }
  }
});

test('un texte saisi sans propriété donne un écart de texte, et rien d’autre', async () => {
  const { interne } = await analyser('textes-meme-valeur', (doc) => titreSaisi(doc, 'pose', 'Nouveau titre'));
  assert.deepEqual(echantillonDe(interne, 'v'), {
    slotPath: ['cellule'],
    text: [{ slotPath: ['label-2'], figmaLayer: 'Titre', value: 'Nouveau titre' }],
  });
  assert.equal(echantillonDe(interne, 'v-bis'), undefined, 'l’occurrence de v-bis garde les textes de la variante citée');
});

test('une couleur repeinte par l’hôte n’est pas un écart d’échantillon : elle vit dans la feuille du renvoi (§2.10, règle 1)', async () => {
  // `textes-differents` repeint le titre de `pose` ; `pose-bis` garde la couleur de la pièce.
  const { interne } = await analyser('textes-differents');
  const [repeinte] = renvoisDe(interne, 'v');
  const [temoin] = renvoisDe(interne, 'v-bis');
  assert.notDeepEqual(repeinte.feuille, temoin.feuille, 'la couleur repeinte change la feuille du renvoi');
  assert.equal(repeinte.echantillon, undefined);
  assert.equal(temoin.echantillon, undefined);
});

test('une mise en page ou une taille que l’hôte impose n’est pas un écart d’échantillon : la vue du renvoi la porte', async () => {
  // `boite` pose une borne de largeur, une opacité et une rotation sur `pose`.
  const { interne } = await analyser('boite');
  const [occurrence] = renvoisDe(interne, 'v');
  const [temoin] = renvoisDe(interne, 'v-bis');
  assert.notDeepEqual({ bounds: occurrence.structure.bounds, rotation: occurrence.structure.rotation }, { bounds: temoin.structure.bounds, rotation: temoin.structure.rotation }, 'la mise en page imposée change la vue de l’occurrence');
  assert.equal(occurrence.echantillon, undefined);
  assert.equal(temoin.echantillon, undefined);
});

test('une valeur égale à celle de la variante citée n’est pas un écart, même quand l’hôte la pose lui-même (A22d)', async () => {
  // A22d reste ouvert : le contrat ne dit pas si l'hôte a réglé une valeur sur celle que la variante porte déjà. L'échantillon suit la
  // forme d'aujourd'hui (§2.10, « les écarts de l'occurrence ») : une valeur égale ne se publie pas. La case 1.6 tranche d'après la
  // construction 13, et un champ de plus passerait alors par 5.12.
  const { interne } = await analyser('textes-meme-valeur', (doc) => titreSaisi(avecUnTexteDePropriete(doc), 'pose', 'Titre'));
  assert.equal(echantillonDe(interne, 'v'), undefined, 'le titre saisi égale celui de la variante citée');

  const propriete = await analyser('textes-meme-valeur', (doc) => {
    avecUnTexteDePropriete(doc);
    poserUnePropriete(doc, 'pose', LABEL, 'Texte');
    return doc;
  });
  assert.equal(echantillonDe(propriete.interne, 'v'), undefined, 'la propriété TEXT posée à sa valeur par défaut n’est pas un écart');
});

test('un texte de propriété TEXT que l’hôte n’expose pas va dans args, jamais dans text', async () => {
  const { interne } = await analyser('textes-meme-valeur', (doc) => {
    avecUnTexteDePropriete(doc);
    poserUnePropriete(doc, 'pose', LABEL, 'Autre texte');
    return doc;
  });
  assert.deepEqual(echantillonDe(interne, 'v'), { slotPath: ['cellule'], args: { label: 'Autre texte' } }, 'le texte lié à la propriété n’est pas repris dans text');
  assert.equal(echantillonDe(interne, 'v-bis'), undefined);
});

test('une propriété TEXT que l’hôte expose se règle sur sa prop : l’occurrence ne la répète pas', async () => {
  const { interne } = await analyser('deux-expositions', (doc) => {
    calqueDe(doc, 'cellule').props.componentPropertyDefinitions[LABEL] = { type: 'TEXT', defaultValue: 'Texte' };
    calqueDe(doc, 'texte-0').props.componentPropertyReferences.characters = LABEL;
    for (const instance of ['pose', 'pose-bis', 'pose-seconde']) {
      calqueDe(doc, instance).props.componentProperties[LABEL] = { type: 'TEXT', value: 'Texte' };
      calqueDe(doc, idDeCopie(instance, 'texte-0')).props.componentPropertyReferences = { characters: LABEL };
    }
    poserUnePropriete(doc, 'pose', LABEL, 'Posé par l’hôte');
    return doc;
  });
  assert.equal(interne.props.label?.source?.prop, 'label', 'l’hôte expose la propriété de la pièce');
  assert.equal(echantillonDe(interne, 'v'), undefined);
});

test('l’usage d’une dépendance que l’occurrence change est un écart de composes, à l’adresse de la vue de l’occurrence', async () => {
  const { interne } = await analyser('icones', (doc) => {
    poserUnePropriete(doc, idDeCopie('pose', 'glyphe'), 'Motif', 'Lune');
    return doc;
  });
  assert.deepEqual(echantillonDe(interne, 'v', 0), {
    slotPath: ['cellule'],
    composes: [{ figmaLayer: 'Glyphe', component: 'Signe', args: { motif: 'lune' }, slotPath: ['glyphe'] }],
  });
  assert.equal(echantillonDe(interne, 'v', 1), undefined, 'la seconde occurrence de v garde l’usage de la variante citée');
  assert.equal(echantillonDe(interne, 'v-bis'), undefined);
});

test('une occurrence intérieure qui change un texte porte son écart dans les pieces de l’occurrence qui la contient', async () => {
  const { interne } = await analyser('piece-absente', (doc) => {
    avecUnMotDansLaPerle(doc);
    surcharger(doc, idDeCopie('pose', 'interieur-0'), idDeCopie(idDeCopie('pose', 'interieur-0'), 'mot-perle'), 'characters', 'Autre mot');
    return doc;
  });
  const [occurrence] = renvoisDe(interne, 'v');
  assert.equal(occurrence.pieces.length, 1, 'la Perle intérieure a son renvoi');
  assert.deepEqual(echantillonDe(interne, 'v'), {
    slotPath: ['cellule'],
    pieces: [{ slotPath: ['perle'], text: [{ slotPath: ['label'], figmaLayer: 'Mot', value: 'Autre mot' }] }],
  }, 'l’occurrence extérieure ne garde aucun écart propre, et le texte intérieur ne remonte pas dans son text');
  assert.equal(echantillonDe(interne, 'v-bis'), undefined);
});

test('le même slotPath dans deux variants : un écart par renvoi, chacun dans son variant', async () => {
  const { interne } = await analyser('textes-meme-valeur', (doc) => titreSaisi(titreSaisi(doc, 'pose', 'Titre de v'), 'pose-bis', 'Titre de v-bis'));
  const [dansV] = renvoisDe(interne, 'v');
  const [dansVBis] = renvoisDe(interne, 'v-bis');
  assert.deepEqual(dansV.slotPath, dansVBis.slotPath, 'les deux variants citent le même slotPath');
  assert.deepEqual(dansV.echantillon?.text?.map(({ value }) => value), ['Titre de v']);
  assert.deepEqual(dansVBis.echantillon?.text?.map(({ value }) => value), ['Titre de v-bis']);
});

/**
 * Le contrat 15.0 que l'assemblage du lot 5.3 produira, réduit à ce que la validation 3.3b lit : l'hôte `Groupe` pose la pièce
 * `Cellule` dans ses variants `v` et `v-bis`, dont la vue est celle que le moteur relève sur l'occurrence. Les échantillons sont ceux
 * du moteur, un par variant, adressés au `slotPath` du renvoi.
 */
function contratDeTest(interne: Interne, variants: ReadonlyArray<{ nodeId: string; sample: string }>, props: Record<string, unknown> = {}) {
  const [occurrence] = renvoisDe(interne, 'v');
  const contrat = contrat15({
    name: 'Groupe',
    viewStructures: { h: boite([slotPiece('cellule', '.Cellule', 'Cellule')]), p: copie(occurrence.structure) },
    variantViews: { h: { structure: 'h' }, p: { structure: 'p' } },
    variants: variants.map(({ nodeId, sample }) => variante(nodeId, {}, 'h', {
      sample,
      pieces: [renvoiDuBanc(['cellule'], `${nodeId}:pose`, 'cellule-0', 'p')],
    })),
    samples: Object.fromEntries(variants.map(({ nodeId, sample }) => [sample, { pieces: [echantillonDe(interne, nodeId)] }])),
    pieces: { Cellule: entree('.Cellule', '9:0', { view: 'p' }, [variante('cellule-0', undefined, 'p')], { props }) },
  });
  return contrat;
}

test('un échantillon assemblé dans un contrat 15.0 de test passe la validation 3.3b du kit, et la validation refuse un écart mal adressé', async () => {
  const { interne } = await analyser('textes-meme-valeur', (doc) => {
    titreSaisi(titreSaisi(avecUnTexteDePropriete(doc), 'pose', 'Titre de v'), 'pose-bis', 'Titre de v-bis');
    poserUnePropriete(doc, 'pose', LABEL, 'Autre texte');
    return doc;
  });
  const contrat = contratDeTest(interne, [{ nodeId: 'v', sample: 's1' }, { nodeId: 'v-bis', sample: 's2' }], { label: { type: 'string' } });
  assert.deepEqual(echantillonDe(interne, 'v')?.args, { label: 'Autre texte' }, 'l’échantillon de v porte un texte de propriété et un texte saisi');
  assert.deepEqual(refusDesPieces(contrat), [], 'chaque variant qui cite un échantillon porte le renvoi de son slotPath');

  const faux = copie(contrat);
  faux.samples.s1.pieces[0].slotPath = ['inconnu'];
  assert.ok(refusDesPieces(faux).some((refus: { point: number }) => refus.point === 3), 'un écart sans renvoi du variant est refusé');
});

test('deux variants qui partagent un échantillon en portent chacun le renvoi : le même écart passe, et un variant sans renvoi le fait refuser', async () => {
  const { interne } = await analyser('textes-meme-valeur', (doc) => titreSaisi(titreSaisi(doc, 'pose', 'Même titre'), 'pose-bis', 'Même titre'));
  assert.deepEqual(echantillonDe(interne, 'v'), echantillonDe(interne, 'v-bis'));
  const contrat = contratDeTest(interne, [{ nodeId: 'v', sample: 's' }, { nodeId: 'v-bis', sample: 's' }]);
  assert.deepEqual(refusDesPieces(contrat), []);

  contrat.variants[1].pieces = [];
  contrat.viewStructures.h0 = boite();
  contrat.variantViews.h0 = { structure: 'h0' };
  contrat.variants[1].view = 'h0';
  assert.ok(refusDesPieces(contrat).some((refus: { point: number; chemin: string }) => refus.point === 3 && refus.chemin === 'samples.s.pieces[0].slotPath'));
});

test('la sortie publiée garde la 14.0 : aucun écart de pièce dans les échantillons ni ailleurs', async () => {
  const retouches: Array<[DessinLaboratoire, (doc: DocumentGenere) => DocumentGenere]> = [
    ['textes-meme-valeur', (doc) => titreSaisi(avecUnTexteDePropriete(doc), 'pose', 'Nouveau titre')],
    ['icones', (doc) => { poserUnePropriete(doc, idDeCopie('pose', 'glyphe'), 'Motif', 'Lune'); return doc; }],
    ['piece-absente', (doc) => avecUnMotDansLaPerle(doc)],
  ];
  for (const [dessin, retoucher] of retouches) {
    const { contrat } = await analyser(dessin, retoucher);
    assert.equal(contrat.meta.contractVersion, '14.0', dessin);
    for (const echantillon of Object.values<Record<string, unknown>>(contrat.samples ?? {})) assert.equal('pieces' in echantillon, false, dessin);
    assert.equal(/"echantillon"/.test(JSON.stringify(contrat)), false, dessin);
  }
});
