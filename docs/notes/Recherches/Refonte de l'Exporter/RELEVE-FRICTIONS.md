# Relevé des frictions de l’Exporter (P49, case 1.3)

Le relevé rassemble 75 frictions et questions d’interface, dont 51 corrigées, 17 ouvertes et 7 contournées. Les états viennent des plans, des recettes écrites et des commits consultés. Une correction livrée ne prouve pas une recette dans Figma.

Une friction « corrigée » possède une case livrée ou un commit qui traite la gêne. Une friction « contournée » garde une limite documentée ou un écart de maquette accepté. Une friction « ouverte » porte une question sans décision retrouvée. Les questions des maquettes P47 sont des choix de conception ouverts, pas des défauts constatés dans le plugin actuel.

Les critères reprennent la section 8 du cadrage. La table emploie fluidité, hiérarchie, couverture par le kit et cohérence entre plugins. Elle ne note aucune piste de refonte.

## Sources de la table

Chaque code ci-dessous désigne le chemin entier indiqué. La table ajoute les lignes de ce fichier. Un hash seul désigne un commit dont le titre ou le corps décrit la correction.

| Code | Chemin et version |
|---|---|
| P23 | [plan de P23, archivé](https://github.com/Vassili-g/UCM-Toolkit/blob/389b2592/docs/notes/Recherches/Plugin%20Exporter/PLAN-MODE-TOKENS.md), version de travail consultée |
| C1 | [critique 1, archivée](https://github.com/Vassili-g/UCM-Toolkit/blob/389b2592/docs/notes/Recherches/Plugin%20Exporter/CRITIQUE-PLAN-MODE-TOKENS.md) |
| C2 | [critique 2, archivée](https://github.com/Vassili-g/UCM-Toolkit/blob/389b2592/docs/notes/Recherches/Plugin%20Exporter/CRITIQUE-2-PLAN-MODE-TOKENS.md) |
| C3 | [critique 3, archivée](https://github.com/Vassili-g/UCM-Toolkit/blob/389b2592/docs/notes/Recherches/Plugin%20Exporter/CRITIQUE-3-PLAN-MODE-TOKENS.md) |
| C4 | [critique 4, archivée](https://github.com/Vassili-g/UCM-Toolkit/blob/389b2592/docs/notes/Recherches/Plugin%20Exporter/CRITIQUE-4-PLAN-MODE-TOKENS.md) |
| C5 | [critique 5, archivée](https://github.com/Vassili-g/UCM-Toolkit/blob/389b2592/docs/notes/Recherches/Plugin%20Exporter/CRITIQUE-5-PLAN-MODE-TOKENS.md) |
| MT | `docs/notes/Recherches/Plugin Exporter/Maquettes/MAQUETTE-MODE-TOKENS.html` |
| MC | `docs/notes/Recherches/Plugin Exporter/Maquettes/MAQUETTE-ECRAN-COMPOSANT.html` |
| P33 | `docs/notes/Recherches/Exporter sans controles/RECHERCHE-EXPORTER-SANS-CONTROLES.md`, à `cb520d0f` |
| P34 | `docs/notes/Recherches/Sceau de validation/PLAN-P34.md`, à `dc93cca8` |
| P42 | `docs/notes/Recherches/Langage visuel des mentions/PLAN-P42.md`, à `cb520d0f` |
| P43 | `docs/notes/Recherches/Lisibilité des constats/PLAN-P43.md`, à `53f445c7` |
| R43 | `docs/notes/Recherches/Lisibilité des constats/GENERALISATION-DES-RETOURS.md`, à `53f445c7` |
| ME47 | `docs/notes/Recherches/Styles en tokens/Maquettes/MAQUETTE-STYLES-EN-TOKENS.html` |
| MA47 | `docs/notes/Recherches/Styles en tokens/Maquettes/MAQUETTE-ARCHITECT-STYLES.html` |
| P48 | [plan de P48, archivé](https://github.com/Vassili-g/UCM-Toolkit/blob/01d61103/docs/notes/Recherches/Vitesse%20de%20l'Exporter/PLAN-VITESSE-DE-L'EXPORTER.md) |
| R48 | [recherche de P48, archivée](https://github.com/Vassili-g/UCM-Toolkit/blob/01d61103/docs/notes/Recherches/Vitesse%20de%20l'Exporter/RECHERCHE-VITESSE-DE-L'EXPORTER.md) |
| MVP | `VALIDATIONS-MVP.md` |

Les dossiers P33, P42 et P43 ont été supprimés après archivage. Le dossier P34 conserve seulement sa maquette de design de la marque. Les sources archivées ont été lues par `git show`, sans restauration.

## Table des frictions

| ID | Gêne relevée | Écran ou parcours | Source et preuve d’état | État | Critère |
|---|---|---|---|---|---|
| F01 | Les deux cartes empilées mêlaient les commandes Tokens et Composant. | Ouverture et choix du mode | P23, ligne 187, livré par `c5f670d8` | corrigée | hiérarchie |
| F02 | L’ouverture pouvait montrer un mode avant de recevoir le mode attendu. | Ouverture | C1, ligne 145, C61, puis P23, ligne 185, `09084bd4` | corrigée | fluidité |
| F03 | Le designer devait lancer l’analyse après avoir sélectionné un composant. | Composant, sélection | MT, ligne 255, Q6, puis P23, ligne 198, `a2c6be1c` | corrigée | fluidité |
| F04 | Un clic sur un layer effaçait le résultat du composant analysé. | Composant, sélection après analyse | P23, ligne 198, `a2c6be1c` | corrigée | fluidité |
| F05 | La sélection des variants visés par un constat pouvait relancer l’analyse du même sujet. | Composant, actions des constats | C1, ligne 85, C36, puis P23, ligne 198 | corrigée | fluidité |
| F06 | Actualiser et Publier pouvaient viser la sélection courante au lieu du composant affiché. | Composant, analyse puis publication | C1, ligne 83, C35, puis P23, ligne 198 | corrigée | fluidité |
| F07 | Une nouvelle sélection pendant une publication pouvait recevoir un refus d’opération occupée. | Composant, changement de sujet | C1, ligne 81, C34, puis P23, ligne 198, dernière sélection mise en attente | corrigée | fluidité |
| F08 | La publication rendait l’autre mode inaccessible. | Bascule pendant la publication | C1, ligne 25, C9, puis P23, ligne 185 | corrigée | fluidité |
| F09 | Le plan laissait Actualiser disponible dans les états sans analyse ou en cours d’analyse. | Composant vide et analyse | C1, ligne 21, C7, puis P23, ligne 187, bouton absent dans ces états | corrigée | hiérarchie |
| F10 | Le parcours ne gardait pas la destination et la commande de publication dans un pied fixe. | Publication des deux modes | MT, ligne 243, D-a, puis P23, ligne 189, `fb4002c5` | corrigée | hiérarchie |
| F11 | La version, la durée et le format occupaient le pied de la vue de travail. | Vue de travail et configuration | P23, ligne 191, `d68d36e8`, déplacement dans Général | corrigée | hiérarchie |
| F12 | Le composant validé n’affichait que son nom et sa nature. | Composant analysé et résultat | P23, lignes 206 et 208, puis MC, lignes 208 à 212, `c16a6bf7` | corrigée | hiérarchie |
| F13 | La carte du composant apparaissait seulement avec le résultat de son analyse. | Composant en cours d’analyse | P23, ligne 211, recette du mainteneur, `998aa95b` | corrigée | hiérarchie |
| F14 | Un sujet annoncé hors d’une analyse retrouvait l’ancien nom en pastille violette. | Composant, sujet déjà connu | `82269eca`, puis retrait de la présentation morte par `2c13ed15` | corrigée | cohérence entre plugins |
| F15 | La publication n’affiche pas l’étape à venir. | Composant, publication en cours | P23, ligne 210, reste Q4.6-PHASES | ouverte | hiérarchie |
| F16 | Les trois bandes de contrôle gardent les signes du kit à la place des tracés de la maquette. | Composant, contrôles | P23, ligne 210, reste Q4.6-SIGNES | contournée | couverture par le kit |
| F17 | L’Exporter répétait le jugement du dessin déjà rendu par Architect. | Composant, compte rendu | P33, lignes 7 et 57 à 59, puis P23, ligne 202, `3bb586df` | corrigée | cohérence entre plugins |
| F18 | Le refus du sceau renvoyait vers des constats à corriger après une simple retouche du composant. | Composant, validation périmée | P34, lignes 110 à 112, `418b10f5`, puis P23, ligne 255 | corrigée | fluidité |
| F19 | Le pied pouvait rester prêt après une retouche du composant suivi. | Composant, retouche pendant l’ouverture | P34, ligne 106, puis P48, ligne 87, relecture ciblée livrée par `15847167` | corrigée | hiérarchie |
| F20 | Une retouche hors du périmètre relu peut attendre le retour sur le plugin ou Publier pour être vue. | Composant, sélection hors du sujet | P48, ligne 87, relecture ciblée, puis signature entière au clic | contournée | hiérarchie |
| F21 | La signature complète du component set provoquait des gels répétés. | Composant, analyse et repos | R48, ligne 19, puis P48, ligne 87, exports par variante | corrigée | fluidité |
| F22 | Le calcul d’un choix de tokens bloquait le fil de Figma. | Tokens, cases cochées | P48, lignes 11, 76 et 82, Worker livré et essai du mainteneur sans gel | corrigée | fluidité |
| F23 | Chaque changement de case attendait le délai de 400 ms avant la construction. | Tokens, choix successifs | P23, ligne 228, puis P48, ligne 76, suppression du délai | corrigée | fluidité |
| F24 | Le pied pouvait annoncer le choix précédent pendant la vérification du choix courant. | Tokens, choix puis Publier | C2, ligne 72, K19, puis P48, ligne 76, Publier grisé jusqu’au retour | corrigée | hiérarchie |
| F25 | Une library pouvait arriver cochée sans décision du designer. | Tokens, première lecture d’une library | C2, ligne 58, K13, et C3, ligne 22, T1, puis P23, ligne 100, M13 | corrigée | fluidité |
| F26 | Une collection apparue pouvait partir sans alerte alors que les changements restaient repliés. | Tokens, collection nouvelle | C2, ligne 80, K23, puis P23, lignes 101 et 224, M14 et alerte | corrigée | hiérarchie |
| F27 | Renommer ou copier une collection pouvait perdre ses exclusions ou les appliquer à une autre collection. | Tokens, reprise du choix | C1, ligne 109, C46, C2, ligne 68, K17, C4, ligne 28, V2, C5, ligne 26, W2, puis P23, lignes 105 et 134 | corrigée | fluidité |
| F28 | Un second poste pouvait repartir tout coché après la suppression du fichier publié. | Tokens, réouverture sur un autre poste | C2, ligne 66, K16, C3, ligne 26, T3, puis P23, lignes 218 et 222 | corrigée | fluidité |
| F29 | Une case pouvait lever l’état de choix non lu avant la lecture des exclusions publiées. | Tokens, dépôt ou historique non lu | C5, ligne 32, W5, puis P23, ligne 222, cases en lecture seule | corrigée | fluidité |
| F30 | Deux fichiers homonymes pouvaient partager le choix de l’export local. | Tokens, export local | C2, ligne 92, K27, puis P23, ligne 222, contrôle des keys de collections | corrigée | fluidité |
| F31 | Renommer le fichier fait repartir le choix local de son état par défaut. | Tokens, export local après renommage | P23, ligne 222, limite explicitement retenue | contournée | fluidité |
| F32 | Un aplati trop grand prive la comparaison de sa base locale. | Tokens, changements en export local | P23, ligne 222, plafond de 1 Mo par aplati et mention dans la liste | contournée | fluidité |
| F33 | Le constat d’une cible de library illisible ne peut pas nommer cette cible ni sa library. | Tokens, alerte bloquante | C3, ligne 34, T7, puis P23, lignes 102 et 232, variables locales nommées à la place | contournée | hiérarchie |
| F34 | Les avertissements non bloquants avaient perdu leur écran après le retrait de l’ancienne analyse Tokens. | Tokens, alertes du fichier | P23, ligne 230, suite de 5.8, puis `04049692` | corrigée | hiérarchie |
| F35 | Les bloquants de l’export apparaissaient seulement au clic sur Publier malgré un pied prêt. | Tokens, état avant publication | P23, ligne 241, puis `0c67f72c`, bloquants visibles et pied grisé | corrigée | hiérarchie |
| F36 | Une publication pouvait envoyer un contenu différent de celui annoncé dans le pied. | Tokens, choix ou fichier modifié avant Publier | C1, ligne 11, C2, et C2, ligne 72, K19, puis P23, ligne 230, contrôle de l’empreinte | corrigée | fluidité |
| F37 | Un changement de dépôt pouvait conserver le choix chargé pour la destination précédente. | Tokens, configuration puis publication | C2, ligne 74, K20, puis P23, ligne 230 | corrigée | fluidité |
| F38 | Le choix permettait de retirer un mode ou le dernier dossier d’un axe exigé par le dépôt. | Tokens, cases verrouillées | C2, ligne 62, K15, puis P23, ligne 226, verrous avec leur raison | corrigée | fluidité |
| F39 | Une extension fille pouvait rester cochée après le retrait de sa parente. | Tokens, collections étendues | C2, ligne 40, K6, puis P23, lignes 97 et 134, descendants décochés et verrouillés | corrigée | fluidité |
| F40 | Le dossier exclu ne montrait pas le nombre de variables extérieures qui le citent. | Tokens, collection dépliée | C1, ligne 9, C1, puis P23, ligne 226 | corrigée | hiérarchie |
| F41 | Le refus d’un token absent ne désignait pas la collection exclue ni le geste du mode Tokens. | Composant, refus du dépôt | P23, lignes 94 et 244, `fe63a59e`, texte partagé avec le kit par `4abc86d2` | corrigée | fluidité |
| F42 | Le parcours ne donnait pas la liste filtrable des changements sous la bande. | Tokens, comparaison avant publication | MT, lignes 254 et 264, Q5 et Q10, puis P23, ligne 239, `04049692` | corrigée | hiérarchie |
| F43 | Une variable renommée pouvait apparaître retirée puis nouvelle. | Tokens, lecture des changements | C1, ligne 77, C32, puis P23, ligne 91, identifiant stable, et MT, lignes 262 à 263, Q9 | corrigée | hiérarchie |
| F44 | La bande pouvait dire qu’il n’y avait rien à publier pendant que le pied proposait Publier. | Tokens, contenu identique au poste ou à l’historique | C2, ligne 86, K24, et C3, ligne 30, T5, puis P23, lignes 103 et 237 | corrigée | hiérarchie |
| F45 | Une comparaison au poste pouvait masquer le refus de lecture de l’historique. | Tokens, comparaison sans historique | C4, ligne 44, V10, et C5, ligne 46, W12, puis P23, ligne 237 | corrigée | hiérarchie |
| F46 | Un retrait ou un renommage ne signalait pas les contrats qui citaient le token. | Tokens, revue des changements | MT, ligne 265, Q11, puis P23, ligne 248, `785dd063` | corrigée | hiérarchie |
| F47 | La recherche des contrats affectés s’arrête au-delà de 200 contrats ou sur une lecture refusée. | Tokens, revue des changements | P23, ligne 248, et corps de `785dd063`, limite annoncée dans la bande | contournée | hiérarchie |
| F48 | Le signe ± teinté tokens de la maquette manque au kit. | Tokens, bande des changements | P23, ligne 241, suite de 6.2 sans clôture retrouvée | ouverte | couverture par le kit |
| F49 | Une règle locale de bande tenue altérait aussi les bandes du mode Composant. | Composant et Tokens, contrôles tenus | `95c71d42`, restriction de la règle à la bande des changements | corrigée | cohérence entre plugins |
| F50 | Actualiser, la flèche de bande, les comptes et le pied gardent les formes du socle malgré les écarts de maquette. | Barre, changements et pied | Corps de `0c67f72c`, écarts explicitement gardés | contournée | couverture par le kit |
| F51 | Le compte rendu ne rangeait pas les points par famille dans des sections repliables. | Compte rendu | `5eb905d6`, bloquants en tête puis familles dans un ordre fixe | corrigée | hiérarchie |
| F52 | Le contexte des constats pouvait se réduire au nom du layer sans composant ni variante. | Compte rendu et constats de collection | R43, lignes 146 à 153, puis P43, lignes 121 à 122, `c2dde6f6` | corrigée | cohérence entre plugins |
| F53 | Des constats omettaient le geste et l’endroit où corriger le problème. | Constats et refus des deux modes | P23, ligne 255, puis corps de `778f75dc` et `2a37892d` | corrigée | fluidité |
| F54 | Des traductions remplaçaient les termes employés dans Figma et UCM. | Textes des deux modes | `2bb8a44a`, puis reprise de layer et scopes dans `778f75dc` | corrigée | cohérence entre plugins |
| F55 | Les chevrons ne suivaient pas partout le même sens selon le repli. | Sections repliables | `0f9ebd01`, règle portée par le socle | corrigée | cohérence entre plugins |
| F56 | La recherche des règles sur les autres pages pouvait immobiliser l’écran sans indiquer la page parcourue. | Composant, recherche des règles | Corps de `bd2ee362`, progression par page et retour de la carte en fin de parcours | corrigée | fluidité |
| F57 | Des constats identiques se répétaient une fois par racine de variant. | Ancien compte rendu du dessin | `ff5e6908` et `5dbfa58f`, puis retrait du jugement du dessin de l’Exporter par P33 | corrigée | hiérarchie |
| F58 | Un message annonçait à tort la perte d’un layer pourtant publié dans la vue exacte. | Ancien compte rendu du dessin | Corps de `fddd8bf0`, message supprimé | corrigée | fluidité |
| F59 | Les dessins internes avertissaient à la place du constat de composant imbriqué sans règles. | Ancien compte rendu des composants imbriqués | Corps de `0ecd01f6`, puis filtre de P33 | corrigée | hiérarchie |
| F60 | Le compte rendu dessinait son chevron localement au lieu de prendre celui du socle. | Compte rendu, repli des familles | `e3bb5e0c`, emploi de creerChevron et du titre du kit | corrigée | couverture par le kit |
| F61 | La table ne tranche pas la présence d’une carte pour une sorte sans style. | Tokens, Styles | ME47, ligne 47 | ouverte | hiérarchie |
| F62 | La table ne tranche pas l’emplacement de la mention des valeurs en dur en structure libre. | Tokens, Styles et renvoi vers Architect | ME47, ligne 48 | ouverte | hiérarchie |
| F63 | La table ne tranche pas le retrait d’un style bloquant par dossier ou par carte entière. | Tokens, Styles en structure UCM | ME47, ligne 49 | ouverte | fluidité |
| F64 | La table ne tranche pas la sélection des styles sans dossier. | Tokens, Styles | ME47, ligne 50 | ouverte | fluidité |
| F65 | La table ne tranche pas la place de Styles par rapport aux libraries. | Tokens, ordre des sections | ME47, ligne 51 | ouverte | hiérarchie |
| F66 | La table ne tranche pas les noms courts ou développés des sortes de styles. | Tokens, titres des cartes Styles | ME47, ligne 52 | ouverte | cohérence entre plugins |
| F67 | La table ne tranche pas le compte des changements par style ou par champ. | Tokens, changements de styles | ME47, ligne 53 | ouverte | hiérarchie |
| F68 | La table ne tranche pas le titre des changements avant le premier envoi. | Tokens, premier envoi | ME47, ligne 54 | ouverte | hiérarchie |
| F69 | La table ne tranche pas la présence du compte bloquant sur la rangée du dossier. | Tokens, Styles dépliés | ME47, ligne 55 | ouverte | hiérarchie |
| F70 | La table ne tranche pas le regroupement des styles qui demandent la même correction. | Tokens, alertes Styles | ME47, ligne 56 | ouverte | hiérarchie |
| F71 | La table ne tranche pas le compte du pied pendant la vérification. | Tokens, pied après changement de choix | ME47, ligne 57, recommandation à distinguer du verrou de publication déjà livré en P48 | ouverte | hiérarchie |
| F72 | La table ne tranche pas le maintien des cinq filtres dans la largeur du plugin. | Tokens, changements et largeur | ME47, ligne 58, retour à la ligne proposé à 380 px | ouverte | couverture par le kit |
| F73 | La table laisse à valider l’accès aux constats de styles dans Architect en structure libre. | Exporter vers Architect pour corriger un style | MA47, ligne 42 | ouverte | cohérence entre plugins |
| F74 | La table ne tranche pas la présentation du mode de comparaison des valeurs de styles. | Exporter vers Architect, styles et dossiers par point de rupture | MA47, lignes 46 et 48, migration des dossiers encore à décider | ouverte | cohérence entre plugins |
| F75 | La table ne tranche pas la présentation consultable ou cochable d’une variable de même valeur. | Exporter vers Architect pour lier les styles | MA47, ligne 47, égalité de valeur insuffisante pour choisir une liaison | ouverte | cohérence entre plugins |

## Frictions ouvertes par écran ou parcours

Le relevé garde 17 entrées ouvertes.

| Écran ou parcours | Nombre | Entrées |
|---|---|---|
| Composant, publication en cours | 1 | F15, étape à venir |
| Tokens, signe de la bande des changements | 1 | F48, signe absent du kit |
| Tokens, choix et présentation des styles | 8 | F61 à F66, F69 et F70 |
| Tokens, changements de styles et premier envoi | 3 | F67, F68 et F72 |
| Tokens, pied pendant la vérification des styles | 1 | F71 |
| Parcours Exporter vers Architect pour les styles | 3 | F73 à F75 |

Les 7 entrées contournées restent à connaître pendant la conception. F16 et F50 concernent les formes du kit. F20 concerne la fraîcheur du pied. F31 et F32 concernent la mémoire locale. F33 concerne le nom d’une cible illisible. F47 concerne la couverture de la recherche des contrats.

## Décisions du mainteneur à garder ou à réexaminer explicitement

La refonte doit garder ces décisions ou nommer celles qu’elle remet en question. Les retours du mainteneur notés hors du dépôt sont repris ci-dessous. Leur source est « retour du mainteneur, mémoire de Claude ». Leur présence ne prouve pas un écart actuel dans le plugin.

| Décision | Frictions ou parcours touchés | Source |
|---|---|---|
| Un onglet change de vue. Un choix segmenté change l’affichage d’une même vue. | F01, F08, bascule des modes | Retour du mainteneur, mémoire de Claude. MT, lignes 260 à 261, Q8, garde explicitement le dessin d’Architect pour cette bascule. P23, ligne 193, inscrit l’exception. |
| Un chevron pointe à droite replié et en bas ouvert. | F55, F60 | Retour du mainteneur, mémoire de Claude, et `0f9ebd01` |
| Une correction de couleur visible arrive décochée avec Tout désélectionner. | F25, F26, choix par défaut | Retour du mainteneur, mémoire de Claude. P23, lignes 100 à 101, distingue library et collection locale apparue. |
| Le compte rendu place les bloquants en tête hors des sections. Il range les autres constats par FAMILLES_DE_POINT dans des sections repliables. | F17, F51 | Retour du mainteneur, mémoire de Claude, et `5eb905d6` |
| La sélection des calques se fait par carte. Aucun bouton de sélection globale ne se place sur une section. | F05, F51 | Retour du mainteneur, mémoire de Claude |
| Les chemins restent gris. Seul le terme mis en avant prend une couleur. | F43, F52 | Retour du mainteneur, mémoire de Claude |
| Un filtre prend la forme d’une puce dans la recherche. | F42, F72 | Retour du mainteneur, mémoire de Claude |
| Une sévérité se reconnaît par sa bordure gauche, son icône et son mot dans la couleur du type. | F35, F52 | Retour du mainteneur, mémoire de Claude. P43, lignes 21 et 121 à 122, carte commune. |
| Les textes s’adressent à un débutant et évitent les termes techniques. | F18, F53 | Retour du mainteneur, mémoire de Claude, et `778f75dc` |
| Un bouton ne choisit pas une valeur à la place du designer. | F25, F26, F75 | Retour du mainteneur, mémoire de Claude |
| Une marque suffit quand elle remplace un encart d’explication. Le mainteneur saute les longues lignes d’explication. | F11, F12, F53 | Retour du mainteneur, mémoire de Claude |
| Les termes de Figma et d’UCM restent dans leur forme d’origine. | F54 | Retour du mainteneur, mémoire de Claude, `2bb8a44a` et `778f75dc` |
| Chaque Ignorer demande une justification. | Compte rendu et passage vers Architect | Retour du mainteneur, mémoire de Claude |
| Un constat garde les mêmes places pour le contexte, la phrase, les valeurs et les actions. | F52, F53 | Retour du mainteneur, mémoire de Claude. R43, ligne 159, et P43, lignes 121 à 122. |
| Une correction automatique se propose seulement quand elle est exacte. Sinon, le plugin pose une question. | F75, correction des styles dans Architect | Retour du mainteneur, mémoire de Claude |
| Une fonction ne repose pas sur un geste manuel dans Figma inventé sans discussion. | F03 à F07, F63, F73 à F75 | Retour du mainteneur, mémoire de Claude |
| Le plugin relit le composant après une retouche manuelle dans Figma. | F19 à F21 | Retour du mainteneur, mémoire de Claude. R48, ligne 123, essais sans événement reçu. P48, ligne 87, relecture ciblée livrée. |

Les décisions suivantes sont écrites dans les maquettes et les plans consultés.

| Décision | Frictions touchées | Source |
|---|---|---|
| La fenêtre des deux modes mesure 400 px de large et reste sombre. | F01, F50, F72 | MT, lignes 244 à 245, Q1 et Q2 |
| Les cartes cochables, le choix rangé sans bouton, le pied fixe et la lecture à l’ouverture sont demandés par le mainteneur. | F03, F10, F25 à F30 | MT, ligne 243, D-a |
| Le choix descend aux dossiers du premier niveau et aux modes. | F38 à F40 | MT, lignes 246 à 249, Q3, et P23, ligne 111 |
| Le choix se retrouve d’abord sur le poste, puis dans la dernière publication. | F27 à F30 | MT, lignes 250 à 253, Q4, puis P23, ligne 222 |
| La sélection d’un variant vise son component set. Un layer enfant ne remplace pas le sujet affiché. | F04 à F06 | P23, ligne 93, M6 |
| Une library arrive décochée. Les collections locales apparues suivent la règle M14. | F25, F26 | P23, lignes 100 à 101, décisions explicites du mainteneur |
| La liste des changements se range par collection puis par chemin et possède des filtres par nature. | F42 | MT, ligne 264, Q10 |
| Une bande identique au poste ou à l’historique nomme sa source et garde Publier actif. | F44 | P23, ligne 103, M16 |
| La bande des changements ne donne pas la date de publication. | Changements | P23, ligne 96, M9, arbitrage après C1, ligne 17, C5 |
| L’Exporter montre les refus du dépôt et les constats de tokens. Architect juge le dessin. | F17, F57 à F59 | P33, lignes 57 à 59, puis P23, ligne 202 |
| Le sceau refuse le composant UCM périmé. Le parcours en structure libre n’exige pas le sceau. | F18 à F20 | P23, ligne 204, et P34, case 4.1 |
| La carte du composant suit la piste B avec les bandes des contrôles réellement faits. | F12, F13, F16 | MC, ligne 208, Q1, mainteneur du 9 décembre, puis P23, ligne 208 |
| L’Exporter ne montre ni aperçu du composant ni valeurs détaillées des propriétés. | Composant analysé | MC, lignes 209 à 210, Q2 et Q3, détails laissés à Architect |
| Le résultat de publication reste dans le corps. Le pied passe à Publié. | F10, F12 | MC, ligne 211, Q4 |
| La réponse brute de la forge reste repliée sous son titre. | Publication en échec | MC, ligne 212, Q5 |
| Publier peut durer plus longtemps et relit Figma au clic. L’utilisation doit rester réactive. | F21 à F24, F36 | R48, ligne 122, Q3 tranchée, et P48, ligne 11 |
| Le délai observé du Worker est accepté à l’usage. La garde des modes perdus reste à chaque contenu. | F22 à F24 | P48, lignes 48 et 82, essais du mainteneur |
| Publier reste grisé jusqu’au verdict du choix affiché. | F24, F35, F71 | P48, ligne 76, et cadrage P49, section 2 |

## Portée des preuves et sources sans friction supplémentaire

Les cinq critiques ont été parcourues par recherche de mots d’interface, puis par passages ciblés. Les défauts de format ou de calcul sans effet d’interface décrit ne deviennent pas des lignes de cette section. P23, ligne 3, dit que les constats des cinq critiques ont été appliqués. La table cite aussi les cases ou commits qui traitent les gênes retenues.

Les tables P47 ne portent pas de réponse du mainteneur. La table d’Architect contient aussi des choix propres à son affichage, comme le nombre de candidats avant repli ou la mesure de l’espacement des lettres. Ces choix ne décrivent pas une friction de l’Exporter et ne sont pas comptés.

La maquette conservée `docs/notes/Recherches/Sceau de validation/MAQUETTE-DESIGN-DE-LA-MARQUE.html`, lignes 91 à 118, traite la marque sur le canevas. Elle n’ajoute pas de gêne à l’écran de l’Exporter. Les versions archivées de la recherche et de la recette de P34 servent à comprendre F18 à F20. Les cases vierges de la recette ne valent pas constat d’échec.

La recherche et la maquette v3 de `docs/notes/Recherches/Langage visuel des mentions/`, à `cb520d0f`, portent surtout les mentions d’Architect. P42, lignes 57 à 58, atteste l’adoption par l’Exporter. `2c13ed15` supprime ensuite la présentation du sujet en mention devenue sans lecteur. Le relevé ne la présente donc pas comme un écran encore à refaire.

`docs/notes/Recherches/Evolutions globales/PISTES-EVOLUTION.md` ne livre aucun constat supplémentaire propre à l’interface de l’Exporter. Ses lignes 199 à 210 traitent les lenteurs générales et les moyens de les diagnostiquer. P48 documente leur effet sur l’utilisation.

Les 13 règles de `docs/notes/Recherches/Evolutions globales/decisions.json` ne décrivent aucun écran de l’Exporter. Les règles sur les demandes et la fusion portent la chaîne de livraison. Elles ne deviennent pas des gênes d’interface dans ce relevé.

MVP, lignes 227 et 242, demande encore des validations du thème sombre et des tests d’interface. MVP, lignes 245 à 257, décrit le parcours de recette P23. P23, lignes 278 et 289, garde les recettes Composant et publication Tokens vers un dépôt ouvertes. P48, lignes 100 à 102, garde sa recette finale et les décisions Q1 et Q2 ouvertes. Ces absences de validation ne prouvent pas de nouvelles gênes.

L’historique de `packages/plugin-exporter/src/ui` et de la galerie relu compte 58 titres. Les commits de commentaire, de couverture de galerie, de déplacement de paquet ou de moteur sans gêne d’interface identifiable ne sont pas comptés comme frictions distinctes.

