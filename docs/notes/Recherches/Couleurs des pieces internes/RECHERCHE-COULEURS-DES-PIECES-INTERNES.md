# Couleurs des pieces internes

Piste P41. UCM Architect juge les couleurs d'une pièce interne depuis le composant qui la pose, même quand le designer analyse la pièce seule.

## 1. Le constat de départ

Le mainteneur a analysé seule la pièce `.sizeWrapperButton` de Button (fichier « UCM Tests - Composants »). La pièce a l'axe `Size` et les booléens `Label`, `Icon-Left` et `Icon-Right`. Ses couleurs sont des gris en dur ou des variables hors du composant, et Button les remplace dans chaque variant. Architect a rendu dix constats et une carte :

- C85, information « pièce interne » : juste.
- La carte « .sizeWrapperButton n'a pas de tokens. Ses couleurs sont en dur ». `sansTokens` (`packages/plugin-architect/src/sandbox/analyse.ts`) compte les tokens au nom du sujet. Une pièce n'en a jamais, puisque ses couleurs réelles se lient aux tokens de l'hôte.
- C49, information : le contraste de `Suivant` n'est pas mesurable, car `Neutral/500` est illisible. La couleur est un aperçu que Button remplace, et le rapport de Button mesure `Suivant` à 3,82.
- C66 `couleur-hors-premier-plan`, deux fois : les icônes restent liées à `Icon/Color/icon`, la couleur propre d'Icon. Button la remplace.
- C66 `taille-differente`, quatre fois : la propriété `Size` d'Icon vaut Medium dans les variants Large et Small.
- C67 `icone-non-pilotee`, deux fois : aucune propriété d'échange d'instance de la pièce ne pilote ses icônes. `Icon-Left` et `Icon-Right` sont des booléens de visibilité.

## 2. Les deux sortes de pièces

La décision D2 de P22 ([DECISIONS-P22.md](../Pièces%20internes/DECISIONS-P22.md)) juge chaque couleur d'une pièce par emplacement, depuis l'hôte. `verdictDeLaCouleur` (`packages/kit/src/controles/couleursDesPieces.ts`) en est la seule source :

- réelle : la couleur est liée à un token de l'hôte (`estUnTokenDuComposantHote`) ;
- aperçu : chaque occurrence qui peut montrer la variante la repeint ;
- anomalie : tout autre cas, qui reçoit C87.

La décision D8 sépare deux sortes de pièces. Une pièce neutre reçoit ses couleurs de l'hôte en surcharge : c'est `.sizeWrapperButton`. Une pièce à couleur propre porte elle-même les axes qui changent sa couleur et lie son maître aux tokens de l'hôte : c'est `.Segment` dans `Groupe`, où l'hôte ne montre que 10 des 90 variantes de la pièce.

## 3. Décisions du mainteneur

1. Analysée seule, une pièce retrouve dans le fichier les composants qui la posent. Architect juge ses couleurs avec les tokens de cet hôte, selon D2. Une pièce interne n'est pas publiée, donc toutes ses instances sont dans le fichier. Un seul hôte : Architect le nomme en tête de l'analyse. Plusieurs hôtes : le designer choisit l'hôte de référence. Aucun hôte : Architect dit que les couleurs ne se jugent pas encore. Cette décision modifie D22, qui disait qu'une pièce seule n'a pas de propriétaire de tokens.
2. Le contraste d'une pièce se mesure sur toutes ses variantes, avec les tokens de l'hôte, et non seulement sur les variantes que l'hôte pose.
3. Une couleur en dur d'une pièce que l'hôte ne remplace pas reçoit C87. Aujourd'hui, le verdict D2 ne juge que les couleurs liées à un token (`packages/plugin-socle/src/composant/contract/jugementDesCouleurs.ts`), et C87 ne parcourt que les liaisons. Un test prouve d'abord le trou. Codex rédige le texte du nouveau cas.
4. Sans hôte retrouvé, les contrôles de couleur se taisent sur une pièce seule : C49, C50 mesuré, C66 couleur, C88, C92, et C87 sur une sous-pièce. C67 reste affiché, car il porte sur le choix de l'icône.
5. La carte « n'a pas de tokens » disparaît pour une pièce.
6. C66 ne compare plus la propriété `Size` d'une icône à la taille du variant de l'hôte. La règle venait de la proposition de Q-F6-1 (lot E8.1 de la Fiabilisation), acceptée en bloc, et deux échelles de composants différents ne se correspondent pas.
7. Le mainteneur ne veut pas adapter UCM à un composant hors UCM. `Groupe` sert de cas d'étude, pas de modèle de nommage.
8. Dans un variant, toute couleur visible vient d'un token de l'hôte, quel que soit le calque qui la porte. Seul un composant posé qui a ses propres couleurs (un Badge, un Avatar) garde les siennes ; une icône et une pièce neutre n'en ont pas. Le rapport de Button du 4 décembre à 17:09 montre le trou : les 180 tracés d'icône des 90 variants, posés dans `.sizeWrapperButton`, restent liés à `Icon/Color/icon` et ne reçoivent aucun C92. Le relevé (`packages/plugin-architect/src/releveDuComposant.ts`, `garderInchangees: estUneIconeCertaine(layer)`) ne garde les peintures inchangées que d'une icône posée directement dans le variant, et la pièce n'en est pas une. C49 mesure pourtant ces icônes (1,4 dans 36 variants). Une autre couleur d'une pièce neutre que l'hôte ne remplace pas reçoit C87 (décision 3).
9. C92 propose le token de l'hôte du variant : celui du rôle `icon` s'il existe, sinon celui du rôle `foreground`. La correction se fait quand ce candidat est unique. Pour un candidat `foreground`, le texte de la même occurrence, s'il y en a un, doit aussi être lié à ce token. Sinon C92 pose une question. Copier seulement le token du texte échouerait pour un composant sans texte et pour un composant dont l'icône a son token propre. Comme toute couleur visible changée, la correction arrive décochée.

