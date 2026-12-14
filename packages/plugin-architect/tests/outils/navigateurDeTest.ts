/** Ce que le panneau lit du navigateur : le faux DOM du socle n'a ni `CSS.escape`, ni image d'animation, ni observateur. */
import { comme, poserLeDom } from '../../../plugin-socle/tests/aides/domDeTest';

export function poserLeNavigateur(): void {
  poserLeDom();
  const racine = comme(document.createElement('div'));
  const apports: Record<string, unknown> = {
    CSS: { escape: (texte: string) => texte },
    requestAnimationFrame: () => {},
    HTMLElement: racine.constructor,
    MutationObserver: class { observe(): void {} },
  };
  for (const [nom, valeur] of Object.entries(apports)) Object.defineProperty(globalThis, nom, { configurable: true, value: valeur });
  Object.assign(document, { body: comme(document.createElement('div')), addEventListener() {}, removeEventListener() {} });
}
