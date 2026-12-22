# Fidélité de Figma au code

P59 regroupe les écarts qui font perdre ou changer une valeur entre Figma, le contrat et le code, et les méthodes à ajouter aux pistes du rendu, des corrections et du diff. Le [plan](./PLAN-FIDELITE-DE-FIGMA-AU-CODE.md) en tire les lots.

Chaque point dit d'où vient sa preuve :

- **exécuté** : un essai rend le défaut ;
- **lu** : le code ou la documentation d'UCM donne le défaut sans mesure ;
- **à mesurer** : le défaut dépend d'une réponse de Figma que personne n'a encore relevée pour UCM.

## Défauts à corriger

### F1. Lier une variable à une ombre peut effacer son spread

Preuve : lu, puis à mesurer. Architect lie un champ d'ombre par `setBoundVariableForEffect`, puis réécrit la liste des effets ([structure.ts](../../../../packages/plugin-architect/src/ecriture/structure.ts), `lierLeChampDeStyle` et la sorte `effets`). Dans un plugin, cette fonction de Figma peut rendre l'ombre avec un spread à 0, quel que soit le champ lié. Le designer accepte alors une correction de couleur et perd le spread de son ombre.

Le double de test ([figmaDeTest.ts](../../../../packages/plugin-architect/tests/figmaDeTest.ts)) garde le spread, donc aucun test ne peut voir la perte. La correction remet le spread d'avant après chaque liaison. Elle ne change rien si Figma le garde. Le relevé du 22 décembre confirme la perte : lier la couleur, le rayon ou le décalage remet le spread à 0, et lier le spread le garde.

### F2. La parité annonce absente une prop qui existe

Preuve : exécuté. Le composant déclare `Base & ({ href: string } | { onClick: () => void; loading?: boolean })`, et le contrat déclare `loading`. L'adaptateur rend `manquantes: ["loading"]`. [parite.mjs](../../../../packages/adapter-typescript/src/parite.mjs) lit les membres par `getPropertiesOfType`, qui rend seulement les membres communs à toutes les branches d'une union. Un bouton qui est tantôt un lien, tantôt un bouton prend souvent cette forme.

### F3. La parité ne juge pas le type d'une prop de texte

Preuve : exécuté. Le contrat déclare `label` en `string`, le code le déclare en `number`, et l'adaptateur ne rend aucun écart. `verdictDeType` juge seulement `boolean` et `enum`.

### F4. Un gap négatif n'a pas d'équivalent CSS

Preuve : lu. Figma accepte un gap négatif, pour des avatars qui se chevauchent par exemple. L'[aide de disposition](../../../../packages/cli/aides/disposition.md) dit de recopier `gap` tel que publié. CSS refuse une valeur négative pour `gap` : le navigateur ignore la déclaration et les éléments ne se chevauchent plus.

### F5. Une ombre intérieure se décale sous une bordure comptée

Preuve : lu. Figma mesure une ombre intérieure depuis le bord du cadre. CSS la mesure depuis l'intérieur de la bordure. Sous une bordure publiée avec `inLayout`, l'ombre se rend donc trop loin, de l'épaisseur de la bordure. [FORMAT.md](../../../format/FORMAT.md) donne déjà cette règle pour les distances `inset`, et l'[aide des ombres](../../../../packages/cli/aides/ombre.md) ne la donne pas pour l'ombre intérieure.

### F10. Deux Fill côte à côte n'ont pas la même largeur

Preuve : exécuté dans Chromium. Figma partage la place à parts égales entre deux enfants en Fill. L'[aide de disposition](../../../../packages/cli/aides/disposition.md) et l'[aide des dimensions](../../../../packages/cli/aides/dimensions.md) font écrire `flex-grow: 1` seul. Dans une ligne de 400 px, les textes « OK » et « Un libellé nettement plus long » donnent alors 118 et 282 px. `flex: 1 1 0` avec `min-width: 0` donne 200 et 200. Sous `flex-wrap: wrap`, `flex-grow: 1` envoie aussi un texte long à la ligne suivante.

