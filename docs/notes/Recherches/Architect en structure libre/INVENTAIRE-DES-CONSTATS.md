# Inventaire des constats en structure libre

## 1. Résultat

L'étude couvre les 56 codes de `CODES_DES_CONSTATS`, les 13 défauts de library de la recherche P46 et les deux opérations de Nomenclature, harmonisation et renommage. Les six codes de l'Exporter, C82, C94 et C95 appartiennent déjà aux 56 codes. Les numéros absents du catalogue ne désignent aucun contrôle à ouvrir.

Le classement porte sur la validité proposée du constat après adaptation. Il ne décrit pas les contrôles déjà accessibles dans Architect. Les tableaux distinguent trois classes.

| Classe | Condition |
|---|---|
| T | Le fichier fournit les faits du constat sans interpréter les mots de ses noms. Une singularité observée reste à vérifier si le fichier ne prouve aucune faute. |
| D | Une déclaration du designer doit fournir au moins un fait normatif. Sans elle, Architect tait le jugement correspondant. |
| J | Le jugement impose le référentiel UCM. Il ne vaut jamais comme obligation d'une structure libre. Un autre contrôle peut reprendre un de ses mécanismes. |

Les profils de correction sont E, Q et N. E signifie qu'au moins une correction exacte est possible sous les gardes écrites dans cette étude. Plusieurs candidats deviennent une question. Q signifie que le designer doit choisir une intention ou une cible. N signifie que l'étude ne propose aucune écriture. Une catégorie Figma `corriger` ne prouve pas l'existence d'une correction automatique.

| Périmètre | Entrées | T | D | J | E | Q | N |
|---|---|---|---|---|---|---|---|
| Catalogue des codes | 56 | 18 | 35 | 3 | 21 | 17 | 18 |
| Défauts de library L1 à L13 | 13 | 7 | 6 | 0 | 1 | 10 | 2 |
| Opérations N1 et N2 | 2 | 0 | 2 | 0 | 2 | 0 | 0 |
| Total des entrées de travail | 71 | 25 | 43 | 3 | 24 | 27 | 20 |

Ces profils comptent des possibilités de correction par entrée, pas des corrections mesurées dans un fichier. Pour chaque code, le décompte classe le contrôle d'ouverture décrit dans sa cellule. Le tableau précise les parties restant déclaratives. C24 compte sa propagation P46 en T, sans ouvrir son jugement de rôle. C49 compte le contrôle complet en D à cause de ses usages et exclusions fonctionnels. Sa seule mesure de texte peut précéder cette ouverture.

Les lignes C63 et C82 sont détaillées après leur tableau pour conserver un seul décompte par code. L3 recouvre C95 et L10 étend le problème de C60. Les 71 entrées de travail ne sont donc pas 71 codes distincts. Le contrôle `_local/p46/mesures-4.1/verifier-inventaire.cjs` vérifie les 56 codes sans oubli ni doublon et recalcule les classes des tableaux.

Aujourd'hui, le mode Composant garde C24, C25, C29 et C81 en structure libre. Le mode Tokens ne garde que C95. Une analyse arrêtée peut aussi rendre C42. La préparation et le sceau restent hors périmètre.

Trois mesures ont été réalisées. Le rejeu de sept captures rend huit questions C24, aucune correction et un arrêt C42. Le relevé de library compte 87 variables de couleur mêlant alias et valeurs directes selon le mode. Le banc 3.1 rejoue un composant réel délié par script, avec ses liaisons d'origine comme oracle (M3) : il mesure les corrections justes et fausses de C25 et de C29, et fonde les décisions D10 à D12.

## 2. Méthode et sources

