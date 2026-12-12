# Refonte de l'Exporter

Ce dossier mène la phase de conception de P49. Il propose des pistes de refonte d'UCM Exporter, du mode Tokens seul à tout le plugin. Le mainteneur choisit une piste, puis en conçoit lui-même les maquettes.

## 1. La demande

Le mainteneur veut repenser l'expérience et l'interface de l'Exporter : le parcours doit demander moins d'hésitation, et la hiérarchie de chaque écran doit se lire d'un coup d'œil. La refonte peut toucher le mode Tokens seul ou tout le plugin, et chaque proposition se justifie. L'interface n'emploie que des éléments du kit ; un élément qui manque, icône ou partie de composant, s'ajoute au kit.

Le kit désigne le kit d'interface du socle : les composants de `packages/plugin-socle/src/ui/`, ses feuilles `socle.css` et `langage.css`, et les icônes qu'ils portent. Un élément absent du kit y entre avant l'écran qui l'emploie.

Les maquettes de P47 (cases 2.2 et 2.4 de [PLAN-STYLES-EN-TOKENS.md](../Styles%20en%20tokens/PLAN-STYLES-EN-TOKENS.md)) seront reprises dans la piste choisie.

## 2. Ce qui ne change pas

Une piste de refonte change l'interface. Elle garde les comportements que le produit garantit :

- tokens.json et le contrat restent identiques à l'octet pour une même sélection ;
- la garde de P23 (case 1.17) refuse toujours un export altéré, et un mode perdu reste une question ;
- Publier reste grisé tant que le Worker de P48 n'a pas rendu son verdict, et aucune case ne fige Figma plus de 500 ms ;
- toute erreur de forge garde le téléchargement local, et le plugin ouvre une demande de fusion par artefact sans jamais fusionner ;
- le plugin reste sombre, et suit le langage visuel commun aux trois plugins (sévérités, chemins gris, termes Figma et UCM non traduits) ;
- les textes s'écrivent pour un designer qui découvre le plugin.

## 3. Méthode

La phase avance en quatre relevés, confiés à Codex, puis une synthèse :

1. L'état des lieux des écrans et des parcours : [RELEVE-ECRANS.md](./RELEVE-ECRANS.md), résumé en section 4.
2. La couverture par le kit : [RELEVE-KIT.md](./RELEVE-KIT.md), résumé en section 5.
3. Les frictions déjà relevées : [RELEVE-FRICTIONS.md](./RELEVE-FRICTIONS.md), résumé en section 6.
4. Les pratiques du marché : [RELEVE-MARCHE.md](./RELEVE-MARCHE.md), résumé en section 7.
5. Les pistes, notées sur les critères de la section 8 : section 9.

## 4. État des lieux

La galerie sombre joue 125 états : 49 du mode Tokens, 61 du mode Composant, 15 de la configuration et de la connexion du dépôt (un état peut servir deux parcours). Ces états dessinent 69 dispositions distinctes.

Chaque écran a trois bandes. La barre porte la bascule Tokens / Composant, le lien Actualiser et l'engrenage. Le corps défile. Le pied fixe porte le fichier publié, la destination et l'action.

- Mode Composant : carte résumé (nom, trois comptes, chemin du contrat), alerte de verdict, liste « Contrôles », compte rendu rangé par famille de constats, pied.
- Mode Tokens : bande « Changements depuis la dernière publication », repliée ; cartes cochables des collections, puis des libraries ; pied.
- Configuration : une page qui remplace l'écran, ouverte par l'engrenage, avec deux onglets (Général, Dépôts) et un bouton Retour.

Une publication courante coûte 1 geste dans les deux modes. Le premier usage en coûte 8, dont 6 dans la Configuration : Configuration, Dépôts, Ajouter un dépôt, adresse, jeton, Enregistrer, puis Retour et Publier.

## 5. Couverture par le kit