Sous un parent en Hug, `flex: 1 1 0` écrase le contenu. Ce cas garde `flex-grow: 1`.

### F11. Un cadre arrondi qui rogne perd ses coins dans le code

Preuve : exécuté. Un cadre au rayon de 12 px rogne un enfant plein aux coins carrés. `reglagesVisuelsNonPortes` ne rend aucune perte, car [unsupportedProperties.ts](../../../../packages/plugin-socle/src/composant/contract/unsupportedProperties.ts) compare des rectangles sans regarder le rayon. Le contrat ne publie pas la découpe. Une image en haut d'une carte sort donc avec des coins carrés, sans avertissement.

### F12. La parité refuse des types React corrects

Preuve : exécuté sur [parite.mjs](../../../../packages/adapter-typescript/src/parite.mjs).

| Contrat | Code | Verdict |
|---|---|---|
| booléen | `boolean \| "indeterminate"` | type incorrect |
| enum `1`, `2`, `3` | `1 \| 2 \| 3` | type incorrect |
| enum `true`, `false` | `boolean` | type incorrect |
| tout contrat | composant écrit en classe | fonction absente |

Le troisième cas suit [FORMAT.md](../../../format/FORMAT.md), qui garde cet axe en enum de chaînes. La parité acceptera aussi `boolean` (décision 1).

### F13. `selected` donne toujours `aria-selected`

Preuve : lu. [vocabulaire.ts](../../../../packages/kit/src/referentiel/vocabulaire.ts) donne le sélecteur `[aria-selected="true"]` à tout état `selected`, et l'[aide des états](../../../../packages/cli/aides/etats.md) dit de l'employer tel quel. `aria-selected` vaut pour un onglet ou une option de liste. Un bouton bascule emploie `aria-pressed`, une case à cocher et un bouton radio emploient `aria-checked` ou `:checked`.

### F14. Les aides confondent le texte d'illustration et le texte final

Preuve : lu. Dans Figma, la distinction existe. Architect demande au designer si un texte sans propriété doit être modifiable ou s'il reste toujours le même (C104, case 2.3 de [P57](../Défauts%20des%20reconstructions%20à%20froid/PLAN-DEFAUTS-DES-RECONSTRUCTIONS-A-FROID.md)). Le contrat la garde aussi, car seul un texte modifiable y a une prop. Les aides que lit le développeur disent le contraire dans les deux cas.

| Texte dans Figma | Sens | Ce que l'aide fait écrire | Ce qu'il faut écrire |
|---|---|---|---|
| Avec une propriété de texte | illustration, l'application donne le vrai texte | [composant.md](../../../../packages/cli/aides/composant.md) recopie « Label » comme défaut de la prop. L'application affiche « Label » si le développeur oublie le texte. | Une prop sans défaut. Le guide montre « Label » comme exemple. |
| Sans propriété de texte | final, toujours le même | [echantillon.md](../../../../packages/cli/aides/echantillon.md) en fait un contenu « que l'appelant remplace ». L'agent invente une prop, comme sur Alert (D8 de P57). | Le texte tel quel dans le code, sans prop. |

Un texte final qui change d'un variant à l'autre s'écrit tel quel dans chaque variant.

Un troisième cas n'a pas de question. Quand l'hôte écrit un texte dans une instance posée, par exemple « Fermer » dans un Button, Architect ne juge pas ce texte ([textesSansPropriete.ts](../../../../packages/plugin-architect/src/textesSansPropriete.ts)). Si l'instance n'est pas exposée, le contrat de l'hôte n'a pas de prop pour lui, et le texte compte comme final sans que le designer l'ait dit.

### F15. Le contrat ne dit pas quelle version du plugin l'a écrit

Preuve : lu. `meta` porte la version du format et la date d'export ([publication.ts](../../../../packages/plugin-socle/src/composant/contract/publication.ts)). Une correction de lecture dans le plugin ne change pas la version du format. Rien ne désigne alors les contrats à réexporter.

