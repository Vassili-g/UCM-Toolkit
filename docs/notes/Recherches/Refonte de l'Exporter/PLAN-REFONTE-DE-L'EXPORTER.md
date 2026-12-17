# Plan de la refonte de l'Exporter (P49)

Recherche : [RECHERCHE-REFONTE-DE-L'EXPORTER.md](./RECHERCHE-REFONTE-DE-L'EXPORTER.md).

## 1. Relevés

- [x] 1.1 (2afaf8c1) État des lieux : écrans, états et parcours des deux modes, de la configuration du dépôt et de la publication (section 4).
- [x] 1.2 (2afaf8c1) Couverture par le kit : élément par élément, composant du kit ou règle locale ; éléments manquants (section 5).
- [x] 1.3 (2afaf8c1) Frictions relevées dans les recettes, critiques et plans, avec leur source (section 6).
- [x] 1.4 (2afaf8c1) Pratiques du marché, sourcées (section 7).

## 2. Pistes

- [x] 2.1 (2afaf8c1) Deux à quatre pistes de refonte, notées sur les critères de la section 8 (section 9).
- [x] 2.2 (c8790268) Relecture contradictoire des pistes (section 10).
- [x] 2.2a (43c257ad) Maquettes des pistes A, B et C sur la galerie réelle, scénario par scénario, avec les pièces neuves du kit ; puis la proposition révisée et sa revue (`86bedde6` à `43c257ad`).
- [x] 2.3 Le mainteneur valide toutes les propositions retenues de [MAQUETTE-PROPOSITION.html](./Maquettes/MAQUETTE-PROPOSITION.html) (section 11 de la recherche).

## 3. Suite de la piste choisie

- [x] 3.1 Les maquettes de la proposition retenue sont validées (case 2.3) : elles servent de référence aux lots de l'étape 4.
- [x] 3.2 Plan des lots : étape 4.

## 4. Réalisation

Chaque lot cite les valeurs visuelles de la maquette qu'il reproduit (couleurs, tailles, marges, rayons, signes, textes) et ajoute un test qui compare le DOM à ces valeurs. Une pièce neuve entre au kit (`packages/plugin-socle/src/ui/`, `packages/kit/src/referentiel/`) avant l'écran qui l'emploie. Deux agents au plus écrivent dans un même paquet en même temps ; chaque lot nomme ses fichiers, et un lot qui touche `langage.css` ou `socle.css` n'écrit que dans le bloc commenté de sa pièce. Les artefacts publiés ne changent pas : pour un même choix, `tokens.json` et le contrat restent identiques à l'octet. Les paquets se publient ensemble à la fin. Les états de galerie et les textes définitifs viennent après les écrans.

### Vague A, sans dépendance

- [x] 4.1 (52d1d1e4) Signes neufs du kit : `telecharger` et `depot` (famille publication), `degrade` (usage-couleur, après `usage-effet`), et le tracé `modifie` (interface), qui remplacera le « • » local des lignes de changement au lot 4.9. Tracés de la maquette (`kit-neuf.css`, `commun.js`, `proposition.js`). Kit 0.20.5, CLI 0.4.103, adaptateur 0.3.105, sans publication.
  - Dépend de : rien. Agent : Codex.
- [x] 4.2 (52d1d1e4) Bouton à icône du socle : `creerBoutonIcone(signe, libellés)` dans `packages/plugin-socle/src/ui/EnTete.ts`, dont `createSettingsButton` devient un cas ; même DOM et mêmes styles calculés que l'engrenage. Actualiser en bouton à icône (signe `synchroniser`) dans `packages/plugin-exporter/src/ui/components/Barre.ts` et `packages/plugin-architect/src/ui/barre.ts`. Tests du socle, d'Architect et de l'Exporter.
  - Dépend de : rien. Agent : Codex, même session que 4.1 et 4.3.
- [x] 4.3 (52d1d1e4) Fenêtre de l'Exporter à 520 px par défaut et au minimum (`packages/plugin-exporter/src/fenetre.ts`) ; une taille rangée plus petite remonte à 520. Tests de la fenêtre.
  - Dépend de : rien. Agent : Codex, même session que 4.1 et 4.2.
- [x] 4.4 (2ee7a6cd) Feuille ancrée et tableau des changements. `packages/plugin-socle/src/ui/Feuille.ts` : une option qui colle la feuille en haut avec la marge du socle et fixe sa hauteur ; tête, filtres et tête de colonnes fixes, liste qui défile, pied de feuille. `packages/plugin-socle/src/ui/Changement.ts` : le tableau à trois colonnes (Nom, Publié, Après la publication) de la maquette, signe de type en tête de ligne, segment renommé coloré, cellule « Même valeur », étiquette de mode, pastille de couleur. Nomenclature d'Architect garde son rendu : relire chaque lecteur de `creerColonnes` et `creerLigneDeDiff`.
  - Dépend de : rien. Agent : Claude, `implementeur-exigeant`.

### Vague B, pièces du kit qui en dépendent

- [x] 4.5 (088b0ea7) Champ du kit : `packages/plugin-socle/src/ui/Champ.ts`, étiquette, saisie, aide, erreur, désactivé, avec son nom accessible et l'erreur liée par `aria-describedby`. Tests.
  - Dépend de : 4.1. Agent : Codex.
