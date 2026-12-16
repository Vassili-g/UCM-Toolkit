# Plan de P51 : les défauts d'une library en structure libre

Le mode Tokens d'Architect relève hors UCM les défauts d'une library que la [recherche](./RECHERCHE-LIBRARY-EN-STRUCTURE-LIBRE.md) liste. Les lots d'implémentation s'écrivent après les décisions de l'étape 1.

## Règle du plan

Chaque case cochée porte le hash de son commit. Aucune règle ne lit le sens d'un mot. Les tests tournent sur trois formes de noms inventées, et aucun nom du client n'entre dans le dépôt.

## Étape 1. Recherche et décisions

- [ ] 1.1 Relevé des outils du marché qui contrôlent une library de variables ou de tokens (linters de tokens, plugins Figma de contrôle des variables) : ce qu'ils relèvent, comment, avec quel bruit.
  - Dépend de : rien. Agent : `chercheur`.
- [ ] 1.2 Chaque règle candidate jouée sur le relevé de référence (`_local/p49/`) et sur une library inventée sans défaut : constats trouvés, faux positifs.
  - Dépend de : rien. Agent : la conversation principale.
- [ ] 1.3 (mainteneur) Réponses aux questions Q1 à Q5 de la recherche.
  - Dépend de : 1.1, 1.2. Agent : le mainteneur.

## Étape 2. Plan des lots

- [ ] 2.1 Lots d'implémentation, un par règle retenue, avec leurs fichiers, leurs tests et leurs agents.
  - Dépend de : 1.3. Agent : la conversation principale.

## Étape 3. Recette

- [ ] 3.1 Le relevé de référence rejoué par le kit : chaque défaut retenu a son constat.
  - Dépend de : 2.1. Agent : la conversation principale.
- [ ] 3.2 (mainteneur) Recette dans Figma sur une library en structure libre.
  - Dépend de : 3.1. Agent : le mainteneur.
