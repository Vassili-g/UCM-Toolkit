/** Les constats C45 de Button que la carte « Ajouter les règles manquantes » réunit : une propriété et un axe sans règle. */
import type { Constat } from '@ucm-kit/core/controles';

export const correction = (propriete: string) => ({
  id: `regles:ajouter:jeu-Button:${propriete}`, sorte: 'regles' as const, cible: { layer: 'jeu-Button' }, avant: null,
  apres: { cle: 'regles', nom: 'ajouter' }, aRelire: { regle: 'regles', avant: null },
});

export const sansRegle: Constat = {
  id: 'regles:C45:sans-regle:disabled', code: 'C45', type: 'corriger', famille: 'regles', variants: [], layers: [],
  faits: { composant: 'Button', propriete: 'disabled', ecart: 'sans-regle', regles: 1 }, correction: correction('disabled'),
};
export const sansValeur: Constat = {
  id: 'regles:C45:sans-valeur:state', code: 'C45', type: 'corriger', famille: 'regles', variants: [], layers: [],
  faits: { composant: 'Button', propriete: 'state', valeurs: 'hover, focus', ecart: 'sans-valeur', regles: 2 }, correction: correction('state'),
};
export const constats = [sansRegle, sansValeur];
