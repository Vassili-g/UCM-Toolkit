# Carte : cli

Ligne de commande : @ucm-kit/cli, publiée.

## ./
- procedure.md : ce qui décide de quoi quand un agent implémente un contrat
- aides/ : une aide par caractéristique : sens, écriture par défaut, preuve
- tests/ : dont `recette.test.mjs`, sur des repositories temporaires, et `chaineStressTest.test.ts`, la chaîne moteur, kit, adaptateur et `ucm check` sur chaque construction de StressTest, conforme puis avec une prop ou une pièce retirée, avec `axeSansDefaut` de l'adaptateur pour les interfaces fabriquées

## src/
- ucm.mjs : aiguillage et codes de sortie ; `COMMANDES` (nom, usage, rôle, options) dont `ucm --help` est construit
- init.mjs : installe ce qui manque, sans jamais écraser ; workflows sans numéro de CLI recopié, exécution du paquet installé dans une stack Node et repli portable sans stack
- fichiers-du-consommateur.mjs : chemins et noms qu'ucm init écrit chez le consommateur
- check.mjs : passe les rangs Git et l’état de l’adaptateur au contrôle du kit, contrôle le graphe des tokens de version 4 par tokens-css.mjs, imprime, écrit le rapport ; 0 conforme, 1 refus, 2 invocation
- adaptateur.mjs : découvre l'adaptateur de stack installé dans le repo ; table officielle des extensions et état attendu (`present`, `absent`, `casse`, `sans-adaptateur`)
- rangs.mjs : rangs des contrats, des implémentations et des tokens sur le premier parent, avec dates et changements non commités ; détecte le clone superficiel
- icons.mjs : icônes que les contrats du repo réclament
- rapport-github.mjs : commentaire du rapport sur une pull request GitHub ; la règle du commentaire à remplacer vient de `rapportPrecedent` du kit
- rapport-gitlab.mjs : note du rapport sur une merge request GitLab
- arguments-rapport.mjs : lecture commune des options des rapports GitHub et GitLab
- tokens-css.mjs : feuille CSS des tokens et de leurs modes, champs des typographies, ombres et dégradés (linéaires, radiaux, angulaires), note sans propriété pour les losanges ; refus du graphe partagé avec check.mjs
- tokens-references.mjs : `ucm tokens references`, remplace `"{chemin}"` par `"var(--nom)"` dans le code et `{chemin}` par `var(--nom)` sans guillemets dans les valeurs des feuilles `.css`, `.scss` et `.less` ; `--verifier` sert de preuve
- deroger.mjs : `ucm deroger`, écrit une dérogation du code dans `.ucm/derogations.json`, avec l'export du contrat et l'auteur
- aides.mjs : `ucm aides` : catalogue, une aide, copie dans les conventions
- guide.mjs : `ucm guide` : procédure, diagnostics, API des dépendances, aides et modes
- textes.mjs : section « Textes du composant » du guide : textes d'illustration, qui ont une prop de l'hôte, obligatoire ou facultative, textes finaux, qui n'en ont pas, et textes écrits dans une dépendance sans prop
- vues-resolues.mjs : section « Vues résolues des pièces » du guide : `resoudreOccurrence` du kit pour chaque combinaison d'axes exposés et chaque état du `stateModel` de la pièce, variants de l'hôte regroupés
- conventions.mjs : `.ucm/conventions.md` : fichier le plus proche, ses sections, ses anomalies
- contrats.mjs : chemins des contrats d'un dossier, `[]` quand le dossier n'existe pas ; toute autre erreur remonte

## tests/
- tokens-sorties.test.mjs : les quatre combinaisons de format et de découpage, octets égaux à `fichiersDeSortie`, refus et configuration sans `sorties`
- styles-tokens.mjs : fixture de version 4, trois sortes de styles et trois axes
- cascade/ : feuille des tokens, écritures de `disposition` et d'`ombre` rendues dans trois moteurs, par `npm run cascade`
