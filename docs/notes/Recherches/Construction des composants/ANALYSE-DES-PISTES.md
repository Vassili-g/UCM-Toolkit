# Analyse des pistes pour recréer plus vite une bibliothèque de composants

Cette analyse juge chaque piste qui pourrait réduire le temps du mainteneur pour recréer dans Figma, en architecture UCM, les composants employés de la bibliothèque existante (piste P30). Chaque piste reçoit un verdict : retenue, rejetée ou à essayer. La solution globale (section 3) assemble les pistes retenues, et les essais (section 4) en apportent la preuve dans l'ordre. Les faits du web portent leur source et leur nature ; une estimation est marquée comme telle.

Documents lus : la [recherche de P31](./RECHERCHE-CONSTRUCTION-DES-COMPOSANTS.md) (mesures des sections 6 et 6 bis, décisions), l'[étude de la génération](./ETUDE-GENERATION.md), le [plan de P31](./PLAN-P31.md), le brouillon `CONCEPTION-RELIER-LE-COMPOSANT.md`, gardé hors du dépôt dans `_local/p31/`, le [plan de P30](../Recreation%20des%20composants/PLAN-P30.md), sa [recherche](../Recreation%20des%20composants/RECHERCHE-RECREATION-DES-COMPOSANTS.md) et sa [carte](../Recreation%20des%20composants/CARTE-DU-WORKFLOW.md), le [plan de P22](../Pièces%20internes/PLAN-P22.md) et celui de [P32](../Synchronisation%20des%20icones/PLAN-P32.md). Les faits du client restent dans `_local/recreation-composants/`.

## 1. Le but et sa mesure

### Ce que « plus vite » veut dire

Le but est de réduire les heures du mainteneur dans Figma, pour un résultat au moins aussi bon. Un composant est fini quand son jeu de variants suit l'architecture UCM, que chaque layer est lié à un token de son composant, que l'analyse d'Architect ne rend aucun C25 ni C29 non justifié, et que son contrat exporté passe le contrôle de couverture (case 5.3 de P30). Le temps d'agent compte en second, parce que les quotas sont limités.

Le temps du mainteneur se range en cinq parts, mesurées séparément :

- (a) décider et dessiner : le dessin d'une variante, le choix des valeurs UCM, la forme Figma de chaque prop ;
- (b) dupliquer et nommer les variantes ;
- (c) créer les variables du composant et leur cible dans `theme` ou `layout` ;
- (d) poser les liaisons sur chaque layer de chaque variante ;
- (e) corriger ce que l'analyse et l'export signalent.

La part (a) est le travail de conception que P30 laisse au designer. Les parts (b) à (e) sont la part répétitive, que Q50 de P30 propose de chronométrer.

### La référence de départ

Aucune mesure n'existe dans le dépôt : Q50 n'a pas eu lieu. Les faits disponibles sont ceux-ci.