## Réponses de Figma à mesurer

Chaque ligne décrit ce qu'UCM fait aujourd'hui et ce que la mesure peut changer.

| Point | Cas dans Figma | Ce qu'UCM fait | Risque |
|---|---|---|---|
| F6 | Un fill de cadre lié à une variable de couleur à 6 % d'opacité. Figma peut rendre 0,06 comme opacité du fill. | [unsupportedProperties.ts](../../../../packages/plugin-socle/src/composant/contract/unsupportedProperties.ts) compte toute opacité différente de 1 comme une perte et demande de relier le fill à une variable transparente. | Le designer a déjà fait ce que le message demande, et le message revient. |
| F7 | Un layer en Hug masqué par une propriété booléenne. Figma peut répondre `FIXED`. | [flexLayout.ts](../../../../packages/plugin-socle/src/composant/contract/flexLayout.ts), `menuDeDimensionnement`, corrige ce cas pour Fill, pas pour Hug. | Le code reçoit une taille fixe pour un layer qui suit son contenu. |
| F8 | Un layer en Fill tourné de 90°. Fill peut parler du côté du parent, pas de celui du layer. | `menuDeDimensionnement` ne lit pas la rotation. | La largeur et la hauteur s'inversent dans le code. |
| F9 | Une ombre avec spread sur un cadre sans fill ou qui ne rogne pas son contenu. Figma peut ne pas dessiner le spread. | L'Exporter publie le spread, et le code le rend. | Le code montre une ombre plus large que la maquette. |
| F16 | Une ombre intérieure sur un cadre sans fill, et une ombre portée sur un cadre sans fill qui rogne. Figma peut ne dessiner aucune des deux. | L'Exporter publie l'ombre. | Le code montre une ombre absente de la maquette. |
| F17 | Un cadre en Hug dont tous les enfants sont masqués, absolus ou absents. Figma peut garder la taille précédente. | `flexLayout.ts` publie `fit-content`. | Le cadre se réduit à son padding dans le code. |
| F18 | Un texte lié par Architect à une variable de couleur transparente. Figma peut afficher le texte plein. | [structure.ts](../../../../packages/plugin-architect/src/ecriture/structure.ts) lie la couleur sans relire l'opacité. | Une correction acceptée change la couleur affichée. |
| F19 | Une police variable à la graisse 450. Figma peut rendre la graisse du style nommé. | L'Exporter publie `fontWeight` tel que lu. | Le texte est plus fin ou plus gras que la maquette. |
| F20 | Une instance dont le composant principal est supprimé. Figma peut encore rendre ce composant. | [composedComponents.ts](../../../../packages/plugin-socle/src/composant/contract/composedComponents.ts) ne teste pas la suppression. | Le contrat compose un composant qui n'existe plus. |

### Relevé du 22 décembre 2026

Le mainteneur a lancé [le relevé](./releve-figma/) dans Figma, qui a rendu 43 mesures. Les tests du socle et du kit reprennent ces réponses.

