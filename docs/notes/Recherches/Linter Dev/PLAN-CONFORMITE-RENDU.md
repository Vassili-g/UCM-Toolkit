# Vérification générique du rendu, côté développeur

**Statut : recherche proposée pour une prochaine phase.** Aucun vérificateur
générique de rendu n’est implémenté. Le mainteneur a décidé la règle de
sévérité, écrite au §7. Les autres points marqués **[À décider]** sont
ouverts.

Cette note conserve le détail de la piste. Elle distingue les contrôles déjà
disponibles des blocs qui restent à concevoir ; elle ne sert ni de changelog, ni
de description normative du contrat.

---

## 1. Vocabulaire

À lire en premier si vous découvrez le projet. Cinq termes suffisent.

| Terme | Définition |
|---|---|
| **Contrat** | Un fichier JSON par composant, exporté depuis Figma et rangé à côté du code de ce composant. Il décrit la partie visuelle : les options du composant, ses couleurs par variante, ses dimensions, sa structure interne. Il ne décrit **pas** le comportement (événements, accessibilité, clavier). |
| **Token** | Une valeur du design system — une couleur, un espacement — désignée par un chemin stable, par exemple `components.button.sizes.medium.gap`. |
| **Référence de token** | L'écriture de ce chemin entre accolades : `{components.button.sizes.medium.gap}`. Le contrat ne recopie jamais la valeur, il cite toujours le chemin. Le code la traduit en variable CSS : `var(--components-button-sizes-medium-gap)`. |
| **Axe et combinaison** | Un axe est une option qui change l'apparence : `color`, `variant`, `size`, `state`. Une combinaison est un choix de valeur sur chaque axe, par exemple `primary / contained / medium / default`. L'ensemble des combinaisons forme la **matrice** du composant. |
| **Slot** | Un emplacement nommé à l'intérieur du composant : `label`, `icon`, `action`. Le contrat les liste et décrit leur disposition. |

Deux mots employés dans le code existant :

- **parité** : vérification que les options déclarées dans le contrat existent
  bien dans l'API publique du composant écrit en code ;
- **garde-fou** : le nom donné dans le code à un contrôle automatique. Ce
  document dit simplement « contrôle ».

---

## 2. Le principe du projet

Une règle gouverne tout le reste : **aucun contrôle ne cite le nom d'un
composant**. Les contrôles sont pilotés par la forme du contrat, jamais par des
cas particuliers. Ajouter un composant ne doit demander aucune modification de
l'outillage.

Une seconde règle, développée dans [CONCEPT.md](../../../../CONCEPT.md) : **le code ne
lit pas le contrat quand l'application tourne**. Sans elle, la vérification
n'aurait plus de témoin indépendant.

---

## 3. Ce qui existe aujourd'hui

Forme et version du contrat, existence des tokens, graphe de composition,
adresses des échantillons, parité et références de tokens du code sont contrôlés
par le noyau. Tous sont statiques. `ucm check` les agrège dans le terminal et
dans `ci-report.md`. [VALIDATIONS-MVP.md](../../../../VALIDATIONS-MVP.md) en tient l'état.

**Ce qui manque : la vérification du rendu.** Rien ne prouve que le composant
affiche réellement la bonne couleur, la bonne dimension et la bonne disposition
pour chaque combinaison. Aucun contrôle n'exécute le rendu, et le Playground ne
porte aucun test propre à un composant : la seule preuve visuelle disponible
reste l'œil d'un humain qui compare une reconstruction à froid avec Figma.

---

## 4. Où ça intervient dans le workflow

Le workflow est décrit par [CONCEPT.md](../../../../CONCEPT.md). Ce qui compte ici :
les contrôles tournent en local pendant l'écriture et en CI au push, avec le
même rapport et les mêmes mots, et un réexport ultérieur fait apparaître l'écart
quand le design a changé sans que le code suive.

---

## 5. Architecture proposée

