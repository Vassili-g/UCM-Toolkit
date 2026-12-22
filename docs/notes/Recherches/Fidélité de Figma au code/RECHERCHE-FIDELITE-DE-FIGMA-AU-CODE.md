# Fidélité de Figma au code

P59 regroupe les écarts qui font perdre ou changer une valeur entre Figma, le contrat et le code, et les méthodes à ajouter aux pistes du rendu, des corrections et du diff. Le [plan](./PLAN-FIDELITE-DE-FIGMA-AU-CODE.md) en tire les lots.

Chaque point dit d'où vient sa preuve :

- **exécuté** : un essai rend le défaut ;
- **lu** : le code ou la documentation d'UCM donne le défaut sans mesure ;
- **à mesurer** : le défaut dépend d'une réponse de Figma que personne n'a encore relevée pour UCM.

## Défauts à corriger

### F1. Lier une variable à une ombre peut effacer son spread

Preuve : lu, puis à mesurer. Architect lie un champ d'ombre par `setBoundVariableForEffect`, puis réécrit la liste des effets ([structure.ts](../../../../packages/plugin-architect/src/ecriture/structure.ts), `lierLeChampDeStyle` et la sorte `effets`). Dans un plugin, cette fonction de Figma peut rendre l'ombre avec un spread à 0, quel que soit le champ lié. Le designer accepte alors une correction de couleur et perd le spread de son ombre.

Le double de test ([figmaDeTest.ts](../../../../packages/plugin-architect/tests/figmaDeTest.ts)) garde le spread, donc aucun test ne peut voir la perte. La correction remet le spread d'avant après chaque liaison. Elle ne change rien si Figma le garde.

### F2. La parité annonce absente une prop qui existe

Preuve : exécuté. Le composant déclare `Base & ({ href: string } | { onClick: () => void; loading?: boolean })`, et le contrat déclare `loading`. L'adaptateur rend `manquantes: ["loading"]`. [parite.mjs](../../../../packages/adapter-typescript/src/parite.mjs) lit les membres par `getPropertiesOfType`, qui rend seulement les membres communs à toutes les branches d'une union. Un bouton qui est tantôt un lien, tantôt un bouton prend souvent cette forme.

### F3. La parité ne juge pas le type d'une prop de texte

Preuve : exécuté. Le contrat déclare `label` en `string`, le code le déclare en `number`, et l'adaptateur ne rend aucun écart. `verdictDeType` juge seulement `boolean` et `enum`.

### F4. Un gap négatif n'a pas d'équivalent CSS

Preuve : lu. Figma accepte un gap négatif, pour des avatars qui se chevauchent par exemple. L'[aide de disposition](../../../../packages/cli/aides/disposition.md) dit de recopier `gap` tel que publié. CSS refuse une valeur négative pour `gap` : le navigateur ignore la déclaration et les éléments ne se chevauchent plus.

### F5. Une ombre intérieure se décale sous une bordure comptée

Preuve : lu. Figma mesure une ombre intérieure depuis le bord du cadre. CSS la mesure depuis l'intérieur de la bordure. Sous une bordure publiée avec `inLayout`, l'ombre se rend donc trop loin, de l'épaisseur de la bordure. [FORMAT.md](../../../format/FORMAT.md) donne déjà cette règle pour les distances `inset`, et l'[aide des ombres](../../../../packages/cli/aides/ombre.md) ne la donne pas pour l'ombre intérieure.

## Réponses de Figma à mesurer

Chaque ligne décrit ce qu'UCM fait aujourd'hui et ce que la mesure peut changer.

| Point | Cas dans Figma | Ce qu'UCM fait | Risque |
|---|---|---|---|
| F6 | Un fill de cadre lié à une variable de couleur à 6 % d'opacité. Figma peut rendre 0,06 comme opacité du fill. | [unsupportedProperties.ts](../../../../packages/plugin-socle/src/composant/contract/unsupportedProperties.ts) compte toute opacité différente de 1 comme une perte et demande de relier le fill à une variable transparente. | Le designer a déjà fait ce que le message demande, et le message revient. |
| F7 | Un layer en Hug masqué par une propriété booléenne. Figma peut répondre `FIXED`. | [flexLayout.ts](../../../../packages/plugin-socle/src/composant/contract/flexLayout.ts), `menuDeDimensionnement`, corrige ce cas pour Fill, pas pour Hug. | Le code reçoit une taille fixe pour un layer qui suit son contenu. |
| F8 | Un layer en Fill tourné de 90°. Fill peut parler du côté du parent, pas de celui du layer. | `menuDeDimensionnement` ne lit pas la rotation. | La largeur et la hauteur s'inversent dans le code. |
| F9 | Une ombre avec spread sur un cadre sans fill ou qui ne rogne pas son contenu. Figma peut ne pas dessiner le spread. | L'Exporter publie le spread, et le code le rend. | Le code montre une ombre plus large que la maquette. |

