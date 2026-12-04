# Tokens de taille du composant

Cette recherche suit la piste P39. Le [plan](./PLAN-P39.md) en tire les lots.

## 1. Le constat de départ

Le rapport d'UCM Architect sur un composant `Icon` rend quatre C32 `nom-illisible`, sur `Icon/Size/sm`, `Icon/Size/base`, `Icon/Size/lg` et `Icon/Size/xl`. Les liaisons sont justes : chaque variant de `Size` (Small, Medium, Large, Extra Large) lie sa largeur et sa hauteur au token de son cran.

La forme `components:size` de `packages/kit/src/referentiel/architecture.ts` exige une propriété en dernier segment (`REGISTRE_PROPRIETES_COMPOSANT` : `width`, `height`, `radius`, `icon-size`…). Dans `Icon/Size/sm`, le cran `sm` occupe cette place, donc la grammaire refuse le nom. Le mainteneur n'avait pas validé cette règle, et aucun designer ne la connaît.

La carte de C32 dit « Le plugin ne lit pas le nom du token » (`packages/plugin-architect/src/ui/textes/ignores.ts`). Elle ne donne ni la forme attendue ni un exemple.

`Icon/Color/inherit` relève de la piste P38. Le mainteneur renomme la variable `Icon/Color/icon`, qui passe déjà la forme `components:color`.

## 2. Décisions

| Question | Décision |
|---|---|
| Un token de taille peut-il finir par son cran ? | Oui. `Composant/Size/<cran>` désigne une longueur du composant. Elle vaut pour les champs que le designer lie au token (largeur, hauteur ou les deux) ; le nom n'impose pas un carré. |
| `base` | Admis comme écriture du cran Medium, comme dans Tailwind. Aucun renommage proposé, dans aucune collection. Le kit emploie déjà `base` dans la typographie (`REGISTRE_VALEURS_TYPOGRAPHIQUES`). |
| `Icon/Size/Small`, mot entier en dernier | C10 propose `sm`. Le dernier segment prend l'abréviation (`packages/kit/invariants/referentiel.md`). |
| `Composant/Size/<élément>/<cran>` | Hors de cette piste. Avec un élément, le nom ne dit pas ce qui est mesuré. |
| Mots de mesure dans un chemin de trois segments | `Button/Size/radius` reste lu comme la propriété `radius`, même si une valeur de variant s'appelle `radius`. |
| Ignorés du fichier | Chaque C32 garde son identifiant `C32:<clé>`. Le regroupement se fait dans l'affichage seulement. |

Les quatre premières lignes sont du mainteneur. Les deux dernières suivent les recommandations de la critique de Codex.

## 3. Critique de Codex

Codex a sondé le plan sur des relevés fabriqués, sources du kit modifiées en mémoire (27 assertions). Il juge la forme exacte à trois segments juste, et le plan à corriger sur six points.

- Collision des mots de mesure. Avec une valeur de variant `radius`, la forme exacte rend `Button/Size/radius` ambigu, et le lecteur du composant choisit la taille. La forme doit refuser les termes de propriété à la place du cran.
- Écritures entières. `Extra-Large` ne reçoit pas C10, et Nomenclature le renomme `extra-lg`. Le registre des tailles doit reconnaître les formes entières (`extra-large` pour `xl`).
- C15. Une liaison d'un variant Large vers `xl` échappe à C15 : la comparaison avec l'axe se fait dans un sens, celle avec le variant dans l'autre. Ce défaut existe déjà ; la forme lisible le rend visible. Les mêmes formes entières le corrigent.
- Alias de layout. `proprieteDuToken` (`packages/kit/src/controles/remplacantDAlias.ts`) rend le dernier segment quand le token n'a pas de propriété. Le mode Tokens et le chargement des valeurs l'appellent sans lecture du composant. La reconnaissance de la longueur doit être partagée, garder la priorité d'une propriété explicite, et ne rien proposer pour un suffixe inconnu sans contexte.
- Constats qui apparaissent. Une fois les noms lus, les contrôles de taille s'appliquent : C24 propose les liaisons manquantes, C63 signale une taille qui change selon le mode, C7 et C33 signalent un cran sans token. Ces constats sont justes.
- Carte regroupée. Une clé de groupe seule n'affiche que le premier token. La carte doit nommer chaque token du groupe, séparer couleur et taille, et laisser hors du groupe un constat qui porte une correction.

Risque accepté : un nom auquel manque sa mesure par erreur (`Button/Size/Large` au lieu de `Button/Size/Large/radius`) devient lisible et n'est plus signalé.

## 4. Second rapport d'Icon

Le mainteneur a ajouté la propriété d'échange `Glyph` au calque `glyph`, posé les règles d'usage et renommé la variable de couleur dans la library. Le second rapport garde les quatre C32 de taille et rend deux constats nouveaux. Le rejeu des deux captures par `packages/plugin-architect/scripts/recette.ts`, avec le même code, montre que la différence vient du fichier.

- C43 et les deux C42 ont disparu. Le bloc de règles existe, et le calque `glyph` est maintenant une icône certaine (`estUneIconeCertaine`, propriété d'échange au nom d'icône) dont l'intérieur n'est plus publié.
- Le C32 de couleur a disparu. La library porte déjà `Icon/Color/icon` sous la même clé ; la copie importée dans le fichier garde l'ancien nom tant que la mise à jour n'est pas acceptée.
- C67 (info) dit qu'Architect ne lit pas les icônes permises de `Glyph`. Le fait est juste, mais le designer ne peut rien en faire. Lire les valeurs préférées n'apporterait presque rien : le contrat les publie comme une recommandation, une icône hors liste reste légitime, et P32 fera de la library d'icônes synchronisée la source des icônes employées. Le mainteneur décide de masquer cette information dans le panneau ; elle reste dans le rapport de débogage.
- C66 `autre-composant` accuse le calque `glyph` de ne pas être une instance du composant Icon. C'est faux : dans le composant Icon lui-même, le glyphe est le dessin de la library, il ne peut pas être une instance d'Icon. `controlerLesIcones` (`packages/kit/src/controles/typographie.ts`) ne distingue pas le composant analysé. `motDIconeCertainDansLeNom` reconnaît `Icon` et refuse `IconButton` : elle désigne le composant d'icône sans toucher aux hôtes.

## Questions au mainteneur

Aucune.