Sept blocs. Les blocs A à D forment le cœur de la proposition ; E à G sont
utiles mais indépendants.

```
A. Conventions          ce que le code doit respecter pour être vérifiable
B. Comparateur          la fonction qui compare un contrat à un rendu
C. Vérificateur         ce qui affiche les composants et parcourt les matrices
D. Rapport              le branchement dans le message existant
E. Boucle locale        commandes et retour dans l'éditeur
F. Verrou de fusion     empêcher, et non seulement détecter
G. Extraction           réutilisation dans plusieurs repositories
```

---

`ucm.config.json` lit trois champs. Une clé `modules` n'y activerait rien.

## Bloc A — Conventions

### À quoi ça sert

Un contrôle générique doit pouvoir, sans connaître le composant : l'importer,
l'afficher dans une combinaison donnée, et retrouver chaque slot dans le
résultat affiché. Trois conventions suffisent. **Deux existent déjà.**

| Convention | État | Ce qu'elle permet |
|---|---|---|
| Le dossier d'un composant contient son contrat, son code et un `index.ts` qui l'exporte | Déjà en place | Importer n'importe quel composant sans liste ni configuration. |
| Un axe de variante porte le même nom que l'option correspondante du composant | Déjà garanti par l'exporteur | Passer une combinaison au composant en la transmettant directement comme options. |
| Chaque slot porte son nom dans le résultat affiché, sous la forme d'un attribut `data-ucm-slot="label"` | **À adopter** | Retrouver précisément chaque slot dans le HTML produit. |

### Quand ça intervient

Au moment où le développeur écrit le composant. Une ligne par slot, écrite une
seule fois. Rien à maintenir ensuite.

```tsx
{label ? <span data-ucm-slot="label" style={…}>{children}</span> : null}
{iconLeft ? <Icon data-ucm-slot="icon" data-ucm-icon={nom} … /> : null}
```

### Étapes

1. Écrire la convention dans la documentation du repository consommateur.
2. L’éprouver sur un composant de validation reconstruit à froid pour cette
   recherche, sans modifier les composants existants.
3. L'ajouter à la procédure suivie pour écrire un nouveau composant si la
   convention est retenue.

### Ce que ça ne fait pas

Cet attribut ne change rien à l'affichage : la page est identique avec ou sans
lui. Il ne fait entrer aucune donnée de design dans le code. Il sert uniquement
à rendre le composant observable.

### [À décider]

- Adopte-t-on cet attribut ? C'est le point qui conditionne tout le reste. Sans
  lui, retrouver un slot demande du code écrit pour chaque composant, ce qui
  ramène au problème actuel.
- Le laisse-t-on en production, ou le retire-t-on à la construction ? Le
  retirer signifie vérifier autre chose que ce qui est livré.

---

## Bloc B — Comparateur

### À quoi ça sert

C'est le cœur de la proposition : **une fonction qui reçoit un contrat, une
combinaison et une observation normalisée du composant affiché, et rend la liste
des écarts.** Elle ne dépend d'aucun framework, ne connaît aucun composant, et
n'affiche rien elle-même.

C'est aussi la partie réutilisable dans n'importe quel repository, quelle que
soit la technologie utilisée pour afficher les composants.

### Pourquoi une observation, et pas le HTML produit

Une première rédaction faisait recevoir au comparateur le HTML produit. Quatre
des dix familles ci-dessous ne s'y lisent pas : les dimensions, la disposition,
l'occupation de la place et l'absence de valeurs écrites en dur. Du balisage ne
porte ni styles calculés, ni géométrie, ni le résultat de la cascade, des
raccourcis et des `calc()`. Le comparateur aurait promis dix familles et n'en
aurait prouvé que six.

L'entrée est donc une **observation normalisée**, produite par la couche
d'affichage du bloc C depuis un navigateur réel : la racine, les chemins de
slots, les styles calculés, la géométrie, l'état d'interaction en cours, et les
limites de l'observation elle-même. Le comparateur reste indépendant de React ;
il ne peut pas rester indépendant d'un protocole d'observation.

