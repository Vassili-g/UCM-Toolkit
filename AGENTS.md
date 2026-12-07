# Guide agent

Monorepo UCM : trois plugins Figma (exporteur de contrats et de tokens DTCG, Palettes, UCM Architect), le kit `@ucm-kit/core`, la CLI `@ucm-kit/cli`, l'adaptateur `@ucm-kit/adapter-typescript`, le moteur de couleur `ucm-couleur` et le socle des plugins.

Ce guide dit **ce que le produit garantit** et où le lire. [CONTRIBUTING.md](./CONTRIBUTING.md) dit **comment travailler**.

## Écrire

Ces règles valent pour tout texte : réponse, rapport d'agent, document, commentaire, plan, maquette, message au designer.

- Une phrase qui n'apporte aucun fait se supprime. Elle ne se reformule pas.
- Une phrase porte un fait, avec un sujet, un verbe et un complément. Un second fait prend une seconde phrase.
- Commencer par la réponse ou le résultat. Ajouter le contexte seulement s'il change ce que le lecteur fait.
- Nommer l'acteur et l'objet : « le hook relit le fichier », « le designer déplace le curseur ».
- Prendre le mot courant : « pour », « donc », « il faut ». Garder le même terme du dépôt d'un bout à l'autre.
- Donner le chiffre, le chemin ou le nom plutôt qu'un adjectif : « 3 tests échouent dans `palette.test.ts` ».
- Écrire une action attendue à l'impératif, avec son objet.
- Écrire un raisonnement en phrases. Réserver la liste aux éléments de même nature, et le gras à un mot par section au plus.
- Ponctuer avec le point, la virgule et la parenthèse. Réserver les deux-points à l'annonce d'une liste ou d'une citation.
- Un rapport ou une réponse dit ce qui est fait, ce qui reste et ce qui bloque, avec les chemins en entier.
- S'arrêter quand l'information est donnée, sans résumé final ni offre de suite.

Exemples tirés des corrections du mainteneur :

- « Une instruction en mémoire est du contexte, que le défaut verbeux d'un modèle recouvre ; un hook est de la configuration, et il s'exécute. » devient « Un hook sera exécuté à chaque écriture plutôt que d'utiliser une consigne en mémoire. »
- « Bonne nouvelle : tout passe ! Concrètement, trois points à retenir… » devient « Les 412 tests passent. Deux questions restent ouvertes. »

## Une seule source

Chaque élément du code, des styles et des textes a un seul propriétaire. Avant d'écrire, chercher par `rg` dans `packages/kit/src/`, `packages/plugin-socle/src/`, puis le paquet touché : ce qui existe s'importe ou s'étend chez son propriétaire. Un rapport d'agent nomme ce qu'il a réutilisé, et chaque copie gardée avec sa raison. Détail : [CONTRIBUTING.md](./CONTRIBUTING.md#une-seule-source).

## Avant de modifier

1. `npm run agents:lire -- <chemins touchés>` : les fichiers à lire, et seulement eux.
2. [CONCEPT.md](./CONCEPT.md) : responsabilités du modèle.
3. Forme publiée : [FORMAT.md](./docs/format/FORMAT.md) ; lecture de Figma par l'exporteur : [SPEC.md](./packages/plugin-exporter/SPEC.md) ; ce que les versions précédentes publiaient : [CHANGELOG-FORMAT.md](./docs/format/CHANGELOG-FORMAT.md), dès qu'une tâche touche à la compatibilité.
4. [CONTRIBUTING.md](./CONTRIBUTING.md) : règles de code et de test ; [Travailler avec des agents](./CONTRIBUTING.md#travailler-avec-des-agents) : `git status`, lots, vérifications.
5. `packages/kit/src/format/types.ts` et les tests voisins : forme concrète.
6. Un module consommateur du kit (linter, stories, rendu) : [MODULES.md](./docs/guides/MODULES.md), seule porte `@ucm-kit/core/modules`.

Skills, dans `.agents/skills/`, à charger :

| Avant de… | Skill |
|---|---|
| relire un document, un plan, une maquette ou un rapport long | [`relire-le-style`](./.agents/skills/relire-le-style/SKILL.md) |
| écrire dans un fichier d'agent (ce guide, invariants, cartes, `CLAUDE.md`, définitions d'agents, skills) | [`rediger-pour-agents`](./.agents/skills/rediger-pour-agents/SKILL.md) |
| créer ou modifier un message destiné au designer | [`rediger-diagnostics-ucm`](./.agents/skills/rediger-diagnostics-ucm/SKILL.md) |
| reconstruire à froid un composant depuis son contrat (geste de recette du repository consommateur) | [`consommer-contrat`](./.agents/skills/consommer-contrat/SKILL.md) ; rangée ici, car le repository de recette ne doit rien apprendre du produit |
| publier `@ucm-kit/core`, `@ucm-kit/cli` ou `@ucm-kit/adapter-typescript` | [`publier-paquets`](./.agents/skills/publier-paquets/SKILL.md) |
| écrire un prompt pour Codex | [`rediger-prompt-codex`](./.agents/skills/rediger-prompt-codex/SKILL.md) |
| écrire le guide d'un composant à créer, d'après les design systems du marché | [`guide-composant`](./.agents/skills/guide-composant/SKILL.md) |
| ajouter ou retirer une entrée des listes du contrôle du code | [`regler-le-linter`](./.agents/skills/regler-le-linter/SKILL.md) |
| archiver le sujet d'une piste livrée | [`archiver-un-sujet`](./.agents/skills/archiver-un-sujet/SKILL.md) |

