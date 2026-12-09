# Constats plus précis

P45 reprend les cinq suites que la clôture de P43 a relevées (section « Suites relevées pendant la clôture » de `PLAN-P43.md`, archivé). Le mainteneur a décidé le 9 décembre d'en faire une piste avec un plan. Chacune demande du code hors des catalogues de textes, ce qui la sortait de P43.

## Ce que montrent les constats aujourd'hui

| Point | Plugin | Constat aujourd'hui | Ce qui manque au designer | Code |
|---|---|---|---|---|
| 1 | Architect | « 3 variables de Theme sont liées à des variables de Primitives, sur 2 modes. » | Les noms des modes, pour savoir où regarder dans la fenêtre Variables | `TEXTES.variablesQuiVisentUneCouche`, appelé par `src/ui/structure/lecture.ts` ligne 517 ; carte dans `src/ui/structure/carte.ts` |
| 2 | Architect | « Dans la fenêtre Variables, choisissez à quelle variable lier cette couleur. » et « modifiez la liaison de cette variable » | La variable et le mode visés | `TEXTES.choisirLaCible` et `changerSaCible`, choisis par `src/ui/structure/lecture.ts` lignes 382 à 412 |
| 3 | Palettes | « Toutes les variables de cette palette sont liées à celles d'une autre palette. Copiez la palette contenant les couleurs d'origine. » | Le nom de cette autre palette | `copieSansCouleur()` (`src/i18n/fr.ts` ligne 2466, `en.ts`), appelé par `src/ui/ongletGestion.ts` ligne 1648 sans argument |
| 4 | Palettes | « Tokens non écrits », le nom de la collection fondu dans la phrase de `refusDeLaDestination('couche', nom)` | La collection posée en mention, comme les autres objets cités | `coucheInterdite(palette, nom)` (`src/i18n/fr.ts` ligne 2265), appelé par `src/ui/ongletGestion.ts` ligne 1607 |
| 5 | Socle | Rien de visible | Robustesse : Architect et Palettes lisent des classes internes de la carte du socle | `packages/plugin-architect/src/ui/structure/aFaire.ts` ligne 103 (`.carte-constat-reponse input`), `packages/plugin-palettes/src/ui/ongletVerification.ts` ligne 41 (`.carte-constat-actions > button`) |

Un changement de balisage de `CarteDeConstat.ts` casserait les deux lectures du point 5 sans faire rougir un test du socle.

## Questions au mainteneur

Aucune avant la maquette de la case 0.1.
