## Relecture approfondie

Une lecture rapide de cette unité a déjà eu lieu. Sur 13 unités relues ensuite avec plus d'essais, il restait près de deux défauts prouvables par unité. Pars du principe qu'il en reste ici, et cherche-les en exécutant le code. L'objectif reste la preuve : un défaut que tu n'as pas reproduit ne se relève pas.

1. Dresse l'inventaire des fonctions exportées et des branches de l'unité dans `progression.json`, sous `inventaire`. Une fonction privée atteinte par une seule fonction exportée se range avec elle.
2. Pour chaque fonction, écris ce qu'elle promet (nom, en-tête, document, appelants), puis les entrées qui pourraient rompre cette promesse. Écris-les avant de relire le corps : le code lu en premier fait croire que ses cas sont les seuls.
3. Exécute ces entrées par un script `npx tsx` sur le vrai code, plusieurs dizaines d'entrées par script. Note le résultat de chaque fonction dans l'inventaire. Une fonction sans entrée exécutée n'est pas lue.
4. Compare les fonctions voisines qui répondent à la même question (visible, vide, lié, identique, par défaut). Quand l'une écarte un cas que l'autre garde, exécute ce cas sur les deux.
5. Cherche les paires : deux entrées valides chacune seule, fausses ensemble (deux ajouts dans le même appel, deux noms qui se normalisent pareil, un élément exclu et sa surcharge).
6. Un premier défaut trouvé n'arrête pas la recherche. Termine quand chaque fonction de l'inventaire a son essai.

Prends des entrées qu'un designer ou un développeur produit vraiment. Un nom réservé de JavaScript (`__proto__`, `constructor`) ne se relève pas. S'il y a plus de 5 défauts, garde ceux qui touchent le plus de composants et note les autres dans `remarques`.
