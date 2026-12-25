// deux analyses d'un sujet dont le maître vit sur une autre page que la page courante.
// La page du sujet, réécoutée aussitôt par la nouvelle analyse, ne doit ni périmer l'analyse affichée ni interrompre la couverture.
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import type { CatalogueDeReference, ReleveDeComposant } from '@ucm-kit/core/controles';
import type { ResultatSansPublication } from 'ucm-plugin-socle/src/composant/contract/exportComponent';

import type { PluginMessage } from '../src/messages';
import type { IdentiteDAnalyse } from '../src/messages/commun';
import { analyseARelire, analyseCourante, couvertureInterrompue, reinitialiserLAnalyse, surInterruptionDePage, traiterAvec, type Lecteurs, type SujetAAnalyser } from '../src/sandbox/analyse';
import { creerLeSuivi, type Contexte, type PageSuivable } from '../src/sandbox/contexte';

const catalogueVide: CatalogueDeReference = { version: 1, library: null, collections: [], variables: [] };
const moteur = async (): Promise<ResultatSansPublication> => ({ etat: 'calculee', interne: { warnings: [], parties: new Map(), localisations: new Map(), couverture: { etat: 'complete' } } as never });
const releve = (): ReleveDeComposant => ({
  version: 1, jeu: { cle: 'Alert', id: 'jeu', nom: 'Alert' }, proprietes: [],
  variants: [{ id: 'v', nom: 'Alert défaut', valeurs: {}, layers: [], modesEffectifs: {} }],
  lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
} as unknown as ReleveDeComposant);

interface PageDeTest extends PageSuivable { readonly id: string; readonly type: 'PAGE'; ecoutes: number }
const pageDeTest = (id: string): PageDeTest => {
  const page: PageDeTest = { id, type: 'PAGE', ecoutes: 0, on() { page.ecoutes += 1; }, off() { page.ecoutes -= 1; } };
  return page;
};

beforeEach(() => reinitialiserLAnalyse());

test('deux clics Analyser sur une instance de la page A dont le maître vit sur la page B', async () => {
  const A = pageDeTest('A');
  const B = pageDeTest('B');
  const envoyes: PluginMessage[] = [];
  let contexte!: Contexte;
  // Le suivi réel, relié comme dans code.ts.
  const suivi = creerLeSuivi<PageDeTest>(() => A, () => {}, (arretee, raison) => surInterruptionDePage(arretee.id, raison, contexte));
  contexte = {
    figma: { root: { getSharedPluginData: () => '' }, currentPage: A } as unknown as PluginAPI,
    envoyer: (message) => envoyes.push(message),
    surveillerLeDocument: (page) => suivi.surveiller(page as unknown as PageDeTest | undefined).map((p) => p.id),
  };
  const maitre = { id: 'jeu', type: 'COMPONENT_SET', parent: B };
  const lecteurs: Lecteurs = {
    async sujet() {
      return { cle: 'Alert', noeud: maitre as never, noeuds: ['jeu', 'v'], admis: ['jeu', 'v'], couverture: { instances: 'descendues', complete: true } } satisfies SujetAAnalyser;
    },
    async releve() { return { statut: 'lu', releve: releve() }; },
    async catalogue() { return catalogueVide; },
    moteur,
  };
  await traiterAvec(lecteurs)({ type: 'analyser' }, contexte);
  const premiere = analyseCourante() as IdentiteDAnalyse;
  assert.equal(B.ecoutes, 1, 'témoin : la page du maître est écoutée après la première analyse');
  assert.equal(couvertureInterrompue(premiere), false, 'témoin : la première analyse a une couverture continue');
  const avant = envoyes.length;

  await traiterAvec(lecteurs)({ type: 'analyser' }, contexte);
  const seconde = analyseCourante() as IdentiteDAnalyse;
  const perimes = envoyes.slice(avant).filter((m) => m.type === 'perime');
  assert.equal(B.ecoutes, 1, 'témoin : la page du maître est de nouveau écoutée');
  assert.deepEqual(
    { perimes: perimes.length, couvertureInterrompue: couvertureInterrompue(seconde), aRelire: analyseARelire(seconde) },
    { perimes: 0, couvertureInterrompue: false, aRelire: false },
    'la page B, réécoutée aussitôt, périme l’analyse affichée et interrompt la couverture de la nouvelle',
  );
});
