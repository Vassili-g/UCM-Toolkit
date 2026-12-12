# Relevé des pratiques du marché (P49, case 1.4)

Le relevé couvre 14 outils ou parcours documentés. Il relève aussi 2 noms de plugins dont le parcours reste incomplet. Date de consultation de chaque source web, 12/12/2026. Une date de mise à jour est ajoutée quand la page en fournit une.

Les parcours viennent des documentations publiques et des descriptions de captures. Aucun plugin n’a été exécuté dans Figma. Une absence dans une documentation reste un point non documenté. Elle ne prouve pas l’absence du comportement dans le produit. Le relevé ne classe pas les plugins par installations. Les sources trouvées ne donnent pas un classement comparable et vérifié.

## 1. Tokens Studio for Figma

### Le designer choisit des ensembles et des thèmes

Les ensembles figurent dans le panneau gauche. Leur case indique trois états, Enabled, Disabled et Source. Source fournit les valeurs des références sans créer directement les styles et variables correspondants. Cette sélection règle l’usage des tokens dans Figma. Elle ne décrit pas une sélection de fichiers pour le prochain commit. [Token Sets](https://docs.tokens.studio/manage-tokens/token-sets/).

Le designer ouvre le gestionnaire de thèmes, crée un groupe, nomme un thème, règle les états des ensembles, puis enregistre. Choisir un thème active ses ensembles et désactive ceux des autres thèmes du groupe. [Themes that switch](https://docs.tokens.studio/manage-themes/simple-switch-guide).

### Le designer envoie les changements

1. Le designer connecte un fournisseur de synchronisation.
2. Le plugin signale les modifications par un indicateur sur l’icône de push.
3. Le designer ouvre la fenêtre de push.
4. Le designer saisit le message dans Commit.
5. Le designer peut consulter Diff ou JSON.
6. Le designer clique sur Push changes.
7. Après l’envoi, Create a Pull Request ouvre le fournisseur dans le navigateur pour terminer la demande.

Commit s’affiche en premier. Diff colore les ajouts en vert et les retraits en rouge. JSON montre la donnée envoyée. Push changes attend le formulaire complet. Le designer peut différer la demande de fusion. [Push and Pull](https://docs.tokens.studio/token-storage/remote-push-pull-changes).

Pour un push refusé sur une branche protégée, la documentation demande de vérifier les droits du jeton et les règles de branche. Elle propose une branche temporaire, un push, puis une demande de fusion chez le fournisseur. [Common Sync Provider Errors](https://docs.tokens.studio/token-storage/troubleshooting-common-sync-provider-errors).

## 2. Design Tokens de Lukas Oppermann

1. Le designer ouvre Settings pour choisir les types et le format.
2. Export Design Token File crée un JSON et ouvre son enregistrement local.
3. Pour un envoi distant, le designer configure un serveur dans Settings.
4. Send Design Tokens to Url envoie les tokens par POST.

Tous les types sont sélectionnés par défaut. Selective export retire des types. Un préfixe exclut des styles. Le menu sépare l’export local, l’envoi et les réglages. Le README ne décrit ni comparaison avant envoi ni étape de revue obligatoire. Il ne précise pas la place d’un état de progression.

Le README associe les erreurs 401 aux droits du jeton. Il associe les erreurs 404 à l’URL, au mode d’authentification ou au jeton. Il propose Reset Settings pour des réglages corrompus. Il ne montre pas la présentation de ces erreurs dans le plugin. L’auteur indique que le plugin reçoit un support partiel. [README du projet](https://github.com/lukasoppermann/design-tokens).

## 3. Variables Import Export et Export Variables

### Variables Import Export de Magic Grass

L’identité relevée est Magic Grass, identifiant Community `1254848311152928301`. Un dépôt utilisateur nomme ce plugin pour l’export de variables. [Exemple d’utilisation](https://github.com/AmbientRun/DesignTokens). Un annuaire lui attribue 23 092 utilisateurs (relevé du 16/11/2026). Ce nombre ne mesure pas des installations actives. [Fig Stats](https://fig-stats.com/plugins/1254848311152928301).

La [page Community](https://www.figma.com/community/plugin/1254848311152928301/variables-import-export) n’a pas pu être ouverte avec l’outil web. Le parcours complet, la sélection par défaut, l’aperçu, les erreurs, les actions d’envoi et la hiérarchie restent à vérifier. Les sources secondaires ne suffisent pas à les décrire.

### Export Variables

Les recherches sur ce nom renvoient à des fonctions de plusieurs plugins. Elles n’ont pas identifié un auteur et une page officielle permettant d’attribuer un parcours à ce nom exact. Le parcours, la sélection, la revue, les erreurs et la hiérarchie restent indéterminés.

Le voisin identifié est Export/Import Variables de Honza Toman. Deux annuaires décrivent l’ouverture du plugin, le choix d’une collection, l’export JSON, puis l’import dans un autre fichier. Ils signalent que les collections se rafraîchissent par relance ou actualisation. Ils ne documentent ni revue de changements ni envoi Git. Leur description ne suffit pas à établir les erreurs et l’état initial des cases. [Figma Hub](https://figma.uwarp.design/plugins/import-export/11d8a82c-dbe3-4ce5-b393-480a13202a02), [fiche du plugin](https://figmaplugins.co/plugins/export-import-variables/).

### Le sample Figma porte un nom voisin

Le dépôt officiel présente Variables Import / Export comme un exemple pédagogique. Son README limite notamment l’import à une collection et un mode à la fois. Il ne permet pas d’attribuer son interface au plugin de Magic Grass. [Variables Import / Export Sample](https://github.com/figma/plugin-samples/blob/main/variables-import-export/README.md).

## 4. TokensBrücke

1. Le designer règle l’export dans l’onglet Export.
2. Le designer peut activer Show output.
3. Pour un envoi Git, le designer configure un serveur et teste sa connexion.
4. Si les fichiers sont séparés, le designer peut décocher des collections.
5. Le designer lance Push to server ou télécharge le JSON.
6. Le serveur Git ouvre ou actualise la demande de fusion.

La liste des serveurs indique le dépôt et la branche. Test connection vérifie la destination par des requêtes de lecture. Une erreur apparaît près du champ concerné. Une notification donne le résultat et le lien de la demande.

Toutes les collections sont cochées pour les envois Git séparés. Le bouton compte la sélection, par exemple Push 2 of 3 collections. Les fichiers décochés restent dans le dépôt. Le téléchargement inclut toutes les collections. [Push to server](https://tokensbruecke.com/plugin/push-to-server), mise à jour du 11/12/2026.

Show output ouvre deux onglets, JSON et Graph. JSON affiche la coloration, la recherche et une barre de statistiques (tokens, groupes, lignes, taille). Update rafraîchit l’aperçu. Le commutateur All / To push distingue l’export complet des collections envoyées. Graph signale une référence exclue par une carte Not in this export. La fenêtre adapte sa hauteur au contenu. Une poignée réduit la fenêtre, avec un minimum de 360 px. [Output and window](https://tokensbruecke.com/plugin/output), mise à jour du 25/11/2026.

Download JSON produit le fichier local. La documentation distingue ce téléchargement des services distants. [Export and import](https://tokensbruecke.com/getting-started/export-and-import).

## 5. Supernova

1. Le designer importe ses variables Figma avec Figma Variables Sync.
2. Dans Code automation, le contributeur crée un pipeline.
3. Le contributeur choisit un exporteur, un thème et un nom.
4. Le contributeur examine le code généré.
5. Le contributeur choisit l’événement de lancement et la destination GitHub (dépôt, branche, dossier).
6. Le pipeline ouvre une demande de fusion à chaque version selon cette configuration.

Ce parcours sélectionne un thème et une destination. La présentation de l’Academy ne documente pas de cases de sélection token par token. [From design tokens to pull requests](https://www.supernova.io/academy/code-automation).

L’éditeur de pipeline propose Rebuild preview après une modification de configuration. L’étape Delivery propose Pull request ou Build only. Build only rend le code téléchargeable dans la table des pipelines. Le parcours est un assistant de configuration. La source ne montre pas une validation obligatoire de chaque token avant chaque exécution. [Create a pipeline](https://learn.supernova.io/latest/automation/get-started/using-pipelines/create-a-pipeline-8Fu6QOeL).

La table Code automation présente Pipeline, Routine, Latest build et Build output. Latest build montre la réussite ou l’échec avec une date. Build output donne le téléchargement ou le lien de demande de fusion. Le menu permet de lancer, suspendre ou reprendre un pipeline. [Managing pipelines](https://learn.supernova.io/latest/automation/get-started/using-pipelines/managing-pipelines-VUGRRh6i). La vue d’ensemble propose le téléchargement des journaux pour examiner un build échoué. [Design system overview](https://learn.supernova.io/latest/design-systems/get-started/design-system-overview/overview-H2MSCi8P).

## 6. Specify

1. Le designer ouvre le widget dans le fichier Figma.
2. Le designer connecte son compte et le fichier avec un jeton.
3. Le designer crée un Advanced Repository dans Specify.
4. Create Source affiche les collections et styles locaux détectés.
5. Le designer choisit le format collecté et le dépôt, puis clique sur Save to Specify.
6. Le widget affiche le dépôt et la dernière synchronisation.
7. Sync envoie les modifications suivantes.

La rubrique Sources affiche les connexions et leur date de synchronisation. Si le nouveau dépôt manque, la documentation demande de recharger la liste. Elle précise que seuls les Advanced Repositories y figurent. Elle ne décrit ni cases par token ni comparaison avant Sync. La hiérarchie documentée sépare connexion, source et synchronisation. [Figma Variables & Styles](https://docs.specifyapp.com/collect/available-sources/figma-variables).

Dans Destinations, Create Pipeline permet de choisir GitHub, le compte, le dépôt et le nom de configuration. Specify crée une première demande de fusion de configuration. Après sa fusion, les demandes de tokens sont automatisées. La configuration `.specifyrc.json` est requise à la racine du dépôt. Une installation dans une organisation peut demander l’approbation de son propriétaire. La page ne décrit pas d’écran de revue des tokens dans Figma avant l’envoi Git. [GitHub destination](https://docs.specifyapp.com/distribute/available-destinations/github), page indiquée comme mise à jour un an auparavant lors de la consultation.

## 7. Knapsack

1. Le designer ouvre Plugins, puis Knapsack dans Figma.
2. Export Variables enregistre un JSON.
3. Dans Knapsack, le designer ouvre Design Variables.
4. Import Figma Variables reçoit ce JSON.
5. Import Variables termine l’import.

L’import conserve la fenêtre ouverte avec des avertissements si une variable ne peut pas être reprise à l’identique. La page cite les easings ignorés et les couleurs avec opacité d’alias converties en couleurs fixes. Elle ne documente pas de sélection par défaut, de comparaison avant export ou de hiérarchie détaillée du plugin. [Figma Plugin](https://docs.knapsack.cloud/design-tokens/figma-plugin).

Pour publier, le contributeur part de Latest, clique sur Edit et crée une branche. Les changements de contenu, composants et tokens sont enregistrés dans cette branche. Request Review la passe en In Review et la rend non modifiable. Knapsack crée une demande de fusion si un dépôt est connecté. Edit remet la branche en Draft pour la corriger. Un administrateur peut publier directement avec Publish.

La branche constitue le périmètre de publication. Les statuts Draft, In Review et Published portent l’état du travail. La documentation ne décrit pas de cases par changement ni de diff détaillé dans cet écran. Pour un blocage d’accès, elle demande de vérifier les rôles et la configuration Git, puis de contacter l’administrateur. [Branching and Publishing](https://docs.knapsack.cloud/branching).

## 8. Publication de bibliothèque dans Figma

1. Le designer ouvre Assets, puis Libraries.
2. Dans This file, le designer clique sur Publish.
3. Le designer saisit une description.
4. Le designer examine les styles, composants et variables ajoutés, modifiés ou supprimés.
5. Le designer décoche les éléments à exclure.
6. Selon le forfait, le designer choisit le périmètre de publication.
7. Publish publie la sélection et affiche une confirmation.

La case Changes désélectionne tout. Le parcours commence donc avec des éléments cochés. Hide when publishing masque un élément. La fenêtre regroupe description, changements et publication.

Publish est désactivé si le fichier ne contient aucun composant, style ou variable, ou si aucun changement n’est publiable. La documentation demande aussi de vérifier les éléments masqués. Si les droits du fichier empêchent la diffusion choisie, Figma demande de les élargir. [Publish a library](https://help.figma.com/hc/en-us/articles/360025508373-Publish-a-library).

## 9. Export natif des modes de variables dans Figma

1. Le designer ouvre Variables.
2. Le designer ouvre une collection.
3. Un clic droit sur un mode propose Export mode.
4. Un clic droit sur la collection propose Export modes pour tous ses modes.

Le résultat est un fichier JSON. La sélection porte sur un mode ou une collection. La section Export modes ne décrit ni aperçu, ni comparaison, ni envoi Git, ni présentation d’une erreur d’export. L’action se trouve dans le menu contextuel de l’objet choisi. [Modes for variables](https://help.figma.com/hc/en-us/articles/15343816063383-Modes-for-variables).

## 10. Code Connect

### Code Connect UI relie les composants à leur code

1. Le développeur ouvre une bibliothèque Figma et passe en Dev Mode.
2. Dans le menu du fichier, Library puis Connect components to code ouvre la liste des composants publiés.
3. Le développeur connecte GitHub dans Settings, ou saisit un chemin manuellement.
4. Le développeur renseigne le chemin du composant et son nom facultatif.
5. Le développeur peut ajouter des instructions MCP.
6. Le développeur sélectionne le composant et modifie ses propriétés pour examiner un aperçu du code généré.

La liste de composants porte la sélection. GitHub ajoute la recherche et la complétion des chemins. Les connexions sont transmises au MCP. Elles ne constituent pas une demande de fusion de code généré. La page ne décrit pas de diff avant envoi ou d’erreur de saisie. Elle avertit que l’aperçu peut différer du résultat produit dans une conversation. [Getting Started with Code Connect UI](https://developers.figma.com/docs/code-connect/code-connect-ui-setup/).

### La CLI valide puis publie les connexions

Le développeur prépare les fichiers de connexion, puis lance publish. La commande recherche les fichiers, les valide contre l’API Figma et publie les connexions. `--file` limite la publication à un fichier. `--dry-run` teste sans publier. `--exit-on-unreadable-files` provoque une sortie en erreur sur un fichier illisible. La commande preview permet d’examiner les extraits destinés au panneau Inspect. [CLI reference](https://developers.figma.com/docs/code-connect/cli-reference/). Après publication, la CLI rend les noms et URL des composants. [Getting started with Code Connect CLI](https://developers.figma.com/docs/code-connect/quickstart-guide/).

## 11. Anima

1. Le designer sélectionne un composant ou un écran.
2. Le designer ouvre les réglages de génération.
3. Le designer choisit le framework, les conventions ou les instructions.
4. Done lance la génération.
5. Le designer inspecte le code dans la fenêtre du plugin.
6. Le designer choisit Copy code, Open in Playground ou Download selection.

La sélection Figma définit le périmètre. Les réglages précèdent le code et ses actions de sortie. Les pages ne décrivent pas de diff Git ou de compte des changements. [AI Personalization](https://docs.animaapp.com/docs/7-ai-personalization-1), [Inspect code](https://docs.animaapp.com/docs/2-inspect-code). Download selection télécharge le code généré en ZIP après un chargement. [Download selection](https://docs.animaapp.com/docs/5-download-selection).

Pour un parcours de prototype, Preview se trouve en haut du panneau. Il crée un brouillon privé avant partage ou export. [Preview](https://docs.animaapp.com/docs/8-preview). Les pages du plugin consultées ne montrent pas un blocage d’export. Le parcours d’import par lien documente un compte à rebours lors d’une limite API, puis une reprise automatique. Une limite plus stricte affiche une bannière proposant de changer de compte ou d’utiliser le plugin. Ce comportement concerne l’import par lien. [Starting from Figma](https://docs.animaapp.com/docs/starting-from-figma).

## 12. Locofy

1. Le designer lance le plugin et connecte son compte dans le navigateur.
2. Le designer crée ou choisit un projet, un framework et une bibliothèque UI.
3. Le designer sélectionne un frame ou une section.
4. Convert to Code lance Lightning.
5. Le designer examine l’aperçu et peut le corriger avec Agent Mode.
6. Le designer prépare l’export dans Locofy Builder.

Le plugin traite jusqu’à cinq designs sélectionnés. Lightning demande les fichiers des polices personnalisées manquantes. L’aperçu apparaît dans le plugin avec la structure générée. Le sélecteur de projet précède Convert to Code. Les exécutions suivantes peuvent détecter les changements Figma pour régénérer les parties modifiées. [Quickstart du plugin](https://www.locofy.ai/docs/plugin/quickstart/).

Dans Builder, Sync / Export / Deploy se trouve en haut à droite. Sync with GitHub choisit la destination. Le contributeur organise les fichiers, ouvre Review files, puis clique sur Push to GitHub. Un conflit ouvre les versions GitHub et Locofy côte à côte, avec le résultat en dessous. Le contributeur accepte une version ou les deux, puis marque le conflit résolu. Complete Merge & Push devient actif après résolution de tous les conflits. Cette intégration GitHub dépend du forfait. [GitHub integration](https://www.locofy.ai/docs/plugin/export-and-deployment/sync-with-github/). Le téléchargement propose aussi un ZIP ou la copie de code. [Download Code](https://www.dev.locofy.ai/docs/url/export-and-deployment/download-code/).

## 13. Builder.io, parcours documenté de Visual Copilot

1. Le designer sélectionne un frame ou un composant dans Figma.
2. Le designer ouvre le plugin Builder.
3. Smart Export ou Export to Code lance l’export.
4. Le designer attend la fin de l’export.
5. Le designer copie le Quick Copy ID.
6. Le développeur transmet cet identifiant à son assistant pour l’implémentation.

Le périmètre vient de la sélection Figma. L’identifiant prend la forme `vcp-…`. Le parcours sépare l’export du design et la génération dans l’environnement de développement. La page ne décrit ni cases de changements ni revue obligatoire avant l’export. [Builder Local MCP](https://www.builder.io/c/docs/builder-mcp).

La documentation du plugin propose aussi le lien du frame dans le prompt d’un Builder Project. Le plugin fournit un bouton Open Builder et une icône de copie du lien exporté. Les annotations Figma accompagnent l’export. Les pages consultées ne précisent ni bannière d’erreur, ni correction d’un export bloqué, ni emplacement détaillé de la progression. Elles ne suffisent pas à reconstituer une ancienne interface Visual Copilot à partir de la documentation actuelle. [Builder Figma Plugin](https://www.builder.io/c/docs/builder-figma-plugin).

## 14. GitHub Desktop

1. Le contributeur choisit une branche dans Current Branch.
2. Le contributeur examine les fichiers dans Changes.
3. Le contributeur décoche les fichiers ou lignes à exclure.
4. Le contributeur saisit un résumé et une description facultative.
5. Commit crée le commit sur la branche locale.
6. Push origin envoie les commits.
7. Preview Pull Request permet de préparer une demande si la branche n’en a pas.

La liste gauche contient les cases et le compte des fichiers. Le panneau de comparaison montre le fichier sélectionné. Le message et Commit se trouvent sous la liste. Push origin se trouve dans la barre du dépôt. Tous les fichiers peuvent rester cochés. Le contributeur peut retirer des lignes du commit.

Desktop avertit et empêche le commit qui enfreint un ruleset. Sur une branche protégée, l’avertissement propose de changer de branche ou de poursuivre le commit. Les contrôles de la demande apparaissent près de Current Branch après l’envoi. [Committing and reviewing changes](https://docs.github.com/en/desktop/making-changes-in-a-branch/committing-and-reviewing-changes-to-your-project-in-github-desktop).

## 15. Interface de commit de Visual Studio Code

1. Le contributeur ouvre Source Control.
2. Le contributeur ouvre un fichier pour examiner sa comparaison.
3. Le contributeur ajoute les fichiers ou lignes au stage.
4. Le contributeur examine Staged Changes.
5. Le contributeur saisit un message et clique sur Commit.
6. Push envoie les commits, ou Sync Changes effectue d’abord un pull puis un push.

Changes et Staged Changes séparent les modifications disponibles et celles du prochain commit. Le signe + ajoute un fichier ou un groupe. La comparaison peut être côte à côte ou en ligne. Le champ du message se trouve en haut de Source Control. Le badge de l’activité donne le compte des fichiers affectés. Sans stage, Commit dépend des réglages et peut proposer d’ajouter des fichiers. [Staging and committing changes](https://code.visualstudio.com/docs/sourcecontrol/staging-commits).

La barre d’état affiche la branche et les comptes de commits entrants et sortants. Si un conflit arrête le pull, Sync ne passe pas au push. [Working with repositories and remotes](https://code.visualstudio.com/docs/sourcecontrol/repos-remotes). L’éditeur de fusion propose notamment Accept Current Change. Après résolution, le contributeur enregistre et ajoute le fichier au stage avant de terminer l’opération. [Resolve merge conflicts](https://code.visualstudio.com/docs/sourcecontrol/merge-conflicts).

## 16. Règles Figma pour les interfaces de plugins

Figma recommande une interface cohérente avec son application. Figma ne maintient pas de jeu officiel de composants réutilisables pour les plugins. Sa documentation renvoie aux frameworks et exemples de la communauté. [Figma Components](https://developers.figma.com/docs/plugins/figma-components/). Les règles de revue recommandent également de suivre l’interface Figma. [Plugin and widget review guidelines](https://help.figma.com/hc/en-us/articles/360039958914-Plugin-and-widget-review-guidelines).

`showUI` crée une fenêtre avec un iframe. Les dimensions par défaut sont de 300 × 200 px. Les minima documentés sont de 70 px en largeur et 0 px en hauteur. Ces valeurs sont des paramètres API. La page ne les présente pas comme des dimensions de conception recommandées. [showUI](https://developers.figma.com/docs/plugins/api/properties/figma-showui/). `figma.ui.resize` permet de changer les dimensions. [figma.ui](https://developers.figma.com/docs/plugins/api/figma-ui/).

Figma recommande `themeColors` et les variables CSS fournies pour suivre les thèmes clair et sombre. [Creating a User Interface](https://developers.figma.com/docs/plugins/creating-ui/). La liste de préparation à la publication demande d’examiner les sélections absentes ou incorrectes, les polices manquantes, le réseau indisponible et les documents volumineux. Elle ne prescrit pas un composant d’erreur unique. [Publishing](https://developers.figma.com/docs/plugins/publishing/).

L’article UI3 (publication du 01/10/2024) décrit le retour aux panneaux fixes et redimensionnables après les retours sur les panneaux flottants. Il décrit aussi le retour de Clip content à une case, après un menu qui ajoutait un clic. Les valeurs d’Auto Layout restent visibles avec leur mode de dimensionnement. Cet article rapporte des décisions de conception de Figma. Il ne constitue pas un kit officiel de composants HTML pour plugins. [Our approach to designing UI3](https://www.figma.com/blog/our-approach-to-designing-ui3/).

## 17. Limites du relevé

Le classement des plugins par installations reste inconnu. Variables Import Export de Magic Grass reste identifié sans parcours primaire accessible. Export Variables reste sans identité unique. Export/Import Variables de Honza Toman dispose ici de descriptions secondaires. La documentation actuelle de Builder ne suffit pas à dater chaque état de l’ancienne interface Visual Copilot.

Les sections marquent les erreurs et les hiérarchies non documentées. Aucune conclusion sur leur absence dans le produit n’en découle. Aucune question de décision pour l’Exporter n’a été ajoutée au lot.

## 18. Motifs observés

Les liens renvoient aux sources datées des sections précédentes.

| Motif | Outils | Fait observé et source |
|---|---|---|
| Liste des changements avant publication | Figma, GitHub Desktop, VS Code | Figma liste les éléments ajoutés, modifiés et supprimés. Desktop et VS Code listent les fichiers. [Figma](https://help.figma.com/hc/en-us/articles/360025508373-Publish-a-library), [Desktop](https://docs.github.com/en/desktop/making-changes-in-a-branch/committing-and-reviewing-changes-to-your-project-in-github-desktop), [VS Code](https://code.visualstudio.com/docs/sourcecontrol/staging-commits). |
| Sélection globale puis exclusions | Figma, Design Tokens, TokensBrücke | Les cases retirent des éléments ou types initialement inclus. TokensBrücke limite cette sélection aux envois Git séparés. [Figma](https://help.figma.com/hc/en-us/articles/360025508373-Publish-a-library), [Design Tokens](https://github.com/lukasoppermann/design-tokens), [TokensBrücke](https://tokensbruecke.com/plugin/push-to-server). |
| Sélection par ensembles | Tokens Studio | Les thèmes regroupent des états d’ensembles. [Themes that switch](https://docs.tokens.studio/manage-themes/simple-switch-guide). |
| Comparaison distincte du résultat brut | Tokens Studio | Diff et JSON occupent deux onglets du push. [Push and Pull](https://docs.tokens.studio/token-storage/remote-push-pull-changes). |
| Aperçu du fichier sans comparaison Git | TokensBrücke, Supernova | Show output présente le JSON. Rebuild preview régénère le code du pipeline. [TokensBrücke](https://tokensbruecke.com/plugin/output), [Supernova](https://learn.supernova.io/latest/automation/get-started/using-pipelines/create-a-pipeline-8Fu6QOeL). |
| Périmètre envoyé explicite | TokensBrücke, VS Code | To push filtre l’aperçu des collections envoyées. Staged Changes isole le prochain commit. [TokensBrücke](https://tokensbruecke.com/plugin/output), [VS Code](https://code.visualstudio.com/docs/sourcecontrol/staging-commits). |
| Message avant envoi | Tokens Studio, GitHub Desktop, VS Code | Le formulaire de commit précède le push. [Tokens Studio](https://docs.tokens.studio/token-storage/remote-push-pull-changes), [Desktop](https://docs.github.com/en/desktop/making-changes-in-a-branch/committing-and-reviewing-changes-to-your-project-in-github-desktop), [VS Code](https://code.visualstudio.com/docs/sourcecontrol/staging-commits). |
| Vérification avant publication | Code Connect CLI, TokensBrücke | La CLI valide les connexions. Test connection vérifie la destination Git avant le push. [Code Connect](https://developers.figma.com/docs/code-connect/cli-reference/), [TokensBrücke](https://tokensbruecke.com/plugin/push-to-server). |
| Action inactive sur un prérequis connu | Tokens Studio, Figma, Locofy | Le message incomplet, l’absence de changement publiable ou les conflits restants empêchent l’action correspondante. [Tokens Studio](https://docs.tokens.studio/token-storage/remote-push-pull-changes), [Figma](https://help.figma.com/hc/en-us/articles/360025508373-Publish-a-library), [Locofy](https://www.locofy.ai/docs/plugin/export-and-deployment/sync-with-github/). |
| Demande de revue distincte de l’envoi | Tokens Studio, Knapsack | Le push peut précéder la demande. Request Review change le statut de la branche. [Tokens Studio](https://docs.tokens.studio/token-storage/remote-push-pull-changes), [Knapsack](https://docs.knapsack.cloud/branching). |
| Pipeline configuré une fois | Supernova, Specify | Une configuration définit la destination des envois suivants. [Supernova](https://www.supernova.io/academy/code-automation), [Specify](https://docs.specifyapp.com/distribute/available-destinations/github). |
| État du travail près du périmètre | Specify, Supernova, VS Code | La source affiche sa date de synchronisation. Le pipeline affiche son dernier build. La branche affiche les commits entrants et sortants. [Specify](https://docs.specifyapp.com/collect/available-sources/figma-variables), [Supernova](https://learn.supernova.io/latest/automation/get-started/using-pipelines/managing-pipelines-VUGRRh6i), [VS Code](https://code.visualstudio.com/docs/sourcecontrol/repos-remotes). |
| Avertissements attachés à l’import | Knapsack | La fenêtre reste ouverte et nomme les variables non reprises à l’identique. [Figma Plugin](https://docs.knapsack.cloud/design-tokens/figma-plugin). |
| Sélection dans le canvas | Anima, Locofy, Builder | Le composant ou le frame sélectionné définit le contenu converti. [Anima](https://docs.animaapp.com/docs/7-ai-personalization-1), [Locofy](https://www.locofy.ai/docs/plugin/quickstart/), [Builder](https://www.builder.io/c/docs/builder-mcp). |
| Aperçu avant récupération du code | Anima, Locofy | Le designer examine le résultat avant téléchargement ou envoi. [Anima](https://docs.animaapp.com/docs/2-inspect-code), [Locofy](https://www.locofy.ai/docs/plugin/quickstart/). |
| Téléchargement local proposé | Design Tokens, TokensBrücke, Supernova, Knapsack, Anima, Locofy, Figma | Ces parcours rendent un JSON, un ZIP ou un build téléchargeable. Les sources ne prouvent pas toutes un repli automatique après échec Git. [Design Tokens](https://github.com/lukasoppermann/design-tokens), [TokensBrücke](https://tokensbruecke.com/getting-started/export-and-import), [Supernova](https://learn.supernova.io/latest/automation/get-started/using-pipelines/managing-pipelines-VUGRRh6i), [Knapsack](https://docs.knapsack.cloud/design-tokens/figma-plugin), [Anima](https://docs.animaapp.com/docs/5-download-selection), [Locofy](https://www.dev.locofy.ai/docs/url/export-and-deployment/download-code/), [Figma](https://help.figma.com/hc/en-us/articles/15343816063383-Modes-for-variables). |
