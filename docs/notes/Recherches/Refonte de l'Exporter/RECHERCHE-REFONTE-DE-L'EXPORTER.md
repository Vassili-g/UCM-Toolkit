# Refonte de l'Exporter

Ce dossier mène la phase de conception de P49. Il propose des pistes de refonte d'UCM Exporter, du mode Tokens seul à tout le plugin. Le mainteneur choisit une piste, puis en conçoit lui-même les maquettes.

## 1. La demande

Le mainteneur veut repenser l'expérience et l'interface de l'Exporter : le parcours doit demander moins d'hésitation, et la hiérarchie de chaque écran doit se lire d'un coup d'œil. La refonte peut toucher le mode Tokens seul ou tout le plugin, et chaque proposition se justifie. L'interface n'emploie que des éléments du kit ; un élément qui manque, icône ou partie de composant, s'ajoute au kit.

Le kit désigne le kit d'interface du socle : les composants de `packages/plugin-socle/src/ui/`, ses feuilles `socle.css` et `langage.css`, et les icônes qu'ils portent. Un élément absent du kit y entre avant l'écran qui l'emploie.

Les maquettes de P47 (cases 2.2 et 2.4 de [PLAN-STYLES-EN-TOKENS.md](../Styles%20en%20tokens/PLAN-STYLES-EN-TOKENS.md)) seront reprises dans la piste choisie.

## 2. Ce qui ne change pas

Une piste de refonte change l'interface. Elle garde les comportements que le produit garantit :

- tokens.json et le contrat restent identiques à l'octet pour une même sélection ;
- la garde de P23 (case 1.17) refuse toujours un export altéré, et un mode perdu reste une question ;
- Publier reste grisé tant que le Worker de P48 n'a pas rendu son verdict, et aucune case ne fige Figma plus de 500 ms ;
- toute erreur de forge garde le téléchargement local, et le plugin ouvre une demande de fusion par artefact sans jamais fusionner ;
- le plugin reste sombre, et suit le langage visuel commun aux trois plugins (sévérités, chemins gris, termes Figma et UCM non traduits) ;
- les textes s'écrivent pour un designer qui découvre le plugin.

## 3. Méthode

La phase avance en quatre relevés, puis une synthèse :

1. L'état des lieux : chaque écran et chaque état de l'Exporter, le parcours de chaque mode, et le nombre de gestes jusqu'à la publication (section 4).
2. La couverture par le kit : pour chaque élément d'écran, le composant du kit qu'il emploie, ou la règle locale qui le dessine ; puis les éléments qui manquent au kit (section 5).
3. Les frictions : ce que les recettes, les critiques et les plans ont déjà relevé, avec leur source (section 6).
4. Le marché : comment les plugins et outils de publication de tokens et de composants organisent le même parcours, avec leurs sources (section 7).
5. Les pistes : deux à quatre pistes de refonte, chacune notée sur les critères de la section 8, puis une relecture contradictoire (section 9).

## 8. Critères d'une piste

Chaque piste se note sur ces critères, avec le fait qui fonde la note :

| Critère | Mesure |
|---|---|
| Fluidité | gestes et écrans entre l'ouverture et la publication, pour chaque mode |
| Hiérarchie | une action principale par écran ; l'état du travail lisible sans dérouler |
| Couverture par le kit | part des éléments déjà dans le kit ; éléments à créer, avec leurs autres lecteurs (Architect, Palettes) |
| Cohérence entre plugins | formes partagées avec Architect et Palettes |
| Garanties | aucune garantie de la section 2 affaiblie |
| Coût | fichiers, tests et états de galerie touchés |
| Risque | ce qui peut rater, et l'essai court qui le tranche |

## Questions au mainteneur
