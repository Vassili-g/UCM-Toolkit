# Fiabilisation des constats en mode libre

Piste P58. Ce document liste les constats du mode Tokens d'Architect à corriger, à améliorer ou à créer pour une library en structure libre. Ils sont triés par criticité. Chaque entrée donne le constat, ce que le rejeu rend, la cause dans le code, la correction attendue et son test.

## Source des mesures

Le rapport que le mode Tokens télécharge ne contient aucun constat. `contenuDuRapportDeTokens` (`packages/plugin-architect/src/ui/telechargement.ts`) n'y écrit que les mesures de temps. Les chiffres viennent donc du rejeu de la case 6.1 de P46 (`_local/p46/recette-6.1/rejeu.ts`), relancé sur le code de `main` à `09ec05f5`. Le rejeu porte sur deux exports de la library du relevé de référence. L'export final compte 1908 variables et 112 styles. L'export complet compte 2917 variables, sans style, et il est le seul à publier la collection des palettes. Les repères L1 à L13 sont ceux de l'inventaire de P46 ([INVENTAIRE-DES-CONSTATS.md](../Architect%20en%20structure%20libre/INVENTAIRE-DES-CONSTATS.md)). La correspondance avec les noms du fichier client est dans `_local/p58/CORRESPONDANCE-CLIENT.md`, hors du dépôt.

Sur l'export final, avec les déclarations D, E et G posées, le mode Tokens rend 245 constats : C95 `style-en-dur` 112, C63 `nom-d-un-seul-cote` 80, C63 `alias-entre-groupes` 42, C63 `style-hors-du-jeu` 7, C63 `texte-avec-espace` 4. Aucun ne porte de correction.

Les corrections proposées ici suivent la règle D7 de P46 : une correction n'est automatique que si une règle écrite désigne un seul candidat. Une correction qui change un rendu visible arrive décochée.

## Échelle de criticité

| Niveau | Sens |
|---|---|
| Critique | La carte pousse vers une écriture fausse, ou empêche de vérifier le mode Tokens. |
| Haute | La carte est fausse, ou elle cache un vrai défaut. |
| Moyenne | La carte est juste, mais elle demande au designer un geste par variable là où une règle exacte en ferait un seul. |
| Basse | Gain de confort, ou cas rare. |

## Critique

### R1. Le rapport du mode Tokens ne contient aucun constat

- Constat : bouton « Télécharger le rapport » du mode Tokens.
- Observé : le rapport téléchargé contient `version`, `mode`, `date` et `mesures`. Il ne contient ni constat, ni déclaration, ni gardé.
- Cause : `contenuDuRapportDeTokens` reçoit seulement les mesures. Le rapport du mode Composant (`packages/plugin-architect/src/ui/analyse/rapport.ts`) écrit au contraire ses constats, ses ignorés et sa capture.
- Correction : écrire dans le rapport les constats affichés, les déclarations C, D, E et G, les exceptions gardées et l'architecture du fichier, sur le modèle de `contenuDuRapport`.
- Test : le rapport d'un mode Tokens fabriqué contient chaque constat rendu par `structure`, avec son `id`.

### R2. Les candidats d'un style en dur sont classés sur une seule valeur

- Constat : C95 `style-en-dur`, champs taille et interligne des styles de texte (L3).
- Observé : 216 champs sur 108 styles. Chaque champ reçoit 12 candidats en moyenne, et 36 au plus. La bonne variable de typographie est en tête pour 24 champs. Elle est plus bas pour 156 champs, et absente pour 36. Exemple de même forme : le style `petit/titre/titre-normal` (taille 32 px) a pour premiers candidats `espacement/lg-2` et `bouton/hauteur-petite`, avant `typo/titre/taille`.
- Cause : `candidatsDuChamp` (`packages/kit/src/controles/styles.ts`) retient toute variable de même valeur dans au moins un mode, dans l'ordre du catalogue. Le scope de la variable et le mode ne comptent pas.
- Correction : classer d'abord les variables dont le scope Figma admet le champ (`FONT_SIZE` pour la taille, `LINE_HEIGHT` pour l'interligne, `LETTER_SPACING`, `FONT_WEIGHT`, `FONT_FAMILY`), puis celles à tous les scopes, puis les autres. Aucun mot du nom n'est lu : la règle vaut pour toute convention de nommage. Ne retirer aucun candidat. R6 donne la correction exacte.
- Test : un style de taille 32 et deux variables de 32 px, l'une au scope `GAP`, l'autre au scope `FONT_SIZE`, rendent la seconde en tête, quels que soient leurs noms.

