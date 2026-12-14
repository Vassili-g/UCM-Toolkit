/**
 * Monte le bundle réel de l'interface (`src/ui/index.ts`) sur le DOM de test du socle, avec ses vraies vues. Le sandbox est
 * remplacé par un pont qui garde ses envois et répond `mode` à `ui-ready`. Les tests de `vuesParMode` et de
 * `vueComposant` pilotent l'interface par les messages que le sandbox enverrait. Le DOM réduit reçoit les accès de la feuille de revue.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

import { comme, ElementDeTest, poserLeDom } from '../../../plugin-socle/tests/aides/domDeTest';
import { detailDeCible, etatDeCible } from '../../src/cible';
import { creerCircuitDesTokens } from '../../src/ui/calculDesTokensEcran';
import type { OptionsDuCalculateurDeTokens } from '../../src/ui/calculDesTokens';

/**
 * Le bundle importe le logo par `with { type: 'text' }`, que esbuild lit comme une chaîne au build. tsx ne connaît pas cette
 * forme : l'extension `.svg` se charge ici par la même lecture.
 */
(require as NodeJS.Require).extensions['.svg'] = (module, nomDuFichier) => { module.exports = readFileSync(nomDuFichier, 'utf8'); };

/** Le double du socle n'a pas `after`, que la vue du composant emploie pour poser sa liste de variantes. */
Object.assign(ElementDeTest.prototype, {
  click(this: ElementDeTest) { this.clic(); },
  removeChild(this: ElementDeTest, enfant: ElementDeTest) { enfant.remove(); return enfant; },
  prepend(this: ElementDeTest, ...enfants: ElementDeTest[]) {
    const premier = this.firstChild;
    for (const enfant of enfants) this.insertBefore(enfant, premier);
  },
  after(this: ElementDeTest, ...enfants: ElementDeTest[]) {
    const parent = this.parent;
    if (!parent) return;
    for (const enfant of enfants) enfant.remove();
    parent.childNodes.splice(parent.childNodes.indexOf(this) + 1, 0, ...enfants);
    for (const enfant of enfants) enfant.parent = parent;
  },
});

/** Le compte du socle lit `lastChild` et la feuille teste `HTMLElement`, absents du DOM réduit. */
export function completerLeDomDeRevue(): void {
  Object.defineProperty(ElementDeTest.prototype, 'lastChild', { configurable: true, get() { return this.childNodes.at(-1) ?? null; } });
  Object.defineProperty(globalThis, 'HTMLElement', { configurable: true, value: ElementDeTest });
  Object.assign(document, { removeEventListener() {} });
}

const source = ts.transpileModule(readFileSync(join(__dirname, '../../src/ui/index.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
}).outputText;
const exiger = createRequire(join(__dirname, '../../src/ui/index.ts'));

export type Message = Record<string, unknown> & { type: string };

/** Monte l'interface, répond `mode` à `ui-ready` et rend ce que le test pilote. */
export function monter(modeInitial: 'tokens' | 'composant' = 'tokens', calculateur?: Omit<OptionsDuCalculateurDeTokens, 'rendre'>) {
  poserLeDom();
  completerLeDomDeRevue();
  const app = new ElementDeTest('DIV');
  const envois: Message[] = [];
  const ecoutesDuDocument = new Map<string, () => void>();
  const ecoutesDeLaFenetre = new Map<string, () => void>();
  const document = Object.assign(globalThis.document, {
    getElementById: () => app, body: new ElementDeTest('BODY'),
    addEventListener: (nom: string, rappel: () => void) => ecoutesDuDocument.set(nom, rappel),
    removeEventListener: (nom: string) => { ecoutesDuDocument.delete(nom); },
  });
  // Les composants envoient par `parent.postMessage` (`ui/pont.ts`), sans passer par la substitution de `./pont` ci-dessous.
  Object.assign(globalThis, { parent: { postMessage: ({ pluginMessage }: { pluginMessage: Message }) => { envois.push(JSON.parse(JSON.stringify(pluginMessage))); } } });
  const contexte = {
    exports: {},
    onmessage: undefined as undefined | ((evenement: unknown) => void),
    document,
    window: { addEventListener: (nom: string, rappel: () => void) => ecoutesDeLaFenetre.set(nom, rappel) },
    Date,
    setTimeout,
    URL,
    Blob,
    require: (nom: string) => {
      if (nom === './calculDesTokensEcran') return {
        creerCircuitDesTokens: (options: Parameters<typeof creerCircuitDesTokens>[0]) => creerCircuitDesTokens({ ...options, calculateur }),
      };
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
  const bouton = (libelle: string) => barre().querySelectorAll('button').find((candidat) => (candidat.getAttribute('aria-label') ?? candidat.textContent) === libelle);
  const vue = (mode: string) => comme(app.querySelector(`[data-vue="${mode}"]`));
  return { app: comme(app), envois, recevoir, barre, bouton, vue, reglages,
    survoler: () => ecoutesDuDocument.get('mouseenter')?.(), focaliser: () => ecoutesDeLaFenetre.get('focus')?.(),
    /** L'erreur que la fenêtre signale à l'interface (`window.onerror`). */
    signalerUneErreur: (message: string) => (ecoutesDeLaFenetre.get('error') as unknown as (evenement: { message: string }) => void)({ message }),
  };
}

export type InterfaceMontee = ReturnType<typeof monter>;

/** Le message `cible` que le sandbox écrirait pour une sélection. */
export const cible = (selection: Parameters<typeof etatDeCible>[0], selectionId: string) => {
  const etat = etatDeCible(selection);
  return { type: 'cible', selectionId, ...etat, detail: detailDeCible(etat.cible), offre: null, avertissement: null };
};
export const cibleVide = cible([], '');
export const cibleComposant = cible([{ type: 'COMPONENT', name: 'Button' }], '1:1');
export const verdict = { type: 'verdict', code: 'identique', etat: '', texte: 'Rien à publier', action: null };
