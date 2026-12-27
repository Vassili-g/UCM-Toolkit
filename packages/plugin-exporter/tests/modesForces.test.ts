/**
 * Les modes de variables forcés par un calque d'une variante, hors occurrence (P22, case 5.11b, FORME-CONTRAT-15 §2.11 et §2.14).
 *
 * Un calque d'une variante de l'hôte ou d'une pièce force un mode pour une collection. La perte de `explicitVariableModes` se publie
 * seulement quand une variable liée sous ce calque appartient à la collection forcée, dans une variante que le contrat montre : toutes
 * celles de l'hôte, et celles d'une pièce qu'une occurrence atteint. Un mode sans variable liée de sa collection ne change aucun
 * rendu. La 14.0 et les avertissements de l'interface ne changent pas.
 *
 * Les dessins sont ceux des laboratoires, aux noms inventés ; aucun contrat commité.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import type { Contract, ContractDiagnostic } from '@ucm-kit/core/format';
import { dessinerLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { calqueDe, forcerUnMode, idDeCopie, poserUnCalque } from '../../plugin-socle/tests/generateur/capacites';
import { alias, mixte } from '../../plugin-socle/tests/generateur/modele';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import { analyserLeDocument, assemblerEnVerifiant, exporterLeDocument } from './aides/documentDuBanc';

const MODES = 'explicitVariableModes';

const diagnosticsDe = (contrat: Contract): ContractDiagnostic[] => contrat.meta.diagnostics ?? [];
const pertesDeMode = (contrat: Contract) => diagnosticsDe(contrat).filter((diagnostic) => diagnostic.figma?.property === MODES);

/** Une peinture unie dont la couleur est liée à cette variable (`theme-fond` appartient à la collection `t`, `labo-depart` à `c`). */
const peintureLiee = (variable: string) => [{ type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', boundVariables: { color: alias(variable) } }];

/** Force le mode sombre de la collection `t` sur ce calque, avec ou sans variable liée de cette collection sous lui. */
function forcer(doc: DocumentGenere, calque: string, variable: string | null): void {
  if (variable) calqueDe(doc, calque).props.fills = peintureLiee(variable);
  forcerUnMode(doc, calque, 't', 't:Dark');
}

/** Ajoute un cadre dans une variante de l'hôte. */
function cadreDeLHote(doc: DocumentGenere, variante: string): string {
  poserUnCalque(doc, variante, { id: `cadre-hote-${variante}`, type: 'FRAME', name: 'Cadre hôte', props: { fills: [] } });
  return `cadre-hote-${variante}`;
}

/** Le dessin des pièces dont l'axe de taille n'est pas exposé : les poses citent `cellule-0`, jamais `cellule-1`. */
const dessin = () => dessinerLaboratoire('deux-tailles');

test('une variante de pièce qui force un mode, avec une variable liée de cette collection sous le layer, reçoit la perte', async () => {
  const doc = dessin();
  forcer(doc, 'motif-0', 'theme-fond');
  const { contrat15 } = await assemblerEnVerifiant(doc, 'mode forcé avec variable liée');
  const pertes = pertesDeMode(contrat15);
  assert.ok(pertes.length >= 1, 'la perte est dite');
  assert.ok(pertes.every((perte) => /^pieces\.Cellule(\.|$)/.test(perte.contractPath ?? '')), 'elle se publie dans le composant interne');
  assert.match(pertes[0].message, /mode de variables imposé/);
});

test('le même mode forcé sans variable liée de cette collection ne reçoit aucune perte', async () => {
  const doc = dessin();
  forcer(doc, 'motif-0', 'labo-depart');
  const { contrat15 } = await assemblerEnVerifiant(doc, 'mode forcé sans variable de sa collection');
  assert.deepEqual(pertesDeMode(contrat15), []);
});

test('un mode forcé dans une variante de pièce que l’hôte ne pose pas reçoit sa perte, car la pièce publie toutes ses variantes', async () => {
  const doc = dessin();
  forcer(doc, 'motif-1', 'theme-fond');
  const { contrat15 } = await assemblerEnVerifiant(doc, 'mode forcé dans une variante non atteinte');
  const pertes = pertesDeMode(contrat15);
  assert.ok(pertes.length >= 1, 'la perte est dite');
  assert.ok(pertes.every((perte) => /^pieces.Cellule(.|$)/.test(perte.contractPath ?? '')));
});

test('une variante de l’hôte suit la même règle : perte avec une variable liée de la collection, aucune sans', async () => {
  const efficace = dessin();
  forcer(efficace, cadreDeLHote(efficace, 'v'), 'theme-fond');
  const { contrat15 } = await assemblerEnVerifiant(efficace, 'mode forcé dans une variante de l’hôte');
  const pertes = pertesDeMode(contrat15);
  assert.ok(pertes.length >= 1, 'la perte est dite');
  assert.ok(pertes.every((perte) => !/^pieces\./.test(perte.contractPath ?? '')), 'elle se publie dans l’hôte');

  const inerte = dessin();
  forcer(inerte, cadreDeLHote(inerte, 'v'), 'labo-depart');
  const { contrat15: sansPerte } = await assemblerEnVerifiant(inerte, 'mode forcé inerte dans l’hôte');
  assert.deepEqual(pertesDeMode(sansPerte), []);
});

test('une occurrence d’une variante qui force déjà le mode n’a aucune perte d’occurrence ; un mode que l’hôte pose en plus en a une', async () => {
  const doc = dessin();
  forcer(doc, 'motif-0', 'theme-fond');
  forcerUnMode(doc, idDeCopie('pose', 'motif-0'), 't', 't:Dark');
  const { contrat15 } = await assemblerEnVerifiant(doc, 'mode déjà forcé par la variante');
  const deOccurrence = (contrat: Contract) => pertesDeMode(contrat).filter((perte) => /pieces\[/.test(perte.contractPath ?? ''));
  assert.deepEqual(deOccurrence(contrat15), []);

  const posee = dessin();
  forcer(posee, 'motif-0', 'theme-fond');
  forcerUnMode(posee, idDeCopie('pose', 'motif-0'), 't', 't:Light');
  const { contrat15: avecPose } = await assemblerEnVerifiant(posee, 'mode posé par l’hôte, différent');
  assert.ok(deOccurrence(avecPose).length >= 1, 'une perte d’instance');
});

/** Empreinte des avertissements de l'interface, et les pertes de mode du contrat publié. */
async function empreintes(doc: DocumentGenere): Promise<{ pertes: number; avertissements: string }> {
  const { contrat } = await exporterLeDocument(doc);
  const { interne } = await analyserLeDocument(doc);
  const sha = (valeur: unknown) => createHash('sha1').update(JSON.stringify(valeur)).digest('hex');
  return { pertes: pertesDeMode(contrat).length, avertissements: sha(interne.warnings) };
}

test('les avertissements de l’hôte ne changent pas quand une pièce force un mode, et le contrat publié dit la perte de la pièce', async () => {
  const sans = dessin();
  forcer(sans, 'motif-0', 'labo-depart');
  const avec = dessin();
  forcer(avec, 'motif-0', 'theme-fond');
  const [a, b] = [await empreintes(sans), await empreintes(avec)];
  assert.equal(b.avertissements, a.avertissements);
  assert.equal(a.pertes, 0);
  assert.ok(b.pertes >= 1, 'le contrat publié dit la perte');
});

test('un layer texte à remplissage mixte sous une variante qui force un mode ne fait pas lever l’analyse', async () => {
  const doc = dessin();
  const cadre = cadreDeLHote(doc, 'v');
  poserUnCalque(doc, cadre, { id: 'texte-mixte', type: 'TEXT', name: 'Texte mixte', props: { characters: 'Texte' } });
  forcer(doc, cadre, 'theme-fond');
  // Le double ne résout les couleurs que sur des remplissages en liste : le mixte se pose après.
  calqueDe(doc, 'texte-mixte').props.fills = mixte();
  const { contrat15 } = await assemblerEnVerifiant(doc, 'mode forcé sous un texte à remplissage mixte');
  assert.ok(pertesDeMode(contrat15).length >= 1, 'la perte du cadre est dite');
});

test('une couleur masquée, liée seule à la collection forcée, ne publie aucune perte, même si Figma répète sa liaison sur le calque', async () => {
  const pertes = async (visible: boolean, repetee: boolean) => {
    const doc = dessinerLaboratoire('mode-efficace');
    const { props } = calqueDe(doc, 'pose-bis');
    props.boundVariables = repetee ? { fills: [alias('theme-fond')] } : {};
    props.fills = props.fills.map((peinture: Record<string, unknown>) => ({ ...peinture, visible }));
    return pertesDeMode((await assemblerEnVerifiant(doc, 'mode forcé et couleur masquée')).contrat15).length;
  };
  for (const repetee of [false, true]) {
    assert.equal(await pertes(true, repetee), 1, 'témoin : la couleur visible garde sa perte');
    assert.equal(await pertes(false, repetee), 0);
  }
});
