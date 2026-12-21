/**
 * Une règle `@fixed` retire d'un hôte la prop qu'une instance exposée remonte (P57 1.3, D7 et la taille d'icône ; décision Q3).
 *
 * Le designer expose une instance (une icône) pour laisser changer son glyphe, et Figma remonte toutes ses props sur l'hôte, taille
 * comprise. La règle `@fixed` du bloc `.componentRules` dit que l'une d'elles n'appartient pas à l'API de l'hôte : la valeur de chaque
 * variante reste lue au renvoi de l'instance. Aucune déduction : sans la règle, la prop est publiée.
 *
 * Les dessins sont ceux des laboratoires : `collision-axe` (l'hôte `Lanternon` expose la pièce `.Cellule` et son axe `Size`, dont
 * l'hôte a aussi un `size` propre) et `icone-hote` (l'hôte expose `Signe`, une dépendance à règles avec un glyphe échangeable).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { champsInvalidesDuContrat, refusDesPieces, valideurDeSchema } from '@ucm-kit/core/lecteurs';
import type { Contract } from '@ucm-kit/core/format';
import { CONTRACT_VERSION } from '@ucm-kit/core/format';
import { buildRules } from 'ucm-plugin-socle/src/composant/contract/rulesModel';
import { ajouterUneRegleFixe, dessinerLaboratoire, exposerLeSigne } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { calqueDe, echanger } from '../../plugin-socle/tests/generateur/capacites';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import { assemblerLeDocument as assemblerLeDocumentBrut } from './aides/documentDuBanc';

type Assemble = { contrat: Contract; contrat15: Contract; interne: { warnings: string[] } };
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

test('une icône stricte dont le glyphe est exposé publie le glyphe sans la règle, et ne le publie plus avec elle', async () => {
  const sans = (await assemblerLeDocument(hoteAuGlypheExpose(true))).contrat15;
  assert.equal(echangesExposes(sans).length, 1, 'sans règle, le glyphe exposé est publié');
  assert.equal(sans.icons?.iconeGauche.policy, 'strict');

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

test('une icône stricte ne retire pas son glyphe exposé à elle seule', async () => {
  const { contrat15 } = await assemblerLeDocument(hoteAuGlypheExpose(true));
  assert.equal(echangesExposes(contrat15).length, 1);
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
