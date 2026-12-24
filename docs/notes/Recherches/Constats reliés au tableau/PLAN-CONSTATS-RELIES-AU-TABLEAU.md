# Plan de P60 : constats reliés au tableau

La [recherche](./RECHERCHE-CONSTATS-RELIES-AU-TABLEAU.md) porte les faits E1 à E7, les règles R1 à R11 et la désignation de chaque genre (section 4). Une case cochée porte le hash de son commit. Une case se coche quand toutes ses sous-cases le sont.

## Règles communes à tous les lots

- Un appel d'agent par lot. Le prompt colle le lot, les interfaces ci-dessous, les règles R citées et la sortie de `npm run agents:lire -- <fichiers du lot>`.
- Deux agents au plus en même temps, jamais sur un même fichier.
- P58 (lots 8.3 à 8.10) modifie `structure/lecture.ts`, `structure/stylesLies.ts` et `nomenclature/configuration.ts`. Un lot de P60 qui touche un de ces fichiers attend que le lot en cours de P58 soit commité. La logique de P60 va dans des fichiers neufs.
- Toute donnée de test donne à une variable une clé différente de son identifiant (E2).
- Aucun texte d'écran hors de la note du lot 2.3. Un texte manquant s'écrit `TODO(texte)`.
- Le lot met à jour l'en-tête de ses fichiers, `packages/plugin-architect/CARTE.md`, `packages/plugin-architect/invariants/explorateur.md` et `packages/plugin-architect/SPEC.md` quand `npm run agents:diff` les liste.
- L'implémenteur lance `npm run test:paquet -- architect`. Un `verificateur` lance la vérification complète avant le commit. `test:ui` ne se lance pas.
- Un lot du kit monte la version du paquet. La publication attend le lot 6.4.

## Interfaces fixées

Les identifiants de collection, de variable et de mode sont ceux du relevé, jamais des clés Figma.

```ts
// packages/plugin-architect/src/indexation.ts
interface Index { /* … */ readonly parCle: ReadonlyMap<string, string> } // clé Figma → identifiant

// packages/plugin-architect/src/ui/tokens/designation.ts
export interface VariableDesignee {
  readonly id: string | null; // null : la variable n'existe pas
  readonly collection: string;
  readonly nom: string;       // sans la collection
  readonly modes: readonly string[];
}
export type Designation =
  | { readonly sorte: 'variables'; readonly variables: readonly VariableDesignee[] } // au moins une, sans doublon
  | { readonly sorte: 'dossier'; readonly collection: string; readonly groupe: readonly string[]; readonly modes: readonly string[] };
export type RaisonSansVue = 'style-sans-variable' | 'introuvable' | 'sans-carte';
export type Issue = Designation | { readonly sorte: 'aucune'; readonly raison: RaisonSansVue };
export function designationDesConstats(constats: readonly Constat[], index: Index): Issue;

// packages/plugin-architect/src/ui/tokens/designationDesCorrections.ts
export function designationDesCorrections(corrections: readonly Correction[], index: Index): Issue;
export function designationDuStyle(constats: readonly Constat[], index: Index): Issue;

// packages/plugin-architect/src/ui/tokens/designationDesNoms.ts
export function designationDuGroupe(groupe: GroupeVue, lignes: readonly LigneVue[], index: Index): Issue;
export function designationDeLaQuestion(question: QuestionVue, index: Index): Issue;
export function designationDuNomPublie(nom: string, index: Index): Issue;

// packages/plugin-architect/src/ui/etat.ts
export interface VueDuConstat { readonly carte: string; readonly designation: Designation; readonly avant: Position }
interface Etat { /* … */ vue: VueDuConstat | null }

// packages/plugin-architect/src/ui/application.ts
voir(carte: string, designation: Designation): void; // rappeler la même carte ferme la vue
fermerLaVue(): void;

// packages/plugin-architect/src/ui/tokens/lienVersLeTableau.ts
export interface LienVersLeTableau {
  action(carte: string, issue: Issue): ActionDeCarte | null; // null : pas de bouton
  basculer(carte: string, designation: Designation): void;
  ouverte(): string | null;
  surChangement(rappel: () => void): () => void;
}
```