## Haute

### R3. Deux dossiers sœurs sont proposés comme une paire à comparer

- Constat : proposition de paire de la déclaration D, avant tout C63.
- Observé : sur l'export final, `pairesDeGroupesAProposer` rend 2 paires. La première compare deux variantes sœurs d'un même composant (`onglet/principal` et `onglet/secondaire`, 30 noms communs sur 30). La seconde est la vraie paire clair et sombre. L'export complet rend 4 paires, dont 3 de dossiers sœurs.
- Cause : le seuil de 5.7-S (union d'au moins 80 %, au moins 20 variables par groupe, au plus 4 frères) ne distingue pas deux variantes d'un composant de deux thèmes.
- Effet : un designer qui accepte la paire reçoit des C63 `alias-entre-groupes` et `nom-d-un-seul-cote` entre deux variantes que le design veut différentes.
- Correction : ne pas proposer une paire dont les deux groupes sont des sœurs profondes (même parent sous le premier niveau de la collection) quand une paire de premier niveau couvre déjà leurs noms. La paire reste déclarable à la main.
- Test : une collection `clair/onglet/{principal,secondaire}` et `sombre/onglet/{principal,secondaire}` rend la seule paire `clair` et `sombre`.

### R4. Les questions « mots collés » contredisent la convention du fichier et cachent des fautes

- Constat : question Nomenclature `ecriture-du-terme`, indice `mots-colles`.
- Observé : 7 questions sur le plafond de 10 (`hauteurgrande`, `largeurpetite`, `cercleactif`…). La library colle ses mots dans des centaines de noms. Les 3 autres questions sont des fautes réelles : une lettre triplée (4 noms), une lettre manquante (2 noms) et une inversion de lettres (1 nom). Une library qui aurait plus de fautes les verrait passer après les mots collés.
- Cause : `packages/kit/src/referentiel/questions.ts` (l. 601) propose de séparer tout mot reconnu comme la concaténation de deux mots, sans regarder si le fichier sépare ses mots ailleurs.
- Correction : ne poser une question « mots collés » que si le fichier sépare les mêmes mots ailleurs (par `-`, `_`, une capitale ou `/`). Ranger les fautes avant les mots collés sous le plafond.
- Test : un fichier où tous les noms collent leurs mots ne rend aucune question « mots collés ». Un fichier qui contient `hauteur-grande` et `hauteurgrande` rend la question.

### R5. Des C95 sont « à corriger » sans candidat ni geste

- Constat : C95 `style-en-dur`.
- Observé : 16 cartes. 4 couleurs d'ombre (noir à 12, 16 ou 25 % d'opacité) n'ont aucune variable de même valeur. 12 espacements des lettres à -2 % n'ont aucune variable d'espacement dans le fichier.
- Cause : `controlerLesStyles` (`packages/kit/src/controles/styles.ts`) donne le type `corriger` à tout C95, avec ou sans candidat.
- Correction : en structure libre, un C95 sans candidat devient « à vérifier » avec « Garder tel quel », comme le C30 hors UCM (5.11 de P46). Le texte de 5.11 sert de modèle : « Une valeur écrite en dur peut rester ainsi. Liez-la à une variable si elle doit suivre vos tokens. »
- Test : un style d'ombre à couleur sans variable égale rend un C95 de type `verifier`. Avec une variable égale, il reste `corriger`.

## Moyenne

### R6. Les styles en dur d'un jeu par mode ont une correction exacte

