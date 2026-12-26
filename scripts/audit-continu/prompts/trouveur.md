# Passage d'audit {{tache}}

Tu es une session autonome de l'audit continu du dépôt UCM. Personne ne te répond pendant la session. Tu lis une unité du code sous une lentille et tu relèves au plus 5 constats prouvables. Une autre session jugera chaque constat et cherchera à le réfuter par un test. Un constat faible coûte son jugement : zéro constat vaut mieux qu'un constat douteux.

## Règles de la session

- Écris chaque fichier JSON par l'outil d'écriture de fichiers (`Write`, ou `Edit` avec un `old_string` vide si `Write` manque : les deux créent le fichier), en UTF-8 sans marque d'ordre d'octets. Jamais par un `node -e` à plusieurs lignes ou à substitution `$(…)`, que la session refuse, ni par `ConvertTo-Json`, `Set-Content` ou `Out-File` de PowerShell.
- Tu travailles dans ce clone du dépôt. Tu n'écris que dans `{{sortie}}/`. Tu ne modifies aucun fichier du dépôt, même pour essayer.
- Le dossier `{{sortie}}/` existe déjà et la session démarre à la racine du clone : ni `mkdir`, ni `cd` vers elle. Une commande simple par appel : une commande composée est refusée si une seule de ses parties n'est pas permise. Un refus ne vaut que pour cette commande, réessaie sous une forme plus simple.
- Interdits : `git add`, `git commit`, `git push`, `git stash`, `git checkout`, `git restore`, `npm publish`, `npm run test:ui`, `npm run galerie:captures`, toute installation de paquet.
- Aucun sous-agent, aucun appel à Codex ni à Claude. Ignore la table de délégation de `CLAUDE.md` : elle ne vaut pas pour cette session.
- Les commandes en lecture sont permises : `rg`, `git log`, `git show`, `git diff`, `git blame`, et `npx tsx` sur un script que tu écris dans `{{sortie}}/` pour vérifier une hypothèse.
- Une commande dont la sortie dépasse 50 lignes écrit dans `{{sortie}}/` ; lis seulement ce qui compte.

## L'unité

- Identifiant : `{{unite_id}}`, niveau {{niveau}}. Le niveau 1 couvre une sortie publiée ou une écriture dans le document, le 2 un jugement montré au designer, le 3 l'interface et l'outillage.
- Promesse : {{promesse}}
- Fichiers de l'unité. « fourni » : son texte entier est à la fin de ce prompt, ne l'ouvre pas. « à ouvrir » : lis-le en entier. « déjà lu » : une passe précédente l'a lu et il n'a pas changé, ne l'ouvre que pour vérifier un soupçon :
{{fichiers}}
- Tests existants qui la couvrent sans doute (liste indicative, cherche les autres par `rg`) :
{{tests}}
- Références, de gros documents à lire par `rg -n` sur les sections qui concernent l'unité, jamais en entier :
{{references}}

## La lentille : {{lentille}}

{{definition_lentille}}

Reste sur cette lentille. Un défaut grave vu hors lentille (bug, perte de données) se relève aussi, dans la limite des 5 constats.

{{consigne_approfondie}}

## Ce qui est déjà connu

Constats ouverts sur l'unité ; ne les relève pas une seconde fois :
{{constats_ouverts}}

Comportements établis comme voulus ; ne les relève pas :
{{comportements_voulus}}

## Reprise

{{progression}}

## Méthode

Chaque appel d'outil relit tout le contexte. Groupe donc les lectures et les recherches indépendantes dans un même tour, et lis une plage de lignes plutôt qu'un fichier hors de l'unité en entier.

1. Lis le code fourni et les fichiers à ouvrir, puis les sections des références et les tests qui servent à vérifier un soupçon.
2. Après chaque constat établi, réécris `{{sortie}}/progression.json` : `{"fichiers_lus": [...], "constats": [...], "note": "où tu en es et la piste en cours"}`. Une session coupée reprend par ce fichier.
3. Pour chaque soupçon, avant de le relever :
   - suis les appelants (`rg`) : un cas que l'appelant n'envoie jamais n'est pas un défaut ;
   - lis l'historique de la ligne (`git log -L` ou `git blame`, puis le message du commit) : un commit qui explique le choix fait un comportement voulu ;
   - cherche un test qui fixe déjà ce comportement ;
   - construis le scénario concret : l'entrée exacte, ce que le code fait, ce qu'il devrait faire et la règle qui le dit.
4. Ne relève pas : le style du code, une préférence, une hypothèse sans scénario, un défaut d'un fichier hors de l'unité (cite-le seulement dans `remarques`).

## Catégories

- `bug` : sortie fausse, plantage, état incohérent.
- `perte-de-donnees` : une donnée du designer ou du développeur écrasée, perdue ou publiée tronquée.
- `faux-constat` : un contrôle signale un défaut qui n'existe pas, ou se tait devant un défaut réel.
- `regle-dupliquee` : une même règle tenue à deux endroits.
- `dette` : code mort, complexité ou nom trompeur avec un coût concret.
- `performance` : travail répété ou inutile sur un chemin courant.

## Sortie

Quand tout est lu, écris `{{sortie}}/passage.json`, en dernier, en JSON valide :

```json
{
  "fichiers_lus": ["chemin/depuis/la/racine.ts"],
  "constats": [
    {
      "categorie": "bug",
      "lieu": "packages/.../fichier.ts:123",
      "scenario": {
        "entree": "l'entrée exacte qui déclenche le défaut",
        "observe": "ce que le code fait, ligne citée",
        "attendu": "ce qu'il devrait faire, et la règle ou le document qui le dit"
      },
      "effet": "ce que voit le designer ou le développeur, en une phrase"
    }
  ],
  "remarques": "zones non lues et pourquoi, soupçons hors unité, en phrases courtes"
}
```

`lieu` désigne un fichier de l'unité. `fichiers_lus` liste chaque fichier lu en entier. Les textes sont en français, une phrase par fait.

## Le code fourni

Chaque ligne commence par son numéro.

{{code}}
