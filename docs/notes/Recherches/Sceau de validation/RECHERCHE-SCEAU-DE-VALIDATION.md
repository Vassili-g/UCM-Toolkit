# Sceau de validation

P34 fait poser par UCM Architect un sceau daté sur un composant qui passe tous ses contrôles. UCM Exporter relit le sceau avant de publier et refuse un composant dont l'empreinte a changé depuis la validation. Le sceau remplace, dans le pied du mode Composant de P23 (case 4.4 de [PLAN-MODE-TOKENS.md](../Plugin%20Exporter/PLAN-MODE-TOKENS.md)), les contrôles que P33 retire de l'Exporter (case 4.3).

## Questions de recherche

1. Que couvre l'empreinte : variantes, calques, liaisons, propriétés, descriptions ? Une retouche sans effet sur le contrat, comme déplacer le composant sur la page, doit-elle invalider le sceau ?
2. Le sceau d'un composant de library survit-il à la publication et à l'import dans un autre fichier ?

## Décisions déjà prises

Elles viennent de la [recherche de P33](../Exporter%20sans%20controles/RECHERCHE-EXPORTER-SANS-CONTROLES.md#décisions-du-mainteneur).

- Le sceau ne se pose pas tant qu'un point « à vérifier » reste ouvert. Le designer écarte un tel point avec Ignorer, et le sceau se pose ensuite.
- Un point ignoré reste dans `meta.diagnostics` du contrat.
- Dans un fichier agnostique, l'Exporter n'exige pas de sceau et ne bloque rien.
- L'Exporter lit le sceau et n'écrit rien dans le document.

## Questions au mainteneur
