# Plan de P33 : Exporter sans contrôles

Ce plan suit la piste P33 de `docs/notes/Recherches/Evolutions globales/pistes.json` et les décisions de la [recherche](./RECHERCHE-EXPORTER-SANS-CONTROLES.md). P33 n'a pas eu de lot propre : la case 4.3 du [plan de P23](../Plugin%20Exporter/PLAN-MODE-TOKENS.md) l'a livrée. Ce plan existe pour que la piste s'archive seule, à la demande du mainteneur du 9 décembre.

## Étape 1. Livraison

- [x] 1.1 (3452b5b8) Constats montrés par le mode Composant de l'Exporter, décision 3 de la recherche. Le mode Composant ne montre que les constats du tableau « Constats à garder dans l'Exporter ». Les pertes du contrat et les constats sur le dessin restent dans `meta.diagnostics` du contrat et dans le corps de la demande de fusion. Livré par la case 4.3 du plan de P23.