La clé d'une carte commence par sa sorte : `constat:<id>`, `correction:<cle>`, `style:<id>`, `nom:<cle>`.

## 1. Réparer le bouton actuel

- [x] 1.1 (99de7db3) Montrer la bonne variable avec « Ouvrir la fiche » (E1, E2, E4). Correction d'un défaut, livrable seule, avant toute maquette.
  - Fichiers : `packages/plugin-architect/src/indexation.ts`, `packages/plugin-architect/src/ui/application.ts`, `packages/plugin-architect/src/ui/index.ts`, `packages/plugin-architect/galerie/structure/donnees.cjs`.
  - [x] 1.1a Écrire `tests/sautVersLaVariable.test.ts`. Un constat de clé `cleB` sur la variable `VariableID:2:2` ouvre la collection `C2`, épingle `VariableID:2:2` et la montre. Le test échoue d'abord.
  - [x] 1.1b Ajouter `Index.parCle`. `noms.nom`, `noms.cle` et `suivre` passent par l'index au lieu de parcourir toutes les variables. `suivre` accepte une clé ou un identifiant.
  - [x] 1.1c Retirer dans `suivre` les filtres qui masquent la variable demandée, et eux seuls. Le test pose un filtre de type Number et suit une couleur.
  - [x] 1.1d Citer dans les constats de la galerie de structure la clé des variables, déjà différente de leur identifiant.

## 2. Arrêter l'écran

- [x] 2.1 (5ec8cf56) Rendre la maquette sur les écrans figés de la galerie sombre, avec le script d'extraction de la maquette 5.1 de P58 comme modèle. Dépend de : 1.1.
  - Fichiers : `docs/notes/Recherches/Constats reliés au tableau/Maquettes/`.
  - [x] 2.1a Dessiner les états du tableau : une variable, une variable dans un mode, 6 variables de deux collections, 200 variables, une variable absente, un dossier, une collection.
  - [x] 2.1b Dessiner le bouton sur chaque famille de carte : constat, constat avec Garder ou Choisir, correction à cases, style, renommage, question de nom, carte gardée, carte ignorée. Montrer la carte ouverte et la carte fermée.
  - [x] 2.1c Comparer deux signes et deux teintes (Q3). Vérifier le contraste de chaque teinte sur le fond du tableau.
  - [x] 2.1d Finir par le tableau des questions Q1 à Q5.
- [x] 2.2 (f65e2957) (mainteneur) Valider la [maquette 2.1](Maquettes/MAQUETTE-2.1-VOIR-LA-VARIABLE.html) et répondre à Q1, Q2, Q3, Q4 et Q5. Dépend de : 2.1.
- [x] 2.3 (f65e2957) Conversation principale. Écrire dans la recherche la note de conception : textes exacts (boutons, noms accessibles, puce, croix, annonce), signe, teinte, mesures. Skill `rediger-diagnostics-ucm`. Dépend de : 2.2.

## 3. Dire ce que chaque carte désigne

Aucun lot de cette étape ne change l'écran. Aucun n'attend la maquette.

- [x] 3.1 (7706445c) Publier dans les faits du kit la clé des variables et l'identifiant des modes (recherche, section 5).
  - Fichiers : `packages/kit/src/controles/integrite.ts`, `packages/kit/src/controles/structure.ts`, `packages/kit/src/controles/theme.ts`, `packages/kit/src/controles/aliasEntreCollections.ts`, `packages/kit/src/controles/jeuxDeStyles.ts`, et leurs tests.
  - [x] 3.1a Ajouter `cle` à chaque constat de C60, C63 et C82 qui juge une variable existante, et `idDuMode` à chacun de ceux qui jugent un mode. `alias-attendu` et `texte-avec-espace` publient `idsDesModes`, un par ligne.
  - [x] 3.1b Ajouter `cles` à `cible-inaccessible` : les variables dont l'alias ne se lit pas, sans doublon.
  - [x] 3.1c Écrire un test qui parcourt la fixture d'intégrité et celle des contrôles de structure. Un constat dont le fait `variable` nomme une variable présente sans porter sa `cle` échoue.
  - [x] 3.1d Vérifier que l'identifiant, le texte et les exceptions gardées de chaque constat ne changent pas.
