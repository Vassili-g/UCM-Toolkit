# Procédure d'implémentation d'un contrat UCM

Cette procédure vaut pour un composant décrit par un fichier `*.contract.json`.
Elle précède les aides que la commande imprime pour ce contrat.

## Qui décide de quoi

- Le contrat décide des données : props, variants, vues, tokens, états.
- Le sens d'une aide décide de l'obligation que ces données imposent.
- L'écriture décide de la forme du code : celle des conventions du repository
  quand elles en donnent une, l'écriture par défaut sinon.

Un sens contredit par une écriture se signale au développeur avant d'écrire la
partie concernée. L'écriture ne l'emporte jamais sur le sens.

## Ordre de travail

Un composant qui existe déjà se modifie à partir de son code : ne changer que ce que le contrat décrit, et garder le comportement, les événements et l'accessibilité.

1. Lire le contrat cible une fois, puis le texte de tête des conventions : stack, architecture, gabarit ou
   composant de référence.
2. Lire l'hôte, puis chaque entrée de `pieces`. Construire la surface publique depuis `props`.
3. Transcrire la matrice des `variants` en table littérale.
4. Rendre la vue exacte de chaque variant : arbre, dimensions, peintures,
   contours, typographie, icônes.
5. Brancher les états, puis les dépendances, puis les échantillons.
6. Appliquer chaque aide imprimée, dans l'ordre où elle apparaît.

Pour un contrat 15.0, lire chaque pièce avec `contratDeLaPiece` de
`@ucm-kit/core/lecteurs`. Cette façade prête les catalogues de l'hôte à
l'entrée. Une `source` se résout depuis son propriétaire courant, puis depuis
le propriétaire suivant. Une source vers une dépendance demande son contrat
autonome. Un contrat indisponible laisse cette source non vérifiée.

Le renvoi d'une occurrence donne son rendu complet et ses valeurs posées.
Sans réglage du code, un BOOLEAN ou un INSTANCE_SWAP exposé prend
`renvoi.values`, jamais son `default`. Un axe non réglé garde la coordonnée
de `renvoi.variant`. Un texte sans prop est final et s'écrit tel quel ;
le texte d'une prop de l'hôte n'est qu'une illustration.
Un axe exposé réglé par le code ou l'état applicatif choisit une
variante unique de la pièce, dont la section « Vues résolues des pièces » de ce
guide imprime la vue pour chaque taille ou état que l'hôte atteint. Une valeur imposée par l'hôte reste appliquée
dans chaque état et chaque variante atteignable, sur le même calque quand il
existe. Pour un autre résultat, dessiner une variante de la pièce que l'hôte
pose. Une sélection non unique ou un appariement ambigu se rapporte au
développeur avec le chemin de la perte.

## Ce qui ne se décide pas seul

- Un ancrage sans section `## <ancrage>` dans les conventions devient une question au
  développeur, posée avant d'écrire la partie qui en dépend. Le texte de tête ne répond à aucun ancrage.
- Un manque du contrat, une jointure ambiguë ou une donnée normative absente se
  rapportent au développeur avec le champ et la combinaison concernés. Rien ne
  s'invente pour les masquer.
- Ce que l'export n'a pas su décrire arrive par `meta.diagnostics` et
  `meta.coverage` : le rapporter.

## Ce qui ne se fait pas

- Ouvrir un composant voisin pris comme modèle hors du gabarit que les conventions désignent.
- Lire le code d'une dépendance au-delà de son API. L'écriture d'un token vient
  de l'aide `resolution-token` et des conventions, jamais du code d'un autre
  composant.
- Fusionner deux vues, déduire une propriété d'un nom, produire un produit
  cartésien, combler une clé absente.
- Modifier le contrat, les tokens, un fichier généré ou un contrôle.
- Écrire dans `.ucm/derogations.json` sans demande du développeur. Un constat se corrige d'abord dans le code. Si c'est impossible, proposer au développeur la commande `ucm deroger` que le constat donne, lui demander le motif, et ne la lancer qu'à sa demande.
- Rattraper un composant en retard sur son contrat. Ce n'est pas la tâche de l'agent, sauf demande explicite du développeur.

## Vérifier

Lancer le contrôle du contrat et le contrôle de type ou de syntaxe du projet que
les conventions nomment. Lancer aussi les contrôles que la preuve de chaque aide
ajoute. Une prop attendue par un consommateur mais absente du contrat rejoint la
surface publique et le compte rendu nomme cet ajout. Relire le composant contre
le contrat, puis rapporter au développeur ce qui reste ouvert.
