/**
 * Le geste du designer sur une carte qui ignore : un premier clic ouvre le champ Justification, il écrit, un second clic ignore.
 * Les tests qui ignorent par l'interface passent par ce geste, puisque le champ est exigé de toute carte.
 */
import type { ElementDeTest } from '../../../plugin-socle/tests/aides/domDeTest';

interface ChampDeTexte { value: string; dispatchEvent(evenement: Event): boolean }

/** `carte` porte le champ ; `bouton` est l'action qui ignore (le même élément pour les deux clics). */
export function ignorerAvecJustification(carte: ElementDeTest, bouton: ElementDeTest, texte = 'Justification écrite.'): void {
  bouton.clic();
  const saisie = carte.querySelector('textarea') as unknown as ChampDeTexte | null;
  if (!saisie) throw new Error('Le premier clic sur Ignorer n’a pas ouvert le champ Justification.');
  saisie.value = texte;
  saisie.dispatchEvent(new Event('input'));
  bouton.clic();
}
