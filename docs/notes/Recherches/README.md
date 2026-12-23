# État des recherches UCM

Ce sommaire décrit l'utilité des sujets et leur état de réalisation. Le statut
« implémenté » concerne le périmètre de code retenu ; les tests et la recette
Figma ne maintiennent pas ce statut ouvert. Une proposition ou une branche
conditionnelle ne constitue pas un engagement de réalisation.

Les plans d'exécution liés précisent le travail restant. Pour modifier le
produit, partir des références de [docs/README.md](../../README.md) et du code.

## Sujets

| Sujet | Utilité | Statut |
|---|---|---|
| [Hub UCM][hub] | Rassembler l'exploration des palettes, variables, contrastes et règles dans une page locale. | Storybook remplacera le Hub UCM ; le moment reste ouvert. Dans le code, le banc existe ; l'inspecteur, les fiches de règles et les outils de tokens du plan ne sont pas réalisés. |
| [Palettes : recette v10][palettes-v10] | Corriger les décalages du nuancier et les interactions de l'onglet Comparaison. | Modifications retenues implémentées. L'accueil partagé du nuancier est abandonné ; les tests d'interface de I1 restent à réécrire. La proximité des palettes suit désormais le plan des crans clairs. |
| [UCM Architect : vitesse d'analyse][vitesse] | Réduire les lectures répétées et le délai d'affichage des constats, avec annulation et reprise. | Partiellement implémenté. Retrait de l'ancien chemin de production encore ouvert ; signatures, worker et échanges différentiels abandonnés. |
| [UCM Architect : fusion et préparation][architect] | Réunir l'exploration des variables, leur nommage et la préparation des tokens d'un composant. | Implémenté pour le périmètre retenu. L'adaptation des noms de préparation à la convention Figma reste conditionnelle. |
| [Socle d'intencial-library][socle-intencial] | Donner à intencial-library son socle React et TypeScript, la CLI et l'adaptateur UCM épinglés, et la feuille CSS des tokens. | En cours ; plan à cases suivi par l'inventaire. |
| [Diff sémantique][diff] | Comparer deux ensembles de contrats et de tokens pour identifier les changements et les composants touchés. | Proposé, non implémenté ; périmètre de l'expérimentation à valider. |
| [Comparateur de rendu][comparateur-rendu] | Comparer un rendu observé dans un navigateur aux obligations du contrat (P10). | Recherche en cours, non implémentée ; quatre questions de conception attendent le mainteneur. |
| [Conformité du rendu][rendu] | Comparer le rendu d'une implémentation aux obligations visuelles de son contrat. | Recherche proposée, non implémentée ; choix de réalisation ouverts. |
| [Implémenteur de contrats][implementeur] | Produire et mettre à jour le code d'un composant à partir du contrat, avec moins de travail génératif. | Non réalisé. Le plan propose un compilateur ; sa revue recommande d'abord une preuve limitée et un contrôle de rendu autonome. Orientation à trancher. |
| [Réduction du coût du chemin agent][reduction] | Réduire les lectures et les générations répétées lorsqu'un agent reconstruit un composant. | Plan partiellement remplacé par l'implémenteur. Le guide d'un agent est couvert par `ucm guide` et la skill `consommer-contrat`. |
| [Évolutions globales][evolutions] | Choisir les prochains usages des contrats et des tokens à partir des besoins des équipes. | Catalogue de propositions, dont certaines fonctions sont déjà livrées. Les autres essais ne sont pas des lots approuvés. |
| [Module linter][module-linter] | Donner au développeur du module linter tout ce qu'UCM fournit, impose et laisse libre (P26). | Recherche en cours. |
| [Palettes DS existant][palettes-ds-existant] | Fiabiliser les palettes d'un design system existant sans changer son architecture | Recherche en cours. |
| [Recreation des composants][recreation-des-composants] | Relever les composants de la bibliothèque React existante et les recréer en UCM dans Figma sans rien perdre | Recherche en cours. |
| [Construction des composants][construction-des-composants] | Faire construire par UCM Architect les variants, la collection et les liaisons d'un composant | Recherche en cours. |
| [Synchronisation des icones][synchronisation-des-icones] | Tenir à jour dans Figma les icônes FontAwesome que le code emploie. | Recherche en cours. |
| [Corpus de composants][corpus-de-composants] | Kits Figma publics capturés et rejoués comme banc de test du moteur. | Recherche en cours. |
| [Sorties à deux axes][sorties-a-deux-axes] | Choisir la forme des fichiers pour le code quand un token dépend de deux axes de modes | Recherche en cours. |
| [Défauts des reconstructions à froid][defauts-des-reconstructions-a-froid] | Ranger à sa cause chaque défaut relevé par une reconstruction à froid, et le corriger chez son propriétaire. | Recherche en cours. |
| [Fiabilisation des constats en mode libre][fiabilisation-des-constats-en-mode-libre] | Constats du mode Tokens en structure libre à corriger, améliorer ou créer, triés par criticité, pour que chacun soit exact et corrigeable d’un geste. | Recherche en cours. |
| [Fidélité de Figma au code][fidelite-de-figma-au-code] | Corriger les valeurs perdues entre Figma, le contrat et le code, et compléter les méthodes du contrôle de rendu, des corrections et du diff. | Recherche en cours. |
| [Constats reliés au tableau][constats-relies-au-tableau] | Montrer dans le tableau d’UCM Architect les variables que désigne un constat du mode Tokens | Recherche en cours. |
| [Vitesse d'Architect][vitesse-d'architect] | Trouver pourquoi l’analyse du Button dépasse deux minutes dans UCM Architect, et la ramener à quelques secondes sans changer un constat. | Recherche en cours. |
| [Démarrage des plugins][demarrage-des-plugins] | Réduire l’attente entre l’ouverture d’UCM Exporter ou d’UCM Architect et leurs premières données. | Recherche en cours. |

La [spécification de Palettes][spec-palettes] demeure la référence de son
comportement, même si elle est encore rangée dans le dossier de recherche.

## Questions ouvertes

Ce tableau rassemble les décisions encore attendues et les propositions à
arbitrer. Les recettes à exécuter et les tâches de code déjà décidées restent
dans les plans. Les questions anciennes tranchées par un plan plus récent ne
sont pas reprises comme des choix ouverts. Les questions d'un sujet en attente
restent dans son dossier jusqu'à sa reprise.

Aucune décision n'est attendue sur un sujet en cours. Les sujets du tableau
n'ont pas de décision de conception ouverte identifiée dans leur plan
d'exécution. Les avis des revues restent des
propositions tant que le mainteneur ne les adopte pas.

## Références et validations

Les recettes Figma reportées d'Architect et de Palettes restent dans les plans
liés ci-dessus. Les recettes antérieures demeurent accessibles :

- [Qualité des palettes et Comparaison][recette-qualite-archive] ;
- [Moteur, profils Soft et Vivid][recette-moteur-archive] ;
- [Thème en dossiers et texte des boutons][recette-texte-archive] ;
- [Création, Vérification et Gestion][recette-direction-archive] ;
- [Ancienne vue composant de l'explorateur][recette-composant-archive] et [écarts relevés dans son suivi][suivi-composant-archive] ;
- [Parcours proposés pour les apports du marché][parcours-marche-archive].

Les documents archivés décrivent leur périmètre d'origine. Les règles
courantes viennent des spécifications et du référentiel. Les comparatifs
externes demandent une nouvelle vérification avant un choix de produit ou de
modèle.

## Archive

Sujets implémentés pour le périmètre retenu. Un sujet livré s'archive par la
skill `.agents/skills/archiver-un-sujet/SKILL.md` : ses documents inutiles sont
supprimés, et un lien figé sur un commit les retrouve. Les dossiers rangés
plus tôt dans `docs/notes/Archives/` passent par la même skill, un par un.
Leurs recettes Figma reportées restent dans leurs plans.

| Sujet | Utilité | Statut |
|---|---|---|
| [Pièces internes][pieces-internes] | Décrire dans le contrat de l'hôte toutes les variantes et propriétés d'une pièce interne (P22). | Implémenté et archivé ; la forme vit dans `docs/format/FORMAT.md` (contrat 15.0 et 15.1), la recherche, la forme figée `FORME-CONTRAT-15.md` et le plan restent, citées par le code, et les études se lisent au commit 17fd4ac7. |
| [Architect en structure libre][architect-en-structure-libre] | UCM Architect analyse un fichier en structure libre : il relie les variables des variantes d'un composant aux tokens de sa library, et ouvre les constats qui valent hors UCM, réglés par les déclarations de la Configuration (P46). | Implémenté et archivé ; la recherche, l'inventaire des constats et les maquettes restent, et le plan se lit au commit 004fb25a. Les recettes Figma sont dans la case 7.3 de P58. |
| [Noms libres des tokens][noms-libres-des-tokens] | Un nom de token de composant est lu dès que son dernier segment est un rôle ; Architect demande le sens d'un mot inconnu et retient la réponse (P55). | Implémenté et archivé ; la recherche et sa maquette restent, et le plan se lit au commit 3943087b. |
| [Sorties de l'Exporter][sorties-de-l'exporter] | Fichiers pour le code tirés de tokens.json : valeurs finales par mode, un fichier par type ou un seul, en TypeScript ou en JSON (P52). | Implémenté et archivé ; la recherche et ses maquettes restent, la forme vit dans `packages/kit/src/lecteurs/fichiers-de-sortie.mjs` et la page `FORMAT-TOKENS-UCM.html`, et le plan se lit au commit a1b552ee. |
| [Refonte de l'Exporter][refonte-de-l'exporter] | Pistes de refonte de l'interface d'UCM Exporter, justifiées, faites des seuls éléments du kit (P49). | Implémenté et archivé ; la recherche et ses maquettes restent, et le plan et les relevés se lisent au commit 84881df9. |
| [Constats plus précis][constats-plus-precis] | Les constats d'Architect et de Palettes nomment les modes, la variable visée, la palette source et la collection ; la carte du socle expose son état (P45). | Implémenté et archivé ; la recherche et ses maquettes restent, et le plan se lit au commit cf52516f. |
| [Styles liés à des variables périmées][styles-lies-a-des-variables-perimees] | Architect relie les styles locaux aux variables du fichier quand ils citent une variable renommée ou d'une ancienne library (P53). | Implémenté et archivé ; la recherche reste, et le plan se lit au commit fde24a8b. |
| [Remplacer Supernova][exporter-selection] | Modes Tokens et Composant de l'Exporter, choix des collections exportées et résolution des alias écartés (P23). | Implémenté et archivé ; la recherche reste, citée par le code, la forme vit dans `docs/format/FORMAT.md` et la lecture dans `packages/plugin-exporter/SPEC.md`, et le plan se lit au commit 389b2592. |
| [Styles en tokens][styles-en-tokens] | Publier les styles de texte, d’ombre et de dégradé en tokens composés (P47). | Implémenté et archivé ; la recherche et ses maquettes restent, la forme vit dans `docs/format/FORMAT.md`, et le plan se lit au commit 389b2592. |
| [Debug & Handoff Exporter][debug-&-handoff-exporter] | Fiabiliser l'Exporter et le format avant la séance client, et remettre au développeur l'export et une documentation du format (P50). | Implémenté et archivé ; la page vit dans `FORMAT-TOKENS-UCM.html`, générée par `docs/inventaire/tokens/`, et la recherche et le plan se lisent au commit 389b2592. |
| [Vitesse de l'Exporter][vitesse-de-l'exporter] | Sortir le calcul du mode Tokens du sandbox de Figma et garder la validité en direct du mode Composant (P48). | Implémenté et archivé ; la règle vit dans `packages/plugin-exporter/SPEC.md` et le circuit du Worker dans `packages/plugin-exporter/src/`, et la recherche et le plan se lisent au commit 01d61103. |
| [Sceau de validation][sceau-de-validation] | Empreinte du composant Figma et sceau qu'UCM Architect pose sur un composant validé, que l'Exporter relit avant de publier (P34). | Implémenté et archivé ; la règle vit dans `packages/plugin-architect/SPEC.md`, `packages/plugin-exporter/SPEC.md` et `packages/plugin-socle/src/sceau/`, et la maquette de la marque reste dans [le dossier][sceau-de-validation-dossier]. |
| [Inventaire à jour][inventaire-a-jour] | Écarts entre l’inventaire et les livraisons, panneau des variables, garde des sections (P44). | Implémenté et archivé ; la table section → sources vit dans `docs/inventaire/sources.json` et la relecture dans la skill `archiver-un-sujet`. |
| [Lisibilité des constats][lisibilite-des-constats] | Carte de constat commune aux trois plugins, phrases réécrites et page des constats générée (P43). | Implémenté et archivé ; la carte vit dans `packages/kit/src/referentiel/carte.ts` et `packages/kit/invariants/referentiel.md`, son rendu dans le socle. |
| [Langage visuel des mentions][langage-visuel-des-mentions] | Forme commune, portée par le kit, des mentions de variante, composant, layer et token dans les constats des plugins (P42). | Implémenté et archivé ; le modèle des mentions vit dans `packages/kit/src/referentiel/mentions.ts` et leur rendu dans le socle. |
| [Couleurs des pieces internes][couleurs-des-pieces-internes] | Juger les couleurs d'une pièce interne depuis son hôte, même analysée seule (P41). | Implémenté et archivé ; le jugement depuis l'hôte vit dans `packages/kit/src/controles/couleursDesPieces.ts` et `packages/kit/invariants/referentiel.md`. |
| [Constats du rapport de Button][constats-du-rapport-de-button] | Diagnostic du rapport d'UCM Architect sur Button du 4 décembre et plan des corrections du kit (P40). | Implémenté et archivé ; C93 et le seuil des garanties vivent dans `packages/kit/src/controles/` et `packages/kit/invariants/versionnage.md`. |
| [Tokens de taille du composant][tokens-de-taille-du-composant] | Lire un token de taille qui finit par son cran, et dire la forme attendue dans C32 (P39). | Implémenté et archivé ; la forme `Composant/Size/<cran>` vit dans `packages/kit/invariants/referentiel.md`. |
| [Couleur des icones posees][couleur-des-icones-posees] | Signaler une icône posée dans un composant qui garde la couleur d'aperçu du maître d'Icon (P38). | Implémenté et archivé ; C92 vit dans `packages/kit/src/controles/` et `packages/plugin-architect/invariants/explorateur.md`. |
| [Nommage des calques][nommage-des-calques] | Signaler les calques sans nom ou mal nommés d'un composant (P37). | Implémenté et archivé ; la recherche reste, citée par le code, et les règles C89 à C91 vivent dans `packages/kit/src/controles/` et leurs tests. |
| [Exporter sans controles][exporter-sans-controles] | Contrôles de l'Exporter à retirer, à garder ou à déplacer dans Architect (P33). | Implémenté et archivé ; la règle vit dans `packages/plugin-exporter/invariants/diagnostics.md` et la SPEC de l'Exporter. |
| [Fiabilisation d'Architect][fiabilisation-d'architect] | Rendre chaque constat d'Architect juste sur un composant réel, avec sa cause et son geste (P36). | Implémenté et archivé ; les règles vivent dans `packages/kit/src/controles/` et leurs tests. |
| [Chaîne UCM][chaine-ucm] | La visualisation de la chaîne dans l'inventaire et en plein écran, calculée depuis le dépôt (P29). | Implémenté et archivé ; le code vit dans `docs/inventaire/chaine/`, et la recherche et le plan se lisent au commit 3cb0ecdd. |
| [Parametres partages][parametres-partages] | Suivre chaque paramètre d'UCM de son producteur à son dernier lecteur, et garder chaque copie par un test (P27). | Implémenté et archivé ; `parametres.json` et son test restent dans le dossier, et [la recherche et le plan][parametres-partages-archive] se lisent au commit 7fe554c8. Les recettes Figma restantes sont dans `VALIDATIONS-MVP.md`. |
| [Roadmap de l'inventaire][roadmap] | Calculer l'état de chaque piste depuis son plan, afficher la Roadmap de l'inventaire et archiver les sujets terminés (P25). | Implémenté et archivé ; la recherche garde la procédure d'archivage et la convention de l'état calculé. |
| [Kits UCM et partage des données][kits] | Faire appliquer les mêmes conventions et protocoles par le kit et les plugins. | Implémenté. Le plan d'exécution termine les lots que l'ancien plan de conception laisse encore décochés. |
| [Référentiel UCM][referentiel] | Définir une seule fois les collections, modes, crans et termes partagés par les produits. | Implémenté. Les opérations Figma restantes relèvent de la recette. |
| [Guide des agents][agents] | Orienter les agents vers les fichiers utiles et réduire le volume de contexte à charger. | Implémenté. Le plan d'exécution remplace le découpage initial. |
| [Architecture des tokens multi-marques][multimarques] | Expliquer les collections et les alias pour composer les marques et les thèmes. | Référence et générateurs réalisés ; données à actualiser après un nouvel export. |
| [Règles dupliquées][regles-dupliquees] | Attribuer chaque règle à une seule fonction et empêcher ses copies divergentes. | Implémenté dans le plan Intégrité de la structure. |
| [Crans clairs, textes, variables et scopes][crans] | Harmoniser les fonds clairs et préserver la lisibilité des textes dans les thèmes. | Implémenté, comparaison pondérée des palettes comprise. Recette Figma reportée. |
| [UCM Architect : recette v1][architect-v1] | Corriger les constats de liaison et organiser le panneau du composant par élément. | Implémenté. Les comparaisons de galerie et la recette restent des validations. |
| [UCM Architect : recette v2][architect-v2] | Corriger les analyses et les parcours de préparation, de sélection et d'affichage des constats. | Implémenté. Les sous-lots du plan sont cochés. |
| [UCM Architect : règles manquantes][regles-manquantes] | Compléter une instance de règles en conservant les textes déjà rédigés. | Implémenté, reconstruction des sections comprise. Recette Figma reportée. |
| [UCM Architect : intégrité de la structure][integrite] | Repérer les variables absentes du thème et les cibles incorrectes, puis proposer les corrections certaines. | Implémenté. Recette Figma reportée ; quelques choix de présentation restent à arbitrer. |
| [Ancien Architect : architecture globale][ancien-architect] | Cadrer le rôle des outils avant leur réalisation. | Version minimale réalisée dans le référentiel, puis reprise par UCM Architect. Les propositions d'élargissement sont abandonnées. |
| [Ancien Architect : refonte][ancienne-refonte] | Revoir l'interface de normalisation et ses questions de vocabulaire. | Implémenté, puis intégré à UCM Architect. |
| [Ancien Architect : nomenclature][ancienne-nomenclature] | Rendre les questions de vocabulaire applicables aux renommages et les justifier par un corpus. | Code décidé implémenté. Audit des extractions et analyse de corpus abandonnés. |
| [Ancien Architect : corrections de recette][ancienne-recette] | Corriger les parcours et les constats de la refonte. | Implémenté. |
| [Ancien Architect : fiabilité][ancienne-fiabilite] | Préserver les noms et les protections lors des écritures et des changements de configuration. | Implémenté. |
| [Ancien Architect : groupes et variables][anciens-groupes] | Distinguer le nommage des dossiers de celui des variables. | Implémenté. |
| [Ancien Architect : historique][ancien-historique] | Retrouver et annuler le dernier lot de renommages depuis la Configuration. | Implémenté. |
| [Ancien Architect : vocabulaire][ancien-vocabulaire] | Appliquer les décisions de termes au moteur et aux produits qui le consomment. | Implémenté. |
| [Ancien Architect : noms de palettes][anciens-noms-palettes] | Préserver les noms de palettes à travers les lectures et les écritures des plugins. | Implémenté. |
| [Comparaison des outils de palettes][concurrence] | Choisir les améliorations utiles au parcours de création et de vérification des palettes. | Écriture des variables réalisée. Les autres apports sont abandonnés ; APCA attend WCAG 3. |

[kits]: https://github.com/Vassili-g/UCM-Toolkit/blob/c85cc18e/docs/notes/Recherches/Kits%20UCM%20et%20partage%20des%20donnees/PLAN-IMPLEMENTATION-FIABILITE.md
[referentiel]: https://github.com/Vassili-g/UCM-Toolkit/blob/c85cc18e/docs/notes/Recherches/R%C3%A9f%C3%A9rentiel%20UCM/PLAN-IMPLEMENTATION.md
[agents]: https://github.com/Vassili-g/UCM-Toolkit/blob/c85cc18e/docs/notes/Recherches/Guide%20des%20agents/PLAN-IMPLEMENTATION.md
[multimarques]: ./Archi%20Tokens%20Multi-marques/README.md
[regles-dupliquees]: https://github.com/Vassili-g/UCM-Toolkit/blob/c85cc18e/docs/notes/Recherches/R%C3%A8gles%20dupliqu%C3%A9es/README.md
[crans]: https://github.com/Vassili-g/UCM-Toolkit/blob/c85cc18e/docs/notes/Recherches/SUJETS%20IMPORTANTS%20%C3%A0%20trancher/PLAN-IMPLEMENTATION.md
[hub]: ./Hub%20UCM/PLAN-HUB-UCM.md
[palettes-v10]: ./Plugin%20Palettes/Recette%20v10/PLAN-IMPLEMENTATION-RECETTE-V10.md
[architect]: ./UCM%20Architect/3%20Plan/PLAN-IMPLEMENTATION.md
[architect-v1]: https://github.com/Vassili-g/UCM-Toolkit/blob/c85cc18e/docs/notes/Recherches/UCM%20Architect/4%20Recette%20v1/PLAN-IMPLEMENTATION-RECETTE-V1.md
[vitesse]: ./UCM%20Architect/5%20Vitesse%20de%20l'analyse/lots/README.md
[architect-v2]: https://github.com/Vassili-g/UCM-Toolkit/blob/c85cc18e/docs/notes/Recherches/UCM%20Architect/6%20Recette%20v2/PLAN-IMPLEMENTATION-RECETTE-V2.md
[regles-manquantes]: https://github.com/Vassili-g/UCM-Toolkit/blob/c85cc18e/docs/notes/Recherches/UCM%20Architect/7%20R%C3%A8gles%20manquantes/PLAN-IMPLEMENTATION-REGLES-MANQUANTES.md
[integrite]: https://github.com/Vassili-g/UCM-Toolkit/blob/c85cc18e/docs/notes/Recherches/UCM%20Architect/8%20Int%C3%A9grit%C3%A9%20de%20la%20structure/PLAN-IMPLEMENTATION.md
[ancien-architect]: ./Plugin%20Architect/README.md
[ancienne-refonte]: https://github.com/Vassili-g/UCM-Toolkit/blob/c85cc18e/docs/notes/Recherches/Plugin%20Architect/3%20Refonte/PLAN-IMPLEMENTATION.md
[ancienne-nomenclature]: https://github.com/Vassili-g/UCM-Toolkit/blob/b7083817/docs/notes/Recherches/Plugin%20Architect/4%20Nomenclature/PLAN-IMPLEMENTATION.md
[ancienne-recette]: https://github.com/Vassili-g/UCM-Toolkit/blob/c85cc18e/docs/notes/Recherches/Plugin%20Architect/5%20Recette/PLAN-IMPLEMENTATION.md
[ancienne-fiabilite]: https://github.com/Vassili-g/UCM-Toolkit/blob/c85cc18e/docs/notes/Recherches/Plugin%20Architect/5%20Recette/PLAN-FIABILITE.md
[anciens-groupes]: https://github.com/Vassili-g/UCM-Toolkit/blob/c85cc18e/docs/notes/Recherches/Plugin%20Architect/5%20Recette/PLAN-GROUPES-VARIABLES.md
[ancien-historique]: https://github.com/Vassili-g/UCM-Toolkit/blob/c85cc18e/docs/notes/Recherches/Plugin%20Architect/5%20Recette/PLAN-HISTORIQUE.md
[ancien-vocabulaire]: https://github.com/Vassili-g/UCM-Toolkit/blob/c85cc18e/docs/notes/Recherches/Plugin%20Architect/5%20Recette/PLAN-VOCABULAIRE.md
[anciens-noms-palettes]: https://github.com/Vassili-g/UCM-Toolkit/blob/c85cc18e/docs/notes/Recherches/Plugin%20Architect/5%20Recette/PLAN-NOMS-DE-PALETTES.md
[diff]: ./Diff%20Sémantique/PLAN-DIFF-SEMANTIQUE.md
[pieces-internes]: ./Pièces%20internes/RECHERCHE-PIECES-INTERNES.md
[comparateur-rendu]: ./Comparateur%20de%20rendu/RECHERCHE-COMPARATEUR-RENDU.md
[exporter-selection]: ./Plugin%20Exporter/RECHERCHE-SELECTION-ET-STYLE-DICTIONARY.md
[socle-intencial]: ./Socle%20intencial-library/PLAN-SOCLE-INTENCIAL-LIBRARY.md
[roadmap]: ./Roadmap/RECHERCHE-ROADMAP.md
[rendu]: ./Linter%20Dev/PLAN-CONFORMITE-RENDU.md
[implementeur]: ./Optimisation%20Tokens/README.md
[reduction]: ./Optimisation%20Tokens/Recherches/PLAN-REDUCTION-TOKENS.md
[concurrence]: ./Plugin%20Palettes/1%20Recherche%20initiale/RECHERCHE-CONCURRENCE-PALETTES.md
[evolutions]: ./Evolutions%20globales/PISTES-EVOLUTION.md
[spec-palettes]: ./Plugin%20Palettes/1%20Recherche%20initiale/RECHERCHE-PLUGIN-PALETTES.md
[module-linter]: ./Module%20linter/RECHERCHE-MODULE-LINTER.md
[parametres-partages]: ./Parametres%20partages/parametres.json
[parametres-partages-archive]: https://github.com/Vassili-g/UCM-Toolkit/blob/7fe554c8/docs/notes/Recherches/Parametres%20partages/RECHERCHE-PARAMETRES-PARTAGES.md
[palettes-ds-existant]: ./Palettes%20DS%20existant/RECHERCHE-PALETTES-DS-EXISTANT.md
[chaine-ucm]: https://github.com/Vassili-g/UCM-Toolkit/blob/3cb0ecdd/docs/notes/Recherches/Cha%C3%AEne%20UCM/RECHERCHE-CHAINE-UCM.md
[recreation-des-composants]: ./Recreation%20des%20composants/RECHERCHE-RECREATION-DES-COMPOSANTS.md
[construction-des-composants]: ./Construction%20des%20composants/RECHERCHE-CONSTRUCTION-DES-COMPOSANTS.md
[synchronisation-des-icones]: ./Synchronisation%20des%20icones/RECHERCHE-SYNCHRONISATION-DES-ICONES.md
[exporter-sans-controles]: https://github.com/Vassili-g/UCM-Toolkit/blob/cb520d0f/docs/notes/Recherches/Exporter%20sans%20controles/RECHERCHE-EXPORTER-SANS-CONTROLES.md
[corpus-de-composants]: ./Corpus%20de%20composants/RECHERCHE-CORPUS-DE-COMPOSANTS.md
[nommage-des-calques]: ./Nommage%20des%20calques/RECHERCHE-NOMMAGE-DES-CALQUES.md
[couleur-des-icones-posees]: https://github.com/Vassili-g/UCM-Toolkit/blob/cb520d0f/docs/notes/Recherches/Couleur%20des%20icones%20posees/RECHERCHE-COULEUR-DES-ICONES-POSEES.md
[tokens-de-taille-du-composant]: https://github.com/Vassili-g/UCM-Toolkit/blob/cb520d0f/docs/notes/Recherches/Tokens%20de%20taille%20du%20composant/RECHERCHE-TOKENS-DE-TAILLE-DU-COMPOSANT.md
[constats-du-rapport-de-button]: https://github.com/Vassili-g/UCM-Toolkit/blob/cb520d0f/docs/notes/Recherches/Constats%20du%20rapport%20de%20Button/RECHERCHE-CONSTATS-DU-RAPPORT-DE-BUTTON.md
[couleurs-des-pieces-internes]: https://github.com/Vassili-g/UCM-Toolkit/blob/cb520d0f/docs/notes/Recherches/Couleurs%20des%20pieces%20internes/RECHERCHE-COULEURS-DES-PIECES-INTERNES.md
[langage-visuel-des-mentions]: https://github.com/Vassili-g/UCM-Toolkit/blob/cb520d0f/docs/notes/Recherches/Langage%20visuel%20des%20mentions/RECHERCHE-LANGAGE-VISUEL-DES-MENTIONS.md
[sceau-de-validation]: https://github.com/Vassili-g/UCM-Toolkit/blob/dc93cca8/docs/notes/Recherches/Sceau%20de%20validation/RECHERCHE-SCEAU-DE-VALIDATION.md
[sceau-de-validation-dossier]: ./Sceau%20de%20validation/MAQUETTE-DESIGN-DE-LA-MARQUE.html
[lisibilite-des-constats]: https://github.com/Vassili-g/UCM-Toolkit/blob/53f445c7/docs/notes/Recherches/Lisibilit%C3%A9%20des%20constats/RECHERCHE-LISIBILITE-DES-CONSTATS.md
[inventaire-a-jour]: https://github.com/Vassili-g/UCM-Toolkit/blob/53f445c7/docs/notes/Recherches/Inventaire%20%C3%A0%20jour/RECHERCHE-INVENTAIRE-A-JOUR.md
[constats-plus-precis]: ./Constats%20plus%20pr%C3%A9cis/RECHERCHE-CONSTATS-PLUS-PRECIS.md
[architect-en-structure-libre]: ./Architect%20en%20structure%20libre/RECHERCHE-ARCHITECT-EN-STRUCTURE-LIBRE.md
[styles-en-tokens]: ./Styles%20en%20tokens/RECHERCHE-STYLES-EN-TOKENS.md
[vitesse-de-l'exporter]: https://github.com/Vassili-g/UCM-Toolkit/blob/01d61103/docs/notes/Recherches/Vitesse%20de%20l'Exporter/RECHERCHE-VITESSE-DE-L'EXPORTER.md
[refonte-de-l'exporter]: ./Refonte%20de%20l'Exporter/RECHERCHE-REFONTE-DE-L'EXPORTER.md
[sorties-de-l'exporter]: ./Sorties%20de%20l'Exporter/RECHERCHE-SORTIES-DE-L'EXPORTER.md
[styles-lies-a-des-variables-perimees]: ./Styles%20li%C3%A9s%20%C3%A0%20des%20variables%20p%C3%A9rim%C3%A9es/RECHERCHE-STYLES-LIES-A-DES-VARIABLES-PERIMEES.md
[sorties-a-deux-axes]: ./Sorties%20%C3%A0%20deux%20axes/RECHERCHE-SORTIES-A-DEUX-AXES.md
[noms-libres-des-tokens]: ./Noms%20libres%20des%20tokens/RECHERCHE-NOMS-LIBRES-DES-TOKENS.md
[defauts-des-reconstructions-a-froid]: ./D%C3%A9fauts%20des%20reconstructions%20%C3%A0%20froid/RECHERCHE-DEFAUTS-DES-RECONSTRUCTIONS-A-FROID.md
[fiabilisation-des-constats-en-mode-libre]: ./Fiabilisation%20des%20constats%20en%20mode%20libre/RECHERCHE-FIABILISATION-DES-CONSTATS-EN-MODE-LIBRE.md
[fidelite-de-figma-au-code]: ./Fid%C3%A9lit%C3%A9%20de%20Figma%20au%20code/RECHERCHE-FIDELITE-DE-FIGMA-AU-CODE.md
[constats-relies-au-tableau]: ./Constats%20reli%C3%A9s%20au%20tableau/RECHERCHE-CONSTATS-RELIES-AU-TABLEAU.md
[vitesse-d'architect]: ./Vitesse%20d'Architect/RECHERCHE-VITESSE-D'ARCHITECT.md
[demarrage-des-plugins]: ./D%C3%A9marrage%20des%20plugins/RECHERCHE-DEMARRAGE-DES-PLUGINS.md
[debug-&-handoff-exporter]: https://github.com/Vassili-g/UCM-Toolkit/blob/389b2592/docs/notes/Recherches/Debug%20%26%20Handoff%20Exporter/RECHERCHE-DEBUG-%26-HANDOFF-EXPORTER.md
[fiabilisation-d'architect]: https://github.com/Vassili-g/UCM-Toolkit/blob/797cfd49/docs/notes/Recherches/Fiabilisation%20d'Architect/RECHERCHE-FIABILISATION-D'ARCHITECT.md
[recette-qualite-archive]: https://github.com/Vassili-g/UCM-Toolkit/blob/202f46e/docs/notes/Recherches/Plugin%20Palettes/Recette%20CRITIQUE%20de%20qualit%C3%A9/PLAN-IMPLEMENTATION.md
[recette-moteur-archive]: https://github.com/Vassili-g/UCM-Toolkit/blob/202f46e/docs/notes/Recherches/Plugin%20Palettes/Recette%20moteur%20palettes/README.md
[recette-texte-archive]: https://github.com/Vassili-g/UCM-Toolkit/blob/202f46e/docs/notes/Recherches/Plugin%20Palettes/Texte%20des%20boutons/README.md
[recette-direction-archive]: https://github.com/Vassili-g/UCM-Toolkit/blob/202f46e/docs/notes/Recherches/Plugin%20Palettes/Int%C3%A9gration%20du%20march%C3%A9/07%20Direction%20simple/RECETTE-DIRECTION-SIMPLE.md
[recette-composant-archive]: https://github.com/Vassili-g/UCM-Toolkit/blob/202f46e/docs/notes/Recherches/Plugin%20Explorateur%20Tokens/Vue%20composant/RECETTE-VUE-COMPOSANT.md

[suivi-composant-archive]: https://github.com/Vassili-g/UCM-Toolkit/blob/202f46e/docs/notes/Recherches/Plugin%20Explorateur%20Tokens/Vue%20composant/SUIVI-VUE-COMPOSANT.md#écarts-avec-le-plan-ou-la-maquette-à-relire
[parcours-marche-archive]: https://github.com/Vassili-g/UCM-Toolkit/tree/202f46e/docs/notes/Recherches/Plugin%20Palettes/Int%C3%A9gration%20du%20march%C3%A9