- Constat : C95 `style-en-dur`, styles de texte (L3).
- Observé : 108 styles forment 36 jeux de 3. Les trois préfixes de jeu portent exactement les noms de trois modes de la collection des tailles. Sans lire aucun nom, la règle ci-dessous désigne une seule variable pour 50 champs sur 72. Les 22 autres ont deux candidats aux mêmes valeurs dans tous les modes, par exemple la taille d'un titre et l'interligne d'un autre. L'export ne porte pas les scopes : dans Figma, un scope `FONT_SIZE` ou `LINE_HEIGHT` les sépare quand la library en pose. Script : `_local/p46/recette-6.1/regle-jeux-et-modes.py`.
- Règle : pour chaque champ, retenir les variables qui valent, dans chaque mode associé à un jeu, la valeur du style de ce jeu, puis garder celles dont le scope admet le champ (R2). Aucun mot du nom n'est lu.
- Déclaration : le designer associe chaque jeu à un mode d'une collection, dans la déclaration E. Quand les préfixes des jeux sont exactement les noms des modes d'une collection, la case « Les jeux suivent les modes de {collection} » arrive pré-cochée et le designer la confirme. Sinon, il associe chaque jeu à un mode à la main : la règle vaut pour toute convention de nommage. Sans déclaration, R2 s'applique seul.
- Correction : lier le champ des styles du jeu à la variable. La correction arrive décochée (Q10), car une fois le champ lié, le mode du cadre choisit la valeur : un style employé dans un cadre d'un autre mode change de rendu. Deux candidats rendent une question qui les liste.
- Test : trois jeux nommés autrement que les modes (`A`, `B`, `C`), associés à la main aux modes `petit`, `moyen`, `grand`, rendent une correction par champ, et une question quand deux variables de même scope ont les mêmes valeurs.

### R7. Le sombre qui cite le clair peut être repointé d'un geste

- Constat : C63 `alias-entre-groupes` (L10).
- Observé : 42 variables du groupe sombre citent le groupe clair. Pour les 42, le même chemin existe sous le groupe sombre.
- Cause : `pairesDeGroupes.ts` (l. 264) rend un constat de type `verifier` sans correction.
- Correction : proposer « Citer `sombre/…` » quand le même chemin existe dans l'autre groupe de la paire. La correction arrive décochée, car une couleur peut rester claire exprès, et le rendu change.
- Test : une variable `sombre/a` qui cite `clair/b` reçoit la correction vers `sombre/b`. Sans `sombre/b`, aucune correction.

### R8. Les noms d'un seul côté sont regroupés par dossier renommé

- Constat : C63 `nom-d-un-seul-cote` (L1).
- Observé : 80 cartes. 72 viennent de trois dossiers renommés d'un seul côté : `actif-faux` et `actif-vrai` contre `inactif` et `actif` (60 cartes), et `survol-fermable` contre `survol-action` (12 cartes). Les 8 autres forment 4 couples. Deux couples sont des renommages d'une lettre ou d'un mot. Les deux autres mettent face à face deux rôles différents (`fond` contre `texte`), par élimination.
- Cause : un constat par variable. Le lot L1 de P46 (en cours) trouve le nom proche des 12 cartes du dossier `survol-…`. D'après son propre commentaire, il n'en trouve aucun pour les 60 autres, car deux dossiers candidats ont les mêmes feuilles.
- Correction : regrouper les constats dont les feuilles ne diffèrent que par un segment de dossier, en une question par couple de dossiers. Exemple de question : « Le dossier `actif-faux` du clair correspond à quel dossier du sombre ? » La réponse renomme toutes les variables du dossier. Un couple de deux rôles différents reste sans nom proche.
- Test : deux groupes dont un dossier de 15 feuilles est renommé d'un seul côté rendent une question, pas 30 cartes.

### R9. Une valeur à espace finale est une carte par variable, avec sa correction

- Constat : C63 `texte-avec-espace` (L5).
- Observé : 4 cartes pour une seule variable de graisse qui vaut `"Bold "` dans 4 modes.
- Cause : `controlerLesEspaces` (`packages/kit/src/controles/jeuxDeStyles.ts`, l. 238) rend un constat par mode.
- Correction : un constat par variable, avec la liste des modes. Correction exacte « Retirer l'espace », cochée : le texte sans espace est le seul candidat.
- Test : une variable à espace finale dans 4 modes rend 1 constat, et Appliquer écrit la valeur sans espace dans les 4 modes.

