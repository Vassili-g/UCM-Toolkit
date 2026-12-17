# Refonte de l'Exporter

Ce dossier mène la phase de conception de P49. Il propose des pistes de refonte d'UCM Exporter, du mode Tokens seul à tout le plugin. Le mainteneur choisit une piste, puis en conçoit lui-même les maquettes.

## 1. La demande

Le mainteneur veut repenser l'expérience et l'interface de l'Exporter : le parcours doit demander moins d'hésitation, et la hiérarchie de chaque écran doit se lire d'un coup d'œil. La refonte peut toucher le mode Tokens seul ou tout le plugin, et chaque proposition se justifie. L'interface n'emploie que des éléments du kit ; un élément qui manque, icône ou partie de composant, s'ajoute au kit.

Le kit désigne le kit d'interface du socle : les composants de `packages/plugin-socle/src/ui/`, ses feuilles `socle.css` et `langage.css`, et les icônes qu'ils portent. Un élément absent du kit y entre avant l'écran qui l'emploie.

Les maquettes de P47 (cases 2.2 et 2.4 de [PLAN-STYLES-EN-TOKENS.md](https://github.com/Vassili-g/UCM-Toolkit/blob/389b2592/docs/notes/Recherches/Styles%20en%20tokens/PLAN-STYLES-EN-TOKENS.md)) seront reprises dans la piste choisie.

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

1. L'état des lieux des écrans et des parcours : [RELEVE-ECRANS.md](https://github.com/Vassili-g/UCM-Toolkit/blob/84881df9/docs/notes/Recherches/Refonte%20de%20l'Exporter/RELEVE-ECRANS.md), résumé en section 4.
2. La couverture par le kit : [RELEVE-KIT.md](https://github.com/Vassili-g/UCM-Toolkit/blob/84881df9/docs/notes/Recherches/Refonte%20de%20l'Exporter/RELEVE-KIT.md), résumé en section 5.
3. Les frictions déjà relevées : [RELEVE-FRICTIONS.md](https://github.com/Vassili-g/UCM-Toolkit/blob/84881df9/docs/notes/Recherches/Refonte%20de%20l'Exporter/RELEVE-FRICTIONS.md), résumé en section 6.
4. Les pratiques du marché : [RELEVE-MARCHE.md](https://github.com/Vassili-g/UCM-Toolkit/blob/84881df9/docs/notes/Recherches/Refonte%20de%20l'Exporter/RELEVE-MARCHE.md), résumé en section 7.
5. Les pistes, notées sur les critères de la section 8 : section 9.
6. La relecture contradictoire des pistes par Codex : section 10.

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

Le relevé compte 75 frictions : 51 corrigées, 7 contournées, 17 ouvertes. Quinze des ouvertes sont des questions des maquettes de P47. F48, un signe absent du kit, reste ouverte ; F16 et F50 gardent des écarts de maquette acceptés. Chaque correction a traité un écran à la fois, et aucune friction relevée ne décrit la structure d'ensemble.

Les captures des dispositions et le code montrent six gênes. G1 et G2 tiennent à l'organisation de la navigation. G3 à G6 peuvent aussi se corriger par la disposition ou la densité d'un écran, sans changer le parcours : c'est la piste C de la section 9.

- G1. Trois mécanismes de navigation dans 400 px. La bascule change de mode. L'engrenage remplace l'écran par la Configuration, que Retour referme. Deux onglets divisent la Configuration. Le nom du dépôt, dans le pied, ouvre aussi la Configuration, sans forme de bouton (`PiedDePublication.ts`, ligne 83).
- G2. La destination se règle loin de la publication. Le dépôt se choisit dans l'onglet Dépôts, l'export local s'active dans l'onglet Général, et le pied affiche le résultat des deux. Au premier usage, 6 gestes sur 8 se font dans la Configuration.
- G3. En mode Tokens, la cause et l'effet ne se voient pas ensemble. Les cases sont sur les collections, et les changements qu'elles produisent sont dans une bande repliée au-dessus. Dépliée sur 52 changements, la bande repousse les collections sous la fenêtre (état `tokens-changements-depliee`).
- G4. Un même état se dit à deux ou trois endroits. En mode Composant, l'alerte « Le composant peut être publié » répète le fichier et le dépôt du pied (`composant-b-pret`). En mode Tokens, un bloquant occupe le haut du corps et le pied dit « 1 point à corriger » (`tokens-points-bloquants`). Après la publication d'un composant, l'alerte « Merge request ouverte », le pied « Publié » et le bouton grisé disent la même chose (`composant-s1`).
- G5. Le haut de l'écran Composant montre ce qui ne demande aucun geste. La carte résumé occupe environ 150 px sur 500 avant le verdict, et chaque contrôle tenu garde sa ligne.
- G6. Actualiser a la forme d'un lien souligné que le kit n'a pas (F50).

Le relevé liste aussi les décisions d'interface déjà prises. Une piste les garde, ou nomme celles qu'elle remet en question (section 9).

## 7. Pratiques du marché

Quatre motifs du relevé répondent aux gênes de la section 6 :

- Le choix se fait en regardant ce qui change. La publication de bibliothèque de Figma et GitHub Desktop posent la case sur la liste des changements ; Visual Studio Code ajoute chaque fichier au prochain commit par un signe +. Figma part de tout coché. Le designer connaît déjà la fenêtre de Figma.
- La destination se lit près de l'envoi. TokensBrücke liste le dépôt et la branche de chaque serveur, et compte la sélection sur le bouton (« Push 2 of 3 collections ») ; GitHub Desktop garde la branche courante dans la fenêtre du commit.
- La destination se configure une fois. Supernova et Specify règlent dépôt et branche dans un assistant ; les envois suivants partent ensuite d'un lancement, manuel ou automatique, et leur dernier état s'affiche près du périmètre.
- L'assistant pas à pas sert surtout la configuration. Locofy fait tout de même passer chaque envoi par une revue des fichiers avant le push.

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

1. Le corps dit la cause, le geste à faire et le résultat. Le pied dit en une phrase si l'action est possible, et porte l'action. Une phrase du corps qui répète le fichier ou le dépôt du pied se retire (G4).
2. Un contrôle de sélection (collection, dossier, mode) et le compte des changements qu'il emporte se voient ensemble. Les lignes de changement restent consultables, sans case : le choix ne descend pas à la variable (G3).
3. La destination se lit et se change depuis le pied, là où l'on publie (G1, G2).
4. Le premier dépôt s'ajoute depuis le pied, sans passer par l'engrenage. Télécharger reste à un geste sans dépôt (G2).
5. Chaque famille locale de l'Exporter reçoit un propriétaire dans le kit : une primitive existante, une extension, ou une pièce neuve (section 5).

Une ligne commune à toutes les pistes : les styles de P47 se rangent comme une collection, une carte par sorte (texte, ombre, dégradé), cochable par dossier. Leurs questions restent celles des maquettes de P47 (F61 à F72), à reprendre dans les maquettes de la piste choisie.

### 9.2 Piste A : le mode Tokens devient une revue de publication

Le mode Tokens montre la liste des changements, rangée par collection. Le titre de chaque collection porte sa case, son compte de changements et son chevron. Dépliée, une collection montre d'abord ses dossiers et ses modes cochables, puis au plus cinq lignes de changement, et « Voir les n autres ». Les lignes de changement n'ont pas de case.

La tête de la liste garde ce que la bande actuelle dit : la base comparée (ce poste ou la dernière publication), et l'état d'une comparaison impossible. Une collection sans changement le dit avec sa base ; une collection sans base lisible dit « comparaison indisponible ». Les alertes du fichier se placent sous la tête de la liste ; un bloquant d'une collection se place sur elle, avec la forme de sévérité commune. Les retraits d'une collection supprimée du fichier gardent leur groupe, sans case. Les libraries restent en fin de liste, décochées par défaut. Les filtres par nature restent des puces au-dessus de la liste.

```
┌──────────────────────────────────────┐
│ [Tokens|Composant]     Actualiser ⚙  │
├──────────────────────────────────────┤
│ Comparé à la dernière publication    │
│ (Tout 52)(Modifiées 4)(Nouvelles 2)… │
│ ☑ primitives        3 changements  ⌄ │
│   ☑ Texte  ☑ Fond    ☑ Clair ☑ Sombre│
│     • espacement/cran-4     16 → 20  │
│     + rayon/moyen                 6  │
│ ☑ theme             5 changements  › │
│ ☐ brands   44 variables, décochée    › │
│ ☑ layout  identique à la publication │
│ Libraries                            │
│ ☐ Fondations          non publiée  › │
├──────────────────────────────────────┤
│ 128 variables · 3 collections        │
│ design-system-v3          [Publier]  │
└──────────────────────────────────────┘
```

Une collection décochée garde le résumé que la bande affiche déjà (« 44 variables, collection décochée »). Le Worker calcule toujours le seul contenu du choix ; montrer le détail d'une collection décochée attend la mesure de la section 9.7.

- Gain : G3 disparaît ; G4 disparaît en mode Tokens.
- Laisse : G1, G2, G5 et G6, et le premier dépôt en 8 gestes.
- Décisions touchées : la bande « Changements » repliée au-dessus des cartes (P23, Q5 et Q10 de la maquette du mode Tokens) devient la vue elle-même. Le rangement par collection puis par chemin, les filtres, la base nommée (M16) et le compte des contrats cités restent.

### 9.3 Piste B : un squelette commun aux deux modes

Les deux modes partagent les trois mêmes zones, faites des mêmes pièces du kit.

- La barre garde la bascule des modes, partagée avec Architect. Actualiser devient un bouton à icône du kit (signe `synchroniser`, nom accessible « Actualiser »). L'engrenage ouvre des Réglages réduits à l'ancien onglet Général, sans l'export local.
- Le corps montre ce qui part. En mode Tokens, c'est la piste A. En mode Composant, un résumé compact du composant (signe, nom, chemin du contrat, trois comptes sur une ligne) remplace la carte résumé. Suivent les bloquants, hors des sections, puis le compte rendu rangé par famille de constats dans ses sections repliables (F51). Les contrôles tenus se replient en une ligne, « 4 contrôles tenus ». L'alerte « Le composant peut être publié » disparaît.
- Le résultat d'une publication remplace le compte rendu, sous le résumé du composant qui reste en place. Chaque mode garde ses filtres, ses replis et son défilement quand le designer passe à l'autre.
- Le pied du kit porte deux lignes. La première nomme la destination dans un sélecteur : les dépôts enregistrés, « Télécharger sur ce poste », « Ajouter un dépôt », « Gérer les dépôts ». La seconde dit l'état en une phrase avec son signe de sévérité, et porte l'action. Le sélecteur est grisé pendant un envoi.
- « Ajouter un dépôt » et « Gérer les dépôts » ouvrent la liste des dépôts dans le corps, en cartes du kit : adresse, branche, jeton, suppression confirmée, récupération d'une liste illisible. Enregistrer attend le test de connexion. Réussi, il rend l'écran de travail ; refusé, la carte reste ouverte avec son erreur.
- L'export local devient la destination « Télécharger sur ce poste ». Le dernier dépôt actif reste mémorisé, et chaque destination garde son choix de tokens, comme aujourd'hui (SPEC, partie 3).

```
┌──────────────────────────────────────┐
│ [Tokens|Composant]          ⟳   ⚙    │
├──────────────────────────────────────┤
│ ◈ Button / Primary                   │
│   24 variants · 12 tokens · 1 pièce  │
│   src/components/Button/…contract    │
│ ┃ ⊘ Bloquant  Variable absente du    │
│ ┃   dépôt : color/brand/500          │
│ › À vérifier (2)                     │
│ › 4 contrôles tenus                  │
├──────────────────────────────────────┤
│ → design-system-v3 ⌄                 │
│ ⊘ 1 point à corriger      [Publier]  │
└──────────────────────────────────────┘
```

Sans dépôt, le pied dit « Aucun dépôt » et montre deux boutons, « Télécharger » et « Ajouter un dépôt ». Un premier téléchargement coûte 1 geste, comme aujourd'hui. Un premier dépôt, connexion réussie, coûte 5 gestes au lieu de 8 : Ajouter un dépôt, adresse, jeton, Enregistrer, Publier. Ces comptes excluent la création du jeton chez la forge et l'attente du test.

- Gain : G1 à G6.
- Décisions touchées : la carte du composant et ses bandes de contrôles (Q1 de la maquette de l'écran Composant) deviennent un résumé compact et un repli ; l'onglet Dépôts et l'interrupteur de l'export local disparaissent. Le résultat dans le corps et le pied « Publié » (Q4 de la même maquette) restent, sans l'alerte qui les répétait.

### 9.4 Piste C : corriger les dispositions, garder le parcours

La relecture de la section 10 a proposé cette piste. Elle garde les deux modes, les deux onglets de la Configuration et le pied actuel.

- En mode Tokens, chaque collection reçoit le compte de ses changements près de sa case. Ce compte ouvre sa revue, bornée à cinq lignes. La bande garde sa tête et sa base nommée.
- Le nom du dépôt, dans le pied, prend la forme d'un bouton et ouvre directement l'onglet Dépôts.
- Actualiser emploie la variante texte du bouton du kit.
- En mode Composant, la carte résumé prend une variante compacte qui garde les trois comptes ; les contrôles tenus se replient ; le compte rendu garde ses familles.
- Les phrases qui répètent le fichier ou le dépôt du pied se retirent.

Un premier dépôt coûte 7 gestes : le dépôt du pied, Ajouter un dépôt, adresse, jeton, Enregistrer, Retour, Publier.

- Gain : G3 à G6, et G1 en partie (le pied ouvre directement les dépôts).
- Laisse : les trois mécanismes de navigation (G1), l'export local dans Général et la destination réglée hors du pied (G2).
- Décisions touchées : aucune.

### 9.5 Pistes écartées

- Un seul écran sans modes, qui empilerait les tokens du fichier et le composant sélectionné, chacun avec son action. Les deux cartes empilées ont déjà été retirées parce qu'elles mêlaient les commandes des deux modes (F01, `c5f670d8`), et deux actions principales contredisent le principe 1. Architect garde sa bascule : la cohérence entre plugins se perdrait.
- Un assistant pas à pas (Choisir, Vérifier, Publier) à chaque publication. Il ajoute 2 gestes à une publication qui en coûte 1. La revue que l'assistant apporterait est déjà la vue de la piste A.

### 9.6 Comparaison

Les trois pistes partagent un coût : la demande impose que les 10 familles locales reçoivent un propriétaire dans le kit (section 9.8). Le tableau compare ce qui s'y ajoute.

| Critère | Piste A | Piste B | Piste C |
|---|---|---|---|
| Fluidité | publication courante 1 geste ; premier dépôt 8 ; contrôle et compte ensemble en mode Tokens | publication courante 1 geste ; premier dépôt 5 ; idem A en mode Tokens | publication courante 1 geste ; premier dépôt 7 ; compte près de chaque case |
| Hiérarchie | mode Tokens seulement : une liste, l'état dans le pied | deux modes : le corps montre ce qui part, le pied dit l'état et porte l'action | les deux modes gagnent en densité ; la bande reste au-dessus des cartes |
| Couverture par le kit | 10 familles, dans leur forme actuelle hors du mode Tokens | 10 familles, refondues ; plus sélecteur de destination, pied à deux lignes, résumé compact, bouton à icône | 10 familles, dans leur forme actuelle ; plus résumé compact |
| Cohérence entre plugins | formes inchangées hors du mode Tokens | pied et sélecteur à confirmer comme besoins de Palettes (9.8) | formes inchangées |
| Garanties | à vérifier par 9.7 | à vérifier par 9.7, avec les transitions de destination | à vérifier par 9.7 |
| Coût du parcours | `CarteTokens.ts`, `BandeDesChangements.ts`, la part Tokens d'`index.ts` ; 49 états du mode Tokens | les 10 composants de `src/ui/components/` et `index.ts` ; 125 états | `CarteTokens.ts`, `BandeDesChangements.ts`, `VueComposant.ts`, `Barre.ts`, `index.ts` ; états non comptés |
| Risque | premier envoi et gros fichier (9.7) | ceux de A, plus le sélecteur dans 380 à 400 px et ses transitions | un compte pris pour le nombre de variables exportées ; une revue prise pour une case |

### 9.7 Essais et vérifications

Ces essais tranchent les risques avant les maquettes ou pendant leur conception :

- Un premier envoi de 1 001 variables réparties en plusieurs collections, dans la galerie. Mesurer séparément le temps du Worker, le temps du rendu et les gels du fil de Figma, et compter les gestes jusqu'au dernier mode de la dernière collection.
- Le détail d'une collection décochée : mesurer ce que coûte son contenu dans le Worker avant de le montrer. À défaut, elle garde sa ligne de résumé.
- Le sélecteur de destination à 380 et 400 px, avec un dépôt GitLab en sous-groupes et une branche longue : ellipse, texte entier dans la liste, nom accessible, retour du focus après le formulaire, sélecteur grisé pendant un envoi.

Chaque piste se vérifie ensuite sur les garanties de la section 2 :

- pour un même choix, tokens.json et le contrat restent identiques à l'octet avant et après la refonte, et la garde refuse les mêmes modes perdus ;
- changer le choix, puis la destination, pendant le calcul : Publier attend le contenu de la génération affichée ;
- un jeton refusé sur GitHub puis sur GitLab : la cause, la réponse brute repliée et le téléchargement de secours restent, sans changer de destination ;
- changer de mode pendant un envoi : l'envoi garde sa destination et son résultat.

### 9.8 Ce qui entre au kit

Chaque famille locale reçoit un propriétaire. L'autre lecteur reste une hypothèse tant que son écran ne l'a pas demandé.

| Famille locale | Propriétaire dans le kit | Pistes | Autre lecteur à confirmer |
|---|---|---|---|
| Pied de publication | pièce neuve : fichier, destination, état, action ; deux lignes dans B | A, B, C | Palettes (`ligneFixe.ts`, qui garde 24 px et le focus) |
| Liste et carte des dépôts | pièce neuve de formulaire, faite de champs et de boutons du kit | A, B, C | aucun |
| Champs du dépôt | pièce neuve « champ » : étiquette, saisie, aide, erreur | A, B, C | Palettes (`destination.ts`) |
| Sections du compte rendu | extension de `Bande` : compte et repli ; le rangement par famille reste dans l'Exporter | A, B, C | Architect (`Bande`) |
| Notes de commande | extension de `Jauge` : texte, compte, temps restant | A, B, C | Architect (`Jauge`) |
| Informations et trace | extension de `DetailReplie` : liste de valeurs et copie par `PressePapiers` | A, B, C | aucun |
| Lien Actualiser | variante texte de `Button` (A, C) ; variante à icône de `Button` (B) | A, B, C | les trois plugins |
| Corps de travail | règle de mise en page de `socle.css` | A, B, C | les trois plugins |
| Liens et lignes du compte rendu | lien externe et `Mention` du kit | A, B, C | Architect |
| Point « • » de valeur modifiée | signe « modifié » dans `SIGNES` | A, B, C | Architect (`Changement`) |
| Résumé du composant | variante compacte de `CarteResume` | B, C | Architect |
| Sélecteur de destination | pièce neuve de choix, sans vocabulaire de forge | B | Palettes (`connexion.ts`, deux sorties et leurs « Changer ») |
| Liste de changements par collection | extension de `Changement` et de `CarteCochable` | A, B | aucun |

### 9.9 Recommandation

La piste B, dont le premier temps refond le mode Tokens (la piste A) et fait entrer au kit les familles locales, avec le pied actuel. Le second temps porte toute la destination d'un coup : sélecteur, export local, gestion des dépôts et leurs erreurs, puis le mode Composant et les Réglages. Le premier temps apporte le gain sur G3 et tient seul si le second ne se fait pas.

La piste C est l'option sobre. Elle corrige G3 à G6 sans toucher au parcours, mais elle garde les trois mécanismes de navigation et la destination réglée hors du pied. La demande vise une refonte de l'expérience, et G1 et G2 tiennent à la structure : la piste B les traite, la piste C non. Les essais de 9.7 peuvent changer cette recommandation : si le premier envoi de 1 001 variables noie la liste de la piste A, la piste C garde la bande et ses cartes.

## 10. Relecture contradictoire

Codex a relu les sections 4 à 9 contre les relevés, le code et les captures : [RELECTURE-DES-PISTES.md](https://github.com/Vassili-g/UCM-Toolkit/blob/84881df9/docs/notes/Recherches/Refonte%20de%20l'Exporter/RELECTURE-DES-PISTES.md). Ses 26 constats (4 faux, 10 fragiles, 12 manques) sont intégrés ci-dessus.

- Les quatre faits faux sont corrigés : l'état de F16 et F50, le signe + de Visual Studio Code, le geste d'envoi de Specify et de Supernova, la revue de Locofy avant le push.
- Les gênes G3 à G6 sont rattachées à une correction possible sans refonte, qui est devenue la piste C.
- La piste A garde la base comparée, la comparaison indisponible, les retraits sans collection et les alertes du fichier ; les lignes de changement n'ont pas de case.
- La piste B gère les dépôts existants, garde le dépôt mémorisé pendant l'export local, attend le test de connexion, garde les familles du compte rendu et le résumé du composant.
- La table du kit donne un propriétaire à chaque famille locale, et l'autre lecteur reste une hypothèse.
- Le premier temps de B ne porte plus le sélecteur : toute la destination passe dans le second temps.

## 11. Proposition retenue

Le mainteneur a relu les maquettes des trois pistes ([MAQUETTE-PISTES.html](./Maquettes/MAQUETTE-PISTES.html)), puis trois versions d'une proposition révisée et sa revue par un agent Opus ([MAQUETTE-PROPOSITION.html](./Maquettes/MAQUETTE-PROPOSITION.html), commit `67955685`). Il a validé toutes les propositions retenues de cette page. Elles remplacent les pistes A, B et C : la structure de C, la destination de B dans un pied renforcé, le mode Composant inchangé.

- Le plugin s'ouvre à 520 px, sa largeur minimale. À cette largeur, le diff du kit garde ses deux colonnes.
- La barre garde la bascule. Actualiser et Réglages sont le même bouton à icône du socle, celui de l'engrenage ; Architect l'adopte pour son Actualiser.
- Le mode Tokens sépare le choix et la revue. La bande d'aujourd'hui ouvre une feuille du kit, collée en haut, de hauteur fixe, avec ses filtres et un tableau à trois colonnes (Nom, Publié, Après la publication) sur la forme de Nomenclature : rouge barré pour ce qui part, vert pour ce qui arrive, signe de type en tête de ligne.
- Les cartes se rangent en deux groupes sans case, « Variables » (collections puis library) et « Styles » (Textes, Ombres, Dégradés, livrés par P47). Chaque carte porte un signe gris de sa sorte et son compte de changements, tu quand il vaut zéro.
- Un bloquant vit dans sa collection. La dépendance d'un style à une collection décochée ne se montre que si elle change le style.
- Le pied renforcé porte la destination, l'état et l'action. L'état prend la forme de la ligne fixe de Palettes, rouge quand un point bloque, vert après publication, sans bouton grisé. La destination ouvre un tiroir qui recouvre le corps sans le déplacer : dépôts et « Télécharger sur ce poste » en options à contour, ajout et gestion des dépôts. Sans dépôt, il s'ouvre sur le formulaire.
- Les Réglages n'ont plus d'onglets ni d'export local.

La table de la maquette donne les 27 décisions et leur raison. Elle répond aux questions Q1 à Q6 ci-dessous. Le plan des lots est l'étape 4 du [plan](https://github.com/Vassili-g/UCM-Toolkit/blob/84881df9/docs/notes/Recherches/Refonte%20de%20l'Exporter/PLAN-REFONTE-DE-L'EXPORTER.md).

## Questions au mainteneur

Réponses : section 11.

| Question | Options | Recommandation |
|---|---|---|
| Q1. Quelle piste ? | A ; B en deux temps ; C | B en deux temps (9.9), sous réserve des essais de 9.7. |
| Q2. La bascule Tokens / Composant reste-t-elle une bascule, ou devient-elle des onglets ? | garder la bascule ; onglets du kit | La garder : Architect a la même, et P23 a inscrit cette exception à la règle des onglets. |
| Q3. Les contrôles tenus du mode Composant se replient-ils en une ligne ? | une ligne repliée ; une bande par contrôle, comme aujourd'hui | Une ligne repliée : un contrôle tenu ne demande aucun geste. |
| Q4. Dans la piste B, l'export local devient-il une destination du sélecteur ? | destination ; interrupteur des Réglages, comme aujourd'hui | Une destination, avec le dernier dépôt mémorisé et le choix de tokens propre à chaque destination. |
| Q5. Palettes adopte-t-il le pied et le sélecteur du kit ? | dans P49 ; dans une piste à part ; jamais | Dans une piste à part, après P49, si ses écrans en confirment le besoin. |
| Q6. Les maquettes de la piste choisie montrent-elles les styles de P47 ? | oui ; après la refonte | Oui : les styles sans dossier, les blocages et le compte par style changent la liste et ses filtres. |
