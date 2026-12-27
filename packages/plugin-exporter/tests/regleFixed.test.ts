/**
 * Une règle `@fixed` retire d'un hôte la prop qu'une instance exposée remonte (P57 1.3, D7 et la taille d'icône ; décision Q3).
 *
 * Le designer expose une instance (une icône) pour laisser changer son glyphe, et Figma remonte toutes ses props sur l'hôte, taille
 * comprise. La règle `@fixed` du bloc `.componentRules` dit que l'une d'elles n'appartient pas à l'API de l'hôte : la valeur de chaque
 * variante reste lue au renvoi de l'instance. Une règle `@icons` fixe aussi le glyphe et la taille de son icône.
 *
 * Les dessins sont ceux des laboratoires : `collision-axe` (l'hôte `Lanternon` expose la pièce `.Cellule` et son axe `Size`, dont
 * l'hôte a aussi un `size` propre) et `icone-hote` (l'hôte expose `Signe`, une dépendance à règles avec un glyphe échangeable).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { champsInvalidesDuContrat, refusDesPieces, valideurDeSchema } from '@ucm-kit/core/lecteurs';
import type { ResultatInterne } from 'ucm-plugin-socle/src/composant/analyse/resultat';
import type { Contract } from '@ucm-kit/core/format';
import { CONTRACT_VERSION } from '@ucm-kit/core/format';
import { buildRules } from 'ucm-plugin-socle/src/composant/contract/rulesModel';
import { calculerLesPropsFixes, retirerLesPropsFixes } from 'ucm-plugin-socle/src/composant/contract/propertySurface';
import { partiesDe } from 'ucm-plugin-socle/src/composant/contract/localisation';
import { ajouterUneRegleFixe, dessinerLaboratoire, exposerLeSigne, poserLaTailleDeLIcone } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { calqueDe, echanger, poserUnCalque } from '../../plugin-socle/tests/generateur/capacites';
import { ref } from '../../plugin-socle/tests/generateur/modele';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import { assemblerLeDocument as assemblerLeDocumentBrut } from './aides/documentDuBanc';
import { poserLesProprietesExposees } from '../../plugin-socle/src/composant/contract/propertySurface';
import type { ExpositionsLues, OccurrenceExposee } from '../../plugin-socle/src/composant/contract/propertySurface';

type Assemble = { contrat: Contract; contrat15: Contract; interne: ResultatInterne };
const assemblerLeDocument = (doc: DocumentGenere): Promise<Assemble> => assemblerLeDocumentBrut(doc) as unknown as Promise<Assemble>;

function estValide(contrat: Contract, message: string): void {
  const valide = valideurDeSchema(CONTRACT_VERSION);
  assert.equal(valide(contrat), true, `${message} : ${JSON.stringify((valide as unknown as { errors?: unknown[] }).errors?.slice(0, 3))}`);
  assert.deepEqual(refusDesPieces(contrat), [], message);
  assert.deepEqual(champsInvalidesDuContrat(contrat), [], message);
}

/** `Lanternon` expose `.Cellule` : la seconde variante pose la taille `Large`, la première la taille `Small`. L'axe exposé s'y publie `celluleSize`. */
function hoteALaTailleExposee(): DocumentGenere {
  const doc = dessinerLaboratoire('collision-axe');
  echanger(doc, 'pose-bis', 'cellule-1');
  return doc;
}

const TAILLE_EXPOSEE = 'celluleSize';
const reglesFixes = (resultat: Assemble) => resultat.interne.warnings.filter((message) => message.includes('@fixed'));

/** Le renvoi de chaque variante de l'hôte, et la taille que la variante de la pièce qu'il cite porte. */
function taillesDesRenvois(contrat: Contract): string[] {
  const piece = Object.values(contrat.pieces ?? {})[0];
  return contrat.variants.map((variante) => {
    const [renvoi] = variante.pieces ?? [];
    return String(piece.variants.find((candidate) => candidate.nodeId === renvoi.variant)?.values?.size);
  });
}

test('sans règle, la taille qu’une instance exposée remonte est publiée', async () => {
  const { contrat15 } = await assemblerLeDocument(hoteALaTailleExposee());
  estValide(contrat15, 'taille exposée');
  assert.deepEqual(contrat15.props?.[TAILLE_EXPOSEE]?.source, { slotPath: ['cellule'], prop: 'size' });
  assert.deepEqual(taillesDesRenvois(contrat15), ['small', 'large']);
});