## Méthodes à ajouter aux autres pistes

### M1. Prouver une correction du code par son rendu (P8)

L'agent mesure le composant, applique sa correction, puis mesure à nouveau. La correction est gardée si le champ demandé prend la valeur du contrat et si aucun autre champ ne change, dans toutes les variantes et dans les composants qui partagent la règle modifiée. Une mesure qui disparaît compte comme un changement. Sinon la correction est retirée et l'écart reste ouvert, avec les champs touchés.

La preuve utilise le comparateur de P10 et le navigateur de P20. Elle remplace la relecture de chaque ligne par la relecture des seuls écarts qui restent.

### M2. Se protéger des fausses mesures (P20)

La [recherche de P10](../Comparateur%20de%20rendu/RECHERCHE-COMPARATEUR-RENDU.md) couvre les polices demandées, la densité de pixels, les animations réduites et les vrais événements de survol, d'appui et de focus. Il reste ces cas, qui donnent un écart faux ou un accord faux :

| Cas | Effet sur la mesure | Protection |
|---|---|---|
| La police du contrat manque sur la machine. | Les largeurs de texte changent. | Rendre les longueurs qui dépendent du texte « non vérifiables », avec le nom de la police. |
| Un script change la mise en page après l'affichage. | Deux lectures diffèrent. | Lire après une image sans changement, avec une durée limite. |
| Le composant prend le focus à l'affichage. | La variante au repos montre le focus. | Retirer le focus avant de mesurer. |
| Une barre de défilement occupe 15 px. | La largeur dépend de la machine. | Neutraliser `scrollbar-gutter` dans la page de mesure. |
| Le thème vient d'un provider absent. | Tous les tokens prennent leur valeur de secours. | Déclarer le provider dans la configuration. Signaler un token sans valeur dans la page. |
| La feuille compilée est plus ancienne que les sources. | La mesure porte sur l'ancien code. | Refuser la mesure et nommer la feuille. |
| Une animation sans fin tourne. | La valeur dépend de l'instant. | Lire l'animation à un instant fixe. |
| Le composant remplit son parent. | Sa largeur dépend de la page. | Voir M3. |

### M3. Donner une largeur de montage aux composants qui remplissent leur parent (P9, P20)

Un composant en Fill n'a pas de largeur propre. La story et la mesure lui donnent la largeur du variant dans Figma, et le rapport cite cette largeur. Aucun document de P9, P10 ou P20 ne traite ce cas.

### M4. Dire un écart une fois par condition (P20)

Un même défaut de padding sur 90 variantes donne une ligne, « `size: small`, toutes couleurs », et non 90. `variantsDeLHote` ([vues-resolues.mjs](../../../../packages/cli/src/vues-resolues.mjs)) calcule déjà cette condition pour `ucm guide`. Le rapport la reprend par extraction chez un propriétaire commun.

### M5. Comparer les images après les mesures (P20)

Une image se compare à la maquette seulement si toutes les mesures concordent. Elle signale alors ce que le contrat ne décrit pas, comme une icône fausse aux bonnes dimensions. Ce signal demande une relecture et ne bloque pas la demande de fusion.

### M6. Reconnaître une valeur de variant renommée (P11)

Quand le designer renomme `medium` en `md`, le [plan du diff](../Diff%20Sémantique/PLAN-DIFF-SEMANTIQUE.md) rend un retrait et un ajout. Sa décision D5 interdit de déduire un renommage de ces deux faits. Le `nodeId` de chaque variant apporte une preuve distincte : tous les variants `medium` d'avant portent `md` après, avec les mêmes identifiants et les mêmes autres axes. Le diff peut alors ajouter la mention « renommage probable » à côté des deux faits, sans les retirer. Un variant supprimé puis recréé change d'identifiant et ne reçoit pas la mention.

## Écarté

- **Écrire dans Figma depuis le code.** Le sens va de Figma au code ([CONCEPT.md](../../../../CONCEPT.md)).
- **Réduire le contrat à des règles.** Chaque variant se lit seul aujourd'hui, et une règle demanderait à chaque lecteur de la développer.
- **Ranger une image de la maquette dans le contrat.** Le contrat ne porte aucun asset.
- **Comparer la valeur par défaut du code à celle du contrat.** [FORMAT.md](../../../format/FORMAT.md) dit que ce sont deux décisions distinctes.
- **Traduire les noms de props entre le contrat et le code.** Le designer et le développeur s'accordent sur le nom, et Figma l'enregistre.
- **Avertir pour tout cadre qui rogne son contenu.** Figma active ce réglage sur chaque nouveau cadre. L'Exporter avertit déjà quand un enfant visible est coupé.
- **Mesurer un échantillon de variantes.** Sur le Button de recette, une sélection d'un cas sur trois garde une seule des trois tailles. Les 270 cas restent la référence.
