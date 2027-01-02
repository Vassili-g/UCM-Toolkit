# Spécification d'UCM Architect

UCM Architect lit les variables d'un fichier Figma et explique leurs
valeurs : collections, groupes, alias, modes, tokens d'un composant. Dans un
fichier déclaré UCM, il propose des corrections et les écrit après
confirmation. Ce document décrit ce que le plugin lit, comment il résout une
chaîne, ce qu'il écrit et ce qu'il refuse de conclure. Le
[plan d'implémentation](../../docs/notes/Recherches/UCM%20Architect/3%20Plan/PLAN-IMPLEMENTATION.md)
porte l'historique des décisions. Les invariants vérifiés sont dans
[invariants/explorateur.md](./invariants/explorateur.md) et
[invariants/nomenclature.md](./invariants/nomenclature.md).

## Lecture et écriture

La navigation lit seulement. L'arbre, la table, la fiche d'une variable et la
vue composant ne changent rien au document.

Le plugin écrit les liaisons, leur retrait sans effet et les noms de calques
du composant analysé dans tout fichier. Il écrit aussi les corrections d'alias
de mode et les liaisons de styles en structure libre. Les corrections de scopes,
les créations et les renommages de variables hors dossier de paire par `ecrireLaStructure` exigent une
déclaration UCM. Le renommage déclaré d’un dossier de paire s’écrit aussi en structure libre. Chaque écriture suit un geste
du designer : Appliquer, Créer, une réponse, Ignorer, un choix de la
Configuration, une annulation de l'Historique. Chaque écriture relit d'abord
ce qu'elle va changer et saute ce qui a changé depuis l'analyse. Un fichier
qui ne déclare plus UCM au moment d'écrire garde l'accès aux liaisons, à leur
retrait sans effet, aux noms de calques, aux alias de mode, aux liaisons de styles et aux renommages déclarés de dossiers de paire.

| Écriture | Geste | Annulation |
|---|---|---|
| Nom d'une variable ou d'une collection locale | Appliquer, section Noms de l'onglet Constats du mode Tokens | Historique de la Configuration |
| Scopes d'une variable, cible d'alias dans un mode | Appliquer, sections Modes et Scopes de l'onglet Constats | Historique de la Configuration |
| Variables créées dans `components` | Créer, depuis une préparation | Historique de la Configuration |
| Variables manquantes créées dans `theme`, `brands` et `utility` | Appliquer, section Variables manquantes de l'onglet Constats du mode Tokens | Historique de la Configuration |
| Liaison d'une variable à un layer du composant analysé | Appliquer, panneau des constats | Ctrl+Z dans Figma |
| Nom d'une valeur de variante, instance de règles du composant | Appliquer, panneau des constats | Ctrl+Z dans Figma |
| Nom d'un calque du composant analysé | Appliquer, panneau des constats ; Préparer, pour une réponse de nom | Ctrl+Z dans Figma |
| Exposition des instances d'une icône modifiable | Appliquer, panneau des constats | Ctrl+Z dans Figma |
| Constats et rôles ignorés, library choisie, déclaration UCM, clé du fichier des tokens | Ignorer, Configuration, ouverture du mode Tokens | Le geste inverse |

Les écritures sur les variables entrent dans un journal rangé à la racine du
document avant l'écriture. L'Historique n'annule que le dernier lot de chaque
journal. Les écritures sur le composant posent un seul point d'annulation par
lot, pour qu'un Ctrl+Z défasse le lot entier. Les données rangées dans le
document vivent sous `ESPACE_ARCHITECT`, dans les données partagées de la
racine.

Le plugin importe la cible d'un alias que Figma ne rend pas par son identifiant.
Il importe aussi la cible d'une liaison ou d'une correction d'alias de mode
quand elle manque aux variables locales. L'import abonne le fichier à cette variable, sans créer de variable
locale. Aucun composant ni aucun style n'est importé.

Une correction `alias-de-mode` remplace aussi un alias existant en structure
libre. L'écriture relit la clé de sa cible précédente dans `aRelire.avant`.
Un changement depuis l'analyse saute la correction en `fait-faux`.
Une cible distante s'importe par clé avant la dernière relecture.
Un import refusé saute la correction en `cible-introuvable`.
L'Historique remet l'alias précédent et son opacité éventuelle.
La variable importée reste abonnée au fichier après l'annulation.

Le chargement suit les alias sur `PROFONDEUR_D_ALIAS` (10) renvois, comme les
juges du kit : une chaîne de 10 renvois se charge en entier, une de 11 reste
incomplète, et un cycle s'arrête au retour sur une variable déjà lue. Test :
`tests/catalogue.test.ts`.

Le plugin ne change pas la page courante. Il change la sélection et la vue à un
seul moment : au clic sur le bouton Sélectionner d'une carte, il sélectionne ses
layers de la page courante, ou le calque qu'une surcharge peint, puis centre la vue dessus. Ouvrir une carte ne sélectionne rien. L'aperçu d'un composant s'exporte en mémoire par
`exportAsync`. `figma.clientStorage` reçoit la taille de la fenêtre, une par
disposition, les préférences de l'interface, le niveau d'accessibilité (AA ou
AAA) et les préparations de tokens.

## Architecture libre

La navigation ne réserve aucun nom de collection, de groupe ou de mode. Une
collection unique, des alias internes, plusieurs axes de modes et des
valeurs directes sont des cas ordinaires.

Les corrections de scopes, les créations de variables, la préparation et le sceau suivent l'architecture
UCM complète dans un fichier qui la déclare. L'analyse d'un composant
a une forme réduite hors UCM (« Structure libre » ci-dessous). La
déclaration se règle dans la Configuration (« Ce fichier suit l’architecture
UCM »). Le panneau latéral du mode Tokens montre « Structure libre » pour une
déclaration absente ou libre, et « Structure UCM » pour un fichier déclaré UCM.
Le bouton texte « Changer » ouvre la Configuration. La mention disparaît dans
la Configuration. Les valeurs `null`, `illisible` et `future` ne montrent aucune
mention et gardent leurs onglets. Constats et Règles restent accessibles hors UCM.
Constats montre son état vide sans constat.

### Structure libre

Dans Réglages, la case « Demander les règles d’usage d’UCM » est décochée au départ. Le choix vaut pour tout le fichier et se range dans les données partagées du document. Un changement rangé périme l’analyse. Case cochée, le filtre admet C43, C44, C45 et C67. Les corrections de règles réutilisent la création et l’ajout du socle. Les corrections d’exposition d’icône restent absentes hors UCM. La structure UCM conserve ses contrôles.

Dans un fichier dont `documentEnUcmComplet` est faux, l'analyse du mode Composant
s'exécute et ne garde que les constats de `CONSTATS_DE_LA_STRUCTURE_LIBRE` du kit
(C18, C21, C22, C24, C25, C29, C30, C31, C35, C41, C49, C50, C52, C53, C81, C83, C86, C89, C90, C91, C93, C96), à l'écran et dans les corrections retenues pour Appliquer ;
une correction ou une question suit son constat. Le message `analyse` porte
`architecture: 'libre'`. Aucune clé d'Ignorer rangée ne s'applique, et aucun sceau
ni aucune marque ne se pose. Le catalogue de la library garde toutes ses
collections, sans rôle, et dit `architecture: 'libre'`. La lecture anticipée des
libraries part comme en structure UCM.

C18 signale un scope incompatible sur les champs de `portees.ts`, couleurs et
tailles comprises. Il demande au designer de vérifier le scope sans le modifier.
Le contrôle UCM reste limité aux remplissages et aux contours.
C21 compare les clés des variables liées aux calques homologues et compte les
variants distincts. Il ne déduit aucune exception d'un rôle ou d'un axe UCM.
Une signature qui couvre exactement une ou plusieurs valeurs d'une propriété
du groupe ne reçoit aucun constat en structure libre.
La phrase compte les variantes de chaque côté sans désigner une liaison juste.
Les coins d'un rayon ou les côtés d'une épaisseur liés au même token partagent
un constat par variant, layer et surcharge, dans les deux structures.
Ce constat conserve l'identifiant du premier champ rencontré.
Sa carte demande « Vérifiez la liaison » et ne propose aucune correction.
C41 demande un remplacement seulement si la variable liée est supprimée.
La suppression suit `estSupprimee`, déjà utilisée par `lireLesVariables`.
Figma doit rendre un objet non distant absent d'un inventaire local lu en entier.
La liaison garde son identifiant, son champ et son issue de lecture dans le relevé.
Une suppression prouvée ajoute seulement son issue aux faits lus de la liaison.
Un inventaire refusé laisse la variable rendue par Figma lisible, sans manquée nouvelle.
Un retour absent, une exception ou un inventaire local refusé ne prouve aucune suppression.
C41 reste alors absent en structure libre. La carte ne propose aucune correction.
En structure UCM, C41 conserve les résultats du moteur.

C86 cherche dans la library retenue le même chemin littéral et le même type.
Le scope doit admettre le champ du calque selon `scopeAdmetLeChamp` (D11).
Un candidat unique dont la valeur vérifiée égale celle du calque donne une
correction. Plusieurs candidats de même chemin et type donnent une question
avec ceux dont la valeur égale celle du calque. Sans candidat vérifié, la carte
reste sans correction. Une library inaccessible ne prouve aucune désactivation.
Le contrôle ne cherche aucun synonyme, suffixe ni token de repli du composant.
C93 garde la règle de dessin décrite dans « Liaisons sans effet » et son écriture
`delier` s'applique aussi en structure libre.

La structure et les clés des calques gardent leur règle, sans lire la grammaire UCM.
C30 et C35 viennent du moteur de l'Exporter, par `constatsDuMoteur` : C30 garde le fait
physique, à vérifier, sans correction ni blocage, avec un geste qui ne fait pas obligation
de lier la valeur (`ACTION_DU_C30_LIBRE`). Un champ que C25 ou C29 jugent déjà ne donne
pas de second constat, et le champ d'un style d'effets reste à C95 ; C35 garde le périmètre d'aujourd'hui, un calque masqué que le
moteur signale ou une propriété qui pilote une visibilité. C31 regroupe les combinaisons
absentes par fait en structure libre, sans correction. Le plafond compte les faits.
C83 compare les propriétés de variant de la pièce non exposée à celles de l'hôte par
nom (`formeReconnue`), sans rôle : la carte fait choisir entre exposer l'axe et fixer
la valeur interne. C89 ne lit aucun token : la saisie reste sans nom proposé. C90 rend
une correction `nom-de-calque` exacte quand la référence est complète, qu'un seul
texte par variant la porte, que le nom de la propriété sans `#…` est libre chez les
frères et que le relevé est entier ; sinon, une saisie. Elle désactive `autoRename`,
et l'écriture `nom-de-calque` s'applique hors UCM. C91 fait choisir une clé commune,
sans candidat. La carte de C31 dit « Créez la variante si le produit la prévoit »,
car Ignorer n'existe pas hors UCM.

C49 mesure seulement les calques `TEXT`, sur le fond que `fondsPeintsSous` prouve
dans le composant : frères plus bas et ancêtres peints. Ni la page du thème ni la
page Figma ne remplacent un fond ; un fond qui ne couvre pas, un dégradé, une
image, un mode de fusion ou un calque non lu donne la limite d'aujourd'hui. Une
peinture liée se lit dans le mode que le calque force ou hérite. Sinon, elle se
lit dans chaque mode des collections que ses couleurs atteignent, le mode par
défaut d'abord, car le fichier ne dit pas dans quel mode le composant sert. La
carte cite le pire mode et compte les autres modes sous le seuil. Les seuils sont ceux du WCAG sans rôle (4,5:1,
3:1 pour le grand texte) : `SEUILS_PAR_ROLE` et les garanties de paires ne
s'appliquent pas. Le constat est `verifier`, car aucun mot ne désigne une
variante inactive : toutes se mesurent, et la carte dit « Une variante inactive
n’est pas tenue à ce seuil ». Une icône, un anneau et un tracé ne donnent aucun
constat. Le texte sous 12 px ne lit que la taille et reste `verifier`. C49
n'écrit rien. Une carte réunit seulement les variantes dont le pire rapport porte
sur la même paire de couleurs. Son identifiant porte cette paire en hexadécimal
minuscule. Sans fond opaque jusqu'à la racine du composant, la carte de limite
dit que le fond transparent prend celui de l'endroit où le composant est posé.
En structure UCM, rien ne change.

L'analyse retient la library rangée dans la Configuration, puis celle que les
liaisons désignent, puis la seule library qui porte des tokens du composant.
Le kit reconnaît ces tokens par un segment de leur nom ou par leur collection,
égal au nom du jeu par `formeReconnue`. Plusieurs libraries candidates sans
choix rangé ni liaison ouvrent « library à choisir ». Sans candidate, l'analyse
lit le catalogue du fichier. Le choix reprend les noms déjà lus par la demande.

En structure libre, la Configuration porte les onglets Composants et Library entre
Réglages et Historique. La section « Tokens de {nom} » nomme le composant analysé, avec élision
devant une voyelle. Sans analyse, elle demande d'analyser un composant. L'arbre
liste les collections du fichier et de la library retenue, avec leur provenance.
Chaque collection se déplie sur ses groupes de premier niveau et leur nombre de
variables. Une collection choisie arrive dépliée. Cocher une collection choisit
aussi tous ses groupes. Un choix partiel donne une case indéterminée.

Une unité cochée s'écrit « Collection » ou « Collection/groupe ». Le choix propre
se range à la racine du document sous `CLES_D_ARCHITECT.collectionsParComposant`,
dans une liste JSON de `{ cle, nom, unites, mots?, decoratifs? }`. `cle` reprend `jeu.cle`, la clé Figma
du jeu de variants ou du composant autonome. Le choix du fichier déjà rangé sous
`CLES_D_ARCHITECT.collectionsDuComposant` s'applique aux composants sans choix
propre. Décocher toutes les cases garde un choix propre vide et rétablit la
recherche par nom. Un mot, une fonction ou une couleur rangés sur un composant sans choix propre y recopient
le choix du fichier. « Retirer ce choix » efface le choix propre et rend le choix du
fichier applicable. L'interface écrit seulement les choix propres.

La section « Variantes de {nom} » suit les tokens du composant, avec la même
élision. En structure libre, elle paraît après l'analyse d'un composant qui porte
une propriété de variant ou des mots de description. Chaque propriété nomme ses valeurs. « Même nom » indique
qu'un token du composant porte déjà la valeur par la reconnaissance libre.
Les autres valeurs ont une liste « Mot des tokens pour {valeur} ».
« À choisir » est le défaut et ne range aucun mot.

La liste propose les segments au même rang que les valeurs reconnues de la
propriété. Sans rang reconnu, elle propose les segments non reconnus qui
diffèrent entre tokens frères, dont les autres segments sont identiques.
Les mots déjà pris par les autres valeurs quittent la liste.
« Aucun token » déclare une valeur sans token propre.

`mots` associe chaque propriété à ses valeurs et chaque valeur à un mot (chaîne),
à une liste de mots à partir de deux, ou à `null` pour « Aucun token ». Un mot de
la liste vaut la valeur, comme un mot seul, et les mots de toutes les valeurs
quittent les listes des autres. Chaque réponse C32 ajoute son mot à la valeur,
sans doublon ; deux réponses pour la même valeur gardent donc leurs deux mots.
La liste de Configuration montre le premier mot de la valeur ; un changement
remplace ce premier mot et garde les autres, « Aucun token » et « À choisir »
changent toute la réponse de la valeur. Un choix de mots sans unité garde la recherche par
nom. Un changement de mot périme l'analyse. Le retrait du choix efface les
unités et les mots. Le résumé des autres composants ajoute le nombre de mots
choisis, valeurs sans token comprises.

En structure UCM, l’onglet Composants paraît après une analyse si le composant
porte un mot retenu ou un mot de description. Seule la section « Variantes de
{nom} » paraît. Elle montre chaque mot retenu avec sa propriété et sa valeur.
Les entrées « Aucun token » restent cachées. Retirer un mot envoie `ranger-mot`
avec un mot vide.

Dans les deux structures, « Mots de description » liste les `decoratifs` non
vides avec un bouton de retrait. `retirer-mot-decoratif` conserve les unités et
les autres mots. Seul un changement rangé périme l’analyse. L’analyse suivante
repose la question C32 pour le mot retiré. En structure UCM, seule la question
permet d’ajouter un mot.

Le catalogue porte seulement les mots du composant analysé dans
`motsDesVariants`, et ses mots décoratifs dans `motsDecoratifs`, dans les deux
structures. Le choix du composant garde les mots décoratifs dans `decoratifs`.
La réponse à la question d'un mot inconnu (C32, `mot-inconnu`) devient la
correction `mot-de-variante` : Appliquer ajoute le mot à `mots[propriété][valeur]`, ou
ajoute le mot à `decoratifs` pour « Aucune valeur », puis périme l'analyse
(`ecriture/mots-de-variantes.ts`). Une correction `nom-de-valeur` du même lot
range sous le nouveau nom les mots de l'ancienne valeur, déjà rangés ou ajoutés
par ce lot. `nommage.ts` reconnaît le mot déclaré en plus de la valeur.
C22, C24, C81, C25 et C29 partagent cette reconnaissance.
Une valeur sans token propre ne reçoit ni correction ni question de choix de
token. Ses variantes ne servent pas de modèle.

C22 signale un calque lié au token d'une autre valeur de la même propriété.
Il propose le token frère unique, de même chemin, collection et type, dont le
segment reprend le mot choisi ou la forme reconnue de la valeur visée.
La correction arrive décochée, car elle change une couleur visible.
Sans frère unique ou sans mot reconnu pour la valeur visée, C22 garde une
question sans correction. Sa carte cite le mot déclaré dans la Configuration.
Cette question nomme le token attendu (`faits.attendu`) quand la library ne
l'a pas. Quand toutes les liaisons d'une valeur sans token propre reprennent
le même mot d'une autre valeur, un seul C22 (`C22:mot:<propriété>:<valeur>`)
les réunit. Son premier candidat, recommandé, range ce mot pour la valeur par
la correction `mot-de-variante`, comme la réponse à un mot inconnu (C32).
« Aucun » ne range rien.
La déclaration ne porte aucun rôle. Les scopes Figma départagent les champs,
et C18 signale un scope incompatible.

La section « Fonction de {nom} » suit « Variantes de {nom} », en structure libre
seulement. Une bascule « Le designer clique sur ce composant » (Oui, Non) et
quatre listes (« Propriété des états », « Valeur du focus », « Valeur désactivée »,
« Anneau du focus ») partent sans réponse, « À choisir ». Aucune réponse ne se
déduit d'un nom. Les valeurs suivent la propriété choisie, l'anneau suit la valeur
du focus : une liste dépendante reste inactive sans réponse de son parent, et
changer le parent efface ses dépendantes. L'anneau propose les calques des
variantes du focus, ceux que les autres variantes n'ont pas d'abord, puis « Aucun
anneau ». Le choix du composant porte `fonction`
(`interactif`, `proprieteDesEtats`, `valeurDuFocus`, `valeurDesactivee`,
`anneauDuFocus`) ; `null` répond « Aucune », une réponse absente reste « À choisir ».
`ranger-fonction` range une réponse, garde les unités, les mots et les mots de
description, et périme l'analyse après un changement effectif. Le catalogue pose la
fonction du composant analysé dans `fonctionDuComposant`, que le kit lit seulement hors UCM :
C52 ne mesure que le composant déclaré cliquable ; C50 juge sans anneau
(« Le layer {anneau} manque dans cette variante ») les variantes de la valeur du focus
sans le calque choisi, jamais avec « Aucun anneau » ou sans valeur du focus. Le contraste
de l'anneau choisi se mesure comme en UCM, et aucun autre contour ne se mesure hors UCM. Les variantes
de la valeur désactivée sortent des mesures de contraste et C53 les compte.

Sous les quatre listes, l'intertitre « Icônes et composants placés dans {nom} » ouvre une
ligne par icône ou composant que les variantes de l'hôte posent. Une icône (nom d'icône
certain, `estUneIconeCertaine`) a pour ligne le nom de son layer : une icône échangée par
une propriété d'instance garde une seule ligne, dont le détail liste les composants
placés (« Instance de {composant} »). Un autre composant placé a pour ligne son nom, avec
« Composant de ce fichier, {n} variantes de {nom} le contiennent » (« d'une library »
pour un composant distant). Chaque ligne a deux réponses, « Couleur de {nom} » et
« Sa couleur », sans réponse au départ. Elles se rangent dans `fonction.couleursDesPieces`
(clé de la ligne, `composant` ou `sienne`) par `ranger-couleur-de-piece`, avec les mêmes
règles que `ranger-fonction`. Hors UCM, une ligne à « Couleur de {nom} » ouvre C92 (icône)
et C88 (composant) : la couleur peinte qui n'est liée à aucun token de {nom} (les tokens que
l'onglet Composants lui donne) est signalée. Quand un seul token de {nom} que la variante
admet a la couleur d'un texte visible de la variante, la carte porte une correction exacte,
décochée, « Relier 1 icône au token du texte de {nom} » ; plusieurs tokens donnent, pour
C92, une question qui les liste ; aucun, le constat seul. Une ligne à « Sa couleur » ou sans
réponse ne juge rien et ne fait lire aucune peinture de plus ; une ligne à « Couleur de {nom} »
fait lire la peinture de ses instances même posées comme simples instances, sans règles ni
préfixe, et ces constats ne portent pas Garder : la réponse « Sa couleur » le
remplace. C87 reste fermé hors UCM : le verdict de la couleur d'un maître de pièce vient du
dossier des composants UCM.

Le message `configuration` porte `collections` (absent en structure UCM), leurs
`groupes`, le `composant` analysé, les `composants` réglés, le `choixDuFichier`,
les `variantes` avec leurs listes de mots et la `fonction` à configurer (propriétés avec leurs valeurs, calques du focus, icônes et composants placés) en structure libre. En structure UCM,
seul `composant` accompagne les réglages communs quand une analyse existe.
`ranger-mot` range un choix.
La section Autres composants liste les autres choix propres, repliés avec leur
résumé. Chaque détail montre les unités en lecture seule et « Retirer ce choix ».
Une aide finale nomme le choix du fichier quand il existe. La section disparaît
sans autre choix propre ni choix du fichier.

Le catalogue de l'analyse porte les unités dans `collectionsDuComposant`.
`variablesDuComposantLibre` applique la reconnaissance à chaque unité. Une unité
de groupe garde seulement les noms qui commencent par « groupe/ » dans sa
collection. Une unité « Brand/Dark » désigne d'abord la collection de ce nom,
puis le groupe « Dark » de « Brand » (`collectionDeLUnite`). La Configuration
ne propose pas un groupe dont l'unité est le nom d'une autre collection. Une unité garde les variables reconnues et toutes ses variables
quand aucune ne l'est. Une variable sans groupe relève seulement de sa
collection. Sans choix, avec un choix illisible, ou quand aucune unité ne désigne
une collection lue (`choixDeCollectionsApplicable`), la reconnaissance par nom
s'applique seule. Les libraries candidates portent une unité choisie qui donne
au moins un token. Un changement de choix périme l'analyse.

