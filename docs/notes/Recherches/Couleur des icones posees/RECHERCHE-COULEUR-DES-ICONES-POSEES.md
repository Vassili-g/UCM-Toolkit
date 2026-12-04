# Couleur des icones posees

Piste P38. Architect signale une icône posée dans un composant qui garde la couleur d'aperçu du maître d'Icon.

## 1. Le problème

La règle Q-M du mainteneur ([PLAN-P31.md](../Construction%20des%20composants/PLAN-P31.md), section « Lot A ») veut qu'une pièce neutre, comme Icon, reçoive sa couleur en surcharge dans l'instance que le composant hôte pose. Le maître d'Icon doit pourtant avoir une couleur, pour que le designer voie l'icône dans Figma. Cette couleur est un aperçu : chaque hôte la remplace par un de ses tokens, par exemple `button/color/primary/solid/foreground`.

Un hôte qui oublie la surcharge passe aujourd'hui tous les contrôles. C88 juge seulement les peintures que l'hôte a changées : `peinturesDeLInstance` (`packages/plugin-architect/src/peinturesDesInstances.ts`) écarte une peinture identique à celle du maître placé. Le contrat de l'hôte ne publie rien à ce slot (FORMAT.md, section « Pièces internes (15.0) »), et le développeur code une icône grise dans le Button.

## 2. Décisions du mainteneur

| Question | Décision |
|---|---|
| Nom du token d'aperçu | `Icon/Color/icon`, au lieu de `Icon/Color/inherit`. La forme `components:color` du référentiel finit par un rôle (`packages/kit/src/referentiel/architecture.ts`), et `inherit` n'en est pas un. Le mainteneur renomme la variable dans Figma. |
| Porteur de la règle | Le kit. Le designer ne pose aucune marque : une marque dans la description de la variable a été refusée, parce qu'elle dépend de la mémoire du designer. |
| Contrat autonome d'Icon | Le gris reste une vraie couleur de repli (choix A). Le format ne change pas, et la décision de la réponse 2 de [FORME-CONTRAT-15.md](../Pièces%20internes/FORME-CONTRAT-15.md) tient : aucun champ dans Icon. Le développeur reste libre de coder `currentColor`. |

## 3. Pistes écartées

La critique de Codex (`_local/token-apercu/codex/CRITIQUE.md`, hors du dépôt) a écarté `inherit` sous deux formes.

- `inherit` en palette (`icon/color/inherit/icon`). La Préparation ferait d'un terme de `palettes-composant` une cible de thème (`packages/kit/src/controles/preparation.ts`, `termeReconnu(REGISTRE_PALETTES_COMPOSANT, …)`). Un axe `Style=Inherit` donnerait deux meilleures lectures, que la grammaire refuse (`packages/kit/src/referentiel/grammaire.ts`).
- `inherit` en rôle. Un rôle dit ce qui est peint, pas d'où vient la couleur. L'Exporter publierait `inherit` comme rôle de peinture (FORMAT.md, ligne du rôle d'une dépendance), et l'appariement des contrastes ne saurait pas quoi en faire.

Codex recommandait ensuite une marque `@ucm-override-required` dans la description de la variable. Le mainteneur l'a refusée (section 2).

## 4. Mécanisme retenu

Le kit reconnaît déjà une icône par une seule définition, `estUneIconeCertaine` (`packages/kit/src/referentiel/layers.ts`). Elle exclut le composant qui n'est qu'un dessin, donc un logo ou une pointe de Tooltip (D1). La règle Q-M s'écrit donc sans marque : une icône certaine posée dans un hôte prend un token de cet hôte.

1. Le relevé d'Architect compare déjà chaque calque d'une instance de pièce ou de dépendance à son calque dans le maître placé, et lit les deux peintures. Pour une instance que le kit reconnaît comme icône certaine, il garde aussi les peintures inchangées, marquées comme telles. Aucune lecture de Figma ne s'ajoute : le budget de 500 paires par instance et de 10 000 par relevé compte des paires déjà lues.
2. Le kit juge une peinture inchangée d'icône. Liée à un token de l'hôte, elle ne reçoit rien. Liée hors des tokens de l'hôte, ou en dur, elle reçoit un nouveau constat C92. C88 garde les peintures changées ; les deux constats restent distincts, parce qu'un oubli et un changement incorrect ne disent pas le même fait.
3. Le maître d'Icon analysé seul ne reçoit rien. Son glyphe est repeint par `Icon/Color/icon`, un token d'Icon, donc de l'hôte.

Décisions prises pour le plan, sans attendre le mainteneur :

- C92 est de type `corriger`, dans la famille de constats `liaisons`, comme C88. Il ne bloque pas l'export : les constats d'Architect ne bloquent rien.
- C92 n'existe que dans un fichier UCM au dossier désigné, comme C88 (F17).
- Architect ne propose aucune correction automatique. Plusieurs tokens de l'hôte peuvent convenir (`foreground`, `icon`), et la règle « aucune supposition de mapping » interdit d'en choisir un.
- La règle vise les icônes seules. Les autres pièces neutres (chargement, coche d'une Checkbox) ne sont pas encore reconnues par le kit. Une seconde définition s'ajoutera à `layers.ts` quand la library v3 en aura une.

## 5. Risques

- Une icône voulue de couleur fixe, que le kit prend pour une icône certaine, recevrait C92. Le designer l'ignore par le panneau des ignorés.
- Une capture ancienne n'a pas les peintures inchangées. Elle rend un relevé sans C92, et aucun faux constat.
- Une pièce interne analysée seule (`.sizeWrapperButton`) est l'hôte de son instance d'Icon. Son glyphe garde `Icon/Color/icon`, puisque c'est l'hôte extérieur qui le recolore, et C92 sort à tort. C87 juge déjà ces couleurs depuis l'hôte (`verdictDeLaCouleur`). La piste de la session « ucm-toolkit-d2 » porte la règle « pièce interne analysée seule : C85 seul », avec une garde en tête de C49, C66, C67, C88, C92 et C89 à C91, et un test par code. P38 ne change pas C92 de son côté.

## Questions au mainteneur

Aucune question ouverte. Les décisions de la section 4 sont reportées ici pour relecture.
