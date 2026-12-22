# Plan de P61 : vitesse d'Architect

La [recherche](./RECHERCHE-VITESSE-D'ARCHITECT.md) porte les mesures, la cause et la solution proposée. Une case cochée porte le hash de son commit.

## 1. Contre-expertise

Un autre Opus, dans une session neuve, tient cette étape. Il n'écrit aucun code du produit. Il part du principe que la solution proposée est fausse ou incomplète, et rejoue chaque mesure avant de la croire.

- [ ] 1.1 Rejouer les mesures et vérifier la cause : la boucle, son origine et les trois quarts du temps.
- [ ] 1.2 Chercher les failles du patch. Points à éprouver au moins :
  - deux pièces de même clé, un composant distant, un composant illisible ou sans clé : la pièce nommée reste-t-elle la même ?
  - `sansLesValeursPreferees` : un lecteur de la mémoire, du sceau ou du contrat attend-il `preferredValues` sur une instance ?
  - la mémoire du champ `type` : un nœud supprimé pendant l'analyse change-t-il le résultat ?
  - le contrat publié par UCM Exporter est-il identique à l'octet près sur les fixtures et sur le Button ?
  - le test compte des parcours, pas des lectures : laisse-t-il passer une autre boucle du même genre ?
- [ ] 1.3 Chercher les autres boucles du moteur et des contrôles dont le coût est un produit de deux tailles du fichier.
- [ ] 1.4 Départager `--jitless` et QuickJS par une mesure dans Figma. Préparer pour le mainteneur un seul geste, qui rend la durée de chaque étape.
- [ ] 1.5 Juger les quatre gains sans prototype, les garder ou les écarter avec une mesure, et en chercher de meilleurs.
- [ ] 1.6 Écrire la solution retenue dans la recherche, avec les failles trouvées, puis les lots de l'étape 2 avec leurs fichiers, leurs tests et le gain attendu de chacun. Dépend de : 1.1, 1.2, 1.3, 1.4, 1.5.

## 2. Implémentation

- [ ] 2.1 Lots à écrire par la case 1.6. Dépend de : 1.6.

## 3. Recette

- [ ] 3.1 Le mainteneur analyse le Button dans Figma et donne le rapport. La durée est de 14 s au plus, ou sous la cible que la case 1.6 aura fixée. Dépend de : 2.1.

## Coordination

La session de P58 modifie `ui/questions`, `ui/corrections`, `ui/panneau`, `ui/composant/analyse.ts`, `ecriture/regles.ts` et `sandbox/corrections.ts` dans `packages/plugin-architect/src/`. Un lot de P61 qui touche un de ces fichiers, ou qui monte la version du kit, la prévient avant de pousser.