test('une règle @fixed retire la taille exposée, et chaque variante garde la sienne dans son renvoi', async () => {
  const doc = hoteALaTailleExposee();
  // Le texte de la cible suit la forme des props exportées : `cellule-size` donne `celluleSize`.
  ajouterUneRegleFixe(doc, 'Lanternon', 'cellule-size');
  const resultat = await assemblerLeDocument(doc);
  const { contrat15 } = resultat;
  estValide(contrat15, 'taille fixée');
  assert.deepEqual(Object.keys(contrat15.props ?? {}).sort(), ['configuration', 'size'], 'seules les props de l’hôte restent');
  assert.equal(JSON.stringify(contrat15).includes(TAILLE_EXPOSEE), false, 'aucun champ du contrat ne cite la prop retirée');
  assert.deepEqual(taillesDesRenvois(contrat15), ['small', 'large'], 'le renvoi de chaque variante cite la variante de sa taille');
  assert.deepEqual(reglesFixes(resultat), []);
});

test('une taille fixée ne laisse aucun diagnostic sur la prop retirée, même quand l’instance n’est exposée que dans une variante', async () => {
  const exposeeUneFois = (): DocumentGenere => {
    const doc = hoteALaTailleExposee();
    calqueDe(doc, 'pose-bis').props.isExposedInstance = false;
    return doc;
  };
  const chemins = (contrat: Contract) => (contrat.meta.diagnostics ?? []).map((diagnostic) => diagnostic.contractPath);
  assert.ok(chemins((await assemblerLeDocument(exposeeUneFois())).contrat15).includes(`props.${TAILLE_EXPOSEE}`), 'sans règle, la perte d’exposition nomme la prop');

  const doc = exposeeUneFois();
  ajouterUneRegleFixe(doc, 'Lanternon', 'cellule-size');
  const { contrat15 } = await assemblerLeDocument(doc);
  estValide(contrat15, 'taille fixée, instance exposée une fois');
  assert.equal(TAILLE_EXPOSEE in (contrat15.props ?? {}), false);
  assert.equal(chemins(contrat15).includes(`props.${TAILLE_EXPOSEE}`), false, 'aucun diagnostic ne vise la prop retirée');
});

/** Rend l'icône `Lanternon/icone-gauche` du dessin `icone-hote` stricte, comme la règle `@icons` d'Alert. */
function rendreLIconeStricte(doc: DocumentGenere): void {
  calqueDe(doc, 'regle-icone-Lanternon-icone-gauche-strict').props.visible = true;
  calqueDe(doc, 'regle-icone-Lanternon-icone-gauche-modifiable').props.visible = false;
}

function hoteAuGlypheExpose(strict: boolean): DocumentGenere {
  const doc = dessinerLaboratoire('icone-hote');
  exposerLeSigne(doc, [['icone-v', 'v'], ['icone-v-bis', 'v-bis']]);
  if (strict) rendreLIconeStricte(doc);
  return doc;
}

const echangesExposes = (contrat: Contract) => Object.entries(contrat.props ?? {}).filter(([, prop]) => prop.type === 'instance-swap' && prop.source !== undefined);

test('une icône stricte retire son glyphe exposé sans @fixed et garde sa définition', async () => {
  const sans = (await assemblerLeDocument(hoteAuGlypheExpose(true))).contrat15;
  assert.equal(echangesExposes(sans).length, 0, 'la règle @icons suffit');
  assert.equal(sans.icons?.iconeGauche.policy, 'strict');
  assert.equal(sans.icons?.iconeGauche.figmaName, 'Etoile');
  assert.equal(JSON.stringify({ props: sans.props, variants: sans.variants }).includes('"glyphe"'), false);

  const doc = hoteAuGlypheExpose(true);
  ajouterUneRegleFixe(doc, 'Lanternon', 'glyphe');
  const resultat = await assemblerLeDocument(doc);
  estValide(resultat.contrat15, 'glyphe fixé');
  assert.deepEqual(echangesExposes(resultat.contrat15), [], 'le glyphe n’est plus une prop');
  assert.equal(resultat.contrat15.icons?.iconeGauche.policy, 'strict', 'la politique de l’icône reste dite par @icons');
  assert.equal(resultat.contrat15.icons?.iconeGauche.runtimeProp, undefined);
  assert.equal(JSON.stringify(resultat.contrat15).includes('"glyphe"'), false, 'aucun champ du contrat ne cite le glyphe retiré');
  assert.deepEqual(reglesFixes(resultat), []);
});