Chaque code a été rapproché de son producteur, de ses faits et de son écriture. Les propositions de ce document restent à décider en 4.4 du [plan P46](https://github.com/Vassili-g/UCM-Toolkit/blob/004fb25a/docs/notes/Recherches/Architect%20en%20structure%20libre/PLAN-ARCHITECT-EN-STRUCTURE-LIBRE.md). Les décisions D3, D4, D7, D8 et D9 de la [recherche P46](./RECHERCHE-ARCHITECT-EN-STRUCTURE-LIBRE.md) bornent l'étude.

| Sujet | Sources du dépôt réutilisées |
|---|---|
| Liste et sens des codes | `packages/kit/src/controles/codes.ts` |
| Lecture libre et axes | `packages/kit/src/controles/nommage.ts`, fonctions `tokensLibresParEtapes`, `convientALaVariante` et `nomLibrePourLaVariante` |
| Liaisons et tailles | `packages/kit/src/controles/mapping.ts`, `couche.ts`, `corrections.ts`, `propagation.ts`, `candidatsDeLongueur.ts`, `remplacantDAlias.ts`, `ancienneLibrary.ts`, `liaisonsSansEffet.ts` |
| Typographie et variants | `packages/kit/src/controles/typographie.ts`, `oublis.ts`, `nommageDesCalques.ts` |
| Contraste et pièces | `packages/kit/src/controles/accessibilite.ts`, `theme.ts`, `couleursDesPieces.ts`, `couleursDansLesInstances.ts`, `contexteDHote.ts` |
| Catalogue et styles | `packages/kit/src/controles/structure.ts`, `integrite.ts`, `vocabulaireDuCatalogue.ts`, `styles.ts` |
| Conventions consommées | `packages/kit/src/referentiel/architecture.ts`, `reference.ts`, `layers.ts`, `grammaire.ts`, `vocabulaire.ts`, `theme.ts`, `questions.ts` et `packages/kit/src/format/types.ts` |
| Export et règles | `packages/plugin-architect/src/constatsDuMoteur.ts`, `regles.ts`, `packages/plugin-socle/src/composant/contract/extractRules.ts` et `rulesModel.ts` |
| Nomenclature et écritures | `packages/plugin-architect/src/nomenclature/`, `packages/plugin-architect/src/ecriture/`, `packages/kit/src/nommage/`, `packages/plugin-architect/invariants/nomenclature.md` |
| Comportement accessible | `packages/plugin-architect/SPEC.md`, sections Architecture libre, Catégories du mode Tokens, Styles locaux, Analyse et corrections et Intégrité de la structure UCM |
| Limites des propositions | `docs/notes/Recherches/UCM Architect/1 Conception/PREPARATION-ARCHITECT.md`, sections 3.5, 4.3 et 4.4, tableau C15 à C37 |
| Vérifications historiques | `docs/notes/Recherches/UCM Architect/8 Fiabilisation/INVENTAIRE-VERIFICATIONS.md`, entrées des codes étudiés. Le code actuel prime sur les anciennes lignes et les anomalies corrigées depuis ce relevé. |

Les tableaux réutilisent ces propriétaires. Ils ne recopient ni les registres de mots ni les tables de crans. Les exemples ci-dessous sont inventés.

### M1. Rejouer les captures du composant

Le script `_local/p46/mesures-4.1/rejouer.ts` emploie `doubleDepuisCapture` et `sandbox/analyse.ts`, comme le banc P46 existant. Il force seulement la déclaration libre et la sélection du composant capturé. Sa sortie est `_local/p46/mesures-4.1/rejouer.txt`.

Les sept captures sont celles de `_local/recettes/`, hors fichiers d'attendus et relevés de durée. Six analyses aboutissent. Les deux captures de StressTest rendent chacune quatre questions C24 et aucune correction. Les cinq autres captures rendent zéro constat libre ou l'arrêt C42. Une capture arrêtée ne prouve pas l'absence de défaut. Plusieurs captures viennent du même composant et ne constituent pas des observations indépendantes.

Aucune capture libre n'était disponible dans `_local/p46/capture-architect-*.json` au moment de M1. Ces captures UCM forcées à libre vérifient le chemin existant. Elles ne mesurent pas la couverture d'un composant libre réel. Le nombre de corrections exactes après les déclarations proposées reste inconnu.

### M2. Compter les faits du relevé de library

Le script `_local/p46/mesures-4.1/library.cjs` parcourt l'export réduit indiqué par le prompt. Il compare ses totaux au relevé de référence déjà calculé, dont le chemin reste dans le script local. Sa sortie est `_local/p46/mesures-4.1/library.txt`. Le document ne reprend que des chiffres.

| Fait mesuré | Nombre | Portée du chiffre |
|---|---|---|
| Variables et styles | 1 908 et 112 | Les collections de palette exclues de l'export ne sont pas mesurées. |
| Variables ayant plusieurs modes exportés | 1 876 | Ce nombre ne prouve pas que deux collections partagent un axe. |
| Variables mêlant alias et valeurs directes | 87 | Toutes sont de couleur. Ce sont des candidates L8, pas 87 erreurs prouvées. |
| Valeurs de chaîne avec espaces de bord | 4 | Le compte porte sur les valeurs par mode, pas nécessairement sur quatre variables. |
| Couleurs directement transparentes dans tous leurs modes | 1 | Les alias résolus vers une transparence ne sont pas comptés ici. |
| Segments hors du sous-ensemble `[a-z0-9_-]` | 2 | Ils touchent sept feuilles. Le test ne démontre ni une invalidité CSS complète ni une collision de publication. |
| Groupes de valeurs par défaut identiques et de même type | 140 | Ils réunissent 1 863 des 1 908 variables dont la valeur par défaut est résolue. |

Le dernier compte résout les références DTCG sur leur `$value`. Il ne compare pas toutes les combinaisons de modes et conserve la représentation JSON des valeurs. Même ce test limité trouve plusieurs variables dans 140 groupes. Il confirme l'interdiction de choisir un token dans toute la library par sa seule valeur. Il ne quantifie pas l'ambiguïté des seuls tokens compatibles d'un composant.

### M3. Délier une capture réelle

Le banc 3.1 délie une copie de la capture d'un bouton client à trois propriétés de variant, sans toucher les calques internes aux instances : 1 915 liaisons retirées, valeurs gardées. Chaque variante y porte ses couleurs et ses tailles en surcharges d'une instance imbriquée, que C25 et C29 sautent : la copie déliée ne rend aucun constat. Jugées comme des cadres, ces valeurs donnent 1 081 constats.

| Candidats | C25 justes | C25 fausses | C25 questions | C29 justes | C29 fausses | C29 questions |
|---|---|---|---|---|---|---|
| Règle 3 seule | 1 | 2 | 151 | 0 | 0 | 797 |
| Avec le filtre de scope | 119 | 0 | 33 | 340 | 457 | 0 |

Les deux couleurs fausses viennent de tokens de même valeur au scope vide. Les 457 tailles fausses viennent d'un token d'un autre composant, de même valeur et de même scope que le seul token du composant : huit tokens de scope `GAP` valent 4 dans la library. Les décisions D10 à D12 de la recherche en tirent les lots 3.2, 3.6 et 3.7 du plan.

Les constats non associés à M1, M2 ou M3 portent la mention théorie. Aucun verdict futur n'a été simulé comme une fonction déjà livrée. Le relevé de marché `_local/p46/MARCHE-4.2.md`, reçu pendant le lot, a été lu avant la révision de la stratégie. Il sert de comparaison, sans remplacer la règle d'exactitude D7. Ses déclarations de library, de scope et de nommage confortent une ouverture progressive des déclarations. Ses recherches par proximité ne fondent aucune correction de cette étude.

Le message reçu dans `_local/p46/codex/REPONSES-4.1.txt` rapporte que le mainteneur n'a trouvé aucun composant sans liaison de couleurs et de tailles dans les fichiers examinés. L'effectif de cette recherche n'est pas donné. L'étude priorise donc les liaisons déjà posées, parfois incorrectes. Elle ne présente pas le cas tout en dur comme le cas courant.

## 3. Les faits consommés par les constats

Une collection libre peut porter plusieurs couches. Un groupe peut partager une couche avec un groupe d'une autre collection. Les déclarations proposées doivent donc viser des identifiants de collections, des groupes ou des variables. Le rôle d'une collection entière reste un raccourci facultatif.

| Fait | Codes ou cas consommateurs | Obtention en structure libre et règle |
|---|---|---|
| F0. Identité, type, scope et état de lecture d'une variable | C18, C41, C63, C86, C95 | Fichier. Garder les clés natives et distinguer absent, distant et inaccessible. Un refus de lecture ne prouve aucune suppression. |
| F1. Collection, groupes et modes natifs | Tous les lecteurs de tokens | Fichier. Seul `/` sépare les groupes Figma. Deux collections homonymes gardent des identifiants distincts. |
| F2. Propriétaire des tokens du composant | C7, C15 à C25, C29, C32, C33, C80, C81, C84, C87, C88, C92 | Détection P46 par égalité avec le nom du composant. Déclaration A quand cette règle ne suffit pas. Cocher une collection ne prouve pas l'exclusivité de chaque variable au composant. |
| F3. Segment associé à un axe de variant | C7, C9, C12, C13, C15, C16, C21, C22, C24, C25, C29, C32, C33, C81, C84 | Fichier si un segment correspond sans ambiguïté à une option d'une seule propriété. Déclaration B pour les segments partagés, les valeurs collées ou l'absence de segment. Aucun découpage sémantique d'un mot. |
| F4. Rôle d'une peinture ou propriété d'une longueur | C17, C20, C24, C25, C29, C59, C63, C66, C80, C89, C92, C94 | Le champ et le type Figma donnent la nature physique. Déclaration B pour le rôle du token et sa relation avec un champ. Le scope restreint l'usage, il ne nomme pas l'intention. |
| F5. Couche et cibles autorisées d'un alias | C20, C63, C80, C82, L7, L8 | Le fichier donne le graphe réel. Déclaration C pour le graphe attendu, les valeurs directes permises et l'obligation de passer par des tokens du composant. Un graphe observé ne prouve pas une règle d'architecture. |
| F6. Correspondance des modes entre collections | C25, C29, C49, C50, C60, C63, C86, C95 | Les modes explicites, hérités et par défaut viennent du fichier. Déclaration D pour relier deux axes indépendants. Ni l'ordre des modes ni leurs noms proches ne prouvent cette correspondance. |
| F7. Branches ou jeux de styles homologues | C60, C63, L1, L4, L6, L7, L10, L11 | Le recouvrement des feuilles propose une comparaison. Déclaration D pour affirmer l'équivalence, les couples de feuilles et les exceptions. L'égalité de deux sous-arbres ne prouve pas leur intention. |
| F8. Vocabulaire, casse et grammaire des noms | C8, C9, C10, C12, C13, C32, C94, N1, N2, L2, L12 | Déclaration G. Une règle de remplacement validée est normative dans sa portée. Le registre UCM n'est jamais imposé à un fichier libre. |
| F9. Identité des calques entre variants | C21, C24, C64, C65, C81, C89 à C91 | Fichier. Chemin et rang parmi les homonymes pour la propagation. Référence complète de propriété pour C90 et C91. Un homonyme ambigu devient une question. |
| F10. État de focus, désactivation et caractère interactif | C16, C49 à C53, C66, C67 | Déclaration F. Une propriété VARIANT ne porte pas nativement ces sens. Ne pas chercher les mots `focus`, `disabled` ou `hover` dans un nom libre. |
| F11. Icône, anneau et composant de référence | C17, C49 à C51, C66, C67, C89, C92 | Le fichier prouve certaines instances pilotées et certains dessins. Déclaration F pour le rôle fonctionnel et le maître autorisé. Un tracé ne prouve pas à lui seul une icône interactive. |
| F12. Pièce interne, hôte et droit de repeindre | C19, C49, C50, C83, C85, C87, C88, C92 | Le fichier donne les occurrences et les surcharges. Déclarations A et F pour le propriétaire et la responsabilité des couleurs. Un préfixe de nom ne classe pas une pièce libre. |
| F13. Couleur rendue, fond couvrant et limites | C25, C49, C50, C59, C86, C92 | Fichier. Composer les alpha et suivre les fonds prouvés. Garder une limite pour un fond inconnu. Une paire déclarée ne remplace pas un fond peint absent. |
| F14. Seuil et paire de premier plan et de fond | C49 à C52, C59 | Déclarations F et B pour l'usage et la paire. Les formules du moteur restent communes. La garantie du thème UCM ne s'applique pas à une paire libre. |
| F15. Usage attendu d'un style et de ses champs | C64, C65, C95, L3 à L6, L11 | Fichier pour les champs liés et les valeurs. Déclaration E pour le style attendu, les champs constants et les variables autorisées. Une majorité ne choisit pas le bon style. |
| F16. Contrat de règles d'usage | C43, C44, C45, C67 | Déclaration F pour choisir les règles UCM et désigner leurs objets. Le contenu métier reste écrit par le designer. |
| F17. Liste active des libraries et inventaire complet | C63, C86 | Fichier et permissions de lecture. Déclaration A pour la destination d'une migration. Une lecture partielle ne prouve pas le retrait d'une variable. |
| F18. Définition du thème et des crans UCM | C82, branches UCM de C63 et C60 | Jamais comme règle implicite en libre. Une table attendue choisie par le designer serait un contrat nouveau, à décider en Q8. |
| F19. Options réellement pilotées par une variable STRING | L13 | Fichier si les propriétés, leurs liaisons et tous les usages sont lus. Une chaîne numérique ne prouve aucune erreur de variant. |

## 4. Les constats

Chaque code a une seule ligne principale. Les priorités V1 à V4 renvoient aux vagues de la section 6. Le profil de correction libre figure en tête de sa cellule. Les corrections E restent soumises à une lecture complète de leurs faits et à la relecture avant écriture. Une cible distante se corrige dans son fichier propriétaire.

### Liaisons

`mapping.ts` émet C15 et C17. `corrections.ts` les remplace respectivement par C22 et C24. Ouvrir les quatre codes comme quatre cartes produirait des doublons.

| Code | Ce qu'il juge | Faits consommés | Validité hors UCM | Correction en UCM | Correction en libre | Risque de faux positif | Priorité | Preuve |
|---|---|---|---|---|---|---|---|---|
| C15 | Token d'une autre valeur d'axe hors état | F2, F3 | D | Passe par C22 | E. Substituer seulement la position d'axe déclarée et garder l'unique token compatible. Sinon question. | Une option commune à deux axes peut désigner autre chose. | V2 | théorie |
| C16 | Token d'un autre état | F2, F3, F10 | D | Candidat structurel unique, sinon question | E. Déclarer l'axe d'état et sa correspondance. Changer les valeurs par cette table, jamais par un mot reconnu. | Le nom d'une option ne prouve pas son état fonctionnel. | V2 | théorie |
| C17 | Rôle du token incompatible avec le champ peint | F2, F4, F11 | D | Passe par C24 | E. Appliquer le rôle déclaré au champ et à l'élément. Un candidat unique qui conserve le dessin suffit. | Une couleur peut convenir à plusieurs usages. | V2 | théorie |
| C18 | Scope Figma incompatible avec le champ | F0, F4 | T | Aucune | N. Signaler le scope lu. Ne pas élargir automatiquement les scopes d'une variable partagée. Le même fait écarte un candidat de C25 et de C29 (D11). | Un scope Figma est un filtre de sélection. Il ne prouve pas une faute visuelle. | V1 | théorie |
| C19 | Token appartenant à un autre composant | F2, F12 | D | Aucune dans le contrôle de mapping | Q. Demander si le partage est voulu ou choisir un token de l'hôte. | Le partage entre composants peut être volontaire. | V2 | théorie |
| C20 | Alias du composant vers une cible interdite | F4, F5, F6 | D | Alias vers l'unique token de layout attendu, ou valeur directe pour certains width et height hors échelle complète | E. Appliquer une correspondance de cibles déclarée, unique dans chaque mode. Une simple égalité dans la library ne choisit pas la cible. | Les alias internes et les valeurs directes sont ordinaires en libre. | V2 | théorie |
| C21 | Liaison différente de celle des calques homologues | F2, F3, F9 | T | Aucune, signature majoritaire à vérifier | Q. Présenter l'écart et ses homologues. Ne jamais corriger par la majorité. | Le variant peut porter une exception voulue. | V1 | théorie |
| C22 | Token frère qui corrige l'axe de C15 | F2, F3 | D | Liaison unique ou question | E. Même règle de substitution que C15. Vérifier tous les axes et le dessin avant l'écriture. | Deux axes partageant une valeur rendent la substitution ambiguë. | V2 | théorie |
| C24 | Mauvais rôle ou propagation du variant modèle | F2, F3, F4, F9 | T pour la propagation. D pour le rôle | Liaison structurelle ou propagation, sinon question | E. Garder la propagation P46 par segments d'options vers un homologue unique. Le rôle exige B. | Deux calques homonymes ou un modèle choisi par fréquence ne prouvent pas la cible. | V1 | M1, huit questions de propagation |
| C25 | Peinture unie visible en dur | F2, F3, F6, F13 | T | Rôle et axes, puis garde du dessin | E. Garder P46. Un seul token COLOR du composant compatible avec la variante, de couleur rendue égale dans le mode du calque et dont le scope admet le champ (D11). Plusieurs tokens donnent une question. Les champs surchargés d'une instance imbriquée et de ses calques internes sont jugés (D10). | Élargir à toute la library confond des usages de même couleur. | V1 | M3 : 119 justes, 0 fausse, 33 questions avec le scope |
| C59 | Premier plan de surface sans surface dessous | F2, F4, F13, F14 | D | Token du composant visant page/foreground, unique et gardant le dessin | E. Déclarer les paires et leur repli. Utiliser uniquement le repli déclaré si le fond est prouvé et le candidat unique. Sinon question. | Une paire surface et page n'existe pas dans tout système. | V2 | théorie |
| C60 | Alias de mode vers la branche d'un autre mode | F5, F6, F7, F18 | D | Cible du bon mode déduite du cran et du sens, sinon question. Pas de correction automatique du texte des boutons. | E. Une correspondance explicite entre branche, mode et feuille donne une seule cible. Sans elle, question de branche sœur L10. | Un alias entre deux branches peut être un partage voulu. | V2 | théorie |
| C80 | Calque lié hors des tokens de son composant | F2, F4, F5 | D | Token du composant unique de même propriété et valeur, sinon question ou préparation | E. Exiger la politique de propriété des tokens. Limiter l'égalité aux tokens du composant compatibles, dont le scope admet le champ (D11). Aucun token créé dans ce lot. | Un système peut autoriser des liens directs aux variables communes. | V2 | théorie |
| C81 | Variants en dur qu'un modèle pourrait relier | F2, F3, F9 | T | Choix du modèle puis C24 | E. Le designer choisit le modèle. C24 applique la substitution exacte. Le variant le plus lié ne devient pas une intention automatique. | Le modèle peut porter une exception. | V1 | M1, aucun gain supplémentaire mesuré |
| C86 | Variable distante d'une library inactive ou retirée | F0, F2, F6, F17 | T | Même nom normalisé et type dans les actives, sinon candidat du composant ou question | E. Même chemin littéral et type dans la destination choisie, candidat unique et valeurs vérifiées. Toute équivalence de mots exige G. Sinon question. | Une library inaccessible ne doit pas être déclarée inactive. Deux chemins égaux dans deux libraries restent deux candidats. | V1 | théorie |
| C87 | Couleur du maître d'une pièce restant sans token de l'hôte | F2, F12, F13 | D | Aucune, verdict réel, aperçu ou anomalie par occurrence | Q. Déclarer le propriétaire et la responsabilité de la peinture. Choisir la cible au niveau du maître ou de l'occurrence. | Changer le maître peut toucher d'autres hôtes. Un aperçu repeint partout n'est pas une anomalie. | V4 | théorie |
| C88 | Peinture surchargée hors des tokens de l'hôte | F2, F12, F13 | D | Aucune dans ce contrôle | Q. Faire choisir si l'hôte reprend la peinture ou conserve la surcharge. | La surcharge peut être l'objet du variant. | V4 | théorie |
| C92 | Icône conservant sa couleur propre au lieu de celle de l'hôte | F2, F4, F11, F12 | D | Token icon unique, sinon foreground partagé avec les textes de l'occurrence, sinon question | E. Déclarer la responsabilité de l'hôte et l'emplacement. Relier l'unique token compatible selon cette règle, avec garde du dessin. Sinon question. | Une icône multicolore peut conserver sa palette. | V4 | théorie |
| C93 | Rayon ou épaisseur liés sans effet dessiné | F0, F13 | T | Retire le lien. Remet un rayon à zéro. Garde la valeur de l'épaisseur. | E. Même règle physique, après relecture de contour, remplissage, effet et découpe. Ouvrir aussi l'écriture `delier`, actuellement refusée hors UCM. | Un champ non lu ne prouve jamais l'absence d'effet. | V1 | théorie |

L'égalité P46 conserve sa portée. C25 compare la couleur affichée dans le mode explicite, hérité ou par défaut du calque. C29 exige une valeur numérique constante dans les modes examinés, à 1e-6 px près. Une correction qui doit préserver d'autres modes ne reçoit le profil E que si ces modes sont résolus et comparés. La tolérance de couleur existante ne devient pas une recherche de couleur proche.

### Tailles

| Code | Ce qu'il juge | Faits consommés | Validité hors UCM | Correction en UCM | Correction en libre | Risque de faux positif | Priorité | Preuve |
|---|---|---|---|---|---|---|---|---|
| C10 | Écriture d'un cran différente de la convention UCM | F8, F18 | J | Renommage de valeur quand le référentiel donne une écriture unique, sinon correction manuelle du token | N. Ne pas imposer les crans UCM. Une convention choisie se traite par Nomenclature. | Une taille libre n'est pas une faute de vocabulaire UCM. | Hors vagues | théorie |
| C29 | Longueur en dur sans variable | F2, F3, F4, F6 | T | Token du composant de la propriété attendue, exact ou question. Les proches restent des questions. | E. Garder P46, sans filtre de mot ni candidat proche. Un seul FLOAT compatible, même valeur en pixels, scope admis (D11), et aucun autre token de la library de même valeur et de scope admis (D12). Sinon question, tokens du composant d'abord. | Deux propriétés peuvent avoir la même valeur. Sans token du composant, aucune correction exacte. | V1 | M3 : 340 justes et 457 fausses avant D12 |

### Typographie et icônes

| Code | Ce qu'il juge | Faits consommés | Validité hors UCM | Correction en UCM | Correction en libre | Risque de faux positif | Priorité | Preuve |
|---|---|---|---|---|---|---|---|---|
| C64 | Text style différent chez des homologues, styles mixtes ou texte sans style ni variables | F9, F15, F3 | D pour le contrôle complet. T pour les écarts observés | Aucune | Q. Déclarer les jeux et les variations permises, dont la taille. Demander le style voulu. | Une variation de style peut suivre une option autre que la taille. L'unanimité ne prouve pas l'erreur. | V2 | théorie |
| C65 | Champ typographique lié à une mauvaise collection ou laissé en dur contrairement aux homologues | F4, F5, F9, F15 | D | Aucune. La famille de police attend primitives, les autres champs la collection donnée par le référentiel. | Q. Déclarer les variables autorisées par champ. Une liaison héritée du style reste distincte d'une liaison propre au calque. | Le nom typography ne prouve aucune propriété de collection libre. | V2 | théorie |
| C66 | Icône hors composant de référence ou couleur hors rôle attendu | F2, F4, F11, F12 | D | Aucune dans C66, C92 peut reprendre la couleur | Q. Déclarer les maîtres d'icône et le droit de garder leurs couleurs. | Ni un nom contenant un mot ni un tracé isolé ne prouvent la fonction d'icône. | V4 | théorie |

### Variants et tokens du composant

| Code | Ce qu'il juge | Faits consommés | Validité hors UCM | Correction en UCM | Correction en libre | Risque de faux positif | Priorité | Preuve |
|---|---|---|---|---|---|---|---|---|
| C7 | Option d'axe absente des tokens alors que cet axe est représenté | F2, F3 | D | Aucune | N. Déclarer l'axe couvert et signaler l'absence. Une absence ne donne pas la valeur du token à créer. | Les tokens peuvent être communs à plusieurs options. | V2 | théorie |
| C9 | Deux écritures d'une même option dans token et variant | F3, F8 | D | Aucune dans ce contrôle | Q. Faire valider l'équivalence et l'écriture. L'égalité normalisée ne choisit pas le nom public. | Deux chaînes proches peuvent être deux options. | V2 | théorie |
| C12 | Option sans token, une autre écriture candidate | F2, F3, F8 | D | Question puis renommage de valeur | Q. Le designer confirme l'équivalence. Le renommage vérifie l'absence de collision entre variants. | Le candidat unique ne prouve pas que les deux options ont le même sens. | V2 | théorie |
| C13 | Option sans token, plusieurs écritures candidates | F2, F3, F8 | D | Question puis renommage choisi | Q. Même exigence que C12. Aucun choix par proximité ou fréquence. | Plusieurs options peuvent être intentionnelles. | V2 | théorie |
| C31 | Combinaison absente de la matrice des propriétés | F9, options natives | T | Aucune, avec bornes de matrice et de constats | N. Signaler la combinaison absente, sans inventer le dessin du variant. | Certaines combinaisons sont interdites par le produit. | V1 | théorie |
| C32 | Token inutilisé, sans variant, illisible ou de forme tolérée | F2, F3, F8 | D | Aucune | N. Distinguer inutilisé dans le relevé et inutilisé dans tout le fichier. Ne rien supprimer. Le nom illisible n'a de sens qu'avec une grammaire déclarée. | Un autre composant ou un état futur peut utiliser ce token. | V2 | théorie |
| C33 | Variant sans une famille de tokens présente chez les autres | F2, F3, F4 | D | Aucune | N. Déclarer les familles attendues et les exceptions. La création appartient à un lot ultérieur. | Un variant peut ne pas avoir de contour ou de texte. | V2 | théorie |
| C83 | Axe d'une pièce imbriquée inaccessible depuis l'hôte | F9, F12, propriétés exposées | T | Aucune | Q. Faire choisir l'exposition ou la valeur interne fixe. Les clés des propriétés prouvent l'écart. | Un axe interne peut être volontairement caché. | V1 | théorie |
| C84 | Correspondance insuffisante entre tokens de couleur et variants | F2, F3, F4 | D | Aucune. À partir de la moitié de tokens sans variant, tait la cascade C7, C13, C33 et C32 sans-variant. | Q. Faire corriger l'association des axes avant les constats dépendants. Garder le dédoublonnage. | Un seuil de correspondance ne prouve pas la bonne grammaire. | V2 | théorie |
| C85 | Pièce interne analysée seule, propriétaire de tokens ailleurs | F2, F12 | D | Information, aucune | N. Déclarer la pièce et son propriétaire. Les occurrences peuvent proposer les hôtes, sans lire un préfixe de nom. | Un composant réutilisable n'est pas nécessairement une pièce interne. | V4 | théorie |

### Contraste et accessibilité

La formule du contraste reste indépendante d'UCM. Le choix de la cible, de l'état et du fond peut dépendre de conventions UCM. Le classement D ci-dessous porte sur le code complet. Il n'empêche pas de mesurer un texte dont le type, les peintures et le fond sont prouvés par le fichier.

| Code | Ce qu'il juge | Faits consommés | Validité hors UCM | Correction en UCM | Correction en libre | Risque de faux positif | Priorité | Preuve |
|---|---|---|---|---|---|---|---|---|
| C49 | Contraste du texte ou de l'icône, texte sous 12 px, limites de mesure | F6, F10 à F14 | D pour tous les usages. T pour le texte mesurable | Aucune écriture. La garantie du thème peut classer le constat corriger. | N. Mesurer les fonds peints, déclarer les icônes et les exclusions. Garder une limite si le fond manque. Aucun choix de couleur par ratio. | Un fond de destination extérieur et une icône décorative changent le verdict applicable. | V1 pour le texte, V2 pour le complet | théorie |
| C50 | Contraste de contour ou d'anneau, anneau absent | F6, F10, F11, F13, F14 | D pour le code complet | Aucune écriture | N. Déclarer les états de focus, les anneaux et leur obligation. Un contour prouvé peut se mesurer avant cette déclaration. | Une bordure décorative n'a pas le même usage qu'une limite de contrôle. | V2 | théorie |
| C51 | Géométrie d'anneau hors recommandation | F10, F11, F14 | D | Aucune | N. Appliquer seulement à l'anneau désigné. Les recommandations ne deviennent pas une preuve de conformité du composant réel. | Un nom libre ne prouve aucun anneau. | V2 | théorie |
| C52 | Cible de composant sous 24 px ou sous la recommandation de 44 px | F10, F14, dimensions natives | D | Aucune | N. Déclarer le caractère interactif et la cible dessinée. Mesurer la racine comme une recommandation limitée au dessin. | La cible réelle peut dépasser le dessin. | V2 | théorie |
| C53 | Variants désactivés exclus des mesures | F10 | D | Information, aucune | N. Déclarer exactement les options désactivées et afficher la couverture exclue. | Lire le sens d'un mot peut soustraire à tort un variant aux mesures. | V2 | théorie |

### Règles d'usage

Les règles UCM sont facultatives en structure libre. Leur absence ne devient un constat qu'après le choix explicite de ce contrat documentaire.

| Code | Ce qu'il juge | Faits consommés | Validité hors UCM | Correction en UCM | Correction en libre | Risque de faux positif | Priorité | Preuve |
|---|---|---|---|---|---|---|---|---|
| C43 | Instance de règles absente | F16 | D | Crée ou remplit le bloc unique, avec textes à compléter | E. Après choix des règles UCM, créer seulement le bloc et les clés déduites des propriétés. Aucun texte métier inventé. | Un fichier libre peut documenter ailleurs ses composants. | V4 | théorie |
| C44 | Règle invalide signalée par l'Exporter | F16 | D | Aucune correction générale, C43 absorbe l'instance absente | N. Conserver la validation du format choisi. Le designer rédige le contenu manquant. | Une règle d'un autre format ne doit pas être jugée invalide par défaut. | V4 | théorie |
| C45 | Règle et propriété non correspondantes | F9, F16 | D | Ajoute les clés manquantes ou remplit un bloc. Pas de correction des intentions inconnues. | E. Ajouter uniquement la structure déterminée par les propriétés lues. Une propriété supprimée ou renommée exige une question. | Une ressemblance de nom ne prouve pas un renommage. | V4 | théorie |
| C67 | Choix d'icône absent, non exposé ou règles non lues | F11, F12, F16 | D | Expose l'unique instance déclarée modifiable. Autres cas sans correction. | E. Déclarer l'icône modifiable et l'instance visée. Une occurrence unique donne l'exposition, sinon question. | Une icône fixe ne doit pas être exposée par défaut. | V4 | théorie |

### Export et clés des calques

`constatsDuMoteur.ts` classe les points de l'Exporter selon leur sens. Il retire les doublons C30 déjà couverts par C25 ou C29.

| Code | Ce qu'il juge | Faits consommés | Validité hors UCM | Correction en UCM | Correction en libre | Risque de faux positif | Priorité | Preuve |
|---|---|---|---|---|---|---|---|---|
| C30 | Valeur ou liaison à corriger selon l'Exporter | F0, F4, champs natifs | T pour les faits physiques | Les liaisons de peinture et de longueur passent par C25 et C29. Pas de correcteur général. | Q. Garder le fait sans imposer l'obligation UCM de tout lier. Renvoyer les champs couverts à C25, C29 ou C95. | Une valeur en dur peut être publiable hors UCM. Ne pas reprendre son blocage UCM. | V1 | théorie |
| C34 | Variant manquant, option ou écriture non reconnue | F3, F8, options natives | D pour le code complet | Aucune correction générale | Q. Garder les combinaisons natives absentes. Une convention d'état ou de nom exige une déclaration avant jugement. | Une option libre ne doit pas être comparée au registre UCM. | V2 | théorie |
| C35 | Calque masqué ou propriété de visibilité | F9, visibilité native | T | Aucune | N. Garder l'observation et la relation native de propriété. Ne pas afficher tous les calques masqués comme des erreurs. | Le calque peut être masqué volontairement. | V1 | théorie |
| C41 | Variable liée introuvable | F0, F17 | T | Aucune | Q. Distinguer suppression prouvée et lecture impossible. Demander un remplacement quand la suppression est prouvée. | Une bibliothèque non lue n'est pas une variable supprimée. | V1 | théorie |
| C42 | Point d'export non classé ou analyse arrêtée | F0, état de lecture | T pour l'arrêt et le fait technique | Aucune | N. Garder l'arrêt et les limites. Chaque point inconnu conserve son motif. Aucune règle UCM inconnue ne devient une obligation libre. | Le code seul ne permet ni de classifier la gravité ni de décider une correction. | V1 | M1, un arrêt |
| C89 | Nom Figma par défaut publié comme clé | F8, F9, F11 | T pour le constat | Nom exact depuis le segment d'élément des tokens, sinon saisie | Q. Demander le nom. Un élément déclaré par B pourrait ensuite fournir une correction exacte. Aucun nom dérivé du type ne prouve le rôle. | Certains tracés et objets cités par une règle doivent être exclus. | V1 | théorie |
| C90 | Texte piloté dont autoRename rend la clé instable | F9 | T | Nom de propriété unique, sinon saisie | E. Référence complète, un seul texte par variant, nom de propriété sans suffixe et aucun frère en collision. Désactiver autoRename. | Un relevé partiel peut cacher un autre texte piloté par la propriété. | V1 | théorie |
| C91 | Même propriété pilotant des calques de noms différents | F9 | T | Saisie, jamais de candidat automatique | Q. Faire choisir une clé commune et vérifier chaque homologue. | La propriété peut volontairement commander des éléments distincts. | V1 | théorie |

### Tokens et Nomenclature

| Code | Ce qu'il juge | Faits consommés | Validité hors UCM | Correction en UCM | Correction en libre | Risque de faux positif | Priorité | Preuve |
|---|---|---|---|---|---|---|---|---|
| C8 | Segment écrit autrement que la convention UCM | F8, F18 | J | Certaines valeurs de variant se renomment. Les noms de variables passent par Nomenclature. | N. Ne pas importer les synonymes du référentiel comme des obligations. Utiliser une règle choisie de Nomenclature. | Un mot valide du fichier peut être une forme tolérée seulement en UCM. | Hors vagues | théorie |
| C63 | Alias, modes, scopes, valeurs, échelles et axes hors règle | F0, F3 à F8, F17, F18 | D pour le code complet. T pour les défauts de lecture | Scope et alias exacts, questions de valeur ou d'échelle, autres cas sans correction | E. Ouvrir séparément les genres indépendants. Corriger seulement une cible ou un scope explicitement déterminé par le contrat déclaré. Détails ci-dessous. | Appliquer une règle UCM de couche ou d'échelle à une collection libre crée des faux positifs. | V1 puis V2 | théorie |
| C82 | Intégrité du thème et des couches UCM | F5 à F8, F18 | J | Crée les variables attendues et corrige certains crans, liens et scopes. Autres cas sans correction ou en question. | N. Aucun thème, cran ou mode UCM exigé. Reprendre les défauts génériques sous leurs règles déclarées, sans annoncer une intégrité UCM. | Une collection unique avec valeurs directes peut être conforme à son contrat libre. | Hors vagues pour le code complet | théorie |
| C94 | Terme validé absent à une position de nom | F4, F8 | D | Registre UCM, renommage unique ou question. Variables distantes sans correction. | E. Utiliser le registre déclaré pour cette portée et cette position. Un remplacement validé et unique donne le nom. Un mot inconnu reste une question. | Un scope n'identifie ni le vocabulaire ni le côté d'une dimension. | V2 | théorie |
| C95 | Champ en dur d'un style local de texte ou d'ombre | F0, F6, F15 | T | Aucune correction ni question. Liaison dans Figma. | N. Garder la détection et les variables de même valeur comme information. Une écriture de style exige une étude et un contrat de champ, Q10. | Une égalité de valeur ne prouve pas le rôle de la variable. | V1 | M2 pour les 112 styles, pas pour un nombre de C95 |
| N1 | Harmonisation des termes de Nomenclature | F8 | D | Remplacements validés dans les règles du fichier, ambiguïtés en questions | E. Réutiliser les règles de remplacement, de distinction et d'exclusion choisies par le designer. Les ressemblances restent des questions. | La fréquence ne permet pas de choisir le terme juste. | V3 | théorie |
| N2 | Renommages des variables, groupes et collections | F1, F8 | D | Aperçu puis écriture des noms locaux, gardes de protection et de collision | E. Appliquer la convention choisie après les contrôles des chemins publiés et des axes de modes. Préserver les clés natives. | Un nom sans collision Figma peut créer une collision DTCG ou supprimer un axe publié. | V3 | théorie |

N1 et N2 sont des opérations existantes, sans nouveaux codes à réserver. Leur classe D concerne la règle normative choisie. L'inventaire des noms et les questions de proximité peuvent se calculer avant ce choix. Le registre UCM et la proposition du terme le plus fréquent ne deviennent pas des décisions en libre.

#### Décomposer C63

| Genre actuel | Partie indépendante d'UCM | Déclaration ou limite en libre | Correction admissible |
|---|---|---|---|
| alias-supprime | Une référence n'aboutit pas dans un inventaire complet | Distinguer cible absente et inaccessible | Question. Une voisine valide de même dernier segment ne prouve pas la cible. |
| library-inactive, cible-inaccessible | Liste active et refus de lecture | Aucun rôle de collection nécessaire. Une limite ne devient pas un défaut d'alias. | Aucune sur une lecture inaccessible. Migration selon C86. |
| sans-valeur-en-mode | Valeur absente pour un mode natif | Lecture complète de cette variable requise | Aucune valeur inventée. Question si le designer choisit une cible. |
| couleur-sans-alias | Une valeur est directe | C exige l'alias dans cette portée. Les valeurs directes restent autorisées par défaut. | Cible explicitement déclarée et unique, sinon question. |
| scopes | Le scope actuel est lu | B ou C donne les scopes attendus. La table SUPPORT_DES_VARIABLES reste propre à UCM. | Écrire l'ensemble déclaré, après relecture de la variable locale. |
| vide | Une valeur nulle manque face à des tokens apparentés | A, B et D définissent les homologues. Une valeur nulle lue diffère d'une lecture manquée. | Question. Deux voisines non nulles ne donnent pas la valeur manquante. |
| doublons d'échelle | Deux crans ont la même valeur | C déclare une échelle strictement croissante et sa portée. | Question sur le cran à garder. Aucune fusion selon la fréquence. |
| theme | Alias contournant la couche intermédiaire UCM | C définit le passage obligé. D déclare la correspondance des modes et des cibles. | Correspondance explicite unique. La table de crans UCM ne choisit aucune cible libre. |
| taille-selon-le-mode | Les valeurs de longueur diffèrent entre modes | C déclare l'invariance de cette famille. Une échelle responsive peut varier volontairement. | Aucune valeur à garder déduite des modes. |
| deux-axes-de-style, style-et-dossier | Deux dimensions encodent un même rôle UCM | B déclare les axes et leur indépendance ou leur équivalence | Question avant de changer les noms ou l'organisation. |
| propriete-par-defaut | Nom natif de propriété Figma | Observation seule, sans rôle d'axe supposé | Saisie du designer, aucune invention de nom. |

#### Décomposer C82

`integrite.ts` lit la définition du thème, les liens de brands et utility, les palettes, les sens et les crans du kit. La [spec d'Architect](../../../../packages/plugin-architect/SPEC.md#intégrité-de-la-structure-ucm) précise les créations locales et leurs refus.

| Partie de C82 | Ce qui reste exploitable | Ce qui manque en libre |
|---|---|---|
| Variable attendue absente, cran absent, mode du thème absent | Comparaison d'un inventaire à une liste attendue | Une liste déclarée ou un modèle choisi. Le fichier ne prouve pas les objets qui devraient exister. |
| Cran faux, rampe d'une autre palette, sens partagé | Alias réellement lus et branches comparables | Correspondances explicites. Une teinte ne donne jamais le sens d'une palette. |
| Branche de brands ou utility absente, palette à choisir, charte | Détection de lien manquant après définition d'une branche | C et D, puis choix du designer. Aucune palette choisie par fréquence. |
| Couche interdite, valeur directe, type, scopes | Type, valeur, cible et scope natifs | C pour les obligations. Une couleur directe ne prouve aucune faute hors UCM. |
| Variable inconnue, mal rangée, thème en double | Identité et emplacement réel des variables | B et G pour leur domaine attendu. Deux groupes de même forme ne sont pas nécessairement des doublons. |
| Rôle en double, cible inaccessible, thème non reconnu | Multiplicité observée et limite de lecture | Un rôle déclaré avant jugement. Une collection sans nom UCM n'a aucun thème à réparer. |

La recommandation Q8 conserve C82 comme contrôle UCM. Les mécanismes de comparaison, de question et d'écriture locale restent réutilisables pour un contrat libre. Un tel contrat ne doit pas exiger les collections UCM ni leurs noms.

### Défauts de library

L1 à L13 suivent les numéros de la section Phase 2 de la recherche P46. Ces repères ne réservent aucun code du catalogue. Les corrections nouvelles ci-dessous sont des propositions soumises aux questions de la section 7.

| Code | Ce qu'il juge | Faits consommés | Validité hors UCM | Correction en UCM | Correction en libre | Risque de faux positif | Priorité | Preuve |
|---|---|---|---|---|---|---|---|---|
| L1 | Noms différents de feuilles homologues dans deux branches | F1, F7, F8 | D | Aucun contrôle actuel de cette forme | Q. Le recouvrement propose les branches. Le designer confirme les couples et le nom attendu avant tout renommage. | Deux branches peuvent avoir des feuilles intentionnellement distinctes. | V3 | théorie |
| L2 | Segment proche d'un autre segment | F1, F8 | T comme hypothèse | Nomenclature pose des questions. C94 ne couvre que ses positions de registre. | Q. Réutiliser les seuils et les distinctions de Nomenclature. Aucun remplacement par rareté ou distance. | Les noms courts et les abréviations produisent des voisins légitimes. | V3 | théorie |
| L3 | Champ de style en dur égal à une variable | F0, F15 | T | C95, sans écriture | N. Même limite que C95. Ne pas compter les 112 styles comme 112 défauts prouvés. | Une variable de même valeur peut être d'un autre usage. | V1 | M2, population de 112 styles |
| L4 | Graisse différente entre styles homologues | F7, F15 | D | Aucun contrôle de library actuel | Q. Déclarer les styles homologues et les champs attendus constants. Faire choisir la graisse. | Des jeux de styles peuvent varier volontairement la graisse. | V4 | théorie |
| L5 | Espace en bord d'une valeur de chaîne | F0, usages de chaîne | T comme observation | Aucun contrôle actuel | Q. Un retrait automatique exige une règle déclarée de normalisation et la vérification de tous les usages. L'espace peut appartenir au texte. | Une chaîne de contenu peut commencer par une espace voulue. | V3 | M2, quatre valeurs par mode |
| L6 | Champ de style variant entre jeux homologues | F7, F15 | D | Aucun contrôle de library actuel | Q. Déclarer les champs constants et les exceptions. Une majorité ne fixe pas l'interligne ou l'espacement voulu. | Un jeu responsive peut changer ces champs. | V4 | théorie |
| L7 | Mode concentrant des couleurs directes contre la politique d'alias | F5, F6, F7 | D | C82 et C63 jugent les obligations UCM | Q. Regrouper les cas L8 par mode après déclaration de la politique. Demander la destination, sans choisir une palette. | Un mode autonome peut avoir sa propre palette directe. | V2 | M2, 87 variables candidates L8, pas de nombre de modes fautifs |
| L8 | Variable mêlant alias et valeurs directes selon le mode | F0, F1, F5 | T comme observation | Pas de contrôle générique actuel. C63 couvre certaines couleurs sans alias. | Q. Montrer les modes concernés. Une table de cibles déclarée pourrait ensuite rendre le remplacement exact. | Le mélange peut être volontaire. | V3 | M2, 87 variables |
| L9 | Couleur entièrement transparente dans tous les modes | F0, F6 | T comme observation | Aucun contrôle actuel | N. Signaler l'absence d'effet coloré. Ne rien supprimer et ne pas choisir une opacité. | Une couleur transparente peut être un état de transition ou une réservation. | V3 | M2, une couleur directe |
| L10 | Alias d'une branche vers sa branche sœur | F5, F6, F7 | D | C60 pour les branches UCM reconnues | Q. Confirmer l'indépendance des branches et leurs exceptions. Une correspondance complète unique permettrait ensuite la règle de C60. | Un partage d'alias entre branches peut être attendu. | V2 | théorie |
| L11 | Champ d'un style lié à la variable d'un style homologue | F4, F7, F15 | D | Aucun contrôle actuel | Q. Déclarer le groupe propre du style et la cible du champ. Les autres champs du style ne prouvent pas cette cible. | Un style peut réutiliser volontairement un champ d'un autre style. | V4 | théorie |
| L12 | Segment hors du sous-ensemble de noms CSS choisi | F1, F8, chemins publiés | T pour l'écart de représentation | Nomenclature contrôle les collisions de publication, sans règle complète de ce défaut | Q. Montrer le nom publié par l'Exporter. Renommer seulement selon la convention choisie et après contrôle de collision. | Le sous-ensemble testé n'est pas toute la grammaire CSS. Un nom transformé reste parfois publiable. | V3 | M2, deux segments et sept feuilles |
| L13 | Valeur STRING hors des options de la propriété de variant liée | F0, F19 | T | Aucun contrôle actuel de library | E. Dans une portée fermée prouvée, lire tous les usages et l'intersection de leurs options admises. Une seule option, aucun autre usage et type compatible donnent une correction exacte. Plusieurs options donnent une question. | Une chaîne numérique n'est pas une preuve. Un usage distant, possible hors fichier ou non lu interdit la correction de la variable partagée. | V4 | théorie |

Les règles candidates 5, 11 et 12 de la recherche ne fournissent donc pas encore une correction exacte. Elles détectent respectivement une espace de bord, un partage de champ et une transformation de nom. Le mot « À corriger » de la recherche doit être arbitré selon Q10 et Q11 avant implémentation.

## 5. Les déclarations du designer

Les sept déclarations suivantes sont des propositions. Chacune apporte un fait absent du fichier. Elles restent facultatives et limitées à leur portée. Un champ non renseigné ferme seulement les jugements qui le consomment. Aucune ne doit être exigée pour conserver les liaisons P46 déjà possibles.

| Déclaration | Fait minimal à renseigner | Constats ouverts | Proposition possible depuis le fichier | Maquette demandée |
|---|---|---|---|---|
| A. Propriétaire et source | Library, collections ou groupes de tokens du composant, variables partagées et destination de migration | C7, C19, C20, C32, C33, C80, C84 à C88, C92. Élargit la recherche de C24, C25, C29, C81. | Reprendre le choix de library et les collections déjà cochées. Proposer les segments égaux au nom du composant. Ne pas inventer un propriétaire pour le reste. | Oui. Étendre Configuration aux groupes, aux collections mixtes et aux exceptions de propriété. |
| B. Axes, champs et rôles | Correspondance entre propriété de variant, segment ou liste de tokens. Rôle et propriété physique des tokens. Paires de premier plan et de fond. | C7, C9, C12 à C17, C20, C22, C24 de rôle, C32, C33, C59, C63, C84, C89 exact, C92 | Proposer les égalités littérales entre options et segments. Proposer le type et les scopes lus, sans en déduire un rôle métier. | Oui. Montrer les ambiguïtés d'axes et permettre une association directe sans grammaire de nom. |
| C. Obligations d'alias et de valeur | Graphe des couches attendues, alias ou valeurs directes permis, scopes attendus, invariance de dimensions et échelles strictes | C20, C63, C65, C80, L7. Mécanismes génériques extraits de C82. | Afficher le graphe réel, les types, les scopes et les modes. Ne cocher aucune obligation depuis une majorité observée. | Oui. Permettre une collection unique, des sous-groupes et des exceptions. |
| D. Correspondances de modes et d'homologues | Paires de modes, branches et feuilles homologues, jeux de styles, exceptions de partage | C60, branches de C63, L1, L4, L6, L7, L10, L11. Fiabilise les comparaisons de C49, C50 et C86. | Proposer les mêmes suffixes et le recouvrement des feuilles. Faire confirmer l'intention et les exceptions. | Oui. Distinguer deux modes natifs d'une collection et deux dossiers sans axe natif. |
| E. Contrat des styles et des chaînes | Champs constants des styles homologues, cibles autorisées par champ et règle éventuelle sur les espaces de bord | C64, C65, L4 à L6, L11. Peut préparer une étude d'écriture de C95. | Lire les styles, leurs champs et les liaisons existantes. Montrer toutes les variables de même valeur comme information. | Oui. Montrer les jeux, leurs champs et les exceptions avant tout changement. |
| F. Fonction du composant | Options de focus et de désactivation, interactivité, cible dessinée, anneaux, maîtres d'icônes, pièces et droit de repeindre. Choix facultatif des règles UCM. | C16, C43 à C45, C49 à C53, C66, C67, C85, C87, C88, C92 | Proposer les propriétés, instances, occurrences et peintures lues. Leur donner un sens exige le choix du designer. | Oui. Séparer les choix du composant des règles communes à toute la library. |
| G. Convention des noms | Écriture par portée, équivalences validées, termes distincts, registres de position et cible de publication | C9, C12, C13, C94, N1, N2, L2, L12. Restreint les normalisations de C86. | Réutiliser les règles actuelles de Nomenclature et son aperçu. Les noms proches proposent une question, pas un terme validé. | Oui pour la portée et les registres libres. Réutiliser les écrans existants pour les remplacements déjà couverts. |

Ces sept blocs ne remplacent pas une question par une détection implicite. A et B suffisent pour étendre les liaisons aux architectures sans segment de composant ou sans options séparées. C à G ouvrent des jugements supplémentaires. Un contrat attendu complet de library n'entre pas dans cette liste minimale. Q8 décide s'il faut l'étudier.

## 6. Stratégie en vagues

Chaque vague demande un lot de code et des tests propres après les décisions 4.4 et les maquettes 4.5. Le présent lot n'ouvre aucun contrôle dans le produit.

| Vague | Travail proposé et ordre | Gain mesuré ou estimé | Condition de fin proposée |
|---|---|---|---|
| V1. Faits natifs des composants déjà liés | Ouvrir d'abord C18, C21, C41, C86 et C93 sur les liaisons existantes. Ajouter C31, C35, C42, C83, C89 à C91 et les genres physiques de C63. Garder P46 et C95. Isoler la mesure du texte de C49. | Dix-huit codes ont une classe T. Treize sont hors des quatre codes P46 et de C95, dont C42 déjà employé pour les arrêts. M1 mesure huit questions et zéro correction sur le matériel disponible. Aucun taux de gain extrapolé. | Les lectures refusées restent des limites. Le diagnostic peut paraître même sans token du composant. L'écriture libre autorise les sortes retenues, dont delier et nom-de-calque, après relecture. |
| V2. Contrats des liaisons existantes | Maquetter A à D. Ouvrir en premier les mauvais axes, rôles, propriétaires et couches de C15 à C22, C24 et C80. Compléter C60 et C63, puis les jugements de contraste avec F et de typographie avec E. Ajouter G pour C94. | Le relevé du mainteneur place ces erreurs avant les valeurs en dur. Les classes D s'ouvrent par faits déclarés, sans nombre de corrections promis. Les 87 candidates de M2 motivent aussi la politique d'alias. | Chaque correction cite sa déclaration, son fait Figma et sa cible unique. Changer une déclaration périme le calcul. Une déclaration absente ne déclenche aucun défaut de convention. |
| V3. Library et noms | Réutiliser Nomenclature avec G. Ajouter L2, L5, L8, L9 et L12 comme observations ou questions. Proposer L1 seulement après confirmation D. | M2 donne 87 candidates mixtes, quatre valeurs avec espaces, une couleur transparente et sept feuilles à vérifier pour la publication. Ces nombres ne s'additionnent pas comme des défauts distincts. | Aucun renommage ne vient d'une fréquence. L'aperçu garde les protections, les exclusions, les collisions DTCG et les axes de modes. Les questions dupliquées avec Nomenclature se taisent. |
| V4. Styles, pièces et règles | Compléter D à F pour L4, L6, L11, L13, C66, C67, C85, C87, C88, C92 et les règles C43 à C45. Mesurer le coût de lecture des usages STRING avant L13. | Les 112 styles de M2 donnent la population à examiner. Aucun nombre de styles fautifs ni de propriétés STRING liées n'est connu. Le gain est estimé, sans correction de style annoncée. | Une écriture de maître contrôle ses occurrences et ses autres hôtes. L13 garde une limite sur tout usage non lu. Les règles UCM ne sont requises qu'après choix. |

L'interface actuelle masque les constats du composant quand aucun token n'est trouvé. Les faits natifs de V1 ne doivent pas dépendre de cette recherche. C'est une décision d'interface à valider en Q1, pas une simple ouverture de `CONSTATS_DE_LA_STRUCTURE_LIBRE`.

Une écriture nouvelle doit reprendre la relecture et le journal de son propriétaire. Les protections des variables Palettes, les lectures partielles, les objets changés, les cibles distantes et les collisions de chemins restent des refus d'écriture. Une correction exacte n'est pas une écriture immédiate. Le designer garde l'aperçu et le geste Appliquer.

La mesure M3 délie une copie locale d'une capture et compare chaque cible proposée à la variable d'origine. Une autre variable de même valeur compte comme une correction fausse. Le banc 3.9 la rejoue après les lots 3.2, 3.6 et 3.7, et chaque vague qui ouvre une correction la rejoue sur ses constats. Elle ne mesure pas les erreurs des liaisons déjà posées.

## 7. Questions au mainteneur

Q1 à Q5 reprennent les questions de la recherche par leur numéro. Cette section les complète sans reproduire une seconde liste de décisions.

| Question | Recommandation et conséquence |
|---|---|
| Q1. Où afficher les constats libres et les déclarations manquantes ? | Utiliser l'onglet Constats du mode Tokens et ses catégories existantes. Ajouter une catégorie seulement si les cas nouveaux n'y entrent pas. En mode Composant, montrer les faits natifs même sans token trouvé. Maquetter l'état où une déclaration manque, sans compter cette absence comme un défaut du composant. |
| Q2. Les contrôles nouveaux valent-ils aussi en UCM ? | Partager les lectures et les calculs génériques. Garder un seul constat par fait. C60 et C82 restent les juges UCM des cas qu'ils couvrent déjà. Les cas sans équivalent peuvent ouvrir un code nouveau dans les deux architectures. |
| Q3. Comment désigner les branches parallèles ? | Proposer les comparaisons par recouvrement, puis faire confirmer branches, homologues et exceptions dans D. Aucun seuil de recouvrement ne suffit pour corriger. Le seuil de proposition reste à mesurer sur plusieurs libraries. |
| Q4. Lire les composants depuis le mode Tokens pour L13 ? | Garder L13 dans la phase 2, en V4. Étudier une lecture à la demande des usages de la variable. Une lecture bornée rend une limite. Elle ne produit aucune correction. Mesurer le coût avant de choisir un budget. |
| Q5. Garder les hypothèses de faute sur noms courts ? | Réutiliser les seuils et distinctions de `packages/kit/src/referentiel/questions.ts`. Les noms courts restent des questions selon ces gardes. Ne créer aucun seuil nouveau sans mesure de bruit. |
| Q6. Jusqu'où étendre le choix des tokens du composant ? | Étendre A aux groupes et aux associations directes de variables. Garder le choix des collections déjà livré comme raccourci. Ne pas interpréter un mot collé au dernier segment pour reconnaître une taille ou un rôle. Maquette requise pour une collection mixte. |
| Q7. Quel contrat suffit pour les rôles, les couches et les axes ? | Retenir B et C, à portée de groupe ou de variable. Autoriser des exceptions déclarées et des valeurs directes. Montrer les faits observés comme propositions de configuration sans leur donner une valeur normative. |
| Q8. Faut-il transposer C82 et les conventions UCM en obligations libres ? | Conserver C82, C8 et C10 comme jugements UCM. Réutiliser leurs mécanismes avec les déclarations libres pertinentes. Reporter le contrat attendu complet de library à une étude distincte. Ne pas demander une copie du référentiel UCM pour ouvrir les contrôles courants. |
| Q9. Comment déclarer les états fonctionnels, les icônes et les pièces ? | Retenir F avec choix de propriétés et d'identifiants d'objets. Les occurrences proposent un hôte. Le designer confirme la responsabilité des peintures et les exceptions. Aucun préfixe ou mot anglais ne donne ce sens en libre. |
| Q10. Peut-on corriger les styles et les chaînes ? | Garder C95 sans écriture. Étudier séparément la capacité d'écriture des styles, le contrat E et la vérification de leurs usages. Pour L5 et L11, demander le choix tant que la règle normative et l'unique cible manquent. Ne pas retirer une espace par défaut. |
| Q11. Les observations L8, L9 et L12 doivent-elles bloquer ? | Les présenter comme faits à vérifier. Bloquer seulement une violation prouvée d'un contrat choisi ou un export effectivement impossible. Pour L12, montrer la transformation de l'Exporter et ses collisions réelles. Un caractère hors du sous-ensemble testé ne suffit pas. |
| Q12. Quelles écritures ouvrir en libre et avec quel choix initial ? | Ouvrir chaque sorte avec son contrôle, sa relecture et son journal. Garder Appliquer et l'aperçu. Une question reste sans réponse cochée. Maquetter les corrections qui changent une valeur rendue et faire valider leur état initial avant implémentation. |
| Q13. Quelles conventions documentaires et d'accessibilité exiger ? | Rendre le contrat des règles UCM facultatif dans F. Garder les seuils actuels comme recommandations du dessin lorsque la cible réelle est inconnue. Déclarer les états exclus et les rôles fonctionnels avant le jugement complet. |

Les réponses à ces questions décident les lots 5.1. Les tableaux n'autorisent aucune nouvelle déclaration ni aucun blocage avant cette décision.