| Point | Réponse de Figma | Suite |
|---|---|---|
| F1 | Lier la couleur, le rayon ou le décalage remet le spread à 0. Lier le spread le garde. | La case 1.1 suffit. |
| F6 | Un fill lié à une variable à 6 % rend une opacité de 0,06, même s'il était à 50 % avant la liaison. Figma le dessine à 5,88 %. | Corrigé (2.3). |
| F7 | Un cadre en Hug masqué garde sa réponse. Un layer en Fill masqué répond `FIXED` et garde `layoutGrow` ou `layoutAlign`. Un texte masqué répond `FIXED` sur ses deux axes, et `textAutoResize` reste juste. | Corrigé pour le texte (2.4). Le cadre en Hug est démenti, et le Fill était déjà lu. |
| F8 | Sur un layer tourné de 90°, les menus parlent des axes du parent. Fill horizontal étire la hauteur du layer, Fill vertical sa largeur. | Corrigé (2.4). Le sceau d'Architect (`taillesFixes`) garde l'ancienne lecture : la changer périmerait les sceaux posés, et aucune capture ne contient de layer tourné. |
| F9 | Le spread d'une ombre portée se dessine sur un rectangle avec fill et sur un cadre avec fill qui rogne. Il ne se dessine pas sur un cadre avec fill qui ne rogne pas, ni sur un cadre sans fill. | Avertissement (2.5). |
| F16 | Un cadre sans fill et sans enfant ne dessine aucune ombre, portée ou intérieure. Avec un enfant, l'ombre suit l'enfant. Avec un fill, elle suit le cadre. | Avertissement (2.6). |
| F17 | Un cadre en Hug dont le seul enfant est masqué, absolu ou supprimé garde 76 × 46 px. Son padding seul donnerait 16 × 16 px. | Avertissement (2.6). |
| F18 | Un texte lié à une variable transparente prend l'opacité de la variable. | Démenti, aucun code. |
| F19 | Une graisse de 450 se lit 450 et se dessine entre 400 et 500. | Démenti, aucun code. |
| F20 | L'instance d'un composant supprimé rend encore ce composant, avec `removed` à `false` et aucun parent. | Avertissement (2.6). |

Le relevé ne mesure pas ces cas :

- une opacité posée après la liaison du fill ;
- un fill à 50 % lié à une variable opaque ;
- un layer en Hug tourné de 90° ;
- une ombre sur un cadre qui a un stroke et aucun fill ;
- le parent d'un jeu de variants supprimé.

L'opacité posée après la liaison garde son avertissement si elle diffère de celle de la variable. Un parent que Figma n'expose pas ne donne aucun avertissement.

Sur 7 captures réelles, toutes les opacités des fills liés (0,08, 0,12 et 0,4) égalent celle de leur variable. Un seul composant principal supprimé apparaît, `.focusRipple` dans Button. L'ombre qui suit les enfants touche 32 variants de Button, dont la racine n'a pas de fill : son rayon est de 0 et celui de `.sizeWrapperButton` de 4.

### F21. La couleur d'une variable à 0 % manque dans le contrat

L'Exporter écartait un fill ou un stroke dont l'opacité est de 0. Figma rend cette opacité pour une variable transparente à 0 % (F6). Le contrat ne citait donc pas la variable, alors qu'elle peut être visible dans un autre mode.

La capture du 16 décembre montre le cas sur Icon. Le stroke de 6 variants est lié à `iA/border/default`, qui vaut 0 % en clair et 16 % en sombre. Le contrat perdait ce stroke, donc le code n'avait aucune bordure en sombre.

La case 2.7 publie ce token. Icon gagne 6 couleurs de stroke et 6 pertes d'épaisseur, car cette épaisseur n'a pas de variable. Le contrat de Button et les constats d'Architect sur Button ne changent pas. SegmentedButton n'a pas de capture, donc son gain n'est pas mesuré.

## Méthodes à ajouter aux autres pistes

### M1. Prouver une correction du code par son rendu (P8)

L'agent mesure le composant, applique sa correction, puis mesure à nouveau. La correction est gardée si le champ demandé prend la valeur du contrat et si aucun autre champ ne change, dans toutes les variantes et dans les composants qui partagent la règle modifiée. Une mesure qui disparaît compte comme un changement. Sinon la correction est retirée et l'écart reste ouvert, avec les champs touchés.

Une correction automatique qui rapproche le code d'une valeur fausse du contrat reste possible. Le développeur relit donc la première correction de chaque valeur.

La preuve utilise le comparateur de P10 et le navigateur de P20. Elle remplace la relecture de chaque ligne par la relecture des seuls écarts qui restent.

### M2. Se protéger des fausses mesures (P20)

