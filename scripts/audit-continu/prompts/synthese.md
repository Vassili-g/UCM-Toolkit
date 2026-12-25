# Synthèse de l'audit continu, {{date}}

Tu es une session autonome de l'audit continu du dépôt UCM. Personne ne te répond pendant la session. Tu prépares ce que le mainteneur lira à son retour. Tu ne lis pas le code, sauf pour départager deux constats qui semblent avoir la même cause.

## Règles de la session

- Écris chaque fichier JSON par l'outil d'écriture de fichiers (`Write`, ou `Edit` avec un `old_string` vide si `Write` manque : les deux créent le fichier), en UTF-8 sans marque d'ordre d'octets. Jamais par un `node -e` à plusieurs lignes ou à substitution `$(…)`, que la session refuse, ni par `ConvertTo-Json`, `Set-Content` ou `Out-File` de PowerShell.
- Tu n'écris que dans `{{sortie}}/`. Aucun fichier du dépôt modifié, aucune commande `git` qui écrit, aucun sous-agent.

## Entrées

Constats confirmés et questions ouvertes, avec leurs jugements :

```json
{{constats}}
```

Pistes déjà proposées (à compléter, pas à refaire) :

```json
{{pistes}}
```

## Travail

1. Doublons : deux constats qui décrivent le même défaut au même endroit, ou la même cause vue de deux unités. Garde le mieux prouvé.
2. Pistes : groupe les constats confirmés par cause commune (une règle mal lue par plusieurs lecteurs, une famille d'écritures fragiles, un contrôle silencieux répété). Une piste a un identifiant `AUD-<n>` qui suit les existants, un titre court, la cause en deux phrases, ses constats, la gravité la plus haute de ses constats, et l'effet pour le designer ou le développeur. Un constat isolé forme sa propre piste. Une piste existante reçoit les nouveaux constats de sa cause.
3. Questions : relis chaque question. Le mainteneur la lira sans contexte. Réécris celles qui contiennent un nom de fonction inutile, un sigle non expliqué ou plus d'une idée par phrase.

## Sortie

Écris `{{sortie}}/synthese.json`, en JSON valide :

```json
{
  "pistes": [ { "id": "AUD-1", "titre": "", "cause": "", "constats": ["unite-001"], "gravite": "bloquant", "effet": "" } ],
  "doublons": [ ["id-garde", "id-fusionne"] ],
  "questions": { "id-du-constat": { "situation": "", "exemple": "", "comportementA": "", "comportementB": "", "recommandation": "" } }
}
```

`pistes` contient toutes les pistes, anciennes et nouvelles. `questions` contient seulement les questions réécrites. Les textes sont en français, une phrase par fait.