Sur une instance imbriquée, C25 et C29 jugent seulement les champs cités par
l'entrée de `overrides` qui vise l'instance elle-même. Le relevé garde ces champs
dans `LayerLu.champsSurcharges`. Une liste absente signifie que la lecture manque.
C25 juge aussi les peintures internes changées, unies, non liées et de couleur
lue dans `peinturesDInstance`. Le type du calque interne fixe le scope admis.
Le mode se lit sur l'instance. La correction vise le calque interne et garde
l'instance dans `aRelire.occurrence` et le variant hôte dans `aRelire.proprietaire`.
L'écriture refuse un calque qui a quitté cet emplacement. C29 juge les tailles
internes sans liaison citées par les surcharges dans `LayerLu.taillesDInstance`,
sans celles d'un texte : le moteur dit le texte qui a perdu son style.
Le relevé garde l'identifiant, le nom, le type et le dessin du calque avec chaque
champ et sa valeur. Un champ absent reste non lu. Les gardes du calque hôte
écartent zéro, l'épaisseur sans contour visible et le rayon sans effet.
Le type interne fixe le scope admis et le mode vient de l'instance.
La correction garde le même emplacement que celle d'une peinture interne.
Une peinture interne dont le style lie une variable reste hors de C25.
Un style à couleur brute reçoit le même jugement que sur le calque hôte.
La structure UCM conserve
l'exclusion des instances imbriquées de C25 et C29.

C25 et C29 écartent les tokens dont les scopes connus n'admettent pas le champ du
calque. La table du kit (`controles/portees.ts`) couvre les remplissages, les
contours, les marges et espacements, les arrondis, les dimensions et les
épaisseurs de contour. `ALL_SCOPES` admet chaque champ, `ALL_FILLS` les
remplissages. Une liste vide n'admet aucun champ connu. Un scope inconnu ou un
champ absent de la table ne filtre pas le candidat.

C29 compare la valeur dans le mode affiché par le calque, comme C25. Quand un
token du composant convient, C29 compte aussi les autres FLOAT du catalogue de
même valeur et de scope admis. Une correction exige un candidat unique et
aucun FLOAT resté non lu. Sinon, la question liste d'abord les tokens du
composant, puis les autres candidats lus, chaque groupe dans l'ordre du
catalogue. Sans candidat du composant, C29 ne propose rien. Un FLOAT du
composant dont la valeur manque conserve `recherche: 'incomplete'`.

La vérification des autres tailles n'ajoute aucun import par clé. Elle reprend
les variables présentes et lit au plus 200 variables par identifiant connu,
alias compris. Une variable non chargée, inaccessible ou hors plafond empêche
la preuve d'unicité. Ce seul motif conserve une question avec les candidats
connus, même avec un seul candidat, sans `recherche: 'incomplete'`. Sans library
retenue, C29 juge l'unicité sur les variables FLOAT du fichier. La structure
UCM conserve ses règles de choix des candidats.

Le mode Composant montre Analyser et le panneau des constats. Sous le résumé,
une ligne nomme les unités envoyées dans `collectionsDesTokens`, groupes compris,
dans leur ordre (« Tokens de Button lus dans Tokens/button. »). Le bouton
« Choisir les tokens de Button » ouvre Composants et amène « Tokens de Button »
dans la vue. Sans token du composant,
l'alerte « Aucune variable n’a « Button » dans son nom » dit qu'Architect ne
propose aucun token pour les couleurs et les tailles de Button, avec le même
bouton. Le panneau montre les constats sous cette alerte, avec leur sommaire et
leurs sections. Sans constat, l'alerte reste seule, sans élément tenu ni carte
de Préparation.
La ligne du sceau, Ignorer et Ne plus proposer sont masqués. La structure UCM
garde ces gestes et ne montre pas la ligne des collections.

Appliquer écrit les corrections de sorte `liaison`, `delier` et `nom-de-calque`, par le même chemin
qu'en structure UCM (relecture, import par clé, un point d'annulation). Les sortes
`regles`, `nom-de-valeur` et `exposition-instance` sont sautées `non-ucm`.

L'arbre suit la distinction Figma entre collections et groupes. Un groupe
vient des segments `/` du nom Figma, et de rien d'autre :

| Nom Figma | Groupes |
|---|---|
| `card/header/fill` | `card`, puis `card/header` |
| `spacing.card` | aucun : le point ne crée pas de groupe |
| `a//b` | `a`, puis un segment vide affiché « (sans nom) » |

Un groupe s'identifie par sa collection et la liste de ses segments. Deux
collections homonymes, ou deux groupes homonymes dans deux collections,
restent distincts. Choisir une collection montre toutes ses variables ;
choisir un groupe montre ses variables et celles de ses descendants. Le
chevron replie l'arbre sans changer la table.

### Catégories du mode Tokens

Le modèle `src/ui/tokens/categories.ts` classe les cartes dans douze catégories ordonnées.
Les catégories sont Noms, Variables manquantes, Crans, Alias, Modes, Valeurs, Couches, Types, Rangement, Scopes, Textes et Ombres.
Textes et Ombres rangent les styles locaux dont des champs sont en dur (C95), liés à une variable absente du fichier (C96) ou, hors UCM, liés hors du groupe des autres champs (C63 `style-hors-du-groupe`). Leur signe est celui d'un style de texte et celui d'une ombre, repris par la famille `rubrique-tokens`.
Chaque catégorie porte son signe de la famille `rubrique-tokens` du kit et son nombre de cartes. Une carte peut regrouper plusieurs corrections.
Les questions précèdent les autres cartes. Une catégorie vide est tenue seulement si l'analyse est complète. Si tous les constats sont ignorés, aucune catégorie n'est tenue.

