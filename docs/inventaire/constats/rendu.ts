/**
 * Le script de `CONSTATS-UCM.html`. Chaque `.carte-hote` de la page reçoit une carte du kit, dessinée par `creerCarteDeConstat` du socle
 * dans l'ombre de l'hôte : la feuille du socle, écrite dans la page, y est posée sans toucher à la page claire. Aucune carte ne reçoit de
 * geste, la page montre sans rien écrire. Les mots de la carte viennent du plugin qui la donne.
 */
import type { CarteDeConstat } from '@ucm-kit/core/referentiel';
import { creerCarteDeConstat, type TextesDeCarte } from 'ucm-plugin-socle/src/ui/CarteDeConstat';

interface PluginRendu {
  readonly id: string;
  readonly textes: TextesDeCarte;
  readonly cartes: readonly CarteDeConstat[];
}

function texteDe(id: string): string {
  const noeud = document.getElementById(id);
  if (noeud === null) throw new Error(`CONSTATS-UCM.html : l'élément #${id} manque`);
  return noeud.textContent ?? '';
}

const plugins = JSON.parse(texteDe('donnees')) as PluginRendu[];
const feuille = new CSSStyleSheet();
feuille.replaceSync(texteDe('feuille-du-socle'));

for (const hote of Array.from(document.querySelectorAll<HTMLElement>('.carte-hote'))) {
  const plugin = plugins.find(({ id }) => id === hote.dataset.plugin);
  const carte = plugin?.cartes[Number(hote.dataset.rang)];
  if (plugin === undefined || carte === undefined) throw new Error(`CONSTATS-UCM.html : aucune carte pour ${hote.dataset.plugin} ${hote.dataset.rang}`);
  const ombre = hote.attachShadow({ mode: 'open' });
  ombre.adoptedStyleSheets = [feuille];
  ombre.append(creerCarteDeConstat(carte, {}, plugin.textes));
}
