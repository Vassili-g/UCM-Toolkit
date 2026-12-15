# Documentation UCM

Le [README du dépôt](../README.md) présente les outils et les dépôts UCM.
Ce sommaire oriente vers les guides d'utilisation, les références techniques
et les recherches encore utiles.

## Utiliser les outils

La [page de l'inventaire](../INVENTAIRE-UCM.html), à la racine du dépôt, montre le projet d'un coup d'œil.

| Tâche | Document |
|---|---|
| Créer, vérifier et écrire une palette dans Figma | [UCM Palettes](../packages/plugin-palettes/README.md) |
| Lire les alias ou les tokens d'un composant | [UCM Architect](../packages/plugin-architect/README.md) |
| Exporter un composant ou les tokens d'un fichier Figma | [UCM Exporter](../packages/plugin-exporter/README.md) |
| Lire un `tokens.json` reçu, sans rien installer | [Format des tokens UCM](https://vassili-g.github.io/UCM-Toolkit/FORMAT-TOKENS-UCM.html), page source [`FORMAT-TOKENS-UCM.html`](../FORMAT-TOKENS-UCM.html) |
| Préparer un composant, exporter et relire sa demande de fusion | [Guide designer](./guides/POUR-LES-DESIGNERS.md) |
| Comparer les rampes du moteur à celles de Tailwind 3.4 | [Planche du moteur](../packages/couleur/planche/PLANCHE-DU-MOTEUR.html) |
| Installer les maîtres des règles d'usage | [Kit de règles](./guides/KIT-DE-REGLES.md) |
| Brancher un dépôt consommateur | [Installation](../README.md#brancher-un-repository), puis [CLI](../packages/cli/README.md) |
| Implémenter un contrat | `ucm guide <contrat>`, décrit dans le [guide du CLI](../packages/cli/README.md#the-guide-of-a-contract) |
| Ajouter la parité TypeScript | [Adaptateur](../packages/adapter-typescript/README.md) |
| Appeler les lecteurs depuis du code | [Kit](../packages/kit/README.md) |
| Écrire un module consommateur (linter, stories, rendu) | [Guide des modules](./guides/MODULES.md) |
| Éprouver le parcours Figma, npm et CI | [Recette externe](./guides/RECETTE.md) |

## Contribuer

Commencez par [AGENTS.md](../AGENTS.md) : il dit quoi lire pour une tâche, où
écrire, et renvoie au guide, à la carte et aux invariants de chaque paquet.
Puis [CONTRIBUTING.md](../CONTRIBUTING.md) pour les règles de travail.
Lisez ensuite la spécification du domaine touché, indiquée ci-dessous.

Les README des paquets privés décrivent leur usage dans le monorepo :
[moteur de couleur](../packages/couleur/README.md) et
[socle des plugins](../packages/plugin-socle/README.md).
Les galeries et leurs commandes sont documentées dans chaque README de plugin.

## Quel document porte quelle règle

| Document | Autorité |
|---|---|
| [CONCEPT.md](../CONCEPT.md) | Responsabilités respectives de Figma, du code et des contrôles |
| [FORMAT.md](./format/FORMAT.md) | Forme du contrat et des tokens, sens des champs et de leur absence |
| [COMPATIBILITE.md](./format/COMPATIBILITE.md) | Fenêtres de lecture et responsabilités de migration |
| [CHANGELOG-FORMAT.md](./format/CHANGELOG-FORMAT.md) | Changements des versions du contrat et des tokens |
| [SPEC de l'exporteur](../packages/plugin-exporter/SPEC.md) | Lecture de Figma, choix des calques et diagnostics |
| [Spécification Palettes](./notes/Recherches/Plugin%20Palettes/1%20Recherche%20initiale/RECHERCHE-PLUGIN-PALETTES.md) | Calculs, recette, écriture des palettes et comportement de l'interface |
| [SPEC d'UCM Architect](../packages/plugin-architect/SPEC.md) | Relevés, résolution et limites de lecture |
| [Architecture multi-marques](notes/Recherches/Archi%20Tokens%20Multi-marques/VUE-ILLUSTREE-MULTIMARQUES.html) | Référence actuelle des collections, des alias et des rôles de `theme` |
| [AGENTS.md](../AGENTS.md) | Index des agents : quoi lire, où écrire, commandes |
| `packages/*/invariants/*.md` | Invariants du produit, bornes et fichiers qui les appliquent ; [AGENTS.md](../AGENTS.md#routage) les indexe |
| [CONTRIBUTING.md](../CONTRIBUTING.md) | Code, tests, rédaction et vérifications |
| [VALIDATIONS-MVP.md](../VALIDATIONS-MVP.md) | Maturité, limites et validations restantes |
| [Page de l'inventaire](../INVENTAIRE-UCM.html) | Aucune : elle montre les sources qu'elle cite |

La spécification Palettes est encore rangée dans un dossier de recherche :
son titre et ses identifiants d'exigences en font une référence du produit.
Les plans voisins ne la remplacent pas.

## Recherches et décisions

L'[état des recherches](./notes/Recherches/README.md) donne le statut de
chaque chantier et les sources qui attestent son implémentation.

| Ensemble | Entrée |
|---|---|
| Palettes, ergonomie, langues et écriture des variables | [Bilan Palettes](./notes/Recherches/Plugin%20Palettes/README.md) |
| Diagnostics et propriétés visuelles du contrat | [Spécification du moteur](../packages/plugin-exporter/SPEC.md) et [format](./format/FORMAT.md) |
| Performance de l'export | [Plan partiellement implémenté](https://github.com/Vassili-g/UCM-Toolkit/blob/5d7435d/docs/notes/Recherches/Performance%20de%20l'analyse/PLAN-IMPLEMENTATION-PERFORMANCE-ANALYSE.md) |
| Coût de génération et projet d'implémenteur | [Études et plan](./notes/Recherches/Optimisation%20Tokens/README.md) |
| Identité graphique | [Marque UCM](./marque/README.md), issue de la [recherche optique](https://github.com/Vassili-g/UCM-Toolkit/blob/202f46e/docs/notes/Recherches/Direction%20artistique/Optique/README.md) |
| Noms de tokens des design systems du marché | [Nomenclatures de référence](./references/design-systems/README.md) |
| Guides de composants d'après les design systems du marché | [Références de composants](./references/README.md) |
| Diff sémantique, contrôle du rendu et autres pistes | [Évolutions globales](./notes/Recherches/Evolutions%20globales/PISTES-EVOLUTION.md) |

Une recette Figma non consignée est une validation restante. Elle ne suffit
pas à classer une fonction déjà présente dans le code comme non implémentée.