Les lecteurs de `src/ui/structure/lecture.ts` gardent le classement des faits. `alias-supprime` et `library-inactive` vont dans Alias.
Une correction `alias-de-mode` va dans Crans quand son constat porte le genre `cran` ou `lien-a-corriger`, dans Variables manquantes pour `lien-manquant`, sinon dans Modes. Une correction `scope` va dans Scopes.
Le code C63 seul ne détermine aucune catégorie.
C20 (genre `alias-de-composant`) juge un token de dimension de `components`, local au fichier, dont l'alias d'un mode vise une collection que son rôle n'admet pas, par `controlerLesAliasDesComposants` : `controlerLeCatalogueEtLIntegrite` l'appelle, `controlerLeCatalogue` non, donc `ucm check` ne le juge pas. Le remplaçant est l'unique token de `layout` de la famille de la propriété du token (`gap*`, `padding*`, `width` et `height` pour `sizing`, `radius*`, `border*` pour `stroke`) dont la valeur égale celle de la primitive visée ; toute autre propriété n'a aucune famille. Un `width` ou un `height` dont aucun cran de `sizing` ne porte la valeur garde cette valeur : la correction `alias-de-mode`, sans `apres.cle`, l'écrit en dur dans le mode (`apres.valeur`, ligne de journal `valeur-de-mode`), car un token de `components` ne vise jamais une primitive. Avec un remplaçant, la correction `alias-de-mode` va dans Modes et arrive cochée, car la règle est écrite, le candidat unique et le rendu inchangé ; sans remplaçant, le constat va dans Modes et dit de viser un token de `theme`, `layout` ou `typography`. Une échelle de `sizing` que la lecture a rendue en partie (un cran refusé par Figma, une collection `layout` distante dont seules les cibles d'alias se lisent : `lectureEnPartie` sur la collection du catalogue) ne prouve pas qu'une valeur lui est étrangère, donc aucune valeur ne s'écrit en dur. Dans le fichier d'un composant, la carte C20 d'un token distant nomme le remplaçant (`faits.remplacant`) ; elle renvoie au mode Tokens du fichier de la library seulement quand le kit pose `faits.modeTokens` (le mode Tokens lit le nom sans les axes : un cran personnalisé comme `Composant/Size/Compact` n'y reçoit aucune proposition), sinon elle donne le geste dans la fenêtre Variables, car une variable distante ne s'écrit pas ; l'analyse charge pour cela les valeurs des variables de `layout` des familles que les tokens liés demandent.
Les genres de structure que le kit rend sans correction ont leur carte : `variable-inconnue` va dans Variables manquantes, `rampe-autre-palette` et `sens-partage` dans Crans, `branche-de-mode` dans Modes, `role-en-double` dans Valeurs, `cible-inaccessible` dans Alias, `theme-en-double` dans Rangement. Les constats `couche` d'une même collection et d'une même couche visée forment une seule carte, qui compte les variables et les modes et déplie la liste des variables. `theme-non-reconnu` est une information en tête du mode Tokens, hors des cartes et de leurs nombres. Une question de structure montre ses réponses sans en cocher aucune ; la question du texte des boutons décrit le rendu, texte noir ou texte blanc, jamais le sens de la palette.

Toutes les cases de l'onglet arrivent décochées, sauf le remplacement unique d'un alias C20 et une liaison de style aux valeurs égales (C96, champ hors du groupe) : un seul pied compte les noms cochés de Noms et les corrections de structure cochées. Appliquer écrit d'abord les renommages, puis les corrections de structure par identifiant de variable, que le sandbox relit avant d'écrire. Un échec des renommages arrête les corrections. Quand des renommages sont écrits et qu'aucune correction n'est cochée, Appliquer relit les variables et la structure après le `bilan` des renommages ; un refus, une erreur ou un abandon ne relit rien. Avant d'écrire une correction de scope ou d'alias de mode, le sandbox vérifie que la variable porte encore le nom lu avec le constat ; sinon il saute la correction en `objet-change`, et la relecture la propose de nouveau si elle tient. Chaque section qui a des cases porte « Tout cocher » et « Tout décocher » ; le pied porte « Tout cocher » global.

### Convention des noms en structure libre

Sous « Structure libre » et « Changer », Règles propose l’écriture des groupes,
des variables et des collections. Le premier passage ouvre « Écriture des groupes
et des variables », avec les écritures dominantes du fichier. Avant le choix,
aucune écriture ne renomme le fichier. Le choix des collections et le signalement
des noms publiés complètent la même entrée `ecriture` que celle d’UCM. Le lecteur
partagé du kit relit ces champs facultatifs.

Le vocabulaire montre seulement les règles du designer, d’origine « Personnalisé ».
Il ne propose aucun terme UCM ni section « Sans règle » de termes UCM. Noms garde
les questions de faute de frappe et de mots collés aux seuils du kit. Les questions
d’abréviation et de collection UCM restent absentes. Une faute de frappe ne porte
aucune pastille d’origine.

Hors UCM, une faute doit inverser deux lettres voisines ou changer une lettre
répétée entre deux mots observés. Un pluriel et une substitution seule ne donnent
aucune question de faute. Les questions de mots collés gardent leur calcul.

Les renommages suivent les écritures choisies et les remplacements du designer.
Un nouveau groupe arrive coché, sauf celui des noms à rendre compatibles. Une case déjà décochée garde le choix du designer.
Les collisions et Appliquer suivent le chemin d’écriture existant des noms.
L’architecture UCM garde son vocabulaire et son comportement.

La section « Noms publiés » termine Règles. Elle explique « UCM Exporter remplace
certains caractères et modifie les tirets dans les noms publiés. ».
La case « Signaler les noms que l’Exporter change à la publication » arrive
décochée et porte les nombres de noms des deux sortes, les caractères d’abord. Cochée, elle ajoute une carte
À vérifier par nom transformé. La carte montre le nom CSS complet et ne porte
aucune correction. `joinTokenPath` et `tokenCssVariable` du kit calculent ce nom.
Les séparateurs de dossiers et la conversion en minuscules ne déclenchent pas
ce signalement.

`nomsChangesALaPublication` classe chaque nom dans le kit. La sorte `caracteres`
signale un segment contenant un caractère hors de `[A-Za-z0-9_-]`. La sorte
`forme` couvre les autres changements. Le kit place `caracteres` avant `forme`
et conserve l’ordre dans chaque sorte. Les lecteurs utilisent cette sorte.
Les cartes portent « Caractère remplacé à la publication » ou « Tirets modifiés
à la publication » dans cet ordre.

Un nom de sorte `caracteres` reçoit un nom compatible (`nomCompatible` du kit, champ
`propose` de `nomsChangesALaPublication`) : chaque suite de caractères hors de
`[a-z0-9_-]` devient un tiret, segment par segment, les tirets répétés et ceux de
bord tombent, les accents et les majuscules suivent la publication
(`actions-(bouton---puce)` donne `actions-bouton-puce`). Le nom publié reste le même.
Aucun mot du nom n'est lu. Un nom compatible déjà porté dans la collection, ou
donné à deux noms, ne se propose pas : la ligne reste sans geste. Case Signaler
cochée hors UCM, `avecLesNomsCompatibles` (`nomenclature/calcul.ts`) ajoute chaque
proposition aux renommages, sous la règle `nom-publie`, sauf pour une variable que le
calcul renomme déjà ou ne renomme pas. Le groupe paraît dans Noms sous « Noms à
rendre compatibles » et arrive décoché, contrairement aux autres groupes hors UCM :
un renommage casse le code qui lit l'ancien nom. Appliquer et l'Historique suivent
l'écriture des noms. Règles ne montre que le compte, avec « dont N avec un nom
proposé dans Noms ».

### Défauts physiques des variables hors UCM (C63)

Hors UCM, `lire-structure` rend avec C95 et C96 les genres de C63 qui jugent un fait du fichier, sans règle de couche : `alias-supprime` (la cible d'un alias n'est plus dans les variables locales, preuve de `estSupprimee`), `sans-valeur-en-mode` (une variable lue en entier n'a pas de valeur pour un mode de sa collection). Aucun ne porte de correction ni de question cochée ; une voisine de même dernier segment n'est jamais citée. Une cible dont la lecture est refusée ou introuvable n'est jamais un alias supprimé. Les autres genres de C63 (couleur sans alias, scopes, valeur vide, doublons d'échelle, thème, taille selon le mode, axes de style) restent propres à la structure UCM. Un catalogue illisible ou refusé ne rend aucun de ces constats et laisse ceux des styles.

Hors UCM, les cartes citent le chemin de la variable sans pastille de collection ni de rôle. Les cartes UCM gardent leurs pastilles. Le mode Tokens range ces cartes dans Alias et Modes, qui ne paraissent hors UCM qu'avec une carte, avant Textes et Ombres. Elles n'offrent ni case, ni Ignorer, ni sceau. Une cible non lue entre au catalogue du fichier sans collection : `library-inactive` et `cible-inaccessible`, que les producteurs du kit rendent seulement avec la collection de la cible, ne sortent donc d'aucune lecture, en UCM comme hors UCM.

### Règles d'alias entre collections (C63, genre `alias-attendu`)

L'onglet Library de la Configuration, absent en structure UCM, propose un couple de collections lues quand une variable de la source cite la cible. La collection elle-même se propose quand ses variables se citent entre elles. Une source et un type communs forment une règle dont les cibles cochées sont admises dans chaque mode. La case d'une règle dit « Signaler les couleurs de {source} sans alias vers {cible} » (« les variables » pour une règle de tous les types, « les collections cochées » à plusieurs cibles) et le nombre de variables qu'elle signale (`compterLesVariablesSignalees`) ; décochée, elle donne le nombre que la case ajouterait. Une source à plusieurs cibles montre ensuite une case et le nombre d'alias de chaque cible. Cocher la source coche les cibles au compte d'alias le plus élevé, ex æquo compris. Retirer la dernière cible décoche la règle. Aucune règle n'est cochée au départ. Les couples cochés se rangent sous `CLES_D_ARCHITECT.reglesDAlias`, en liste JSON de `{ source, cible, type, modesDesDossiers? }` (`COLOR` ou `null`). Une collection qui n'est plus lue reste rangée et ne se juge pas. Changer les cibles périme l'analyse du mode Tokens.

Le mode Tokens rend, hors UCM, un C63 `alias-attendu` par variable et règle regroupée qui garde une valeur saisie ou un alias vers une collection non cochée dans un mode, sans pastille ni Ignorer. La carte porte une correction par mode saisi quand une seule variable des cibles cochées, du même type, a exactement la valeur saisie (couleur à l'octet près, alpha compris ; nombre exact ; même mode pour une cible interne, sinon mode par défaut de la cible). Une cible lue en partie ou une couleur saisie avec une opacité de remplissage ne donnent aucune correction par valeur égale. Quand au moins deux variables des cibles cochées ont la valeur saisie dans chaque mode saisi (l'intersection des candidates de chaque mode), la carte garde le genre `alias-attendu` et pose une question à choix unique, dont les candidates portent leur chemin entier, collection comprise. Valider écrit cette réponse (`appliquer-structure`, champ `reponse`) : le kit rend une correction par mode saisi vers la variable choisie, que le sandbox écrit par le chemin de `alias-de-mode`. Une réponse hors des candidates laisse la question. Une correction arrive cochée quand son rendu reste le même dans chaque mode de la cible. Une association de dossier demande toujours confirmation. Un nombre vers une cible à `ALL_SCOPES`, ou vers une cible sans scope quand la variable n'a pas non plus de scope précis, demande aussi confirmation quand aucune autre variable du même dossier source ne suit la règle. Les faits `renduIdentique`, `parDossierDeMode` et `sansVoisineEnRegle` portent ces preuves ou ces motifs. Une carte sans correction ni question offre « Garder tel quel » (action principale, nom accessible « Garder tel quel : {variable} ») : le sandbox range l'identifiant du constat dans la liste d'Ignorer avec la marque « gardé », sans justification, et la carte passe sous « Gardés tels quels », où « Ne plus garder » la retire de la liste ; une carte à question n'a pas ce geste. Tant que `ignorerUnConstat` refuse un fichier sans déclaration UCM, ce rangement n'écrit rien dans un fichier libre. `ecrireLaStructure` écrit ces corrections hors UCM (ligne `valeur-saisie` du journal, qui garde la valeur saisie) ; l'Historique annule ce lot par « Annuler ces corrections », en structure libre comme en structure UCM. Seule une déclaration de structure illisible refuse l'annulation. Une variable dont aucune cible ne porte le type ne reçoit aucun constat. Une chaîne d'alias qui atteint une collection cochée est admise jusqu'à la profondeur commune du kit. Les candidates excluent la variable corrigée. Dans un mode, quand une candidate ne cite aucune collection cochée, seules ces candidates restent (Q5 de P58). Parmi elles, une variable de la collection source saisie dans ce mode passe après les autres, car elle enfreint la même règle. Le graphe des alias conservés et des propositions retire les corrections et les choix qui fermeraient une boucle. L'ancien alias du mode remplacé sort du graphe. Une correction retirée rétablit cet ancien alias au passage suivant. Un mode sans candidat empêche les corrections par valeur seule. Une correction qui rétablit une collection sautée conserve les corrections trouvées pour les autres modes. Les faits portent `cibles`, chaîne de noms triée, `nombreDeCibles` et `ordreDesModes`, noms dans l'ordre de la collection. Le lecteur `lireLesCiblesDAlias` du kit rend la liste des cibles. L'identifiant porte la source et le type, sans les cibles. Le rangement en cartes suit « Cartes d'alias en structure libre ». La phrase et le geste citent chaque cible cochée.

Quand un seul mode porte une valeur saisie et que tous les autres modes, au moins deux, citent la même variable cible de même type, cette variable donne un indice. Le fait `memeQueLesAutresModes` porte cette provenance. Pour une cible interne, seule la valeur du mode écrit se compare, car les autres modes citent déjà cette cible. Pour une cible externe, tous ses modes se comparent. Les faits `valeurAvant` et `valeurApres` donnent les deux valeurs. Une association déclarée reste prioritaire.

Dans une paire déclarée à « Comparer », les autres variables de la même collection source associent les modes aux groupes. Un groupe doit réunir au moins trois quarts des variables qui citent la paire dans ce mode. Les deux modes doivent désigner les deux groupes opposés. Le même chemin relatif de même type dans le groupe du mode remplace alors la valeur saisie ou l’alias hors de la paire. Le fait paireDeGroupes porte cette provenance. Les choix de paires passent par la même entrée du Worker et du sandbox. La réponse à une question les reçoit aussi (`corrigerLaQuestionDAlias`) : la carte garde les corrections que la paire donne aux autres modes.

Un alias qui atteint une collection cible par d'autres variables suit la règle, sauf quand il va à rebours. Avec les règles « Mode vers Theme » et « Theme vers Primitives », une variable de Theme qui cite une variable de Mode reçoit le constat, même si celle-ci ramène à Primitives. L'ordre se lit dans toutes les règles cochées du même type, de proche en proche (`collectionsEnAval`). Deux collections que les règles relient dans les deux sens n'ont pas d'ordre.

Quand un alias saute les collections cibles, le moteur cherche leurs variables de même type qui citent directement sa cible dans le mode comparé. Une seule candidate donne la correction vers cet intermédiaire. Plusieurs candidates posent une question. Si un autre mode porte déjà une correction, le moteur la conserve. L'écran montre la question jusqu'à la réponse. La carte suivante réunit la correction conservée et celle du choix. Parmi plusieurs candidates de même valeur, la seule déjà citée par une autre variable de la collection source passe avant la question. Les alias du constat et des autres collections ne comptent pas pour cette règle.

#### Indices du fichier avant la question

Quand un mode a plusieurs candidates, quand la collection visée n'est lue qu'en partie, ou quand un mode sans candidate appartient à une variable qui a une question, les indices suivants désignent la cible. Le premier qui donne une seule variable l'emporte. Un indice qui en donne plusieurs limite les suivants à celles-ci (`indicesDAlias.ts`) :

1. le chemin relatif que les autres modes de la variable citent, cherché dans le dossier de ce mode ;
2. le même chemin que la variable, dans le dossier de ce mode ;
3. la variable que tous les modes en règle citent ;
4. le dossier que les variables voisines citent, pour le même dernier segment et la même valeur.

Une variable d'une autre valeur n'est retenue que par deux citations du même chemin relatif, par le même chemin dans le dossier du mode ou par deux citations de la même variable ; jamais quand la collection visée n'est lue qu'en partie. À valeur égale, la variable que plus de la moitié des autres modes citent passe devant une homonyme. La correction arrive cochée à rendu identique ; une cible de la même collection se compare dans le seul mode écrit. Quand les indices ne désignent rien et que plus de 12 candidates restent, le constat ne pose plus de question : la carte dit leur nombre, la valeur et le geste à faire dans Figma (faits `sansListe` et `valeurPartagee`).

Quand l'indice ou la cible commune des autres modes donne une autre valeur et que des candidates admises ont la valeur actuelle, le constat pose une question sans correction. Les candidates de même valeur précèdent celle de l'indice ; une candidate qui fermerait une boucle ne compte pas. Une candidate unique de même valeur reste la correction devant un indice de chemin. Chaque candidate porte `raison` (`meme-valeur` ou `autres-modes`) et `valeur` dans le mode de la question (couleur hexadécimale, nombre, texte ou booléen). La correction par l'indice reste quand plus de `CANDIDATES_LISTEES_AU_PLUS` candidates ont la même valeur. Elle reste aussi quand au moins trois variables du même dossier parent et du même mode ont toutes la même valeur actuelle dans ce cas.

Un `alias-attendu` sans correction porte `sansCandidate`. La valeur `lecture-partielle` indique une collection visée lue en partie. La valeur `ecartee` indique une candidate de même valeur que les gardes ont retirée. La valeur `aucune` couvre les autres cas.

L'écriture d'un remplacement relit `aRelire.avant`. Un alias changé depuis l'analyse refuse la correction. L'Historique remet la valeur saisie ou l'alias précédent.

### Paires de groupes à comparer (C63, genres `alias-entre-groupes`, `nom-d-un-seul-cote` et `dossier-d-un-seul-cote`)

Une règle d'alias peut associer un dossier de la collection cible à un identifiant de mode source (`modesDesDossiers`). Les dossiers proposés sont ceux qui séparent les candidates d'une question : leurs chemins jusqu'au premier segment qui diffère. Quand plusieurs candidates ont la même valeur, le moteur retient celles que le dossier déclaré pour ce mode range, à toute profondeur. La Configuration lit ces dossiers dans les questions de la dernière analyse, sans refaire le contrôle des alias dans le sandbox ; sans analyse, seuls les dossiers déjà associés restent. Tous les modes saisis doivent garder une seule candidate pour proposer les corrections. Ces corrections arrivent décochées (`parDossierDeMode`). Sous la case d'une règle cochée, une ligne repliée « Proposer les nuances de {cible} selon le mode », ou « Proposer les variables de {cible} selon le mode » quand la règle ne porte pas sur les couleurs, donne chaque dossier et son mode en vigueur ; dépliée, elle montre une liste par dossier. Une association absente est automatique et le contrôle l'applique : la page n'écrit rien à l'affichage. Un choix du designer range toute la liste en vigueur.

Une règle cochée dont un dossier n'a aucune variable à alias vers ses cibles pose une question (C63 `dossier-hors-regle`, Q1 de P58) au lieu d'une carte par variable. Les comptes `ailleurs` et `ailleursSur` excluent seulement ce dossier, en comptant les autres dossiers hors règle. Le seuil de trois quarts qui propose la question reste inchangé. La page Library montre sous la case une ligne par dossier, avec « C'est voulu » et « Signaler », sans bouton enfoncé avant la réponse ; un second clic sur le bouton enfoncé la retire. La ligne d'un dossier déjà répondu dont une variable a reçu un alias dit « Dossier {dossier}, {n} variables. » au lieu de « n'ont aucun alias », sans le compte des autres dossiers. Le mode Tokens montre la même question en carte dans la section Alias, sans Ignorer. « Choisir » range la réponse dans la règle (`choisirUnDossier`, message `ranger-regles-d-alias`) puis relit la structure. Le message `structure` porte les règles rangées dès qu'il porte une telle question ; sans elles, l'interface n'envoie aucune liste.

`Mode/clair` et `Mode/sombre` portent deux versions d'un thème sans utiliser les modes Figma. La section « Comparer deux groupes » de l'onglet Library, sous « Alias entre collections », propose les paires que le kit trouve (`pairesDeGroupesAProposer`) dans les collections lues du fichier et de la library retenue. Deux groupes sont frères quand ils ont le même parent dans la même collection, à toute profondeur ; les noms d'un groupe sont les chemins de ses variables sous lui. Une paire est proposée quand trois conditions tiennent : noms communs sur union des noms d'au moins 80 %, au moins 20 noms dans chacun des deux groupes, et une grappe d'au plus 4 groupes (le groupe, lui compris, et ses frères qui atteignent 80 % avec lui) pour chacun des deux groupes. Les trois seuils sont des constantes nommées du kit (`RECOUVREMENT_MINIMUM`, `VARIABLES_MINIMUM_PAR_GROUPE`, `GRAPPE_MAXIMALE`) ; la mesure de leur choix est dans `_local/p46/mesures-5.7-S/`. Une paire est écartée si chaque chemin commun porte des deux côtés une liste de scopes connue, non vide et différente, car deux familles de propriétés déclarent des emplois différents. `ALL_FILLS` vaut ses trois remplissages. Une liste absente, vide ou contenant `ALL_SCOPES`, ou un seul chemin commun de scopes égaux, conserve la proposition. Une paire est retirée si ses deux groupes ont un ancêtre commun strict qui figure dans une autre paire proposée de la même collection. Une paire déjà choisie reste dans la liste tant que ses deux groupes existent, même si la règle ne la propose plus.

La ligne d'une paire donne les deux chemins, « {n} différences » ou « {n} différences, dont {k} gardées » (« aucune différence » sans écart), et un choix « Comparer / Indépendants » sans valeur au départ. Le compte est celui du contrôle du kit, lancé comme si la paire était à « Comparer » : noms d'un seul côté et alias entre les deux groupes, différences gardées comprises. Les choix se rangent à la racine du document sous `CLES_D_ARCHITECT.pairesDeGroupes`, en liste JSON de `{ collection, a, b, choix, exceptions }` (`a` et `b` : les chemins des deux groupes dans la collection, triés ; `choix` vaut `comparer` ou `independants`). Choisir garde les exceptions de la paire. Une paire dont un groupe n'existe plus reste rangée et ne juge rien ; un changement effectif périme l'analyse, comme une règle d'alias.

Le mode Tokens rend, hors UCM et pour chaque paire à « Comparer », des cartes À vérifier sans pastille et sans Ignorer :

- `alias-entre-groupes` (section Alias). Une variable d'un groupe cite une variable de l'autre groupe dans au moins un mode. Le constat reste de type `verifier`. Chaque mode concerné reçoit une correction `alias-de-mode` vers le même chemin sous son propre groupe, si ce chemin existe dans sa collection avec le même type. La correction est absente si la chaîne d'alias du chemin proposé revient à la variable corrigée ou forme déjà une boucle. `aRelire.avant` porte la clé de la cible lue. Les autres modes restent inchangés. Le rangement et les réponses suivent « Cartes d'alias en structure libre ».
- `dossier-d-un-seul-cote` (section Modes) : les dossiers les plus hauts absents de l'autre groupe absorbent les cartes de leurs variables. Les dossiers de même parent forment une carte. Deux cartes du même groupe fusionnent si leurs dossiers et leurs candidats ont les mêmes listes de derniers segments sous des parents différents. Le fait `dossiers` donne les chemins montrés dans l'ordre du catalogue, séparés par un saut de ligne. `nombre` donne le total des variables absorbées. `candidats` donne les chemins montrés sans doublon, séparés par un saut de ligne. Les candidats de chaque parent sont triés par ordre alphabétique. Le groupe `a` est rendu avant `b`. Un dossier de `b` déjà cité comme candidat reste absorbé sans carte. Garder range `dossiers:` suivi des chemins des dossiers dans la collection, groupe compris, triés et séparés par `|`. Seule cette exception exacte retire la carte. Les variables restent absorbées.
- `nom-d-un-seul-cote` (section Modes) : hors des dossiers absorbés, une variable dont le nom relatif au groupe manque à l'autre groupe. Le nom le plus proche est, parmi les noms que seul l'autre groupe porte et qui sont dans le même dossier (tous les segments sauf le dernier), celui dont le dernier segment a la plus petite distance de Levenshtein, puis l'ordre alphabétique. Sans nom dans le même dossier, le nom proche est le seul nom de même dernier segment qui ne diffère que d'un segment du dossier, cas d'un dossier renommé (`hovered-action` devenu `hovered-closable`) ; deux tels noms n'en donnent aucun, car la distance d'édition ne départage pas deux renommages. Geste : donner le même nom aux deux variables, ou « Garder cette différence ».

Un couple de dossiers doit partager au moins une feuille de même chemin relatif et de même type sous chaque parent. Un seul dossier face à un seul candidat sous chaque parent donne une correction par variable, si le dernier segment du candidat est commun à tous les parents. De deux à douze couples de derniers segments donnent une question. Chaque candidat porte un identifiant stable du couple. La réponse vaut pour tous les parents. Elle ajoute le couple restant seulement lorsqu’il reste un dossier et un candidat compatibles. Aucun couple ou plus de douze couples laissent la carte sans proposition. Une collision de nom dans la collection retire toutes les corrections du dossier. La règle ne lit aucun mot des noms et ne mesure aucune distance d’édition. La direction suit l'usage du fichier : quand plus de dossiers de même rang (même profondeur, même parent direct) portent le nom du dossier absent que celui de son candidat, la carte renomme le candidat. À égalité, la direction reste celle de la lecture et la case reste décochée.

La carte de correction montre une ligne par dossier, avec les chemins avant et après et le nombre de variables. Sa case coche toutes les corrections du dossier et arrive décochée. Les variables gardent leurs liaisons. Leur nom publié change. « Garder cette différence » reste disponible. Un constat gardé ne porte ni correction ni question. Le sandbox transforme la réponse par `corrigerLaQuestionDeDossier` du kit sans écrire. Appliquer réutilise `ecrireLaStructure` et `renommerLesVariablesLocales`. La constante `REGLE_DU_RENOMMAGE_DE_DOSSIER` identifie ces corrections et leurs lignes `nom` du journal. L’écriture relit la déclaration avant le lot synchrone de renommages. Le lot construit un seul inventaire et écrit sans attente entre son contrôle et son dernier nom. Il passe après les autres corrections du même Appliquer, qui relisent le nom de l’analyse. L’Historique emploie le même lot et rend les noms avant les autres lignes. Une déclaration illisible refuse le renommage. L’Historique remet les noms précédents en structure libre.

Garder range l'exception dans l'entrée de la paire, sans justification : `alias:{chemin dans la collection}`, `nom:{chemin dans la collection}` ou `dossiers:{chemins des dossiers dans la collection, triés et séparés par |}`. La structure est relue, la carte ne revient pas, et la ligne de la paire compte la différence. La carte gardée reste visible : le mode Tokens la range dans la section repliable « Gardés tels quels », fermée par défaut, sous les constats à faire et avant les Ignorés, avec la tête « Gardé tel quel » et pour seule action « Ne plus garder ». Cette action retire l'exception de la paire sans justification, périme l'analyse du composant et relit la structure ; la carte revient dans les constats à faire et la ligne de la paire compte une différence gardée de moins. Les cartes gardées ne comptent ni dans les puces ni dans le total des constats, comme les constats gardés du mode Composant. Sur une carte à faire, Garder est le bouton principal. « Indépendants » et l'absence de choix ne donnent aucun constat. Les modes Figma d'une même collection se comparent sans réglage et ne passent pas par cette section.

### Mode croisé (C63, genre `mode-croise`)

Hors UCM, sans réglage. Une collection à plusieurs modes a des alias vers une collection dont un segment de chemin porte le nom du mode (`modeDuDossier.ts`). Quand au moins 90 % de ces alias, et au moins 10, citent le dossier de leur mode, une valeur qui cite le dossier d'un autre mode est un constat « à vérifier » par variable (`C63:<clé>:mode-croise`). Quand seuls certains de ses modes ont une correction, les autres ont leur propre constat (`C63:<clé>:mode-croise:sans-jumelle`). Un mode qu'un autre genre d'alias juge déjà n'en reçoit pas. La correction `alias-de-mode` vise le même chemin dans le dossier du mode quand il existe ; elle arrive cochée quand le rendu reste identique dans chaque mode corrigé. Les faits portent `cle`, `idsDesModes`, `citations`, `suivent` et `sur`. Les faits `dossiersAttendus` et `cibles` nomment le dossier du mode et la collection citée. La carte, rangée dans Alias, réunit les variables d'un dossier.

### Cartes d'alias en structure libre

Le kit range les constats d'alias en défauts, puis les défauts en cartes (`rangerLesAlias`). Un défaut réunit les constats qu'un seul geste règle. Son état dit ce geste :

- `question` : la correction change l'écran, ou le designer choisit entre plusieurs variables ou plusieurs réponses. Aucune réponse n'est choisie d'avance, et Valider l'écrit.
- `corriger` : aucune correction. La carte offre « Garder » et « Choisir une variable ».
- `correction` : rien ne change à l'écran. Les cases arrivent cochées selon `aliasCocheParDefaut`, et Appliquer les écrit.

Les questions viennent d'abord, puis `corriger`, puis les corrections. À état égal, les cartes de composant précèdent les autres. La règle du fichier se dit une fois en tête d'Alias, avec « Modifier ». Aucune phrase ne dit que le lecteur a choisi la règle, car un autre designer a pu la cocher.

Hors carte de composant, les corrections sans effet forment un défaut par collection source et par sorte (couleur ou autre). Les règles, les genres et les dossiers ne les séparent pas. Les constats sans correction ni question forment un défaut par collection source, sorte et raison (valeur saisie, lien vers une autre collection, lien vers le dossier d'un autre mode, ou lien vers un autre groupe nommé). Une question garde sa carte. Chaque correction conserve son état coché ou décoché.

#### Dossiers de composants

Le kit ne lit aucun nom pour reconnaître un composant. Il propose les dossiers dont au moins 3 sous-dossiers (`SOUS_DOSSIERS_COMMUNS_MINIMUM`) se retrouvent dans un dossier d'une autre collection, et au moins un quart du compte du premier. Un dossier dont un parent ou un enfant en partage davantage ne se propose pas. La question « Réunir les constats par composant ? » se pose une fois par fichier, en tête d’Alias, avec les cases cochées. Elle donne le nombre de cartes avant et après le choix, calculé par `rangerLesAlias` et mis à jour à chaque case. Un nombre identique ne pose aucune question. « Réunir » range les dossiers cochés et « Ne pas réunir » une liste vide. Une réponse partielle reste une réponse pour ce fichier. La réponse se range à la racine du document sous `CLES_D_ARCHITECT.dossiersDeComposants` et se change dans l'onglet Library. Elle ne périme pas l'analyse d'un composant.

Le composant d'une variable est le segment qui suit son dossier coché. Au moins deux défauts différents du même composant dans Alias forment une `CarteDeComposant` du kit : un en-tête avec son nom et ses collections, puis une ligne par défaut, la première ouverte. Un seul défaut à l'état `question` garde une carte simple, avec le signe de composant devant son chemin. Un composant dont le seul défaut est `correction` ou `corriger` rejoint les cartes par collection source.

#### Ce qu'une réponse change

`poserLesEffetsDAlias` (`lisibilite.ts`) donne à chaque constat `valeursParMode`, une liste JSON de `{ modes, valeur }`. Les valeurs sont des chaînes. Les seuls modes jugés suivent l'ordre de la collection. Les modes de même valeur se réunissent, sauf si leur correction vise des variables différentes. Le panneau dessine une ligne par valeur, avec ou sans correction. Dans une carte `correction`, une ligne sans correction n'a pas de case. `nombreDeModesDeLaCollection` masque le mode de la ligne quand la collection n’en a qu’un. `apercu` conserve la première valeur pour ses lecteurs actuels.

Les corrections du défaut s'appliquent ensemble pour mesurer les rendus et les contrastes. Quand une réponse partielle existe, `partielle` porte à côté le rendu et le contraste de ses seules corrections. Une paire de couleurs opaques d'un même dossier entre dans `contrastes` si elle atteint 4,5 dans la majorité des combinaisons, avant ou après, et si ses scopes disent texte et fond (`sensConnu`, `raison: 'scopes'`) ou si son dossier contient exactement deux variables de couleur présentes (`raison: 'deux-couleurs'`). Une paire passant de 4,5 ou plus à moins de 3 est perdue. Seules ces paires participent à la recherche de la réponse partielle.

Dans un dossier de plus de deux couleurs sans scopes texte et fond, `pertesAVerifier` garde les seules lignes de perte, sous la même forme que `contrastes`. Une paire déclarée comparable donne le groupe opposé. Une paire qui n'atteint pas 4,5 dans la majorité des combinaisons de ce groupe est écartée. Sans groupe opposé, elle reste à vérifier. Ces pertes n'ajoutent aucune réponse partielle. Le panneau les montre sous les couleurs, avec les deux variables, le mode et les contrastes avant et après. Trois lignes précèdent « Voir les N autres ».

Sans scopes texte et fond, une paire se dit « A et B » et son titre parle du contraste. Les scopes seuls permettent « A sur B » et un titre sur le texte. Un titre de gain exige que la première réponse gagne ce contraste. Avant un choix, l’aperçu montre cette première réponse. L’aperçu retire les paires dont le contraste ne change pas avec la réponse. Sans paire changée, il montre les couleurs reliées. Une paire sans scopes montre deux pastilles et son contraste, sans échantillon de texte. La colonne de gauche dit « Aujourd’hui ». Celle de droite nomme le résultat de la réponse montrée (« Relié à Theme », « 3 reliées à dark », « Comme les autres modes », « Liés aux variables »). Sans valeur à droite, elle n’a pas de titre.

Un dossier de couleurs blanches dans un seul mode garde un défaut distinct des autres couleurs de ce mode. La carte donne leur nombre et le mode. Une question à plusieurs variables montre les couleurs, les chemins complets et la raison `autres-modes`, puis propose de garder la valeur. Seules les variables de même couleur au-delà de trois se replient. La réponse des autres modes et Garder restent visibles. Une absence distingue `lecture-partielle` et `ecartee`. Le second cas nomme les variables écartées et leur cause (`saisie-aussi`, `boucle` ou la garde rencontrée). Une raison commune appartient à la description et une raison propre à une ligne séparée.

Dans une carte réunie, les lignes décochées précèdent les autres et donnent leur raison. Chaque valeur conserve sa case et son choix de variable. Un choix depuis une ligne écrit seulement les modes de cette valeur. Les valeurs d’un même constat sans correction partagent la case de leur variable. Garder compte les variables cochées et range chacune une fois. Un lien entre dossiers donne le chemin complet de sa cible.

#### Choisir une variable dans la carte

« Choisir une variable » paraît sur un `alias-attendu` sans correction ou sur une correction sans effet quand le relevé porte au moins une variable du même type dans les collections de la règle. La carte montre une variable à relier à la fois, un champ de recherche et ces variables, celles de même valeur d'abord. Une variable qui cite déjà celle à relier n'y est pas : le lien fermerait une boucle. Aucune n'est proposée. « Passer cette variable » montre la suivante. Le choix ouvert depuis une ligne ne dépend pas des autres cartes et se ferme à Valider. Le sandbox juge la réponse de nouveau (`corrigerVersUneVariable`) : une variable d'une autre collection, d'un autre type, ou qui fermerait une boucle ne s'écrit pas.

#### La même réponse

Après Valider sur la question d'un composant, une carte réunit les autres composants dans le même cas : même genre, mêmes collections, mêmes réponses, même effet sur les textes. Elle paraît quand la question répondue a disparu, et l'écran défile une fois jusqu'à elle. Une question dont une réponse rend un texte illisible n'y figure jamais. « Appliquer aux N autres composants » fait une seule écriture, que l'Historique annule en une fois.

### Jeux de styles et textes des variables (C63, genres `style-hors-du-jeu` et `texte-avec-espace`)

Une library hors UCM range souvent les mêmes styles de texte dans plusieurs dossiers, un par écran (`Bureau/Titre/Grand`, `Tablette/Titre/Grand`, `Mobile/Titre/Grand`). La section « Styles par écran » de l'onglet Library, sous « Comparer deux groupes », les réunit en jeux (`jeuxDeStyles`) : pour chaque rang de dossier (ni le dernier segment du nom, ni un segment que tous les styles partagent), la clé d'un style de texte est son nom sans ce segment ; deux styles de même clé forment un jeu. Quand plusieurs rangs forment des jeux, celui qui couvre le plus de styles l'emporte, à égalité le plus proche de la racine ; un style n'entre que dans un jeu. Un style d'ombre, un style sans dossier et un style seul n'entrent dans aucun jeu. Sur une library de 108 styles de texte, un seul rang forme 36 jeux de 3 styles qui les couvrent tous.

La page ne liste pas les jeux. Son aide cite au plus trois styles du nom présent dans le plus de dossiers et donne le nombre de versions de ce nom (« sont trois des quatre versions » quand il en a plus de trois). Une ligne « Proposer des variables de {collection} pour les tailles » porte l'association des dossiers aux modes : repliée et cochée quand un mode est reconnu, ouverte et décochée sinon ; décocher range une liste vide, changer de collection refait les propositions. Une case par champ de style de texte que `CHAMPS_DES_STYLES` connaît (Police, Style de police, Taille, Interligne, Espacement des lettres, Espacement des paragraphes, Retrait des paragraphes) dit « aucun style » ou « {n} styles sur {m} » : le nombre de noms de style dont ce champ diffère d'un dossier à l'autre, sur ceux dont il se lit. Aucune case n'est cochée au départ et la liste vaut pour toute la library. Un champ lié se compare par la clé de sa variable, un champ en dur par sa valeur. Deux pourcentages se comparent entre eux, car les styles d'un jeu changent de taille : -2 % vaut -2 % sur 32 et sur 40 pixels. Un pourcentage face à des pixels suit l'égalité de C95 (`memeLongueur`, mesure en pixels sur la taille du style) ; un champ lié dans un style et en dur dans un autre diffère, un champ dont la variable ne se lit pas ne juge pas son jeu.

La section « Textes des variables » porte une case « Signaler les textes qui commencent ou finissent par une espace », décochée au départ, avec « {n} textes » : seules les valeurs de texte des variables STRING du fichier comptent, une par mode, alias et variables de library exclus. Les choix se rangent à la racine du document sous `CLES_D_ARCHITECT.jeuxDeStyles`, en objet JSON `{ champs, espaces, exceptions }`. Une exception de jeu nomme le style et le champ (`{ style, champ }`), une exception d'espace nomme le nom entier de la variable et un mode (`{ variable, mode }`). Cocher ou décocher une case garde les exceptions ; un changement effectif périme l'analyse, comme une règle d'alias.

Le mode Tokens rend, hors UCM, trois genres de constats À vérifier dans la section Textes, sans pastille et sans Ignorer :

- `style-hors-du-jeu` : un style dont un champ coché diffère des autres styles de son jeu. Quand un seul groupe de styles égaux deux à deux couvre plus de la moitié du jeu, seuls les autres styles reçoivent une carte et la phrase cite la valeur des autres ; sinon chaque style du jeu reçoit la sienne et la phrase dit seulement que les styles du jeu n'ont pas la même valeur, sans désigner de côté juste. Geste : changer le champ dans Figma, ou « Garder cette différence ».
- `jeux-identiques` : des dossiers portent exactement les mêmes styles, chaque champ de `CHAMPS_DE_JEU` lié à la même variable ou en dur avec la même valeur, et au moins un champ lié. Une valeur différente, un champ illisible, une liaison différente ou un style supplémentaire distingue les dossiers. La règle exige au moins un champ coché. Un constat sans correction réunit chaque groupe de dossiers identiques dans l'ordre de `jeuxDeStyles`. Les faits donnent `jeux`, `nombreDeJeux`, `nombreDeStyles` par dossier et `aGarder`. Le dossier à garder est celui que l’[association en vigueur](#styles-locaux-c95) met sur le mode par défaut de sa collection, sinon le premier dossier. Sans catalogue, le premier dossier est retenu. L'identifiant joint les dossiers triés après `C63:jeux-identiques:`. La carte explique que le mode du cadre choisit la valeur et demande de remplacer les styles des autres dossiers dans les maquettes avant de les supprimer. « Garder tel quel » range le constat dans la liste d'Ignorer avec la marque « gardé ». « Ne plus garder » le retire. Le plugin ne supprime aucun style.
- `texte-avec-espace` : une variable de texte dont au moins un mode commence ou finit par une espace (séparateur Unicode `Zs`, espace insécable comprise) quand la règle est cochée. Le constat est unique par variable (`C63:<clé>:texte-avec-espace`) et liste ses modes (`modes`, `nombreDeModes`) ; `variable` est le nom que Figma lui donne et `chemin` son nom entier. Il porte une correction `alias-de-mode` par mode, sans `apres.cle` : `apres.valeur` est le texte sans espace au début ni à la fin, le seul candidat. La carte, rangée dans Textes, arrive cochée, car le rendu ne change que par l'espace retirée. L'écriture exige une variable STRING dont le mode porte encore `aRelire.valeurSaisie` (`fait-faux` sinon), et la ligne `valeur-de-mode` du journal, marquée `texte`, garde le texte d'avant pour Historique. Un mode fait d'espaces n'a pas de correction, car la retirer le viderait : il garde la carte du constat, avec « Garder cette espace ».

Garder range l'exception dans le choix, sans justification, relit la structure et ne ramène pas la carte.

Le Worker de l'interface calcule la page Library (`nomenclature/pageLibrary.ts` `calculerLaPageLibrary`). Le sandbox lit dans Figma le catalogue, les noms des collections, les styles, les choix rangés et la dernière lecture libre. Sans Worker, ou après un repli, le sandbox calcule la même page. La page d'une demande remplacée ne part pas à l'écran, et un choix rangé pendant le calcul relance la page.

Chaque section de la page Library disparaît avec son titre quand elle n'a rien à régler (aucune règle proposée, aucune paire, aucun nom de style commun à plusieurs dossiers, aucun texte avec une espace). Quand les quatre disparaissent après une lecture complète, la page dit « Architect ne trouve rien à régler dans cette library. ». Pour un texte à espace, Garder range l'exception de chaque mode du constat, et un mode gardé sort de sa liste. Sans case cochée, seuls la police et le style de police se jugent : un style isolé reçoit la carte `style-hors-du-jeu` quand il est seul à différer dans un jeu de 3 styles ou plus, et que les autres jeux de la library s'accordent sur ce champ (90 % des jeux et 10 au moins, un jeu gardé compte comme d'accord). En structure UCM, aucun constat. C63 sert les deux genres, en famille `liaisons` et au type `verifier`, comme les paires de groupes.

Quand tous les autres styles du jeu sont d'accord (`autresDAccord: 'oui'`), le constat `style-hors-du-jeu` porte une correction de sorte `liaison`, ciblée sur le style et son champ. La carte montre une case décochée avec la valeur ou la variable actuelle puis celle des autres styles. Le bouton « Garder cette différence » conserve l'exception. Les valeurs gardent leur unité, notamment les pourcentages. Le constat conserve le type `verifier`. Quand les autres styles diffèrent, aucune correction n'est proposée.

Appliquer réutilise l'écriture C96 pour relier le champ à leur variable, depuis une autre liaison ou une valeur saisie. Pour une valeur commune saisie, Appliquer retire la liaison éventuelle et écrit cette valeur. La relecture exige la liaison ou la valeur de l'analyse, unité comprise, sinon la correction saute `fait-faux`. Le journal de structure garde la liaison d'avant ou la valeur saisie d'avant (`liaison-de-style`, avec `valeurAvant` sans liaison, ou `valeur-de-style`). L'Historique remet cet état ligne par ligne et conserve une ligne dont le champ a changé depuis. Ces écritures valent aussi hors UCM.

Le bouton « Garder cette différence » des corrections de jeu envoie `garder-un-ecart-de-jeu`. Le sandbox range l'exception de style et de champ, puis la relecture retire la carte. Le rappel des paires reste distinct.

Avant toute écriture d'un style de texte, la planification charge sa police par `loadFontAsync`. Une valeur saisie de famille ou de style de police charge aussi la police proposée. Les chargements précèdent la dernière relecture sans attente. Dans un lot, la famille et la graisse d'un style s'écrivent après ses autres champs, et la police finale se charge avec les autres. Une police changée hors du lot pendant la planification saute `fait-faux`, un chargement refusé saute `erreur`. L'Historique recharge les polices avant de vérifier l'état courant et de rétablir la valeur ou la liaison ; un refus conserve la ligne avec le motif `erreur`.

### Couleurs transparentes (C63, genre `couleur-transparente`)

En structure libre, le mode Tokens signale chaque variable COLOR présente dont la couleur est transparente dans tous les modes de sa collection. Le contrôle suit les alias et multiplie leur opacité propre par l’alpha de la cible. Une valeur absente ou illisible empêche le constat. Le nom de la variable ne change pas le résultat. La structure UCM ne lance pas ce contrôle.

Une variable dont chaque mode cite une variable transparente dans tous ses modes ne reçoit pas de carte. Une valeur saisie transparente ou un alias rendu transparent par son opacité propre conserve sa carte. Le fait `citee` compte les variables transparentes qui citent cette origine, directement ou par une chaîne. La phrase donne ce nombre quand il dépasse zéro. Garder l'origine ne rétablit pas les cartes des alias.

La catégorie Valeurs contient la carte « À vérifier », sans correction. La phrase indique le nombre de modes en lettres jusqu’à dix, ou « dans son mode » pour un seul mode. Le designer donne une opacité dans la fenêtre Variables ou clique sur « Garder cette couleur ». Ce bouton est l’action principale de la carte.

Garder range l’exception de clé `transparente:<chemin>` dans le choix des jeux du document. La carte rejoint « Gardés tels quels ». « Ne plus garder » retire cette exception et ramène la carte dans Valeurs. Cette règle ne demande aucune déclaration préalable.

### Couleurs confondues d'un dossier (C63, genre `couleurs-confondues`)

En structure libre et sans déclaration, le mode Tokens signale un dossier dont toutes les couleurs sont opaques et identiques dans une combinaison de modes, quand deux d'entre elles atteignent 4,5:1 dans une autre combinaison. Un texte et son fond ne se distinguent alors plus. Les scopes de Figma doivent admettre ces deux couleurs en texte et en fond. Aucun nom de variable ne se juge. Un dossier identique partout, jamais lisible, transparent, d'une seule couleur ou qui atteint plus de 256 combinaisons ne reçoit rien.

Le défaut suit les alias d'une collection à l'autre. Seul le dossier du bout de la chaîne reçoit la carte : un dossier dont un autre dossier confondu cite au moins deux variables se tait. Les dossiers d'un même parent, confondus dans les mêmes modes, partagent une carte. Le fait `combinaisons` nomme les modes, un par ligne (`sombre + neutre`), sans les collections dont le mode ne change rien. Le fait `couleur` est présent quand la couleur est la même partout.

La catégorie Valeurs contient la carte « À vérifier », sans correction : un dossier peut répéter une couleur exprès (`repos` et `inactif`). « Garder ces couleurs » range une exception `{ confondues, mode }` par dossier et par combinaison dans le choix des jeux. Un dossier gardé dans un mode se juge encore dans les autres. Mesure sur Primer (1 711 variables) : 1 carte, un choix voulu. Sur Spectrum (1 266 variables) : aucune.

### Styles locaux (C95)

En structure libre, la section « Modes des jeux » de la Configuration associe chaque dossier à un mode d'une collection. Les noms égaux pré-remplissent les associations, rangées dès que la section les affiche ; le designer les décoche ou les change. Le choix se range dans `modesDesDossiers` avec les champs, les espaces et les exceptions de `CLES_D_ARCHITECT.jeuxDeStyles`. Un changement effectif périme l'analyse.

L'analyse n'attend pas cette section. Sans `modesDesDossiers` rangé, le kit calcule la proposition depuis le catalogue (`modesDesDossiersProposes`) : la collection dont les modes portent le nom du plus grand nombre de dossiers, à égalité la première du catalogue, et le mode de même nom de chaque dossier, sans casse ni espaces de bord. Un `modesDesDossiers` rangé, même vide, s'applique tel quel.

La règle R6 retient les variables de cette collection dont chaque mode associé vaut le champ du style correspondant. Le scope doit admettre ce champ. Tous les dossiers du jeu doivent avoir une association dans la même collection. Les noms ne participent pas au calcul. Une seule variable donne une correction `liaison` par style et par champ. Plusieurs variables donnent une question qui les liste. Sans candidat, C95 reste inchangé.

Avant la question, les variables se départagent par leur dossier commun, lu dans la structure de leur chemin. Quand un seul dossier contient une candidate, et une seule, de chaque champ qui en a, chaque champ retient la sienne. Sinon la même règle porte sur la taille et l'interligne seuls. Zéro ou plusieurs groupes laissent la question. La racine d'une collection n'est pas un dossier.

Le mode Tokens pose une seule question pour tous les styles dont chaque champ a une variable unique (`stylesParEcran.ts`) : « Lier les styles aux variables » ou « Garder les valeurs actuelles ». Chaque ligne montre la valeur du style et celle qu'il prend dans un cadre sans mode (faits `parDefaut` et `modeParDefaut`), puis Valider écrit toutes les liaisons.

Un nom de style qu'un champ à plusieurs variables laisse sans réponse unique garde sa carte. Les noms de style qui reçoivent les mêmes variables pour les mêmes champs partagent cette carte, qui les nomme. Chaque champ y paraît une fois, avec ses valeurs actuelles par mode et sa proposition, ou sa liste de candidats sans case. Quand un même mode porte deux valeurs, chaque valeur cite ses styles. Une case de champ retient les corrections de tous les styles de la carte. Un champ sans candidat le dit sur sa ligne et ne sépare pas deux noms. La carte remplace les C95 de ces styles et précise que le mode du cadre choisit la valeur après liaison. Appliquer et Historique réutilisent l'écriture et l'annulation des liaisons de styles. La relecture d'une valeur saisie modifiée refuse la correction en `fait-faux`.

`lire-structure` lit les styles locaux de texte et d'effet une fois (`getLocalTextStylesAsync` et `getLocalEffectStylesAsync`, jamais les styles de peinture) et rend un constat C95 par style dont un champ est écrit en dur. Le constat existe en structure UCM et en structure libre. Hors UCM, `lire-structure` lit le catalogue des variables du fichier une fois, pour les styles et pour les genres physiques de C63.

C96 relève chaque champ lié à une variable illisible, à une variable non distante absente du catalogue local, ou à une variable distante dont une collection locale porte le nom lu. Un style lié à une library dont le fichier n'a aucune collection de ce nom n'est pas jugé, car c'est le montage d'un fichier consommateur. Sans catalogue, seule une liaison illisible est jugée. Il propose l'unique variable locale de même collection, de même nom lu (littéral en structure libre) et de même type. La correction indique si la valeur du candidat dans le mode par défaut égale celle du champ. Sans candidat unique ou sans liaison lisible, le constat reste sans correction.

Le mode Tokens range un C96 de style de texte dans Textes et un C96 de style d'ombre dans Ombres, en structure UCM et en structure libre. Une carte réunit les champs d'un même style (`ui/structure/stylesLies.ts`) : une ligne par champ, avec le libellé du champ, la variable liée aujourd'hui puis la variable locale proposée. D'une collection à l'autre, chaque variable se lit avec sa collection et son nom entier. Dans une même collection, la ligne ne garde que la fin du nom qui change (`FontSize` devient `font-size`, par `partiesQuiChangent` de `ui/structure/carte.ts`), pour que l'avant et l'après tiennent dans leurs colonnes ; un nom identique ne change que de provenance, que la ligne dit par « hors du fichier » et « dans ce fichier ». Les valeurs différentes se montrent toutes les deux ; les valeurs égales se disent par « Même valeur. ». Une correction aux valeurs égales arrive cochée, une correction aux valeurs différentes décochée. Un champ sans correction (zéro ou plusieurs candidats, liaison illisible) garde sa ligne, sans case, et la carte renvoie au panneau du style de Figma.

Appliquer écrit une correction C96 dans `ecriture/structure.ts`, avec le journal et le point d'annulation des autres corrections de structure, en structure UCM comme en structure libre : une liaison de style ne saute jamais `non-ucm`. L'écriture relit le style par `getStyleByIdAsync`, la variable que le champ lie (`aRelire.avant`) et la variable proposée parmi les variables locales. Un style absent, une liaison changée, une variable proposée absente, distante ou d'un autre type que le champ sautent la correction en `objet-change`, sans rien écrire. Un style de texte se relie par `setBoundVariable`. Une ombre se relie par `setBoundVariableForEffect` sur l'effet visé, puis `style.effects` reçoit la copie des effets où seul cet effet change. L'ombre garde son spread, que cette fonction de Figma peut remettre à 0 ; la liaison d'une ombre de layer suit la même règle. La ligne `liaison-de-style` du journal garde les variables d'avant et d'après ; l'annulation remet la variable d'avant tant que le champ lie encore celle d'après. Après Appliquer, la relecture relit les styles : le C96 corrigé disparaît.

Le lecteur garde les noms des champs liés dans `liees`. Avec le port `variables`, il ajoute `liaisons` dans le même ordre sur les styles de texte et sur chaque effet. Chaque liaison porte l'identifiant, la clé, le nom Figma, le nom de collection, le type résolu et `distante` de sa variable. Une variable ou une collection absente ou dont la lecture lève donne `variable: null`, sans arrêter les autres champs. Chaque variable et chaque collection se lit une fois par identifiant pendant la lecture. Sans port `variables`, `liaisons` reste absent.

Les [champs des styles du kit](../kit/invariants/referentiel.md#champs-des-styles) définissent la règle commune à C95 et à l'Exporter, avec la neutralité de D6 avant conversion en CSS (`CHAMPS_DES_STYLES`, `champsEnDurDuStyle`). Un flou de calque ou d'arrière-plan n'est pas jugé.

Chaque champ montre toutes les variables de même valeur : une longueur à 1e-6 px près, une couleur à 8 bits par canal, une chaîne identique, une graisse par son nom ou son poids. Un interligne ou un espacement des lettres en pourcentage garde son pourcentage et se cherche sur sa mesure en pixels (taille × pourcentage). La carte donne la collection de la variable, et les modes où sa valeur égale celle du champ ; le mode ne se déduit jamais du dossier du style. Les variables se classent par scope Figma, sans lire aucun nom : d'abord celles dont le scope admet le champ (`FONT_SIZE` pour la taille, `LINE_HEIGHT`, `LETTER_SPACING`, `FONT_FAMILY`, `FONT_WEIGHT` ou `FONT_STYLE`, `EFFECT_FLOAT` ou `EFFECT_COLOR`), puis celles à tous les scopes ou sans scope lu, puis les autres, dans l'ordre du catalogue à rang égal ; aucune n'est retirée. La carte montre trois variables, puis un repli pour les suivantes, ou « Aucune variable de même valeur. ».

Les styles d'ombre en dur sur les mêmes champs, de même gravité, partagent une carte (`grouperLesStylesEnDur`). Elle les nomme. Chaque champ donne ses valeurs, avec leurs styles quand elles diffèrent, et les variables de chaque valeur. « Garder tel quel » y range chaque constat de la carte. Un style de texte garde sa propre carte C95. En structure libre, les ombres « à vérifier » dont aucune variable n'a la couleur se disent en une carte, sans action, car l'Exporter les publie ainsi.

Le constat C95 ne porte ni correction ni question : une valeur identique ne prouve pas que la variable convient (décision 1.4 de P47). En structure libre, un style dont un champ n'a aucune variable de même valeur est « à vérifier » pour tout le constat (P58 4.5) ; les autres champs gardent leur liste, et un style dont chaque champ a une variable reste « à corriger ». Un catalogue non lu ne rend jamais « à vérifier ». La carte « à corriger » n'a aucune action. La carte « à vérifier » reprend la phrase du C30 libre (`ACTION_DU_C30_LIBRE`) et offre « Garder tel quel » (action principale, nom accessible « Garder tel quel : {style} ») pour tout champ sans variable, texte, espacement des lettres ou couleur d'ombre : le sandbox range l'identifiant du constat dans la liste d'Ignorer avec la marque « gardé », comme pour `alias-attendu`, la carte passe sous « Gardés tels quels » et « Ne plus garder » la retire. En structure UCM elle dit que la publication sera refusée ; en structure libre, que l'Exporter peut publier les valeurs en dur. Dans un fichier hors UCM, Constats reste accessible sous la mention « Structure libre », même sans constat. Il montre Noms, Textes et Ombres, et Alias et Modes quand ils ont une carte. Règles reste accessible hors UCM.

### Champ de style hors du groupe (C63, genre `style-hors-du-groupe`)

Hors UCM, avec le catalogue lu, le mode Tokens demande si un champ de style lié doit suivre le groupe de variables des autres champs. La comparaison porte sur les champs liés d'un même style de texte, ou d'un même effet d'une ombre, dont les variables locales sont dans la même collection. Une liaison que C96 juge périmée n'entre pas. Un champ est hors du groupe quand il est lié à `P/H/reste`, qu'au moins deux autres champs et plus de la moitié des champs comparés sont liés sous un dossier frère `P/G`, et que `P/G/reste` existe une seule fois dans la collection, avec le même type et un scope qui admet le champ. Aucun mot d'un nom n'est lu. Le constat est « à vérifier », un par champ, d'identifiant `C63:<style>:style-hors-du-groupe:<champ>`, suivi de `:<effet>` pour une ombre.

Quand les deux variables ont la même valeur dans chaque mode, le constat porte la liaison, sans question : sa case arrive cochée. Sinon la carte pose une question à deux réponses, dans Textes ou Ombres : lier le champ à `P/G/reste` (avec les deux valeurs du mode par défaut), ou garder la variable liée. La première réponse ne s'écrit pas : la carte devient une correction de liaison d'un style, qui garde la phrase de la question. Sa case arrive décochée. Appliquer et Historique réutilisent l'écriture de C96, et une liaison changée depuis l'analyse saute `fait-faux`. La seconde réponse range le constat dans la liste d'Ignorer avec la marque « gardé » : il passe sous « Gardés tels quels », sans question ni correction, et « Ne plus garder » le ramène.

## Lecture

Le catalogue du fichier garde la clé publiée d'une variable quand elle est unique
dans le relevé. Plusieurs copies de même clé prennent chacune leur identifiant
Figma comme identité, même si leurs valeurs sont identiques. Les alias du fichier
visent ces identités. Une correction vers une copie lit cet identifiant par
`getVariableByIdAsync`, sans réimporter la clé publiée.

| Donnée | Lecture | Limite |
|---|---|---|
| Collections et variables locales | `getLocalVariableCollectionsAsync`, `getLocalVariablesAsync` | Un type de variable inconnu des typings est écarté |
| Cible d'un alias absente du lot local | `getVariableByIdAsync`, puis sa collection par `getVariableCollectionByIdAsync` | Au plus huit lectures en vol, une par identifiant |
| Cible de bibliothèque que cette lecture ne rend pas | `importVariableByKeyAsync`, avec la clé que porte l'identifiant `VariableID:<clé>/<node>` | Échoue quand la bibliothèque ne publie plus la clé, ou sans accès à la bibliothèque |
| Collection étendue | `isExtension`, `parentVariableCollectionId`, `variableOverrides`, `parentModeId` | Résolution à confirmer dans Figma, plan Enterprise |
| Calques du composant lu et styles de texte | `boundVariables`, peintures, effets, grilles, segments de texte | Réactions, valeurs par défaut des propriétés et calques masqués des instances non lus |
| Modes d'un calque | `resolvedVariableModes` sur le variant, `explicitVariableModes` sur chaque layer (`LayerLu.modesExplicites`, absent si aucun). Chaque mode est rangé par nom de collection, ou par identifiant quand deux collections lues portent ce nom | Les modes par défaut d'équipe ne sont pas exposés |
| Calques sous une instance | Textes et icônes visibles, leurs ancêtres jusqu'au layer de l'instance et les frères peints d'ancêtre, sous chaque instance qui n'est pas une dépendance | Au plus 500 calques par instance et 10 000 par relevé ; une lecture refusée laisse le calque absent et consigne une manquée |
| Peinture d'une surcharge | `fills`, `strokes` et `strokeWeight` du calque qu'une surcharge lie, sous la frontière INSTANCE | Une lecture qui lève laisse la peinture absente et consigne une manquée |
| Rayons de coin | `cornerRadius` et les quatre rayons par coin, liés ou non, dans l'ordre haut gauche, haut droit, bas droit, bas gauche | Absents sans `rayonsIllisibles`, les coins sont droits ; une lecture refusée marque le layer `rayonsIllisibles`, et le fond sous lui devient une limite |
| Instance imbriquée et surcharge | Composant principal (`dessin` : descendants visibles tous tracés, lu une fois par composant principal), `componentPropertyReferences.visible`, parents du calque peint jusqu'au layer lu, `isExposedInstance` d'une pièce et de chaque instance posée (`instanceDe.exposee`), `componentPropertyDefinitions` du jeu du composant posé, ou du composant seul, pour dire s'il déclare une propriété INSTANCE_SWAP (`instanceDe.declareUnEchange`, lu une fois par composant principal). `componentProperties` d'une instance non exposée dont le composant déclare une propriété TEXT, pour C104 (`instanceDe.textesPoses`) | Une lecture qui lève laisse le fait absent, ou `expose` à `'inconnu'`, jamais faux. C67 se tait quand l'instance posée est exposée et que son composant déclare un échange ; non exposée avec un échange, il dit `exposition-manquante` |
| Propriétés pour le nommage | `autoRename` d'un texte (`texte.autoRename`), `componentPropertyReferences` entières avec leur suffixe `#…` (`references`), `layoutMode` (`autoLayout`), sur les calques propres de l'hôte et des maîtres locaux de pièces | Absents quand Figma ne les rend pas ; une lecture refusée laisse le champ absent et consigne une manquée ; les calques lus sous une instance ne les portent pas |
| Style appliqué | `textStyleId`, `fillStyleId`, `strokeStyleId` et les `boundVariables` du style : une liaison de même champ et de même variable reçoit `provenance: 'style'` | Une liaison `composant-principal`, de surcharge ou de plage hors texte ne change pas |
| Valeur selon Figma | `resolveForConsumer` sur un calque existant | Aucune chaîne, la valeur seule |
| Library d'un fichier sans variable locale | Noms par `figma.teamLibrary`, valeurs d'un groupe par `importVariableByKeyAsync` à son ouverture, par lots de huit | Modes sans nom avant l'import ; `LIMITE_PAR_GROUPE` variables importées par groupe |
| Catalogue de référence d'une analyse | `theme`, `layout` et `components` de la library choisie : noms d'abord ; valeurs lues par l'identifiant que porte une liaison du relevé quand `getVariableByIdAsync` rend la variable de la même clé, importées par clé sinon | Une entrée est présente, absente, non chargée ou inaccessible ; un identifiant refusé ou d'une autre clé retombe sur l'import |

Le relevé classe chaque instance par `sorteDeLImbrique` du kit. Un composant
préfixé `.` ou `_` reste une pièce, même avec des règles. Sans préfixe, les
règles désignent une dépendance ; leur absence désigne un détail. Les
dimensions liées et l'exposition ne changent pas ce classement.

Le champ interne `wrappers` garde les propriétaires des pièces, component sets
ou composants seuls. Le relevé lit les layers complets de leurs variants,
posés ou non. La file suit les premières rencontres dans les variants de
l'hôte, puis dans ceux des pièces admises. Deux maîtres du même propriétaire
donnent une seule entrée. Deux propriétaires homonymes gardent chacun leur
entrée. Les variants des pièces restent séparés de la matrice de l'hôte.
Leurs liaisons visent les tokens de l'hôte.

Le chargeur de pages du socle prépare la page d'un maître avant ses enfants et
la lecture de ses règles. Le catalogue et la prélecture parcourent les layers
de l'hôte et des pièces par `calquesDuReleve` du kit.

À l'ouverture du mode Tokens, le sandbox demande les listes locales avant que l'interface soit prête ; le premier `lire-releve` les prend une seule fois. La conversion des variables rend la main à Figma toutes les 100 ms et envoie son compte, 80 ms au moins entre deux avancements. Quand plus de huit cibles d'alias restent à lire, `releve-provisoire` porte les variables du fichier avant leur lecture : l'arbre et le tableau s'affichent, une valeur dont la cible n'est pas lue est un trait gris, et le pied donne « Lecture des cibles des alias, 12 sur 80 » avec sa jauge à la place de l'heure. `releve` remplace ce relevé, et la structure ne se demande qu'à ce moment. Une lecture échouée ou annulée retire le relevé provisoire. Seule une interface sans relevé le demande (`provisoire`) : à un Actualiser, les données précédentes restent.

L'écran de chargement du socle couvre la fenêtre de l'ouverture jusqu'aux premières variables (mode Tokens) ou jusqu'à la sélection (mode Composant). Il montre l'étape, son compte et sa jauge. Un fichier sans variable le garde jusqu'à la réponse de la library. Une lecture échouée ou annulée le retire. À sa sortie, l'interface envoie `premiere-vue` ; la console porte alors la ligne `[ucm:demarrage]`, en mode Tokens une fois la lecture des alias finie : interface prête, variables, alias et première vue, en millisecondes depuis le lancement.

Un Actualiser du mode Tokens envoie `lire-releve`, puis relance l'analyse des noms (`noms-analyser`, sans écran de lecture) quand le fichier a déjà un bilan, puis demande `lire-structure` à la réponse du relevé. Il lit les variables locales une fois, en structure libre comme dans un fichier UCM. Les contrôles de structure du kit passent par le Worker de l'interface, qui rend les mêmes constats dans le même ordre ; le sandbox les mène lui-même sans Worker ou après un repli (`indisponible`, `demarrage`, `echec`, `delai`, 15 s). L'envoi part dès que les réglages sont lus et le sandbox reste libre : l'inventaire des noms part pendant les contrôles, qui passent avant le calcul des noms dans la file du Worker. L'onglet Constats reste visible pendant l'analyse. Les cartes de structure paraissent dès la réponse à `lire-structure`, sans attendre le `bilan` des noms ; Noms reste en cours jusqu'à ce bilan (sa bande sans nombre, ni puce ni carte). Chaque message suit un événement du calcul, jamais une minuterie, et deux fils portent des textes distincts. Fil de la structure, en tête des constats tant qu'elle manque : « Lecture des variables… » (listes locales, sans total), « Lecture des cibles des alias, 12 sur 80 » (phase des références), « Vérification des variables et des alias… » (relevé reçu). Fil des noms, dans Noms : « Vérification des noms… » (inventaire, lexique et renommages ; l'inventaire reprend les variables du relevé, donc il n'annonce aucune lecture), « Recherche des termes à harmoniser… » (questions) ; sans étape, Noms reste sans texte tant que la structure manque, puis dit « La vérification des noms continue. ». Le sandbox ou, avec un Worker, le Worker annonce les étapes `lexique` et `questions` par `etape-des-noms`. La barre de lecture de la page de lecture disparaît à N variables sur N. Les cartes de la lecture précédente restent affichées, leurs cases, « Tout cocher » et « Tout décocher », Ignorer et les boutons de fusion désactivés. Appliquer reste désactivé jusqu'aux trois réponses, puis la durée de l'analyse paraît (« analysé à 14:32 en 3 s »), comme le mode Composant. Aucune catégorie ne se déclare tenue avant cette fin. La lecture de l'ouverture est suivie de la même façon. Quand une analyse des noms est en cours et que la structure est reçue, l'écran de lecture de Nomenclature laisse la place aux onglets. `lire-structure` et le `rafraichir` de Nomenclature reprennent cette lecture seulement s'ils suivent ce relevé, sans écriture entre eux et dans les 5 s. Toute autre demande lit Figma, sauf Ignorer et Ne plus ignorer, qui refiltrent la dernière lecture ; Figma ne signale ni un changement fait à la main ni un Ctrl+Z.
Ignorer et « Ne plus ignorer » un constat du mode Tokens refiltrent la dernière lecture de structure, gardée avec son catalogue, sans lire de variable. Ignorer ou rétablir un rôle relance les contrôles du kit sur ce catalogue. Après une écriture, un Appliquer, un nouvel Actualiser ou une lecture refusée, le geste relit Figma. Après Appliquer, `lire-releve` relit les variables du tableau, puis `lire-structure` rend les constats : les constats d'une variable dépendent de ses voisines du groupe et des noms, donc aucune relecture ne se limite aux variables écrites. Un Ctrl+Z de Figma ou un changement à la main ne se voit qu'à l'Actualiser ou à l'Appliquer suivant.

Une cible que ni la lecture ni l'import ne rendent reste « introuvable » ;
elle reste « refusée », avec son message, quand la lecture a levé. Ni l'une
ni l'autre ne prouve une suppression : le catalogue du fichier la garde en
variable inaccessible, sans collection, et le mode Tokens ne dit pas que
l'alias vise une variable supprimée. Une variable que `getVariableByIdAsync`
rend encore parce qu'un alias ou un calque la cite, et qui n'est ni distante ni
parmi les variables locales, est « supprimée » : la lecture la range dans les
cibles manquées, jamais dans les variables, et le mode Tokens signale l'alias
qui la vise (C63, `alias-supprime`). Les listes de `figma.teamLibrary` ne
donnent ni valeur ni chaîne : le relevé d'un fichier qui a des variables
locales ne s'en sert pas.

Figma numérote les modes par fichier : le mode d'une bibliothèque peut porter
l'identifiant d'un mode local. Quand plusieurs collections déclarent le même
identifiant, la collection locale le garde, et chaque collection distante le
reçoit préfixé du sien. Un calque porte ses modes sous les identifiants de
Figma : la [vue composant](#vue-composant) leur applique ce renommage avant de
résoudre.

Figma ne signale pas les changements de variables sans charger toutes les
pages (`documentchange`). Le relevé se relit au geste « Actualiser » ; le pied
de la fenêtre affiche l'heure et le numéro du relevé. Après un échec, la
donnée précédente reste affichée et l'échec s'annonce.

Chaque demande de l'interface porte un numéro. Une réponse d'une demande
remplacée est ignorée ; une annulation ne laisse aucun résultat partiel.

## Résolution

Un contexte choisit au plus un mode par famille, c'est-à-dire une collection
et ses extensions. Pour chaque étape de la chaîne :

1. un calque réel impose son mode explicite ou hérité, quand la résolution
   part d'un calque ;
2. sinon, le contexte donne le mode de la famille ;
3. sinon, la collection prend son `defaultModeId`, jamais sa première
   colonne.

Un mode d'une collection n'est jamais rapproché par son nom d'un mode d'une
autre collection. Un mode d'extension lit la surcharge de l'extension, puis
remonte au mode parent de la base.

Le contexte actif donne à chaque famille son mode par défaut. Une colonne de
la table impose son mode à sa famille ; les autres familles suivent le
contexte actif.

Le résultat est l'un des états suivants, chacun avec les étapes connues :

| État | Sens |
|---|---|
| `resolu` | La chaîne aboutit à une valeur du type de la variable de départ |
| `inaccessible` | Un alias vise une variable que le relevé n'a pu ni lire ni importer |
| `mode-absent` | Une variable n'a aucune valeur pour le mode retenu |
| `cycle` | Le chemin revient sur un couple variable–mode déjà parcouru |
| `type-incompatible` | Un alias vise un autre type, ou une valeur n'a pas le type déclaré |
| `non-pris-en-charge` | Une valeur que le plugin ne sait pas évaluer ; sa donnée source reste lisible |
| `interrompu` | La chaîne dépasse 10 000 étapes ; elle n'est pas déclarée cyclique |

Deux branches qui atteignent la même cible ne forment pas un cycle. Zéro,
`false`, la chaîne vide et l'alpha sont des valeurs comme les autres.

Une couleur composée porte une opacité, que Figma range sous la forme
`{ color, opacity }`. `color` est un alias ou une couleur brute ; `opacity` est un
alias vers une variable FLOAT ou un nombre de 0 à 100 (70 pour 70 %), et au moins
l'un des deux est un alias. `convertirValeur` lit les trois formes par
`couleurComposee` du socle : alias de couleur avec opacité en nombre (la source
garde une fraction de 0 à 1), couleur brute avec opacité aliasée, alias de couleur
avec opacité aliasée. L'opacité multiplie l'alpha de la couleur terminale ;
plusieurs opacités sur une chaîne se multiplient. L'alias d'opacité se suit comme
une variable, dans le contexte de la couleur et avec ses propres alias ; sa valeur
se divise par 100 et se borne à [0, 1]. Une cible absente rend `inaccessible`, une
cible qui n'est pas FLOAT rend `type-incompatible`, une cible sans nombre pour le
mode rend `non-pris-en-charge`, sans valeur inventée. La variable d'opacité compte
parmi les références entrantes de l'index, et l'import suit sa cible avec celle de
la couleur. La cellule et la chaîne affichent l'opacité à côté de la cible : le
pourcentage pour un nombre, le nom de la variable pour un alias. Borne : la règle
de multiplication n'a pas été comparée à Figma sur une cible déjà
transparente ; la marque d'écart de la [vue composant](#vue-composant) donne
la valeur que Figma rend. Une forme voisine, clé en plus d'`opacity` et de
`color` ou couleur brute avec un nombre, reste « non prise en charge ».

### Copier

Dans la vue composant, un clic sur la valeur d'une chaîne dépliée copie la
valeur affichée. Un refus du presse-papiers laisse le texte dans une zone
sélectionnable. Le succès ne s'annonce qu'après une copie réussie.

## Vue composant

Le designer sélectionne un composant dans Figma. La vue affiche ce composant
et ses tokens, un composant à la fois, et suit la sélection. Elle indexe le
relevé des seules variables atteintes depuis ce composant : elle ne dépend pas
du relevé du fichier, et fonctionne dans un fichier sans variable locale.

| Sujet | Règle |
|---|---|
| Sujet lu | Le calque sélectionné s'il est `COMPONENT`, `INSTANCE` ou `COMPONENT_SET`, sinon son plus proche ancêtre de l'un de ces types. Hors de tout composant, la vue invite à en sélectionner un |
| Sélection multiple | Le premier calque décide du sujet ; le pied compte les autres |
| Jeu de variants | La lecture porte sur `defaultVariant`. Un variant prend le nom de son jeu. Après une analyse, la section Variants relit un autre variant : une puce choisit celui qui garde le plus de valeurs du variant affiché. Un variant qui lie des layers que d'autres variants gardent en dur sert de modèle (C81) : sa carte, dans Couleurs ou Tailles et forme, propose ses liaisons aux autres variants, sans rien écrire avant Appliquer |
| Frontière | Toute `INSTANCE` strictement sous le sujet, une icône comprise. Ses calques ne sont pas parcourus : la vue nomme le composant, compte ses instances et l'ouvre au clic |
| Surcharge du parent | Une liaison que le parent pose dans une instance frontière se lit sur le calque que `InstanceNode.overrides` désigne, pour les seuls champs surchargés. Elle se rattache au calque de l'instance ; le relevé de l'analyse garde aussi le calque intérieur qu'elle peint (`surcharge`), qui donne le rôle attendu et reçoit la correction |
| Ligne | Une par couple variable et chaîne de modes. Deux calques qui portent la même variable sous deux modes donnent deux lignes ; `×N` compte les calques |
| Style de texte | Un calque de texte qui porte un style donne une ligne par style. Les variables du style ne font pas de liaison du calque |
| Nature | Couleur, forme, espacement, taille, texte, d'après la propriété liée ; toute autre propriété va dans « Autre » |
| Portée | Un calque sélectionné sous le sujet déjà lu restreint la vue à ce calque et à ses descendants, sans relecture |
| Valeur sans token | Peinture unie visible, rayon d'un layer qui dessine (remplissage, contour, effet ou découpe visibles), épaisseur d'un contour visible, écart et marges d'un auto-layout, taille d'un texte sans style, quand aucune variable ne lie la propriété |
| Panneau des constats | Une analyse porte son identité (jeu, génération) ; l'interface ignore un message d'une autre identité. Dans un fichier déclaré `ucm`, une ligne d'alerte sous le résumé dit « Validé pour l’export. » ou pourquoi le sceau n'est pas posé (message `sceau` ; le nombre de points ouverts que la ligne dit est celui du panneau, `pointsDeLAnalyse`, comme « Tout » et la pastille de la barre) ; sans message, aucune ligne, et une analyse périmée ne la montre plus. Après une écriture, un changement du jeu analysé (un Ctrl+Z en est un) ou la sélection d'un autre jeu, l'analyse est périmée : le panneau garde son sommaire, ses sections et ses cartes sous la note « Les constats datent d'avant le changement. Cliquez Actualiser pour relire. », et tous les gestes d'écriture et d'Ignorer restent inactifs jusqu'à Actualiser ou Analyser. La sélection d'un autre composant, qui ne change rien au document, a ses propres textes : « Un autre composant est sélectionné. Les constats sont ceux du composant analysé. Cliquez Analyser pour analyser la sélection. » La pose du sceau et de sa marque visible ne périme jamais l'analyse qui la pose : les nœuds du témoin qu'elle crée ou retire, descendants compris, sont hors du sujet (`ecarterDuSujet`). Une analyse partielle, annulée ou arrêtée ne conclut jamais « aucun constat ». La bannière d'une analyse partielle liste une ligne par cause et ne dit jamais « N lus sur N » ; elle ne montre aucune section tenue. Le bouton Sélectionner d'une carte sélectionne ses layers dans Figma, ou le calque qu'une surcharge peint, et centre la vue dessus, seul geste du plugin qui change la sélection ; ouvrir une carte ne la change pas. Les constats de rôle d'un même calque dans plusieurs variants forment une carte, dont le lieu nomme le calque par son chemin (`arrow-left-long › Vector`). Un constat `info` (variants désactivés, contraste non mesuré avec sa cause, fond lu sur la page Figma, borne des paires, icône non contrôlée) n'est pas une carte : la dernière section du panneau, repliée à l'arrivée, le range en une ligne qui ne compte pas parmi les constats |

Au-delà de 12 lignes dans la portée, chaque section s'ouvre repliée sur un
résumé : une pastille par couleur, les valeurs distinctes des nombres, les
noms des styles.

**Variables.** Une variable liée à un calque se lit par
`getVariableByIdAsync` et ne s'importe jamais. Les cibles de ses alias suivent
la règle de la section [Lecture](#lecture). Une variable que Figma ne rend pas
donne une ligne dont la chaîne s'arrête sur sa cause, sans valeur.

**Modes.** Chaque ligne se résout avec les modes du calque qui la porte,
explicites ou hérités. Un style de texte se résout avec ceux du premier calque
qui le porte.

**Écart avec Figma.** Le sandbox joint à chaque liaison la valeur de
`resolveForConsumer` sur son calque. Quand elle diffère de celle de la chaîne,
la ligne garde la valeur de la chaîne et porte une marque ; dépliée, elle
donne les deux. Une chaîne qui n'aboutit pas ne produit aucun écart.

**Volume.** Les calques se lisent par lots de 400, avec une pause entre deux
lots, et une nouvelle sélection annule la lecture en cours. Au-delà de 2 000
calques, la lecture s'arrête et le pied compte les calques non lus.

**Aperçu.** L'image du sujet s'exporte par `exportAsync`, large de 720 px au
plus, et arrive après la liste. Le survol d'une ligne entoure ses calques :
leur boîte vient d'`absoluteBoundingBox`, rapportée à `absoluteRenderBounds`
du sujet. Sans image, la zone disparaît ; sans boîte, le calque n'a pas de
cadre.

Aucune de ces lectures n'a été essayée dans Figma. La
[recette](https://github.com/Vassili-g/UCM-Toolkit/blob/202f46e/docs/notes/Recherches/Plugin%20Explorateur%20Tokens/Vue%20composant/RECETTE-VUE-COMPOSANT.md)
les reprend une à une.

Une carte de question porte trois gestes. Ignorer écarte son constat pour le fichier. « Ne plus proposer » retire la question pour le fichier et laisse le constat dans la section de sa catégorie de l'onglet Constats. « Plus tard » la reporte pour la session seulement. Chaque analyse renvoie les propositions retirées avec les constats ignorés (message `ignores`, champ `propositions`).

Une question garde sa carte. La réponse ajoute sous ses réponses l'encart avant et après de la correction tirée, la case cochée ; la carte compte le même point qu'avant. « Appliquer » écrit ses lignes cochées, « Appliquer tout » les prend aussi, « Annuler la réponse » prend la place de « Plus tard ». C104, C105 et un mot sans valeur recommandée n'ont pas de bouton de réponse : cocher répond. La réponse qui ne tire aucune correction n'a pas d'encart, et « Garder tel quel » range la carte. Une fois écrite, la carte reste à sa place, marquée Appliquée, jusqu'à l'analyse suivante.

Une règle ajoutée ou remplie va dans le bloc de règles du composant qui porte la propriété, souvent une pièce interne placée loin du composant analysé. La carte le nomme avant l'écriture. « Montrer le bloc de règles » change de page au besoin, sélectionne le bloc et y amène la vue ; la ligne de réussite du lot porte le même bouton. Elle compte les règles écrites et nomme leurs composants.

## Analyse et corrections

Ignorer un constat exige une justification écrite, quel que soit son code, dans le mode Composant comme dans le mode Tokens (Ignorer, Ignorer pour cette palette, Ignorer dans tout le fichier). Le champ Justification accompagne la carte : le premier clic sur Ignorer l'ouvre, le second ignore. Ignorer reste inactif quand le champ est vide ou ne contient que des espaces. L'écriture refuse aussi ces saisies. Ne plus proposer et Ne plus ignorer ne demandent rien. Un constat ignoré avant cette exigence reste ignoré, sans justification.

La clé partagée `ignorer` conserve sa liste JSON de clés. La clé `justifications-des-ignores` de `CLES_D_ARCHITECT` porte un objet `{ [cle]: { texte, date } }`. La date suit ISO 8601. Un rôle ignoré dans tout le fichier range sa justification sous sa clé `role-ucm:<rôle>`. La carte ignorée affiche le texte sous son titre. Le rapport du composant porte les justifications dans `analyse.justifications`. Le rapport du mode Tokens les joint aux mesures dans `mesures.justifications`. Ne plus ignorer retire la clé et sa justification.

Garder remplace Ignorer pour un constat qui devine une intention : l'état relevé peut être un oubli ou un choix voulu. C87, C88 et C92 le portent (`gardable`) quand la couleur est liée à un token, que le contrat publie comme une couleur réelle ; une couleur en dur (C88 et C92 sans token, C87 `en-dur`) et une peinture de style (C87) ne l'ont pas, car le contrat les perdrait. Le C42 du moteur « « X » n’est que dans N variants sur M », une carte par instance absente de certains variants, le porte aussi, avec le bouton « C’est voulu » et la phrase « Si c’est voulu, cliquez sur « C’est voulu ». » quand le bouton est offert (`TABLE_DU_MOTEUR`, `src/constatsDuMoteur.ts`) : le contrat décrit chaque variant exactement, donc l'absence peut être voulue ; sa clé `moteur:C42:{empreinte}` vient du titre, des nœuds et des éléments du point, et survit à une nouvelle analyse. Les autres C42 du moteur (« n'est pas exposée », « n'a pas la même place », limites d'export) n'ont pas le geste. Les pertes de pièces que l'Exporter publierait (C97 à C103 : sélection non unique, contenu ajouté dans une instance, mode de variables forcé, valeur préférée qui désigne une pièce, layers frères de même nom, échange sans composant nommé, autre réglage non reproduit) sont à vérifier et portent Garder tel quel. Le C99 du mode forcé ne retire rien dans Figma : le composant exporté suit le thème de l'écran. Le geste ne demande aucune justification. Il range l'identifiant dans la même liste `ignorer`, et sa note dans `justifications-des-ignores` devient `{ garde: true, date }` au lieu de `{ texte, date }`. Le sceau lit la liste seule : un constat gardé compte comme ignoré. L'Exporter relit aussi la marque « gardé », et la demande de fusion range ce point sous « Validé par le designer » (SPEC de l'Exporter). Un document écrit avant le geste n'a pas de note `garde` et se relit tel quel. Le message `ignores` porte la liste `gardes`. Sur une carte À faire, « Garder la couleur d'Icon » (« Garder la couleur de {composant} » pour un autre composant, « Garder cette couleur » pour C88, « Garder la couleur du composant interne » pour C87, « Garder ces variants sans l'instance » pour C42) est le bouton principal, à côté de Sélectionner, et Ignorer passe sous « ⋯ ». Une carte de correction ou de question du même constat porte Garder à côté de Sélectionner, sans second bouton principal. Les gardés se rangent dans la section repliable « Gardés tels quels », fermée par défaut et placée avant les Ignorés, avec « Ne plus garder » (même message que Ne plus ignorer). Le choix d'ouverture du designer persiste après un redessin. La structure libre n'écrit aucune clé d'Ignorer : elle n'a pas le geste.

Analyser lit le relevé du jeu de variants et le catalogue de référence : la
library choisie dans la Configuration, sinon les variables du fichier. Le
moteur de l'exporteur (`analyserLeComposant` du socle) et les contrôles de
`@ucm-kit/core/controles` jugent ce relevé. Leurs constats prennent un type
de l'échelle commune (`TypeDAlerte` du kit). Une seule opération court à la
fois, analyse ou écriture : une seconde demande reçoit `occupe`, sauf quand l'opération
en cours est une analyse déjà périmée : son calcul est annulé et la nouvelle demande est servie.
Un `occupe` qui porte `demande` ne change pas l'écriture affichée.

Le relevé copie `variantProperties` de chaque instance dans `instanceDe.valeurs`. Aucun contrôle ne compare plus la taille d'une instance à celle du variant hôte (P41, décision 6). Une lecture refusée garde le maître de l'instance et ajoute une manquée `variantProperties`.

Une analyse crée un seul contexte coopératif (`creerContexteCooperatif` du
socle) : horloge, pause, budget de 25 ms et jeton d'annulation. Le relevé, le
moteur, les contrôles du kit et le calcul des corrections le reçoivent et
cèdent la main entre deux étapes. Le parcours des enfants d'un variant, le
décompte des layers du budget, les lectures de layers, de peintures et de leurs
liaisons, de surcharges, de plages de texte, de modes, de propriétés et de
valeurs de variant cèdent aussi. Les contrôles et les corrections du kit sont
des générateurs ; `calculerParEtapes` enchaîne leurs étapes jusqu'à ce que le
budget soit écoulé, puis cède ; elle lit l'horloge toutes les N étapes, N réglé sur le coût mesuré d'une étape. L'annulation se relit juste après la pause. Le
seuil se vérifie entre unités de travail : les appels Figma, l'énumération des
clés d'un objet et une étape du kit peuvent le dépasser. Le moteur seul ouvre
la portée de mémoire.

Chaque demande crée aussi ses inventaires (`creerInventairesDeLaDemande` du
socle) et les passe au catalogue, au moteur et à la lecture des règles. Le local
est la liste des collections et des variables du fichier : le catalogue du
fichier et le moteur la lisent une fois pour eux deux. Les règles sont le scan
de la page par `extractRules` : le moteur le lit, la lecture des règles le
reprend. Les libraries sont le résultat de `lireLesLibraries`, lancé avec le
relevé puis repris par le catalogue. Un refus se partage comme un succès. Les
inventaires portent aussi la mémoire de ressources de la demande
(`MemoireDeRessources`) : le relevé, les dépendances et le moteur y lisent
chaque variable, collection, style et maître par identifiant une seule fois, le
premier lecteur faisant l'appel, et `decrireLeMaitre` y lit les noms d'une page
une fois par page. Les imports du catalogue peuvent rendre lisible une variable que le relevé a vue refusée : l'analyse lance le catalogue puis appelle `attendreLesImports` avec sa fin. Toute lecture de variable ou de collection qui n'a pas eu lieu attend alors cette fin, et les refus déjà rangés s'effacent : le moteur lit chaque identifiant une fois, après les imports, comme s'il suivait le catalogue. Un refus que rend, après cet appel, une lecture partie avant lui suit la même règle : il se relit après les imports. Les styles et les maîtres n'attendent pas. Le relevé précède les dépendances, qui précèdent le moteur :
la copie que le moteur reprend date du relevé de la même demande. Les
inventaires s'oublient avec la demande : « Analyser », « Actualiser » et une
analyse après une correction relisent le fichier. Le compteur
`inventairesReutilises` compte les lectures reprises. Les requêtes
indépendantes que l'analyse lance depuis une liste connue (collections de
library, identifiants d'une vague d'alias, modes des collections importées) ne
dépassent pas `REQUETES_EN_VOL`, soit huit en vol. Les lectures que le parcours
du moteur lance nœud par nœud ne passent pas par cette borne.

L'analyse annonce le relevé, puis le catalogue, puis les contrôles du kit. Elle
lance la lecture des libraries avec le relevé, car elle n'en dépend pas : le
catalogue attend ce qui reste de cette lecture, puis choisit la library selon
la Configuration et les liaisons du relevé. En structure libre, les tokens du
composant départagent ensuite les libraries (« Structure libre »). Le jeton et le budget de l'analyse s'appliquent aux
deux lectures ; une annulation ou un arrêt avant le catalogue arrête celle des
libraries, et une erreur de sa part garde le repli sur les variables du
fichier. Dans la trace de mesure, la phase `libraries` donne la durée totale de
la lecture, et l'étape `catalogue-attente-libraries` ce qui en restait après le
relevé : leur différence est la part de la lecture qui a couru pendant le
relevé.

La lecture des libraries commence plus tôt encore : la vue Composant la lance
quand elle lit un composant d'un fichier qui n'est pas hors UCM. Une seule
lecture court à la fois ; elle a son jeton et sa coopération, hors de toute
portée d'analyse, et une sélection qui la suit de moins de 60 s ne la relance
pas. Au clic sur Analyser ou Actualiser, une lecture encore en cours s'attend, puis se
vérifie comme une lecture finie : partie avant le clic, elle a pu lire la liste avant un
changement. Une lecture finie se vérifie : l'analyse relit les collections, leurs variables, leurs clés,
leurs noms et leurs types, et reprend la lecture anticipée si cette liste est
identique, sinon la nouvelle liste, qui remplace l'ancienne. Cette vérification
court dans la lecture que l'analyse lance avec le relevé : elle ne le précède
pas, et le catalogue n'en reçoit la liste qu'une fois la vérification finie. Les
valeurs des variables se chargent toujours au clic. Le changement de page, une erreur de
l'anticipation ou une lecture illisible l'abandonnent sans message : le clic
lit alors seul. Les compteurs `librariesAnticipeesReprises` et
`librariesAnticipeesRelues` disent ce que le clic a fait, et
`msVerificationDesLibraries` la durée de la relecture de vérification. Le bouton
du mode Composant envoie `intention: 'analyser'`, y compris quand il se lit
Actualiser une fois le composant analysé : la reprise validée reste ainsi le
geste ordinaire. Seul Maj+clic sur Actualiser envoie `intention: 'actualiser'`,
que l'infobulle annonce. Une demande sans intention vaut Analyser.
Actualiser reprend la lecture anticipée après la même vérification que Analyser ; il ne reprend aucun résultat d'une demande précédente.
`reutilisationPermise` (`sandbox/analyse.ts`) est le seul point où une mémoire
entre demandes se branche. Figma ne publie ni version, ni date, ni événement de
library ; la vérification de la liste est le seul contrôle de fraîcheur, et une
valeur republiée sans changement de nom, de clé ni de type n'y paraît pas.
Viennent ensuite la lecture des
ignorés, puis `analyse-provisoire` : les constats des contrôles du
kit, sans correction ni question, et les identifiants ignorés (une entrée retenue les remplace, voir plus bas). Elle lit
ensuite les règles et le résultat du moteur, propose les corrections et envoie
`analyse`. Le catalogue se lance sans être attendu : les dépendances du moteur,
puis le moteur, se lisent pendant ses appels, les dépendances d'abord pour ne
jamais être plus récentes que lui, et les contrôles du kit commencent à sa
clôture. Une demande qui peut valider une entrée (Analyser, lecteur de
dépendances, entrée `utilisable` au lancement du catalogue) lit seulement les
dépendances pendant le catalogue, car la validation peut dispenser le moteur de
tourner. Les phases que le moteur annonce pendant le catalogue ou les
contrôles s'annoncent après `imbriques`, dans l'ordre où il les a rendues ; le
provisoire part quand les contrôles ont fini, que le moteur ait fini ou non. Une demande Analyser reprend à la place le
résultat du moteur de l'analyse complète précédente du même jeu quand
`validerLEntree` l'accepte : relevé, catalogue, dépendances et règles relus
égaux à ceux retenus, chaque instance ayant un maître local suivi du journal et sans instance propre, et chaque style se lisant par identifiant.
Les dépendances comprennent la variable et la collection de chaque alias que
portent les liaisons des maîtres locaux, les calques des instances de maîtres
distants et les définitions des styles, hors des variables locales
(`variablesDesDependances`). Le moteur tire de ces deux lectures le nom des
tokens, et une mise à jour de library les renomme sans événement. Elles passent
par la mémoire de ressources de la demande et attendent la fin des imports,
comme les lectures du moteur ; le moteur lancé avec le catalogue ne les attend
pas, la validation les attend.
Sur cette demande, le relevé se relit en entier, puis se compare au relevé de
l'entrée par tranches coopératives (`egalesExactementParEtapes`). Égal, l'objet
retenu remplace celui qui vient d'être lu, et les comparaisons suivantes le
trouvent identique sans le parcourir. Aucune part du relevé ne se juge au
journal. Le relevé porte des valeurs résolues au moment de la lecture :
peintures, boîtes, plages de texte, modes effectifs. Une valeur de variable, un
mode, un style de library ou un ancêtre déplacé les changent sans `nodechange`
démontré. Pendant ce relevé, `prelireLeReleve` demande en avance, huit en vol,
les variables liées du relevé retenu et leurs collections, les cibles de ses
surcharges et le maître de ses instances. Le relevé reprend ces réponses de la
mémoire de la demande ; rien du relevé retenu n'y entre. Les compteurs
`repriseDuReleve`, `nonRepriseDuReleve:different`, `msValidationDuReleve` et
`prelecturesDuReleve` le disent dans la trace. Actualiser ne prélit ni ne
compare rien. Avant ce relevé, le sandbox envoie les constats de l'entrée `utilisable` dans `analyse-provisoire` marqué `repris`, corrections comprises (`constatsRepris`). Les ignorés et les propositions retirées sont relus à ce moment. Aucune écriture n'est permise avant le résultat final, car une valeur de variable change sans événement. Aucun second provisoire ne suit. Une pièce interne garde l'ordre ordinaire, car ses constats dépendent de la recherche de son hôte. Le message final range les constats comme avant : contrôles du kit,
règles, moteur. Une annulation pendant le catalogue ou les contrôles du kit
n'envoie aucun provisoire ; le chargement des valeurs du catalogue ne lance plus
aucune lecture ni aucun import, et seules finissent celles déjà en vol ; le moteur lancé avec le catalogue reçoit le jeton et s'arrête avant que la demande rende la place. `analyse-provisoire` n'est
pas un statut de `analyse` : seul `analyse` termine la demande. Une analyse est
`partielle` dès qu'une part n'a pas été jugée, et le message `analyse` en donne les
causes : lecture du composant coupée par le budget ou par un parcours refusé, moteur
coupé (les règles ne sont alors pas lues), lecture refusée des règles, du niveau, des
ignorés ou de la déclaration UCM, catalogue lu dans le fichier faute de library
lisible ou collection de la library inaccessible. Une lecture refusée des dépendances
ne la rend pas partielle : elle interdit seulement de reprendre une entrée de session.
Quand plusieurs états se superposent, l'écran suit l'ordre arrêtée, annulée, périmée,
partielle, complète. En structure UCM, quand plusieurs libraries portent des variables et qu'aucune n'est
choisie, ni la prélecture ni Analyser ne partent : le sandbox répond `library-a-choisir`
et l'écran demande le choix. Le relevé et le moteur comptent les layers d'un variant avec
la même fonction (`parcourirLesLayers`). La décision d'admission
(`admettreDansLeBudget`) partage le curseur de 2 000 layers entre l'hôte et ses
pièces. Seul le premier variant de l'hôte se lit sans borne. Un variant qui
dépasse le budget coupe le préfixe, y compris les pièces rencontrées auparavant.
Un compte refusé rend les layers non lus inconnus et laisse les suivants se
lire jusqu'à la coupe. Seul un final
`complete` ou `partielle` retient les corrections : avant lui, le sandbox
refuse les réponses, Ignorer, la propagation, la préparation et les
corrections. L'interface tient le même verrou : elle n'envoie aucune de ces
demandes et désactive leurs cases et boutons ; replier et déplier restent
permis. À l'arrivée du résultat final, les identifiants des constats, le défilement et les
sections ouvertes ou fermées par le designer se conservent.

Quand le designer sélectionne un composant et que ni `selectionchange`, ni `currentpagechange`, ni `stylechange`, ni `nodechange` ne se produit pendant 200 ms, ou pendant 1 s après un changement du document, le sandbox envoie à `analyser` une demande d'origine `prelecture` (`sandbox/prelecture.ts`). Le composant déjà sélectionné au lancement du plugin la reçoit aussi, une fois l'interface ouverte. Chacun de ces événements lève le jeton de la prélecture en cours et recommence le silence. Une écriture du plugin la lève aussi, attend sa fin et prend ensuite la place sans recevoir `occupe` : la demande suivante ne trouve ni ses lectures en vol, ni sa portée, ni sa garde des événements. Un changement de library ou de niveau et toute péremption de son analyse la lèvent aussi : elle a pu lire l'état d'avant, et un clic ne la prend plus. La prélecture est une analyse ordinaire, sauf sur quatre points. Elle ne se lance pas quand une opération court, quand l'interface affiche une analyse non périmée (la prélecture la remplacerait comme analyse courante) ni quand l'entrée du sujet est déjà `utilisable`. Sur une analyse périmée, l'interface n'envoie plus aucun geste (`analyseApplicable`) : la prélecture peut la remplacer. Elle ne parle pas à l'interface : ni `analyse-commencee`, ni `analyse-en-cours`, ni `analyse-provisoire`, ni `analyse`, ni `perime`. Elle cède par tranches de 8 ms et une pause de 16 ms, au lieu de 50 ms et d'une pause nulle. Elle ne fait aucun import par clé, car `importVariableByKeyAsync` abonne le fichier à la variable : une clé qui en aurait demandé un reste `non-chargee` dans son catalogue, et la prélecture s'achève `partielle`, donc sans promotion. Une prélecture complète promeut son entrée comme une analyse du designer (révision, curseur et journal des lots 8 et 9) et retient alors ses liaisons et ses modèles, que la Configuration et l'écriture des règles lisent. Un clic qui la prend les retient aussi ; une prélecture annulée n'en retient aucun. Le clic suivant une prélecture promue montre aussitôt ses constats, puis la valide par `validerLEntree`, qui relit et compare le relevé et reprend le moteur et les familles de contrôles. Un clic Analyser pendant la prélecture la prend au premier plan : elle passe au budget normal, l'interface reçoit `analyse-commencee`, les constats provisoires déjà calculés, puis les messages d'une analyse ordinaire au nom de la demande du clic, et le clic ne lance aucune seconde analyse. Actualiser et un clic qui demande une capture l'arrêtent, et leur demande court seule. Il en va de même quand le catalogue de la prélecture a évité un import ; un clic arrivé pendant la lecture de ce catalogue la prend et le relit avec les imports. Pendant la sélection, `sandbox/prelecture.ts` relance aussi la lecture des libraries toutes les 5 s (`rafraichirLesLibraries`), parce que Figma garde leurs variables 5 à 10 s : la vérification du clic tombe alors dans sa mémoire. La relance s'arrête 2 minutes après la sélection ou à la première analyse du designer, et se tait pendant une prélecture ou une écriture. Un candidat de prélecture du relevé Tokens existe dans le même fichier (`creerLaPrelectureDesTokens`) et reste inactif : `code.ts` le construit, arrête sa lecture à chaque demande du designer et à chaque événement de Figma, et ne le lance pas. Sa lecture cède la main après chaque réponse de l'API dès que 50 ms de calcul sont écoulées, sans import par clé ; Figma n'émet aucun événement sur une variable, donc le clic ne reprend jamais son résultat et relit le relevé. Il ne sert qu'à la comparaison A/B de D5b. Les compteurs `prelecturesLancees`, `prelecturesAnnulees`, `prelecturesPromues` et `clicApresPrelecture:repris` ou `clicApresPrelecture:premierPlan` rejoignent la trace de la première demande mesurée qui suit.

Une correction ne se propose que si elle est exacte : une règle écrite donne
un seul candidat. Sinon le constat devient une question, sans candidat choisi
d'avance ; la réponse du designer produit la correction. Un constat sans
correction, ou dont la question n'a aucun candidat, va dans À faire dans
Figma, avec sa phrase et son geste. Le plugin ne calcule aucune correction
dans l'interface.

C67 propose d'exposer une instance non exposée quand sa règle `@icons` dit
`modifiable` et que son composant déclare une propriété INSTANCE_SWAP.
La carte reprend le geste Properties, « + », « Nested instances » et arrive
cochée. Une règle `strict` ne demande aucune exposition. Sans règle connue,
le constat reste une information. L'écriture relit le nom, le parent, le variant,
le composant principal et l'exposition de chaque instance avant de poser
`isExposedInstance = true`. Une instance changée fait sauter toute la correction
en `objet-change`. Le lot pose un seul point Ctrl+Z.

C43 propose de créer l'instance de règles absente. Sa carte dit combien de
composants internes à choix, sans bloc, reçoivent aussi le leur dans le même
geste, et lesquels ; l'écriture relit le document avant de les poser.
Quand le composant contenant a son instance, C43 propose de créer seulement
les instances manquantes de ses composants internes à choix.
Une interruption entièrement nettoyée garde l’analyse valide. Une instance
créée restée en place, une instance collée touchée ou une erreur dont le
nettoyage est inconnu périme l’analyse. Le message demande de supprimer les
instances créées restées en place.

La taille d'une icône exposée ne demande pas de règle : l'axe `Size` d'une
instance qu'`estUneIconeCertaine` reconnaît suit celui du composant ; l'axe se reconnaît à son nom, que ses valeurs soient `Small` ou `16`. Le moteur
marque cette prop (`taillesDIconesExposees`), le contrat la publie toujours, et
ni C45 `sans-regle`, ni la correction « ajouter », ni le modèle des règles ne la
comptent. Son échange de glyphe et l'axe `Size` d'une pièce exposée restent jugés.

Quand l'instance existe, C45
propose d'ajouter les règles `@prop` et `@boolean` manquantes, y compris les
valeurs absentes d'un axe déjà documenté. La section du même tag se reconstruit
hors de l'arbre avec les cibles et les descriptions relues, puis remplace
l'ancienne à sa place. Sans section de ce tag, une section neuve suit l'ordre
`usage`, `prop`, `boolean`, `icons`. Les textes et l'ordre des règles présentes
sont conservés ; leur mise en forme interne (gras, lien) ne se recopie pas.
Les nouvelles règles portent `[À compléter]` : C45 les compte comme présentes,
C44 les signale tant qu'elles ne sont pas rédigées. Un second passage ne pose
rien. Une règle visant une propriété absente ne se retire pas automatiquement.

Une règle vise un composant ou une propriété par son nom compacté : sans espaces,
tirets ni soulignés, sans casse, et sans le suffixe `#1:2` que Figma ajoute. Le
scan ne lit que la page du composant : C43 reste quand l'instance écrite sur une
autre page n'est pas lue. Un conteneur dont le calque `component-name` est vide
ou resté marqué est rempli, pas doublé : C43 propose `remplir` quand la page n'en
porte qu'un, et le point C44 du moteur sur le même conteneur tombe. Deux
composants au même nom compacté ne partagent pas leur conteneur : aucun ne le lit,
et le point `nom-compacte-double` du moteur le dit seul. Quand deux conteneurs
écrivent le même composant, C45 lit les règles du premier de la page ; C44 dit que
l'autre est ignoré. Seule l'instance la plus proche du calque `component-name`
compte : un conteneur posé dans l'instance d'un autre composant ne fait pas de
celui-ci un second conteneur.

Une règle dont les valeurs sont celles d'une propriété sans règle, sous un autre
nom (`severity` pour `Type`), donne un seul C45 `renommee`, et le point du
moteur sur la même règle se tait. C45 dit aussi, sans correction : une valeur écrite que l'axe n'a pas
(`valeur-inconnue`), une règle dont la cible est vide, un `@boolean` posé sur un
axe, et une règle probablement renommée (`regle-renommee`), quand une propriété
sans règle et une règle sans propriété sont à une lettre l'une de l'autre et sont
chacune la seule candidate de l'autre. Une propriété dont le nom porte un point
(`Size.Mode`) s'attache à la cible du modèle qui s'écrit pareil à ses points près.

Un point du moteur ne double ni un constat du kit ni C43. Un point C30 tombe
quand un C25 ou un C29 porte le même layer et le même champ, même si le designer a
ignoré le constat du kit. Un point C44 « aucune instance » tombe quand C43 le dit.
Le point « Variant : aucun fill ni stroke n'est relié » n'existe que si le variant
porte une peinture visible qu'aucune variable ne peut recevoir (dégradé, image) :
une peinture unie non reliée a le message de son calque, une liaison que le
résolveur n'a pas lue s'abstient, et un variant sans peinture visible n'a rien à
relier. Une pièce interne analysée seule perd les points C44 et le C42 « aucune
propriété de composant » (`sansLesPointsDUnProprietaire`) ; C30, C41, C34, C35 et
les autres C42 restent, car ils jugent son dessin.
Le code d'un point du moteur suit son sens : les noms écrits par le designer
(entre « et ») ne le décident pas. C34 garde les combinaisons manquantes et les
états non reconnus ou tolérés ; « aucun variant » est un C42 bloquant, « aucune
propriété définie » et les collisions de noms des C42 à vérifier. Un point de
variable se range dans l'élément de ce qu'il lie : Tailles pour une marge, un
espacement, un rayon ou une épaisseur de contour, Texte pour un style de texte,
Tokens pour une opacité ou un effet, Couleurs pour un remplissage ou un contour.
L'identifiant d'un point porte son titre, ses nœuds et ses éléments, sans rang
pour deux points distincts.

Le catalogue d'une library ne lit que `components`, `theme` et `layout`. Les
valeurs s'importent à la demande, puis les cibles de leurs alias, jusqu'aux
primitives. Les variables liées au composant s'importent toujours. Les tokens de taille de
`components` s'importent en plus, pour les seules propriétés qu'une valeur en dur
met en jeu, pour que C29 trouve un token exact. Les valeurs de `layout` ne
s'importent pas pour C29, qui ne les propose jamais.
Une cible hors de ces collections se lit par son identifiant, sinon par sa clé,
et entre au catalogue avec sa collection et ses modes. Si `components` reste
illisible, ou si un token du composant dont la propriété sert le champ n'est pas
chargé ou n'a pas de valeur lisible, C29 le dit (`faits.recherche = 'incomplete'`)
au lieu de conclure.

Deux longueurs égales à 1e-6 px près sont la même longueur : Figma stocke des
flottants 32 bits, donc `0,1 + 0,2` et `0,3` se valent. Un token dont les modes
valent la valeur lue à cette tolérance près est un candidat exact.

Sans token exact, C29 pose une question proche (`faits.proche = 1`) quand un
token de `components` du composant, pour la propriété du champ, a une valeur, la même dans tous les modes, qui diffère de
la valeur lue d'au plus `min(2, 0,1 × max(|v|, 1))` px. Elle propose la
plus proche en dessous et la plus proche au-dessus, jamais pour une valeur 0 ;
à égalité de distance sur un côté, tous les tokens à égalité sont proposés,
dans l'ordre des noms. Un token écrit `sizes` pour `size`, ou `border-radius`
pour `radius`, se lit comme les autres et reçoit C8. Un token `Composant/Size/<cran>`
(`Icon/Size/sm`) est une longueur du composant : C29 ne le propose jamais pour un
`gap` ou un `radius`, et C20 lui cherche un remplaçant dans `sizing`, comme pour
`width`. `base` s'y lit comme le cran Medium. Un token de taille dont la
valeur diffère entre Light et Dark donne un C63 `taille-selon-le-mode`, sans
correction ni question : le designer choisit la valeur à garder.
Un token proche change le rendu : ce n'est pas une correction, rien n'est coché,
et la question montre l'écart de chaque candidat. Les questions identiques de
plusieurs variants se montrent en une carte, qui envoie une réponse par
question.

Avant d'écrire une liaison, le sandbox relit le layer, les valeurs du variant,
la liaison du champ et la peinture que l'analyse a lus. Une correction de C29
porte aussi la valeur lue (`aRelire.valeur`) : si le champ en a une autre, elle
saute en `fait-faux`. Un écart saute la
correction avec un motif (`objet-change`, `fait-faux`, `cible-introuvable`,
`erreur`), et les autres s'écrivent. L'écriture périme l'analyse.

Le contraste se mesure sur la paire que le kit tire du relevé, dans chaque
mode, contre le seuil du niveau AA ou AAA de la Configuration. Une icône se
juge au seuil du texte, 4,5:1 (`SEUILS_PAR_ROLE.icon`), quel que soit le niveau.
Un premier plan translucide se compose sur son fond avant la mesure. Le rapport
s'affiche sans arrondi. Un fond ou une peinture que le plugin ne sait pas
lire donne une limite, jamais un verdict. Les mesures bloquées par la même
variable pour la même cause forment une information. Elle indique la
variable et les modes connus. Un contour sans fond opaque reste à vérifier
sur son fond de destination dans Figma.

Sous la liste des constats d'une analyse rendue qui en porte, un lien discret
télécharge le rapport d'analyse : un JSON local, `ucm-architect-rapport-<composant>-<date>.json`,
qui réunit les constats (ignorés compris), la durée et l'heure de l'analyse et
la capture du composant (`capturerLeComposant`, sans les imports de library),
de quoi rejouer l'analyse hors de Figma. Rien ne part du poste, mais le fichier
contient des noms et des valeurs du document : le designer le joint lui-même
à un signalement. Une analyse périmée y porte `analyse.peremption` : sa cause et, pour un changement du document, le premier changement qui l'a périmée (type, identifiant, nom, propriétés, portée et raison d'une portée inconnue) ou, pour un style, son type et son identifiant ; le panneau ne l'affiche pas. Le sandbox le lit sans rien écrire (`preparer-le-rapport`).
Le mode Tokens a le même geste, au pied de ses onglets. Le sandbox rend le journal de ses phases (`preparer-le-rapport-de-tokens`) : pour chaque passage, la phase, son début et sa fin (millisecondes depuis 1970), le numéro de la demande et les appels à l'API Figma. Les sous-phases de la structure libre sont `structure-catalogue`, `structure-styles`, `structure-jeux`, `structure-paires`, `structure-alias` et `structure-genres` ; `structure-catalogue` et la lecture de `structure-styles` sont des lectures de Figma dans le sandbox, les autres étapes (et le calcul de `structure-styles`, C95 et C96) sont les contrôles d'un fichier hors UCM, menés par le Worker de l'interface avec `voie: worker` et notés avec `worker-transfert`, `worker-demarrage` à la première requête et `worker-retour`, ou par le sandbox avec `voie: sandbox` et, si le Worker avait été tenté, `repli`. Les phases sont les appels locaux, les cibles et les imports, l'inventaire, le lexique, les renommages, les questions, le bilan, les contrôles de structure (`controler-le-catalogue` et `controler-l-integrite`, avec `voie` et, après un Worker tenté, `repli` ; menés par le Worker, ils notent aussi `worker-transfert`, `worker-demarrage` à la première requête, qui mesure l'attente du démarrage restante au moment où elle arrive, souvent nulle puisque le Worker naît au montage de l'écran et `worker-retour`, jamais `worker-calcul`), avec pour le calcul des noms le nombre de cessions, l'attente des pauses et la tranche synchrone la plus longue. Quand un Worker de l'interface a mené le calcul des noms, le journal porte à la place du lexique, des renommages, des questions et du bilan les phases `worker-transfert`, `worker-demarrage`, `worker-calcul` et `worker-retour`, et le passage `calcul-des-noms` porte `voie: worker`, pour le bilan comme pour le recalcul qui suit un geste ; une lecture, une simulation, la préparation d'un geste ou la liste des renommages que le Worker a menée note la seule phase `worker-calcul`, avec `voie: worker` ; quand le sandbox a calculé, il porte `voie: sandbox` et, si le Worker avait été tenté, `repli` (`indisponible`, `demarrage`, `echec`, `delai`). Une phase englobante (`englobante: true`) ne s'additionne pas à ses sous-phases. Le panneau y ajoute la durée du rendu, la taille des messages `releve` et `structure`, et les repères de l'actualisation : départ, réception et rendu du relevé, de la structure et des noms, affichage complet. Le rapport Tokens en version 3 porte le nom du plugin et le dernier message structure reçu, avec ses constats, ses corrections et ses ignorés, dont les écarts gardés. Avant la première lecture, structure vaut null. Il porte aussi de quoi rejouer le moteur hors de Figma, lu par le sandbox à la demande du rapport avec les accès de `lire-structure` (le message `structure` ne grossit pas) : `catalogue`, le `CatalogueDeReference` du mode libre (collections avec modes et mode par défaut, variables avec type, valeurs par mode, alias, scopes, état et collection lue en partie) ; `declarations`, soit `architecture` (`ucm` ou `libre`), `reglesDAlias`, `choixDePaires` et `choixDesJeux` ; `styles`, les styles locaux lus pour C95 et C96. Le catalogue est d'abord celui de la dernière lecture de structure hors UCM, que le sandbox garde tant que le repère des lectures ne change pas (`catalogueSource: 'analyse'`) ; absent ou périmé, le sandbox relit les variables (`'relecture'`), ce qui dure plus de 2 minutes sur une grande library. Chaque lecture est isolée : une lecture refusée ou qui lève laisse sa clé à `null` avec sa raison (`catalogueRaison`, `stylesRaison`, `declarations.raisons`) et le rapport part quand même. Le fichier est un JSON local, sans envoi nulle part. Il contient des noms et des valeurs du document. Sans réponse du sandbox, le lien revient à son libellé avec la ligne « Le rapport n’a pas pu être préparé. » : après 120 s pour les deux modes. Un `code.js` plus ancien que `ui.html` ignore `preparer-le-rapport-de-tokens` sans répondre ; `npm run build:plugin -- architect` reconstruit les deux.

**Liaisons sans effet (C93).** Un variant dupliqué garde souvent un rayon ou
une épaisseur de contour lié sur un layer qui ne les dessine pas. Le relevé lit
les effets visibles (`effetVisible`) et la découpe (`clipsContent`, `decoupe`)
de chaque layer, et le kit (`liaisonsSansEffet.ts`) seul dit qu'une liaison est
sans effet : une épaisseur sans contour visible, un rayon sans remplissage,
contour, effet ni découpe visibles. Une valeur non lue n'est jamais sans effet.
C93 porte une correction `delier`. C80, C86 et C29 ne jugent pas ces liaisons.
Les corrections `delier` d'un composant font une carte à une ligne, cochée
d'avance ; un décochage tient tant que l'analyse ne change pas. L'écriture
vérifie que la variable encore liée est celle de l'analyse (`objet-change`
sinon), relit le dessin du layer sans attente après la dernière lecture de
Figma (`champSansEffetDuLayerVivant` : un remplissage, un contour, un effet ou
une découpe devenus visibles, ou illisibles, sautent la correction en
`objet-change`), retire la liaison, puis remet un rayon à 0 ; une épaisseur
garde sa valeur.

C80 reçoit une correction quand un seul token du composant a la propriété et la
valeur du champ lié, une question sans réponse cochée quand plusieurs
conviennent, et sinon la carte « créer le token » : la Préparation crée alors un
token du composant qui aliase la variable liée (un par taille quand le jeu a un
axe Size). Un layer de composant ne se lie jamais à un token de `layout`.

Une carte À corriger de C80 réunit les coins d'un rayon, ou les côtés d'une
épaisseur, liés au même token sur le même layer. Elle dit « chaque coin » ou
l'épaisseur entière seulement quand chaque layer du groupe a ses quatre coins ou
ses quatre côtés liés ; sinon elle nomme les coins ou les côtés liés, car les
autres sont en dur. Pour C80 et C86, la racine de chaque variant compte comme un
seul layer : une liaison répétée dans tous les variants fait une carte. Une
carte de C86 réunit les liaisons d'une même variable : deux variables de même
nom et de clés différentes font deux cartes, chacune avec ses mesures de
contraste.

**Variables d'une ancienne library (C86).** En structure UCM, un composant dont les layers lient
des variables d'une library qui n'est plus activée ne suit plus la library
active : le designer modifie celle-ci, et le composant ne change pas. Une
variable est « d'une ancienne library » quand elle est distante et que sa
collection (la clé que porte son identifiant) n'est dans aucune library que
`teamLibrary` rend. Sans inventaire des libraries (permission absente, lecture
refusée), l'analyse ne conclut rien. La correction relie le layer, au même
champ, à l'unique variable active de même type dont le nom est égal à celui de
l'ancienne après une seule lecture : la casse de chaque segment, et chaque
forme que le vocabulaire du kit tolère lue comme son identifiant (`colors` lu
`color`, `sizes` lu `size`, `error` lu `danger`, `border-radius` lu `radius`,
aussi en tête d'un segment composé : `border-radius-tag` lu `radius-tag`). Un
synonyme non écrit ou une distance entre chaînes ferait lier une autre
variable qu'une renommée : sans cette égalité, le constat reste sans
correction. Sans candidat par le nom, la correction relie une épaisseur de
contour à l'unique variable active qui porte le nom ancien suivi de `-weight`
(`Stroke/Outline` relié à `stroke/outline-weight`), quand ce nom est un chemin
de la référence UCM et que sa valeur égale celle du layer. Figma lie les quatre
côtés d'un contour un par un : ils se lisent par l'épaisseur du layer quand
ils sont égaux. Sinon, une question à un candidat se pose
quand une seule variable active du même type et du même groupe (le nom lu sans
son dernier segment), liée nulle part dans le composant, vaut la valeur que le
layer rend dans le mode qu'il subit (ceux qu'il force, sinon ceux du variant) ; une valeur illisible ne pose aucune
question. Le designer répond, rien n'est coché d'avance. Sinon le constat demande de relier dans Figma. La correction
arrive décochée, et l'écriture est celle des autres liaisons : import par clé,
un point d'annulation par lot. Le constat a sa section, « Variables d'une
ancienne library », qui ne paraît qu'avec des points. Quand une limite de
contraste porte la même clé de variable qu’une carte visible de cette
section, la carte indique le nombre de mesures bloquées. La limite revient
dans Informations si le designer ignore cette carte.

C86 juge aussi une variable distante retirée de sa library encore activée. Le retrait se prouve par la liste complète des variables de sa collection. Une liste refusée ou incomplète ne produit aucun constat de retrait. Le constat porte `motif: 'retiree'`. En structure UCM, le remplacement cherche d'abord le même nom dans les libraries activées, puis un token du composant de même propriété et de même valeur. Un candidat donne une correction. Plusieurs candidats donnent une question. Sans candidat, la Préparation propose le token de taille depuis `layout`. Une variable retirée n'est jamais candidate. Les variants des pièces internes suivent le contrôle de l'hôte. La correction vise le layer du variant de la pièce.

**Couleurs d'une pièce (C87).** Le maître d'une pièce porte souvent un gris
d'aperçu que chaque occurrence repeint. Architect juge chaque couleur du maître
comme l'Exporter ([FORMAT.md](../../docs/format/FORMAT.md), « Couleurs d'une pièce »), par emplacement : le layer, le champ
(fill ou stroke) et l'indice de la peinture, sur toutes les variantes du set.
Une couleur liée à un token du composant hôte est réelle. Une couleur que
chaque occurrence qui montre la variante repeint est d'aperçu, et n'a aucun
constat. Les autres, dans un fichier UCM, reçoivent un constat C87 : un par
variante, layer, champ et indice, sans correction et sans blocage de l'export.
Une peinture libre du maître (un fill ou un stroke sans variable) se juge de
même, à son indice dans la pile du champ : si chaque occurrence qui montre la
variante la remplace, elle est d'aperçu ; sinon elle reçoit un C87 d'origine
`en-dur`, sans token dans ses faits. Une pièce interne analysée seule se juge
depuis son hôte : Architect cherche les composants qui la posent (les instances
de chaque variante, remontées jusqu'au premier composant ancêtre). Avec un hôte,
elle reçoit les verdicts de l'analyse de l'hôte pour ses variantes, donc les
mêmes C87 ; avec plusieurs, le designer choisit l'hôte, et le panneau le nomme
en tête. Sans hôte, ou si la recherche s'arrête avant la fin (borne de 1 000
instances, annulation, lecture refusée), le panneau le dit et la pièce ne reçoit
aucun C87.
La recherche a trois limites de lecture, que le panneau n'avale jamais : une instance sous un calque masqué n'est pas lue (`figma.skipInvisibleInstanceChildren`), donc une occurrence masquée peut manquer ; deux pièces qui se posent l'une l'autre sont ignorées au cycle ; une instance posée sur une page, sans composant ancêtre, ne désigne aucun hôte. Une recherche complète sans hôte est « aucun » ; une recherche arrêtée est « incomplète », jamais « aucun ». Sans hôte établi, la pièce garde les contrôles qui jugent son dessin (C30, C34, C51, C52, C67, `pas-une-instance` et `autre-composant` de C66, C49 d'un texte sous 12 px) et perd ceux qui exigent les tokens de son propriétaire : le contraste, C66 de couleur, C87 sur une sous-pièce, C88 et C92.
Avec un hôte établi, le contraste (C49, C50) se mesure sur toutes les variantes de la pièce, y compris celles que l'hôte ne pose jamais.
Pour chaque variante, une vue reçoit les couleurs du maître ; une occurrence qui peut la montrer y pose ce qu'elle repeint à la place du
gris d'aperçu, et deux occurrences qui repeignent autrement donnent deux mesures, dont la pire se rend (`faits.occurrence` nomme l'instance).
Le fond du maître se mesure d'abord. S'il est transparent, les couches de la variante de l'hôte qui porte l'instance le complètent, avec les
modes de cette variante, jusqu'à la première couche opaque ; chaque occurrence a donc son fond. Sans couche de l'hôte, ni la page ni la carte
du thème ne remplacent le fond. Un aperçu dont aucun repeint n'est prouvé, une peinture libre que l'hôte ne juge pas et un fond transparent
que l'analyse ne complète pas (relevé de l'hôte refusé, borné ou manquant sur ses calques, ou pièce posée sous une autre pièce) ne se mesurent pas : la section Informations dit, par variante et par cause, combien de cibles n'ont pas été mesurées. Les variantes
désactivées restent exclues (C53 les compte), et les 5 000 combinaisons de modes se partagent entre toutes les vues.
Une occurrence qui atteint la variante sans repeindre l'emplacement laisse voir
la couleur du maître : l'emplacement garde son constat. La carte nomme la
pièce, la variante, le layer et le champ, puis demande de relier la couleur à un
token de l'hôte ou de la remplacer dans chaque instance qui affiche la variante ;
une couleur liée à un style ou au token d'un autre composant le dit. Le moteur
rend le verdict, le relevé de chaque pièce rend le layer et l'indice : un layer
ou une liaison que le relevé n'a pas lus ne donne aucun constat. Un fichier qui
ne suit pas l'architecture UCM n'a pas de dossier des composants désigné : le
plugin n'y signale rien.

