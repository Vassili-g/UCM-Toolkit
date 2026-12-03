---
name: rediger-prompt-codex
description: "Écrire le prompt d'une tâche confiée à Codex (lot, chasse aux défauts, relecture, rédaction) avec la méthode du dépôt, le journal tenu au fil de l'eau, les interdits et les règles d'économie de quota. Charger dès que le mainteneur demande un prompt pour Codex, ou avant de confier un lot à Codex."
---

# Rédiger un prompt pour Codex

Codex ne voit ni la conversation ni les comptes rendus des agents. Le prompt contient tout, et les hooks de Claude Code ne le protègent pas : chaque interdit s'écrit en clair.

## 1. Deux modes

| Mode | Quand | Qui orchestre |
|---|---|---|
| Lot confié par Claude (défaut) | Claude travaille dans la même journée | Claude : il écrit le prompt d'un lot, lance Codex, relit, vérifie et commite |
| Session autonome | Claude n'est pas disponible, à la demande du mainteneur | Codex, selon la section 6 |

Le quota de Codex s'épuise plus vite que celui de Claude. Mesure du 1er décembre : 100 M de jetons d'entrée pour une heure de travail, dont 98 % rejoués depuis le cache, et deux orchestrateurs pour un tiers du coût. Ce que coûte un appel d'outil croît avec le contexte déjà accumulé : chaque règle de la section 3 vise un contexte court.

## 2. Lot confié par Claude