- [x] 4.6 (088b0ea7) Carte cochable étendue (`packages/plugin-socle/src/ui/CarteCochable.ts`) : signe gris de 16 px avant le nom, compte de changements avant le chevron et tu à zéro, compte bloquant, zone de constat dans la carte, ligne de dépendance ; tête de groupe sans case (« Variables », « Styles »). Tests.
  - Dépend de : 4.1. Agent : Codex, même session que 4.5.
- [x] 4.7 (c44e8f2a) Zone de publication du kit : pied renforcé (surface relevée, destination, état, action), état en forme de ligne fixe (ton bloquant, ton tenu) repris de `packages/plugin-palettes/src/ui/ligneFixe.ts` et rangé dans le kit sans changer le rendu de Palettes, tiroir de destination (titre, bouton à icône `fermer`, hauteur bornée à la plus petite de 460 px et 62 %, défilement interne, retour du focus, corps non déplacé), option de destination à contour et option active. Nouveau fichier du socle ; tests.
  - Dépend de : 4.1, 4.2. Agent : Claude, `implementeur-exigeant`.

### Vague C, écrans de l'Exporter

- [x] 4.8 (06d10876) Destination et réglages de l'Exporter : le pied de 4.7 remplace `PiedDePublication.ts` ; le tiroir porte la liste des destinations, l'ajout (champs de 4.5) et la gestion des dépôts (`ListeDesDepots.ts`, `CarteDepot.ts`) ; « Télécharger sur ce poste » choisit l'export local existant (`exportLocal` de `src/config.ts`) ; sans dépôt, le tiroir s'ouvre sur le formulaire ; après publication, l'état vert sans bouton. `ConfigurationPage.ts` devient les Réglages sans onglets ni export local, fermés par le bouton à icône. Part « destination » de `src/ui/index.ts`. Tests de parcours : premier dépôt en 5 gestes, jeton refusé sur GitHub et GitLab (cause, réponse brute, téléchargement de secours), destination grisée pendant un envoi, changement de mode pendant un envoi.
  - Dépend de : 4.2, 4.3, 4.5, 4.7. Agent : Claude, `implementeur-exigeant`.
- [x] 4.9 (06d10876) Mode Tokens de l'Exporter : la bande de `BandeDesChangements.ts` ouvre la feuille de 4.4 au lieu de se déplier, filtres et tableau dans la feuille, groupes par collection ; `CarteTokens.ts` prend la carte de 4.6, le groupe « Variables » (collections puis library) et la place du groupe « Styles » que P47 remplira ; un bloquant de collection passe dans sa carte, l'étiquette du pied ouvre la carte. Part « tokens » de `src/ui/index.ts`. Tests : position de la tête de feuille identique entre deux filtres, compte tu à zéro, Publier attend le contenu de la génération affichée.
  - Dépend de : 4.4, 4.6. Agent : Codex, en parallèle de 4.8 ; chacun n'écrit que sa part d'`index.ts`.

### Vague D, finitions

- [x] 4.10 (9f6b788c) Textes de l'interface : tous les textes neufs ou déplacés de `packages/plugin-exporter/src/ui/textes.ts`, selon la skill `rediger-diagnostics-ucm` ; les textes de la maquette étaient provisoires.
  - Dépend de : 4.8, 4.9. Agent : Codex.
- [x] 4.11 (4f02d05a) `packages/plugin-exporter/src/ui/styles.css` : retrait des blocs repris par le kit, des 30 blocs identiques à un bloc du kit et des dimensions en dur remplacées par les variables du socle.
  - Dépend de : 4.8, 4.9. Agent : Codex, en parallèle de 4.10.
- [x] 4.12 (7a348d47) Galerie de l'Exporter : états de `packages/plugin-exporter/galerie/etats.cjs` mis à jour et ajoutés pour les écrans de la maquette (tiroir ouvert, formulaire, gestion, feuille par filtre, bloquant dans sa collection, état publié), puis reconstruction des galeries par la conversation principale.
  - Dépend de : 4.10, 4.11. Agent : Codex ; reconstruction : la conversation principale.
- [x] 4.13 (6e69d8af) Documents : partie 3 de `packages/plugin-exporter/SPEC.md` (destination dans le pied, export local comme destination), cartes et en-têtes des fichiers neufs du socle et de l'Exporter, invariants touchés.
  - Dépend de : 4.8, 4.9. Agent : Codex.

### Vague E, fin

- [x] 4.14 (55750073) Revue de conformité : chaque écran de la galerie comparé à la maquette validée, valeur par valeur ; garanties de la section 2 (artefacts identiques à l'octet, garde des modes perdus, repli local) ; `npm test`, `npm run typecheck`, `npm run build`, `npm run agents:diff`.
  - Dépend de : 4.12, 4.13. Agent : Claude, revue Opus, puis la conversation principale.
- [x] 4.15 (097dc9bc) Publication du kit et des paquets qui en dépendent, après la vérification complète.
  - Dépend de : 4.14. Agent : la conversation principale.
- [x] 4.16 (mainteneur, 90793c2f). Recette dans Figma des deux modes, de la destination et des Réglages, plugins reconstruits par la conversation principale.
  - Dépend de : 4.15. Agent : le mainteneur.
