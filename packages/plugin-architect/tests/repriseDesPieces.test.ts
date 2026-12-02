/**
 * Une analyse reprise rend les constats d'une analyse neuve sur un hôte à composants internes (P22, case 10.4d).
 *
 * Le monde est celui du générateur, pièces ramenées sur la page de l'hôte : sur une autre page, aucun maître n'est suivi par le journal et
 * le moteur n'est jamais repris. Le document change sans aucun événement entre les deux analyses ; chaque changement doit invalider le moteur
 * retenu, par la comparaison du relevé, du catalogue ou des dépendances, et l'affichage reste celui d'une reconstruction.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- les doubles de Figma dépassent les types du plugin */
import assert from 'node:assert/strict';
import test from 'node:test';

import { oublierLIndexDuDocument } from 'ucm-plugin-socle/src/composant/contract/composedComponents';

import { doubleDuDocument } from '../../plugin-socle/tests/generateur/double';
import { tirerSpec } from '../../plugin-socle/tests/generateur/generateur';
import { genererComposantAPieces } from '../../plugin-socle/tests/generateur/pieces';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import { LECTEURS_DE_FIGMA, reinitialiserLAnalyse, traiterAvec } from '../src/sandbox/analyse';

let demande = 0;

async function analyser(doc: DocumentGenere, intention: 'analyser' | 'actualiser') {
  const { figma } = doubleDuDocument(doc);
  const globale = globalThis as { figma?: unknown };
  const precedent = globale.figma;
  globale.figma = figma;
  oublierLIndexDuDocument();
  const messages: any[] = [];
  try {
    await traiterAvec(LECTEURS_DE_FIGMA)({ type: 'analyser', intention, demande: ++demande, mesurer: true } as any, { figma, envoyer: (m: any) => messages.push(m), surveillerLeDocument: () => [] } as any);
  } finally {
    globale.figma = precedent;
  }
  const final = messages.find((m) => m.type === 'analyse' && m.statut === 'complete');
  assert.ok(final, 'analyse complète');
  const compteurs = Object.entries(final.mesure.compteurs as Record<string, number>);
  return {
    constats: JSON.stringify((final.constats as any[]).map(({ id, code, layers, faits }) => [id, code, layers, faits])),
    reprise: compteurs.some(([nom]) => nom === 'repriseDuMoteur'),
  };
}

function monde(famille: 'etats' | 'imbrication'): DocumentGenere {
  const spec = tirerSpec(1000, 0);
  spec.anatomie = [...spec.anatomie.filter((a) => a !== 'piece-interne'), 'piece-interne'];
  const doc = genererComposantAPieces(1000, spec, { famille });
  const bibliotheque = doc.noeuds.find((n) => n.id === 'bibliotheque')!;
  const page = doc.noeuds.find((n) => n.id === 'page')!;
  for (const noeud of doc.noeuds) {
    if (noeud.parent === 'bibliotheque') noeud.parent = 'page';
    // Figma rend toujours une chaîne : un texte sans style ne rend pas le style « mixte » que la session ne sait pas relire.
    if (noeud.type === 'TEXT') noeud.props.textStyleId = '';
  }
  page.children = [...page.children, ...bibliotheque.children];
  bibliotheque.children = [];
  return doc;
}

function sans(doc: DocumentGenere, retirer: (n: DocumentGenere['noeuds'][number]) => boolean): DocumentGenere {
  const copie = structuredClone(doc);
  const ids = new Set<string>();
  const empiler = (id: string): void => { ids.add(id); for (const enfant of copie.noeuds.find((n) => n.id === id)?.children ?? []) empiler(enfant); };
  for (const noeud of copie.noeuds.filter(retirer)) empiler(noeud.id);
  copie.noeuds = copie.noeuds.filter((n) => !ids.has(n.id));
  for (const noeud of copie.noeuds) noeud.children = noeud.children.filter((enfant) => !ids.has(enfant));
  return copie;
}

const blocDe = (doc: DocumentGenere, nom: string) => doc.noeuds.find((n) => n.name === 'component-name' && n.props.characters === nom)?.parent;

const CHANGEMENTS: ReadonlyArray<[string, (doc: DocumentGenere) => DocumentGenere]> = [
  ['une pose de la pièce retirée', (doc) => { let vu = false; return sans(doc, (n) => n.id.startsWith('piece-pose-') && !n.id.endsWith('-bis') && !vu && (vu = true)); }],
  ['toutes les poses de la pièce retirées', (doc) => sans(doc, (n) => n.id.startsWith('piece-pose-'))],
  ['le bloc de règles de la pièce retiré', (doc) => sans(doc, (n) => n.id === blocDe(doc, '.Cellule'))],
  ['le bloc de règles de l’hôte retiré', (doc) => sans(doc, (n) => n.id === blocDe(doc, doc.spec.nom))],
  ['un variant de la pièce retiré', (doc) => sans(doc, (n) => /^cellule-.*-Hover$/.test(n.id) && !doc.noeuds.some((m) => m.main === n.id))],
  ['la pièce renommée', (doc) => { const copie = structuredClone(doc); copie.noeuds.find((n) => n.type === 'COMPONENT_SET' && n.name === '.Cellule')!.name = '.Cellule2'; return copie; }],
  ['le fond de la pièce repeint', (doc) => { const copie = structuredClone(doc); for (const n of copie.noeuds) if (n.id.startsWith('cellule-') && n.type === 'COMPONENT' && Array.isArray(n.props.fills)) n.props.fills = []; return copie; }],
];

for (const famille of ['etats', 'imbrication'] as const) {
  test(`10.4d : un Analyser sans changement reprend le moteur d’un hôte à composants internes (${famille}) et affiche ce qu’Actualiser affiche`, async () => {
    const doc = monde(famille);
    reinitialiserLAnalyse();
    await analyser(doc, 'analyser');
    const reprise = await analyser(structuredClone(doc), 'analyser');
    const neuve = await analyser(structuredClone(doc), 'actualiser');
    if (famille === 'etats') assert.equal(reprise.reprise, true, 'le moteur est repris');
    assert.equal(reprise.constats, neuve.constats);
  });

  for (const [nom, changer] of CHANGEMENTS) {
    test(`10.4d : ${nom} sans événement (${famille}) : le moteur retenu n’est pas repris et l’affichage est celui d’Actualiser`, async () => {
      const doc = monde(famille);
      reinitialiserLAnalyse();
      await analyser(doc, 'analyser');
      const apres = changer(doc);
      const reprise = await analyser(apres, 'analyser');
      const neuve = await analyser(structuredClone(apres), 'actualiser');
      assert.equal(reprise.reprise, false, 'le moteur retenu est invalidé');
      assert.equal(reprise.constats, neuve.constats);
    });
  }
}