L'interface compte 31 familles d'éléments. Le kit en rend 15. Six autres sont composées dans l'Exporter avec des pièces du kit : la barre, l'analyse en cours, la reprise du téléchargement, la liste des collections, les changements de tokens et les champs du dépôt. Dix sont locales :

- le pied de publication ;
- la liste des dépôts et la carte de dépôt ;
- les sections du compte rendu ;
- les notes de commande et leur progression ;
- les informations et la trace d'analyse ;
- le lien Actualiser ;
- le corps de travail ;
- les liens et lignes du compte rendu ;
- le point « • » de valeur modifiée, seul glyphe local.

`packages/plugin-exporter/src/ui/styles.css` compte 767 lignes en 114 blocs. 30 blocs ont les mêmes déclarations qu'un bloc du kit, et 36 blocs portent 64 dimensions en dur. Aucune icône SVG n'est dessinée dans l'Exporter.

UCM Palettes dessine aussi, de son côté, une ligne d'état fixe (`packages/plugin-palettes/src/ui/ligneFixe.ts`) et une section « Connexion » qui résume la destination avec un bouton « Changer » (`connexion.ts`). Deux plugins résolvent donc séparément la même question : où part le travail, et dans quel état il est.

## 6. Frictions

Le relevé compte 75 frictions : 51 corrigées, 7 contournées, 17 ouvertes. Douze des ouvertes sont des questions des maquettes de P47 ; trois portent sur des signes absents du kit (F16, F48, F50). Chaque correction a traité un écran à la fois, et aucune friction relevée ne décrit la structure d'ensemble.

Les captures des dispositions et le code montrent six gênes de structure :

- G1. Trois mécanismes de navigation dans 400 px. La bascule change de mode. L'engrenage remplace l'écran par la Configuration, que Retour referme. Deux onglets divisent la Configuration. Le nom du dépôt, dans le pied, ouvre aussi la Configuration, sans forme de bouton (`PiedDePublication.ts`, ligne 83).
- G2. La destination se règle loin de la publication. Le dépôt se choisit dans l'onglet Dépôts, l'export local s'active dans l'onglet Général, et le pied affiche le résultat des deux. Au premier usage, 6 gestes sur 8 se font dans la Configuration.
- G3. En mode Tokens, la cause et l'effet ne se voient pas ensemble. Les cases sont sur les collections, et les changements qu'elles produisent sont dans une bande repliée au-dessus. Dépliée sur 52 changements, la bande repousse les collections sous la fenêtre (état `tokens-changements-depliee`).
- G4. Un même état se dit à deux ou trois endroits. En mode Composant, l'alerte « Le composant peut être publié » répète le fichier et le dépôt du pied (`composant-b-pret`). En mode Tokens, un bloquant occupe le haut du corps et le pied dit « 1 point à corriger » (`tokens-points-bloquants`). Après la publication d'un composant, l'alerte « Merge request ouverte », le pied « Publié » et le bouton grisé disent la même chose (`composant-s1`).
- G5. Le haut de l'écran Composant montre ce qui ne demande aucun geste. La carte résumé occupe environ 150 px sur 500 avant le verdict, et chaque contrôle tenu garde sa ligne.
- G6. Actualiser a la forme d'un lien souligné que le kit n'a pas (F50).

Le relevé liste aussi les décisions d'interface déjà prises. Une piste les garde, ou nomme celles qu'elle remet en question (section 9).

## 7. Pratiques du marché

Quatre motifs du relevé répondent aux gênes de la section 6 :

- La case est posée sur la liste des changements elle-même. La publication de bibliothèque de Figma, GitHub Desktop et Visual Studio Code font choisir ce qui part en regardant ce qui change ; Figma part de tout coché. Le designer connaît déjà la fenêtre de Figma.
- La destination se lit dans la fenêtre de l'envoi. Tokens Studio montre le fournisseur et la branche au moment du push ; TokensBrücke compte la sélection sur le bouton (« Push 2 of 3 collections »).
- La destination se configure une fois. Supernova et Specify règlent dépôt et branche dans un assistant, puis chaque envoi coûte un geste et affiche son dernier état près du périmètre.
- Un assistant pas à pas sert la configuration, jamais chaque envoi : aucun outil relevé ne fait traverser plusieurs étapes à chaque publication.