Ce découpage garde la promesse d'origine : ce qui change avec la technologie
reste dans la couche qui observe, et les dix familles de comparaison n'en
dépendent pas.

### Deux limites que ce format doit porter

**Un token ne se lit pas dans une valeur calculée.** `getComputedStyle` rend la
valeur résolue, jamais la variable qui l'a produite : deux tokens de même valeur
deviennent indiscernables, et une valeur écrite en dur qui coïncide avec un
token passe pour conforme. Prouver l'identité d'un token demande autre chose que
le rendu de production, par exemple des valeurs sentinelles propres à chaque
variable CSS, ou une lecture statique en complément. Tant que ce point n'est pas
tranché, la famille « valeurs écrites en dur » ne conclut pas.

**L'axe des états ne se transmet pas, il se déclenche.** Une valeur d'axe
ordinaire se passe comme option au composant. Le survol, le focus et l'appui
n'existent pas dans la liste des options : ils demandent une action sur
l'élément. L'observation doit donc dire quel état elle a obtenu, et le
comparateur ne juger que celui-là.

### Quand ça intervient

Elle est appelée par le bloc C, une fois par combinaison de chaque composant.

### Ce qu'elle vérifie

| Donnée du contrat | Ce qui est comparé |
|---|---|
| Couleurs par combinaison | Chaque clé est peinte avec le token du contrat sur les chemins publiés dans `paintPlacements`; un rôle absent n'est peint par rien. |
| Bordures et contours | Couleur et épaisseur présentes ensemble. Une épaisseur absente ne doit rien afficher. |
| Typographie | Les cinq propriétés du style de texte arrivent sur le slot désigné par le contrat. |
| Dimensions | Espacement interne, marges et rayon des angles pour la taille en cours. |
| Disposition | Sens et alignement du conteneur, et les exceptions déclarées sur chaque slot. |
| Occupation de la place | Comment le composant occupe la largeur et la hauteur qu'on lui donne. |
| Icônes | L'icône affichée est celle que le contrat associe à cette combinaison. |
| Visibilité | Une option qui masque un slot le fait réellement disparaître, sans emporter ses voisins. |
| Composants imbriqués | Le contenu d'un composant embarqué est exclu : il relève de son propre contrat. |
| Valeurs écrites en dur | Aucune couleur ni dimension brute ne subsiste dans le résultat. |

### Règle à respecter impérativement

**Le comparateur n'affirme jamais plus précisément que le contrat.**

Exemple : le contrat situe les peintures sur des chemins de slots exacts, mais
`rendering.roles.cssProperties` reste une indication d’implémentation. Le
comparateur peut donc exiger le bon token sur le bon slot ; il ne peut pas
imposer `background-color` plutôt que `background` quand les deux rendent la
même peinture.

Sans cette règle, le comparateur imposerait une façon d'écrire le code, et
deviendrait une source de vérité concurrente du contrat.

### Étapes

1. Définir le format de l'observation normalisée, avant tout le reste : c'est
   lui qui décide ce que les dix familles peuvent prouver, et une famille dont
   l'observation ne porte pas la donnée ne s'écrit pas.
2. Définir le format d'un écart : composant, combinaison, slot, attendu, obtenu.
3. Écrire les dix familles de comparaison ci-dessus.
4. Les tester sur des observations écrites à la main, sans afficher aucun
   composant réel. Cette partie doit pouvoir être validée seule.

### Effort indicatif

3 à 4 jours, le format de l'observation non compris. Il conditionne les blocs B
et C sans appartenir tout à fait à l'un ni à l'autre, et l'estimation de ce
document ne l'a jamais chiffré.

---

## Bloc C — Vérificateur de rendu

### À quoi ça sert

C'est la partie qui trouve les composants, les affiche dans chaque combinaison,
et appelle le comparateur. Un seul fichier, identique dans tous les
repositories, qui ne mentionne aucun composant.