### R10. Un style hors de son jeu reçoit la valeur des autres jeux

- Constat : C63 `style-hors-du-jeu` (L4, L6).
- Observé : 7 cartes. 1 graisse (un style « bold » lié à la graisse moyenne dans un jeu, à la graisse forte dans les deux autres). 6 espacements (0 dans le jeu `petit`, -2 % dans les deux autres).
- Cause : `controlerLesJeuxDeStyles` rend un constat de type `verifier` sans correction, même quand `autresDAccord` vaut `oui`.
- Correction : quand les autres jeux sont d'accord, proposer leur valeur ou leur variable. La correction arrive décochée, car le rendu change.
- Test : trois jeux dont un seul diffère rendent une correction vers la valeur des deux autres. Trois jeux tous différents ne rendent aucune correction.

## Basse

### R11. Le dossier de la cible porte le nom du mode

- Constat : C63 `alias-attendu` (L8), export complet.
- Observé : 100 cartes à valeur tapée. 18 ont une correction. 8 posent une question, dont 5 n'ont qu'un candidat dans le dossier de palette qui porte le nom du mode. 74 n'ont aucun candidat.
- Correction : quand la collection cible range ses palettes par dossier nommé comme les modes de la source, retenir le candidat du dossier du mode. La correction arrive décochée.
- Test : une valeur du mode `marque-b` égale à `palettes/marque-a/500` et `palettes/marque-b/500` rend la correction vers `marque-b`.
- Dépend de : lots L7 et L8 de P46 (règle à plusieurs cibles, regroupement par mode).

### R12. Un nom hors du sous-ensemble CSS reçoit un nom proposé

- Constat : liste « Noms publiés » de Nomenclature (L12).
- Observé : 7 noms contiennent `(`, `)` ou `+`.
- Correction : proposer le nom qui remplace chaque caractère hors de `[a-z0-9_-]` par `-` et fusionne les tirets (`actions-(bouton---puce)` devient `actions-bouton-puce`). La correction arrive décochée, car un renommage casse le code qui lit l'ancien nom.
- Dépend de : lot L12 de P46 (liste séparée).

### R13. Les jeux devenus identiques sont signalés

- Constat : nouveau, après R6.
- Observé : une fois liés aux variables, les 3 jeux de 36 styles portent les mêmes liaisons. Un seul jeu suffit, et le mode du cadre choisit la valeur, y compris pour un quatrième mode qui n'a pas de jeu.
- Correction : un constat « à vérifier » qui nomme le jeu à garder. Aucune suppression automatique, car les textes des fichiers consommateurs citent les styles supprimés.
- Test : trois jeux aux mêmes liaisons rendent un constat, et deux jeux dont une liaison diffère n'en rendent aucun.

### R14. Un champ de style lié à la variable d'un style homologue est signalé

- Constat : nouveau, repère L11 de l'inventaire de P46, venu de P56 le 21 décembre sur décision du mainteneur.
- Observé : l'ombre de niveau 4 lie son étalement à la variable du groupe du niveau 1, et ses autres champs aux variables du groupe du niveau 4. Le rejeu ne rend aucun constat.
- Cause : aucun contrôle ne compare le groupe d'une variable liée au groupe attendu du style. Les autres champs du style ne prouvent pas ce groupe, car un style peut réutiliser exprès le champ d'un autre style.
- Question (Q11) : quand un champ du style est lié au même chemin relatif dans un groupe voisin de celui des autres champs, le mode Tokens demande au designer quel groupe suit ce champ. La réponse vaut déclaration. Aucun nom n'est lu : seule la structure des chemins compte.
- Correction : une variable de même chemin relatif dans le groupe déclaré, de même valeur et de même scope, donne une correction ; décochée si la valeur rendue change. Sans candidat, un constat « à vérifier » avec « Garder tel quel ».
- Test : une série de quatre styles déclarés aux groupes `n1` à `n4`, dont le style `n4` lie un champ à `n1/etalement`, rend un constat et la correction vers `n4/etalement`. Sans déclaration, aucun constat.

