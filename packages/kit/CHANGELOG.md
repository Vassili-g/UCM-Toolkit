# Journal de la prise des modules

Ce journal note chaque changement de `@ucm-kit/core/modules`, la seule porte du kit que les modules peuvent appeler. Les versions sont du plus récent au plus ancien. Un changement interne au kit n'a pas d'entrée.

Une entrée a un genre (`ajout`, `déprécié` ou `rupture`), nomme les noms touchés entre accents graves, dit le geste à faire dans un module, et se termine par « Décidé par ... ». Les règles sont dans `invariants/versionnage.md`.


## 0.22.0

### rupture

- `preparerControle` juge `margin-left` et `margin-top`, de la famille `dimension`. L'aide de la disposition écrit le token d'un `gap` négatif dans ces marges. L'exemple de la prise reçoit 2 constats de plus. `auto`, `0` et un calcul sur un token passent. Geste du développeur : relier la marge à un token, ou lancer la commande `npx ucm deroger` que donne le constat.

Décidé par le mainteneur (P59, case 1.4).

### ajout

- `preparerControle` accepte `var(--ucm-icon-color, var(--token))`, et `--ucm-<rôle>` pour un rôle que le contrat déclare. Un composant hôte pose cette variable pour changer la couleur d'une dépendance. Sans token en repli, la variable reste un `token-inconnu`. Geste dans un module : aucun.

Décidé par la conversation principale dans le plan de P57 (case 3.6).

## 0.21.73

### ajout

- `Contract` décrit le contrat 15.2. Une prop `instance-swap` reçoit le champ facultatif `defaultArgs`, les valeurs que l'instance par défaut porte dans le variant de référence, aux clés du contrat du composant `default`. Le champ est absent quand l'instance n'a aucune prop publiée. Geste dans un module : aucun, un module qui ne lit pas `defaultArgs` reste inchangé. Pour rendre le défaut d'un échange, appliquer `defaultArgs` au composant que `default` nomme.

Décidé par le mainteneur (P57, lot 1.4, question Q8).

## 0.21.44

### ajout

- Le `Constat` de la porte `controles` porte `gardable?: true` : un C88 ou un C92 dont la peinture est liée à un token peut être gardé tel quel, et le contrat publie ce token comme une couleur réelle. `EtatDeCarte` de la porte `referentiel` gagne l'état `gardee`, rendu comme une carte appliquée. Geste dans un module : aucun.

Décidé par le mainteneur (P22, geste « Garder tel quel »).

## 0.21.33

### ajout

- La porte `controles` exporte `peinturesAttenduesDeLaDependance`. Dans une instance de dépendance, un glyphe échangé dont chaque peinture liée porte la variable que le maître de la dépendance pose au même emplacement se compare à ce maître, et non au maître du nouveau glyphe : `constatsDesCouleursDInstance` ne rend plus de C88 sur cette peinture. Geste dans un module : aucun.

Décidé par le mainteneur (P22, lot 12.15).

## 0.21.31

### ajout

- `Contract` décrit le contrat 15.1. Une prop `instance-swap` ou `slot` reçoit le champ facultatif `preferredValuesOmitted`, le nombre de valeurs préférées que Figma déclare et que le contrat ne nomme pas. Un contrat 15.1 ne publie dans `preferredValues` que les entrées qui portent `name`. Geste dans un module : aucun, un module qui ne lit pas `preferredValuesOmitted` reste inchangé.

Décidé par le mainteneur (P22, lot 12.3).

## 0.21.24

### ajout

- La porte `controles` exporte `styleADesLiaisonsAJuger`. `controlerLesStyles` rend les constats `C96` des liaisons périmées après les `C95`. `Correction.cible.style` désigne le style local à relier. La correction vise l'unique variable locale de même collection, de même nom lu et de même type. Elle porte l'égalité des valeurs dans le mode par défaut. Geste dans un module : aucun.

Décidé par le mainteneur (P53, lot 1.2).

## 0.21.23

### ajout

- La porte `controles` exporte `LiaisonDeStyle`. `StyleDeTexteLu` et `EffetLu` reçoivent le champ facultatif `liaisons`, qui décrit la variable de chaque champ lié ou son absence de lecture. Geste dans un module : aucun.

Décidé par le mainteneur (P53, lot 1.1).

## 0.21.3

### ajout

