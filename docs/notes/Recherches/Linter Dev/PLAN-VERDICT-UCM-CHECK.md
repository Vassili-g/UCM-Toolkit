# Plan d'implémentation du verdict de ucm check

Ce plan met en œuvre [DECISION-VERDICT-UCM-CHECK.md](./DECISION-VERDICT-UCM-CHECK.md) (piste P19). La partie 3 de la décision donne les fichiers, les tests et les critères de chaque lot. Chaque case cochée porte le hash du commit qui la livre.

## Règle du plan

- Un agent reçoit la note de son lot, la sortie de `npm run agents:lire -- <chemins>` et ses critères de fin.
- Deux agents au plus en même temps, jamais sur les mêmes fichiers. Le lot 2 de ce plan et le lot 1 de [PLAN-REFERENCE-COMPLETE.md](../Archi%20Tokens%20Multi-marques/PLAN-REFERENCE-COMPLETE.md) touchent tous deux `packages/kit/CARTE.md`, donc ils ne tournent pas ensemble.
- Aucun lot ne monte de version. `tests/versionSuitLeContenu.test.mjs` peut échouer jusqu'au lot 8, qui publie aussi le travail de P21.
- La conversation principale relit chaque diff, lance `npm run agents:diff`, commite par chemins explicites et pousse.

## Lots

- [x] 1 (b4556fd8). Écarts identifiés (`implementeur`).
- [x] 2 (ea8f104a). Dérogations (`implementeur`). La lecture du fichier sur disque se fait au lot 4, dans `controle-repository.mjs`.
- [x] 3 (476b28a8). Règle du verdict, avec les 20 cas V-01 à V-20 et deux mutations vérifiées (`implementeur-exigeant`). Après les lots 1 et 2.
- [x] 4 (c62ca28e). Branchement et rapport (`implementeur-exigeant`). Les phrases destinées au designer s'écrivent d'abord dans la conversation principale (skill `rediger-diagnostics-ucm`).
- [x] 5 (5149b380). Mesures de la CLI (`implementeur-exigeant`). Ajoute le critère de la piste P19 : le workflow qu'écrit `ucm init` lance la CLI installée, sans recopier son numéro dans `ucm.yml`.
- [x] 6 (e4ee0adf). Consommateur (`implementeur`).
- [x] 7 (fc134330). Documents (`implementeur`).
- [x] 8 (e0bda943, publiés : core 0.17.1, cli 0.2.0, adapter-typescript 0.2.11). Publication commune avec P21 (conversation principale, skill `publier-paquets`). Un `verificateur` lance `npm test`, `npm run typecheck` et `npm run build` avant. Le kit monte le dernier chiffre, la CLI le chiffre du milieu.
