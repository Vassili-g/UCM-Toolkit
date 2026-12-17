# Sorties à deux axes

Piste P54, ouverte après la recette de P52 sur UCM-Playground.

## Constat

La sortie du kit (`fichiersDeSortie`, `packages/kit/src/lecteurs/sorties-tokens.mjs`) écrit une clé par mode de la collection du token (P52, Q2). Une chaîne d'alias qui atteint deux axes reçoit le refus `deux-axes` : P52 a décidé que la sortie doit « la détecter et la refuser, sans choisir un mode ».

UCM-Playground a deux axes, `brands` (Intencial, Marque 2) et `theme` (Light, Dark). Les tokens de « Theme » citent des tokens qui changent avec la marque, et ceux de « Components » citent « Theme ». La recette refuse 50 tokens de « Theme » et 38 de « Components ».

Ce refus ne bloque plus la publication : `tokens.json` se publie seul, et les fichiers pour le code du dépôt restent tels quels. Un fichier multi-marques à thème ne reçoit donc aucun fichier pour le code pour ces tokens.

## Les recherches à mener

1. Comment les outils du marché écrivent une valeur qui dépend d'une marque et d'un thème : Style Dictionary (thèmes et marques en plusieurs passes), Tokens Studio (`$themes`, groupes de thèmes), Specify, Supernova, Terrazzo, l'export natif des variables Figma.
2. Quelle forme le code consommateur lit sans script : objet de marques qui contient les thèmes, une clé par couple (`Intencial/Light`), un fichier par marque avec une clé par thème, ou un fichier par couple.
3. Comment cette forme reste compatible avec la clé par mode de P52 pour les tokens à un seul axe, et avec les fichiers déjà publiés.
4. Comment la forme se comporte avec trois axes ou plus, et avec un axe qui a un seul mode.

## Questions au mainteneur