test('une icône stricte non exposée ne retire aucune prop et ne reçoit aucun warning de règle', async () => {
  const doc = dessinerLaboratoire('icone-hote');
  rendreLIconeStricte(doc);
  const resultat = await assemblerLeDocument(doc);
  assert.deepEqual(resultat.interne.warnings.filter((message) => /Règle @/.test(message)), []);
  assert.equal(resultat.contrat15.icons?.iconeGauche.policy, 'strict');
});

test('une règle @fixed qui vise le glyphe d’une icône modifiable laisse le glyphe publié et le dit', async () => {
  const doc = hoteAuGlypheExpose(false);
  ajouterUneRegleFixe(doc, 'Lanternon', 'glyphe');
  const resultat = await assemblerLeDocument(doc);
  const [[cle]] = echangesExposes(resultat.contrat15);
  assert.equal(resultat.contrat15.icons?.iconeGauche.runtimeProp, cle, 'la règle @icons garde son porteur');
  const messages = reglesFixes(resultat);
  assert.equal(messages.length, 1, messages.join(' | '));
  assert.match(messages[0], /^Règle @fixed « glyphe » : une règle @icons la désigne/);
});

test('une cible que l’hôte publie lui-même, une cible absente et une cible répétée reçoivent un warning chacune, et rien n’est retiré', async (t) => {
  const cas: Array<[string, (doc: DocumentGenere) => void, RegExp]> = [
    ['une prop de l’hôte', (doc) => ajouterUneRegleFixe(doc, 'Lanternon', 'configuration'), /^Règle @fixed « configuration » : cette propriété est celle du composant/],
    ['une cible absente', (doc) => ajouterUneRegleFixe(doc, 'Lanternon', 'inconnue'), /^Règle @fixed « inconnue » : le composant n’a aucune propriété de ce nom/],
    ['deux règles sur la même cible', (doc) => { ajouterUneRegleFixe(doc, 'Lanternon', 'cellule-size', 0); ajouterUneRegleFixe(doc, 'Lanternon', 'cellule-size', 1); }, /^Règle @fixed « celluleSize » : elle apparaît deux fois/],
  ];
  const attendues = Object.keys((await assemblerLeDocument(hoteALaTailleExposee())).contrat15.props ?? {});
  for (const [nom, poser, attendu] of cas) {
    await t.test(nom, async () => {
      const doc = hoteALaTailleExposee();
      poser(doc);
      const resultat = await assemblerLeDocument(doc);
      estValide(resultat.contrat15, nom);
      assert.deepEqual(Object.keys(resultat.contrat15.props ?? {}), attendues, 'aucune prop n’est retirée');
      const messages = reglesFixes(resultat);
      assert.equal(messages.length, 1, messages.join(' | '));
      assert.match(messages[0], attendu);
    });
  }
});

test('une règle @fixed encore marquée « [À compléter] » dans sa cible est ignorée, avec le seul warning du marqueur', async () => {
  const doc = hoteALaTailleExposee();
  ajouterUneRegleFixe(doc, 'Lanternon', '[À compléter] nom de la propriété');
  const resultat = await assemblerLeDocument(doc);
  assert.ok(resultat.contrat15.props?.[TAILLE_EXPOSEE], 'la prop reste publiée');
  const messages = reglesFixes(resultat);
  assert.equal(messages.length, 1, messages.join(' | '));
  assert.match(messages[0], /contient encore « \[À compléter\] »/);
});

test('une règle @fixed se lit comme @default : sa cible est son contenu, et elle prend la forme des props exportées', () => {
  const lue = buildRules([{ tag: 'fixed', prop: 'icon-left-size', content: '' }, { tag: 'fixed', prop: 'glyph', content: 'ignoré' }]);
  assert.deepEqual(lue.fixedProps, ['iconLeftSize', 'glyph']);
  assert.deepEqual(lue.warnings, []);
});

