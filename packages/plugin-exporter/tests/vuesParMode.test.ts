/**
 * L'interface monte une vue par mode : la barre pilote la vue visible, Actualiser suit l'analyse du mode, la bascule
 * envoie `mode` au sandbox. Le bundle réel (`src/ui/index.ts`) tourne sur le DOM de test du socle, avec ses vraies cartes.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

import { comme, ElementDeTest, poserLeDom, textes } from '../../plugin-socle/tests/aides/domDeTest';
import { detailDeCible, etatDeCible } from '../src/cible';
import { TEXTES } from '../src/ui/textes';

/** Le double du socle n'a pas `after`, que la carte du composant emploie pour poser sa liste de variantes. */
Object.assign(ElementDeTest.prototype, {
  after(this: ElementDeTest, ...enfants: ElementDeTest[]) {
    const parent = this.parent;
    if (!parent) return;
    for (const enfant of enfants) enfant.remove();
    parent.childNodes.splice(parent.childNodes.indexOf(this) + 1, 0, ...enfants);
    for (const enfant of enfants) enfant.parent = parent;
  },
});

const source = ts.transpileModule(readFileSync(join(__dirname, '../src/ui/index.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
}).outputText;
const exiger = createRequire(join(__dirname, '../src/ui/index.ts'));

type Message = Record<string, unknown> & { type: string };

/** Monte l'interface, répond `mode` à `ui-ready` et rend ce que le test pilote. */
function monter(modeInitial: 'tokens' | 'composant' = 'tokens') {
  poserLeDom();
  const app = new ElementDeTest('DIV');
  const envois: Message[] = [];
  const document = Object.assign(globalThis.document, { getElementById: () => app });
  const contexte = {
    exports: {},
    onmessage: undefined as undefined | ((evenement: unknown) => void),
    document,
    window: { addEventListener() {} },
    setTimeout,
    URL,
    Blob,
    require: (nom: string) => {
      if (nom === './pont') {
        return { versSandbox: (message: Message) => {
          envois.push(JSON.parse(JSON.stringify(message)));
          if (message.type === 'ui-ready') recevoir({ type: 'mode', mode: modeInitial });
        } };
      }
      return exiger(nom);
    },
  };
  function recevoir(message: Message): void {
    contexte.onmessage!({ data: { pluginMessage: message } });
  }
  runInNewContext(source, contexte);
  const reglages = (tokens: boolean) => ({
    type: 'settings',
    settings: { depots: [], actif: null, destination: 'local', tokens, exportLocal: false },
  });
  const barre = () => comme(app.querySelector('.header'));
  const bouton = (libelle: string) => barre().querySelectorAll('button').find((candidat) => candidat.textContent === libelle);
  const vue = (mode: string) => comme(app.querySelector(`[data-vue="${mode}"]`));
  return { app: comme(app), envois, recevoir, barre, bouton, vue, reglages };
}

const cible = (selection: Parameters<typeof etatDeCible>[0], selectionId: string) => {
  const etat = etatDeCible(selection);
  return { type: 'cible', selectionId, ...etat, detail: detailDeCible(etat.cible), offre: null, avertissement: null };
};
const cibleVide = cible([], '');
const cibleComposant = cible([{ type: 'COMPONENT', name: 'Button' }], '1:1');
const verdict = { type: 'verdict', code: 'identique', etat: '', texte: 'Rien à publier', action: null };

test('la barre montre le mode reçu et la vue qui lui correspond', () => {
  const t = monter('tokens');
  t.recevoir(t.reglages(true));
  assert.equal(t.vue('tokens').hidden, false);
  assert.equal(t.vue('composant').hidden, true);
  assert.equal(t.bouton('Tokens')?.getAttribute('aria-pressed'), 'true');
  t.recevoir({ type: 'mode', mode: 'composant' });
  assert.equal(t.vue('tokens').hidden, true);
  assert.equal(t.vue('composant').hidden, false);
  assert.equal(t.bouton('Composant')?.getAttribute('aria-pressed'), 'true');
});

test('un clic sur la bascule envoie mode au sandbox et montre l’autre vue', () => {
  const t = monter('tokens');
  t.recevoir(t.reglages(true));
  const avant = t.envois.length;
  t.bouton('Composant')!.clic();
  assert.deepEqual(t.envois.slice(avant), [{ type: 'mode', mode: 'composant' }]);
  assert.equal(t.vue('composant').hidden, false);
  assert.equal(t.vue('tokens').hidden, true);
  t.bouton('Tokens')!.clic();
  assert.deepEqual(t.envois.slice(avant).at(-1), { type: 'mode', mode: 'tokens' });
  assert.equal(t.vue('tokens').hidden, false);
});

test('sans gestion des tokens, la bascule est absente et la vue Tokens reste masquée', () => {
  const t = monter('composant');
  t.recevoir(t.reglages(false));
  assert.equal(comme(t.barre().querySelector('.bascule')).hidden, true);
  assert.equal(t.vue('tokens').hidden, true);
  assert.equal(t.vue('composant').hidden, false);
  // Un `mode` tokens arrivé avant les réglages ne montre pas une vue désactivée.
  t.recevoir({ type: 'mode', mode: 'tokens' });
  assert.equal(t.vue('tokens').hidden, true);
  t.recevoir(t.reglages(true));
  assert.equal(comme(t.barre().querySelector('.bascule')).hidden, false);
});

test('la carte Composant ne rend aucun bouton Analyser le composant', () => {
  const t = monter('composant');
  t.recevoir(t.reglages(true));
  t.recevoir(cibleComposant);
  assert.equal(t.vue('composant').querySelector('.carte-composant .btn-primary'), null);
  assert.equal(textes(t.vue('composant').querySelectorAll('button')).includes('Analyser le composant'), false);
});

test('Actualiser est absent avant toute analyse et pendant une analyse, présent après', () => {
  const t = monter('composant');
  t.recevoir(t.reglages(true));
  t.recevoir(cibleVide);
  const actualiser = () => t.bouton(TEXTES.enTete.actualiser)!;
  assert.equal(actualiser().hidden, true, 'avant toute analyse');
  t.recevoir(cibleComposant);
  assert.equal(actualiser().hidden, true, 'composant sélectionné, jamais analysé');
  t.recevoir({ type: 'status', state: 'loading', text: 'Analyse du composant…', composantId: '1:1', operation: 1 });
  assert.equal(t.envois.some((message) => message.type === 'analyser-composant'), false);
  assert.equal(actualiser().hidden, true, 'pendant l’analyse');
  t.recevoir({ ...verdict, operation: 1 });
  assert.equal(actualiser().hidden, false, 'après l’analyse');
  const avant = t.envois.length;
  actualiser().clic();
  assert.equal(t.envois[avant]?.type, 'analyser-composant');
  assert.equal(t.envois[avant]?.composantId, '1:1');
  assert.equal(actualiser().hidden, true, 'pendant la nouvelle analyse');
});

test('Actualiser relance l’analyse du mode courant, pas de l’autre', () => {
  const t = monter('tokens');
  t.recevoir(t.reglages(true));
  t.recevoir({ type: 'tokens', resume: '3 collections', presents: true });
  comme(t.vue('tokens').querySelector('.carte-tokens .btn-secondary')).clic();
  assert.equal(t.envois.at(-1)?.type, 'analyser-tokens');
  t.recevoir({ ...verdict, operation: 1 });
  const actualiser = t.bouton(TEXTES.enTete.actualiser)!;
  assert.equal(actualiser.hidden, false);
  t.bouton('Composant')!.clic();
  assert.equal(actualiser.hidden, true, 'le mode Composant n’a pas d’analyse');
  t.bouton('Tokens')!.clic();
  actualiser.clic();
  assert.equal(t.envois.at(-1)?.type, 'analyser-tokens');
});

test('la vue Tokens rend la carte des tokens actuelle', () => {
  const t = monter('tokens');
  t.recevoir(t.reglages(true));
  t.recevoir({ type: 'tokens', resume: '3 collections, 128 variables', presents: true });
  const vue = t.vue('tokens');
  assert.ok(vue.querySelector('.carte-tokens'));
  assert.equal(vue.querySelector('.carte-composant'), null);
  assert.ok(textes(vue.querySelectorAll('.tokens-resume')).includes('3 collections, 128 variables'));
  assert.equal(comme(vue.querySelector('.carte-tokens .btn-secondary')).hidden, false);
  assert.ok(comme(t.vue('composant')).querySelector('.carte-composant'));
});

test('aucune pastille de connexion n’est rendue, même après un message connection', () => {
  const t = monter('tokens');
  t.recevoir(t.reglages(true));
  t.recevoir({ type: 'connection', state: 'connected', pastille: 'Connecté', geste: null });
  assert.equal(t.app.querySelector('.connection-status'), null);
  assert.ok(!textes(t.app.descendants()).some((texte) => texte === 'Connecté'));
});

const pied = (t: ReturnType<typeof monter>) => comme(t.app.querySelector('.pied-publication'));
const boutonsDuPied = (t: ReturnType<typeof monter>) => pied(t).querySelectorAll('.btn').filter((bouton) => !bouton.hidden);

test('le pied suit l’analyse et la publication du mode Tokens, avec un seul bouton', () => {
  const t = monter('tokens');
  t.recevoir(t.reglages(true));
  t.recevoir({ type: 'connection', state: 'connected', pastille: 'design-system connecté', geste: null });
  assert.equal(pied(t).hidden, true, 'sans collection, aucun pied');
  t.recevoir({ type: 'tokens', resume: '3 collections, 128 variables', presents: true });
  assert.equal(pied(t).hidden, false);
  assert.equal(comme(pied(t).querySelector('.pub-quoi')).textContent, '3 collections, 128 variables');
  assert.equal(comme(pied(t).querySelector('.pub-depot')).textContent, 'design-system connecté');
  assert.equal(boutonsDuPied(t).length, 1);
  assert.equal(boutonsDuPied(t)[0].disabled, true, 'avant toute analyse');

  comme(t.vue('tokens').querySelector('.carte-tokens .btn-secondary')).clic();
  t.recevoir({ type: 'verdict', code: 'a-publier', etat: '', texte: 'Prêt', action: 'Publier les tokens', operation: 1 });
  assert.equal(boutonsDuPied(t).length, 1);
  assert.equal(boutonsDuPied(t)[0].textContent, 'Publier les tokens');
  assert.equal(boutonsDuPied(t)[0].disabled, false);
  assert.equal(t.vue('tokens').querySelectorAll('.btn-primary').length, 0, 'la carte ne porte plus de bouton de publication');

  boutonsDuPied(t)[0].clic();
  assert.deepEqual(t.envois.at(-1), { type: 'publier', genre: 'tokens', operation: 2 });
  assert.equal(boutonsDuPied(t)[0].disabled, true);
  assert.equal(boutonsDuPied(t)[0].textContent, TEXTES.publication.enCours);

  t.recevoir({ type: 'demande', url: 'https://forge.exemple/demande/1', libelle: 'Ouvrir la demande', operation: 2 });
  t.recevoir({ type: 'status', state: 'success', text: 'Demande créée', operation: 2 });
  assert.ok(pied(t).querySelector('.resultat'));
  assert.equal(boutonsDuPied(t).length, 1);
  boutonsDuPied(t)[0].clic();
  assert.deepEqual(t.envois.at(-1), { type: 'open-external', url: 'https://forge.exemple/demande/1' });
});

test('un verdict sans rien à publier grise le bouton du pied et le dit', () => {
  const t = monter('composant');
  t.recevoir(t.reglages(true));
  t.recevoir(cibleComposant);
  t.recevoir({ type: 'status', state: 'loading', text: 'Analyse du composant…', composantId: '1:1', operation: 1 });
  t.recevoir({ ...verdict, operation: 1 });
  assert.equal(comme(pied(t).querySelector('.pub-quoi')).textContent, TEXTES.publication.raisons.rienAPublier);
  assert.equal(boutonsDuPied(t)[0].disabled, true);
});

test('en export local, la destination est le fichier, la raison du repli suit, et la ligne du haut a disparu', () => {
  const t = monter('composant');
  t.recevoir(t.reglages(true));
  t.recevoir(cibleComposant);
  t.recevoir({ type: 'depot', resume: null, ligne: 'Aucun dépôt actif. L’export sera téléchargé sur votre poste.', repli: 'aucun-actif' });
  assert.equal(comme(pied(t).querySelector('.pub-depot')).textContent, 'Button.contract.json');
  assert.equal(comme(pied(t).querySelector('.pub-repli')).textContent, 'Aucun dépôt actif. L’export sera téléchargé sur votre poste.');
  assert.equal(t.vue('composant').querySelector('.depot-repli'), null);
  assert.equal(t.vue('tokens').querySelector('.depot-repli'), null);
  t.recevoir({ type: 'depot', resume: null, ligne: null, repli: 'debranche' });
  assert.equal(pied(t).querySelector('.pub-repli'), null);
});

test('le lien de la destination ouvre la configuration', () => {
  const t = monter('composant');
  t.recevoir(t.reglages(true));
  t.recevoir(cibleComposant);
  t.recevoir({ type: 'connection', state: 'connected', pastille: 'design-system connecté', geste: null });
  assert.equal(comme(t.barre().querySelector('.page-title')).hidden, true);
  comme(pied(t).querySelector('.pub-depot')).clic();
  assert.equal(comme(t.barre().querySelector('.page-title')).hidden, false, 'la page de configuration est ouverte');
  assert.equal(pied(t).hidden, true, 'le pied ne suit pas dans la configuration');
});