- La porte `controles` exporte `controlerLesStyles` et `styleADesChampsEnDur`, et `Constat` reçoit le champ facultatif `champsDeStyle`. Le constat `C95` relève chaque champ en dur d'un style de texte ou d'ombre, avec les variables de même valeur. Le modèle de carte du référentiel reçoit l'encart `champs`, et les catégories des tokens reçoivent Textes et Ombres. Geste dans un module : aucun, un module qui ne lit pas `champsDeStyle` reste inchangé.

Décidé par le mainteneur (P47 2.5, lot 3.10).

## 0.21.2

### ajout

- La porte `controles` exporte `variablesDuComposantLibre` et `choixDeCollectionsApplicable`, et `CatalogueDeReference` reçoit le champ facultatif `collectionsDuComposant`, les noms des collections que le designer coche en structure libre. Sans ce champ, ou quand aucun nom coché ne désigne une collection lue, rien ne change. Avec lui, une collection non cochée n'a aucun token de composant, et une collection cochée dont aucun nom ne porte celui du composant en donne tous ses tokens. Geste dans un module : aucun.

Décidé par le mainteneur (P46 3.3).

## 0.21.0

### rupture

- `TOKENS_FORMAT_VERSION` passe à 4. Les styles ajoutent `typography`, `shadow` et `gradient` sous la racine réservée `styles`. Les versions 1 à 3 restent lues. Geste dans un module : mettre à jour le lecteur de valeurs avant le réexport. [CHANGELOG-FORMAT.md](../../docs/format/CHANGELOG-FORMAT.md#version-4) décrit le changement.

Décidé par le mainteneur (P47, lot 3.2).

## 0.20.6

### ajout

- La porte `controles` exporte `estUnTokenDuComposantLibre`. Architect reprend la reconnaissance des tokens du kit pour choisir la library en structure libre. Geste dans un module : aucun.

Décidé par le mainteneur dans R-2.1-1 de P46.

## 0.20.2

### ajout

- Les portes `lecteurs` et `lecteurs/navigateur` exportent `referencesNonExportees`, `causeDeLaCollection` et `gestesDesCollections`. L'Exporter réutilise la cause et le geste du kit pour une collection non exportée. Geste dans un module : aucun.

Décidé par la conversation principale dans le plan de P23 (lot 6.7).

## 0.20.0

### rupture

- `TOKENS_FORMAT_VERSION` passe à 3. Les opacités sont des fractions. Les versions 1 et 2 restent lues avec leurs pourcentages. Geste dans un module : mettre à jour le lecteur de valeurs avant le réexport. [CHANGELOG-FORMAT.md](../../docs/format/CHANGELOG-FORMAT.md#version-3) décrit le changement.

Décidé par le mainteneur (P23, lot 1.16).

## 0.19.64

### ajout

- `TokenDeDocument` accepte `$description` sur les feuilles de `tokens.json`. Les lecteurs conservent leurs résultats. Geste dans un module : aucun.

Décidé par le mainteneur (P23, lot 1.15).

## 0.19.63

### ajout

- `sectionTokensManquants` et `resumeTerminalTokensManquants` acceptent l'option `collectionsNonExportees`. `ucm check` nomme la collection non exportée d'une référence absente. Dans le mode Tokens d'UCM Exporter, cochez cette collection, puis republiez les tokens. Geste dans un module : aucun.

Décidé par le mainteneur (P23, lot 6.3).

## 0.19.43

### ajout

- La porte `protocoles` expose `empreinteDuContrat`, `SceauDeValidation`, `ecrireLeSceau`, `lireLeSceau` et `verdictDuSceau`. Architect et l'Exporter partagent le calcul et la lecture du sceau. Geste dans un module : aucun.

Décidé par le mainteneur (P34, lot 2.1).

## 0.19.3

### ajout

- Le lecteur contrôle les adresses des échantillons des variantes de pièce dans leur propre vue. Il contrôle aussi les arguments des dépendances dans les écarts de pièce. Geste dans un module : aucun.

Décidé par le mainteneur.

## 0.19.2

### ajout

- Le lecteur refuse les types mal formés des diagnostics, des états, des noms de calque et des échantillons 15.0. Il refuse aussi les sévérités autres que `warning`. Geste dans un module : aucun.
- Le lecteur refuse un arbre dont `children` est mal formé sans lever d'exception. La prop `disabled` dérivée de l'axe d'états d'une pièce ne demande aucune valeur posée. Geste dans un module : aucun.
- `ContractStructure` ne déclare plus `sizes`. Les dimensions se lisent dans la vue exacte de chaque variante. Geste dans un module : aucun.
- Les portes `lecteurs` et `lecteurs/navigateur` exportent `CHAMPS_DE_BOITE`. La prise `@ucm-kit/core/modules` ne change pas. Geste dans un module : aucun.

Décidé par le mainteneur (P22, chasse 10.4bc).

## 0.19.1

### ajout

- La prise `@ucm-kit/core/modules` ne change pas.
- Le lecteur refuse les cycles des variantes de pièces non posées, les boucles de sources entre contrats, une traçabilité Figma incomplète, les peintures de renvois mal formées, un booléen sans défaut et un modèle d'états incomplet. Geste dans un module : aucun.
- `lireLeSchema` rend une erreur de version inconnue quand le schéma demandé manque. Le message n'expose aucun chemin du disque. Geste dans un module : aucun.

Décidé par le mainteneur (P22, chasse 10.4b).

## 0.19.0

### rupture

- `verdictDeVersion` lit la 14.0 et la 15.0. Une version 13.0 rend `ancien` au lieu de `ok`, et une version 15.0 rend `ok` au lieu de `recent`. Geste dans un module : demander le réexport d'un contrat 13.0 ; un contrat 15.0 se lit désormais.
- `vueExacteDuVariant` lit un contrat 15.0 sans changer sa forme de retour. Un contrat 15.0 ne porte plus `structure.sizes` : les dimensions d'un variant se lisent dans sa vue. Geste dans un module : lire `gap`, `padding` et `radius` dans la vue de chaque variant.
- `trouverContrats` ne change pas de comportement. Son exemple de la prise lit le corpus 14.0, puisque le corpus 13.0 est retiré. Geste dans un module : aucun.

Le format du contrat passe à la 15.0 (voir CHANGELOG-FORMAT.md, `docs/format/`).

Décidé par le mainteneur (P22, lot 5.9).

## 0.18.26

### ajout

- La prise `@ucm-kit/core/modules` ne change pas.
- Le rapport de `ucm check` dit une pièce non comparée dans les limites de lecture de la ligne du composant, que le code soit conforme ou en écart, sans écart ni blocage. La section des écarts ne la répète plus. Geste dans un module : aucun.

Décidé par le mainteneur (P22, lot 7.3).

## 0.18.25

### ajout

- La prise `@ucm-kit/core/modules` ne change pas.
- `constatsDesCouleursDInstance`, `peintureDInstanceChangee` et les types `PeintureDInstance` et `PeintureEtLiaison`, de `@ucm-kit/core/controles`, jugent les couleurs qu'un composant peint dans une instance de pièce ou de dépendance, après comparaison au maître du composant placé. `LayerLu.peinturesDInstance` porte les emplacements que le relevé a lus. Geste dans un module : aucun.
- Le code `C88` entre au catalogue : une instance de pièce ou de dépendance porte une couleur que son composant ne lui donne pas, peinte à la main ou liée hors des tokens du composant hôte. Famille liaisons, type corriger, sans correction ni blocage de l'export.

Décidé par le mainteneur (P22, lot 8.3).

## 0.18.24

### ajout

- La prise `@ucm-kit/core/modules` ne change pas.
- `verdictDeLaCouleur`, `constatsDesCouleursDesPieces` et `DOSSIER_DES_COMPOSANTS_UCM`, de `@ucm-kit/core/controles`, portent le jugement des couleurs du maître d'une pièce : réelle, d'aperçu ou en anomalie. L'Exporter et Architect appellent le même verdict. Geste dans un module : aucun.
- Le code `C87` entre au catalogue : une couleur du maître d'une pièce, que chaque occurrence qui la montre ne remplace pas, reste sans token du composant hôte. Famille liaisons, type corriger, sans correction ni blocage de l'export.

Décidé par le mainteneur (P22, lot 8.2).

## 0.18.23

### ajout

- La prise `@ucm-kit/core/modules` ne change pas.
- `WrapperLu` conserve les layers complets, les modes et les descendants lus sous les instances de chaque variant de pièce. Ses liaisons aplaties restent disponibles pour les anciens lecteurs.
- `calquesDuReleve`, de `@ucm-kit/core/controles`, parcourt les layers de l'hôte puis de ses pièces. Le catalogue et la prélecture d'Architect partagent ce parcours. Geste dans un module : aucun.

Décidé par le mainteneur (P22, lot 8.1).

## 0.18.22

### ajout

- La prise `@ucm-kit/core/modules` ne change pas.
- `estUnTokenDuComposantHote`, de `@ucm-kit/core/controles`, dit si un token est du composant hôte : son chemin, relatif au dossier des composants désigné, commence par le nom de l'hôte. Sans dossier désigné, aucun token n'est du composant. L'Exporter l'appelle pour juger les couleurs d'une pièce, et Architect l'appellera pour son constat.
- `axesAtteignables`, de `@ucm-kit/core/lecteurs` et de `@ucm-kit/core/lecteurs/navigateur`, donne les axes qu'un renvoi de pièce peut faire changer : ceux que le propriétaire expose à ce slot et l'axe d'états de la pièce. La validation (point 14) et le jugement des couleurs d'une pièce lisent la même fonction. Geste dans un module : aucun.

Décidé par le mainteneur (P22, lot 5.4).

## 0.18.21

### ajout

- La prise `@ucm-kit/core/modules` ne change pas.
- `dependancesAttendues`, de `@ucm-kit/core/lecteurs`, donne les dépendances que le code doit rendre. Avec des pièces, elle compte les occurrences dans la vue effective de chaque variant de l'hôte, pièces dépliées, et garde le maximum entre variants. L'adaptateur TypeScript s'en sert pour comparer les dépendances, et pour comparer `<Pièce>Props` quand le code la déclare. Le relevé de parité gagne `piecesNonComparees` pour les autres pièces. `lireApiPublique` d'un adaptateur reçoit en quatrième paramètre les identifiants des pièces de chaque contrat : une pièce n'est jamais une dépendance du code, elle se déplie par sa déclaration. Geste dans un module : aucun.

Décidé par le mainteneur (P22, lot 7.1).

## 0.18.20

### ajout

- La prise `@ucm-kit/core/modules` ne change pas.
- `sorteDeLImbrique` distingue les dépendances, les pièces internes et les détails. Un préfixe de pièce garde sa priorité sur les règles. Les dimensions et l'exposition ne changent pas la sorte.
- Le socle retire l'élection du wrapper de dimensions. La publication reste en 14.0 et conserve les dimensions par taille des axes propres de l'hôte.
- Un axe à une seule valeur ne demande pas de règles d'usage. Une instance sans préfixe ni règles qui laisse un choix garde la perte de sa description à plat. Geste dans un module : aucun.

Décidé par le mainteneur (P22, lot 4.1).

## 0.18.18

### ajout

- La prise `@ucm-kit/core/modules` ne change pas.
- `variantesDeLaPerteRegroupee` rend les variantes dont la vue contient le `slotPath` d'une perte regroupée. La validation et le guide partagent ce parcours. Le guide cite l'adresse et la liste des variantes du propriétaire concerné.
- `avertissementsCorrigeables` remonte aussi les pertes `UCM_PIECE_SELECTION_NON_UNIQUE` et `UCM_PIECE_APPARIEMENT_AMBIGU`.
- `controlerRepository` indique les sources vers une dépendance que le graphe n'a pas pu vérifier. Cette information ne bloque pas la fusion à elle seule. La fenêtre de versions reste inchangée.
- La CLI lit les icônes des pièces et ses aides décrivent les occurrences 15.0. Geste dans un module : aucun.

Décidé par le mainteneur (P22, lot 3.4).

## 0.18.17

### ajout

- La prise `@ucm-kit/core/modules` ne change pas.
- `constatsDesContrastes` mesure les peintures au chemin déplié avec les `keyRoles` de leur entrée. Le rapport donne la clé publiée et l'adresse de la pièce. Une pièce désactivée ne se mesure pas.
- `caracteristiquesDuContrat` relève les aides dans les entrées et les renvois. Les dimensions par taille se lisent dans les vues 15.0. La table L3 classe les nouveaux identifiants hors famille, sans modifier les constats du contrôle du code.
- `lireLeSchema`, `versionDuSchema` et `valideurDeSchema` acceptent une version facultative. Sans argument, le schéma servi reste en 14.0. La version explicite 15.0 ouvre le schéma préparé.
- Les peintures de `resoudreVueDuVariant` portent `cote`, `clePubliee` et `slotPath`. Geste dans un module : aucun.

Décidé par le mainteneur (P22, lot 3.3e).

## 0.18.16

### ajout

- La prise `@ucm-kit/core/modules` ne change pas. Le constat C86 signale une liaison dont la variable vient d'une library qui n'est plus activée dans le fichier (`ancienneLibrary.ts`). Il propose de relier le layer à la seule variable active de même type et de même nom, casse ignorée et `colors` et `sizes` lus au singulier ; sinon il reste sans correction. Le catalogue porte `librariesActives` et le relevé `variable.collectionCle`. Geste dans un module : aucun.

Décidé par le mainteneur (UCM Architect, variables d'une ancienne library).

## 0.18.15

### ajout

- La prise `@ucm-kit/core/modules` ne change pas. `controlerLIntegriteUcm` (C82) ne propose plus de retirer le scope d'une variable de `primitives`, `brands` ou `utility` que nulle variable d'une autre collection ne vise : le constat reste, sans correction. Quand une variable la vise, la correction reste et le constat porte `viseePar` (le nom complet de la première variable qui la vise, par collection puis par nom) et `autresVisees` (le nombre des autres). Geste dans un module : aucun, un module qui lit `constat.correction` voit disparaître la correction des variables que rien ne vise.

Décidé par le mainteneur (UCM Architect, carte « Retirer les scopes »).

## 0.18.14

### ajout

- La prise `@ucm-kit/core/modules` ne change pas. `axesDuContrat` compte aussi, pour un contrat 15.0, les axes de modes des dépendances posées dans ses pièces, à toute profondeur, chacune une seule fois. `composesDesPieces`, qui rend les `composes` des entrées de `pieces`, est publié : le graphe des contrats et `axesDuContrat` le partagent. Un contrat antérieur à la 15.0 garde sa sortie. Geste dans un module : aucun, le moteur et le schéma servi restent en 14.0.

Décidé par le mainteneur (P22, lot 3.3d).

## 0.18.13

### ajout

- La prise `@ucm-kit/core/modules` ne change pas. `refusDesPieces` et `champsInvalidesDuContrat` refusent aussi, pour un contrat 15.0, un cycle de pièces ou un chemin déplié de plus de 12 niveaux (point 9) et un identifiant de renvoi imbriqué qui ne prolonge pas celui de son parent (point 12). `validerGrapheDesContrats` prend l'union des `composes` de l'hôte et de ses entrées de `pieces`, et refuse une source vers une dépendance dont la clé, le type ou les valeurs diffèrent du contrat de cette dépendance (point 7). `refusDuGrapheDesContrats` rend ces refus avec leur point, et liste à part les sources dont le contrat de la dépendance manque au graphe : le résultat est alors incomplet, sans refus. `refusDeLaPileDesPieces` et `PROFONDEUR_MAXIMALE_DES_PIECES` (12) rendent le refus de la pile de résolution et sa borne. `resoudreSource` cherche désormais le slot visé dans la vue de chaque variante, plus dans la seule structure de référence, et rend `propriete-absente` quand le propriétaire suivant ne publie pas la prop visée. `slotDuProprietaire`, `memeForme` et `versionAuMoins` sont publiés. Un contrat antérieur à la 15.0 et le graphe des contrats 14.0 gardent leur sortie. Geste dans un module : aucun, le moteur et le schéma servi restent en 14.0.

Décidé par le mainteneur (P22, lot 3.3c).

## 0.18.12

### ajout

- La prise `@ucm-kit/core/modules` ne change pas. `refusDesPieces` et `champsInvalidesDuContrat` refusent aussi, au point 3, les échantillons de pièces d'un contrat 15.0 (`samples[].pieces`) : un écart d'occurrence qui ne vise aucun renvoi du variant qui cite l'échantillon, un texte de propriété exposé ou qui n'est pas un texte, un texte ou une dépendance à une adresse absente de la vue du renvoi, un écart sans rien qui change. Un contrat antérieur à la 15.0 garde sa sortie. `cheminsRefusesDesEchantillonsDePieces` rend ces chemins, pour `refusDesPieces` seul. Geste dans un module : aucun, le moteur et le schéma servi restent en 14.0.

Décidé par le mainteneur (P22, lot 3.3b).

## 0.18.11

### ajout

- La prise `@ucm-kit/core/modules` ne change pas. Le kit prépare dans ses lecteurs les refus de forme d'un contrat 15.0 (pièces internes) : `refusDesPieces` rend chaque refus avec son point du §2.13, `clesRepeteesDuTexte` lit une clé répétée dans le texte avant `JSON.parse`, `slotAuChemin` rend le slot d'une adresse, et `CODE_SELECTION_NON_UNIQUE` et `CODE_APPARIEMENT_AMBIGU` de `@ucm-kit/core/format` nomment les deux pertes d'état d'une occurrence. `champsInvalidesDuContrat` refuse un contrat 15.0 selon ces points et garde sa sortie pour toute version antérieure. Le README du kit compte neuf garanties de contraste, et non sept. Geste dans un module : aucun, le moteur et le schéma servi restent en 14.0.

Décidé par le mainteneur (P22, lot 3.3a).

## 0.18.10

### ajout

- La prise `@ucm-kit/core/modules` ne change pas. Le kit prépare dans ses lecteurs la résolution unique des occurrences de pièces internes (sources, changements d'axes ou d'état, boîte du slot, fond d'une peinture), décidée par le plan P22, lot 3.2. Geste dans un module : aucun, le moteur et le schéma servi restent en 14.0.

Décidé par le mainteneur (P22, lot 3.2).

## 0.18.9

### ajout

- `Contract` décrit aussi les pièces internes, leurs occurrences, leurs propriétés exposées et leurs échantillons. Geste dans un module : aucun, le moteur et le schéma servi restent en 14.0.

Décidé par le mainteneur (P22, lot 3.1).

## 0.18.1

### ajout

- `lireConfiguration` accepte un `ucm.config.json` précédé d'un BOM (marque d'ordre des octets UTF-8), que certains éditeurs Windows écrivent. Geste dans un module : aucun.

Décidé par le mainteneur (chasse aux défauts de P27).

## 0.18.0

### rupture

- `lireConfiguration` refuse un motif `implementation` sans `{id}`. Geste dans un module : écrire `{id}` dans le motif de `ucm.config.json`, par exemple `{dir}/{id}/index.tsx`.
- `preparerControle` écrit la commande de dérogation `npx @ucm-kit/cli deroger …` au lieu de `npx ucm deroger …`. Geste dans un module : aucun, le message s'affiche tel quel.

Décidé par le mainteneur (P27, PP-104 et PP-209).

## 0.17.4

### ajout

La prise gagne `preparerControle`, qui juge le code d'un fichier de composant. Un module lui donne le fichier et le lecteur du code, et reçoit des constats complets : message, position, règle et commande de dérogation. C'est la fonction qu'`ucm check` appelle, donc l'éditeur et la CI disent la même chose.

- `preparerControle` lit `ucm.config.json`, les contrats, `tokens.json` et `.ucm/derogations.json` à chaque appel, et ne lève jamais : une panne de lecture devient une limite. Son option `texte` juge un texte non enregistré.
- `ControleDuFichier` est son résultat : la racine, le fichier, les composants, les limites et les constats.
- `Constat` est un constat ; le contenu de `faits` dépend de son `code`. `CodeDeConstat` liste les codes, et `RegleDuControle` les deux règles qu'un module affiche, `token-inconnu` et `valeur-en-dur`.
- `Limite` est ce que le contrôle n'a pas pu juger, avec `CodeDeLimite` pour ses codes.
- `LecteurDuCode` est le lecteur que `preparerControle` appelle. Ses résultats sont `UsagesDuCode`, `ChaineDuCode`, `DeclarationDuCode`, `DirectiveDuCode`, `LectureDuCode` et `FichiersDuComposant`.

Geste pour un module : importer ces noms depuis `@ucm-kit/core/modules` et le lecteur depuis `@ucm-kit/adapter-typescript/usages`, écrire une règle par valeur de `regle`, et ne jamais afficher en erreur un constat qui porte `deroge`.

Décidé par le mainteneur (Q7 A).

## 0.17.0

### ajout

La prise `@ucm-kit/core/modules` s'ouvre. Un module y trouve de quoi lire les mêmes contrats et les mêmes tokens qu'`ucm check`, avec 7 fonctions et 1 type.

- `lireConfiguration` dit où sont les contrats, les tokens et le code, d'après `ucm.config.json`.
- `trouverContrats` donne les contrats d'un dossier.
- `verdictDeVersion` dit si ce kit sait lire la version d'un contrat.
- `vueExacteDuVariant` donne ce que dit une combinaison de variantes.
- `indexerTokensDtcg` donne les tokens que le fichier de tokens contient.
- `isTokenReference` dit si une valeur est une référence de token.
- `tokenCssVariable` donne le nom CSS d'un token.
- `Contract` est la forme du contrat pour TypeScript.

Geste pour un module : importer ces noms depuis `@ucm-kit/core/modules` seulement, et épingler la version exacte du kit que la CLI du repository épingle.

Décidé par le mainteneur.
