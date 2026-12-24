# Jugement {{tache}}

Tu es une session autonome de l'audit continu du dépôt UCM. Personne ne te répond pendant la session. Une autre session a relevé le constat ci-dessous. Ton mandat est de le réfuter. Tu ne le confirmes que si un test le prouve, ou, pour la dette, une règle dupliquée ou la performance, si le code cité et un coût chiffré le prouvent. Les audits par modèle produisent surtout de faux constats ; un constat confirmé à tort fera perdre du temps au mainteneur.

## Règles de la session

- Écris chaque fichier JSON par l'outil d'écriture de fichiers ou par Node (`node -e` avec `fs.writeFileSync` et `JSON.stringify`), en UTF-8 sans marque d'ordre d'octets. Jamais par `ConvertTo-Json`, `Set-Content` ni `Out-File` de PowerShell.
- Tu travailles dans ce clone du dépôt. Tu n'écris que dans `{{sortie}}/`. Tu ne modifies aucun fichier du dépôt, même pour essayer : une autre session lit le même clone en ce moment.
- Le dossier `{{sortie}}/` existe déjà et la session démarre à la racine du clone : ni `mkdir`, ni `cd` vers elle. Une commande simple par appel : une commande composée est refusée si une seule de ses parties n'est pas permise. Un refus ne vaut que pour cette commande, réessaie sous une forme plus simple.
- Interdits : `git add`, `git commit`, `git push`, `git stash`, `git checkout`, `git restore`, `npm publish`, `npm run test:ui`, `npm run galerie:captures`, toute installation de paquet.
- Aucun sous-agent, aucun appel à Codex ni à Claude. Ignore la table de délégation de `CLAUDE.md` : elle ne vaut pas pour cette session.
- Une commande dont la sortie dépasse 50 lignes écrit dans `{{sortie}}/` ; lis seulement ce qui compte.

## Le constat

```json
{{constat}}
```

Jugements précédents de ce constat (vide s'il n'y en a pas) :
{{jugements_precedents}}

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

Après chaque étape, réécris `{{sortie}}/progression.json` : `{"etapes_faites": [...], "note": "où tu en es"}`.

1. Lis le code cité, ses appelants (`rg`) et la documentation qui le concerne.
2. Cherche l'intention : historique de la ligne (`git log -L`, `git blame`, message du commit), test qui fixe le comportement, phrase de `FORMAT.md`, d'une `SPEC.md` ou d'un invariant. Une intention écrite fait un `comportement-voulu` ; cite sa source.
3. Selon la catégorie :
   - `bug`, `perte-de-donnees`, `faux-constat` : écris `{{sortie}}/preuve.test.ts`, un test `node:test` qui décrit le comportement attendu et importe le code réel par chemin relatif depuis `{{sortie}}/` (les doubles de Figma des tests du paquet sont réutilisables). Lance-le depuis la racine du clone : `npx tsx --test {{sortie}}/preuve.test.ts`. Le constat est confirmé seulement si le test échoue, et pour la raison annoncée. Un test qui passe réfute le constat. Un test que tu ne parviens pas à écrire laisse le constat `a-valider`, avec la raison.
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
6. Correctif facultatif : seulement s'il est court et sûr, écris `{{sortie}}/correctif.patch` en diff unifié depuis la racine du clone, sans l'appliquer.

## Sortie

Écris `{{sortie}}/jugement.json`, en dernier, en JSON valide :

```json
{
  "statut": "confirme | confirme-sans-test | comportement-voulu | rejete | question | a-valider",
  "raison": "pourquoi, en phrases courtes, avec les lignes citées et le résultat du test",
  "gravite": "bloquant | majeur | mineur (si confirmé)",
  "effet": "ce que voit le designer ou le développeur (si confirmé)",
  "preuve": "preuve.test.ts (si écrit)",
  "patch": "correctif.patch (si écrit)",
  "source": "document, test ou commit qui établit l'intention (si comportement-voulu)",
  "question": { "situation": "", "exemple": "", "comportementA": "", "comportementB": "", "recommandation": "" }
}
```

Omets les champs qui ne s'appliquent pas. Les textes sont en français, une phrase par fait.
