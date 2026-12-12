/**
 * Monte le bundle réel de l'interface (`src/ui/index.ts`) sur le DOM de test du socle, avec ses vraies vues. Le sandbox est
 * remplacé par un pont qui garde ses envois et répond `mode` à `ui-ready`. Les tests de `vuesParMode` et de
 * `vueComposant` pilotent l'interface par les messages que le sandbox enverrait.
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

/** Le double du socle n'a pas `after`, que la vue du composant emploie pour poser sa liste de variantes. */
Object.assign(ElementDeTest.prototype, {
  click(this: ElementDeTest) { this.clic(); },
  removeChild(this: ElementDeTest, enfant: ElementDeTest) { enfant.remove(); return enfant; },
  after(this: ElementDeTest, ...enfants: ElementDeTest[]) {
    const parent = this.parent;
    if (!parent) return;
    for (const enfant of enfants) enfant.remove();
    parent.childNodes.splice(parent.childNodes.indexOf(this) + 1, 0, ...enfants);
    for (const enfant of enfants) enfant.parent = parent;
  },
});

const source = ts.transpileModule(readFileSync(join(__dirname, '../../src/ui/index.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
}).outputText;
const exiger = createRequire(join(__dirname, '../../src/ui/index.ts'));

export type Message = Record<string, unknown> & { type: string };

/** Monte l'interface, répond `mode` à `ui-ready` et rend ce que le test pilote. */
export function monter(modeInitial: 'tokens' | 'composant' = 'tokens', calculateur?: Omit<OptionsDuCalculateurDeTokens, 'rendre'>) {
  poserLeDom();
  const app = new ElementDeTest('DIV');
  const envois: Message[] = [];
  const ecoutesDuDocument = new Map<string, () => void>();
  const ecoutesDeLaFenetre = new Map<string, () => void>();
  const document = Object.assign(globalThis.document, {
    getElementById: () => app, body: new ElementDeTest('BODY'),
    addEventListener: (nom: string, rappel: () => void) => ecoutesDuDocument.set(nom, rappel),
  });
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
