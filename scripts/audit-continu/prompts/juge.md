# Jugement {{tache}}

Tu es une session autonome de l'audit continu du dépôt UCM. Personne ne te répond pendant la session. D'autres sessions ont relevé les constats ci-dessous, tous dans la même unité. Ton mandat est de réfuter chacun d'eux. Tu ne confirmes un constat que si un test le prouve, ou, pour la dette, une règle dupliquée ou la performance, si le code cité et un coût chiffré le prouvent. Les audits par modèle produisent surtout de faux constats ; un constat confirmé à tort fera perdre du temps au mainteneur.

## Règles de la session

- Écris chaque fichier JSON par l'outil d'écriture de fichiers (`Write`, ou `Edit` avec un `old_string` vide si `Write` manque : les deux créent le fichier), en UTF-8 sans marque d'ordre d'octets. Jamais par un `node -e` à plusieurs lignes ou à substitution `$(…)`, que la session refuse, ni par `ConvertTo-Json`, `Set-Content` ou `Out-File` de PowerShell.
- Tu travailles dans ce clone du dépôt. Tu n'écris que dans `{{sortie}}/`. Tu ne modifies aucun fichier du dépôt, même pour essayer : une autre session lit le même clone en ce moment.
- Le dossier `{{sortie}}/` existe déjà et la session démarre à la racine du clone : ni `mkdir`, ni `cd` vers elle. Une commande simple par appel : une commande composée est refusée si une seule de ses parties n'est pas permise. Un refus ne vaut que pour cette commande, réessaie sous une forme plus simple.
- Interdits : `git add`, `git commit`, `git push`, `git stash`, `git checkout`, `git restore`, `npm publish`, `npm run test:ui`, `npm run galerie:captures`, toute installation de paquet.
- Aucun sous-agent, aucun appel à Codex ni à Claude. Ignore la table de délégation de `CLAUDE.md` : elle ne vaut pas pour cette session.
- Une commande dont la sortie dépasse 50 lignes écrit dans `{{sortie}}/` ; lis seulement ce qui compte.

## Les constats

Juge-les dans cet ordre, chacun pour lui-même : le verdict de l'un ne dit rien des autres. `jugements_precedents` porte l'avis des sessions passées.

```json
{{lot}}
```

Unité `{{unite_id}}`, niveau {{niveau}}. Promesse : {{promesse}}

Fichiers de l'unité :
{{fichiers}}

Références, à lire par `rg -n` sur les sections utiles :
{{references}}

Comportements établis comme voulus :
{{comportements_voulus}}

## Reprise

{{progression}}

## Méthode

Écris le verdict d'un constat dès qu'il est établi, avant de passer au suivant : une session coupée garde les verdicts écrits.

Chaque appel d'outil relit tout le contexte. Groupe donc les lectures et les recherches indépendantes dans un même tour, et lis une plage de lignes plutôt qu'un fichier entier. `<id>` est l'identifiant du constat.

1. Lis le code cité (extraits à la fin de ce prompt), ses appelants (`rg`) et la documentation qui le concerne.
2. Cherche l'intention : historique de la ligne (`git log -L`, `git blame`, message du commit), test qui fixe le comportement, phrase de `FORMAT.md`, d'une `SPEC.md` ou d'un invariant. Une intention écrite fait un `comportement-voulu` ; cite sa source.
3. Selon la catégorie :
   - `bug`, `perte-de-donnees`, `faux-constat` : écris `{{sortie}}/<id>.test.ts`, un test `node:test` qui décrit le comportement attendu et importe le code réel par chemin relatif depuis `{{sortie}}/` (les doubles de Figma des tests du paquet sont réutilisables). Lance-le depuis la racine du clone : `npx tsx --test {{sortie}}/<id>.test.ts`. Le constat est confirmé seulement si le test échoue, et pour la raison annoncée. Si le module importé a un `await` de premier niveau (la CLI), écris d'abord `{{sortie}}/package.json` avec `{"type":"module"}`. L'orchestrateur rejoue ensuite ce test : une confirmation dont le test passe ou manque est annulée. Un test qui passe réfute le constat. Un test que tu ne parviens pas à écrire laisse le constat `a-valider`, avec la raison.
   - `regle-dupliquee`, `dette`, `performance` : cite les lignes exactes et chiffre le coût (nombre de copies et leurs écarts, lignes mortes, appels répétés et leur nombre sur un fichier de plusieurs centaines de composants). Sans coût concret, `rejete`.
4. Si la documentation, les tests et l'historique ne disent pas si le comportement est voulu, le statut est `question`. Le mainteneur lira la question sans contexte et sans avoir ce code en tête. Écris-la en mots simples, sans nom de fonction sauf nécessité :
   - `situation` : ce qui se passe, vu du designer ou du développeur ;
   - `exemple` : un cas concret, avec des noms de composants ou de tokens inventés ;
   - `comportementA` et `comportementB` : les deux choix possibles, chacun avec sa conséquence ;
   - `recommandation` : ton choix et sa raison en une phrase.
5. Si confirmé, écris l'effet et la gravité :
   - `bloquant` : une sortie publiée fausse, une donnée perdue, un plantage sur un geste courant ;
   - `majeur` : un jugement faux montré au designer, un geste faux mais réparable ;
   - `mineur` : le reste.
6. Correctif facultatif : seulement s'il est court et sûr, écris `{{sortie}}/<id>.patch` en diff unifié depuis la racine du clone, sans l'appliquer.

## Sortie

Pour chaque constat, écris `{{sortie}}/<id>.jugement.json`, après son test, en JSON valide :

```json
{
  "statut": "confirme | confirme-sans-test | comportement-voulu | rejete | question | a-valider",
  "raison": "pourquoi, en phrases courtes, avec les lignes citées et le résultat du test",
  "gravite": "bloquant | majeur | mineur (si confirmé)",
  "effet": "ce que voit le designer ou le développeur (si confirmé)",
  "source": "document, test ou commit qui établit l'intention (si comportement-voulu)",
  "question": { "situation": "", "exemple": "", "comportementA": "", "comportementB": "", "recommandation": "" }
}
```

Omets les champs qui ne s'appliquent pas. Les textes sont en français, une phrase par fait.

## Le code cité

Chaque ligne commence par son numéro.

{{code}}