**Couleurs dans une instance (C88).** Une pièce ou une dépendance posée dans
l'hôte, ou dans l'une de ses pièces, garde les couleurs de son composant. Le
relevé compare chaque calque de l'instance au calque de même position dans le
maître du composant placé ([FORMAT.md](../../docs/format/FORMAT.md#pièces-internes-150)). Un glyphe échangé se compare au
maître de son nouveau composant ; dans une dépendance, une peinture liée à la variable que
le maître de la dépendance pose au même emplacement reste celle de la dépendance. L'échange seul
ne change donc aucune couleur. Un calque que le composant placé tient avec la
même variable, ou avec la même couleur libre, ne reçoit rien, sauf dans une
icône (C92, ci-dessous). Dans un fichier
UCM, le constat C88 vise une couleur peinte à la main, qu'une liaison retirée ou
une autre couleur a remplacée, ou liée à une variable qui n'est pas un token de
l'hôte. Il porte le layer de l'instance, le layer peint, le champ et l'indice, et
n'a ni correction ni blocage de l'export. Une surcharge liée que C80, C19 ou
C20 jugent déjà n'a pas de second constat. Une peinture que le relevé n'a pas
lue, ou des calques en nombre différent, ne donnent aucun constat.

**Couleur d'une icône posée (C92).** Une icône est une pièce neutre : le
composant qui la pose la recolore avec un de ses tokens (règle Q-M de P31). Le
maître d'Icon garde une couleur d'aperçu, son propre token, pour que le
designer voie l'icône. Le kit reconnaît l'icône par `estUneIconeCertaine`, sans
marque à poser. Pour une telle instance, le relevé garde aussi les calques
restés à la couleur du maître. Sous une pièce posée (`.enveloppePastille`), le
relevé garde de même les tracés qui descendent d'une icône de la pièce, et eux
seuls : C87 juge les autres couleurs de la pièce, et une dépendance qui n'est
pas une icône (Badge, Avatar) garde les siennes : la recherche s'arrête à elle,
même pour l'icône qu'elle contient. Ces tracés portent le nom du composant de
l'icône, que la peinture soit changée ou non : après un échange de glyphe, le
token du composant de l'icône reste un C92. Dans un fichier UCM, C92 vise un calque d'icône
lié à un token du composant de l'icône, glyphe échangé ou non, ou resté peint à
la main comme son maître. Une liaison à un token de l'hôte ne reçoit rien, et
le maître d'Icon analysé seul non plus. Le maître d'une pièce garde son aperçu
sans C92 quand le jugement de l'hôte (D2) dit que chaque occurrence repeint
l'icône. C92 ne bloque pas l'export. Avec le
catalogue, il propose une correction de liaison vers le token de l'hôte du
variant (rôle `icon`, sinon `foreground`) quand ce token est unique. Pour un
`foreground`, un texte visible de la même occurrence, lié à un autre token,
transforme la correction en question ; l'occurrence d'un tracé sous une pièce
est cette instance, et un texte d'une autre instance ne compte pas. Appliquer
relit la liaison du tracé imbriqué et saute la correction si le nom ou la clé de la
variable liée a changé. La réponse à une question construit la même correction que
la proposition. Le constat nomme le calque peint (`faits.surcharge`) : Sélectionner
vise le tracé, non l'instance. La carte réunit les icônes qui portent le même token, le même champ et le même
chemin de calque. Le contrat d'Icon garde sa couleur d'aperçu comme repli réel.

**Noms de layers (C89, C90, C91).** Le nom d'un layer devient une clé du contrat
([recherche P37](../../docs/notes/Recherches/Nommage%20des%20calques/RECHERCHE-NOMMAGE-DES-CALQUES.md)). L'analyse appelle
`controlerLeNommageDesCalques` du kit avec les corrections, après la lecture des règles : le relevé de règles donne
`iconesCitees`, les noms de layer que les règles `@icons` de la page citent, et ces layers ne reçoivent aucune proposition ; les calques d'une pièce posée sont aussi protégés par les règles de cette pièce (`iconesDesPieces` du moteur, une pièce sans entrée valant `'inconnus'`). Quand
les règles ne sont pas lues (moteur partiel, lecture refusée), l'analyse passe `'inconnus'` : aucun layer qu'une règle peut viser ne
reçoit de proposition, et le constat le dit (`reglesIconesNonLues`). L'analyse retient ces noms pour la Préparation. Le
catalogue ne se passe qu'en architecture UCM, où le segment d'élément commun aux tokens liés au layer est proposé comme nom ; en structure
libre, C89 n'a que des questions. Hors structure UCM, l'écran ne reçoit aucun de ces trois constats, car l'analyse ne garde que ceux de la structure libre (« Structure libre »). Une correction exacte (`corrections` du
constat, sorte `nom-de-calque`) est retenue dans l'analyse sous son identifiant. Une cible sans nom unique est une question à champ
libre (`question.saisie`), répondue par cible sous la clé `cleDeCible` : le sandbox valide le nom saisi par `validerUnNomDeCalque`
avec le type de chaque calque de la cible, rend le refus (`vide`, `barre-oblique`, `nom-par-defaut`) sans rien retenir, ou retient la correction
`nom-de-calque` de la cible. Rien n'arrive coché. Appliquer écrit `name` sur chaque calque de `cible.layers`
(`ecriture/noms-de-calques.ts`), jamais sous une instance ni dans un maître distant ; il relit chaque calque (il existe, la
propriété de `aRelire.reference` le pilote encore, le premier porte encore `avant`) et saute la correction entière au premier
écart. Un texte reçoit aussi `autoRename = false`. Le lot pose un seul point d'annulation. Sur un relevé borné (variants ou calques non lus), les constats gardent leur carte sans correction ni question, avec le fait `lectureIncomplete` : un renommage ne couvrirait que les variants lus, et la carte doit dire de relire après avoir réduit le composant.

La Préparation écrit le même renommage. Une question `nom:` répondue renomme chaque calque qu'elle couvre (un par variant) par une
correction `nom-de-calque` du plan (`renommages`), pour que le token créé et le calque portent le même élément : sans cela, C25 et C66
écartent le candidat. Préparer valide la réponse (`validerUnNomDeCalque`, aucun frère du même parent ne porte le nom) : une réponse refusée
laisse la question ouverte (`nomsRefuses`). Un calque ne se renomme que si le nom choisi change sa forme reconnue, et jamais s'il est cité
par une règle `@icons` de l'analyse (refus `regle-icone`, ou `regles-inconnues` quand les règles ne sont pas lues), ni sur un relevé borné (refus `lecture-incomplete`). Au rangement, `ecrireLeLot` renomme avant que la préparation soit rangée, sous la place d'écriture
(`occupe` sinon), et périme l'analyse. Un renommage sauté (sous une instance, maître distant) n'empêche pas le rangement : le message
`preparations` le dit dans `renommages.sautes`. Un rangement que `clientStorage` refuse après les renommages rend `rangement-impossible` avec le même `renommages` : le panneau dit que des layers ont changé de nom et que Ctrl+Z dans Figma les défait.

**Texte sans propriété de texte (C104).** Seule une propriété TEXT de Figma rend un texte modifiable dans le contrat.
`textesSansPropriete.ts` signale chaque texte visible de l'hôte et de ses pièces locales qui n'en a pas, une carte par chemin de calque.
« Ce texte doit être modifiable » crée la propriété à Appliquer, au nom du calque, et y relie le calque de chaque variant
(`ecriture/textes-modifiables.ts`). « Ce texte reste toujours le même » range la carte par « Garder tel quel ». La question n'est pas posée
quand le texte, comparé en entier, diffère d'un variant à l'autre, car la liaison remplacerait ces textes par un seul ; ni sur un relevé borné, ni quand deux
calques d'un variant ont le même chemin. Un nom de propriété déjà pris saute la correction. Ctrl+Z défait l'écriture, que l'Historique ne garde pas.

Le composant peut aussi écrire un texte dans une instance posée, par une propriété de texte de cette instance. L'Exporter publie ce texte en prop
de l'hôte seulement si l'instance est exposée. Sinon, le contrat ne le donne qu'en exemple, et C104 dit d'exposer l'instance. L'instance d'un
autre composant exposée au même chemin dans un autre variant ne publie pas ce texte, et ne tait donc pas la carte. La carte n'a ni
question ni correction, car exposer une instance montre toutes ses propriétés. « Garder tel quel » dit que le texte reste toujours le même.
Un texte égal au défaut du composant posé, ou qu'aucun texte visible ne montre, ne donne rien. Un texte réécrit dans une instance sans
propriété de texte ne donne rien non plus, car l'exposition ne le publierait pas.

**Propriété exposée à fixer (C105).** Une instance exposée remonte ses propriétés dans le contrat de l'hôte, où elles deviennent modifiables.
`constatsDesProprietesExposees` (`regles.ts`) pose une question par propriété de variante ou d'échange remontée, sur l'hôte et sur ses pièces
locales déjà lues. L'échange d'une icône déjà modifiable n'en reçoit pas. La question demande un relevé et un moteur complets, un bloc de règles et aucun
homonyme. Pour une icône, les deux réponses remplissent sa règle `@icons` dans le bloc du propriétaire.
La taille choisit `size-strict` ou `size-modifiable`. Le glyphe choisit `strict` ou `modifiable`.
Le socle masque l'autre choix et le calque `OR` de cette ligne. L'autre ligne garde sa réponse.
Une règle absente se crée dans la section des icônes. Deux réponses sur la même icône créent une seule règle.
La ligne sans réponse garde les deux choix du kit. Le warning du lecteur sur un glyphe sans réponse reste présent.

La présence des deux calques de taille se lit sur la règle du bloc, sinon sur la variante que l'écriture emploierait.
Une lecture impossible garde le comportement des anciens kits. La carte demande alors de mettre le kit à jour.
Pour une autre propriété ou une taille dans un ancien kit, « Reste toujours la même » prépare `@fixed` de la clé publiée.
Le socle ajoute cette règle dans la section de l'exemple `@default`.
Sans variante `@fixed`, il la crée par copie de la variante `@default` locale.
Un jeu distant, sans `@default`, ou dont l'axe du tag est ambigu, saute la correction.
« Doit être modifiable » range alors la carte par « Garder tel quel ».

C106 propose de déplacer une réponse `@fixed` vers `@icons` dans un kit actuel.
La correction commence décochée. Elle remplit la réponse fixe, puis retire `@fixed` dans le même lot d'annulation.
Un remplissage en échec conserve `@fixed`. La taille se lit même sans réponse sur le glyphe. Le warning de cette ligne reste présent.

Appliquer relit la ligne choisie avant de l'écrire. Une réponse du designer depuis l'analyse saute la correction (`objet-change`).
L'encart dit « aucune réponse », « taille fixe », « taille modifiable », « icône fixe » ou « icône modifiable ».
Le résumé compte séparément les règles ajoutées et les règles remplies.

Une pièce interne exposée répond pour son hôte dans deux cas. Une propriété qui traverse la pièce, comme la taille d'une icône, se demande sur la
pièce seule, car sa réponse vaut pour l'hôte. Sans bloc de règles sur la pièce, la question reste sur l'hôte. L'axe propre de la pièce ne se
demande pas quand l'hôte ne pose pas toutes ses valeurs : l'exposition est alors le seul accès aux autres valeurs, donc l'axe est modifiable.
Quand l'hôte pose déjà toutes les valeurs, l'exposition peut servir une autre propriété de la pièce, et la question reste.

### Sceau de validation

Le sceau dit à UCM Exporter qu'Architect a validé le composant qui part. Il existe seulement dans un fichier déclaré `ucm`. Architect
le range dans les données partagées du component set ou du composant autonome, sous `CLE_DU_SCEAU` de `ESPACE_ARCHITECT`. Une
pièce interne n'en reçoit pas, car l'empreinte de son hôte la couvre. La forme vient du kit (`packages/kit/src/protocoles/sceau.ts`,
`SceauDeValidation`). Le sceau porte sa version, l'empreinte du composant Figma, les clés d'Ignorer rangées, la version de
l'empreinte, celle du moteur de validation et la date. L'empreinte est `empreinteDuComposant` de la projection que
`projeterLeComposant` (socle) lit sur le nœud relu à la pose, comme l'Exporter la calcule pour juger : une retouche du composant
sans token change l'empreinte, que le contrat assemblé ne portait pas.

Architect pose le sceau sans geste du designer. La pose suit une analyse complète dont aucun constat ouvert n'est de type
`bloquant`, `corriger` ou `verifier`, une fois les clés d'Ignorer appliquées. Une correction écrite périme l'analyse, donc la pose
attend la réanalyse. Ignorer le dernier constat ouvert pose le sceau. « Ne plus proposer » ne compte pas comme Ignorer. Une
validation identique garde sa date et n'écrit rien ; un sceau d'une autre version d'empreinte est remplacé. Un nouveau constat ouvert ne retire pas le sceau, puisque son empreinte ne vaut
plus et que l'Exporter le refuse. Une écriture que Figma refuse (`ecriture-refusee`) ou une projection qui lève (`lecture-echouee`) laisse le sceau non posé, avec sa raison dans le message `sceau`.
La projection cède la main entre deux calques par le budget de l'analyse ; la garde de génération se relit après elle, juste avant d'écrire.
L'écriture passe par `src/ecriture/sceau.ts`, sous la place d'écriture et la garde de génération du sujet.

Après chaque message `sceau`, Architect pose la marque visible du sceau, sous la même place d'écriture et la même garde
(`src/ecriture/marque-du-sceau.ts`). Un calque témoin verrouillé se pose dans le parent du component set ou du composant autonome,
36 px au-dessus de son coin haut gauche. Il porte l'identifiant du composant dans `CLE_DU_TEMOIN` de `ESPACE_ARCHITECT`, et Architect le
retrouve par cette donnée sur la page, jamais par son nom. Son design est celui de « D revue » dans
`docs/notes/Recherches/Sceau de validation/MAQUETTE-DESIGN-DE-LA-MARQUE.html` (règles `.pE`), dont un test compare chaque valeur aux
constantes du code : une pastille en mise en page automatique horizontale, de 32 px de haut, aux coins de 16 px, sur fond #1e1e1e et contour
intérieur #3a3a3a de 1 px, avec 6 px de marge à gauche, 14 px à droite et 8 px entre les enfants. Elle porte le logo d'UCM Architect
(20 px, écrits dans les attributs `width` et `height` du SVG avant `figma.createNodeFromSvg`, qui dessine alors tout le logo à cette taille ; le SVG vient de `docs/marque/logos/ucm-token-explorer.svg`, que `scripts/build-code.cjs` embarque sans copie dans
`src/`), un point d'état de 8 px (#14ae5c au ton `tenu`, #f2994a au ton `verifier`), le titre en Inter Semi Bold 13 px blanc, puis, quand il
y a un détail, un trait de 1 × 12 px (#4a4a4a) et le détail en Inter Regular 13 px (#a3a3a3). Le titre et le détail sont : « Validé pour
l’export » et la date du sceau en jj/mm/aaaa à l'heure locale (« 08/12/2026 », sans détail ni trait si la date est illisible) ;
« Pas encore validé pour l’export » et « 2 points ouverts » ; « Pas validé pour l’export » et « Relancez l’analyse » (analyse partielle,
composant illisible, écriture refusée). Un témoin conforme n'écrit rien. Un témoin qui diffère, dont celui d'une pose antérieure, est
remplacé par un témoin complet à la même place, sous le même nom et avec le même verrou ; un témoin supprimé revient à la pose suivante, un
témoin déplacé garde sa place. Le témoin n'est ni une instance ni un descendant du composant : `porteeDuChangement` le classe hors du
sujet, et le contrat de l'Exporter ne change pas. Architect pose aussi `setRelaunchData` sur le composant, avec une phrase qui reprend le
titre et le détail (« Validé pour l’export le 08/12/2026. », « Pas encore validé pour l’export. 2 points ouverts. », « Pas validé pour
l’export. Relancez l’analyse. ») ; le bouton « Ouvrir dans UCM Architect » est déclaré dans `relaunchButtons` du manifeste, et un
lancement par lui ouvre Architect comme un lancement ordinaire. Rien de tout cela n'existe dans un fichier `libre` ou sans déclaration, sur
une pièce interne ou sur un composant jamais analysé. Une écriture refusée, une police ou un SVG qui ne charge pas ne lève pas et ne laisse
aucun témoin partiel ni enfant orphelin.

## Préparation

Une préparation propose les variables `components` qu'un composant devrait
porter, avec leur cible dans `theme` ou `layout`. Elle part du relevé, du
catalogue et des réponses du designer. Le fichier des composants et celui des
tokens sont deux fichiers : la préparation passe de l'un à l'autre par
`figma.clientStorage` du poste, ou par un texte copié.

| Étape | Fichier | Ce qui se passe |
|---|---|---|
| Préparer | Composants | Les questions (dossier d'une valeur de style, intensité, nom d'un élément, icône, choix entre plusieurs tokens de même valeur, appartenance d'un sous-composant à ce seul composant) se tranchent ; Préparer reste inactif tant qu'une question reste. Une taille sans token de `layout` qui la vaille exactement, ou une couleur dont aucun token du thème n'est la cible, ne pose pas de question : elle reste en dur (`sansCible`, `couleursSansCible`) et la feuille le dit. Une question de nom sans candidat (layer au nom par défaut) se répond par une saisie. Un sous-composant que le composant pose reçoit les tokens dans son propre composant seulement si le designer répond qu'il appartient à ce composant seul ; sans réponse, rien ne s'écrit dedans, et un sous-composant venu d'une library ne change jamais. Une instance que la lecture n'a pas lue en entier (plafond de 500 calques par instance ou de 10 000 par relevé, composant, liste de layers ou couleur refusés par Figma) est nommée avec sa cause : les couleurs lues se lient, rien ne s'écrit dans ce qui n'a pas été lu, et la préparation ne se dit jamais complète |
| Ranger | Composants | Les calques que les réponses de nom ont choisis sont d'abord renommés (un seul lot, un point d'annulation), puis la préparation se range sous `CLE_DES_PREPARATIONS`, ou se copie en texte |
| Créer | Tokens | Seules les variables manquantes de `components` se créent, par le journal de structure |
| Lier | Composants | Les variables publiées reviennent au composant en corrections de liaison |

Figma nomme une variable sans sa collection : `primary/solid` dans `theme`,
`Button/color/background` dans `components`. Une préparation, elle, nomme les
variables créées et leurs cibles par leur chemin complet, collection en tête
(`components/Button/color/background`, `theme/primary/solid`,
`layout/sizing/2`), qui est aussi ce que la feuille montre. Le kit lit le nom
d'une variable avec ou sans sa collection (`cheminDeLaVariable`) ; la création
écrit le chemin moins son premier segment (`nomDansFigma`) et retrouve une
cible par le chemin complet de chaque variable locale de sa collection
(`cheminComplet`). Aucun dossier `components` n'entre donc dans la collection.
Hors UCM, le chemin affiché commence par le nom de la collection tel que le
designer l'a écrit : aucun nom ne désigne une collection UCM, donc `Layouts`
reste `Layouts` et non `layout`.

Le fichier doit avoir une seule collection reconnue comme `theme` et une seule
comme `layout`. Avec plusieurs, la préparation lit la première de chaque rôle
et la feuille l'écrit : une information « à vérifier » par collection ignorée,
sans bouton, avant les questions.

La destination est la collection `components` locale que la déclaration UCM
reconnaît. Sans `theme` local, la création est refusée (`sans-cibles`). Deux
collections candidates posent une question.

Chaque variable préparée a un état : `a-creer`, `existe-identique`,
`existe-divergente`, `creee` ou `echec`. L'état se lit dans le fichier au
moment de créer, jamais dans un essai précédent. Une création interrompue se
reprend sans doublon. Une variable existante qui vise une autre cible reste
telle quelle, sauf réponse du designer.

Le texte échangé est un JSON de `format` `ucm-preparation`. Il se juge dans
l'ordre : format, puis version (une version supérieure est refusée
`future`), puis chaque champ. Les règles de nommage que le mode Composant
prépare passent par le même texte et arrivent dans la puce Questions de l'onglet Constats du mode Tokens.

Le retour au composant n'a lieu que pour le jeu de variants qui a préparé :
`source.jeu.cle` doit égaler la clé du sujet analysé (`autre-composant`
sinon), et seulement après une tentative de création dans le fichier des
tokens : une préparation dont aucune variable n'a quitté `a-creer` ne propose
rien. Une variable créée mais pas encore publiée laisse sa ligne sans case.
Quand la library publie deux variables qui ne se distinguent que par la casse du
chemin, aucune n'est liée : la ligne reste sans case et dit au designer de
garder la bonne dans Figma. La Préparation cherche de même, sans égard à la
casse, les variables du thème et celles du composant déjà créées : deux
variables que seule la casse distingue posent une question qui nomme leur
collection, jamais un choix par leur rang. Le plan range le nom réel de la
variable choisie. Test : `tests/preparationEtCasse.test.ts`.

Bornes : un fichier qui ne garde pas le journal ne peut pas annuler ses
créations. Le plugin ne voit pas les usages d'une variable créée dans
d'autres fichiers : l'annulation peut supprimer une variable qu'un autre
fichier emploie.

## Intégrité de la structure UCM

C94 compare les segments des noms de variables aux registres de leur position dans la grammaire UCM. Une forme tolérée reçoit un renommage vers le terme validé, avec la casse du segment. Un mot inconnu dans un registre fermé reçoit les termes qui rendent le chemin lisible. Le contrôle garde le côté du nom avant de filtrer par les scopes Figma (R-B1). Un nom sans côté ne reçoit aucun candidat avec un côté. Un candidat donne une correction cochée. Plusieurs candidats donnent une question sans réponse cochée. Aucun candidat laisse un constat avec les termes admis. Une variable distante ne reçoit ni correction ni question. Les fautes et mots collés déjà signalés par Nomenclature ne reçoivent pas de second constat. Un terme UCM que le fichier écarte (`ecart:`) n’est jamais proposé, et un segment qu’un terme personnalisé garde ou remplace ne reçoit aucun C94. Une question C82 sur le même segment garde la priorité. Une lecture ambiguë du chemin ne reçoit aucun C94. Les cartes paraissent dans Rangement. Le renommage conserve la clé de la variable. L’Historique rend le dernier lot du journal de structure sous « Dernières corrections des variables ». « Annuler ces corrections » restaure les noms précédents.

Dans un fichier déclaré UCM, le mode Tokens contrôle le catalogue sans
composant. `controlerLeCatalogue` du kit juge les scopes, les échelles et les
alias de mode. `controlerLIntegriteUcm` (C82) compare aussi la structure à la
table du thème et aux liens de `brands` et de `utility` vers `primitives`, sans
lire de recette Palettes ni de profil d'architecture. Sans collection `theme`
lue, les liens restent contrôlés ; `theme-non-reconnu` annonce l'absence du
thème quand le fichier reconnaît une collection UCM.

Hors de C82, la vue Structure compare le fond de page de la recette de
Palettes (`fonds.light`, lu dans `CLES_PARTAGEES_DE_PALETTES`) à la valeur de
`elevation/page` dans le mode Light du fichier, en hexadécimal à 8 bits. Quand
les deux diffèrent, une information le dit, sans geste. Sans recette lue, sans
mode Light reconnu ou sans `elevation/page` résolue, rien ne s'affiche.

C82 signale les variables manquantes de `theme`, les crans visés, les couches
des cibles, les couleurs directes hors de `primitives` et de `components`, les scopes des couches
qui n'en portent pas, les modes manquants de `theme`, le type des variables du
thème et les variables de palette rangées dans une autre couche. Les contrôles
de couche et de valeur directe portent seulement sur les
couleurs ; C63 contrôle les scopes des variables du thème. Le retrait du scope d'une variable de `primitives`, `brands` ou `utility` n'est corrigé que si une variable d'une autre collection la vise par un alias, dans un mode au moins ; sans variable qui la vise, le constat reste sans correction, parce que la variable quitterait les sélecteurs de Figma sans que le designer puisse la poser autrement.

Une variable absente de `theme` ne se crée que si les variables voisines et le
référentiel donnent une cible unique dans chaque mode. La création conserve
les noms des groupes du fichier, pose les alias et les scopes prévus et entre
dans le journal de structure. Un cran absent de la rampe produit un constat
de rampe à compléter dans Palettes. Une cible ambiguë, introuvable ou un sens
inconnu reste sans correction, avec sa raison. Le sens de la palette vient
des alias de ses variables présentes ; il ne se déduit pas de leur teinte.

Dans `brands` et `utility`, C82 vérifie chaque branche dans chaque mode. Un
lien manquant reçoit une création quand ses voisines désignent une seule
palette et que `primitives` porte le cran attendu. Une variable présente sans
valeur dans un mode reçoit la cible de ce seul mode. Un lien vers le mauvais
cran ou le mauvais thème de la même palette reçoit une correction dans Nuances.
Une variable qui vise une autre palette que ses voisines reste intacte.

Une branche absente pose la question `palette-a-choisir`. Ses réponses listent
les palettes de `primitives` qui ont la forme attendue. Une couleur de charte
absente pose `charte-a-choisir`, avec les 11 crans Light de la palette de sa
famille. Aucune réponse n'est cochée. La réponse appelle
`corrigerLaQuestionDeLien` du kit et montre les corrections exactes dans
Constats, cases décochées, avec leur aperçu par mode. Elle n'écrit aucune
variable avant Appliquer.

Les créations de liens écrivent seulement des alias, sans scope, dans les
modes nommés par les corrections. Architect ne crée jamais de couleur, de
palette, de mode ni de collection et ne modifie aucune valeur de `primitives`.
Il ne choisit jamais une palette par son nom ni sa teinte. Un cran ou une
palette absent donne `rampe-a-completer`, sans correction ni case, avec un
renvoi vers UCM Palettes. Ces constats et les deux questions vont dans Variables
manquantes. Les créations passent par le journal de structure et l'Historique
défait le lot entier.

L'API Figma ne sait pas effacer la valeur d'un mode local. Si une variable
existante n'avait aucune valeur dans le mode corrigé, l'Historique conserve le
lien ajouté et compte cette ligne parmi les sautées. Les variables créées se
suppriment à l'annulation selon la règle des usages ci-dessous.

Un cran incorrect donne une correction quand la cible est unique, une
question quand deux candidats restent. L'écriture relit la collection, les
modes et les cibles. Une variable déjà présente avec les mêmes alias est
sautée ; une variable divergente de même nom reste intacte. L'Historique
refuse de supprimer une variable créée qui a gagné un usage dans le fichier.
Si la réécriture du journal échoue après une création, l'Historique ne peut
pas défaire ces variables : le résultat de l'écriture en rend les noms
(`sansAnnulation`), `structure-appliquee` les transporte et l'onglet
Constats les dit dans une alerte à vérifier, sans bouton. Les usages dans
d'autres fichiers échappent à l'Historique. L'onglet Constats range sous
« Crans » tout constat de cran, question comprise ; « Alias » garde les
cibles supprimées et les libraries non activées. La section Noms range les questions,
puis les renommages, puis les questions remises à plus tard et les autres
pistes. Au-delà de 20 cartes, elle arrive repliée ; sa bande ou la puce Noms
la déplie. Ce repli est distinct de la liste virtuelle : un conteneur de plus de 50 cartes
(constats ou corrections d'une catégorie, questions ou renommages de Noms ; les intertitres ne
comptent pas) pose ses cartes dans une liste de 480 px de haut qui défile seule et ne garde dans
le DOM que les cartes visibles. Une carte sortie de l'écran garde son état (case, dépliage, menu
d'Ignorer) et le retrouve au retour. Les compteurs, « Tout cocher » et Appliquer comptent les
cartes hors du DOM. Sous la puce Questions, une liste longue ne garde que les cartes à question.

Une lecture de structure qui n'aboutit pas ne se lit pas comme « rien à régler », dans un fichier UCM comme en
structure libre. Le message `structure` porte `echec` : `lecture-levee` quand l'accès à Figma lève,
`refus-de-figma` quand Figma refuse la lecture des variables locales ou d'une variable, `catalogue-absent` quand un
fichier UCM n'a pas de catalogue. En structure libre, les réponses du designer reprennent la lecture incomplète, et
l'alerte reste. L'onglet
Constats pose alors une alerte à vérifier en tête et ne déclare aucune catégorie tenue, car une catégorie sans
carte n'a pas été lue. Un constat de scopes dont la proposition est retirée (« Ne plus proposer ») garde sa
carte dans Scopes, sans correction ni case ; l'ignorer le range sous Ignorés. Chaque motif de saut d'une
écriture de structure se dit à l'écran par sa phrase de `TEXTES.motifDeSaut`.

Deux variables du même rôle dans une palette (`role-en-double`) se fusionnent sur le clic de « Garder … »
(Q-F2-6, option C), jamais cochées d'avance. Le sandbox relie à la variable gardée chaque token et chaque
layer du fichier qui visaient l'autre, fait de l'autre un alias de la gardée dans chaque mode et la marque
`a-retirer` dans ses données partagées. Rien n'est supprimé : les fichiers qui emploient la library gardent
leur liaison, et la variable retirée rend la couleur de la gardée. La fusion se défait depuis l'Historique.
La proposition de retirer ensuite la variable marquée, quand plus rien ne l'emploie, n'existe pas : le
plugin ne voit pas les usages des autres fichiers, et le critère de retrait attend la preuve du mainteneur.

L'alias de mode que le C63 du mode Composant propose pour un token qui vise `brands` par un segment de mode
s'écrit comme celui du mode Tokens, dans le journal de structure : sa carte nomme le token, le mode et la
nouvelle cible, et sa case arrive décochée. Un token distant ne reçoit ni correction ni question, car
l'écriture ne modifie que les variables locales. Sa carte À faire renvoie au fichier de sa library, où
l'analyse du composant propose la correction.

Une valeur de mode qui est une couleur composée (`{ color, opacity }`) s'écrit sans perdre son opacité. Une
correction d'alias de mode ne réécrit que `color` et garde `opacity`, nombre ou alias ; le journal de structure
garde l'opacité d'avant (`opacite`) et l'annulation remet la couleur et l'opacité d'avant. Une fusion de
variables remplace la cible de `color` qui visait une variable retirée, ou celle de l'opacité aliasée, et garde
le reste ; elle refuse (`fait-faux`) une variable retirée dont une valeur est une couleur composée. Remplacer une
variable existante par une préparation écrit un alias simple et garde l'opacité d'avant au journal. Une couleur
brute avec une opacité aliasée n'a pas d'alias de couleur : sa correction d'alias de mode saute `fait-faux`.

Une propriété de variant à une seule valeur, ou qui garde le nom par défaut de Figma (`Property 1`), donne
un C63 d'information, sans correction. Le contrôle de structure le rend, donc seule l'analyse UCM le montre.

## Interface

L'interface est en français et toujours sombre. Les modes Light, Dark ou
Jour des données ne changent que les valeurs et les pastilles. Le relevé
conserve l'espace colorimétrique du document (`srgb` ou `display-p3`) ; un
relevé ancien sans espace se lit en sRGB. Hexadécimal affiché, pastilles et
couleurs de la vue composant ramènent Display P3 en sRGB.

La fenêtre a deux dispositions, une par mode. La barre du haut porte le
produit et la bascule « Tokens » / « Composant », présente dans les deux. Le
sandbox choisit la disposition d'ouverture avant d'afficher la fenêtre : étroite
quand la sélection a un composant pour sujet, large sinon. La bascule demande l'autre
disposition ; le sandbox donne alors à la fenêtre la taille rangée pour elle.
Chacune range sa taille sous sa propre clé.

| Disposition | Mode | Ouverture | Minimum | Contenu sous la barre |
|---|---|---|---|---|
| Large | Tokens | 1360 × 800 | 560 × 480 | Arbre, table et barre latérale de 640 px : onglets Constats et Règles ; la fiche d'une variable s'ouvre en feuille sur la barre ; Actualiser dans la barre du haut |
| Étroite | Composant | 500 × 760, 1144 × 760 panneau ouvert | 500 × 420 | La vue composant, sous une barre de 44 px ; le panneau des constats à droite, sommaire d'éléments et sections |

La recherche est dans l'arbre, sous son titre, et porte sur toutes les
collections. Le centre ne montre que la table.

Dans la disposition large, sous 1100 px de large, le panneau latéral passe sous
l'arbre et la table, sur toute la largeur. Le dessin suit la
[maquette d'UCM Architect](../../docs/notes/Recherches/UCM%20Architect/2%20Maquettes/MAQUETTE-ARCHITECT.html) ;
`npm run fidelite --workspace ucm-architect-plugin` mesure l'écart, cadre par
cadre (`galerie/cadres.json`).

Une cellule de la table tient sur une ligne. Une valeur directe s'affiche
seule. Un alias s'affiche en bouton, avec la pastille de la couleur qu'il
rend, suivi de la valeur rendue ou du statut de la chaîne.

Une poignée règle la largeur de l'arbre et celle de chaque colonne de la
table : à la souris, ou par les flèches Gauche et Droite, 16 px par appui. Un
double clic rend la largeur par défaut.

| Largeur | Défaut | Bornes | Durée |
|---|---|---|---|
| Arbre | 220 px | 140 à 480 px, et 40 % de la fenêtre au plus | Préférences |
| Colonne du nom | 240 px | 120 à 640 px | Préférences |
| Colonne du type | 84 px | 60 à 200 px | Préférences |
| Colonne de valeur | 220 px, plus la place libre | 120 à 800 px | Jusqu'à la fermeture du plugin |

La largeur d'une colonne de valeur ne se range pas : un identifiant de mode
se répète d'un fichier à l'autre.