- Un prompt par lot, dans `_local/<sujet>/codex/PROMPT-<lot>.md`, ignoré par Git. Un lot de taille d'une case du plan ; un lot de deux paquets reste admis.
- Claude lance une session `codex exec` neuve par lot : outil MCP `codex_send` (TeamClaude), sans `thread_id`, `cwd` = racine du dépôt. Le mainteneur a accordé l'accès complet (`sandbox: danger-full-access`) pour que Codex lance ses tests. Modèle `gpt-6.1-sol`, effort `medium` ; `high` seulement pour un lot que Claude juge à plusieurs lecteurs d'une règle. Jamais le mode Fast.
- Avant de lancer : `codex_get_quotas`. Fenêtre de 5 h sous 30 % ou semaine sous 5 % : aucun lot nouveau, sauf si la fenêtre de 5 h se remet à zéro dans moins de 30 minutes (`resets_at`) et que la semaine garde 5 % ou plus : le reste de la fenêtre serait perdu, donc le lancer. Semaine épuisée : une remise gratuite (`codex_use_reset`), seulement à cette condition.
- Codex ne commite pas. Il rend la liste des chemins du lot et le message de commit ; Claude relit le diff, fait lancer la vérification complète par un `verificateur`, commite par ces chemins et coche la case.
- Claude suit le lot par `codex_job_status` et `codex_read_thread`, et inscrit au journal du sujet le coût du lot (jetons d'entrée, en cache, de sortie, rendus par `codex_job_status`).
- Une question en cours de lot passe par `_local/<sujet>/codex/QUESTIONS.txt` et `REPONSES.txt` (Codex écrit le premier, relit le second après chaque étape, n'écrit jamais dans le second).
- Ce qui revient à Codex en priorité : rédaction (textes destinés au designer, documents), lots isolés aux tests clairs, chasse aux défauts d'un paquet. Ce qui reste à Claude : lots qui touchent plusieurs lecteurs d'une même règle, décisions de conception, relecture d'ensemble.

## 3. Économie de contexte, dans chaque prompt

Recopier ces règles telles quelles dans le prompt :

- Lis seulement les fichiers et les sections que ce prompt nomme, et la liste que rend `npm run agents:lire -- <chemins>`. Une section se lit par ses lignes (`rg -n` puis lecture ciblée), jamais un document entier de plus de 300 lignes.
- Une commande dont la sortie dépasse 50 lignes écrit dans un fichier de `_local/` ; lis seulement son bilan (`# pass`, `# fail`, titres des rouges) par `rg` ou les 30 dernières lignes.
- Lance les tests du paquet touché, et la vérification complète une seule fois, à la fin.
- Aucun sous-agent, sauf une commande longue confiée à `gpt-6-luna` effort `high`, lancée avec `fork_turns: "none"` et la commande exacte en consigne.
- Ne relis pas un fichier que tu viens d'écrire ; relis seulement la portion qu'une commande signale.

## 4. Sections d'un prompt de lot, dans cet ordre

1. **But.** Le lot en deux phrases, et ce qui le termine.
2. **À lire.** La case du plan par son chemin, les sections exactes de la spec ou de la forme, la sortie de `npm run agents:lire` déjà lancée par Claude, le guide du paquet touché (`packages/<paquet>/AGENTS.md`, sa `CARTE.md`, ses `invariants/`) : Codex lancé à la racine ne les charge pas seul. `AGENTS.md` racine, bloc « Écrire » et « Vérification » seulement.
3. **Ce qui existe.** Les commits dont le lot dépend, avec leur hash, et les fonctions à réemployer.
4. **Tests d'abord.** Les cas et leurs attendus, écrits par Claude ; le nombre de rouges avant le code est exigé.
5. **Règles** : section 5, plus les fichiers que d'autres sessions tiennent pendant le lot.
6. **Économie de contexte** : section 3, recopiée.
7. **Vérifications** : les commandes exactes.
8. **Journal** : `_local/<sujet>/codex/JOURNAL-<lot>.txt`, tenu après chaque étape (fichiers avant modification, rouges, commandes et résultats, reste, blocage).
9. **Rapport** : chemins du lot, message de commit proposé, rouges avant et après, vérifications, textes à valider, questions.

## 5. Méthode et interdits, dans chaque prompt

1. Avant de modifier un fichier : `npm run agents:lire -- <chemins>`, puis lire les fichiers listés.
2. Un défaut se reproduit d'abord par un test qui échoue, dans le paquet du code, nommé d'après le cas. Puis la correction, au plus près de la règle, avec une seule source : une règle recopiée devient un appel à son propriétaire. Un défaut non reproduit reste un doute, sans correction.
3. Tests du paquet touché : `npm run test --workspace @ucm-kit/core` (kit), `npm run test:paquet -- <nom>` (`cli`, `adapter`, `socle`, `couleur`, `palettes`, `architect`, `exporter`), `node scripts/run-tests.cjs` (racine). Puis `npm run typecheck`. Les tests de la CLI demandent `C:/Program Files/Git/bin` dans le `PATH` du seul processus qui les lance.
4. Avant de rendre : `npm run agents:diff`, mise à jour de chaque document qu'il désigne dont une phrase est devenue fausse, `node scripts/controle-style.mjs <fichier>` sur un document modifié.
5. Une décision de produit (ce que voit le designer, une règle de blocage, la prise `@ucm-kit/core/modules`) devient une question, avec une recommandation.
6. Un lot qui change le contenu publiable du kit monte le chiffre du bas de sa version, avec l'entrée de `packages/kit/CHANGELOG.md`, les pins de la CLI et de l'adaptateur, `package-lock.json`, les pins des README et la provenance par `node docs/references/design-systems/_outils/ucm.mjs`.

Interdits :

- Jamais `npm run test:ui` ni `npm run galerie:captures` : la clé `interdits` de `.agents/domiciles.json` les réserve au mainteneur.
- Rien dans `.claude/`, `CLAUDE.md`, ni dans un dépôt voisin (UCM-Playground, fundshop-react-components, PLATFORM-Core) sans demande du mainteneur écrite dans le prompt.
- Aucune donnée d'un fichier client, ni son nom, dans un fichier suivi : le dépôt est public. Les captures de `_local/` en sortent seulement des chiffres ; les tests emploient des noms inventés.
- Aucune publication : la publication suit `publier-paquets`.
- Jamais `git add`, `git commit`, `git push`, `git stash`, `git checkout -- <fichier>` ni `git restore` en mode « lot confié » ; en mode autonome, `git add` et `git commit` seulement par chemins explicites.
- Jamais `UCM_COPIES_AJOUTER=1`.
- Le style du bloc « Écrire » d'`AGENTS.md` s'applique au journal et aux messages de commit.

## 6. Session autonome

Seulement quand Claude n'est pas disponible. Le prompt reprend les sections 3 à 5 et ajoute :

- Prompt dans `_local/<sujet>/PROMPT-CODEX.md`, journal `_local/<sujet>/JOURNAL-CODEX.txt` avec une section « Avancement » (priorité et état de chaque entrée), une entrée par lot ou défaut (symptôme, cause, test, correctif, hash, état), « Textes à valider », « Doutes non prouvés », « Questions au mainteneur » avec une recommandation.
- La session lancée par le mainteneur travaille elle-même, en `gpt-6.1-sol` effort `medium`, sans orchestrateur intermédiaire. Un lot à la fois ; un sous-agent seulement pour une commande longue (`gpt-6-luna`, effort `high`, `fork_turns: "none"`).
- Commit par lot : `git add <chemins explicites>`, `git commit`, `git push origin main`, case cochée avec son hash. Codex part sur un arbre stable : aucun agent ne commite ni ne publie dans les mêmes paquets pendant son travail.
- Le journal se termine par les paquets publiables changés, le résultat de `npm run build`, `npm run test --workspaces --if-present`, `node scripts/run-tests.cjs` et `npm run typecheck`, et ce qui reste.

## 7. Après Codex

Claude lit le journal, relit chaque diff, coche dans le plan chaque lot commité avec son hash, et reprend par ses agents les entrées restantes si Codex s'arrête (quota, fichiers modifiés non commités).
