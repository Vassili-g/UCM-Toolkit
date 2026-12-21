# Carte : adapter-typescript

Adaptateur opt-in : parité TS/TSX et types générés.

## src/
- parite.mjs : lit les props, la composition et les `<Pièce>Props` avec un seul programme TypeScript
- usages.mjs : `lecteurDuCode`, relevé syntaxique des chaînes, déclarations, variables et directives d'un fichier, et fichiers d'un composant
- generation.mjs : dérive les unions depuis les contrats
- types-variants.mjs : forme des unions produites, noms des unions de pièces, `<Hôte>Props`, règle `axeSansDefaut` partagée par le générateur et la parité
- cli.mjs : commande `ucm-typescript`
- index.mjs : ce que `ucm check` charge quand il le découvre
- index.d.mts : ce que cette porte promet à un consommateur TS
- usages.d.mts : seule déclaration de la porte `./usages`, qui publie `lecteurDuCode`

## tests/
- usagesPromis.test.mjs : la porte `./usages` comparée à sa version précédente dans Git, exemples d'appel, compilation avec `preparerControle`, entrée du journal

## ./
- CHANGELOG.md : journal de la porte `./usages`