Un commentaire se justifie seulement par un fait absent du code : décision, précondition, conséquence, limite. [CONTRIBUTING.md](./CONTRIBUTING.md#rédiger-un-document) énumère les contrôles automatiques du style.

Interface d'un plugin : [CONTRIBUTING.md](./CONTRIBUTING.md#interface-du-plugin) d'abord, autorité sur la hiérarchie de l'information et la relecture ; la galerie des états montre chaque écran hors de Figma.

Maturité du MVP : [VALIDATIONS-MVP.md](./VALIDATIONS-MVP.md). Priorités : Roadmap de l'inventaire. Idées non décidées : [PISTES-EVOLUTION.md](./docs/notes/Recherches/Evolutions%20globales/PISTES-EVOLUTION.md).

Vue générée pour le mainteneur : [INVENTAIRE-UCM.html](./INVENTAIRE-UCM.html). Un agent lit ses sources, pas la page.

## Routage

`.agents/domiciles.json` donne à chaque fichier de `packages/*/src/` un seul domicile : le motif le plus long l'emporte, à égalité le dernier. `npm run agents:domicile -- <chemin>` le rend. Chaque paquet a un guide, qui liste ses invariants, et une carte :

| Paquet | Guide | Carte |
|---|---|---|
| `plugin-exporter` | [AGENTS.md](./packages/plugin-exporter/AGENTS.md) | [CARTE.md](./packages/plugin-exporter/CARTE.md) |
| `kit` | [AGENTS.md](./packages/kit/AGENTS.md) | [CARTE.md](./packages/kit/CARTE.md) |
| `cli` | [AGENTS.md](./packages/cli/AGENTS.md) | [CARTE.md](./packages/cli/CARTE.md) |
| `adapter-typescript` | [AGENTS.md](./packages/adapter-typescript/AGENTS.md) | [CARTE.md](./packages/adapter-typescript/CARTE.md) |
| `couleur` | [AGENTS.md](./packages/couleur/AGENTS.md) | [CARTE.md](./packages/couleur/CARTE.md) |
| `hub`, hors du workspace | [AGENTS.md](./packages/hub/AGENTS.md) | [CARTE.md](./packages/hub/CARTE.md) |
| `plugin-socle` | [AGENTS.md](./packages/plugin-socle/AGENTS.md) | [CARTE.md](./packages/plugin-socle/CARTE.md) |
| `plugin-palettes` | [AGENTS.md](./packages/plugin-palettes/AGENTS.md) | [CARTE.md](./packages/plugin-palettes/CARTE.md) |
| `plugin-architect` | [AGENTS.md](./packages/plugin-architect/AGENTS.md) | [CARTE.md](./packages/plugin-architect/CARTE.md) |
| reste du dépôt | ce guide | [CARTE.md](./CARTE.md) |

Codex lancé à la racine ne charge pas le guide d'un paquet : lire celui que la table désigne.

## Où écrire

Parcourir dans l'ordre, jusqu'à la première ligne qui convient.

| Information | Domicile |
|---|---|
| Forme d'un champ publié, sens de son absence | `docs/format/FORMAT.md` |
| Ce que l'exporteur lit dans Figma | `packages/plugin-exporter/SPEC.md` |
| Pourquoi d'un calcul ou d'un comportement de Palettes | [spec de Palettes](./docs/notes/Recherches/Plugin%20Palettes/1%20Recherche%20initiale/RECHERCHE-PLUGIN-PALETTES.md) |
| Pourquoi d'une lecture d'Architect | `packages/plugin-architect/SPEC.md` |
| Règle tenue par le code : règle, borne, autorité, test | le fichier que rend `npm run agents:domicile -- <fichier autorité>` |
| Rôle d'un fichier source | son commentaire d'en-tête, et la ligne de la carte du paquet |
| Définition UCM : crans, modes, rôles, conventions | `packages/kit/src/referentiel/`, en code ([règle](./packages/kit/invariants/referentiel.md)) |
| Règle de travail : code, test, message, rédaction | `CONTRIBUTING.md` |
| Procédure qu'un agent exécute | une skill existante de `.agents/skills/` |
| Maturité du MVP, validation restante | `VALIDATIONS-MVP.md` |
| Piste, prio et décision de la Roadmap | `pistes.json` et `decisions.json` de `docs/notes/Recherches/Evolutions globales/` ; état et marques dans les cases du plan |
| Recherche, plan, décision à prendre | le dossier existant de `docs/notes/Recherches/` qui traite le sujet |
| Aucune ligne ne convient | ne rien écrire ; rendre la question |

Un agent crée un dossier de recherche par `npm run sujet`. Une skill, une définition d'agent, une archive ou un document hors des motifs du registre demande l'accord du mainteneur, qui l'inscrit dans `.agents/domiciles.json` ou `.agents/documents-fermes.json`. `tests/registreDesDocuments.test.ts` refuse un Markdown hors registre.

## Vérification

```sh
npm test
npm run typecheck
npm run build
```

- Un plugin résout `@ucm-kit/core/*` vers `packages/kit/dist`. Son `build` compare une empreinte des sources du kit à `packages/kit/dist/.empreinte` et, kit périmé, s'arrête avec la commande à lancer. Trois commandes racine construisent le kit, puis le paquet nommé ; un nom inconnu sort en erreur avec les noms admis :

```sh
npm run build:plugin -- palettes      # palettes, architect, exporter
npm run galerie:plugin -- palettes    # les mêmes trois plugins
npm run test:paquet -- socle          # les trois plugins, socle, couleur, cli, adapter
```

- Chaque paquet a son `scripts/run-tests.cjs` (`build/run-tests.cjs` dans le socle), qui découvre `tests/*.test.ts` et `tests/*.test.mjs` de son dossier. Tout bug corrigé reçoit un test de régression.
- `npm run cascade` charge la feuille des tokens dans Chromium, Firefox et WebKit, hors de `npm test`. Moteurs : `npx playwright install chromium firefox webkit` ; le job `cascade` de `ci.yml` le lance.
- `packages/kit/src/format/types.ts` changé : lancer `npm run schema`, qui en dérive le schéma commité ; `packages/kit/tests/schema.test.ts` refuse un schéma périmé.
- `npm run vues` reconstruit le kit si son empreinte a changé, régénère la planche du moteur, les données de la vue illustrée et l'inventaire, et écrit seulement ce qui change. Une page périmée fait échouer son test de fraîcheur (« La vue n'est plus à jour »).
- `npm run agents:diff` : domiciles et documents liés à relire, vérifications à lancer, documents qui citent un chemin supprimé ou renommé.

