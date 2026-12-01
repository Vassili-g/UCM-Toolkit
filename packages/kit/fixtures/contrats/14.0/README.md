# Corpus 14.0 figé, le jeu N-1

Ces deux contrats sont un **instantané assumé**, et c'est la seule chose qui
les rend utiles.

## Pourquoi ils existent

Le moteur écrit la 15.0 depuis le lot 5.9 du plan de P22, et la fenêtre de
lecture porte la 14.0 et la 15.0
([COMPATIBILITE.md](../../../../../docs/format/COMPATIBILITE.md)). Le moteur ne
fabrique plus la 14.0 : elle n'est observable qu'à partir de contrats que plus
rien ne sait produire. Ce corpus les a figés avant le passage.
`tests/fenetre-de-lecture.test.mjs` les passe par tous les lecteurs, et
`tests/refus-enregistres.test.mjs` mesure sur eux les contrôles qu'un élagage
des validateurs ne doit pas emporter.

## Ce qu'ils ne sont pas

Ils ne testent pas le moteur. Les [invariants des tests du moteur](../../../../plugin-exporter/invariants/tests-du-moteur.md)
interdisent qu'un contrat commité serve à ça : un instantané ne bouge qu'au réexport, si bien qu'une régression du moteur
ne s'y verrait jamais. Seuls les **lecteurs** les lisent.

Ils ne sont pas non plus une source à rafraîchir. **Un réexport les rendrait
inutiles** : ils cesseraient d'être N-1. `tests/fenetre-de-lecture.test.mjs` les lit depuis le lot 5.9
de [PLAN-P22.md](../../../../../docs/notes/Recherches/Pièces%20internes/PLAN-P22.md).

## Provenance

Le Playground est encore en 13.0 : ces contrats n'en viennent pas. Le moteur
14.0 de ce dépôt les a produits, le 2026-11-28, en rejouant l'export sur deux
captures du plugin Architect prises le 2026-11-25 dans le fichier de test
« UCM Tests - Composants ». Les captures restent hors du dépôt (`_local/recettes/`).

- Moteur : commit `cf9dc9a5` de `main`, kit `@ucm-kit/core` 0.18.8, `contractVersion` 14.0.
- Rejeu : le chargeur de capture d'Architect (`doubleDepuisCapture`) et `analyserLeComposant`, qui appelle l'export du contrat.
- Lecteurs : chaque contrat passe `champsInvalidesDuContrat`, `vueExacteDuVariant`, `validerGrapheDesContrats` et `validerAdressesDEchantillons` sans refus, comme `tests/fenetre-de-lecture.test.mjs` le demande. `tests/refus-enregistres.test.mjs` les mesure avec les autres jeux figés.
- `Button` pose `.Ring` et `Icon` : le graphe se lit sans le contrat d'`Icon`, qui n'est donc pas dans le corpus.
- `Alert` sort avec un avertissement d'export : la règle `@prop « severity »` ne trouve pas de propriété de variante de ce nom dans la capture. Le contrat est valide.

| Contrat | Capture | Date de capture |
|---|---|---|
| `Alert.contract.json` | `alert-2026-11-25.json` | 2026-11-25 |
| `Button.contract.json` | `button-2026-11-25.json` | 2026-11-25 |

Les fichiers sont écrits en LF, comme le moteur les sérialise
(`packages/plugin-socle/src/composant/contract/serializeJson.ts`).

Empreintes SHA-256, pour constater qu'ils n'ont pas été retouchés (`sha256sum
*.contract.json`) :

```text
51951ba4c4a6ce939a888a0d773ca52bd6f24146ec42e2eedfa0971b658c61bc  Alert.contract.json
b438dfbe451e94fd4226b416388d8d79f7f1cca6dda3022612bd24a1b07ca96a  Button.contract.json
```

## Cycle de vie

Ce dossier vit tant que la fenêtre de lecture inclut la 14.0. Il disparaît quand
elle se referme au-dessus, au même moment que le code de compatibilité qu'il
couvre, jamais avant.
