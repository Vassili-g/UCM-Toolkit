# Styles liés à des variables périmées

Un composant validé par UCM Architect peut rester bloqué dans UCM Exporter, car ses styles de texte citent des variables que le dépôt ne publie plus sous ce nom. Architect doit voir cette liaison et la reprendre. Le plan : [PLAN-STYLES-LIES-A-DES-VARIABLES-PERIMEES.md](https://github.com/Vassili-g/UCM-Toolkit/blob/fde24a8b/docs/notes/Recherches/Styles%20li%C3%A9s%20%C3%A0%20des%20variables%20p%C3%A9rim%C3%A9es/PLAN-STYLES-LIES-A-DES-VARIABLES-PERIMEES.md).

## Le cas

Le mainteneur publie les tokens sur UCM-Playground, puis analyse Button dans l'Exporter. La publication est bloquée : le composant cite `typography.label.large.fontsize`, `fontweight`, `letterspacing` et `lineheight`, absents des tokens du dépôt. Architect valide pourtant Button.

- Le `tokens.json` de septembre (format 2) nommait ces tokens `fontsize`, `lineheight`, `fontweight` et `letterspacing`.
- Celui du 16 décembre (format 4) les nomme `font-size`, `line-height`, `font-weight` et `letter-spacing`. Les variables locales ont été renommées selon la décision T13 de la nomenclature, que `PROPRIETES_DE_TEXTE` porte dans `packages/kit/src/referentiel/architecture.ts`.
- Aucun des 1484 tokens publiés ne s'appelle `fontsize`. Les styles de texte de Button sont locaux au fichier (Q1), et liés à des variables hors des collections exportées, probablement celles d'une ancienne library.

## Ce que lisent les plugins

- L'Exporter tire la référence d'un champ de style de la variable que ce champ lie (`style.boundVariables`, dans `packages/plugin-socle/src/composant/contract/extractVariantTypography.ts`). Le chemin vient de `joinTokenPath`, la même fonction que pour `tokens.json`. Les deux écritures ne divergent donc que si la variable liée diffère.
- Architect lit les styles locaux de texte et d'ombre dans `packages/plugin-architect/src/lectureDesStyles.ts`. Il garde seulement la liste des champs liés (`liees`), pour C95, qui juge les champs écrits en dur. Il ne lit pas quelle variable chaque champ lie.
- Le registre des propriétés de texte tolère `fontsize` pour `font-size`. Un nom de variable à l'ancienne passe donc la nomenclature.
- C86 (`packages/kit/src/controles/ancienneLibrary.ts`) traite déjà le même écart pour un calque. Un calque lié à une variable d'une library désactivée reçoit la seule variable active de même nom lu par `nomSansCasseNiFamille`, qui applique la casse et les formes tolérées du vocabulaire. Aucun contrôle ne fait ce travail pour un style.
- L'écriture d'une liaison existe pour un calque (`packages/plugin-architect/src/ecriture/liaisons.ts`). Figma offre `setBoundVariable` sur un style de texte et `setBoundVariableForEffect` sur l'effet d'un style d'ombre.

## La réponse retenue

Un nouveau constat C96, rangé avec C95 dans `packages/kit/src/controles/styles.ts`. Comme C95, il juge tous les styles locaux du fichier dans le mode Tokens d'Architect, catégories Textes et Ombres, qu'un composant les utilise ou non (Q3). Un champ de style local qui lie une variable distante, ou une variable absente des collections locales, reçoit une correction quand une seule variable locale remplit trois conditions.

- Le nom de sa collection, lu par `nomSansCasseNiFamille`, égale celui de la variable liée.
- Son nom, lu de la même façon, égale celui de la variable liée.
- Son type est celui que le champ reçoit.

La correction est cochée quand les deux variables valent la même chose dans le mode par défaut. Sinon, elle arrive décochée, avec les deux valeurs. Sans candidat, ou avec deux candidats, le constat reste sans correction et nomme la variable liée.

Seuls les styles locaux sont jugés : Figma ne rend que ceux-là (`getLocalTextStylesAsync`), et ceux de Button le sont (Q1).

L'Exporter garde son blocage. Son message nomme le style qui cite la variable absente et renvoie à Architect, au lieu de demander de publier les tokens.

## Questions au mainteneur

| Question | Recommandation | Statut |
|---|---|---|
| Q1. Le style `label/large` de Button est-il local au fichier, ou vient-il d'une library ? | Le vérifier avant 1.1. | Décidé : local. |
| Q2. Une correction dont les deux variables diffèrent de valeur arrive-t-elle décochée ? | Oui, comme les corrections de couleur visibles. | Décidé : oui. |
| Q3. C96 juge-t-il tous les styles locaux, ou seulement ceux du composant analysé ? | La même portée que C95. | Décidé : tous les styles locaux, dans le mode Tokens d'Architect, catégories Textes et Ombres. Ni nouvel onglet, ni jugement composant par composant, qui laisserait faux les styles inutilisés. |
| Q4. Les valeurs d'une carte de correction restent-elles en colonnes à toutes les largeurs, au lieu de passer en pile ? | Une maquette de 17 cartes réelles (5bd7debc, retirée ensuite). | Décidé : non, la pile reste. En pile, l'en-tête suit les lignes (306bba09). |