test('une règle @fixed sans cible n’est pas exportée et le dit', () => {
  const lue = buildRules([{ tag: 'fixed', prop: '  ', content: '' }]);
  assert.deepEqual(lue.fixedProps, []);
  assert.equal(lue.warnings.length, 1);
  assert.match(lue.warnings[0], /^Règle @fixed : le layer « prop » est vide/);
});

/** Le dessin de Signe emploie « Taille », hors des noms d'axe du référentiel ; ces cas éprouvent l'axe reconnu « Size ». */
function nommerLAxeDeTaille(doc: DocumentGenere): void {
  for (const noeud of doc.noeuds) {
    for (const champ of ['componentPropertyDefinitions', 'componentProperties', 'variantProperties']) {
      const proprietes = noeud.props[champ];
      if (proprietes && 'Taille' in proprietes) {
        proprietes.Size = proprietes.Taille;
        delete proprietes.Taille;
      }
    }
    noeud.name = noeud.name.replace(/^Taille=/, 'Size=');
  }
}

test('la taille stricte se lit même quand le glyphe attend sa réponse', async () => {
  const doc = hoteAuGlypheExpose(false); nommerLAxeDeTaille(doc);
  calqueDe(doc, 'regle-icone-Lanternon-icone-gauche-strict').props.visible = true;
  poserLaTailleDeLIcone(doc, 'Lanternon', 'icone-gauche', false, true);
  const resultat = await assemblerLeDocument(doc);
  assert.equal(Object.values(resultat.contrat15.props ?? {}).some((p) => p.source?.prop === 'size'), false);
  assert.ok([resultat.interne, ...resultat.interne.pourLaPublication.pieces.values()].some((r) => r.warnings.some((m: string) => /tous les deux visibles/.test(m))));
});

for (const bloc of ['Lanternon', '.Cellule']) test(`la taille sans réponse de glyphe suit les règles de ${bloc} dans une pièce`, async () => {
  const doc = dessinerLaboratoire(bloc === 'Lanternon' ? 'icones-bouton' : 'icones-bloc-propre');
  nommerLAxeDeTaille(doc); exposerLeSigne(doc, [['icone-gauche', 'cellule-0'], ['icone-droite', 'cellule-0']]);
  calqueDe(doc, 'cellule-0').props.exposedInstances = [ref('icone-gauche'), ref('icone-droite')];
  for (const id of ['pose', 'pose-bis']) calqueDe(doc, id).props.isExposedInstance = true;
  calqueDe(doc, `regle-icone-${bloc}-icone-gauche-strict`).props.visible = true;
  poserLaTailleDeLIcone(doc, bloc, 'icone-gauche', false, true);
  const resultat = await assemblerLeDocument(doc);
  const piece = Object.values(resultat.contrat15.pieces ?? {}).find((p) => p.props?.iconRight)!;
  assert.ok(piece);
  assert.equal(Object.values(piece.props ?? {}).some((p) => p.source?.slotPath?.[0] === 'icone-gauche' && p.type === 'enum'), false);
  assert.ok([resultat.interne, ...resultat.interne.pourLaPublication.pieces.values()].some((r) => r.warnings.some((m: string) => /tous les deux visibles/.test(m))));
});

test('la ligne de taille retire seulement une taille strict et ne change jamais la politique du glyphe', async (t) => {
  for (const [nom, visibilites, retiree] of [
    ['strict', [false, true], true], ['modifiable', [true, false], false],
    ['deux visibles', [true, true], false], ['deux masqués', [false, false], false], ['absents', undefined, false],
  ] as const) {
    await t.test(nom, async () => {
      const doc = hoteAuGlypheExpose(false);
      nommerLAxeDeTaille(doc);
      echanger(doc, 'icone-v-bis', 'signe-1');
      if (visibilites) poserLaTailleDeLIcone(doc, 'Lanternon', 'icone-gauche', visibilites[0], visibilites[1]);
      const resultat = await assemblerLeDocument(doc);
      estValide(resultat.contrat15, nom);
      const taille = Object.entries(resultat.contrat15.props ?? {}).find(([, prop]) => prop.source?.prop === 'size');
      assert.equal(taille === undefined, retiree, 'la taille seule suit la ligne taille');
      assert.equal(echangesExposes(resultat.contrat15).length, 1, 'le glyphe reste modifiable');
      assert.equal(resultat.contrat15.icons?.iconeGauche.policy, 'modifiable');
      assert.deepEqual(resultat.interne.warnings.filter((message) => /Règle @/.test(message)), []);
      if (retiree) {
        const sans = hoteAuGlypheExpose(false);
        nommerLAxeDeTaille(sans);
        echanger(sans, 'icone-v-bis', 'signe-1');
        assert.deepEqual(resultat.contrat15.variantViews, (await assemblerLeDocument(sans)).contrat15.variantViews, 'les vues gardent chaque taille');
      }
    });
  }
});

