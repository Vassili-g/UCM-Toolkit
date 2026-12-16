# Library en structure libre

En structure libre, UCM Architect remonte 1 des 13 défauts qu'un relevé à la main a trouvés dans la library de variables et de styles d'un client. Cette recherche liste les 12 autres, propose pour chacun une règle qui vaut sur tout design system, et pose les questions à trancher avant le plan.

Le relevé de référence et la page qui le présente restent hors du dépôt, dans `_local/p49/`, car la library appartient au client. Les exemples ci-dessous sont inventés.

## Ce qu'Architect remonte aujourd'hui hors UCM

Le kit marque les codes valables hors UCM par `structureLibre` dans `packages/kit/src/controles/codes.ts`. `CONSTATS_DE_LA_STRUCTURE_LIBRE` en garde quatre, tous du mode Composant : C24, C25, C29 et C81. Ils jugent les liaisons des calques d'un composant, pas la library.

Dans le mode Tokens, `lire-structure` (`packages/plugin-architect/src/sandbox/structure.ts`) ne rend hors UCM que C95 : un style local de texte ou d'ombre dont un champ est écrit en dur. Les contrôles de la library (C60, C82, C94 et les autres) supposent l'architecture UCM et ne tournent que dans un fichier qui la déclare.

## Couverture du relevé de référence

| # | Défaut | Exemple inventé | Code proche | Remonté hors UCM |
|---|---|---|---|---|
| 1 | Deux branches parallèles nomment autrement le même token | `clair/puce/non-choisie` contre `sombre/puce/inactive` | aucun | non |
| 2 | Un segment est une faute de frappe d'un segment voisin | `tableau/texte-sucess` à côté de `success` | C94, registre UCM | non |
| 3 | Un style de texte a des champs en dur égaux à des variables | taille 16 tapée, variable `texte/corps/taille` à 16 | C95 | oui |
| 4 | Un style cite une autre graisse que ses homologues des autres jeux | `grand/pied/gras` en Medium, `petit/pied/gras` en Bold | aucun | non |
| 5 | Une valeur de chaîne a une espace de bord | `"Bold "` | aucun | non |
| 6 | Un champ de style change entre jeux pour quelques styles seulement | espacement des lettres à -2 % sauf dans un jeu | aucun | non |
| 7 | Un mode entier tape ses couleurs là où les autres modes citent une palette | mode `demo` sans palette | C82, UCM seulement | non |
| 8 | Une variable mêle valeur tapée et alias selon le mode | `lien/visite` tapé dans deux marques sur cinq | aucun | non |
| 9 | Une couleur a une opacité nulle dans tous les modes | `bordure/ia` à 0 % | aucun | non |
| 10 | Une branche cite sa branche sœur | `sombre/degrade/debut` vers `clair/primaire` | C60, UCM seulement | non |
| 11 | Un style lie un champ à la variable d'un style homologue | ombre `niveau-4` dont l'étalement cite `niveau-1` | aucun | non |
| 12 | Un segment contient un caractère hors identifiant CSS | `actions-(bouton-+-puce)` | aucun | non |
| 13 | Une variable de chaîne qui pilote un variant porte une valeur absente de ses options | `"3"` là où les options sont `Carre` et `Large` | aucun | non |

## Règles candidates

Chaque règle compare la library à elle-même. Aucune ne lit le sens d'un mot, comme les trois règles de P46.

1. Branches parallèles. Deux groupes frères dont les feuilles se recouvrent à un seuil élevé sont parallèles. Une feuille présente d'un seul côté reçoit un constat « À vérifier », qui cite la feuille la plus proche de l'autre côté.
2. Fautes de frappe. Un segment rare, à une lettre près d'un segment fréquent de la même position, reçoit « À vérifier ».
3. Styles en dur. C95 existant, gardé.
4. et 6. Homologues de style. Des dossiers de styles frères qui portent les mêmes noms de styles sont des jeux. Un champ lié à une autre variable que chez tous ses homologues, ou d'une autre valeur que chez la majorité, reçoit « À vérifier ».
5. Chaînes. Une valeur de chaîne avec une espace de bord reçoit « À corriger ».
7. et 8. Couleurs tapées par mode. Dans une collection à plusieurs modes, une variable tapée dans un mode et alias dans les autres reçoit « À vérifier ». Un mode qui concentre ces cas reçoit un constat de mode, qui en donne le nombre.
9. Opacité nulle. Une couleur à opacité nulle dans tous les modes reçoit « À vérifier ».
10. Branche sœur. Un alias d'une branche parallèle (règle 1) vers sa sœur reçoit « À vérifier ». C'est la forme libre de C60.
11. Liaison d'un homologue. Un style dont un seul champ cite le groupe d'un autre style, quand ses autres champs citent le sien, reçoit « À corriger ».
12. Noms hors identifiant CSS. Un segment publié avec un caractère hors `[a-z0-9_-]` reçoit « À corriger », avec le nom que l'Exporter publiera.
13. Variables de variant. Une variable de chaîne liée à une propriété de variant, dont une valeur n'est pas une option de cette propriété, reçoit « À corriger ». La règle demande de lire les composants qui lient la variable.

## Questions au mainteneur

- Q1. Où paraissent ces constats ? Recommandé : dans l'onglet Constats du mode Tokens, à côté de C95, avec un onglet par famille de constats.
- Q2. Les codes nouveaux valent-ils aussi en structure UCM ? Recommandé : oui quand aucun code UCM ne couvre déjà le cas, sinon hors UCM seulement (C60 et C82 restent les seuls juges en UCM).
- Q3. Comment désigner les branches parallèles ? Recommandé : détection par recouvrement, avec un choix dans la Configuration pour corriger une détection fausse.
- Q4. La règle 13 lit les composants depuis le mode Tokens, ce qui allonge l'analyse. La garder dans P51, ou l'ouvrir en piste à part ?
- Q5. Les fautes de frappe (règle 2) produisent du bruit sur des noms courts. Les garder avec un seuil de longueur, ou les écarter ?
