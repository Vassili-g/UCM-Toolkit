---
name: audit-continu
description: "Lancer, reprendre ou lire l'audit continu du dépôt : Codex et Claude relèvent des constats unité par unité, une autre session les juge, une page locale les range par catégorie. Charger avant `npm run audit`, avant de lire `_local/audit-continu/`, ou pour corriger un constat confirmé."
---

# Audit continu

Orchestrateur sans modèle : `scripts/audit-continu/`. Il ouvre une session neuve par tâche et garde tout l'état dans des fichiers. Une journée coupée reprend à la suivante.

## Commandes

- `npm run audit -- jour` : lance la journée. Consomme le quota de Claude et de Codex : seulement à la demande du mainteneur.
- `npm run audit -- etat` : couverture de chaque unité (`jamais`, `perimee`, `lue`) et nombre de passes.
- `npm run audit -- rapport` : réécrit `_local/audit-continu/rapport.html`.
- `npm run audit -- carte` : fichiers suivis du clone absents de `carte.json`, et fichiers de la carte disparus.
- `npm run audit:carte` : réécrit `carte.json` et liste les fichiers rattachés d'office. La journée le fait seule.

## Préparer

- Clone voisin `../UCM-Audit` : `git clone`, `git remote set-url --push origin PUSH-DESACTIVE`, `npm ci`, construction du kit. La journée le met ensuite à jour seule (« Suivi de `main` »).
- TeamClaude dans `%LOCALAPPDATA%/TeamClaude/assistant/` ; `AUDIT_TEAMCLAUDE` en donne un autre.
- `_local/audit-continu/reglages.json`, facultatif : `clone`, `heureDernierLancement`, `heureArret` (`"HH:MM"`), `relireInchange`. Sans heure, la journée s'arrête à la fin des tâches ou par Ctrl+C. `AUDIT_ETAT` et `AUDIT_CLONE` remplacent le dossier d'état et le clone.

## Règles de la boucle

