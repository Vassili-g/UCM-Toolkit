/** Les cases des lignes d'encart des cartes d'une racine, dans l'ordre : la case d'en-tête de chaque encart n'en fait pas partie. */
import { comme, type ElementDeTest } from '../../../plugin-socle/tests/aides/domDeTest';

export function casesDeLignes(racine: HTMLElement | ElementDeTest): ElementDeTest[] {
  return comme(racine).querySelectorAll('.carte-constat-ligne')
    .filter((ligne) => !ligne.classes.has('carte-constat-titres'))
    .flatMap((ligne) => ligne.querySelectorAll('input').filter((caseACocher) => caseACocher.type === 'checkbox'));
}
