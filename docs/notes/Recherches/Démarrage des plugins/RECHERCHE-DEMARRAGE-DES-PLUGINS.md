# Démarrage des plugins

UCM Exporter et UCM Architect attendaient la fin de toutes leurs lectures avant de montrer une donnée. Le code du plugin et l'interface pèsent peu dans cette attente. Les lectures partent maintenant dès le lancement, et chaque donnée paraît dès qu'elle est lue. Le [plan](./PLAN-DEMARRAGE-DES-PLUGINS.md) porte les lots.

## Statut des affirmations

- Mesuré : relevé dans Figma par une piste précédente, ou chronométré le 23 décembre 2026 hors de Figma.
- Déduit : lu dans le code, sans durée relevée.

## Où passe le temps

| Étape | Architect | Exporter | Statut |
|---|---|---|---|
| Compilation et exécution du sandbox, QuickJS sous Node | 560 ms | 290 ms | mesuré |
| Compilation du sandbox, `node --jitless` | 220 ms | 110 ms | mesuré |
| Interface, de l'ouverture à la première demande au sandbox, Chromium | 100 à 160 ms | 50 ms | mesuré |
| La même interface avec un processeur ralenti quatre fois | 580 à 890 ms | 290 ms | mesuré |
| Lecture de 3 211 variables dans Figma | sans relevé isolé | 1 004 ms | mesuré par P48 |
| Copie de ces variables dans le sandbox | sans relevé isolé | 1 379 ms | mesuré par P48 |
| Mise en texte et envoi à l'interface | sans relevé isolé | 310 ms | mesuré par P48 |
| Lecture du dépôt par le réseau | aucune | dépend de la forge | déduit |

Aucune mesure de bout en bout n'existe dans Figma. Le lot 4.1 ajoute la ligne `[ucm:demarrage]`, qui la donne à chaque ouverture.

## Les causes de l'attente

1. Le sandbox attend la première demande de l'interface pour lire Figma. Les deux chargements se suivent au lieu de se recouvrir.
2. L'Exporter garde son écran de chargement jusqu'au contenu construit. Ce contenu attend la réponse du dépôt, la lecture des variables et le calcul du Worker.
3. L'Exporter lit chaque variable de library après la précédente. Architect en lit déjà 8 à la fois.
4. L'Exporter lit deux fois les valeurs de chaque variable, une fois pour chercher les alias et une fois pour la copie.
5. Architect montre son arbre après la lecture de toutes les cibles d'alias, imports de library compris.
6. L'interface d'Architect remet le relevé entier en texte pour en noter la taille, avant de l'afficher.

## La solution retenue

- **Lire dès le lancement.** Les deux sandbox demandent les variables et les collections à Figma avant que l'interface soit prête. L'Exporter lance aussi la lecture du dépôt. La copie des variables attend l'interface, car elle occupe le fil principal de Figma et retarderait l'écran de chargement.
- **Montrer les collections de l'Exporter dès leur lecture.** Les cases et Publier restent grisés jusqu'au contenu construit, avec « Lecture en cours » dans le pied. Une alerte du contenu peut encore pousser les cartes vers le bas : les cases grisées évitent un clic sur la mauvaise ligne.
- **Montrer l'arbre d'Architect dès la lecture des variables du fichier.** Une valeur qui vient d'une library garde sa place grise jusqu'au relevé complet. Les constats se calculent sur le relevé complet seulement.
- **Lire 8 variables de library à la fois dans l'Exporter**, par le limiteur du socle. L'ordre des variables ne change pas.
- **Lire chaque valeur une fois.** L'Exporter copie la variable, puis cherche ses alias dans la copie.
- **Partager l'écran de chargement de l'Exporter.** Il passe dans le socle avec le logo de chaque plugin, le nom de l'étape, le compte des variables et une jauge. Les copies cèdent la main toutes les 100 ms, pour que le compte avance à l'écran.

## Sélection d'un composant

En mode Composant, l'Exporter montrait la carte du Button plus de 6 s après le clic. La trace que le mainteneur a relevée dans Figma le 24 décembre 2026 donne 16,5 s pour l'analyse des 90 variantes.

| Étape | Durée | Statut |
|---|---|---|
| Signature du dessin : maîtres des instances, puis 98 exports JSON à la suite | 5 840 ms | mesuré, nombre d'exports relevé sur la capture du 22 décembre |
| Lecture du sujet et des règles d'usage | 910 ms | mesuré |
| Moteur, dont `structure.vues` 3 115 ms | environ 5 600 ms | mesuré |
| Sérialisation, second relevé du sujet et jugement du sceau | 2 761 ms | mesuré ensemble |
| Lecture du dépôt | 1 397 ms | mesuré |
| Plus longue attente sans message à l'interface | 6 721 ms | mesuré |

Le nom, le type et le nombre de variants se lisent sans aucune de ces étapes. La carte les montre donc au clic. Le nombre de tokens se compte dans le contrat terminé : un comptage des variables liées dans le dessin trouve 194 variables, le contrat en porte 201. La carte garde une place grise plutôt qu'un chiffre qui changerait.

La signature reste lue avant le moteur. Figma ne signale pas une retouche faite à la main, donc une signature lue après le moteur couvrirait un dessin que le contrat ne décrit pas.

## Les gains écartés

- Réduire le code du sandbox par la minification. Le gain mesuré est de 10 % environ sur la compilation et l'exécution, et les traces d'erreur deviendraient illisibles.
- Ranger la dernière lecture sur le poste et la montrer à l'ouverture suivante. Figma ne signale pas une variable modifiée, donc le designer lirait des valeurs périmées. À rouvrir si la mesure dans Figma dépasse 2 s avant les premières données.
- Afficher les collections avant leurs variables. Le compte des variables de chaque carte serait faux.

## Sources

- Figma met en attente les messages envoyés avant la fin du chargement de l'iframe ([Creating a UI](https://developers.figma.com/docs/plugins/creating-ui), lu le 23 décembre 2026). Un développeur signale des messages perdus quand l'interface écoute tard ([dev.to](https://dev.to/ilia_build/why-google-analytics-breaks-inside-a-figma-plugin-and-what-i-built-instead-djl), lu le même jour). Le sandbox garde donc ses résultats jusqu'à la première demande de l'interface.
- Le code du plugin s'exécute sur le fil principal de Figma ([How plugins run](https://developers.figma.com/docs/plugins/how-plugins-run/), lu le 23 décembre 2026).

## Questions au mainteneur

Aucune question n'est ouverte.