Figma ne fournit aucun jeu de composants pour les plugins et recommande de suivre son interface. Le kit du socle est donc la seule source de cohérence entre les trois plugins UCM.

## 8. Critères d'une piste

Chaque piste se note sur ces critères, avec le fait qui fonde la note :

| Critère | Mesure |
|---|---|
| Fluidité | gestes et écrans entre l'ouverture et la publication, pour chaque mode |
| Hiérarchie | une action principale par écran ; l'état du travail lisible sans dérouler |
| Couverture par le kit | part des éléments déjà dans le kit ; éléments à créer, avec leurs autres lecteurs (Architect, Palettes) |
| Cohérence entre plugins | formes partagées avec Architect et Palettes |
| Garanties | aucune garantie de la section 2 affaiblie |
| Coût | fichiers, tests et états de galerie touchés |
| Risque | ce qui peut rater, et l'essai court qui le tranche |

## 9. Pistes

### 9.1 Principes

Chaque principe répond à une gêne de la section 6 ou à un motif de la section 7.

1. Le corps montre ce qui part. Le pied dit si cela peut partir, où, et porte l'action. Un état se dit à un seul endroit (G4).
2. La case et le changement qu'elle produit se voient sur la même ligne (G3, publication de bibliothèque de Figma).
3. La destination se lit et se change dans le pied, là où l'on publie (G1, G2, Tokens Studio, TokensBrücke).
4. Le premier usage se fait depuis le pied, sans passer par l'engrenage (G2).
5. Une pièce que l'Exporter dessine et qu'un autre plugin peut employer entre au kit (section 5).

### 9.2 Piste A : le mode Tokens devient une revue de publication

Le mode Tokens montre la liste des changements, rangée par collection. Le titre de chaque collection porte sa case, son compte de changements et son chevron. Dépliée, une collection montre ses dossiers et ses modes cochables, puis ses lignes de changement. Une collection sans changement tient sur une ligne. Un bloquant se place sur la collection ou la ligne qu'il touche, avec la forme de sévérité commune ; le pied en donne le compte. Les libraries restent en fin de liste, décochées par défaut. Les filtres par nature restent des puces au-dessus de la liste.

```
┌──────────────────────────────────────┐
│ [Tokens|Composant]          ⟳   ⚙    │
├──────────────────────────────────────┤
│ (Tout 52)(Modifiées 4)(Nouvelles 2)… │
│ ☑ primitives        3 changements  ⌄ │
│     • espacement/cran-4     16 → 20  │
│     + rayon/moyen                 6  │
│ ☑ theme             5 changements  › │
│ ☐ brands      44 variables retirées  › │
│ ☑ layout          aucun changement   │
│ Libraries                            │
│ ☐ Fondations          non publiée  › │
├──────────────────────────────────────┤
│ 128 variables · 3 collections        │
│ → design-system-v3        [Publier]  │
└──────────────────────────────────────┘
```

Le mode Composant et la Configuration ne changent pas, sauf leurs pièces locales, qui entrent au kit pour respecter la demande.

- Gain : G3 disparaît ; G4 disparaît en mode Tokens.
- Laisse : G1, G2, G5 et le premier usage en 8 gestes.
- Décisions touchées : la bande « Changements » repliée au-dessus des cartes (P23, Q5 et Q10 de la maquette du mode Tokens) devient la vue elle-même ; le rangement par collection puis par chemin, les filtres et le compte des contrats cités restent.

### 9.3 Piste B : un squelette commun aux deux modes

Les deux modes partagent les trois mêmes zones, faites des mêmes pièces du kit.

