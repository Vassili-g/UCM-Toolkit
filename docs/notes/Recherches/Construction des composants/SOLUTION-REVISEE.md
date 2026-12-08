# Solution révisée pour recréer la bibliothèque

Cette révision remplace la solution de l'[analyse des pistes](./ANALYSE-DES-PISTES.md) (section 3) après sa [critique](./CRITIQUE-DE-L-ANALYSE.md). Elle tient compte de l'usage réel des composants, relevé dans les deux applications. La liste nominative, les occurrences et le calcul vivent dans `_local/recreation-composants/occurrences/` (`PRIORITE.md`, `OCCURRENCES-AVEC-ANTD.md`, `FIGMA-CONTRE-CODE.md`) ; ce document n'en garde que des rangs, des nombres et des noms génériques.

## Résultats et mesures

Documents d'audit, dans ce dossier :

| Document | Ce qu'il établit |
|---|---|
| [ANALYSE-DES-PISTES.md](./ANALYSE-DES-PISTES.md) | chaque piste jugée, avec ses sources web, et la première solution |
| [CRITIQUE-DE-L-ANALYSE.md](./CRITIQUE-DE-L-ANALYSE.md) | les failles de l'analyse, le recalcul en trois jeux d'hypothèses, le seuil de rentabilité |
| ce document | la solution retenue (décision Q22), la priorité et les essais |
| [RECHERCHE-CONSTRUCTION-DES-COMPOSANTS.md](./RECHERCHE-CONSTRUCTION-DES-COMPOSANTS.md), sections 6 et 6 bis | la mesure de la Préparation sur un Button relié, puis dessiné en dur |

Mesures locales, qui portent des noms du client et restent hors du dépôt. `_local/recreation-composants/README.md` donne chaque commande à relancer et ce qu'elle écrit.

| Mesure | Commande, depuis la racine du dépôt | Résultat |
|---|---|---|
| Occurrences JSX des composants de la bibliothèque | `node _local/recreation-composants/occurrences/occurrences.cjs` | `OCCURRENCES.md` |
| Les mêmes, avec Ant Design posé en direct | `node _local/recreation-composants/occurrences/occurrences-avec-antd.cjs` | `OCCURRENCES-AVEC-ANTD.md` |
| Library Figma contre code | `node _local/recreation-composants/occurrences/figma-contre-code.cjs` | `FIGMA-CONTRE-CODE.md` |
| Écrans où chaque composant paraît, par le graphe des imports depuis les routes | `node _local/recreation-composants/occurrences/ecrans.cjs` | `ECRANS.md` |
| Priorité pondérée, avec la portée mesurée par les écrans | `node _local/recreation-composants/occurrences/priorite.cjs` | `PRIORITE.md` |
| Icônes employées, par style | `node _local/p32/releve-icones/releve.cjs depots`, puis `agreger.cjs` | `_local/p32/releve-icones/RELEVE.md` |
| Préparation sur une capture | depuis `packages/plugin-architect` : `npx tsx ../../_local/recettes/mesure-dur.ts <capture.json>` | section 6 bis de la recherche |

Le plugin jetable de l'essai P2 est dans `_local/recreation-composants/dupliquer-variantes/`, avec son mode d'emploi dans `LISEZMOI.txt`.

Les rapports des six tours de critique croisée de P30 et de P31, leurs mesures et la proposition consolidée (`PROPOSITION-TOUR-5.md`) sont dans `_local/recreation-composants/critiques/`.

Le chrono du pilote (essais P2, E1, E2, E4 et E5, case 6.2 de P30) se note en dix postes dans le registre de P30 quand il existera, et dans `_local/recreation-composants/chronos.md` d'ici là.

## 1. Ce qui change

