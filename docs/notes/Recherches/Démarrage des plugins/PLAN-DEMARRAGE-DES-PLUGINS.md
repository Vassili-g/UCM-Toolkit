# Plan de P62 : démarrage des plugins

La [recherche](./RECHERCHE-DEMARRAGE-DES-PLUGINS.md) porte les mesures, les causes et la solution retenue. Une case cochée porte le hash de son commit.

## 1. Écran de chargement

- [x] 1.1 (cc7c6427d) Passer l'écran de chargement de l'Exporter dans le socle, avec le logo en paramètre, l'étape en cours, le compte et la jauge. Fichiers : `packages/plugin-socle/src/ui/EcranDeChargement.ts`, `packages/plugin-socle/src/ui/langage.css`. Test : `packages/plugin-exporter/tests/ecranDeChargement.test.ts`.

## 2. UCM Exporter

- [x] 2.1 (cc7c6427d) Lire les variables de library 8 à la fois, copier chaque variable une seule fois et par tranches, et annoncer le compte. Fichiers : `src/tokens/exportTokens.ts`, `src/tokens/instantane.ts`. Critère : la lecture rendue est identique à la précédente. Dépend de : 1.1.
- [x] 2.2 (cc7c6427d) Lancer les lectures du mode Tokens avant que l'interface soit prête. Fichier : `src/code.ts`. Critère : une seule lecture des variables à l'ouverture, et aucune quand « Gérer les tokens » est désactivé. Dépend de : 2.1.
- [x] 2.3 (cc7c6427d) Montrer les collections avant la réponse du dépôt et avant le contenu construit, cases et Publier grisés. Fichiers : `src/code.ts`, `src/messages.ts`, `src/ui/calculDesTokensEcran.ts`, `src/ui/calculDesTokensAtelier.ts`, `src/ui/index.ts`. Dépend de : 2.2.

## 3. UCM Architect

- [x] 3.1 (461d226e2) Demander les variables du fichier dès le lancement, convertir par tranches et annoncer le compte. Fichiers : `src/code.ts`, `src/lecture.ts`, `src/sandbox/arbre.ts`. Dépend de : 1.1.
- [x] 3.2 (461d226e2) Rendre un premier relevé avec les seules variables du fichier, et montrer l'arbre et le tableau dessus. Fichiers : `src/lecture.ts`, `src/modele.ts`, `src/ui/index.ts`, `src/ui/table.ts`. Critère : les constats ne partent que sur le relevé complet. Dépend de : 3.1.
- [x] 3.3 (461d226e2) Poser l'écran de chargement partagé à l'ouverture. Fichiers : `src/ui/index.ts`, `scripts/build-ui-js.cjs`. Dépend de : 3.2.
- [x] 3.4 (8cab511bf) En structure libre, calculer les constats sur les variables du relevé au lieu de les relire dans Figma, et ne plus annoncer « Lecture des variables » pour l'inventaire des noms. Fichiers : `src/sandbox/structure.ts`, `src/ui/tokens/actualisation.ts`. Test : `tests/acquisitionDesVariables.test.ts`. Dépend de : 3.2.

## 4. Mesure et recette

- [x] 4.1 (461d226e2) Écrire à chaque ouverture la ligne `[ucm:demarrage]` dans la console : l'interface prête, les premières données et la fin de la lecture, en millisecondes depuis le lancement. Dépend de : 2.3, 3.3.
- [ ] 4.2 Le mainteneur ouvre les deux plugins dans Figma sur son plus gros fichier et donne les deux lignes. Dépend de : 4.1.

## 5. Sélection d'un composant dans UCM Exporter

Le mainteneur a validé ces lots. La [recherche](./RECHERCHE-DEMARRAGE-DES-PLUGINS.md#sélection-dun-composant) porte la trace du Button.

- [x] 5.1 (702642e02) Afficher la carte au clic, avant l'attente de 200 ms : nom, type et nombre de variants. Une analyse dépassée n'écrit plus rien sur la carte du nouveau composant. Fichiers : `src/code.ts`, `src/messages.ts`, `src/ui/index.ts`.
- [x] 5.2 (702642e02) Garder une place grise pour les tokens et les pièces internes jusqu'au chiffre exact. Un composant déjà analysé depuis l'ouverture montre ses derniers chiffres en gris. Fichiers : `packages/plugin-socle/src/ui/CarteResume.ts`, `src/ui/components/VueComposant.ts`. Dépend de : 5.1.
- [x] 5.3 (702642e02) Lancer la jauge au clic, compter les parties du dessin lues, et montrer chaque contrôle dès qu'il est jugé. Fichiers : `src/code.ts`, `packages/plugin-socle/src/ui/BandeDeControle.ts`, `src/ui/components/VueComposant.ts`. Dépend de : 5.1.
- [x] 5.4 (702642e02) Lire les maîtres par vagues et les exports du dessin 8 à la fois. Lire le dépôt pendant le jugement du sceau. Arrêter ces lectures dès qu'un autre composant est sélectionné. Fichiers : `src/sceau.ts`, `src/code.ts`. Critère : la signature garde le même texte, et chaque export part dans sa propre tâche.
- [ ] 5.5 Le mainteneur analyse le Button et donne la nouvelle trace. Dépend de : 5.4.
- [ ] 5.6 Accélérer les étapes que la trace de 5.5 montre les plus longues. Candidates : `structure.vues` (3,1 s) et le jugement du sceau (environ 2,5 s). Dépend de : 5.5.