- Une session au plus par moteur, 90 min au plus. Réservation expirée après 2 h. Une tâche qui échoue 2 fois est bloquée (`echecs.json`).
- Tâche suivante d'un moteur : sa réservation expirée, puis un défaut critique à juger (perte de données, bug ou faux constat des niveaux 1 et 2), puis en alternance une passe critique et un autre lot à juger, sinon la passe de l'unité au rang le plus bas. Rang = (passes complètes, moins 1 si `perimee`) / poids ; poids 4 en N1, 2 en N2, 1 en N3. 11 lentilles (`prompts/lentilles.json`), dans l'ordre de `LENTILLES` ; `parcours`, `securite` et `anciens-fichiers` ne passent que sur les unités de `LENTILLES_RESERVEES`. `LENTILLES_EN_PAUSE` (`performance`, `regles-dupliquees`, `dette`) ne reçoit aucune passe neuve. Une passe bloquée laisse la place à la lentille suivante.
- Priorités du mainteneur : contrat et tokens fidèles à Figma, justesse des constats, pertes de données. `parcours`, `anciens-fichiers` et `lecteurs-multiples` passent en tête des passes neuves et des relectures.
- `parcours` : la session suit un vrai contrat ou un vrai fichier de tokens d'un bout à l'autre de la chaîne. Son constat va dans l'unité du fichier fautif.
- Relecture croisée : sans passe neuve à faire, Codex relit une unité de niveau 1 ou 2 que Claude seul a lue, pour les lentilles de `LENTILLES_CROISEES`, sans voir les constats ouverts. Un constat à 15 lignes au plus d'un constat ouvert du même fichier se note dans `retrouves` de la passe, sans nouveau jugement. `npm run audit -- etat` compte les retrouvés et les nouveaux : beaucoup de nouveaux confirmés veut dire qu'il reste beaucoup de défauts.
- Relecture approfondie : sans passe neuve à faire, Claude relit chaque unité de niveau 1 ou 2 par Opus, effort élevé, pour les lentilles de `LENTILLES_APPROFONDIES`, sans voir les constats ouverts. `prompts/approfondie.md` porte la méthode : inventaire des fonctions, entrées écrites avant la lecture du corps, exécution de chacune. `epreuve` tire des milliers d'entrées à graine fixe contre des lois ; `variantes` cherche les semblables des `MODELES_DE_DEFAUTS` défauts prouvés ailleurs.
- Un moteur juge les constats de l'autre. Claude juge aussi les siens, une fois, par une session Opus neuve ; Codex rend un second avis sur un bloquant que Claude a trouvé et confirmé seul. Claude : Sonnet, Opus pour les relectures approfondies, pour juger ses constats ou en N1. 2 jugements au plus par constat.
- Pertes de données, bugs et faux constats d'abord, puis par niveau. Un lot = 5 constats au plus d'une même unité, un fichier de verdict par constat : une session coupée garde les verdicts finis.
- L'orchestrateur rejoue le test d'un bug confirmé (`eprouver`) ; test absent, illisible ou qui passe : `a-valider`.
- Une unité de niveau 1 ou 2 reçoit toutes ses lentilles, même inchangée (`NIVEAU_CRITIQUE`). Une unité de niveau 3 inchangée depuis sa dernière passe complète n'est pas relue ; `relireInchange: true` dans `reglages.json` lève cette borne. Une unité `perimee` ne relit que ses fichiers changés (`dejaLus`).
- Coût : une session Claude part sans skills, MCP, hooks ni guides (`ALLEGEE` de `lib/moteurs.mjs`, 2 000 jetons au lieu de 46 000) ; ce qu'elle doit savoir s'écrit dans `prompts/`. Le prompt fournit le code (`CODE_FOURNI_MAX`), que la session n'ouvre pas.
- Synthèse : une par jour, au lancement.
- Un agent écrit seulement dans `_local/audit-sortie/<tâche>/` du clone. Aucun commit, aucun push, aucune publication : `commande` de `lib/moteurs.mjs` refuse ces outils et vide les jetons.
- Constat confirmé = test qui échoue, copié dans `preuves/`, et correctif proposé jamais appliqué.
- Passe partielle (un fichier de l'unité non lu) : la suivante reçoit les fichiers « déjà lus » et complète. Une passe qui n'en lit aucun nouveau compte un échec.
- Quota épuisé : `pause-claude.txt` ou `pause-codex.txt` reçoit la date ISO de reprise. Supprimer le fichier relance le moteur.
- Heure de dernier lancement passée : aucune session neuve. Heure d'arrêt : sessions tuées, réservations et `progression.md` gardées pour la reprise.

## Suivi de `main`

- `lib/clone.mjs` met le clone sur `main` au lancement, puis dès qu'aucune session ne tourne. Après 1 h (`RETARD_MAX_MS`), si `main` a avancé, un moteur libre attend la fin de l'autre session. Le clone ne bouge jamais pendant une session.
- `npm ci` si `package-lock.json` a changé, construction du kit si `packages/kit/` a changé. `clone-pret.txt` porte le dernier commit préparé. Une préparation en échec bloque tout lancement jusqu'au tour suivant.
- Historique réécrit : `reset --hard` du clone, seulement s'il est propre et sans commit à lui. Sinon `ERREUR` au journal.
- La carte se recalcule à chaque mise à jour. Périmètre : `dansLePerimetre` de `lib/carte.mjs`, soit le code des paquets, de `scripts/`, de `docs/inventaire/` et de `docs/marque/`, hors tests, fichiers générés et fichiers de réexport (`sansLogique`). Un fichier hors motif rejoint l'unité la plus proche (`uniteDuNouveau`), un paquet nouveau reçoit l'unité `nouveau-<paquet>` ; le journal les nomme.
- Une unité qui reçoit un fichier devient `perimee`, donc relue. Un travail non commité n'est pas lu.

## État

`_local/audit-continu/`, hors de Git : `carte.json`, `registre.jsonl` (une ligne par passe complète, empreinte des fichiers lus), `constats/<id>.json`, `preuves/`, `reservations.json`, `echecs.json`, `pistes.json` (pistes proposées par la synthèse), `comportements-voulus.json`, `sessions/*.log`, `JOURNAL.txt`, `rapport.html`.

## Lire les constats

`rapport.html` se recharge chaque minute ; l'inventaire y renvoie depuis sa Roadmap. Constats par catégorie (pertes de données, bugs, faux constats, règles dupliquées, performance, dette), filtres par statut, niveau, catégorie, unité et moteur.

- `question` : le mainteneur tranche. Une réponse « voulu » s'écrit dans `comportements-voulus.json` (`description`, `source`, `unite` facultative), que les passes suivantes reçoivent.
- `confirme` : le corriger suit les règles du dépôt. Partir du test de `preuves/<id>.test.ts`, qui devient le test de régression. Les pistes proposées se décident par le mainteneur, jamais par l'audit.
- `corrige` : `npm run audit -- corriges` rejoue sur le dépôt de travail chaque preuve d'un constat confirmé et clôt ceux dont la preuve passe. Suivi d'identifiants, il clôt ces constats sans rejouer : pour un constat sans preuve ou de performance, mesuré à la main. À lancer après chaque lot de corrections.
- `corrige`, `rejete`, `comportement-voulu` : section « Constats écartés ».

## Modifier l'outil

- Unité ajoutée, ou fichier rattaché d'office à mieux placer : `UNITES` de `carte-definition.mjs`. Garder une unité sous 8 000 lignes : une lecture partielle ne compte pas comme passe.
- Gabarits : `prompts/trouveur.md`, `juge.md`, `synthese.md`. JSON écrit en UTF-8 sans BOM ; `lib/sorties.mjs` `normaliser` défait encore les enveloppes de PowerShell.
- Tests : `scripts/audit-continu/tests/`, lancés par `/tests/auditContinu.test.mjs` avec un état temporaire.
