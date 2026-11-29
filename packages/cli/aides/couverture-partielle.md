---
aide: couverture-partielle
quand: couverture-partielle
---

## Sens

`meta.coverage.portable` vaut `partial` : l'export n'a pas su tout décrire, et
`meta.diagnostics` dit quoi. Ce qui est décrit se transcrit, chaque manque se
rapporte au développeur, et rien ne s'invente pour le masquer.

Une perte regroupée 15.0 vise `variants` ou `pieces.<P>.variants` par son
`contractPath`. Son `slotPath` est relatif à ce propriétaire, et `[]` vise
la racine de toutes ses variantes. Le guide liste, dans l'ordre publié, les
variantes dont la vue contient cette adresse. Le nombre égale celui de
« Dans N variantes. ». Une perte de pièce ne se recopie pas sur chaque
occurrence. Lire les codes `UCM_PIECE_SELECTION_NON_UNIQUE` et
`UCM_PIECE_APPARIEMENT_AMBIGU` comme des pertes à corriger. Une note
`UCM_EXPORT_NOTICE` reste une explication sans perte portable.

## Écriture par défaut

Un commentaire à l'endroit du manque, qui cite le message de `meta.diagnostics`.

## Preuve

Relecture de chaque message de `meta.diagnostics`.