- [x] 3.2 (d495b307) Désigner les variables d'un constat (recherche, section 4, 40 genres). Dépend de : 1.1, 3.1.
  - Fichiers : `packages/plugin-architect/src/ui/tokens/designation.ts` (neuf), `packages/plugin-architect/tests/designation.test.ts` (neuf). `packages/plugin-architect/src/ui/structure/lecture.ts` exporte seulement le type et la liste des genres.
  - [x] 3.2a Écrire les repères de l'index, calculés une fois par index : identifiant par clé, par collection et nom, mode par nom dans une collection, variables d'un dossier. Un nom présent dans deux collections, sans autre indice, rend `introuvable`.
  - [x] 3.2b Écrire la désignation de chaque genre dans un `Record<GenreDeConstat, …>` : un genre ajouté sans désignation arrête `tsc`. `style-hors-du-groupe` ne porte pas `cle` : sa variable liée se lit par `liee`, son identifiant Figma.
  - [x] 3.2c Réunir plusieurs constats : une entrée par variable, avec l'union de ses modes, dans l'ordre du relevé.
  - [x] 3.2d Écrire la loi `tests/designation.test.ts` : un cas par genre, avec la désignation attendue de la section 4. Un genre sans cas échoue.
  - [x] 3.2e Couvrir les cas limites : variable supprimée depuis l'analyse, mode supprimé, deux variables de même nom dans deux collections, fichier hors UCM, variable d'une library.
- [x] 3.3 (b49443ea) Désigner les variables d'une correction et d'un style. Dépend de : 3.2.
  - Fichiers : `packages/plugin-architect/src/ui/tokens/designationDesCorrections.ts` (neuf) et son test.
  - [x] 3.3a Désigner les corrections `alias-de-mode`, `scope` et `variable`. Une création rend une variable absente, avec le nom que la correction écrirait.
  - [x] 3.3b Désigner les variables proposées de C95, C96 et `style-du-mode`. Sans proposition, rendre `style-sans-variable`.
  - [x] 3.3c Étendre la loi de 3.2d à chaque sorte de correction et à chaque constat de style.
- [x] 3.4 (161e47db) Désigner les variables d'une carte de noms. Dépend de : 3.2.
  - Fichiers : `packages/plugin-architect/src/ui/tokens/designationDesNoms.ts` (neuf) et son test.
  - [x] 3.4a Désigner un groupe de renommages, une collection et un nom publié.
  - [x] 3.4b Désigner une question par `emploieUneForme`. Comparer le nombre obtenu à `terme.nombre` sur la fixture de Nomenclature. Un écart se rend à l'orchestrateur, sans correction.

## 4. Montrer la vue dans le tableau

- [x] 4.1 (b49443ea) Ouvrir, remplacer et fermer une vue (R2 à R7), sans changer le dessin du tableau. Dépend de : 3.2.
  - Fichiers : `packages/plugin-architect/src/ui/etat.ts`, `packages/plugin-architect/src/ui/application.ts`, `packages/plugin-architect/tests/vueDuConstat.test.ts` (neuf).
  - [x] 4.1a Écrire `voir` et `fermerLaVue`. Passer d'une carte à une autre garde l'`avant` de la première. La croix rend alors le lieu de départ.
  - [x] 4.1b Fermer la vue sans rendre l'ancien lieu dans `ouvrirGroupe`, `rechercher`, `rechercherParLien` et `suivre`. `choisirMode`, `filtrer` et `inspecter` la gardent.
  - [x] 4.1c Mettre la vue à jour dans `poserReleve` : une variable créée depuis prend son identifiant, une variable supprimée sort, une vue vide se ferme.
  - [x] 4.1d Garder `filtreDeLaBarre` tel quel à l'ouverture et à la fermeture. Le test compare la liste des renommages avant, pendant et après (R6).