test('@fixed et la ligne de taille conservent la compatibilité et signalent seulement une contradiction', async (t) => {
  for (const [nom, ligne, publiee] of [
    ['ancien bloc', undefined, false], ['accord', [false, true], false], ['contradiction', [true, false], true],
  ] as const) {
    await t.test(nom, async () => {
      const doc = hoteAuGlypheExpose(false);
      nommerLAxeDeTaille(doc);
      ajouterUneRegleFixe(doc, 'Lanternon', 'size');
      if (ligne) poserLaTailleDeLIcone(doc, 'Lanternon', 'icone-gauche', ligne[0], ligne[1]);
      const resultat = await assemblerLeDocument(doc);
      assert.equal(Boolean(resultat.contrat15.props?.size), publiee);
      const messages = reglesFixes(resultat);
      assert.equal(messages.length, publiee ? 1 : 0, messages.join(' | '));
      if (publiee) {
        assert.match(messages[0], /@icons.*icone-gauche/);
        assert.match(messages[0], /size-modifiable/);
        assert.match(messages[0], /Supprimez.*@fixed/);
      }
    });
  }
});

test('la taille stricte sans exposition ne crée ni propriété ni warning', async () => {
  const doc = dessinerLaboratoire('icone-hote');
  poserLaTailleDeLIcone(doc, 'Lanternon', 'icone-gauche', false, true);
  const resultat = await assemblerLeDocument(doc);
  assert.equal(resultat.contrat15.props?.taille, undefined);
  assert.deepEqual(resultat.interne.warnings.filter((message) => /Règle @/.test(message)), []);
});

test('le calcul des retraits ne modifie pas ses entrées et ne déduit aucune origine d’une clé de prop', () => {
  const props: NonNullable<Contract['props']> = {
    corolle: { type: 'enum', values: ['small', 'large'], source: { slotPath: ['astre'], prop: 'size' } },
    astreSize: { type: 'enum', values: ['small', 'large'], source: { slotPath: ['brume'], prop: 'size' } },
    motif: { type: 'instance-swap' },
  };
  const avant = JSON.stringify(props);
  const resultat = calculerLesPropsFixes(props, [], new Set(), [
    { iconName: 'Astre', policy: 'strict' },
    { iconName: 'Brume', policy: 'modifiable' },
  ], [
    { cle: 'corolle', calque: 'Astre', taille: true },
    { cle: 'astreSize', calque: 'Brume', taille: true },
    { cle: 'motif', calque: 'Astre', taille: false },
  ], [{ iconName: 'Astre', policy: 'strict' }, { iconName: 'Brume', policy: 'modifiable' }]);
  assert.deepEqual(resultat, { retirees: ['corolle'], warnings: [] });
  assert.equal(JSON.stringify(props), avant);
});

test('le calcul rend le warning structuré et le retrait enregistre ses trois parties dans le canal', () => {
  const props: NonNullable<Contract['props']> = {
    corolle: { type: 'enum', values: ['small', 'large'], source: { slotPath: ['astre'], prop: 'size' } },
  };
  const decision = calculerLesPropsFixes(props, ['corolle'], new Set(), [
    { iconName: 'Astre', policy: 'strict' },
  ], [{ cle: 'corolle', calque: 'Astre', taille: true }], [{ iconName: 'Astre', policy: 'modifiable' }]);
  assert.equal(decision.warnings.length, 1);
  const warnings: string[] = [];
  retirerLesPropsFixes(props, ['corolle'], new Set(), warnings, decision);
  assert.equal(partiesDe(warnings).size, 1);
  assert.equal(warnings.length, 1);
  assert.ok(props.corolle);
});