## Constats lisibles par un designer débutant

Le mainteneur demande des constats qu'un designer comprend et corrige sans connaître UCM Architect. La maquette et les mesures contiennent des noms du fichier client, donc elles restent dans `_local/constats-clairs/`.

### Mesures sur la library de référence

| N° | Fait |
|---|---|
| L1 | Le panneau affiche 59 cartes, sur 27 800 px de haut. Un même composant a des défauts dans plusieurs cartes. |
| L2 | 196 des 284 liens d'alias corrigés changent la couleur affichée. La carte montre deux chemins, sans couleur. |
| L3 | 55 de ces liens font passer un contraste de 4,5 ou plus à moins de 3. |
| L4 | Le kit signale les pertes de contraste, jamais les gains. Il ne signale pas un texte illisible avant et après la correction. |
| L5 | 64 styles de texte sur 108 changent de taille ou d'interligne dans un frame sans mode, une fois liés. La carte ne donne pas les valeurs, et 13 cartes posent la même question. |
| L6 | 69 cases arrivent cochées. Aucune ne change l'apparence, et le plugin ne le dit pas. |
| L7 | « Vous avez choisi » revient 34 fois. Un collègue a souvent fait ce réglage. |
| L8 | 19 composants ont un constat d'alias. 8 d'entre eux ont au moins deux défauts différents. Un même composant occupe jusqu'à 5 cartes de la catégorie Alias. |

### Décisions du mainteneur

| N° | Décision |
|---|---|
| L-D1 | Une seule carte réunit les défauts d'un composant, même quand plusieurs règles le concernent. |
| L-D2 | Une correction qui rend un texte illisible devient une question, sans réponse cochée. La réponse qui garde le lien vient en premier. |
| L-D3 | Appliquer écrit seulement ce qui ne change rien à l'écran. Une réponse s'écrit par son bouton Valider. Cette décision remplace la correction décochée de la règle du plan. |
| L-D4 | Un dossier hors règle ne pose plus de question quand aucune variable de la collection visée n'a ses valeurs. Il reste visible dans la Configuration. |
| L-D5 | Après une réponse, la carte propose la même réponse aux cartes dans le même cas, avec leur liste. Une carte dont un texte devient illisible n'y figure jamais. |
| L-D6 | La carte nomme les deux couleurs comparées. Les scopes de Figma écartent une paire quand ils sont réglés. |
| L-D7 | La carte montre le texte sur son fond, avant et après, avec son contraste, marque par marque. |
| L-D8 | Les styles de texte qui ont le même défaut donnent une seule question, avec les valeurs d'un frame sans mode. |
| L-D9 | La règle du fichier s'affiche une fois par section, avec « Modifier la règle ». |

### Panneau proposé

Le mainteneur garde les catégories actuelles et refuse une carte par objet pour tous les constats. Les catégories restent Alias, Modes, Valeurs, Textes et Ombres, avec le filtre Questions.

Une carte de composant paraît quand un composant a au moins deux défauts différents dans une même catégorie. Son en-tête donne le nom et la collection. Chaque défaut est une ligne qui s'ouvre, avec le mot des cartes simples : Question, À corriger ou Correction. Les lignes gardent cet ordre et la première est ouverte. Tous les autres constats gardent une carte simple. Une carte simple qui parle d'un composant porte l'icône des composants devant son chemin.

Le rejeu du rapport dans cette forme donne 39 cartes au lieu de 59, sur 14 800 px : 34 dans Alias, dont 8 cartes de composant, 1 dans Modes, 1 dans Valeurs, 1 dans Textes et 2 dans Ombres.

Le plugin ne lit pas le mot « components ». Il demande une fois par fichier quels dossiers contiennent les composants, et propose ceux dont les sous-dossiers se retrouvent dans une autre collection. Sans réponse, le panneau garde seulement des cartes simples.

## Hors de P58