## 4. Ce que la première revue de Codex a établi

- Une liaison à la collection `components` ne prouve pas qu'une couleur appartient à l'hôte. `Icon/Color/icon` est rangé dans `Components` et appartient à Icon.
- Trier les couleurs d'une pièce seule d'après leur liaison efface le verdict « anomalie » de D2. Sans hôte, le verdict reste indéterminé.
- C49 mesure les variantes de l'hôte et les calques visibles sous ses instances, pas toutes les variantes de la pièce (`packages/kit/src/controles/accessibilite.ts`).
- L'assemblage d'Architect appelle encore `constatsDesPieces` et `constatsDesInstances` quand le sujet est une pièce.
- Le commentaire de C85 (`packages/kit/src/controles/oublis.ts`) dit « le seul constat » d'une pièce seule, alors que le rapport en contient dix.

## 5. Coordination

- P37 ajoute la garde de pièce interne en tête de son contrôle des noms de calques (C89 à C91).
- P38 laisse C92 à cette piste.
- P39 et P40 laissent `typographie.ts` et `accessibilite.ts` libres. P40 tient `ancienneLibrary.ts`, `couche.ts`, `corrections.ts`, `releve.ts`, `constat.ts`, `releveDuComposant.ts` et `ecriture/liaisons.ts`.

## 6. Ce que la revue critique de Codex change

La [revue](./REVUE-CODEX.md) confirme les décisions et précise leur réalisation.

- Le trou des couleurs en dur est prouvé. Un fond en dur, lu et laissé visible par l'occurrence, rend 0 C87 au lieu de 1 (`_local/p41/codex/preuve-en-dur.test.ts`). Le jugement du socle ne parcourt que les tokens, et C87 exige une liaison : les deux se corrigent ensemble.
- Le jugement perd l'indice des peintures empilées. Deux fills d'un calque liés au même token reçoivent un seul verdict.
- Le nom de l'hôte ne suffit pas au verdict. Il faut les occurrences affichantes, leurs repeints, les axes exposés et les états, que le socle calcule déjà. La pièce réemploie donc l'analyse de l'hôte, sans recopier ce calcul.
- Le contexte d'hôte reste séparé de l'identité de la pièce. Renommer la pièce avec le nom de l'hôte désactiverait les gardes existantes.
- La recherche inverse passe par `getInstancesAsync` et `getMainComponentAsync`. Une recherche bornée, refusée ou interrompue ne prouve pas l'absence d'hôte.
- L'hôte choisi entre dans l'identité de l'analyse, sinon une reprise rendrait le verdict d'un autre hôte.
- C50 `sans-anneau`, C52, C30 et C34 restent justes sur une pièce seule (3 tests de `_local/p41/codex/gardes.test.ts`). La garde vise seulement les mesures de couleur.
- Le contrat 15.0 ne publie que des couleurs liées. Une anomalie en dur ne peut pas se publier « comme une couleur réelle » sans changer le format.
- Le texte de C87 dit « variante utilisée » pour une variante qu'aucune instance ne pose.

## Questions au mainteneur

Le mainteneur retient la recommandation de chaque question.

- Q1. Une couleur en dur en anomalie se publie-t-elle dans le contrat ? Recommandation : non dans cette piste. C87 la signale dans Architect, l'Exporter garde son diagnostic de couleur non transmise, et une publication des peintures libres demande sa propre conception et une décision de compatibilité.
- Q2. Quel fond pour une variante de pièce qu'aucune occurrence de l'hôte ne peut afficher ? Recommandation : le fond interne de la pièce quand il est opaque. Sinon, une information dit que le contraste n'est pas mesuré, sans emprunter le fond d'une variante voisine.
- Q3. La mesure de toutes les variantes garde-t-elle l'exclusion des états désactivés ? Recommandation : oui, avec leur nombre parmi les mesures exclues, comme C53 aujourd'hui.
- Q4. Le texte de C85 « Analysez le composant qui l'utilise » change selon l'issue de la recherche. Recommandation : Codex rédige les textes au lot 3.5, sur les propositions de la revue, et tu les valides.