- La barre garde la bascule des modes, partagée avec Architect. Actualiser devient un bouton à icône du kit (signe `synchroniser`). L'engrenage ouvre des Réglages réduits à l'ancien onglet Général, sans l'export local.
- Le corps montre ce qui part. En mode Tokens, c'est la piste A. En mode Composant, une ligne de sujet (signe, nom, chemin du contrat) remplace la carte résumé ; suivent seulement les constats qui demandent un geste, bloquants en tête. Les contrôles tenus se replient en une ligne, « 4 contrôles tenus », que le designer peut déplier. Le résultat d'une publication remplace le corps, avec le lien de la demande.
- Le pied du kit porte deux lignes. La première nomme la destination dans un sélecteur : les dépôts enregistrés, « Télécharger sur ce poste », « Ajouter un dépôt ». La seconde dit l'état en une phrase avec son signe de sévérité, et porte l'action.
- « Ajouter un dépôt » ouvre le formulaire dans le corps, en carte du kit ; Enregistrer rend l'écran de travail. L'onglet Dépôts disparaît, et l'export local devient une destination du sélecteur.

```
┌──────────────────────────────────────┐
│ [Tokens|Composant]          ⟳   ⚙    │
├──────────────────────────────────────┤
│ ◈ Button / Primary                   │
│   src/components/Button/…contract    │
│ ┃ ⊘ Bloquant  Variable absente du    │
│ ┃   dépôt : color/brand/500          │
│ › 4 contrôles tenus                  │
├──────────────────────────────────────┤
│ → design-system-v3 ⌄                 │
│ ⊘ 1 point à corriger      [Publier]  │
└──────────────────────────────────────┘
```

Au premier usage, le pied dit « Aucune destination » et propose « Ajouter un dépôt » et « Télécharger ». Le parcours coûte alors 5 gestes au lieu de 8 : Ajouter un dépôt, adresse, jeton, Enregistrer, Publier.