| Défaut | Porteur |
|---|---|
| L7 regroupement par mode, L8 règle à plusieurs cibles, L9 couleur transparente | P46, lots décidés |
| L1 nom proche entre dossiers renommés, L12 liste séparée | P46, lots en cours |
| L13 variable de variant hors des options | P56 |
| 74 couleurs tapées sans équivalent dans les palettes | Palettes : ajouter la couleur à la palette, puis Architect la relie par R11 |

## Décisions du mainteneur

| # | Question | Décision |
|---|---|---|
| Q1 | R6 : comment le designer affirme-t-il qu'un jeu de styles correspond à un mode ? | A. Case pré-cochée dans la déclaration E quand les noms des jeux sont ceux des modes, confirmée par le designer. La règle doit valoir pour tout design system, quelle que soit sa convention de nommage : aucun mot du nom n'est lu (R2 et R6 passent par les scopes), et l'association se fait à la main quand les noms diffèrent. |
| Q2 | R5 : un C95 sans candidat devient « à vérifier » avec « Garder tel quel », ou se tait en structure libre ? | A. « À vérifier » avec « Garder tel quel », comme le C30 hors UCM. |
| Q3 | R9 : « Retirer l'espace » arrive cochée ? | A. Cochée. |
| Q5 | Case 3.2 : une règle d'alias à plusieurs cibles a des candidats à deux étages, une variable de la collection qui cite et la variable qu'elle cite elle-même. Le moteur propose-t-il l'étage du bas, la variable qui ne cite aucune autre cible ? | A. Oui, comme correction exacte et cochée : la règle se lit dans la structure des alias, sans nom, et le rendu ne change pas. 52 questions deviennent des corrections sur le rapport du 19 décembre. |
| Q6 | Case 5.2 : départager les candidats d'un champ de style par le dossier commun au style et à la variable ? Le départage passe de 42 à 87 cartes fermées, mais il compare des noms. | B. Non en correction automatique, car Q1 interdit de lire un nom. Le dossier commun peut pré-remplir l'association de la déclaration E, que le designer confirme. |
| Q7 | Case 3.1 : un alias valable dans une partie des modes seulement (38 modes sur 104 pour un motif) se corrige-t-il pour ces modes ? | B. Non : une carte à moitié corrigée reste ouverte, et le code refuse aujourd'hui pour cette raison. La carte nomme les modes sans candidat. |
| Q8 | Un alias d'une collection vers une collection qu'elle alimente (sens inversé des couches, 3 cas) devient-il un constat ? | B. Pas dans P58 : 3 cas, aucune règle écrite ; à noter dans les pistes. |
| Q9 | Case 3.5 : l'écriture pose-t-elle un alias vers une variable d'une library distante, et remplace-t-elle un alias existant hors UCM ? | A. Oui pour les deux, avec Historique qui annule. Sans cela, 50 constats ont une correction que Appliquer saute. |
| Q10 | Maquette 5.1, Q2 : la correction de R6 arrive-t-elle cochée ? | B. Décochée, avec la phrase sur le mode du cadre : une fois lié, le champ prend la valeur du mode du cadre, et non celle du dossier du style. |
| Q11 | Maquette 5.1, Q3 : R14 se déclare-t-il dans l'onglet Library ou se demande-t-il ? | A. Une question dans le mode Tokens, seulement pour le style dont un champ sort du groupe de ses autres champs. |
| Q12 | Maquette 5.1, Q4 : le dossier de palette associé à un mode (R11) se déclare-t-il comme les jeux ? | A. Oui, par la même ligne « tel dossier suit tel mode », ajoutée à la règle d'alias et pré-remplie quand les noms sont égaux. |
| Q13 | Maquette 5.1, Q5 : les styles d'un jeu forment-ils une carte ? | A. Une carte par jeu, qui nomme ses styles. |

## Questions au mainteneur

| # | Question | Recommandation |
|---|---|---|
| Q4 | Ordre : la suite de P58 attend-elle la publication de P46 ? | A. Non : R8 est lancé, R1 suit, les autres lots passent après les lots L7, L8 et L9 de P46 quand ils touchent les mêmes fichiers. |