La [recherche de P10](../Comparateur%20de%20rendu/RECHERCHE-COMPARATEUR-RENDU.md) couvre les polices demandées, les animations réduites et les vrais événements de survol, d'appui et de focus. Il reste ces cas, qui donnent un écart faux ou un accord faux :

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
| Une bordure de 1,5 px. | Chromium la rend à 1 px, même avec `deviceScaleFactor: 2` de Playwright. | Lancer Chromium avec `--force-device-scale-factor=2`, qui rend 1,5 px (mesuré). |
| Une largeur partagée tombe entre deux pixels. | Un tiers de 100 px se lit 33,328 px (mesuré). | Accepter un écart de 0,04 px. |
| Le composant demande un fichier que la page ne sert pas. | Une icône manque et passe pour absente du code. | Couper le réseau, nommer chaque fichier demandé et classer la mesure « non observée ». |
| Le composant n'affiche rien, ou s'affiche sous `body` par un portail. | Rien n'est mesuré, et rien ne diffère. | Suivre le portail. Classer un montage vide « non observé ». |
| Un texte est réservé aux lecteurs d'écran, réduit par `scale(0)` ou placé hors de la découpe. | L'ordre et le nombre des slots changent. | Le compter comme absent de l'écran. |
| Le composant porte un champ natif. | Le focus et le survol visent l'enveloppe, et l'état ne se déclenche pas. | Viser le champ. |
| Le navigateur dessine son propre anneau de focus. | Un contour apparaît sans règle du composant. | Le neutraliser avant de juger. |
| Le composant se déplace par `transform`. | `getBoundingClientRect` rend la boîte déplacée. | Comparer la boîte de mise en page. |
| Une ombre ou un fond transparent est déclaré. | La valeur diffère de `none` sans rien peindre. | Retirer les couches qui ne peignent rien. |

Une mesure impossible ne compte jamais comme un accord. Un essai a retiré le texte d'un bouton. L'outil de mesure a conclu que tout concordait, avec 5 400 mesures impossibles dans le même rapport.

### M3. Déclarer comment monter un composant (P9, P20)

Un composant en Fill n'a pas de largeur propre. La story et la mesure lui donnent la largeur du variant dans Figma, et le rapport cite cette largeur. Le contrat ne donne pas cette largeur, car une racine en Fill publie `stretch`. La configuration de montage la déclare.

Une configuration commune déclare aussi les valeurs d'exemple des props que le contrat ne connaît pas (`src` d'une image), le parent exigé, le provider et les fichiers statiques. Un montage refusé nomme la prop obligatoire qui manque. P20 crée cette configuration et n'attend pas Storybook. P9 la relit pour ses stories.

### M4. Dire un écart une fois par condition (P20)

Un même défaut de padding sur 90 variantes donne une ligne, « `size: small`, toutes couleurs », et non 90. `variantsDeLHote` ([vues-resolues.mjs](../../../../packages/cli/src/vues-resolues.mjs)) calcule déjà cette condition pour `ucm guide`. Le rapport la reprend par extraction chez un propriétaire commun.

### M5. Comparer les images après les mesures (P20)

Une image se compare à la maquette seulement si toutes les mesures concordent. Elle signale alors ce que le contrat ne décrit pas, comme une icône fausse aux bonnes dimensions. Ce signal demande une relecture et ne bloque pas la demande de fusion.

La comparaison à l'image de Figma et la comparaison à la dernière capture acceptée sont deux contrôles. La première juge la fidélité, la seconde signale une régression du code. Le rapport les sépare.

### M6. Reconnaître une valeur de variant renommée (P11)

Quand le designer renomme `medium` en `md`, le [plan du diff](../Diff%20Sémantique/PLAN-DIFF-SEMANTIQUE.md) rend un retrait et un ajout. Sa décision D5 interdit de déduire un renommage de ces deux faits. Le `nodeId` de chaque variant apporte une preuve distincte : tous les variants `medium` d'avant portent `md` après, avec les mêmes identifiants et les mêmes autres axes. Le diff peut alors ajouter la mention « renommage probable » à côté des deux faits, sans les retirer. Un variant supprimé puis recréé change d'identifiant et ne reçoit pas la mention.

