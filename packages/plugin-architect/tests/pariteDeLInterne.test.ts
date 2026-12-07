/**
 * Architect lit le résultat interne du moteur, sans contrat publié : sur les mondes fabriqués, l'analyse complète rend
 * les mêmes messages, constats, corrections, modèles de règles et relevé que l'ancienne voie (contrat publié relu
 * par `JSON.parse`, copie dans `aides/voieAvantLInterne.ts`). Le fichier du contrat n'est plus écrit : la trace ne compte
 * pas la sérialisation. Depuis P34 (3.1), un fichier déclaré `ucm` assemble en plus le contrat 15.0 sur le
 * résultat interne (échantillons et compaction) ; sans déclaration ou libre, la trace n'a aucune étape de publication.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';
import { ETAPES_DE_PUBLICATION } from 'ucm-plugin-socle/src/composant/contract/exportComponent';

import type { Contexte } from '../src/sandbox/contexte';
import { LECTEURS_DE_FIGMA, traiterAvec, type Lecteurs } from '../src/sandbox/analyse';
import { capturerLAnalyse } from './parite';
import { LECTEURS_AVANT } from './aides/voieAvantLInterne';
import { avecLaDeclaration } from './outils/declarationDuFichier';
import { fabriquerLeMonde } from './outils/mondeFabrique';
import { monterLeMonde } from './outils/mondeAvecEtats';

const globale = globalThis as { figma?: unknown };

/** Le même monde, dont le fichier range une autre déclaration d'architecture (le monde fabriqué déclare `ucm`). */
const sansLeMonde = (monde: Monde, declaration: string): Monde => ({ ...monde, figma: avecLaDeclaration(monde.figma, declaration) });

type Monde = ReturnType<typeof fabriquerLeMonde>;

async function analyser(monter: () => Monde, lecteurs: Lecteurs, mesurer = false, declaration?: string) {
  const monde = declaration === undefined ? monter() : sansLeMonde(monter(), declaration);
  const precedent = globale.figma;
  globale.figma = monde.figma;
  try {
    return await capturerLAnalyse(() => {
      const envoyes: never[] = [];
      const contexte: Contexte = {
        figma: monde.figma as unknown as PluginAPI,
        envoyer: (message) => envoyes.push(message as never),
        surveillerLeDocument: () => [],
      };
      return { b: { contexte, envoyes }, lectures: {} as Lecteurs };
    }, () => async (_demande, contexte) => traiterAvec(lecteurs)({ type: 'analyser', ...(mesurer ? { mesurer: true } : {}) }, contexte));
  } finally {
    globale.figma = precedent;
  }
}

const AVANT: Lecteurs = { ...LECTEURS_DE_FIGMA, ...LECTEURS_AVANT };

const MONDES: Array<[string, () => Monde]> = [
  ['le monde fabriqué', fabriquerLeMonde],
  ['le monde à axe d’états inconnus et propriétés en conflit', monterLeMonde],
];

for (const [nom, monter] of MONDES) {
  test(`${nom} : Architect lit le résultat interne et rend la sortie de l’ancienne voie`, async () => {
    const nouveau = await analyser(monter, LECTEURS_DE_FIGMA);
    const avant = await analyser(monter, AVANT);
    assert.ok(nouveau.messages.length > 0);
    assert.deepEqual(nouveau, avant);
  });
}

/** Les étapes que la trace de l'analyse relève. */
const etapes = (capture: Awaited<ReturnType<typeof analyser>>) => capture.messages
  .flatMap((message) => ('mesure' in message && typeof message.mesure === 'object' ? [message.mesure] : []))
  .flatMap((mesure) => (mesure as { etapes: Array<{ nom: string }> }).etapes.map((etape) => etape.nom));

for (const [fichier, declaration] of [['sans déclaration', ''], ['libre', texteDeLArchitectureDuFichier(false)]] as const) {
  test(`Architect n’écrit pas le contrat d’un fichier ${fichier} : la trace ne compte ni échantillons, ni compaction, ni sérialisation`, async () => {
    const nouveau = await analyser(monterLeMonde, LECTEURS_DE_FIGMA, true, declaration);
    const avant = await analyser(monterLeMonde, AVANT, true, declaration);
    const sans = etapes(nouveau);
    assert.ok(sans.includes('composition'), 'la trace relève les étapes du calcul commun');
    assert.equal(sans.includes('wrapper'), false, 'aucune élection de wrapper ne reste dans le calcul');
    assert.deepEqual(sans.filter((nom) => ETAPES_DE_PUBLICATION.includes(nom)), []);
    assert.deepEqual(ETAPES_DE_PUBLICATION.filter((nom) => !etapes(avant).includes(nom)), [], 'l’ancienne voie les trace');
  });
}

test('Architect assemble le contrat d’un fichier ucm sans écrire le fichier : la trace compte échantillons et compaction, aucune sérialisation', async () => {
  const nouveau = await analyser(monterLeMonde, LECTEURS_DE_FIGMA, true, texteDeLArchitectureDuFichier(true));
  assert.deepEqual(etapes(nouveau).filter((nom) => ETAPES_DE_PUBLICATION.includes(nom)), ['echantillons', 'compaction']);
});