### Quand ça intervient

À chaque exécution des contrôles : en local pendant le développement, et en CI
sur chaque pull request.

### Comment il procède

1. Il trouve tous les contrats du repository.
2. Pour chacun, il importe le composant depuis le dossier voisin.
3. Il parcourt les entrées exactes de `variants`, sans reconstruire de produit
   cartésien.
4. Pour chaque variante exacte, il résout sa vue et affiche le composant avant
   d’appeler le comparateur.
5. Il affiche en plus chaque option de visibilité à `vrai` puis à `faux`, pour
   vérifier que le slot concerné apparaît et disparaît.
6. Si un composant ne peut pas être affiché, il le signale explicitement au
   lieu de l'ignorer.

### Découpage important

Ce bloc contient la seule partie liée à la technologie utilisée : celle qui sait
importer un composant, l'afficher, et rendre l'observation normalisée que le
bloc B attend. Tout le reste, la logique de comparaison, n'en dépend pas.

Changer de technologie plus tard revient à réécrire cette couche, jamais les
vérifications.

**Elle est plus grosse qu'une première estimation ne le disait.** Importer un
composant React tient en quelques lignes ; en monter un arbitraire n'y tient
pas. Providers, props applicatives obligatoires, portals et racines multiples
sont le cas courant d'un vrai repository ; l'observabilité d'un composant en
dépend. C'est aussi ce qui rend la question « que fait-on d'un composant qui ne
peut pas être affiché seul ? » plus centrale qu'un détail de bord.

L'observation demande en outre un navigateur réel. Un DOM simulé sans moteur de
disposition ni cascade CSS ne rendrait ni géométrie ni styles calculés fiables,
c'est-à-dire précisément ce que le bloc B est venu chercher.

### Configuration de montage

Le vérificateur monte les composants lui-même et n'attend pas Storybook. Un
essai a mesuré ainsi les 270 configurations du Button de recette. Le
repository consommateur déclare, par composant, ce que le contrat ne dit pas :

| Donnée | Pourquoi |
|---|---|
| Largeur | Une racine en Fill publie `stretch` sans largeur. Le rapport cite la largeur employée. |
| Valeurs d'exemple | Le code peut exiger une prop que le contrat ne connaît pas, comme le `src` d'une image. |
| Parent | Un onglet ne se monte pas hors de sa liste d'onglets. |
| Provider et thème | Sans lui, chaque token prend sa valeur de secours. |
| Fichiers statiques | Une icône servie par l'application manque dans la page de mesure. |

P9 relit cette configuration pour ses stories. Un montage refusé nomme la prop
obligatoire, le parent ou le fichier qui manque.

### Protections contre les fausses mesures