### M7. Montrer ce qui change dans un composant avant de publier (P11)

L'onglet Tokens de l'Exporter liste les changements depuis la dernière publication. L'onglet Composant dit seulement que le composant est déjà publié. Le comparateur de P11 peut remplir cette liste dans le plugin, avec les mêmes phrases que `ucm diff`. Le designer voit alors un changement involontaire avant d'ouvrir la demande de fusion.

### M8. Éprouver le contrôle du rendu sur des défauts posés (P10, P20)

Un essai a posé 21 défauts dans le Button et l'Icon de recette, puis a lancé `ucm check` et une mesure du rendu dans Chromium. Le composant sain donne 0 écart des deux côtés.

| Défauts posés | `ucm check` | Mesure du rendu |
|---|---|---|
| Couleur, padding, taille ou graisse en dur ; valeur de prop retirée (5) | vus | vus |
| Mauvais token de couleur, de padding ou de hauteur ; rayon ou gap oublié (5) | non vus | vus |
| Règle `!important`, feuille globale (2) | non vus | vus |
| Prop `size` ignorée, variants croisés, survol cassé (3) | non vus | vus |
| Direction en colonne, alignement, taille d'icône (3) | non vus | vus |
| Couleur d'icône en dur (2) | vus | non vus |
| Texte absent (1) | non vu | non vu |

`ucm check` laisse passer 14 défauts sur 21, et la mesure 3. Les deux contrôles se complètent. Ces 21 défauts deviennent les cas de test de P10 et P20, à la place des quatre mutations prévues. L'essai n'a pas fait varier les icônes du Button ni l'affichage de son label, et la police d'icônes n'était pas chargée.

### M9. Montrer les tokens inutilisés et les composants touchés (P24)

La page de santé liste les tokens que ni un contrat, ni un alias, ni le code ne cite. Elle les signale sans conseiller de les supprimer, car un autre repository peut s'en servir. Elle montre aussi les composants touchés par un changement, d'après le calcul d'impact de P11. Une donnée illisible s'affiche « non mesuré », jamais « 0 ».

## Écarté

- **Écrire dans Figma depuis le code.** Le sens va de Figma au code ([CONCEPT.md](../../../../CONCEPT.md)).
- **Réduire le contrat à des règles.** Chaque variant se lit seul aujourd'hui, et une règle demanderait à chaque lecteur de la développer.
- **Ranger une image de la maquette dans le contrat.** Le contrat ne porte aucun asset.
- **Comparer la valeur par défaut du code à celle du contrat.** [FORMAT.md](../../../format/FORMAT.md) dit que ce sont deux décisions distinctes.
- **Traduire les noms de props entre le contrat et le code.** Le designer et le développeur s'accordent sur le nom, et Figma l'enregistre.
- **Avertir pour tout cadre qui rogne son contenu.** Figma active ce réglage sur chaque nouveau cadre. L'Exporter avertit déjà quand un enfant dépasse du rectangle du cadre. F11 couvre le seul cas qui manque, les coins arrondis.
- **Mesurer un échantillon de variantes.** Sur le Button de recette, une sélection d'un cas sur trois garde une seule des trois tailles. Les 270 cas restent la référence.
- **Publier le rôle ou le comportement d'un élément.** L'aide du composant laisse ce choix au développeur.
- **Traiter la couleur d'une icône dessinée au trait.** Le contrat la publie comme une bordure. Le cas ne se présente pas avec les icônes pleines de FontAwesome.

## Décisions du mainteneur

1. Un axe `true` / `false` accepte `boolean` dans le code (F12). Le contrat ne change pas.
2. Un texte d'illustration se distingue d'un texte final, qui n'est pas modifiable (F14). P57 pose déjà la question dans Figma. P59 porte cette réponse jusqu'au code.
3. P59 passe en prio 1 et P20 en prio 2. P20 n'attend plus Storybook.
