# Carte : racine

## docs/
La documentation classée par sujet.

- README.md : sommaire par profil de lecteur, et table des autorités
- format/ : forme publiée, sa compatibilité et son historique
- guides/ : geste du designer, recette externe, kit de règles et modules consommateurs

## docs/references/
- README.md : trois couches, licences, fraîcheur et commandes des guides de composants
- systemes.json : registre des 18 références, rôles et modes
- design-systems/ : noms et valeurs des tokens de 15 systèmes du marché, figés par SHA-256, et noms d'UCM
- _outils/ : `guide.ts` (`etat`, `relever`, `verifier`, `rendre`), schémas de l'index, des fiches et des guides, gabarit HTML

## docs/inventaire/
L'inventaire du dépôt, vue générée sans autorité : chaque section nomme le fichier qui définit ce qu'elle montre.

- ../../INVENTAIRE-UCM.html : la page générée, commitée à la racine du dépôt ; `tests/inventaire.test.ts` la compare à `genererInventaire`
- ../../CHAINE-UCM.html : la chaîne UCM en pleine page, générée et commitée à la racine ; `tests/inventaire.test.ts` la compare à `genererChaine`
- ../../CONSTATS-UCM.html : une carte de constat par code et genre d'Architect, et un constat de chaque sorte de Palettes et de l'Exporter, générée et commitée à la racine ; la section 6 de l'inventaire y renvoie ; `tests/constatsUcm.test.ts` la compare à `genererConstats`
- ../../FORMAT-TOKENS-UCM.html : le format de `tokens.json` pour le développeur d'un client, page claire générée et commitée à la racine ; chaque exemple vient du moteur de l'Exporter ; `tests/pageTokens.test.ts` la compare à `genererPageTokens`
- generer-inventaire.ts : `genererInventaire` (asynchrone : la CLI se lit par `import()`) assemble `gabarit.html`, `page.css` et `page.js` ; `genererChaine` assemble `chaine/plein-ecran.html` ; les deux lisent le style, le script, les données et les logos de la chaîne par `piecesDeLaChaine` ; un `{{nom}}` sans valeur échoue (`npm run vues`)
- chaine/ : la chaîne UCM, données séparées du rendu : `briques.ts` (les données déclarées), `calculs.ts` (`donneesDeLaChaine`, seule entrée du générateur : états, dépendances, paquets, traits et puces du kit, versions et nombres calculés depuis le dépôt ; `controlerLeRegistre` refuse un registre faux), `rendu.js` (`monterLaChaine(hote, donnees, reglage)` : `reglage.echelle` vaut `'fenetre'` pour la page plein écran, `'largeur'` pour la section 3 de l'inventaire), `chaine.css` (chaque règle sous `.chaine`), `plein-ecran.html`
- constats/ : la page des constats : `generer-constats.ts` (`genererConstats`, `donneesDesConstats` : assemble `gabarit.html`, `page.css`, le script groupé de `rendu.ts` et la feuille du socle, dont `:root` devient `:host` pour vivre dans l'ombre de chaque cadre), `architect.ts`, `palettes.ts` et `exporter.ts` (les cartes de chaque plugin, par ses conversions et sur l'instantané `phrases-des-constats.json` du kit), `rendu.ts` (le navigateur dessine chaque `CarteDeConstat` par `creerCarteDeConstat`), `types.ts`
- tokens/ : la page du format de tokens : `generer-page-tokens.ts` (`genererPageTokens` assemble `gabarit.html` et `page.css` ; un chemin d'exemple absent du document échoue), `demonstration.ts` (le fichier Figma de démonstration, exporté par `construireLesTokens`)
- releves.ts : ce que la page lit dans le kit compilé (à travers un `Proxy` qui relève chaque nom lu), le moteur de couleur, la CLI, le socle et les fichiers du dépôt ; pour la chaîne, les paquets du workspace, les portes du kit importées par chaque paquet et les preuves du code (commandes, noms exportés) ; valide `pistes.json` et `decisions.json`
- couverture.ts : `EXCLUSIONS`, les noms que la page ne montre pas exprès, un groupe par raison
- plans.ts : lit un plan Markdown (lots, marques, hash, groupe), son état, son lot suivant et la date de son dernier lot
- extraire.ts : une section, un tableau ou des sous-titres d'un Markdown, par son titre
- gabarit.html : le texte de la page écrit à la main, avec ses trous `{{nom}}`
- page.css : feuille de la page
- page.js : script de la page : panneau des variables, trajet du Button, feuille de route, filtres, destinataires
- package.json : marque le dossier en ESM, pour que `npm run vues` charge le générateur
- sources.json : les fichiers dont la page dépend, par vue et par section du gabarit, lus par `npm run agents:diff` (« Vues à régénérer », « Sections de l'inventaire à relire »)

## docs/notes/
- Archives/ : notes archivées
- Recherches/ : recherches et plans en cours
- baseline-prose.json : mesure de référence du volume de la prose, écrite par `scripts/mesurer-prose.mjs`

## .agents/
- domiciles.json : manifeste des domiciles, des domaines d'invariants et des cartes
- documents-fermes.json : les fichiers d'archive, de skill et de définition d'agent ; un fichier suivi de ces motifs qui n'y figure pas est refusé

## .agents/skills/
Procédures qu'un agent charge à la demande.

- archiver-un-sujet/ : archiver le sujet d'une piste livrée
- audit-continu/ : lancer, reprendre ou lire l'audit continu du dépôt par Claude et Codex
- consommer-contrat/ : reconstruire un composant depuis son seul contrat
- guide-composant/ : écrire le guide d'un composant d'après les design systems du marché
- publier-paquets/ : publier les paquets du kit après une montée de version
- regler-le-linter/ : ajouter ou retirer une entrée des listes du contrôle du code
- rediger-diagnostics-ucm/ : écrire un message que le designer peut suivre
- rediger-pour-agents/ : écrire les fichiers lus par les agents dans la forme compacte du dépôt
- rediger-prompt-codex/ : écrire le prompt d'une tâche confiée à Codex, avec la méthode, le journal et les interdits
- relire-le-style/ : liste de relecture du style et paires avant/après

## scripts/
- construire-plugin.mjs : construit, ouvre en galerie ou teste un paquet après le kit
- empreinte-du-kit.mjs : empreinte des sources compilées du kit, écrite dans `dist`
- controle-style.mjs : règles de style à deux niveaux (refus, signal), pour le test et pour les hooks
- demande-du-hook.mjs : lecture commune du JSON reçu par les cinq hooks
- hook-style.mjs : même contrôle, au moment où un agent écrit un fichier
- hook-reponse.mjs : motifs de refus communs et motifs de portée `reponse` de `REGLES_ECRIRE`, appliqués à la dernière réponse d'un agent (`Stop`, `SubagentStop`)
- hook-documents.mjs : refuse qu'un agent crée un document Markdown hors du registre, ou que `locaux` accepte
- hook-commandes.mjs : refuse le lancement par `npm run` d'un script de `interdits` (`test:ui`, `galerie:captures`) sans `_local/autorise-test-ui` ; un nom cité dans une chaîne ou un heredoc ne compte pas
- hook-etat.mjs : à l'arrêt, refuse une fois les `.md` nouveaux ou modifiés qui enfreignent le registre ou le style
- mesurer-prose.mjs : volume de la prose, document et commentaire
- pins-servis.mjs : versions que le registre sert
- run-tests.cjs : découvreur de tests
- banc-pieces.ts : `npm run banc:pieces`, grand tirage du banc des pièces (graine, nombre), rapport dans `_local/banc-pieces/`, sortie en erreur au moindre écart non couvert
- agents-contexte.mjs : documents à lire avant de modifier un fichier et à relire après, calculés depuis `.agents/domiciles.json`
- nouveau-sujet.mjs : `npm run sujet`, crée le dossier de recherche d'une piste, son motif au registre, sa ligne du sommaire et le champ `recherche` de `pistes.json`
- archiver-sujet.mjs : `npm run sujet:archiver`, propose garder, relire ou supprimer pour chaque fichier du dossier d'une piste livrée ; `--figer` réécrit les liens vers un commit
- vues.mjs : `npm run vues`, reconstruit le kit si besoin et régénère la planche, les données de la vue illustrée, l'inventaire, la chaîne et la page des constats
- ouvrir-inventaire.mjs : `npm run inventaire`, génère la page de l'inventaire depuis l'arbre de travail dans le dossier temporaire du système, `CHAINE-UCM.html` et `CONSTATS-UCM.html` à côté, puis l'ouvre ; les pages commitées ne changent pas
- etat-de-piste.mjs : `npm run piste -- <Pn>`, range les cases ouvertes du plan d'une piste et signale une case parente en désaccord avec ses sous-cases
- skills-claude.mjs : écrit `.claude/skills/` depuis `.agents/skills/`, que Claude Code ne lit pas ; appelé aussi par `npm run vues`
- verifier-conservation.mjs : garde de conservation de la réécriture d'`AGENTS.md`
- audit-continu/ : `npm run audit`, orchestrateur de l'audit continu : carte des unités, choix des tâches, sessions de Claude et Codex, jugement des constats, page `_local/audit-continu/rapport.html`

## .claude/
- skills/ : un `SKILL.md` par skill de `.agents/skills/`, écrit par `scripts/skills-claude.mjs` : frontmatter de la source, renvoi vers elle
- settings.json : hooks `PreToolUse` de `hook-documents.mjs` sur Write et de `hook-commandes.mjs` sur Bash et PowerShell, hook d'écriture sur Write et Edit, hooks de réponse et d'état sur Stop et SubagentStop

## .claude/agents/
Définitions des sous-agents de la conversation principale.

- Explore.md : balayage du code sur plusieurs dossiers
- chercheur.md : une question de recherche sourcée
- executant.md : modification mécanique listée par un plan
- implementeur-exigeant.md : lot qui touche plusieurs lecteurs d'une règle, une interface au pixel près ou une réécriture sans perte
- implementeur.md : un lot d'un plan d'implémentation validé
- releveur.md : fiches d'un composant pour un guide
- verificateur.md : commande dont la sortie est longue

## .github/workflows/
- ci.yml : intégration continue
- publish.yml : publie sans jeton

## tests/
- loiDesMentions.test.ts : anciennes aides, paires et comptes de variantes écrits en dur, styles de mention hors du langage du socle ; exceptions justifiées sans entrée morte
Les tests du monorepo lui-même.

- docLinks.test.ts : liens et ancres de la documentation
- plans.test.ts : lecture des lots, marques et hash d'un plan
- dossiersDeRecherche.test.ts : un sujet, un dossier au registre et au sommaire, au plus un plan non livré par dossier
- archiverSujet.test.ts : propositions et liens figés du calcul de l'archivage
- ouvrirInventaire.test.ts : `npm run inventaire` écrit une page complète hors de la racine, avec la chaîne et la page des constats que l'inventaire cite
- pageTokens.test.ts : `FORMAT-TOKENS-UCM.html` commitée égale la génération, reste autonome, a une ligne par champ de style et par extension `com.ucm.*`, et chaque exemple égale la valeur du moteur
- plansDeRecherche.test.ts : hash cités par les plans existants, dépôts connus, marques `attend Pn` vers une piste non livrée, chaque `PLAN*.md` rattaché à une piste ou à `PLANS_SANS_PISTE`
- ecrituresDesAidesJugees.test.mjs : chaque écriture `propriete: valeur` de la section « Écriture par défaut » des aides de `packages/cli/aides/` passe `jugerDeclaration`, et chaque propriété qui y reçoit un token figure dans `PROPRIETES_PAR_FAMILLE`
- domiciles.test.ts : chaque fichier de `packages/*/src/` a un seul domicile dans `.agents/domiciles.json`
- finsDeLigne.test.mjs : aucun fichier texte en CRLF dans l'index
- registreDesDocuments.test.ts : chaque document Markdown du dépôt a un emplacement dans le registre de `.agents/domiciles.json`
- verifierConservation.test.mjs : garde de la réécriture d'AGENTS.md relève et compare ses atomes
- iconesDuKit.test.ts : un tracé d'icône s'écrit seulement dans `signes.ts` du kit et `FORMES` du socle ; une exception se déclare avec son motif
- inventaireInvariants.test.ts : accord des fichiers d'invariants avec le code, dans les deux sens
- textesEcrits.test.mjs : aucun catalogue de textes des plugins ne porte `TODO(texte)`
- copiesDocumentees.test.ts : copies du code dans la documentation (familles, rendu, version du contrat, nombres)
- bancPieces.test.ts : le script du banc des pièces écrit son rapport sur un petit tirage
- copiesDeCode.test.ts : aucun bloc de 6 lignes significatives recopié d'un fichier à l'autre ; la liste `copiesDeCode.reference.json` ne fait que rétrécir
- pluginsSombres.test.mjs : les trois plugins sont sombres
- cleDuConstatCommuneALExporter.test.ts : Architect et l'Exporter donnent la même clé à un point du moteur, pour que l'Exporter reconnaisse un point gardé
- cartes.test.ts : chaque chemin des cartes existe, la section `tests/` liste exactement les tests de `tests/`, et chaque fichier de `scripts/`, skill et définition d'agent y figure
- agentsDefinis.test.ts : modèles et corps communs des définitions d'agents
- cheminsDesPistes.test.ts : un point de piste dont le fichier manque fait échouer la page, accents et signes du chemin compris
- hooksDesAgents.test.mjs : les trois hooks de droits lancés en processus (registre, commandes réservées, état des documents)
- skillsClaude.test.mjs : `.claude/skills/` suit `.agents/skills/`, sans fichier périmé ni orphelin
- auditContinu.test.mjs : lance les tests de `scripts/audit-continu/tests/` avec un dossier d'état et un clone temporaires
- referencesComposants.test.ts : registre des systèmes, extraction des noms et valeurs, schémas, guide d'essai et données réelles de `docs/references/`
- styleDocumentaire.test.ts : tics de rédaction refusés sur tout le dépôt, hors `EXCLUS_DU_CONTROLE`
- extraireInventaire.test.ts : `docs/inventaire/extraire.ts` rend une section, un tableau ou des sous-titres d'un Markdown, et lève sur un titre absent
- chaine.test.ts : le registre des briques de la chaîne UCM garde la sortie de A3 (`donneesDeLaChaine`), et chaque règle de structure (rattachements, pistes citées, traits reçus, cartes dans leur zone, couches) refuse un registre fabriqué qui la viole
- constatsUcm.test.ts : la page des constats commitée égale la page régénérée, reste autonome, et chaque code du catalogue qui a une phrase dans l'instantané du kit y a sa carte ; aucune carte n’a d’anomalie (`objetsRepetes`, `erreursDeCarte`) ; l'inventaire y renvoie
- inventaire.test.ts : les pages de l'inventaire et de la chaîne commitées égalent les pages régénérées, restent autonomes (l'inventaire sous 1 Mo), le bloc de la chaîne est le même dans les deux, montre ou exclut chaque élément de ses univers (exports du kit, paquets, dossiers, skills, commandes, codes), et chaque source de `docs/inventaire/sources.json` désigne un fichier
- mesurerProseFichierSupprime.test.ts : `scripts/mesurer-prose.mjs` lit un dépôt dont un fichier suivi manque sur le disque
- styleMotifs.test.ts : chaque motif de style, le niveau refus ou signal, les hooks d'écriture et de réponse
- pinDocumente.test.mjs : versions montrées par une commande copiable
- registrePortableDocuments.test.ts : aucun document portable ne promet une stack
- versionSuitLeContenu.test.mjs : un numéro publié annonce bien ce qu'il publie
- monorepoCoherent.test.mjs : chaque paquet lit le kit d'à côté, jamais le registre
- kitCompileAJour.test.mjs : un plugin ne se construit pas sur un kit compilé périmé
- portesDocumentees.test.mjs : chaque porte publique du kit est décrite dans son README
- modulesParLaPrise.test.mjs : un paquet qui se déclare module (`"ucmModule": true`) importe le kit par `@ucm-kit/core/modules` seulement, à la version exacte de la CLI
- pluginsSepares.test.ts : aucun des trois plugins n'importe un autre
- referentielUnique.test.ts : aucune liste littérale ne recopie une donnée du référentiel, dans les paquets, `tests/` et `docs/inventaire/*.ts`
- reglesUniques.test.ts : une règle que porte une fonction unique n'est recopiée nulle part
- parametresPartages.test.ts : chaque paramètre partagé de P27 a une source, une garde ou un écart ouvert
- phrasesUniques.test.ts : une phrase de huit mots ou plus vit dans un seul paquet
- vueIllustree.test.ts : vue illustrée montre le référentiel d'aujourd'hui
- corpusUcm.test.ts : noms, registres et empreintes du corpus UCM suivent leurs sources
- manifestsDesPlugins.test.ts : chaque plugin a son propre `id` de manifest
- nomsDePalettes.test.ts : aller-retour : Nomenclature renomme les palettes que Palettes a écrites, et le plan de Palettes ne renomme plus rien
- memesNomsQuArchitect.test.ts : Palettes et Architect donnent les mêmes noms, que le fichier déclare la structure UCM, une structure libre ou rien
- guideDuKitDeRegles.test.ts : guide du kit de règles cite les maîtres, calques, sections et marqueur de la grammaire du kit
- axesDeModes.test.ts : le socle et l'exporteur appellent `deciderAxesDesCollections` du kit et retiennent les mêmes axes de modes, avant et après un renommage de collection
- opaciteDeFigma.test.ts : une opacité de variable lue dans Figma se borne à [0, 100] chez l'Exporter, le socle, Architect et le catalogue du kit, et reste stricte dans un `tokens.json` versionné
- loisEntreProduits.test.ts : huit lois entre Palettes et UCM Architect (renommage et lecture), pour chaque convention de nommage ; ses fabriques sont dans `fabriquesDeFichiers.ts`