Une police absente, une animation en cours ou une barre de défilement donnent un
écart faux ou un accord faux. La recherche de P59 liste [17 cas et leur
protection](../Fid%C3%A9lit%C3%A9%20de%20Figma%20au%20code/RECHERCHE-FIDELITE-DE-FIGMA-AU-CODE.md#m2-se-protéger-des-fausses-mesures-p20). Chaque cas reçoit un composant
témoin qui le provoque. Une mesure impossible se compte « non vérifiable » et ne
vaut jamais un accord.

### Comparaison d'images

Une image se compare après les mesures, et seulement si toutes concordent. Elle
montre alors ce que le contrat ne décrit pas, comme une icône fausse aux bonnes
dimensions. La comparaison à la dernière capture acceptée signale une régression
du code et suit la règle du §7. La comparaison à une image de Figma demande une
relecture et ne bloque pas. Le rapport sépare les deux.

### Survol, focus et appui

La [recherche de P10](../Comparateur%20de%20rendu/RECHERCHE-COMPARATEUR-RENDU.md) obtient ces trois
états dans Chromium, Firefox et WebKit, par de vrais événements. Le choix 3 de
cette recherche décide s'ils entrent dans la première version.

### Étapes

1. Écrire la découverte des contrats et l'import des composants.
2. Écrire la couche d'affichage React.
3. Écrire le parcours des combinaisons et des options de visibilité.
4. Éprouver la convention sur un nouveau composant de validation reconstruit à
   froid, explicitement prévu pour cette recherche.
5. Rejouer les [21 défauts posés](../Fid%C3%A9lit%C3%A9%20de%20Figma%20au%20code/RECHERCHE-FIDELITE-DE-FIGMA-AU-CODE.md#m8-éprouver-le-contrôle-du-rendu-sur-des-défauts-posés-p10-p20) dans le Button et l'Icon de recette.
   `ucm check` seul en laisse passer 14. Avec la mesure du rendu, aucun ne doit passer.
6. Comparer sa couverture à ce que la relecture humaine d'une reconstruction à
   froid constate aujourd'hui.

### [À décider]

- Couvre-t-on les états d'interaction dès la première version ? Le choix 3 de P10
  porte cette décision.
- D'où vient l'image de Figma, si la comparaison à la maquette est retenue ? Le
  contrat ne porte aucun asset.
- Que fait-on d'un composant qui ne peut pas être affiché seul, parce qu'il
  a besoin d'un contexte applicatif ? Proposition : un avertissement nommé et
  compté, jamais un silence.

### Effort indicatif

2 à 3 jours, sans la configuration de montage ni les protections, que cette
estimation ne connaissait pas.

---

## Bloc D — Rapport

### À quoi ça sert

Le repository produit déjà un message unique, publié dans le terminal et en
commentaire de pull request. Chaque constat y désigne son responsable : le
designer, ou le développeur. Les écarts trouvés par le vérificateur doivent
entrer dans ce message, et pas dans une sortie séparée.

### Quand ça intervient

À la fin de chaque exécution des contrôles.

### Point technique à traiter

Le code actuel attribue un échec à un composant en lisant le nom du fichier de
test qui a échoué. Si le vérificateur se range ailleurs, ses échecs seront
présentés comme une panne de l'outillage, donc avec le mauvais responsable et le
mauvais message. Il faut soit qu'il produise un nom rattachable au composant,
soit adapter cette attribution.

### Étapes

1. Ajouter une section « écarts de rendu » au message, avec pour chaque écart :
   le composant, la combinaison, ce que dit le contrat, ce qui est affiché. Un
   même écart sur plusieurs variantes donne une ligne avec sa condition, comme
   « `size: small`, toutes couleurs ». `variantsDeLHote`
   (`packages/cli/src/vues-resolues.mjs`) calcule déjà cette condition pour
   `ucm guide` ; le rapport la reprend chez un propriétaire commun.
2. Corriger l'attribution du responsable.
3. Afficher en tête un décompte : combien de composants vérifiés, combien en
   écart, combien non vérifiables.

### Effort indicatif

1 jour.

---

## Bloc E — Boucle locale et éditeur

### À quoi ça sert

Réduire le délai entre l'erreur et sa découverte. Aujourd'hui, un développeur
découvre la plupart des écarts après avoir lancé une commande, ou en CI.

### Quand ça intervient

Pendant l'écriture du code.

### Étapes

1. Permettre de limiter les contrôles à un composant ou aux fichiers modifiés.
2. Ajouter la vérification des types TypeScript à la commande de contrôle.
   Actuellement elle n'y est pas, donc un résultat vert en local peut devenir
   rouge en CI.
3. Ajouter, si la revue en a besoin, la date de l’export au rapport. Les
   avertissements actionnables de l’Exporter y sont déjà repris.
4. Optionnel : trois règles d'éditeur qui signalent en direct un chemin de
   token construit morceau par morceau, une référence absente du contrat, et
   une couleur écrite en dur.

### [À décider]

- Fait-on les règles d'éditeur ? Elles supposent d'installer et configurer
  ESLint, qui n'est pas présent aujourd'hui.
- Branche-t-on les contrôles sur un `git push` ? Si oui, en avertissement
  plutôt qu'en blocage : un blocage se contourne, et l'habitude se garde.

### Effort indicatif

2 jours, dont 1 pour les règles d'éditeur.

---

## Bloc F — Verrou de fusion

### À quoi ça sert

Aujourd'hui, les contrôles détectent les écarts mais **n'empêchent pas** de
fusionner une pull request en échec. La protection de branche n'est pas
disponible sur le plan GitHub actuel des deux repositories.

### Quand ça intervient

Au moment de la fusion.

### Étapes

1. Trancher la question du plan GitHub ou de la visibilité des repositories.
2. Activer la protection de branche sur `main`.
3. Déposer un fichier `CODEOWNERS` désignant qui valide quoi.

### Pourquoi c'est important

Sans ce bloc, tous les autres restent consultatifs. Ce point demande un
arbitrage, non un développement.

### [À décider]

Qui porte cette décision, et sous quel délai ?

---

## Bloc G — Extraction multi-repository

### À quoi ça sert

Permettre à un second repository d'utiliser les mêmes contrôles sans les
recopier.

### Quand ça intervient

Au moment où un deuxième repository consomme des contrats. **Pas avant** :
publier et maintenir des paquets pour un seul utilisateur coûte plus que ça ne
rapporte.

### Découpage visé

| Paquet | Contenu | Réutilisable tel quel |
|---|---|---|
| Cœur | Contrôles de contrat, de tokens, de parité, comparateur, rapport | Oui |
| Couche d'affichage | Import et affichage des composants | Un par technologie |
| Règles d'éditeur | Les trois règles du bloc E | Oui |
| Workflow GitHub | Exécution et publication du commentaire | Oui |

### Ce qu'il faut faire dès maintenant

Rien à publier, mais **une chose à respecter dès le bloc B** : garder la
séparation entre le cœur, qui ne dépend d'aucune technologie, et la couche
d'affichage. Si cette séparation n'est pas posée au départ, l'extraction devient
une réécriture.

### Effort indicatif

2 jours, le jour où c'est utile.

---

## 6. Ce qui ne sera pas vérifié

À annoncer clairement à côté des contrôles, pour éviter qu'on leur prête des
garanties qu'ils n'ont pas.

- **La ressemblance avec la maquette Figma.** Les contrôles prouvent que le
  composant emploie les valeurs du contrat, pas qu'il ressemble à la maquette.
  Une comparaison d'images peut demander une relecture ; elle ne prouve rien
  seule.
- **La fraîcheur d'un export.** Aucun contrôle ne peut prouver qu'un contrat
  correspond au dernier état du document Figma. La date d'export peut être
  affichée, l'état ne peut pas être garanti.
- **L'ordre de priorité des états.** Aucun test ne vérifie que « désactivé »
  l'emporte sur « survol ».
- **La propriété CSS employée pour un rôle.** Peindre un fond avec
  `background` ou `background-color` reste un choix du développeur.
- **Le comportement applicatif.** Événements, clavier, accessibilité : le
  contrat ne les décrit pas, donc les contrôles ne les vérifient pas. Si des
  tests de comportement sont utiles à l'application, ils existent séparément et
  ne sont jamais présentés comme une preuve de conformité au design.

---

## 7. Règle de sévérité

| Niveau | Signification | Exemples |
|---|---|---|
| **Bloquant** | Un écart a été constaté. | Token inexistant, option manquante, et tout écart de rendu constaté par le vérificateur dans une des quatre familles ci-dessous. |
| **Avertissement** | La vérification n'a pas pu avoir lieu. Ce n'est pas un écart moins grave, c'est un trou dans la preuve. | Composant impossible à afficher, état d'interaction non couvert. Les diagnostics de l’Exporter conservent leur propre sémantique. |
| **Informatif** | État d'avancement, aucune action attendue. | Contrat sans composant associé, nombre de combinaisons vérifiées. |

### Ce que le mainteneur a décidé

- Un écart du code bloque la fusion sur quatre familles : couleurs et tokens,
  dimensions et espacements, typographie, structure et ordre. La nature de la
  donnée ne change pas le verdict : un écart constaté sur un affichage réel
  bloque, couleur comme disposition. Tout ce que le contrat ne décrit pas reste
  libre dans le code : enveloppes, props non visuelles, placement par le parent,
  animations.
- La mesure automatique du rendu bloque. La validation visuelle du designer ne
  bloque jamais. Un rendu validé devient la capture de référence, et un
  changement du code seul qui la modifie bloque.
- Un développeur peut poser une dérogation motivée. Elle passe, le rapport
  l'affiche, et elle attend la relecture du designer.
- Une demande de tokens seuls passe toujours, et le designer la fusionne seul.
- Un contrat peut arriver avant son code. Un composant que la demande du
  designer met en retard sur son contrat est marqué en retard, et la
  prochaine demande d'un développeur sur ce composant bloque.

La CLI applique cette règle pour le code, les tokens et la parité. La
[décision sur le verdict](./DECISION-VERDICT-UCM-CHECK.md) la détaille.

### Ce qui reste ouvert

- **Ce que le linter refuse en plus.** Une valeur écrite en dur est refusée.
  Une prop, une variante ou un élément absents du contrat sont à trancher. La
  recherche propose de tenir un élément pour visuel s'il peint ou prend de la
  place.
- **Les trois autres points** (token retiré, délai du retard, forme de la
  dérogation) sont tranchés dans la [décision sur le verdict](./DECISION-VERDICT-UCM-CHECK.md).

## 8. Ordre proposé

| Ordre | Bloc | Effort indicatif | Dépend de |
|---|---|---|---|
| 1 | B — Comparateur | 3–4 j | — |
| 2 | A — Conventions | inclus | décision préalable |
| 3 | C — Vérificateur | 2–3 j | A et B |
| 4 | D — Rapport | 1 j | C |
| 5 | E — Boucle locale | 2 j | indépendant |
| — | F — Verrou de fusion | décision | à lancer en parallèle dès maintenant |
| — | G — Extraction | 2 j | second repository |

Total indicatif pour les blocs A à E : **8 à 10 jours de développement**.

Le bloc F ne consomme aucun jour de développement mais conditionne l'utilité de
tous les autres : tant qu'une pull request en échec reste fusionnable, les
contrôles restent des recommandations.

---

## Questions au mainteneur

1. Quel est le format de l'observation normalisée, et quelles familles de
   comparaison peut-il porter ? C'est la question qui précède toutes les autres :
   elle décide de ce que le bloc B peut prouver.
2. Comment prouve-t-on l'identité d'un token, qu'une valeur calculée ne dit pas ?
3. Adopte-t-on l'attribut `data-ucm-slot` dans le code des composants ?
4. Le laisse-t-on en production ?
5. Quelles clauses le vérificateur générique doit-il prouver pour valoir la
   relecture humaine d'une reconstruction à froid ?
6. Faut-il une période d'observation avant que le vérificateur bloque ? Le §7 décide qu'il bloque, sans fixer de période.
7. Couvre-t-on les états d'interaction, et à quel moment ? (choix 3 de P10)
8. Que fait-on d'un composant impossible à afficher seul ?
9. Installe-t-on les règles d'éditeur ?
10. Qui porte la décision sur le plan GitHub, et sous quel délai ?
11. À quel moment extrait-on les paquets réutilisables ?
12. Où le designer valide-t-il un rendu, et où cette validation s'enregistre-t-elle ?
13. Playwright avec captures dans Git, ou Chromatic payant ?
14. Une prévisualisation des composants modifiés, publiée sur la demande de fusion, laisse-t-elle le designer bloquer la fusion sur le rendu ?