- Le gain principal vient du périmètre et de l'ordre, pas d'un outil. Recréer d'abord les composants qui comptent retire environ 60 h de la première vague, sans une ligne de code.
- La construction dans Architect (vue Construction, variantes en instances d'une pièce) sort de la première version. Elle revient seulement si un chronométrage la justifie (section 4).
- L'outillage se réduit à la solution courte de la critique : les gains de précision de « Relier le composant », puis un plugin jetable de duplication et la Préparation actuelle.

## 2. Le périmètre et l'ordre, par l'usage pondéré

L'importance d'un composant combine quatre critères, aux poids validés par le mainteneur :

| Critère | Mesure | Poids |
|---|---|---|
| Usage | log des occurrences JSX dans les deux applications : bibliothèque v1 et v2, Ant Design posé en direct, composants locaux | 40 % |
| Portée | composant visible sur chaque écran ou presque (en-tête, pied de page, navigation) | 25 % |
| Rôle | primitive de saisie, d'interaction, de retour ou d'accessibilité | 20 % |
| Dépendance | nombre de composants de la bibliothèque qui le posent | 15 % |

La portée et le rôle sont pré-remplis par l'agent et attendent la correction du mainteneur. L'effort se compte à part, de 1 à 4, d'après les variantes de la page Figma du même nom ; une trentaine de composants n'en ont pas. Le gain rapide d'un composant vaut son importance divisée par son effort.

Le calcul classe environ 130 noms. Il donne quatre groupes :

| Groupe | Composants | Traitement |
|---|---|---|
| Fondations | texte (Text, Title, Typography) et mise en page (Box, Flex, Space et voisins), rangs 1 et 2, 1 400 occurrences | styles de texte, tokens d'espacement et auto layout, sans jeu de variants ; en premier, car tous les autres composants s'appuient dessus |
| Cœur | Button, Label, Icon, Input, chargement, Modal, Dropdown, Form, Select, Switch, Checkbox, Tooltip, Alert, Tag, Tabs, Card ; rangs 3 à 26 | première vague ; les gains rapides (Label, Icon, Card, Tabs, Modal, chargement) d'abord, puis les deux composants lourds, Button et Input |
| Structure d'écran | en-tête, pied de page, barres de navigation | première vague, après le cœur ; peu d'occurrences, mais visibles partout |
| Traîne | environ 100 noms d'importance inférieure à 25, surtout des composants métier posés une ou deux fois | reportés jusqu'à l'écran qui les demande, fusionnés avec un composant du cœur, ou laissés à l'application |

Trois constats du rapprochement avec la library Figma actuelle pèsent sur ce périmètre.

- 22 pages de la library n'ont aucun composant de bibliothèque du même nom dans le code. 6 d'entre elles correspondent à un composant écrit dans une application. Ces pages sortent du périmètre, ou deviennent candidates, page par page.
- La page Table porte 393 variantes pour 11 occurrences JSX. Sa grille se réduit avant toute recréation.
- 7 composants du cœur n'existent pas dans la bibliothèque : l'application les importe d'Ant Design (Tooltip, Form, Select, Drawer, le chargement, Tabs, Descriptions). Ils entrent dans la v3 comme composants nouveaux, sans modèle existant.

Deux mesures manquent pour affiner l'ordre : les props et valeurs réellement employées (lots 2.2a et 2.2c de P30), et les écrans où chaque composant paraît. La seconde n'est prévue nulle part ; un graphe d'imports depuis les routes la donne en une demi-journée d'agent.

## 3. L'outillage retenu

1. Les gains de précision de « Relier le composant », sans nouvel écran (décisions Q7 et Q-A) : les lots A à C de P31, soit les emplacements internes et leur écriture, la sûreté des cibles avec la règle `ring` et le thème sans casse, et la question par case dans la liste de la Préparation. P-b comme proposition, P-d et le mode structure libre viennent après la première vague (P31b).
2. Un plugin jetable dans `_local/` clone la variante dessinée en dur sur chaque combinaison retenue et la nomme, sans rien lier. Il se supprime à la fin du chantier, comme le veut la décision « Outillage » de P30.
3. La Préparation actuelle crée les variables et lie, avec les règles du kit réparées au geste 1.
4. Avant la première publication d'un composant, refaire son jeu revient à le supprimer et à recloner. Aucune instance n'existe encore hors du fichier.

La description du composant s'écrit à la main pour le pilote. Le script qui la tire de la fiche du relevé (A1) attend le passage en masse.

## 4. Les essais, dans l'ordre

La conception pèse environ un tiers du temps d'un composant, et la liaison environ 12 % une fois les lots de P31 livrés, sur une vague de 30 composants. Ces parts sont des estimations sans mesure : `_local/recreation-composants/chronos.md` n'a encore aucune ligne.

| Essai | Coût | Critère | Décision |
|---|---|---|---|
| P1. Valider la priorité | mainteneur 1 à 2 h | Il corrige la portée et le rôle dans `PRIORITE.md`, marque chaque composant de la traîne « reporté », « fusionné avec » ou « à l'application », et chaque page Figma sans composant « hors périmètre » ou « candidate ». | Le périmètre et l'ordre de la première vague sont fixés. |
| E1. Plugin jetable sur Tag | mainteneur 20 min | Le plugin clone et nomme les variantes de Tag dans Figma, où il n'a jamais tourné. | Le plugin sert au pilote, ou se corrige avant. |
| E2. Préparation de Tag aux valeurs de l'échelle | mainteneur 10 min | Tag se dessine aux valeurs de l'échelle, avec une hauteur fixe de cadre. Une liste attendue des dimensions et de leurs liaisons se compare au relevé après Lier et au contrat exporté (R2). | Les échelles de `layout` et de `typography` couvrent le dessin, ou leur manque se voit avant le pilote. |
| E4. Button depuis le gabarit | mainteneur 30 min | Le Button se dessine depuis le gabarit de sa sorte, avec le poste de la variante modèle chronométré. | Le gabarit sert à chaque composant de sa sorte. |
| E5. Publication en une visite | mainteneur 10 min | Tag et Button se préparent, puis leurs variables se créent et se publient en une seule visite au fichier des tokens. | La vague publie par lots de 3 à 5 composants. |
| P2. Plugin jetable sur Button et Input | agent une demi-journée, mainteneur 1 h | Après les lots A à D de P31, le mainteneur dessine une variante en dur, clone, prépare et lie, en chronométrant les dix postes. | La case 4.1 de P31 juge la construction dans Architect sur le gain évitable cumulé des dix postes (X17, W8). |

E2 attend la création des variables de `layout` et de `typography` (décision Q-H de P30). L'essai E3 est retiré par la décision Q-L de P31. Les essais P3 et P4 sont retirés : partir de la library actuelle ou du rendu du code ancre le dessin sur l'existant. Aucun essai ne demande de maquette.

## 5. L'estimation révisée

Les nombres suivent le jeu médian de la critique (section 3.3), qui reste une estimation tant que P2 ne l'a pas mesuré.

| | Heures du mainteneur |
|---|---|
| Tout recréer à la main, sans priorité | 112,5 |
| Première vague (fondations, cœur, structure d'écran) | environ 52 |
| Gain de l'outillage retenu sur la première vague | quelques heures, à mesurer par P2 |
| Gain de la construction dans Architect au-delà de l'outillage retenu | 1,8 h sur tout le chantier |

## 6. Ce que la révision change dans les plans

Les plans portent ces changements, avec ceux de la critique croisée : cases 1.4b, 1.5 et 6.0 à 7.1 de [PLAN-P30.md](../Recreation%20des%20composants/PLAN-P30.md), étapes 3 à 5 de [PLAN-P31.md](./PLAN-P31.md).

## 7. Ce que deviennent les verdicts de l'analyse

| Piste | Verdict de l'analyse | Verdict révisé |
|---|---|---|
| M1, vue Construction | retenue | reportée, case 4.1 de P31 |
| N2, variantes en instances d'une pièce | à essayer | rejetée pour cette version |
| Construction dans Architect (voie B) | retenue | reportée, case 4.1 de P31 |
| A4, mise à jour | rejetée | sans objet tant que la construction est reportée |
| A1, description tirée du relevé | retenue | à la main pour le pilote, par script au passage en masse |
| N3, import d'un rendu | rejetée | rejetée, essai P4 retiré |
| N6, partir de la library actuelle | rejetée | rejetée, essai P3 retiré |
| Prioriser par l'usage | absente | retenue, en tête |
