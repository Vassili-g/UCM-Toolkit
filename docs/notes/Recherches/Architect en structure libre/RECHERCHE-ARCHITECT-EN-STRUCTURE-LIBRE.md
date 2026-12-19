# Architect en structure libre

## Constat de départ

Dans un fichier hors UCM, Architect ferme le mode Composant : Analyser est masqué (`src/ui/barre.ts`, `estHorsUcm`) et le panneau montre l'alerte du fichier non déclaré. Le moteur sait pourtant relever ce qu'il faut relier, quel que soit le fichier. C25 relève toute peinture unie visible sans variable, C29 toute longueur écrite en dur.

Quatre verrous empêchent la liaison :

1. Le mode Composant est fermé en structure libre (`src/sandbox/composant.ts`, `src/sandbox/analyse.ts` `libraryAChoisir`, `src/ui/barre.ts`).
2. Les collections n'ont aucun rôle en structure libre (`collectionsDeReference` du kit), et une library n'est lue que par les noms de collection UCM (`lireLeCatalogueDeLibrary`). `tokensDuComposant` ne rend donc aucun token.
3. La recherche du token lit le nom par la grammaire UCM : collection `components`, segment de la famille de tokens (`colors`, `sizes`), rôle final reconnu (`candidatsDeCouleur`, `tokensDeTailleDuLayer`).
4. L'écriture refuse toute correction hors UCM (`ecrireLeLot` de `src/ecriture/liaisons.ts`).

Le fichier du client range ses tokens de composant en `<dossier>/<composant>/<valeurs de variant>/<rôle>` pour les couleurs, et colle la taille au dernier mot pour les longueurs. D'autres design systems rangent autrement. Une règle qui lirait ces mots ne vaudrait que pour ce fichier.

## Décisions du mainteneur

- D1. La première version relie toutes les variables, couleurs et tailles, de toutes les variantes d'un composant dont les tokens existent déjà.
- D2. Le moteur actuel fait le travail : pas de nouvelle fonction, des changements d'interface mineurs.
- D3. La structure libre vaut pour tout design system hors UCM, jamais pour la forme d'un seul fichier.
- D4. Les tokens du composant se trouvent par son nom, les valeurs de variant par leurs segments, et le token par l'égalité de valeur. Aucun mot du nom n'est interprété.
- D5. La détection des collections s'affiche, et la Configuration permet au designer de la corriger. Le rôle de chaque collection attend la phase 2.
- D6. Les tests utilisent trois formes de noms inventées. Le fichier du client sert seulement à la recette.
- D7. Phase 2 : une correction automatique n'est proposée que si elle est exacte, quand une règle écrite la déduit d'un fait lu dans Figma, avec un seul candidat. Sinon, Architect pose une question.
- D8. Phase 2 : une information que la structure UCM donne par convention (rôle d'une collection, branches parallèles, collection des composants) vient du fichier quand la structure la prouve, sinon d'une déclaration du designer dans la Configuration. Une déclaration peut demander des maquettes.
- D9. Phase 2 : l'inventaire couvre tout le catalogue d'Architect, les constats de l'Exporter, Nomenclature, C82, C95 et les défauts de la library. La préparation et le sceau restent propres à UCM.
- D10. En structure libre, C25 et C29 jugent les champs surchargés d'une instance imbriquée et de ses calques internes, que Figma liste dans les surcharges de l'instance. Un champ non surchargé vient du composant principal et reste hors du jugement.
- D11. En structure libre, un candidat dont les scopes Figma n'admettent pas le champ du calque est écarté. Un token sans scope n'est proposé nulle part.
- D12. En structure libre, une taille se corrige seulement si aucun autre token de la library n'a la même valeur et un scope qui admet le champ. Sinon, Architect pose une question qui place d'abord les tokens du composant.
- D13. Phase 2 : les recommandations des questions Q1 à Q13 d'[INVENTAIRE-DES-CONSTATS.md](./INVENTAIRE-DES-CONSTATS.md) sont retenues, avec l'ordre en vagues de sa section 6. La vague V1 ouvre d'abord les constats que le fichier prouve seul, sans déclaration. Les déclarations A à G attendent leurs maquettes, avant les vagues V2 à V4.

## Phase 2 : les défauts de la library

En structure libre, UCM Architect remonte 1 des 13 défauts qu'un relevé à la main a trouvés dans la library de variables et de styles d'un client. La phase 2 liste les 12 autres et propose pour chacun une règle qui vaut sur tout design system. Ces règles sont nouvelles : D2 porte sur la phase 1.

Le relevé de référence et la page qui le présente restent hors du dépôt, dans `_local/p49/`, car la library appartient au client. Les exemples ci-dessous sont inventés.

### Ce qu'Architect remonte aujourd'hui hors UCM

Le kit marque les codes valables hors UCM par `structureLibre` dans `packages/kit/src/controles/codes.ts`. `CONSTATS_DE_LA_STRUCTURE_LIBRE` en garde quatre, tous du mode Composant : C24, C25, C29 et C81. Ils jugent les liaisons des calques d'un composant, pas la library.

Dans le mode Tokens, `lire-structure` (`packages/plugin-architect/src/sandbox/structure.ts`) ne rend hors UCM que C95 : un style local de texte ou d'ombre dont un champ est écrit en dur. Les contrôles de la library (C60, C82, C94 et les autres) supposent l'architecture UCM et ne tournent que dans un fichier qui la déclare.

### Couverture du relevé de référence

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

### Règles candidates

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

Plan : [PLAN-ARCHITECT-EN-STRUCTURE-LIBRE.md](https://github.com/Vassili-g/UCM-Toolkit/blob/b784ecc6/docs/notes/Recherches/Architect%20en%20structure%20libre/PLAN-ARCHITECT-EN-STRUCTURE-LIBRE.md).

## Questions au mainteneur

Phase 2 :

- Q1. Où paraissent ces constats ? Recommandé : dans l'onglet Constats du mode Tokens, à côté de C95, avec un onglet par famille de constats.
- Q2. Les codes nouveaux valent-ils aussi en structure UCM ? Recommandé : oui quand aucun code UCM ne couvre déjà le cas, sinon hors UCM seulement (C60 et C82 restent les seuls juges en UCM).
- Q3. Comment désigner les branches parallèles ? Recommandé : détection par recouvrement, avec un choix dans la Configuration pour corriger une détection fausse.
- Q4. La règle 13 lit les composants depuis le mode Tokens, ce qui allonge l'analyse. La garder dans la phase 2, ou l'ouvrir en piste à part ?
- Q5. Les fautes de frappe (règle 2) produisent du bruit sur des noms courts. Les garder avec un seuil de longueur, ou les écarter ?
