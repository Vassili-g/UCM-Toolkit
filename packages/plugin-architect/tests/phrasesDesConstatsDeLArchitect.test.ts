/**
 * P43, lot 2.3 : les phrases des codes C7 à C93 passent dans le kit (`controles/phrasesDesConstats.ts`), et le panneau d'Architect rend
 * les mêmes cartes qu'avant. Chaque cas de `packages/kit/tests/fixtures/phrases-des-constats.json` donne un constat, son groupe et son
 * contexte, avec ce que `carteDAFaire` et `ligneDInformation` rendaient avant le déplacement : la phrase, ses morceaux, le statut, le
 * lieu, les lignes sous la phrase et le modèle. Les mentions s'y lisent par leur sorte et leur texte. Le kit compare les mêmes cas à ses
 * propres morceaux (`packages/kit/tests/phrasesDesConstats.test.ts`).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import type { Constat } from '../src/messages/commun';
import { carteDAFaire } from '../src/ui/ignores/modele';
import { ligneDInformation } from '../src/ui/panneau/informations';

interface Contexte { composant: string; variants: { id: string; nom: string }[]; layers: [string, string][]; liaisons?: never[] }
interface Cas { nom: string; type: 'carte' | 'information'; contexte: string; constat: Constat; groupe?: Constat[]; attendu: unknown }

const instantane = JSON.parse(readFileSync(path.join(__dirname, '..', '..', 'kit', 'tests', 'fixtures', 'phrases-des-constats.json'), 'utf8')) as { contextes: Record<string, Contexte>; cas: Cas[] };

type Simple = string | { readonly mention?: { readonly sorte: string; readonly segments: readonly { readonly texte: string }[] } } | Record<string, unknown>;
const simplifier = (morceau: Simple): unknown => {
  if (typeof morceau === 'string') return morceau;
  const { mention } = morceau as { mention?: { sorte: string; segments: { texte: string }[] } };
  return mention === undefined ? morceau : { mention: `${mention.sorte}:${mention.segments.map((segment) => segment.texte).join(' ')}` };
};
const simplifierListe = (liste: readonly Simple[] | undefined): unknown[] | undefined => liste?.map(simplifier);

for (const cas of instantane.cas) {
  test(`le panneau rend la phrase d’avant : ${cas.nom}`, () => {
    const brut = instantane.contextes[cas.contexte];
    const contexte = { ...brut, layers: new Map(brut.layers) };
    let rendu: unknown;
    if (cas.type === 'information') {
      const ligne = ligneDInformation(cas.constat, contexte);
      rendu = { phrase: ligne.phrase, morceaux: simplifierListe(ligne.morceaux), lieu: simplifierListe(ligne.lieu) };
    } else {
      const carte = carteDAFaire(cas.constat, contexte, cas.groupe ?? [cas.constat]);
      rendu = {
        phrase: carte.phrase, morceaux: simplifierListe(carte.morceaux), statut: carte.statut ?? null, morceauxDuStatut: simplifierListe(carte.morceauxDuStatut),
        lieu: simplifierListe(carte.lieu), faits: carte.faits, modele: carte.modele ?? null,
      };
    }
    assert.deepEqual(JSON.parse(JSON.stringify(rendu)), cas.attendu);
  });
}