### La frontière de recette

- **Tout ce qui précède se prouve ici, hors de Figma et des forges.** `npm test` couvre le moteur sur ses sorties, les lecteurs sur des contrats fabriqués, le CLI et l'adaptateur sur des fixtures, `packages/cli/tests/` `recette.test.mjs` sur des repositories temporaires (cas nominal sans `package.json`). Aucun test n'ouvre un clone voisin.
- **Figma, une forge et une vraie demande de fusion se rejouent ailleurs** : [UCM-Playground](https://github.com/Vassili-g/UCM-Playground) pour GitHub, le projet GitLab de recette pour GitLab. UCM-Playground, application React sans script UCM, ne porte du produit que les huit fichiers qu'`ucm init` écrit et les lignes qu'il demande, dont `@ucm-kit/cli` en `devDependencies`. Un contrôle qui manque là-bas se referme ici, jamais par un script rendu au consommateur. [docs/guides/RECETTE.md](./docs/guides/RECETTE.md) : marche à suivre, critères de fin, publication qui suit.
- **Aucun contrôle ne réclame la recette ; `publish.yml` ne la cite pas.** `npm test`, l'épreuve du registre et le contrôle des pins servis gardent le numéro publié. La rejouer est une décision du mainteneur.

## Limites d'environnement

- L'agent n'exécute pas l'export dans Figma ; une validation runtime demande un réexport utilisateur.
- Le réseau du plugin est limité à `https://api.github.com` et `https://gitlab.com`.
- La configuration du dépôt est facultative ; toute erreur conserve un téléchargement local.
- Le plugin ouvre une demande de fusion par artefact et ne fusionne jamais automatiquement.

Avant de terminer une modification : `npm run agents:diff`, relire les documents listés, retirer toute description devenue fausse ou dupliquée.