| Fait | Nature | Source |
|---|---|---|
| Un bouton simple qui suit son libellé prend 10 minutes ; un jeu de variants interactif, 20 minutes. | tutoriel de l'éditeur | [aide Figma](https://help.figma.com/hc/en-us/articles/14078912322199-Create-a-simple-button-component) |
| Un jeu de variants prend 30 à 60 minutes à poser. | article | [wpdean](https://wpdean.com/how-to-make-a-button-in-figma/) |
| Un système Size × Hierarchy × State × Icon, avec thèmes, prend deux à trois heures. | article de studio | [Lenka Studio](https://lenkastudio.com/blog/how-to-build-component-variant-system-figma) |
| Un bouton de design system à quatre marques, avec variables et états prototypés, a pris presque une journée. | retour d'utilisateur | [Figma Flow](https://www.figmaflow.com/p/7-steps-i-followed-in-crafting-the) |
| Le Button mesuré compte 90 variants, 192 tokens `Button/…`, 360 liaisons de couleur et 540 de taille. | mesure du dépôt | [recherche de P31](./RECHERCHE-CONSTRUCTION-DES-COMPOSANTS.md), section 6 bis |
| Le Button de la library Figma actuelle compte 150 variantes ; le produit de ses axes dans le code dépasse 300 avec les états. | relevé du dépôt | [carte de P30](../Recreation%20des%20composants/CARTE-DU-WORKFLOW.md), F11 |
| La bibliothèque source exporte 34 composants. | relevé du dépôt | [recherche de P30](../Recreation%20des%20composants/RECHERCHE-RECREATION-DES-COMPOSANTS.md), section 2 |

Les hypothèses de travail suivent. Le registre de P30 (case 2.6) les remplacera par les vrais nombres.

- H1. 40 composants à recréer : les 34 exportés et quelques candidats retenus.
- H2. 8 composants lourds (90 variantes après réduction, une vingtaine d'emplacements de couleur), 16 moyens (20 variantes), 16 légers (4 variantes).
- H3. Le mainteneur crée une variable avec son alias en 30 secondes environ, et pose une liaison de couleur en 15 secondes. Une liaison de taille commune à plusieurs variantes se pose en sélection multiple.

Estimation de la référence, par composant, en heures :

| Classe | Nombre | (a) | (b) | (c) | (d) | (e) | Total | Total de la classe |
|---|---|---|---|---|---|---|---|---|
| Lourd | 8 | 2 | 1 | 1,5 | 2,5 | 0,5 | 7,5 | 60 |
| Moyen | 16 | 1 | 0,25 | 0,5 | 0,5 | 0,25 | 2,5 | 40 |
| Léger | 16 | 0,5 | 0,1 | 0,2 | 0,1 | 0,1 | 1 | 16 |
| Ensemble | 40 | | | | | | | 116 |

Pour le Button lourd, (c) vient de 192 variables à 30 secondes, et (d) de 360 couleurs à 15 secondes plus les tailles en sélection multiple. Les 116 heures sont une estimation. Elles concordent avec l'ordre de grandeur publié : de 30 minutes pour un jeu simple à une journée pour un bouton à marques. La part (a) pèse 40 heures. Les parts (b) à (e) pèsent 76 heures, et bornent ce qu'un outil peut gagner.

### Comment mesurer

- La référence se chronomètre au pilote, par geste, sur une rangée du Button (essai E1, section 4). Le registre de P30 porte déjà un chrono de dessin (case 2.6b, F13) : il range les cinq parts.
- Le gain se mesure sur le même Button construit par la solution (essai E4), avec les mêmes cinq parts.
- La qualité se mesure par trois nombres : constats C25 et C29 de l'analyse, liaisons posées contre liaisons attendues, verdict du contrôle de couverture.

## 2. Les pistes

Chaque piste suit le même ordre : ce qu'elle est, les faits, le gain estimé, le risque de qualité, la complexité, l'essai rapide, le verdict. Un essai rapide demande moins d'une journée d'agent et une heure du mainteneur.

### M1. Une interface dédiée à la construction

- Ce qu'elle est. Une vue propre à la construction et à la mise à jour des variables d'un composant, distincte de la liste des constats, ouverte par une carte en tête de l'analyse qui dit qu'un composant est incomplet. Le mainteneur demande aussi ce que veut dire « créer un composant » : la section 3 le définit en six étapes.
- Faits. Un assistant à étapes convient à une tâche rare et à un débutant, et il n'est pas interruptible : NN/g demande de montrer la liste des étapes, de permettre de quitter et de reprendre, et de ne pas imposer l'ordre quand l'utilisateur gagne à le choisir ([NN/g, wizards](https://www.nngroup.com/articles/wizards/), article de recherche). Le contrôle « Check designs » de Figma range ses suggestions en quatre onglets à relire avant d'appliquer ([aide Figma](https://help.figma.com/hc/en-us/articles/39592284074263-Check-designs-in-Figma), documentation). Le mode Composant d'Architect ouvre 500 × 760 px, et le panneau des constats l'élargit à 1144 px (`packages/plugin-architect/src/fenetre.ts`). La construction passe par deux fichiers et par la publication de la library (décision F3 et F4 de P30), donc elle est interrompue à chaque composant.
- Gain. Aucun gain propre : la vue porte le gain des pistes A2, A3 et A5. Sans elle, la construction se perd dans la liste des constats, qui corrige un défaut à la fois.
- Risque de qualité. Une vue mal comprise par un débutant. Les tours de maquettes le réduisent.
- Complexité. Un lot d'interface et ses états de galerie, plus trois tours de maquettes au moins.
- Essai rapide. Les tours de maquettes de la case 2.1 de P31 : une demi-journée d'agent et 30 minutes du mainteneur par tour.
- Verdict : retenue. La forme est une vue « Construction », ouverte par la carte et quittée par « Retour aux constats » (forme D du brouillon). Une fenêtre surgissante est rejetée : elle perd son état au changement de fichier et masque le panneau. Une bascule de mode est rejetée : elle change les données et les gestes, ce que la règle du mainteneur réserve à un onglet. Un onglet (forme B) se compare à la forme D au premier tour. La vue montre la grille (A2) et l'état de chaque étape, rangé sur le jeu. Elle n'impose que l'ordre des données (les variables publiées avant les liaisons), parce qu'un assistant à ordre imposé ne se reprend pas après une interruption.

### M2. Claude produit une première version hors de Figma

La piste se découpe en trois voies, jugées séparément.

- Ce qu'elle est. M2a : Claude écrit tout le composant, chaque variante comprise, dans un fichier qu'Architect importe. M2b : Claude écrit seulement l'arbre de layers d'une variante modèle (piste A9). M2c : le designer dessine tout, et Architect relie (voie A du brouillon).
- Faits. Un agent qui reçoit le code d'un Button produit un jeu aux variants et aux noms justes, mais pose des valeurs en dur tant que la consigne ne nomme pas les variables, et ne rend pas deux fois le même résultat ([Bitovi](https://www.bitovi.com/blog/figma-just-opened-the-canvas-to-agents.-heres-what-actually-happens), essai publié). Une designer qui a fait construire sa bibliothèque par un agent compte qu'un composant React exprime environ 17 % de ce qu'un composant Figma porte, d'après son propre décompte, et qu'un code désordonné donne un résultat désordonné ; elle travaille composant par composant ([Christine Vallaure](https://christinevallaure.substack.com/p/building-an-ai-ready-design-system), retour d'expérience). Un essai du skill de Figma produit 18 variants pour un Button, et un Alert au cadre trop petit qui coupe son contenu ([azukiazusa](https://azukiazusa.dev/en/blog/use-figma-mcp-tool/), retour d'utilisateur). Le skill de Figma vérifie chaque composant par capture d'écran ([skill figma-generate-library](https://github.com/figma/mcp-server-guide/blob/main/skills/figma-generate-library/SKILL.md), documentation). Un fichier écrit hors de Figma n'a pas cette boucle de capture. La bibliothèque source a 539 couleurs en dur et 455 interpolations dynamiques (recherche de P30, section 2).
- Gain. M2a remplace (a) et (b), et ajoute la relecture de 90 à 300 variantes, au moins aussi longue que (b) ; la décision de dessin reste au designer, puisque chaque composant est reconçu. M2c laisse les 76 heures des parts (b) à (e). M2b remplace le dessin d'un modèle : 15 à 30 minutes pour un Button, une à deux heures pour un composant complexe. Estimation : au plus 20 heures sur la bibliothèque, si la correction du modèle prend la moitié du dessin.
- Risque de qualité. M2a : une erreur d'arbre se répète ou varie d'une variante à l'autre, et l'analyse ne juge ni la proportion ni l'alignement. M2b : un arbre valide qui ne suit pas l'intention du dessin. M2c : aucun risque de dessin, seulement la répétition.
- Complexité. M2a et M2b demandent un importeur de nœuds. M2c ne demande que « Relier le composant ».
- Essai rapide. M2b seulement, dans l'essai E5.
- Verdict. M2a : rejetée, parce que la relecture de chaque variante coûte autant que la duplication et que la qualité varie d'un essai à l'autre. M2c : rejetée comme voie par défaut, parce qu'elle laisse les 76 heures répétitives. M2b : à essayer, sous la condition de l'essai E5.

### A1. La description du composant vient de la fiche du relevé

- Ce qu'elle est. Un script écrit la description du composant (axes, valeurs, props hors variants, états) depuis la fiche du relevé du code (case 2.1 de P30), les formes Figma tranchées dans le cahier (K2, case 5.2a) et les valeurs vivantes du relevé des usages (case 2.2c). Personne ne la tape.
- Faits. La fiche a la forme d'un contrat UCM (décision C13 de P30), et l'étude de la génération fait de la description un contrat 15.0 partiel ([étude](./ETUDE-GENERATION.md), section 2). Le contrôle de couverture compare deux contrats (case 5.3 de P30).
- Gain. Taper les axes coûte 10 à 20 minutes par composant, soit environ 8 heures (estimation). Le gain principal est ailleurs : une description tirée de la fiche couvre la fiche par construction, et chaque itération se régénère au lieu de se retaper.
- Risque de qualité. Une ligne d'agent « à confirmer » qui entrerait dans la description. Le script ne lit que les lignes confirmées et les décisions du cahier.
- Complexité. Un script générique côté P30 et le format `ucm-description` dans le kit, qui sert aussi la construction.
- Essai rapide. L'essai E2 emploie une description du Button écrite à la main ; le script se teste sur des composants inventés, comme les autres scripts de P30.
- Verdict : retenue.

### A2. Une grille Variant × State comme langage visuel

- Ce qu'elle est. La vue Construction montre une grille : une ligne par valeur de l'axe de style, une colonne par état. Chaque case dit son état : dessinée (un modèle), à créer, en conflit, liée, en dur. Les axes de palette et de taille changent seulement des segments de noms. Ils restent hors de la case et se choisissent en filtre.
- Faits. 15 cases couvrent les 90 variants du Button, et le dossier du thème se décide par case : une réponse par valeur de style rend 42 cibles justes à Outlined, mais jamais les mêmes selon la réponse (recherche de P31, section 6 bis). Le skill de Figma range un jeu en grille, l'état en colonnes ([component-creation.md](https://github.com/figma/mcp-server-guide/blob/main/skills/figma-generate-library/references/component-creation.md), documentation) : la grille de la vue reprend la disposition que le designer voit sur le canevas.
- Gain. 15 réponses au lieu de 90 variants à lier un par un. La même grille sert de surface aux questions de « Relier le composant », ce qui retire l'écran de questions par emplacement du brouillon.
- Risque de qualité. Un composant à beaucoup de styles et d'états : 9 types × 6 états donnent 54 cases, qui tiennent en pastilles dans 500 px. Un composant à trois axes de structure se lit par filtre.
- Complexité. Comprise dans le lot d'interface de M1 ; la question par case change `dossier:<style>` en `dossier:<style>:<état>` dans la Préparation.
- Essai rapide. L'essai E2 vérifie que 15 réponses suffisent sur le Button mesuré ; les maquettes vérifient la lecture.
- Verdict : retenue, comme langage commun de la construction et de la liaison.

### A3. Un bilan avant d'écrire et un retour arrière sûr

- Ce qu'elle est. Avant tout écrit, la vue compte les variantes à créer, les variables à créer, les liaisons et les questions. Après l'écrit, un geste défait la construction.
- Faits. Par défaut, les actions d'un plugin n'entrent pas dans l'historique d'annulation ; `commitUndo` y pose un point ([documentation Figma](https://developers.figma.com/docs/plugins/api/properties/figma-commitundo/)). Architect pose déjà un point d'annulation par lot sur le composant et annule les variables par l'Historique (`packages/plugin-architect/SPEC.md`, « Lecture et écriture »). « Annuler la reprise » de Palettes supprimait sans confirmation, et a fait perdre une palette (recette v8 de Palettes, archivée). Une relance de la construction ne touche aucune variante existante (décision Q4) : elle ne fait qu'ajouter des nœuds.
- Gain. Aucun en temps ; il protège le travail du designer.
- Risque de qualité. Un bouton qui supprime des nœuds après coup reproduirait le défaut de Palettes : une variante supprimée perd sa clé, et ses instances ne se rattachent plus ([Christine Vallaure](https://christinevallaure.substack.com/p/building-an-ai-ready-design-system), retour d'expérience).
- Complexité. Le bilan est une lecture du plan de construction ; le retour arrière est un `commitUndo` par construction.
- Essai rapide. L'essai E3 vérifie qu'un seul Ctrl+Z défait une construction écrite par tranches.
- Verdict : retenue, sans bouton d'annulation dans le plugin. Le retour arrière est le Ctrl+Z de Figma, un point par construction. Le rapport liste les variantes créées avec « Sélectionner ».

### A4. La mise à jour comme troisième mécanique

- Ce qu'elle est. Une mécanique distincte de construire et de relier, pour un axe ajouté, un token renommé, une variante qui ne suit plus.
- Faits. Chaque cas a déjà un geste. Un axe ajouté passe par `addComponentProperty`, puis la relance crée les variantes manquantes ([étude](./ETUDE-GENERATION.md), section 6). Une valeur d'axe renommée passe par `noms-de-valeurs.ts`. Un token renommé passe par la Nomenclature d'Architect, qui renomme la variable sans délier ses layers. Une cible changée devient une variable divergente que la Préparation sait réécrire. Une liaison perdue revient par « Relier le composant » et les réponses rangées sur le jeu (décision Q9).
- Gain. Nul : il reste un seul cas sans geste, le modèle redessiné après la construction, que la piste N2 traite sans code.
- Risque de qualité. Une troisième mécanique ajoute un écran et une règle pour des cas déjà couverts.
- Complexité. Un écran et un diff de jeu de variants.
- Essai rapide. Aucun utile.
- Verdict : rejetée. Chaque cas a son geste, et le modèle redessiné se propage par la pièce interne (N2). Q10 reste ouverte.

### A5. Le volume : lots, progression, reprise

- Ce qu'elle est. Écrire par tranches, montrer la progression, reprendre après une interruption.
- Faits. Figma demande de couper un long travail et de rendre la main ([frozen plugins](https://developers.figma.com/docs/plugins/frozen-plugins/), documentation). Figma avertit au-delà de 1 000 variants dans un jeu, et le support explique que toutes les variantes se chargent en mémoire, dans une limite d'environ 2 Go par onglet ([forum Figma](https://forum.figma.com/t/optimize-performance-in-large-variant-sets/67057), réponse du support). Aucune mesure publique du temps d'écriture de l'API Plugin n'a été trouvée. L'outil `figma_create_component_set` de figma-console-mcp borne son délai à 1,2 seconde par variante, plafonne à 100 variantes et conseille de couper au-delà de 40 ([figma-console-mcp](https://glama.ai/mcp/servers/southleft/figma-console-mcp/tools/figma_create_component_set), documentation de l'outil) ; ce délai inclut le trajet par le serveur MCP.
- Gain. Aucun en temps ; il rend la construction de 300 variantes possible.
- Risque de qualité. Une construction coupée à mi-parcours : la relance ne crée que les variantes manquantes (décision Q4), donc elle reprend sans journal propre.
- Complexité. Une écriture par variante qui cède la main, un compteur.
- Essai rapide. L'essai E3 mesure 90 et 300 variantes.
- Verdict : retenue, dans sa forme minimale. La construction écrit par tranches, affiche un compteur et reprend par une relance. Aucun état de reprise n'est rangé à part.

### A6. Des instances d'Icon et des pièces internes, jamais des vecteurs

- Ce qu'elle est. La construction pose des instances d'`Icon` et des pièces internes. Elle ne recopie jamais un vecteur.
- Faits. P22 fait entrer les pièces internes dans le contrat 15.0, et P32 fait de chaque icône FontAwesome un composant (103 icônes relevées). Figma conseille une propriété d'échange d'instance plutôt qu'une variante par icône ([component-creation.md](https://github.com/figma/mcp-server-guide/blob/main/skills/figma-generate-library/references/component-creation.md), documentation). Architect s'interdit `importComponentByKeyAsync` (`packages/plugin-architect/SPEC.md`). Le clonage d'un modèle copie ses instances sans importer leur composant : c'est une inférence, que l'essai E3 vérifie.
- Gain. Il évite le remplacement à la main de vecteurs dans chaque variante.
- Risque de qualité. Nul quand le modèle pose déjà ses instances.
- Complexité. Aucune règle de plus si la construction clone le modèle.
- Essai rapide. L'essai E3.
- Verdict : retenue, comme obligation. La construction clone ce que le modèle pose. Une icône qui change avec la variante passe par une propriété d'échange d'instance, jamais par un axe.

### A7. Tester la construction hors de Figma, sur des milliers de cas

- Ce qu'elle est. Le calcul de la construction se teste sur les documents du générateur du socle et sur le double de Figma.
- Faits. Le générateur (`packages/plugin-socle/tests/generateur/`) tire d'une `Spec` un document avec sa carte des liaisons attendues, et son oracle compare l'analyse à cette carte. Le double est en lecture seule : toute affectation lève (`double.ts`). La mesure 6 bis a déjà rejoué la Préparation sur une capture dont les liaisons étaient retirées.
- Gain. Aucun en temps ; il rend la qualité prouvable. Le plan de construction est une fonction pure du kit : description, relevé du modèle et catalogue donnent les variantes, leurs noms, leurs liaisons et les questions. Retirer les liaisons d'un document généré, calculer le plan, puis le comparer à la carte des liaisons attendues généralise la mesure 6 bis à des milliers de cas.
- Risque de qualité. Le double ne dit rien du comportement réel de Figma : l'essai E3 le mesure une fois.
- Complexité. Le plan pur se branche sur l'oracle existant. Un double d'arbre avec état, que l'étude propose (lot 4), coûte plus qu'il ne rapporte : l'écriture se teste sur un journal d'écritures, comme `atelierDEcriture`.
- Essai rapide. L'essai E2, sur la capture réelle du Button.
- Verdict : retenue pour le plan pur et le journal d'écritures. Le double d'arbre avec état est rejeté.

### A8. La construction en mode structure libre

- Ce qu'elle est. Ce que fait la construction dans un fichier non UCM, où Architect ne crée aucun token (décision Q8).
- Faits. P30 recrée l'architecture UCM (M8 de la carte de P30). La liaison en structure libre est déjà décidée (« Relier le composant », Q6 et Q8).
- Gain. Nul sur cette bibliothèque.
- Risque de qualité. Une variante clonée garderait le token du modèle quand aucun token exact n'existe, ce qui donne une couleur fausse sans le dire.
- Complexité. Un lot (lot 9 de l'étude).
- Essai rapide. Aucun utile.
- Verdict : rejetée pour cette version. La construction se réserve à la structure UCM, et la structure libre garde « Relier le composant ».

### A9. Un script déterministe, et Claude pour l'arbre du modèle

- Ce qu'elle est. Un script sans IA produit la matrice des variantes, les noms des tokens par la grammaire et les valeurs les plus proches du relevé. Claude propose seulement l'arbre de layers d'une variante modèle, en choisissant des tokens, jamais des valeurs libres. Le designer corrige le modèle, et Architect construit le reste.
- Faits. La partie déterministe existe en partie : la grammaire des noms (`packages/kit/src/controles/nommage.ts`), la Préparation, et la proposition des valeurs les plus proches (case 5.1 de P30, chaque proposition à `decision: null`). Les faits de M2 valent pour l'arbre proposé par Claude.
- Gain. La partie déterministe porte l'essentiel des parts (b) à (d). La partie de Claude, au plus 20 heures (M2b).
- Risque de qualité. Une valeur la plus proche liée sans décision serait une supposition de mapping : elle reste une proposition du cahier, que le mainteneur tranche par groupe. L'arbre de Claude a le risque de M2b.
- Complexité. La partie déterministe se confond avec A1 et le plan de construction. L'arbre de Claude demande un importeur ; un plugin jetable le ferait en une journée, mais il ne vaut que si la mesure du pilote montre que le dessin du modèle domine.
- Essai rapide. L'essai E5, conditionnel.
- Verdict. La partie déterministe : retenue. L'arbre proposé par Claude : à essayer, sous la condition de l'essai E5.

### A10. Les décisions actuelles de P31 et les pistes du brouillon

- Voie B (le designer dessine une ou deux variantes modèles, Architect construit le reste) : confirmée, avec deux précisions. Le designer dessine une variante par structure distincte (l'anneau de Focus, le contour d'Outlined), ce que la décision Q1 permet déjà, et la grille montre quelle case a son modèle. Les variantes construites peuvent être des instances d'une pièce qui porte le modèle (piste N2).
- « Chemin de la génération » (un composant neuf se génère depuis sa description) : remise en cause sur un point. La description porte les axes, les valeurs, les props, les cases et les cibles, mais pas l'arbre des layers. Le bloc `cas` de l'étude, qui décrit les écarts de structure d'une case à l'autre, n'a plus d'objet quand chaque structure a son modèle dessiné. Raisons : l'arbre est la décision de dessin du designer, il se dessine en 15 à 30 minutes pour un Button, et sa génération a la qualité incertaine de M2b.
- « Relier le composant » (décision Q7) : confirmé comme chemin de réparation, de composant existant et de structure libre. Pour la vitesse de P30, seuls les gains P-a à P-e de la recherche, la question par case, la règle `ring` et la recherche du thème sans casse sont sur le chemin critique. Le remplacement des écrans actuels reste suspendu à la maquette.
- Question par emplacement et par case (brouillon, section 6) : fusionnée dans la grille A2.
- Token voisin (gain P-b) : retenu pour « Relier le composant ». La construction n'en a pas besoin, puisque son modèle donne les noms.
- Aperçu sur variantes contrastées (brouillon, section 8) : retenu pour « Relier le composant ». Dans la construction, la grille montre déjà chaque case.
- Écriture d'une liaison de pièce dans l'instance, jamais dans le maître (brouillon, Q15) : confirmée par la mesure (612 des 764 liaisons du Button sont dans des instances) et par N2.
- Le rôle remplace le segment du layer dans le nom du token (brouillon, Q16) : confirmé par la mesure, où ce segment fait diverger les 42 couleurs justes et scinde une même mesure en deux variables.
- Maître en dur non surchargé (brouillon, Q14) et lecture des valeurs d'axe dans un chemin en structure libre (brouillon, Q17) : hors du chemin de P30 ; ils restent dans la note de « Relier le composant ».
- Signaux de la carte d'entrée (brouillon, section 2) : retenus. La carte paraît quand le composant n'a aucun token, aucun axe, ou quand la description rangée cite une variante absente.

### N1. Réduire la grille avant de construire

- Ce qu'elle est. Avant Figma, le cahier fait de chaque prop qui ne change pas la structure une propriété booléenne, texte ou d'échange d'instance, et retire les valeurs d'axe qu'aucune application n'emploie.
- Faits. Les propriétés de composant réduisent le nombre de variantes et la mémoire ([aide Figma, mémoire](https://help.figma.com/hc/en-us/articles/360040528173-Reduce-memory-usage-in-files), documentation). Un échange d'instance couvre toutes les icônes ([component-creation.md](https://github.com/figma/mcp-server-guide/blob/main/skills/figma-generate-library/references/component-creation.md), documentation). Les marques sont des modes de variables, pas un axe (décision M1 de P30). Le relevé des usages sépare les valeurs vivantes des mortes (case 2.2c de P30). Le Button passe de plus de 300 combinaisons dans le code à 150 dans la library actuelle et à 90 dans le jeu mesuré.
- Gain. Il multiplie tous les autres : passer de 300 à 90 variantes retire 70 % des variantes à construire, à relire et à exporter (estimation sur le Button). Sur la référence manuelle, il réduit (b) et (d) dans la même proportion.
- Risque de qualité. Une combinaison retirée que le code nouveau doit rendre. La réduction ne retire donc qu'une valeur d'axe morte, ou une prop qui devient propriété ; une case vide dans la grille n'est admise que si la nouvelle API interdit la combinaison.
- Complexité. Aucune dans Architect. Elle tient dans la proposition de forme Figma (case 5.2a de P30) et dans le croisement des usages (case 2.2c).
- Essai rapide. Le cahier du pilote : l'agent compte les variantes avant et après la réduction de Tag, Button et Alert.
- Verdict : retenue.

### N2. Des variantes qui sont des instances d'une pièce portant le modèle

- Ce qu'elle est. Le modèle du designer devient le maître d'une pièce interne. Chaque variante construite est une instance de cette pièce, avec ses liaisons en surcharge. C'est la structure du Button mesuré : chaque variant contient une seule instance de `.sizeWrapperButton`.
- Faits. Le Button mesuré porte 612 de ses 764 liaisons de couleur dans des instances (recherche de P31, section 6). Une instance suit les changements de son maître, et garde ses surcharges. Combiner des composants en variants garde le lien de leurs instances ([bonnes pratiques Figma](https://www.figma.com/best-practices/creating-and-organizing-variants/), documentation). figma-console-mcp garde son composant de base comme première variante, avec le même identifiant, pour que ses instances survivent ([figma-console-mcp](https://glama.ai/mcp/servers/southleft/figma-console-mcp/tools/figma_create_component_set), documentation de l'outil). Sans P22, un composant à pièce interne perd des variantes dans son contrat (décision « Pièces internes » de P30).
- Gain. Un modèle redessiné après la construction (une marge, une icône déplacée) se propage aux 90 variantes par Figma, sans relance ni suppression. Estimation : deux itérations de dessin par composant lourd, chacune évitant de refaire 90 copies indépendantes. Elle retire aussi le besoin d'A4.
- Risque de qualité. Le comportement d'une surcharge quand le maître change le layer surchargé ; l'export dépend du contrat 15.0 de P22.
- Complexité. Elle simplifie l'écriture : une instance et ses surcharges au lieu d'un arbre copié.
- Essai rapide. L'essai E3 change la marge du maître de la pièce et vérifie les 90 instances.
- Verdict : à essayer (E3), puis décision Q12.

### N3. Importer un rendu existant en calques Figma

- Ce qu'elle est. Importer les stories du banc ou une page rendue en calques et en variants Figma, puis relier.
- Faits.
  - story.to.design transforme les args d'une story en propriétés de variant et simule les états survol, appui et focus ([documentation](https://divriots.com/story.to.design/docs/)). Il annonce l'auto layout « whenever possible » ([page commerciale](https://divriots.com/story.to.design/)). Il crée des variables seulement depuis les propriétés CSS personnalisées définies hors du composant, dans sa propre collection `s2d`, et un nouvel import remet à zéro les variantes modifiées à la main ([documentation, variables](https://divriots.com/story.to.design/docs/variables/)). Il annonce Storybook 6 et suivants, sans nommer la version 10 ([compatibilité](https://divriots.com/story.to.design/docs/compatibility/)). L'offre Team coûte 149 $ ou 199 $ par mois pour un Storybook ([tarifs](https://divriots.com/story.to.design/docs/paid-plans/), page commerciale). Aucune critique indépendante de la qualité des calques n'a été trouvée.
  - html.to.design importe une page avec auto layout, styles, variables et composants de survol, dix imports gratuits par mois ([documentation](https://html.to.design/docs/)).
  - L'importeur de Builder.io se dit « best-effort », ne crée aucun composant (prévu), et son auto layout est en beta ([paquet npm](https://www.npmjs.com/package/@builder.io/html-to-figma), documentation).
  - La capture de code de Figma rend des calques plats, sans composant ni variable (recherche de P30, section 5) ; un utilisateur rapporte qu'elle rend des cadres et des rectangles bruts même depuis des composants du design system ([forum Figma](https://forum.figma.com/suggest-a-feature-11/figma-mcp-generate-figma-design-should-resolve-html-elements-to-existing-library-components-instead-of-raw-frames-51286), retour d'utilisateur).
  - « Copy design » de Figma Make colle un état figé, sans lien avec le design system ([UiChemy](https://uichemy.com/blog/figma-make-to-figma-design/), article d'un éditeur concurrent).
- Gain. L'import remplace une partie de (a) et (b). Il ajoute un nettoyage par variante : noms de calques tirés du DOM, vecteurs d'icône à remplacer par des instances d'`Icon`, enveloppes à retirer, valeurs de l'ancien dessin. La source n'a pas de propriétés CSS personnalisées (539 couleurs en dur), donc aucune variable ne sort de story.to.design. Chaque variante importée est une copie indépendante : un changement de dessin se refait sur chacune. Estimation : le nettoyage de 90 variantes dépasse (b) + (d) à la main.
- Risque de qualité. Élevé : la structure du DOM n'est pas celle d'un composant reconçu, et la règle A6 interdit les vecteurs.
- Complexité. Nulle en code, mais un abonnement, et le rendu d'un composant du client envoyé à un service tiers, ce que la règle de confidentialité de P30 n'a pas tranché.
- Essai rapide. Un import d'une seule story avec html.to.design, comme point de départ du modèle : une heure du mainteneur, dans l'essai E5.
- Verdict. story.to.design, l'importeur de Builder.io, la capture de code de Figma et « Copy design » : rejetés, pour le nettoyage par variante et les vecteurs. L'import d'une seule story comme point de départ du modèle : à essayer, sous la condition de l'essai E5 et de la question Q17. La planche du banc (case 4.3c de P30) reste la référence visuelle.

### N4. Un importeur maison depuis les styles calculés du banc

- Ce qu'elle est. Écrire dans Figma l'arbre rendu par le banc de P30, avec ses styles calculés.
- Faits. Builder.io, qui maintient un tel convertisseur, le dit « best-effort » et n'a pas encore les composants (N3).
- Gain. Celui de N3, avec la même copie indépendante par variante.
- Risque de qualité. Celui de N3.
- Complexité. Un convertisseur HTML vers Figma complet, à maintenir.
- Essai rapide. Aucun.
- Verdict : rejetée, pour sa complexité.

### N5. Générer dans Figma par l'IA, en direct

- Ce qu'elle est. Le serveur MCP de Figma en écriture (`use_figma` et son skill `figma-generate-library`), First Draft et Figma Make.
- Faits. L'écriture sur le canevas est en beta, gratuite pendant la beta et payante à l'usage ensuite, et son résultat « may need manual review and cleanup » ([documentation Figma](https://developers.figma.com/docs/figma-mcp-server/write-to-canvas/)). Le skill de Figma coupe un jeu au-delà de 30 combinaisons ([component-creation.md](https://github.com/figma/mcp-server-guide/blob/main/skills/figma-generate-library/references/component-creation.md)), alors qu'un contrat UCM lit un jeu par composant. First Draft assemble des écrans depuis les kits de Figma ([blog de Figma](https://www.figma.com/blog/figma-ai-first-draft/), article de l'éditeur). Figma Make produit du code. Le connecteur Figma de Claude est écarté pour son coût d'appels.
- Gain. Celui de M2a, avec la boucle de capture.
- Risque de qualité. Celui de M2a.
- Complexité. Nulle en code, coût d'appels à chaque composant et à chaque retouche.
- Essai rapide. Aucun dans le cadre décidé.
- Verdict : rejetée, pour le coût du connecteur et la qualité qui varie d'un essai à l'autre.

### N6. Partir d'une variante de la library Figma actuelle

- Ce qu'elle est. Copier une variante de la library actuelle comme point de départ du modèle.
- Faits. La library actuelle ne sert que d'aide visuelle, et chaque composant se redessine de zéro (décision S15 de P30).
- Verdict : rejetée comme piste outillée. Aucun outil n'a à lire cette library.

### N7. Lier en masse avec un outil du marché

- Ce qu'elle est. « Check designs » de Figma, ou un plugin de liaison en masse.
- Faits. « Check designs » propose des variables par proximité de valeur, sans IA générative ([aide Figma](https://help.figma.com/hc/en-us/articles/39592284074263-Check-designs-in-Figma), documentation) : il lierait un layer à un token du thème, alors qu'un layer ne se lie qu'aux tokens de son composant. Variable Toolkit lie des valeurs brutes aux variables d'une collection par valeur ; bindy crée des variables nommées d'après l'arbre des layers ; Bulk Alias montre un aperçu avec une case par ligne avant d'écrire (pages des auteurs, [Bulk Alias](https://github.com/krystonschwarze/figma-bulk-alias)).
- Verdict : rejetée. Aucun outil ne suit la grammaire UCM, et un choix par valeur est une supposition de mapping. L'aperçu à cases d'Architect fait déjà ce que fait Bulk Alias.

### N8. Générer les variantes avec un plugin du marché

- Ce qu'elle est. Instancer, ou l'outil de génération de figma-console-mcp.
- Faits. Instancer pose des instances de chaque combinaison existante, sans créer de variante ([forum Figma](https://forum.figma.com/showcase-your-work-14/figma-plugin-to-generate-all-possible-variant-of-a-component-in-a-single-click-43754), démonstration de l'auteur). figma-console-mcp clone un composant de base par combinaison, plafonne à 100 variantes et passe par un serveur MCP (A5).
- Verdict : rejetée comme outil. Une idée est retenue : le modèle reste la première variante du jeu, avec son identifiant.

## 3. La solution globale

### Créer un composant, en six étapes

| Étape | Qui | Lit | Écrit | Existe déjà |
|---|---|---|---|---|
| 1. Relever | script, puis agent (lignes « à confirmer ») | le code, les applications | la fiche, les usages | cases 2.1 et 2.2 de P30, à écrire |
| 2. Décider | mainteneur, dans le registre | la fiche, la planche du banc, les valeurs proposées | les formes Figma (K2), les valeurs choisies (K1), la grille réduite (N1) | cases 4 et 5 de P30, à écrire |
| 3. Décrire | script | la fiche, les décisions, les usages vivants | la description `ucm-description` : axes, valeurs, props, cases | à écrire (A1) |
| 4. Dessiner | designer, dans Figma | la description, la planche | une variante modèle par structure, avec ses instances d'`Icon` et ses pièces | geste actuel |
| 5. Construire | Architect, vue Construction | la description, les modèles, le catalogue | les variables de `components` (fichier des tokens), puis, après la publication par le designer, les variantes manquantes, nommées et liées | Préparation existante ; construction à écrire |
| 6. Vérifier | Architect, puis Exporter et script | le jeu construit, puis le contrat | constats, contrat, rapport de couverture | analyse et export existants ; gains P-a à P-e et contrôle de couverture (case 5.3 de P30) à écrire |

À l'étape 5, la vue Construction montre la grille (A2) : chaque case dit si elle a un modèle, et ce que la construction y créera. Les questions se posent par case : dossier du thème, intensité des statuts, case sans modèle ni règle (Focus). Rien n'est précoché. Le bilan (A3) compte ce qui va s'écrire. Le designer lance « Créer les variables » dans le fichier des tokens, publie la library, puis lance « Construire » dans le fichier des composants. Architect écrit par tranches avec un compteur (A5) et pose un seul point d'annulation (A3). Une case sans modèle prend le modèle le plus proche selon la règle de l'étude (section 5), et une égalité devient une question. La description et les réponses se rangent sur le jeu (décision Q9), ce qui permet la reprise après le détour par le fichier des tokens.

Une itération suit le même chemin. Un dessin changé se fait dans le maître de la pièce et se propage (N2). Une description changée se régénère, et la relance crée ce qui manque (Q4). Une liaison perdue revient par « Relier le composant ».

### Qui fait quoi

- Les scripts de P30 relèvent, proposent et écrivent la description. Ils ne lient rien dans Figma.
- Claude complète la fiche du relevé, chaque ligne « à confirmer ». Il ne dessine rien et ne choisit aucun token.
- Architect crée les variables, construit les variantes, lie, analyse. Il ne lie que par un nom exact et unique, sinon il pose une question.
- Le designer décide, dessine les modèles, répond aux questions de la grille, publie la library et relit.

### Temps par composant, contre la référence

Estimation, avec les hypothèses H1 à H3 :

| Classe | (a) dessiner | Questions de la grille | Variables et publication | Construire et relire le bilan | (e) corriger | Total | Référence | Total de la classe |
|---|---|---|---|---|---|---|---|---|
| Lourd | 2 | 0,25 | 0,2 | 0,2 | 0,5 | 3,2 | 7,5 | 25,6 |
| Moyen | 1 | 0,1 | 0,1 | 0,1 | 0,2 | 1,5 | 2,5 | 24 |
| Léger | 0,5 | 0,05 | 0,1 | 0,05 | 0,1 | 0,8 | 1 | 12,8 |
| Ensemble | | | | | | | 116 | 62,4 |

Le gain estimé est de 54 heures sur 116, soit 47 %. La part (a) devient les deux tiers du temps restant. Le coût est d'environ neuf lots d'agent (deux pour les gains P-a à P-e, sept pour la construction) et de six heures du mainteneur (trois tours de maquettes, les essais E1 et E3, la recette E4). Le gain dépend de la part (b) à (d) réelle : si l'essai E1 la mesure à 2 heures pour un composant lourd au lieu de 5, le gain tombe à une vingtaine d'heures, et le plan de la section 4 le dit avant tout lot de construction.

### Les lots de la construction, contre l'étude

L'étude de la génération proposait onze lots (0 à 10). La solution en garde sept et en simplifie trois.

- Le format `ucm-description` perd l'arbre des layers et le bloc `cas` : il garde axes, valeurs, props, cases et cibles.
- Les règles de complétion se réduisent au choix du modèle d'une case et à la substitution de segments de noms.
- Le double d'arbre avec état est remplacé par un journal d'écritures (A7).
- La construction en structure libre (lot 9) et la suppression des variantes orphelines (lot 7) sortent de cette version.

Paquets touchés : `kit` (format, plan pur, Préparation par case) et `plugin-architect` (écriture, vue, loi d'écriture). Le contrat 15.0 de P22 précède l'export d'une variante bâtie sur une pièce.

## 4. Les essais, dans l'ordre

| Essai | Coût | Critère de réussite | Décision déclenchée |
|---|---|---|---|
| E1. Référence chronométrée | mainteneur 1 h, aucun agent | Le mainteneur dessine le modèle du Button du pilote, puis duplique, nomme et lie une rangée de 5 variantes à la main, chrono par part (a) à (e) dans le registre. Le temps des parts (b) à (d) s'extrapole aux 90 variantes. | Si (b) à (d) font moins de 2 heures sur le Button, la construction ne vaut pas ses sept lots : seuls les gains P-a à P-e se livrent. Sinon, E2 et E3 suivent. |
| E2. Plan hors Figma sur la capture | agent une journée, aucun temps du mainteneur | Sur la capture du Button dessinée en dur (`_local/recettes/mesure-dur.ts`), un variant lié sert de modèle par structure, et le plan de construction prototype calcule les 89 autres. Au moins 855 des 900 liaisons d'origine reçoivent la même cible, aucune cible fausse, au plus 20 questions. | Réussite : la grammaire et la grille sont validées, les lots du kit commencent. Échec : les règles (`ring`, Focus, casse du thème) se corrigent avant tout lot. |
| E3. Mesure dans Figma | agent une demi-journée (plugin jetable dans `_local/`), mainteneur 30 min | 300 variantes à 18 liaisons s'écrivent en moins de 2 minutes, sans gel ; un seul Ctrl+Z défait la construction écrite par tranches ; un clone garde ses instances d'`Icon` sans import ; une marge changée dans le maître d'une pièce atteint les 90 instances et garde leurs surcharges ; une variante ajoutée à un jeu existant garde les instances. L'essai reprend les six points du lot 0 de l'étude. | Q12 se tranche. La taille des tranches se fixe. Les lots d'écriture commencent. |
| E4. Recette chronométrée du pilote | mainteneur 2 h, après les lots | Le Button du pilote se construit par la vue Construction. Son temps fait au plus la moitié de la référence E1 extrapolée, l'analyse ne rend aucun C25 ni C29, et le contrôle de couverture passe. | Le passage en masse de P30 emploie la construction. |
| E5. Départ du modèle (conditionnel) | agent une journée, mainteneur 1 h 30 | Seulement si, au passage en masse, le dessin du modèle dépasse la moitié du temps restant d'un composant complexe. Sur ce composant, trois départs se chronomètrent : dessin, import d'une story (si Q17 l'admet), arbre proposé par Claude et écrit par l'écriture de la construction. Un départ réussit si sa correction prend au plus la moitié du dessin, sans vecteur d'icône, avec des noms de layers que `layers.ts` reconnaît. | Un départ réussi devient une entrée de la vue Construction. Sinon, M2b et N3 se ferment. |

E1 et E2 sont indépendants et peuvent courir ensemble. E3 attend E1. E5 n'a lieu que si sa condition se présente.

## 5. Ce que la solution change dans les plans

Propositions. Aucune n'est écrite dans les plans.

### Dans PLAN-P31.md

- Case 1.2. Cette analyse en tient lieu pour la construction. La note de « Relier le composant » se réécrit d'après la section 6.
- Nouvelles cases avant 2.1 : E1 (mainteneur), E2 (agent), E3 (agent, puis mainteneur), dans cet ordre.
- Case 2.1. Les maquettes portent la vue Construction et sa grille, le bilan et la carte d'entrée ; le premier tour compare la forme D et l'onglet.
- Case 3.1. Les lots des gains P-a à P-e, de la question par case, de la règle `ring` et de la recherche sans casse passent en tête ; ils ne dépendent d'aucune maquette (décision Q7). Les sept lots de la construction suivent, selon la section 3.
- Case 3.3. Elle devient la recette E4.
- [ETUDE-GENERATION.md](./ETUDE-GENERATION.md) reçoit une mention en tête : l'arbre et le bloc `cas` sortent de la description, et la construction en structure libre est reportée.

### Dans PLAN-P30.md

L'agent de la case 1.4 a écrit 44 sous-lots dans les étapes 2, 4, 5 et 8. Chaque groupe se juge sur deux critères : sert-il la solution de la section 3, et son coût est-il proportionné au gain.

| Groupe | Sert la solution | Proposition |
|---|---|---|
| 2.1a à 2.1c (confidentialité, lecture par ref, fiche et props) | oui : la fiche est la source de la description (A1) | garder |
| 2.1d (styles conditionnels) | oui : les conditions donnent les cases Variant × State et les valeurs de chaque case | garder |
| 2.1e (thèmes et marques) | oui pour M4, qui sert les couleurs par marque de 5.1b | garder |
| 2.1f (icônes et composition) | oui : l'ordre des pièces vers les composés, et les icônes de P32 | garder |
| 2.1g (comportements, accessibilité, responsive, textes) | non pour Figma : il sert la reconstruction du code (8.1b) | reporter à l'étape 8 |
| 2.1h (lignes d'agent, recoupement par react-docgen-typescript) | en partie : la règle `aConfirmer` sert A1 ; le recoupement garde la couverture | garder la règle ; reporter le recoupement au passage en masse, et Q54 avec lui |
| 2.2a et 2.2c (appels, variantes vivantes et mortes) | oui : 2.2c porte la réduction N1 | garder |
| 2.2b (surcharges, lectures du thème, tests de bout en bout) | non pour Figma : il sert la migration | reporter à l'étape 8 |
| 2.3a (composants d'Ant Design importés directement) | oui : ce sont des composants à dessiner, puisque la v3 n'emploie plus Ant Design | garder |
| 2.3b et 2.3c (composants locaux, structures recopiées) | non : ils élargissent le périmètre, et 2.3c écrit un détecteur de copies propre | reporter 2.3b après le pilote ; couper 2.3c, que 2.3b couvre en partie |
| 2.3d (gabarits serveur) | non | couper, avec la recommandation de Q55 |
| 2.6a et 2.6b (données et page du registre) | oui : surface de décision du mainteneur, et chrono de dessin qui mesure E1 et E4 | garder ; le chrono range les cinq parts (a) à (e) |
| 2.6c (comparaison de deux relevés) | non avant que la v2 change pendant le chantier | reporter après le pilote |
| 4.1a à 4.1c (installation et Storybook) | oui : le banc donne les valeurs et la planche | garder |
| 4.2a, 4.2b (plan des combinaisons, stories) | oui ; 4.2a doit partir de la grille réduite de N1 | garder, en lisant les variantes vivantes |
| 4.2c (calques ouverts) | seulement pour les composants à calque : le menu du Button au pilote | garder, limité aux composants qui en ont |
| 4.2d (marques, largeurs, états forcés, stabilité) | oui pour les états et la stabilité ; les largeurs attendent Q27 | garder sans les largeurs tant que Q27 est ouverte |
| 4.3a et 4.3c (capture, planche) | oui : la planche est la référence visuelle qui remplace l'import (N3) | garder |
| 4.3b (composants posés vus dans le rendu) | en partie : il complète le graphe de 2.1f | reporter au passage en masse ; le pilote n'a pas de prop de type nœud à suivre |
| 5.1a et 5.1b (valeurs les plus proches) | oui : propositions à `decision: null`, tranchées par groupe | garder |
| 5.2a (forme Figma des props et des états) | oui : il fixe les axes et porte N1 | garder ; ajouter la sortie de la description |
| 5.2b et 5.2c (couverture, cahier) | oui | garder ; le cahier renvoie à la description au lieu de répéter ses axes (étude, section 2) |
| 5.3a et 5.3b (contrôle de couverture) | oui : c'est la preuve de qualité | garder |
| 8.1 à 8.4 (code et migration) | non pour Figma ; décidés par le mainteneur pour les développeurs | garder après 6.3, comme le plan le dit déjà |

Un sous-lot manque : « 5.2d Description du composant », un script générique qui écrit `ucm-description` depuis la fiche, les décisions de 5.2a et les variantes vivantes de 2.2c, testé sur des composants inventés. Il dépend du format du kit, écrit par le premier lot de construction de P31. La case 6.2 remplace « chronométrer la part répétitive (Q50) » par les essais E1 et E4. La case 6.3 remplace la décision Q30 par le verdict de E4. Le chemin de Figma garde ainsi 28 sous-lots, dont 2.1h réduit à sa règle. 5 sous-lots se reportent, 2 se coupent, et les 10 de l'étape 8 restent après 6.3.

## 6. Le brouillon CONCEPTION-RELIER-LE-COMPOSANT.md

Le brouillon se réécrit. Ses sections 1 à 3 bis (parcours, définition de « construire », forme de l'interface, quatre voies de génération) sont remplacées par cette analyse : la grille remplace l'écran de questions par emplacement, et la voie de génération est tranchée ici. Ses sections 4 à 10 (étape 1 en structure libre, emplacements lus par les surcharges, question par case, token de chaque variante, aperçu, tokens manquants, rangement des réponses) gardent leur substance, et deviennent la note de « Relier le composant » de la case 1.2. La section 11 (gains livrés sans maquette) passe dans la case 3.1 du plan. Ses numéros de questions Q11 à Q17 ne sont pas ceux de la recherche : la réécriture renvoie aux questions Q11 à Q18 de la recherche, posées d'après cette analyse.