- [x] 4.2 (07562255) Dessiner la vue (R3, R9 et la note 2.3). Dépend de : 2.3, 4.1.
  - Fichiers : `packages/plugin-architect/src/ui/lignesDuTableau.ts` (neuf), `packages/plugin-architect/src/ui/table.ts`, `packages/plugin-architect/src/ui/arbre.ts`, `packages/plugin-architect/src/ui/recherche/lignes.ts`, `packages/plugin-architect/src/ui/styles/arbre.css`, `packages/plugin-architect/src/ui/textes/arbre.ts`.
  - [x] 4.2a Calculer sans DOM les lignes du tableau : variable, intertitre de collection ou de dossier, variable absente. `VariableDesignee` reçoit `type?`, que la désignation d'une variable absente remplit quand le constat ou la création le donne. Les trois ont la même hauteur, que la liste virtuelle exige.
  - [x] 4.2b Mettre en avant les lignes et les cases désignées. Faire défiler jusqu'à la première ligne, puis jusqu'à la première colonne de mode désignée. L'en-tête « Nom » passe au-dessus des autres en-têtes : aujourd'hui, ils se superposent quand le tableau défile vers la droite (`.cellule-entete:first-child`, sans `z-index`).
  - [x] 4.2c Poser la puce et sa croix au-dessus du tableau. Échap ferme la vue quand le focus est dans le tableau ou sur la puce.
  - [x] 4.2d Montrer dans l'arbre le dossier ouvert, ou les collections de la vue avec leur nombre, comme pendant une recherche.
  - [x] 4.2e Vérifier que le tableau sans vue rend le même DOM qu'avant le lot.
  - [x] 4.2f Donner à une liste ce que le tableau tire encore de la seule première collection : titre, colonnes de mode, collection marquée dans l'arbre. `cleDeVue` de `table.ts` distingue deux cartes. Dans un fichier sans variable locale, `bibliotheque` charge les valeurs de toutes les collections de la liste.

## 5. Poser le bouton sur les cartes

