# Noms libres des tokens

Piste P55, ouverte pendant la correction de StressTest (P22).

## Constat

En structure UCM, la grammaire lit un token groupé par variante en exactement cinq segments, `Hôte/valeur/groupe/famille/propriété` (`valeurDuTokenGroupe`, `packages/kit/src/controles/nommage.ts`). Un nom d'une autre forme reçoit C32 « nom illisible », de type `verifier`, qui retient le sceau d'Architect.

Le mainteneur a nommé deux tokens de StressTest `StressTest/Info/Cellule/Color/Selected/background` et `StressTest/Info/Cellule/Color/Unselected/background`. Il les juge valides : le dernier segment est un rôle, et les segments du milieu décrivent des variantes. Rien dans le kit ni dans les plugins n'explique au designer une structure de nom à suivre. Il veut aussi pouvoir écrire `StressTest/Info/Cellule/Color/Selected/nominatif/warning/background`.

En structure libre, P46 lit déjà chaque segment, à n'importe quelle place, contre les valeurs des propriétés de variante (`tokensLibresParEtapes`, `valeursLibres`, `segmentDeValeurLibre`). Le lot 5.7-B de P46 y ajoute des mots déclarés par le designer (`positive` vaut `success`). Ces deux mécanismes ne valent pas en structure UCM.

## Décision du mainteneur

Le designer choisit librement la structure de ses noms, et les contrôles restent entiers. La forme retenue, à préciser par la recherche et une maquette :

1. Un nom est valide dès que son dernier segment est un rôle. Le nombre et l'ordre des segments qui précèdent sont libres.
2. Un segment égal à une valeur de variante de Figma est reconnu sans geste du designer.
3. Pour un mot inconnu (`Unselected`, `nominatif`), Architect pose une seule question : à quelle valeur de variante il correspond, ou à aucune. La réponse est mémorisée avec les mots déclarés de P46, et le mot n'est plus demandé.
4. C15 et les contrôles qui lisent la place d'une valeur (C21, C22, C24) jugent chaque valeur reconnue ou déclarée. Un mot déclaré « à aucune valeur » est décoratif et n'est pas contrôlé.
5. C32 ne vise plus qu'un nom dont le dernier segment n'est pas un rôle.

## Les recherches à mener

1. Tous les lecteurs de la grammaire UCM : `valeurDuTokenGroupe`, `segmentDAxe`, `rangDuSegmentDAxe`, la lecture du rôle (`roleDuToken`), et les contrôles C15, C21, C22, C24, C32, les corrections qui proposent un nom (préparations, créations de variables), la Configuration d'Architect et le référentiel (`packages/kit/src/referentiel/`). Pour chacun, ce qui change.
2. Si le contrat publie quelque chose qui dépend de la forme du nom (`docs/format/FORMAT.md`) : chemins de tokens, clés des composants, sorties pour le code.
3. Comment réutiliser sans second chemin la lecture de P46 (`segmentDeValeurLibre`, `convientALaVariante`) et ses mots déclarés en structure UCM.
4. Les cas ambigus : un mot de variante égal au rôle, au groupe ou au nom d'une pièce ; une même valeur présente dans deux propriétés ; un nom qui porte deux valeurs d'une même propriété ; le nom d'une propriété à la place d'une valeur (`Selected` pour `Selected=true`).
5. Comment les outils du marché (Tokens Studio, Style Dictionary, Specify, les variables Figma) traitent un nom de longueur libre.

## Questions au mainteneur
