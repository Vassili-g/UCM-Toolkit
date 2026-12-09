# Sceau de validation

P34 fait poser par UCM Architect un sceau daté sur un composant qui passe tous ses contrôles. UCM Exporter relit le sceau avant de publier et refuse un composant dont l'empreinte a changé depuis la validation. Le sceau remplace, dans le pied du mode Composant de P23 (case 4.4 de [PLAN-MODE-TOKENS.md](../Plugin%20Exporter/PLAN-MODE-TOKENS.md)), les contrôles que P33 retire de l'Exporter (case 4.3).

## Questions de recherche

1. Que couvre l'empreinte : variantes, calques, liaisons, propriétés, descriptions ? Une retouche sans effet sur le contrat, comme déplacer le composant sur la page, doit-elle invalider le sceau ?
2. Le sceau d'un composant de library survit-il à la publication et à l'import dans un autre fichier ?

## Décisions déjà prises

Elles viennent de la [recherche de P33](https://github.com/Vassili-g/UCM-Toolkit/blob/2606aab4/docs/notes/Recherches/Exporter%20sans%20controles/RECHERCHE-EXPORTER-SANS-CONTROLES.md#décisions-du-mainteneur).

- Le sceau ne se pose pas tant qu'un point « à vérifier » reste ouvert. Le designer écarte un tel point avec Ignorer, et le sceau se pose ensuite.
- Un point ignoré reste dans `meta.diagnostics` du contrat.
- Dans un fichier en structure libre, l'Exporter n'exige pas de sceau et ne bloque rien.
- L'Exporter lit le sceau et n'écrit rien dans le document.

## Réponses aux questions de recherche

L'union du contrat publié et des entrées des contrôles d'Architect couvre les deux périmètres, sous réserve de normaliser les coordonnées et d'inclure le contexte des contrôles (sources S1 à S7 ci-dessous, proposition Q1).

La lecture d'un composant distant est documentée, mais la transmission de ses données partagées à travers la publication et l'import ne l'est pas dans les pages consultées (sources F1 à F4 ci-dessous).
La survie du sceau reste donc à relever dans Figma.

## Sources du dépôt

Les numéros désignent les lignes du dépôt examiné.

| Source | Chemin et ligne | Fait relevé |
|---|---|---|
| S1 | `packages/plugin-socle/src/composant/contract/exportComponent.ts:184`, `:254` | La sélection passe par `handleExportComponent`, puis par `calculerLAnalyse` et la publication. |
| S2 | `packages/plugin-socle/src/composant/contract/publication.ts:24`, `:57` | Les métadonnées portent la date, le fichier et le nœud. La publication appelle `assemblerEn15`, puis sérialise. |
| S3 | `packages/plugin-socle/src/composant/contract/assemblageDesPieces.ts:240`, `:282`, `:397` | L'assemblage range les variantes, propriétés, états, structures, pièces et échantillons. |
| S4 | `packages/plugin-socle/src/composant/contract/exportableNodes.ts:23`, `:36`, `:223` | Le parcours élague les sous-arbres masqués sans pilote de visibilité. |
| S5 | `packages/plugin-architect/src/releveDuComposant.ts:204`, `:779`, `:1115`, `:1251` | Le relevé porte les coordonnées absolues, noms, parents, peintures, liaisons, variantes, pièces et lectures manquées. |
| S6 | `packages/plugin-architect/src/sandbox/analyse.ts:333`, `:1738`, `:2504` | Huit familles de contrôles lisent le relevé et le catalogue. Le moteur tourne sans publication. Le jugement ajoute le niveau d'accessibilité, l'hôte et les règles. |
| S7 | `packages/plugin-architect/src/releveDuComposant.ts:29`, `:40`, `:43` | Le lecteur dépend du kit, du socle et des lecteurs locaux des consommateurs, surcharges et peintures d'instances. |
| S8 | `packages/plugin-architect/src/sandbox/analyse.ts:2513`, `:2526`, `:2550` | La projection sépare les ignorés. Le statut final tient compte des lectures refusées et des analyses partielles. |
| S9 | `packages/plugin-architect/src/ecriture/ignores.ts:35`, `:61`, `:85` | La racine porte les clés ignorées. Écarter une proposition conserve le constat. Une limite ne s'ignore pas. |
| S10 | `packages/plugin-architect/src/sandbox/ignores.ts:34`, `:48`, `:53` | Ignorer exige une analyse finalisée non périmée, écrit les clés et envoie leur nouvel état. |
| S11 | `packages/plugin-architect/src/sandbox/corrections.ts:230`, `:236` | Une correction écrite périme l'analyse. |
| S12 | `packages/plugin-architect/src/constatsDuMoteur.ts:48`, `:10` | La table traduit les points du moteur. Un point inconnu devient C42 de type `verifier`. |
| S13 | `packages/kit/src/referentiel/produits.ts:11`, `:13`, `:29`, `:33` | `ucm_architect` porte les clés d'Architect et la déclaration `architecture`. Le lecteur distingue cinq états. |
| S14 | `packages/plugin-architect/src/sandbox/commun.ts:99`, `packages/plugin-architect/src/sandbox/analyse.ts:2361` | Architect relit la déclaration. Une déclaration illisible ou future entraîne une analyse UCM avec lecture refusée. |
| S15 | `packages/plugin-architect/src/ecriture/cleDuFichier.ts:24`, `packages/plugin-architect/src/ecriture/configuration.ts:28` | Les écritures partagées existantes évitent de réécrire une valeur identique. |
| S16 | `packages/plugin-exporter/src/code.ts:740`, `:780`, `:937`, `:943`, `:1401` | L'analyse du contrat et la publication sont deux demandes. La publication reprend une analyse gardée. |
| S17 | `packages/plugin-exporter/src/prevol.ts:73` | Les avertissements ne constituent pas aujourd'hui un refus de publication. |
| S18 | `packages/plugin-socle/src/composant/contract/extractSlotTokens.ts:88`, `:136`, `:707` | Le contrat ne publie pas les peintures libres. Une liaison de couleur changée peut se publier. |
| S19 | `packages/plugin-socle/src/composant/contract/extractLayout.ts:457`, `packages/plugin-socle/src/composant/contract/slotNames.ts:66` | Le nom d'un calque peut devenir un nom de slot ou `figmaLayer`. |
| S20 | `packages/plugin-socle/src/composant/analyse/resultat.ts:944` | Les descriptions des règles alimentent les propriétés et les booléens du contrat. |
| S21 | `packages/plugin-socle/src/composant/contract/budget.ts:19`, `packages/plugin-architect/src/releveDuComposant.ts:1046` | Le budget par défaut vaut 2 000 layers. Le relevé sous les instances exclut les dépendances documentées. |

## Comparaison des empreintes

Les options ci-dessous sont des projections proposées, pas des fonctions déjà présentes.
Le coût mesuré est le nombre de lectures et d'étapes à ajouter au flux existant, sans mesure de durée dans Figma.

| Option | Contenu proposé | Coût dans l'Exporter | Coût dans Architect |
|---|---|---|---|
| A, contrat | Tous les champs publiés, pièces et échantillons compris. Retirer `meta`, conserver la version du format comme entrée séparée. | Aucun second parcours du composant. Ajouter la projection canonique et le hachage du contrat déjà assemblé (S1, S2). | Ajouter un assemblage du contrat après le moteur, actuellement appelé sans publication dans l'analyse d'Architect (S2, S6). |
| B, contrôles | Le relevé des variantes et des pièces, les peintures libres, les liaisons et les propriétés, avec les entrées externes réellement lues par les contrôles (S5, S6). | Ajouter un relevé d'Architect et la lecture du contexte. Le moteur du contrat reste nécessaire à l'export (S1, S5). | Réutiliser le relevé et le contexte déjà acquis. Ajouter leur projection canonique et leur hachage (S5, S6). |
| C, union | Réunir A et B dans une entrée canonique dont chaque partie est nommée. | Ajouter B au flux existant, puis hacher A et B. Un second calcul du contrat n'est pas nécessaire (S1, S2, S5). | Ajouter l'assemblage de A au relevé déjà disponible pour B (S2, S6). |

Le relevé seul ne couvre pas tous les contrôles d'Architect.
Les huit familles de contrôles ont toutes le catalogue parmi leurs entrées, et l'accessibilité lit aussi le niveau choisi (S6).
Les règles et le contexte d'hôte interviennent dans le jugement final (S6).
B doit donc soit inclure ces entrées, soit annoncer une garantie limitée au composant (Q2).
Le relevé ne remplace pas A, qui porte notamment les descriptions issues des règles et les échantillons assemblés après l'analyse (S3, S20).

### Effet des retouches

Le tableau décrit une retouche isolée, sans changement des ressources ni des règles associées.
« Invalide » signifie que l'entrée du hachage change, hors collision.

| Retouche | A | B | C | Preuve ou limite |
|---|---|---|---|---|
| Déplacer tout le composant sur la même page | Conserve si le contrat reste identique. | Invalide avec le relevé brut. Conserve après normalisation de la translation globale. | Suit B. | Les coordonnées du relevé sont absolues (S5). La normalisation est à écrire. |
| Renommer la page | Conserve si les règles retrouvées restent identiques. | Conserve avec une projection limitée au relevé et au contexte de jugement. | Conserve dans les mêmes conditions. | Le relevé ne porte pas le nom de page (S5). Les métadonnées de A sont exclues (S2). |
| Modifier une couleur d'un calque masqué non piloté | Conserve si ce sous-arbre reste élagué. | Invalide si le calque appartient au parcours du relevé. | Invalide dans ce même périmètre. | A élague le sous-arbre, le relevé lit les layers puis leur visibilité et leurs peintures (S4, S5). |
| Changer un nom de calque | Invalide si le nom participe au contrat. Conserve s'il est élagué. | Invalide si le layer est relevé. | Invalide si A ou B le lit. | Un nom de calque peut modifier un slot. Un nom n'est donc pas toujours une retouche sans effet (S4, S5, S19). |
| Changer une couleur peinte | Peut conserver pour une peinture libre, ou pour la valeur d'un token dont la référence reste identique. | Invalide si la peinture ou la ressource modifiée est incluse. | Invalide dans ce même périmètre. | A publie les références, pas toutes les peintures libres (S18). B lit les peintures (S5). |
| Changer une liaison | Invalide si la référence publiée change. | Invalide si la liaison relevée change. | Invalide si l'un des deux la lit. | S5, S18. Une liaison située hors des deux parcours reste hors garantie. |
| Ajouter ou retirer une variante | Invalide si la matrice publiée change. | Invalide car la liste relevée change. | Invalide. | S3, S5. Le sceau proposé porte sur tout le propriétaire (Q3). |
| Modifier une description des règles publiée | Invalide. | Invalide seulement si B inclut les règles. | Invalide par A. | S20. La description native Figma qui n'entre dans aucune entrée reste hors garantie. |

Une peinture sous une dépendance documentée n'est pas toujours un layer du relevé de l'hôte (S21).
La garantie doit nommer ces frontières, plutôt que promettre toute modification de tout descendant (Q1).

### Code partagé et version

Proposition technique, pour les trois options, placer la canonicalisation et le hachage purs dans `packages/kit/`.
La fiche P34 prévoit déjà une empreinte partagée dans ce paquet (`docs/notes/Recherches/Evolutions globales/pistes.json`, entrée P34, champ `resume`).
Placer l'acquisition Figma et l'assemblage dans `packages/plugin-socle/`, qui porte déjà le moteur commun (S1, S2).
B et C demandent d'y déplacer le lecteur du relevé et ses dépendances locales avant que les deux plugins puissent employer le même code (S7).
Importer le lecteur depuis l'autre plugin ne fournit pas cette séparation.

Proposition technique, trier les clés des objets et les ensembles d'identifiants, mais conserver l'ordre des enfants et des peintures.
Exclure les mesures de durée, les compteurs d'avancement et le sceau lui-même de l'entrée.
Pour B et C, exprimer les positions par rapport à l'origine du propriétaire, sans retirer les déplacements internes utiles aux contrôles (S5, Q1).
Refuser une empreinte complète quand une lecture manque, au lieu de hacher une valeur de repli comme un résultat acquis (S8, S21).
Le tri et le hachage ajoutent un travail proportionnel au volume sérialisé, avec un coût de tri pour les objets et ensembles.
Le partage des mémoires de ressources réduit les lectures communes, sans supprimer les lectures propres au relevé (S7).

Proposition technique, distinguer la version de l'enveloppe, la version de la projection et la version de la validation.
Une modification du format peut changer A, et une modification du relevé peut changer B, sur le même document (S3, S5).
Une nouvelle règle d'Architect peut changer le verdict sans changer les données (S6).
Comparer seulement le condensat ne détecterait pas cette dernière situation.
Q5 porte le comportement de l'Exporter quand ces versions diffèrent.

## Forme et lieu du sceau

Proposition Q3, porter un sceau sur le `COMPONENT_SET`, ou sur le `COMPONENT` autonome.
La liste complète des variantes entre dans l'empreinte (S3, S5).
Ajouter ou retirer une variante laisse donc un sceau présent mais périmé, sans imposer une écriture de l'Exporter.
Retirer la dernière variante ne doit pas produire un nouveau sceau, puisque le moteur traduit l'absence de variante en point bloquant (S12).
Un sceau par variante demanderait en plus une preuve sur la matrice du jeu (S3).

Proposition technique, utiliser l'espace `ucm_architect` et une nouvelle clé `sceau-validation`.
L'espace et les autres clés sont déjà centralisés dans le référentiel (S13).
La forme du nouveau protocole serait définie dans `packages/kit/src/protocoles/`, conformément à l'en-tête de `packages/kit/src/referentiel/produits.ts:4`.

| Champ proposé | Contenu |
|---|---|
| `version` | Version de l'enveloppe JSON. |
| `empreinteVersion` | Version de la projection canonique et de son algorithme, proposé en SHA-256. |
| `moteurVersion` | Version des règles de validation, distincte de la version commerciale du plugin. |
| `date` | Date UTC ISO de la validation inscrite dans le sceau. |
| `empreinte` | Condensat hexadécimal de 64 caractères. |
| `ignores` | Identifiants triés des constats ignorés dans cette validation (Q4). |

La sérialisation d'un exemple avec les trois versions à `1`, une date ISO de 24 caractères et aucun ignoré donne 180 octets UTF-8.
L'espace et la clé proposés ajoutent 29 octets.
Ces deux mesures proviennent de `Buffer.byteLength(JSON.stringify(exemple), 'utf8')` et `Buffer.byteLength('ucm_architectsceau-validation', 'utf8')`, exécutés pour cette recherche.
Avec les ignorés, ajouter la taille JSON de leurs identifiants échappés et des séparateurs.
La limite Figma est de 100 kB pour l'entrée entière (F1).
Proposition technique, mesurer les octets avant écriture et refuser un sceau tronqué.
Les noms de fichier, textes de calque et noms de personnes n'ont pas besoin de figurer dans cette enveloppe.

Les ignorés actuels sont rangés à la racine du fichier, pas sur le composant (S9).
Le sceau peut en garder un instantané propre à sa validation sans déplacer ce rangement.
La liste et le contexte de validation doivent entrer dans le calcul pour qu'une modification du JSON ne change pas les ignorés indépendamment du condensat.
Les diagnostics du contrat doivent continuer de provenir du moteur, même pour les points ignorés (décision déjà prise, S12).

## Survie du sceau dans Figma

| Source Figma | Garantie documentée |
|---|---|
| [F1, setSharedPluginData](https://developers.figma.com/docs/plugins/api/properties/nodes-setsharedplugindata/) | L'API stocke une chaîne sur un nœud ou un style. Les autres plugins peuvent la lire. L'entrée ne peut pas dépasser 100 kB. |
| [F2, getSharedPluginData](https://developers.figma.com/docs/plugins/api/node-properties/#getsharedplugindata) | La lecture vise le nœud receveur. Une clé absente rend une chaîne vide. |
| [F3, importComponentByKeyAsync et importComponentSetByKeyAsync](https://developers.figma.com/docs/plugins/api/figma/#importcomponentbykeyasync) | Les méthodes chargent le composant ou le jeu publié par sa clé. Elles peuvent rejeter la demande. |
| [F4, getMainComponentAsync](https://developers.figma.com/docs/plugins/api/InstanceNode/#getmaincomponentasync) | Une instance donne accès à son composant principal, éventuellement distant et en lecture seule. |
| [F5, publication de library](https://help.figma.com/hc/en-us/articles/360025508373-Publish-a-library) | Les changements du fichier source ne sont disponibles ailleurs qu'après publication. |
| [F6, copie de fichier](https://help.figma.com/hc/en-us/articles/360038511533-Duplicate-or-copy-files) | La copie constitue un nouveau fichier, sans commentaires ni historique de l'original. |
| [F7, branches](https://www.figma.com/best-practices/branching-in-figma/#faqs) | La publication d'une library depuis une branche n'est pas disponible. |
| [F8, ComponentNode](https://developers.figma.com/docs/plugins/api/ComponentNode/) | `clone()` crée un nouveau composant. Un composant `remote` est en lecture seule. |

F1 à F5 ne précisent pas si une donnée partagée du maître est transmise au maître distant après publication.
F2 ne promet pas que la lecture sur une instance renvoie la donnée du maître.
Lire explicitement le maître avec F4, puis le jeu par F3, reste donc une voie à éprouver.
La lecture d'une variante ne prouve pas à elle seule l'accès au sceau porté par son jeu (Q3).
F6 à F8 ne décrivent pas la conservation des données partagées après copie, fusion de branche ou duplication de composant.
Une donnée conservée ne suffirait pas à prouver la validité, car les identifiants et les ressources de l'empreinte peuvent différer (S2, S5).
Le sceau proposé constate une validation, mais n'authentifie pas son auteur, puisque le stockage partagé n'est pas réservé à Architect (F1).

### Relevés à faire par le mainteneur

Chaque case emploie un composant inventé, avec un jeu de deux variantes, un composant autonome et une valeur partagée témoin.
Relever séparément la présence du JSON, les identifiants, l'accès aux règles et le résultat du recalcul.

- [ ] Publiez la library, importez le jeu par sa clé dans un second fichier, puis placez une instance. Lisez la donnée sur le jeu importé, la variante importée, le maître obtenu par `getMainComponentAsync` et l'instance. Publiez une modification du seul témoin et relevez sa transmission avant et après acceptation de la mise à jour (F1 à F5).
- [ ] Dupliquez le fichier. Relisez le témoin sur le jeu, ses variantes, le composant autonome et la racine. Comparez les clés et identifiants avant de recalculer l'empreinte (F6).
- [ ] Créez une branche. Relisez le témoin, modifiez une variante, puis fusionnez. Relevez les valeurs sur le fichier principal après fusion et après un conflit portant aussi sur le sceau (F7).
- [ ] Dupliquez le jeu et le composant autonome, puis copiez-les dans un autre fichier. Relisez les données sur les nouveaux propriétaires et comparez les identifiants. Ajoutez puis retirez une variante du jeu copié (F8).
- [ ] Posez le témoin sur un composant local éditable. Relevez Annuler, l'état modifié et l'historique après une écriture seule. Essayez la lecture et l'écriture avec un accès en lecture seule, puis sur un maître distant. Relevez le refus et vérifiez que l'interface ne déclare pas le sceau posé (F1, F8).

## Pose et contrôle à l'export

Le point de pose proposé est la fin de l'analyse complète, après séparation des ignorés, vérification de génération et calcul du statut final (S8).
Le code cède déjà la main pour recevoir les changements Figma en attente avant de rendre son résultat (`packages/plugin-architect/src/sandbox/analyse.ts:2514`).
Ce passage ne constitue pas une transaction avec Figma.
La pose devra partager le verrou d'écriture et vérifier que le sujet et sa génération restent courants, comme Ignorer le fait déjà (S10).

La condition proposée exige une analyse complète et aucun constat visible de type `bloquant`, `corriger` ou `verifier`.
Le type des constats vient du référentiel des alertes (`packages/kit/src/controles/constat.ts:2`).
Un point inconnu du moteur devient `verifier`, donc retient le sceau (S12).
Une limite de lecture retient aussi le sceau, puisqu'elle ne peut pas être ignorée (S9).
L'état de session appelé `complete` ne suffit pas, car Architect admet cet état pour certaines analyses finales partielles (`packages/plugin-architect/src/sandbox/analyse.ts:2529`).

Après une correction appliquée, relancer l'analyse avant de poser le sceau, puisque le code périme l'analyse précédente (S11, Q6).
Après Ignorer, recalculer la projection des constats avec les clés effectivement écrites, puis appliquer la même condition (S9, S10).
« Ne plus proposer » conserve le constat et ne doit donc pas autoriser le sceau tant que ce constat reste ouvert (S9).
« Ne plus ignorer » doit retirer l'autorisation issue de cet ignoré, par invalidation du sceau ou divergence de son entrée (Q4).

L'écriture du sceau modifie le document (F1).
Figma distingue le point d'annulation et la sauvegarde explicite d'une version ([API figma, commitUndo et saveVersionHistoryAsync](https://developers.figma.com/docs/plugins/api/figma/#commitundo)).
La documentation consultée ne précise pas comment une écriture de données partagées seule apparaît dans l'historique.
Le relevé ci-dessus doit établir cette conséquence avant le choix Q6.
Proposition technique, ne pas réécrire une validation identique à chaque analyse, comme les écritures partagées existantes (S15).
Un maître distant ne peut pas recevoir le sceau depuis le fichier consommateur (F8).
La pose sur un fichier non éditable reste à vérifier par le relevé, et un refus d'écriture doit laisser l'état « sceau non posé » (Q6).

L'Exporter doit ajouter un refus distinct du compteur d'avertissements, qui ne bloque pas aujourd'hui (S17).
L'analyse et Publier étant séparés, vérifier seulement le sceau au premier temps ne couvre pas une retouche entre les deux demandes (S16).
Proposition technique, contrôler à nouveau le sceau et son entrée au lancement de Publier, puis publier le contrat issu de cette même acquisition.
La voie de téléchargement local doit recevoir une règle explicite du mainteneur (Q9).

## Détection du fichier en structure libre

Le lecteur existant distingue `absente`, `ucm`, `libre`, `illisible` et `future` (S13).
Architect le nourrit avec `figma.root.getSharedPluginData('ucm_architect', 'architecture')` (S14).
La recherche de ces constantes et lecteurs dans `packages/plugin-exporter/src/` ne trouve aucun usage.
L'Exporter ne sait donc pas encore appliquer cette distinction au sceau.
Proposition technique, lui faire utiliser le lecteur du kit et la même adresse partagée, sans importer Architect.
La valeur `ucm` déclencherait l'exigence du sceau, et `libre` l'exemption déjà décidée.
L'absence de déclaration et les deux états illisibles demandent une décision distincte (Q7).

## Marque visible dans Figma

Case 3.4 du [plan](./PLAN-P34.md). Le sceau vit dans les données partagées du component set, que Figma ne montre pas. Le mainteneur demande que chaque composant d'un fichier `ucm` montre son état de validation sur le canevas, sans plugin ouvert. Les sources sont V1 à V13. La [maquette](./MAQUETTE-MARQUE-DU-SCEAU.html) montre chaque option sur un composant.

| Moyen | Visible sans sélection | Sur les instances | Plan et siège | Retouche faite plugin fermé | Changement reçu par l'analyse |
|---|---|---|---|---|---|
| Annotation colorée | probable, pas documenté (V3, V4) | non, rapporté (V5) | Professional ou plus, siège Full, pour l'écriture dans l'interface (V2) | rien | `PROPERTY_CHANGE` sur `annotations`, rapporté (V6) |
| Calque témoin à côté du component set | oui | non | tous | rien | un nœud hors du sujet |
| Statut du Dev Mode (`devStatus`) | oui, au-dessus du coin du composant (V9) | non documenté | Professional ou plus, siège Full ou Dev ; « Completed » demande Organization (V9) | Figma passe seul le statut à « Changed » (V9) | non documenté (V11) |
| Bouton de relance (`setRelaunchData`) | non, seulement nœud sélectionné (V7) | rapporté (V8) | tous | rien | non documenté (V11) |
| Description du composant | non | dans le panneau de l'instance (V10) | tous | rien | `PROPERTY_CHANGE` sur `description` (V11) |

L'annotation s'écrit depuis un plugin en mode Design, d'après une sonde publiée (V1). Elle porte un texte et une catégorie du fichier, de huit couleurs possibles (V12). Son affichage en mode Design dépend d'un réglage « View > Annotations » dont le défaut n'est pas documenté (V3).

Le calque témoin reprend le geste des règles d'usage. `creerRegles` (`packages/plugin-exporter/src/code.ts`) pose déjà un conteneur à côté du composant, que le designer connaît. Le témoin n'est pas un descendant du component set, donc `porteeDuChangement` (`packages/plugin-socle/src/composant/analyse/couverture.ts`) le classe hors du sujet. Il ne doit pas être une instance du composant.

Le statut du Dev Mode se pose seulement sur un nœud placé directement sous une page ou une section, et la doc ne cite pas le component set (V8, V9). Il n'a que deux valeurs, `READY_FOR_DEV` et `COMPLETED` : un composant refusé n'y a aucune marque (V9). L'API ne lit pas l'état « Changed ». Figma le pose aussi pour une retouche sans effet sur le contrat, et ne le pose pas pour un changement de valeur de variable ou de style (V9). Ce statut appartient aussi à l'équipe qui suit son passage aux développeurs dans le Dev Mode : Architect l'écraserait.

Le bouton de relance ne se voit qu'à la sélection, donc il ne répond pas à « d'un coup d'œil ». Il sert de complément, avec une description de trois lignes et un bouton « Ouvrir dans UCM Architect » déclaré dans le manifeste (V7).

La description du composant est écartée. Elle porte la documentation du designer et part avec la library (V10).

### Retouche faite plugin fermé

Seul le statut du Dev Mode montre une retouche sans plugin ouvert. L'annotation et le calque témoin portent la date de la validation, et changent à la prochaine analyse d'Architect. Dans tous les cas, l'Exporter juge sur l'empreinte (décision 1). La marque informe le designer et ne décide rien.

### Ce que chaque option écrit

- Annotation : une annotation d'UCM dans `annotations` du component set, sans toucher aux autres, et une catégorie « UCM » dans le fichier. Architect retire la sienne. L'annulation par Ctrl+Z n'est pas établie (V6).
- Calque témoin : un nœud verrouillé sur la page. Le designer le supprime à la main.
- Statut du Dev Mode : `devStatus` du nœud, que `null` retire, avec le statut que l'équipe avait posé.
- Bouton de relance : `setRelaunchData`, que `{}` retire.

Chaque option tient les règles de la case 3.4. La marque n'entre pas dans le contrat, donc pas dans l'empreinte. Elle existe seulement dans un fichier `ucm`, et une pièce interne n'en porte pas. Architect l'écrit sous la même place d'écriture que le sceau. Une annotation ou un statut demande que `porteeDuChangement` classe aussi hors du sujet un changement des seules propriétés `annotations` ou `devStatus`, comme les données de plugin. Le moteur n'en lit aucune : `rg "annotations|devStatus|RelaunchData"` ne trouve rien dans le socle, l'Exporter, Architect ni le kit.

### Proposition

Je recommande le calque témoin, avec le bouton de relance en complément. Le témoin se voit sur tout plan, sans réglage d'affichage, et reprend un geste que le designer connaît. Il coûte un nœud par composant sur la page, et il ne signale pas une retouche faite plugin fermé : seule sa date en parle. Le statut du Dev Mode devient le meilleur choix si l'équipe ne s'en sert pas et a le plan Professional, car Figma y montre seul la retouche.

### Relevés à faire dans Figma

Ils entrent dans la case 5.4 du plan.

1. Poser une annotation colorée sur un component set depuis un plugin, en mode Design. Regarder le canevas avec « View > Annotations » coché, puis décoché, sur un fichier neuf.
2. Poser `devStatus` sur un component set, sur un variant seul et sur un composant autonome. Noter les erreurs, puis retoucher le composant et regarder l'état « Changed ».
3. Écrire chaque marque, puis faire Ctrl+Z. Journaliser `documentchange` pendant l'écriture.
4. Publier la library et regarder une instance dans un fichier consommateur.

### Sources

- V1. Sonde de `node.annotations` en mode Design, Figma Desktop 126.12.8, [figma-plugin-field-notes](https://github.com/muloka/figma-plugin-field-notes).
- V2. [Add measurements and annotate designs](https://help.figma.com/hc/en-us/articles/20774752502935-Add-measurements-and-annotate-designs), aide Figma : écriture en Design ou Dev Mode, plans et sièges, catégories copiées avec les calques.
- V3. Même page : annotations visibles par défaut en Dev Mode, masquées par « View > Annotations ».
- V4. Forum Figma, [annotations en mode Design](https://forum.figma.com/share-your-feedback-26/annotations-green-in-design-mode-39377), et [visibilité côté Design](https://forum.figma.com/t/toggle-visibility-of-devmode-annotations-on-the-design-side/64865).
- V5. Forum Figma, [annotations des instances et des composants principaux](https://forum.figma.com/ask-the-community-7/dev-mode-annotations-in-instances-vs-main-components-34326).
- V6. [figma-plugin-field-notes](https://github.com/muloka/figma-plugin-field-notes), notes sur `documentchange`.
- V7. [setRelaunchData](https://developers.figma.com/docs/plugins/api/properties/nodes-setrelaunchdata/) et [manifeste](https://developers.figma.com/docs/plugins/manifest/), doc des plugins.
- V8. [Version 1, update 19](https://developers.figma.com/docs/plugins/updates/2020/11/19/version-1-update-19/), et [ComponentNode](https://developers.figma.com/docs/plugins/api/ComponentNode/), doc des plugins.
- V9. [Dev Mode statuses and notifications](https://help.figma.com/hc/en-us/articles/26781702258583-Dev-Mode-statuses-and-notifications), aide Figma, et [DevStatus](https://developers.figma.com/docs/plugins/api/DevStatus), doc des plugins.
- V10. [Add descriptions to styles, components and variables](https://help.figma.com/hc/en-us/articles/7938814091287-Add-descriptions-to-styles-components-and-variables), aide Figma.
- V11. [NodeChangeProperty](https://developers.figma.com/docs/plugins/api/NodeChangeProperty/), doc des plugins : `description` et `pluginData` y figurent, ni `annotations`, ni `devStatus`, ni la relaunch data.
- V12. [Annotation](https://developers.figma.com/docs/plugins/api/Annotation/) et [AnnotationCategoryColor](https://developers.figma.com/docs/plugins/api/AnnotationCategoryColor/), doc des plugins.
- V13. Plugins publics : [DevReady](https://github.com/shantanunautiyal/Dev-Ready) écrit des annotations ou `devStatus`, [Status Annotations](https://github.com/thomas-lowry/status-annotations) pose des pastilles sur le canevas. Aucun plugin public trouvé ne marque une validation par la relaunch data ou la description.

## Empreinte du composant

La recette 5.5 du 09/12/2026 a montré le défaut de l'empreinte du contrat. Le designer a passé un padding de 0 à 15px sans token, puis délié une couleur en hex brut. Les deux exports ont publié malgré le sceau. Une valeur sans token produit seulement un diagnostic dans `meta`, et la décision 1 excluait `meta` de l'empreinte.

Figma ne donne aucun compteur de version ni aucune date de modification par calque ([figma.on](https://developers.figma.com/docs/plugins/api/properties/figma-on/), [demande de fonction du forum](https://forum.figma.com/suggest-a-feature-11/better-change-tracking-for-updated-components-in-design-systems-49362)). L'API REST date seulement le fichier entier. L'événement `documentchange` arrive seulement pendant qu'un plugin est ouvert, et il ne signale pas la mise à jour d'un composant principal. Un horodatage par composant est donc impossible, et le plugin doit calculer l'empreinte.

| Fait | Conséquence pour l'empreinte | Source |
|---|---|---|
| `node.id` change à la copie, au duplicata et au détachement ; un calque dans une instance a un identifiant composé | désigner un calque par son chemin, jamais par `node.id` | [nodes-id](https://developers.figma.com/docs/plugins/api/properties/nodes-id/), [Localazy](https://localazy.com/docs/figma/keys-and-node-identification) |
| L'identifiant d'une variable reste stable sur sa durée de vie ; une variable de library prend la forme `VariableID:<clé>/<id>` dans le fichier consommateur | hacher l'identifiant lu dans le fichier, où le sceau et l'export se calculent tous deux | [variables REST](https://developers.figma.com/docs/rest-api/variables-endpoints/), [prism3 PR 4493](https://github.com/prism-ds/prism3/pull/4493) |
| Figma garde la couleur de repli d'un remplissage lié et peut la rafraîchir seul | hacher la liaison, jamais la couleur résolue | [peterbono PR 298](https://github.com/peterbono/ai-design-system-demo/pull/298) |
| Un entier saisi revient en `1296.999755859375` | arrondir chaque nombre à deux décimales | [forum 61727](https://forum.figma.com/t/i-want-to-get-the-same-value-as-the-setting-value-of-ui-with-plugin-api/61727) |
| Les suffixes `#123:0` des propriétés de composant sont générés par Figma | retirer le suffixe avant de hacher | [ComponentNode](https://developers.figma.com/docs/plugins/api/ComponentNode/), [peterbono PR 41](https://github.com/peterbono/ai-design-system-demo/pull/41) |
| Une mise à jour de library peut réinitialiser les overrides des instances imbriquées ; `overrides` ne liste que les overrides directs | hacher une instance par la clé de son principal, ses propriétés et ses overrides directs, sans son contenu | [forum 36684](https://forum.figma.com/t/nested-variant-instances-within-a-component-are-reset-after-the-library-update/36684), [InstanceNode](https://developers.figma.com/docs/plugins/api/InstanceNode/) |
| `absoluteTransform` et `absoluteBoundingBox` portent la position sur la page ; la taille d'un texte en taille automatique dépend de la police chargée | exclure ces valeurs, et la taille d'un calque qui suit son contenu | [node-properties](https://developers.figma.com/docs/plugins/api/node-properties/), [Working with text](https://developers.figma.com/docs/plugins/working-with-text) |
| `skipInvisibleInstanceChildren` fait disparaître les enfants masqués des instances | lire l'empreinte avec le même réglage dans les deux plugins | [skipInvisibleInstanceChildren](https://developers.figma.com/docs/plugins/api/properties/figma-skipinvisibleinstancechildren/) |
| Un texte à plusieurs styles rend `figma.mixed` ; `getStyledTextSegments` rend ses segments et leurs liaisons | hacher les segments, jamais la valeur mixte | [TextNode](https://developers.figma.com/docs/plugins/api/TextNode/) |
| Hacher le document brut a changé 2 503 empreintes en deux jours sans retouche | projection fermée, clés triées, identifiants et clés volatiles retirés | [plus-uno 2799](https://github.com/BilLogic/plus-uno/issues/2799) |

Coût : un balayage de 8 929 variantes a pris 22,8 s dans un projet ouvert ([peterbono PR 298](https://github.com/peterbono/ai-design-system-demo/pull/298)). Aucun chiffre public ne vise 100 à 500 variantes. La case 6.2 du plan mesure la durée sur le banc.

Restent inconnus : l'effet d'une nouvelle version de Figma sur les valeurs lues, la stabilité de la découpe d'un texte en segments, et celle de la clé d'un composant après republication. La recette 6.7 les relève.

### Propriétés hachées

Le relevé part des lecteurs du socle. `ChampsDeNoeud` (`packages/plugin-socle/src/composant/analyse/faits.ts`) nomme les champs qu'Architect lit déjà. `acquisition.ts` les copie : `lireUnChamp` pour un scalaire, `lireLesPeintures` pour `fills` et `strokes`, `lireLesSegments` pour un texte. L'empreinte reprend ces lecteurs. Elle n'écrit aucun second lecteur de Figma.

Chaque calque se hache sous son chemin : le nom de la variante, puis le rang et le nom de chaque calque jusqu'à lui. Un nombre s'arrondit à deux décimales. Une valeur liée se hache par l'identifiant de sa variable, lu dans `boundVariables`, à la place de sa valeur.

| Calques | Propriétés hachées | Exclusions et raison |
|---|---|---|
| Jeu | `componentPropertyDefinitions` (nom sans suffixe `#…`, type, valeur par défaut, options), ordre et noms des variantes, `defaultVariant` par son nom | position et taille du jeu sur la page, car le designer range sa page |
| Variante et composant autonome | `variantProperties`, puis les champs d'un cadre | `x` et `y`, pour la même raison |
| Tout calque | type, nom, rang, `visible`, `opacity`, `blendMode`, `isMask`, `rotation`, `effects`, `effectStyleId`, `boundVariables`, `explicitVariableModes`, `componentPropertyReferences` | `absoluteTransform`, `absoluteBoundingBox`, `absoluteRenderBounds` et `resolvedVariableModes`, qui se déduisent du reste ou de la page |
| Tout calque | `x` et `y`, seulement hors auto layout ou sous `layoutPositioning` `ABSOLUTE` | `x` et `y` d'un enfant d'auto layout, que Figma recalcule |
| Tout calque | `width` et `height`, seulement quand la taille est fixe (`FIXED`), avec `minWidth`, `maxWidth`, `minHeight`, `maxHeight`, `layoutSizingHorizontal`, `layoutSizingVertical`, `layoutAlign`, `layoutGrow`, `layoutPositioning`, `constraints` | la taille d'un calque `HUG` ou `FILL`, et celle d'un texte en taille automatique, qui dépendent de la police chargée |
| Cadre | les vingt champs de `CHAMPS_DE_MISE_EN_PAGE` (disposition, alignements, gap, paddings, rayons, épaisseurs de contour), `clipsContent`, `strokeAlign`, `dashPattern`, `layoutGrids`, `fills`, `strokes` | aucune |
| Texte | `characters`, `textAlignHorizontal`, `textAlignVertical`, `textAutoResize`, `textTruncation`, `textStyleId`, et par segment `fontName`, `fontSize`, `fontWeight`, `lineHeight`, `letterSpacing`, `textCase`, `textDecoration`, `fills`, `boundVariables`, `textStyleId` | la taille mesurée du texte (ligne précédente) |
| Instance | clé du composant principal, `componentProperties` (nom sans suffixe, valeur, liaison), `overrides` directs avec les champs surchargés et leurs valeurs, puis les champs de tout calque | les calques intérieurs non surchargés, qui appartiennent au composant principal |
| Vecteur, forme, booléen | `vectorPaths` (données du tracé arrondies), `fills`, `strokes`, `strokeCap`, `strokeJoin`, `booleanOperation` | aucune |
| Partout | aucune | données de plugin, dont le sceau lui-même, la marque visible et sa relaunch data |

`skipInvisibleInstanceChildren` reste à `false` pendant le calcul, dans les deux plugins.

### Questions au mainteneur

1. Renommer un calque casse le sceau, car le chemin d'un calque contient son nom. Le nom d'un calque entre aussi dans le contrat (`slotPath`). Je recommande de garder cette règle.
2. Changer le texte d'exemple d'un libellé casse le sceau, car `characters` est haché. Le contrat publie ce texte dans `samples`. Je recommande de garder cette règle.
3. La description du composant et ses liens de documentation (`description`, `documentationLinks`) ne sont pas hachés. Le contrat ne les publie pas aujourd'hui. Je recommande de les laisser hors de l'empreinte, pour qu'une retouche de documentation n'oblige pas à revalider.

## Décisions du mainteneur

La décision n répond à la question Qn de la section suivante.

1. L'empreinte est celle du contrat publié, option A, sans `meta` et sans les diagnostics. Le sceau garantit que le développeur reçoit le contrat qu'Architect a validé. Une retouche sans effet sur le contrat ne retire pas le sceau. L'option C demanderait de déplacer le relevé d'Architect dans le socle pour le refaire à chaque export.
2. Les valeurs des ressources restent hors de l'empreinte, puisque le contrat cite les tokens par leur référence. La version de l'empreinte et celle des règles de validation y entrent (décision 5).
3. Le sceau se pose sur le component set entier, ou sur le composant autonome. Une pièce interne n'a pas de sceau : le contrat de l'hôte la décrit dans `pieces`, toutes ses variantes comprises ([FORMAT.md](../../../format/FORMAT.md), section 15.0). Une retouche d'une pièce qui change sa description retire donc le sceau de l'hôte. Une dépendance garde son propre contrat et son propre sceau ; l'hôte la cite par `composes`, et sa retouche ne retire que le sceau de la dépendance.
4. Les ignorés sont figés dans le sceau. Un ignoré ajouté ou retiré invalide le sceau.
5. Un sceau est périmé quand la version de l'empreinte ou celle des règles de validation change. Une version inconnue est refusée.
6. Architect pose le sceau automatiquement, après une analyse complète sans constat ouvert, après la réanalyse qui suit une correction, et après Ignorer quand le dernier constat ouvert disparaît. Une validation identique garde sa date. Une écriture refusée s'affiche, et le sceau reste non posé.
7. Un fichier sans déclaration est exempté, comme le périmètre libre d'Architect. Une déclaration illisible ou future est refusée, car le fichier peut être en structure UCM. L'explication ne parle pas du sceau et demande d'ouvrir le fichier dans UCM Architect.
8. Une copie ou une branche garde le sceau quand le recalcul de l'empreinte est identique.
9. Le refus couvre la publication vers un dépôt et le téléchargement local.
10. Le sceau n'expire pas.
11. La marque visible est un calque témoin verrouillé, posé à côté du component set ou du composant autonome. Architect ajoute sur le composant un bouton natif « Ouvrir dans UCM Architect » (`setRelaunchData`), que Figma montre dans le panneau de droite quand le designer sélectionne le composant.
12. Un composant analysé et refusé porte la marque « Pas encore validé pour l’export ». Un composant jamais analysé n'en porte aucune.
13. Un calque témoin supprimé par le designer revient à la pose suivante.
14. Le 09/12/2026, après la recette 5.5, l'empreinte devient celle du composant Figma et remplace la décision 1. Toute retouche du composant depuis la validation refuse l'export, sauf les exclusions de la section « Empreinte du composant ». Le mainteneur accepte des revalidations plus fréquentes, car un composant validé et exporté change rarement. La décision 2 reste vraie pour les valeurs liées, hachées par l'identifiant de leur variable.

Les cinq relevés Figma de la section « Survie du sceau dans Figma » ne retiennent aucun lot de code : un sceau perdu demande seulement une nouvelle validation.

## Questions posées au mainteneur

1. Quelle retouche doit invalider le sceau ? Les options sont A, B ou C, avec ou sans normalisation des positions. Je recommande C avec normalisation de la translation globale, inclusion des calques masqués relevés et frontières de dépendance explicites. A laisse passer des changements contrôlés par Architect. B seul ne couvre pas le contrat assemblé (S3 à S6, S18).
2. Une modification des ressources doit-elle exiger une nouvelle validation ? Les options sont le seul composant, les ressources effectivement lues ou tout le catalogue du fichier. Je recommande les ressources et réglages effectivement lus, dont le niveau d'accessibilité et le contexte d'hôte. Le catalogue entier invaliderait aussi pour une ressource sans rapport avec le composant (S6).
3. La validation porte-t-elle sur le jeu entier ou sur chaque variante ? Je recommande le jeu entier, avec un sceau sur son propriétaire et un sceau sur chaque composant autonome. La matrice et les pièces font partie du résultat publié. La lecture du sceau du jeu depuis une library reste soumise au relevé Figma (S3, F3, F4).
4. Quel état des ignorés doit faire foi ? Les options sont les clés actuelles du fichier ou l'instantané du sceau. Je recommande de conserver l'instantané des identifiants dans le sceau, de comparer les ignorés pertinents actuels et d'exiger une nouvelle validation après leur changement. Cet instantané ne doit pas restaurer silencieusement les ignorés du fichier (S9, S10).
5. Un changement de version invalide-t-il tous les sceaux ? Les options sont chaque version du plugin, seulement une version de projection ou de validation modifiée, ou une table de compatibilité. Je recommande la deuxième option, avec refus des versions inconnues. Une correction d'interface seule ne demanderait pas une nouvelle validation (S3, S5, S6).
6. La pose est-elle automatique ou explicite ? Je recommande une pose automatique après analyse complète, après réanalyse des corrections et après Ignorer quand le dernier constat ouvert disparaît. Conserver la date si l'entrée validée est identique évite les écritures répétées. En cas d'écriture refusée, afficher le refus et demander la validation dans le fichier source éditable (S8 à S11, S15, F8).
7. Comment traiter une déclaration absente, illisible ou future ? Les options sont l'exemption, le refus ou un choix explicite de périmètre. Je recommande l'exemption pour `absente`, comme le périmètre libre actuel d'Architect, et le refus avec explication pour `illisible` ou `future`. Ces états ne prouvent pas que le fichier est en structure libre (S13, S14).
8. Une copie ou une branche peut-elle conserver sa validation ? Les options sont l'acceptation après recalcul identique ou une nouvelle validation de chaque copie et après fusion. Je recommande l'acceptation seulement si le contenu, le contexte, les ignorés et les versions concordent après recalcul complet. Un changement des identifiants inclus dans B invaliderait le sceau. Exiger une nouvelle validation même à contenu identique demanderait aussi une identité d'origine distincte, dont la disponibilité reste à relever (S2, S5, F6 à F8).
9. Le refus en structure UCM couvre-t-il aussi le téléchargement local ? Les options sont le refus de tout contrat ou celui de la publication vers un dépôt seulement. Je recommande le refus de tout contrat sans sceau valide, y compris au repli local. Le découpage actuel entre analyser et publier impose de placer la garde sur les deux sorties (S16).
10. Le sceau expire-t-il avec le temps ? Les options sont aucune expiration ou un délai choisi. Je recommande aucune expiration temporelle. Le contenu, les ignorés et les versions détermineraient sa validité. La date indiquerait la validation inscrite, puisque les contrôles portent sur ces entrées (S6, S8).
11. Quel moyen porte la marque visible : annotation colorée, calque témoin ou statut du Dev Mode ? Je recommande le calque témoin, avec le bouton de relance en complément. Il se voit sur tout plan et sans réglage d'affichage. Le statut du Dev Mode montrerait seul une retouche faite plugin fermé, mais il demande le plan Professional et écrase le statut que l'équipe pose pour ses développeurs (section « Marque visible dans Figma »).
12. Un composant analysé et refusé porte-t-il une marque « Pas encore validé pour l’export » ? Je recommande oui, et aucune marque sur un composant jamais analysé. Sans marque de refus, un composant refusé ressemblerait à un composant que personne n'a analysé.
13. Un calque témoin supprimé par le designer revient-il à la pose suivante ? Je recommande oui : la marque suit le sceau, et un fichier où certains composants validés n'ont pas de marque trompe le lecteur.