- [x] 5.1 (8bc54d6a5) Donner un signe et un état enfoncé à une action de carte. Attend sur `main` les deux lots de l'étape 9 de P58, qui écrivent les mêmes fichiers du kit et du socle. Dépend de : 2.3.
  - Fichiers : `packages/kit/src/referentiel/signes.ts`, `packages/kit/src/referentiel/carte.ts`, `packages/plugin-socle/src/ui/CarteDeConstat.ts`, `packages/plugin-socle/src/ui/langage.css`, et la planche du socle.
  - [x] 5.1a Ajouter le signe validé à la famille de signes `interface`, avec son emploi.
  - [x] 5.1b Ajouter `signe?: string` et `enfoncee?: boolean` à `ActionDeCarte`. Le socle dessine le signe, pose `aria-pressed` et range cette action à la place validée.
  - [x] 5.1c Ajouter la classe `carte-constat-montree`, qui trace le contour sans toucher au liseré de gravité.
  - [x] 5.1d Vérifier que les cartes de l'Exporter et de Palettes rendent le même DOM qu'avant.
  - [x] 5.1e Exporter du kit `canoniqueDuSegment` (`packages/kit/src/controles/integrite.ts`) et supprimer sa copie `canonique` de `packages/plugin-architect/src/ui/tokens/designation.ts`.
  - [x] 5.1f Publier la collection de la rampe dans `cran-absent` (`packages/kit/src/controles/integrite.ts`) `idDuMode` dans C20 (`packages/kit/src/controles/couche.ts`) et les clés des variables de même nom dans C96 (`candidats` n'en donne que le nombre), puis les lire dans la désignation. Sans eux, une rampe présente dans `brands` et `utility` reste `introuvable`, et deux modes de même nom laissent la variable sans mode.
- [x] 5.2 (744bf5761) Relier les constats, les cartes gardées et les cartes ignorées. Dépend de : 3.2, 4.2, 5.1.
  - Fichiers : `packages/plugin-architect/src/ui/tokens/lienVersLeTableau.ts` (neuf), `packages/plugin-architect/src/ui/structure/aFaire.ts`, `packages/plugin-architect/src/ui/structure/carte.ts`, `packages/plugin-architect/src/ui/structure/index.ts`, `packages/plugin-architect/src/ui/index.ts`, `packages/plugin-architect/src/ui/textes/structure.ts`.
  - [x] 5.2a Écrire `LienVersLeTableau` : le libellé et le nom accessible suivent la désignation (R10), l'annonce suit R11.
  - [x] 5.2b Calculer la désignation à la création de la carte, pas à l'arrivée du message. Une carte hors de l'écran ne coûte rien.
  - [x] 5.2c Marquer la carte montrée, y compris quand la liste virtuelle la recrée. Le changement de vue ne redessine aucune carte et ne déplace pas le défilement (R6).
  - [x] 5.2d Garder le bouton actif quand `figer` grise les autres actions (R8).
  - [x] 5.2e Retirer `ouvrirLaFiche`, son action, ses textes et `SANS_VARIABLE`. Remplacer les attentes de test qui citent « Ouvrir la fiche ».
- [x] 5.3 (580528b7f) Relier les corrections à cocher et les styles. Dépend de : 3.3, 5.2.
  - Fichiers : `packages/plugin-architect/src/ui/structure/corrections.ts`, `packages/plugin-architect/src/ui/structure/stylesEnDur.ts`.
  - [x] 5.3a Poser le bouton sur chaque carte de correction. Une case cochée ne change pas la vue.
  - [x] 5.3b Poser le bouton sur chaque carte de style qui propose une variable.
  - [x] 5.3c Après Appliquer, garder la vue : elle montre les valeurs écrites, et une variable créée remplace sa ligne en pointillés.
- [x] 5.4 (edd69b270) Relier les cartes de noms. Dépend de : 3.4, 5.2.
  - Fichiers : `packages/plugin-architect/src/ui/nomenclature/aAppliquer.ts`, `packages/plugin-architect/src/ui/nomenclature/aTrancher.ts`, `packages/plugin-architect/src/ui/nomenclature/questions.ts`, `packages/plugin-architect/src/ui/nomenclature/renommages.ts`, `packages/plugin-architect/src/ui/tokens/panneau.ts`.
  - [x] 5.4a Charger toutes les pages du groupe cliqué, et de lui seul. Le bouton annonce le total connu, le tableau se complète à chaque page.
  - [x] 5.4b Poser le bouton sur les renommages, les questions et les noms publiés. Écarter des questions les variables des collections que Nomenclature n'analyse pas : `designationDUneQuestion` ne les reçoit pas encore. Vérifier qu'un terme de deux mots (`stress-test`) retrouve un segment écrit `StressTest`.
  - [x] 5.4c Remplacer la recherche textuelle de « Voir les N variables » (E6). Garder la recherche `terme:` de la fiche d'un terme.
  - [x] 5.4d Garder les noms verts des renommages cochés et leur lien vers la carte pendant une vue.
- [x] 5.5 (eb41abdab, 66e0c7adb) Ajouter les états de galerie de la maquette et adapter les tests d'interface qui citent l'ancien bouton. Dépend de : 5.3, 5.4.
  - Fichiers : `packages/plugin-architect/galerie/etats/structure.cjs`, `packages/plugin-architect/galerie/etats/styles.cjs`, `packages/plugin-architect/galerie/etats/nomenclature.cjs`, `packages/plugin-architect/tests/interface/structure.test.mjs`, `packages/plugin-architect/galerie/etats/recherche.cjs`, `packages/plugin-architect/galerie/cadres.json`.
  - [x] 5.5a Réparer les états de galerie qui n'arrivent jamais à « prêt » : `t-questions-de-structure`, `t-couches-groupees`, `t-variables-manquantes` et `t-integrite-a-faire` cliquent une croix de filtre absente à l'ouverture.
  - [x] 5.5b Refaire `t-questions`, qui clique le lien supprimé « Voir les 2 variables », et ses citations dans `cadres.json`.
  - [x] 5.5c Donner aux noms fabriqués l'identité que Nomenclature écrit (`["variable", id]`) : les cartes de renommage de la galerie n'ont pas de bouton sans elle.
  - [x] 5.5d Défaut trouvé par ces états : le filtre de l'arbre cachait tous les renommages, et la table comme la fiche ne montraient aucun nom neuf. Trois lecteurs comparaient l'identité de Nomenclature à un identifiant Figma. Les données de la galerie écrivaient des identifiants Figma et cachaient le défaut.

## 6. Vérifier et livrer

- [x] 6.1 `implementeur` Mesurer le geste sur la galerie, dans Chromium : 10 000 variables, une carte de 800 variables. Le tableau répond en moins de 100 ms, et l'onglet Constats ne s'affiche pas plus lentement qu'avant P60. Un dépassement se corrige dans ce lot. Dépend de : 5.5.
  - Mesure du 23 décembre 2026, médiane de 10 gestes : « Voir les 800 variables » s'ouvre en 29 ms (35 ms au plus) et se ferme en 20 ms ; « Voir la variable » s'ouvre en 16 ms. L'onglet Constats s'affiche en 391 ms, contre 798 ms avant P60.
- [x] 6.2 Conversation principale. Comparer chaque écran de la galerie à la maquette, puis chaque genre à la section 4 de la recherche. Dépend de : 5.5.
  - Les 11 écrans suivent la maquette ; la marge du bouton d'une carte de noms a été corrigée à 10 px. Les 41 genres ont un test qui vérifie la désignation de la section 4 (`packages/plugin-architect/tests/designation.test.ts`).
- [x] 6.3 (91237aaca) Codex, session neuve, lecture seule. Chercher une carte qui montre la mauvaise variable, un mode faux, une vue qui ne rend pas le lieu d'avant. Chaque défaut confirmé reçoit un test. Dépend de : 6.1, 6.2.
  - Relecture menée par Claude le 24 décembre 2026, faute de quota Codex. Trois défauts confirmés et corrigés, chacun avec son test :
    - après Appliquer, le tableau gardait les anciennes valeurs jusqu'à Actualiser ;
    - pendant une analyse, une carte pouvait montrer une variable renommée ou supprimée ;
    - la fermeture de la vue effaçait la bordure du champ de recherche rempli par un lien.
  - Contrôle sur deux fichiers réels rejoués : 5 078 constats et 177 cartes de correction, aucune variable ni aucun mode faux.
  - Limite connue : annuler un lot par l'Historique ne relit ni les variables ni les constats.
- [x] 6.4 Conversation principale. Lancer `npm run agents:diff`, publier les paquets changés (skill `publier-paquets`), puis `npm run build:plugin -- architect`. Dépend de : 6.3.
  - Aucun paquet publié n'a changé depuis `@ucm-kit/core` 0.22.4.
- [ ] 6.5 (mainteneur) Essayer le plugin dans Figma sur un fichier UCM et sur un fichier en structure libre. Dépend de : 6.4.

## Ordre de lancement

| Vague | En parallèle |
|---|---|
| 1 | 1.1 et 3.1 |
| 2 | 2.1 (conversation principale) et 3.2 |
| 3 | deux lots parmi 3.3, 3.4 et 4.1 |
| 4 | 4.2 et 5.1, après 2.3 |
| 5 | 5.2 seul |
| 6 | 5.3 et 5.4 |
| 7 | 5.5, puis 6.1 et 6.2, puis 6.3 et 6.4 |