test('les règles de la pièce et celles de l’hôte suivent les instances d’origine de deux icônes', async (t) => {
  for (const bloc of ['Lanternon', '.Cellule']) {
    await t.test(bloc, async () => {
      const doc = dessinerLaboratoire(bloc === 'Lanternon' ? 'icones-bouton' : 'icones-bloc-propre');
      nommerLAxeDeTaille(doc);
      exposerLeSigne(doc, [['icone-gauche', 'cellule-0'], ['icone-droite', 'cellule-0']]);
      calqueDe(doc, 'cellule-0').props.exposedInstances = [ref('icone-gauche'), ref('icone-droite')];
      for (const id of ['pose', 'pose-bis']) calqueDe(doc, id).props.isExposedInstance = true;
      const prefixe = `regle-icone-${bloc}-icone-gauche`;
      calqueDe(doc, `${prefixe}-strict`).props.visible = true;
      calqueDe(doc, `${prefixe}-modifiable`).props.visible = false;
      poserLaTailleDeLIcone(doc, bloc, 'icone-gauche', false, true);
      const resultat = await assemblerLeDocument(doc);
      estValide(resultat.contrat15, bloc);
      const piece = Object.values(resultat.contrat15.pieces ?? {}).find((entree) => entree.props?.iconRight);
      assert.ok(piece, 'la pièce qui contient les deux icônes');
      const propsDeGauche = Object.values(piece.props ?? {}).filter((prop) => prop.source?.slotPath?.[0] === 'icone-gauche');
      assert.equal(propsDeGauche.length, 0, 'la première icône fixe son glyphe et sa taille');
      const propsDeDroite = Object.entries(piece.props ?? {}).filter(([, prop]) => prop.source?.slotPath?.[0] === 'icone-droite');
      assert.equal(propsDeDroite.length, 2, 'l’autre instance garde son glyphe et sa taille');
      for (const [cle] of propsDeDroite) assert.ok(Object.values(resultat.contrat15.props ?? {}).some((prop) => prop.source?.prop === cle));
      assert.equal(Object.values(resultat.contrat15.props ?? {}).filter((prop) => prop.source?.prop === 'taille').length, 0);
      assert.deepEqual(resultat.interne.warnings.filter((message) => /Règle @/.test(message)), []);
    });
  }
});

function poser(nomDAxe: string) {
  const variant = { id: '1:1', name: 'State=Default', type: 'COMPONENT' } as unknown as ComponentNode;
  const instance = { id: '1:2', name: 'Icon', type: 'INSTANCE', componentPropertyReferences: {} } as unknown as InstanceNode;
  const occurrence: OccurrenceExposee = {
    id: 'occ',
    calque: 'Icon',
    composant: 'Icon',
    modele: {
      props: { taille: { type: 'enum', values: ['16', '24'] } as never },
      origines: [{ cle: 'taille', figmaName: nomDAxe }],
      taillesDIcones: new Set(),
    },
    parVariant: new Map([[variant.id, instance]]),
    presentes: new Set([variant.id]),
    ambigus: new Set(),
    identites: new Set(['icon']),
  };
  const expositions: ExpositionsLues = { variants: [variant], occurrences: [occurrence], parInstance: new Map([[instance.id, occurrence]]) };
  const chemins = new Map([[variant, new Map([[instance.id, ['icon']]])]]);
  const props: Record<string, never> = {};
  const pose = poserLesProprietesExposees(props as never, expositions, chemins, []);
  const cle = [...pose.cles.values()][0];
  const origine = pose.originesDeRegles.find((o) => o.cle === cle)!;
  const decision = calculerLesPropsFixes(props as never, [], new Set(), [], pose.originesDeRegles, [{ iconName: origine.calque, policy: 'strict' }]);
  return { cle, origine, decision };
}

test('témoin : l’axe « Size » à valeurs 16 et 24 est une taille, size-strict retire la prop', () => {
  const { cle, origine, decision } = poser('Size');
  assert.equal(origine.taille, true);
  assert.deepEqual(decision.retirees, [cle]);
});

test('l’axe « Taille » à valeurs 16 et 24 se lit comme « Size » : size-strict retire la prop', () => {
  const { cle, origine, decision } = poser('Taille');
  assert.equal(origine.taille, true, 'l’axe français « Taille » devrait être reconnu comme taille');
  assert.deepEqual(decision.retirees, [cle]);
});