- Gain : G1 à G6.
- Décisions touchées : la carte du composant avec ses bandes de contrôles (Q1 de la maquette de l'écran Composant) se réduit à une ligne et un repli ; l'alerte de verdict disparaît quand rien ne bloque ; l'onglet Dépôts et l'interrupteur de l'export local disparaissent. Le résultat dans le corps et le pied « Publié » (Q4 de la même maquette) restent, sans l'alerte qui les répétait.

### 9.4 Pistes écartées

- Un seul écran sans modes, qui empilerait les tokens du fichier et le composant sélectionné, chacun avec son action. Les deux cartes empilées ont déjà été retirées parce qu'elles mêlaient les commandes des deux modes (F01, `bf4a24ec`). Deux actions principales contredisent le principe 1. L'analyse du composant tournerait pendant le travail sur les tokens, contre la règle de P48 qui ne fait rien tourner au repos. Architect garde sa bascule : la cohérence entre plugins se perdrait.
- Un assistant pas à pas (Choisir, Vérifier, Publier) à chaque publication. Il ajoute 2 gestes à une publication qui en coûte 1. Le marché réserve l'assistant à la configuration (section 7), et la piste B le garde pour l'ajout d'un dépôt seulement.

### 9.5 Comparaison

| Critère | Piste A | Piste B |
|---|---|---|
| Fluidité | publication courante 1 geste ; premier usage 8 ; case et effet sur la même ligne en mode Tokens | publication courante 1 geste ; premier usage 5 ; case et effet sur la même ligne en mode Tokens |
| Hiérarchie | mode Tokens seulement : une liste, l'état dans le pied | deux modes : le corps montre ce qui part, le pied dit l'état et porte l'action |
| Couverture par le kit | les 10 familles locales entrent au kit, dans leur forme actuelle hors du mode Tokens | les 10 familles locales entrent au kit, dans leur forme refondue |
| Cohérence entre plugins | formes inchangées hors du mode Tokens | pied et sélecteur de destination employables par Palettes à la place de sa ligne fixe et de sa section « Connexion » |
| Garanties | aucune touchée | aucune touchée ; l'export local devient une destination, et le repli local sur erreur de forge reste |
| Coût | `CarteTokens.ts`, `BandeDesChangements.ts`, `PiedDePublication.ts`, la part Tokens d'`index.ts` ; 49 états de galerie | les 10 composants de `src/ui/components/` et `index.ts` ; 125 états de galerie |
| Risque | voir 9.6 | ceux de A, plus la place du sélecteur de destination dans 400 px |

### 9.6 Risques et essais courts

- Un premier envoi liste toutes les variables en « nouvelles ». Une collection de plusieurs centaines de lignes repousse les autres. Essai : un état de galerie à 500 variables nouvelles, et une collection repliée au-delà d'un seuil, son compte sur le titre.
- Montrer les changements d'une collection décochée demande son contenu. Le Worker de P48 calcule aujourd'hui le contenu du choix seulement ; la bande actuelle résume une collection décochée en une ligne (« 44 variables, collection décochée »). Essai : mesurer, par la trace `[ucm:mesure-tokens]`, le temps du Worker quand il calcule toutes les collections, sur le fichier de recette. Si le seuil de 300 ms tombe, une collection décochée garde sa ligne de résumé.
- Le sélecteur de destination doit tenir dans 400 px avec un nom de dépôt long. Essai : un état de galerie avec un nom de 60 caractères, tronqué par une ellipse et entier dans la liste.

### 9.7 Ce qui entre au kit

| Pièce | Vient de | Piste | Autre lecteur possible |
|---|---|---|---|
| Liste de changements par collection, avec case sur le titre | `BandeDesChangements.ts`, `CarteTokens.ts`, `Changement.ts` du kit | A, B | Architect (`Changement`) |
| Pied de publication : destination, état, action | `PiedDePublication.ts` | A, B | Palettes (`ligneFixe.ts`) |
| Sélecteur de destination | `CarteDepot.ts`, `ListeDesDepots.ts`, pied | B | Palettes (`connexion.ts`, « Changer ») |
| Champ de formulaire : étiquette, saisie, aide, erreur | `CarteDepot.ts`, règles `.field` de `socle.css` | A, B | Palettes (`destination.ts`) |
| Section repliable avec compte | `CompteRendu.ts` | A, B | Architect (`Bande`) |
| Note de progression | `CarteCommande.ts` | A, B | Architect (`Jauge`) |
| Signes « modifié », « télécharger », « dépôt » | glyphe « • », boutons actuels | A, B | les trois plugins |

Dans la piste A, les pièces hors du mode Tokens entrent au kit dans leur forme actuelle : le mode Composant et la Configuration ne changent pas d'aspect.

### 9.8 Recommandation

La piste B, livrée en deux temps. Le premier temps fait entrer au kit le pied, le sélecteur de destination, la liste de changements et les signes, puis refond le mode Tokens : c'est la piste A, avec la destination dans le pied. Le second temps refond le mode Composant, les Réglages et le premier usage. Le premier temps apporte le gain le plus net (G3), et il tient seul si le second ne se fait pas.

## Questions au mainteneur

| Question | Options | Recommandation |
|---|---|---|
| Q1. Quelle piste ? | A ; B ; B en deux temps | B en deux temps (9.8) |
| Q2. La bascule Tokens / Composant reste-t-elle une bascule, ou devient-elle des onglets ? | garder la bascule ; onglets du kit | La garder : Architect a la même, et P23 a inscrit cette exception à la règle des onglets. |
| Q3. Les contrôles tenus du mode Composant se replient-ils en une ligne ? | une ligne repliée ; une bande par contrôle, comme aujourd'hui | Une ligne repliée : un contrôle tenu ne demande aucun geste. |
| Q4. L'export local devient-il une destination du sélecteur ? | destination ; interrupteur des Réglages, comme aujourd'hui | Une destination : le designer choisit où part le travail au même endroit. |
| Q5. Palettes adopte-t-il le pied et le sélecteur du kit ? | dans P49 ; dans une piste à part ; jamais | Dans une piste à part, après P49. |
