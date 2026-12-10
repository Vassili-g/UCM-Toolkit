# Architect en structure libre

## Constat de départ

Dans un fichier hors UCM, Architect ferme le mode Composant : Analyser est masqué (`src/ui/barre.ts`, `estHorsUcm`) et le panneau montre l'alerte du fichier non déclaré. Le moteur sait pourtant relever ce qu'il faut relier, quel que soit le fichier. C25 relève toute peinture unie visible sans variable, C29 toute longueur écrite en dur.

Quatre verrous empêchent la liaison :

1. Le mode Composant est fermé en structure libre (`src/sandbox/composant.ts`, `src/sandbox/analyse.ts` `libraryAChoisir`, `src/ui/barre.ts`).
2. Les collections n'ont aucun rôle en structure libre (`collectionsDeReference` du kit), et une library n'est lue que par les noms de collection UCM (`lireLeCatalogueDeLibrary`). `tokensDuComposant` ne rend donc aucun token.
3. La recherche du token lit le nom par la grammaire UCM : collection `components`, segment de la famille de tokens (`colors`, `sizes`), rôle final reconnu (`candidatsDeCouleur`, `tokensDeTailleDuLayer`).
4. L'écriture refuse toute correction hors UCM (`ecrireLeLot` de `src/ecriture/liaisons.ts`).

Le fichier du client range ses tokens de composant en `<dossier>/<composant>/<valeurs de variant>/<rôle>` pour les couleurs, et colle la taille au dernier mot pour les longueurs. D'autres design systems rangent autrement. Une règle qui lirait ces mots ne vaudrait que pour ce fichier.

## Décisions du mainteneur

- D1. La première version relie toutes les variables, couleurs et tailles, de toutes les variantes d'un composant dont les tokens existent déjà.
- D2. Le moteur actuel fait le travail : pas de nouvelle fonction, des changements d'interface mineurs.
- D3. La structure libre vaut pour tout design system hors UCM, jamais pour la forme d'un seul fichier.
- D4. Les tokens du composant se trouvent par son nom, les valeurs de variant par leurs segments, et le token par l'égalité de valeur. Aucun mot du nom n'est interprété.
- D5. La détection des collections s'affiche, et la Configuration permet au designer de la corriger. Le rôle de chaque collection attend la phase 2.
- D6. Les tests utilisent trois formes de noms inventées. Le fichier du client sert seulement à la recette.

Plan : [PLAN-ARCHITECT-EN-STRUCTURE-LIBRE.md](./PLAN-ARCHITECT-EN-STRUCTURE-LIBRE.md).

## Questions au mainteneur

Aucune ouverte.
