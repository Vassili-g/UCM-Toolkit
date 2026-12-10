# Mesurer le moteur

Depuis la racine du dépôt :

```sh
node packages/plugin-exporter/scripts/mesurer-export.cjs
node packages/plugin-exporter/scripts/mesurer-export.cjs HEAD~1
```

Le second appel compare chaque fichier mesuré à la révision indiquée. Les
dépendances importées restent celles du répertoire de travail. Le script
vérifie l'égalité des résultats, hors date d'export, avant d'afficher les temps.

Chaque durée est la médiane de sept exécutions après deux passages de chauffe.
Les scénarios couvrent les arbres profonds, les arbres larges, les variantes,
la recherche des règles et un export sans instance dans un document de
101 pages. Le nombre de chargements des pages est relevé séparément.

Ces objets synthétiques mesurent le JavaScript du moteur. Le coût des appels
natifs et du chargement des pages doit être mesuré dans Figma sur un réexport.

## Banc de vitesse P48

```sh
node packages/plugin-exporter/scripts/banc-tokens.cjs
node packages/plugin-exporter/scripts/banc-tokens.cjs --lecture-externe module-lecture.ts
```

Le banc mesure les fixtures à 60 et 300 variables par collection sous Node,
puis sous QuickJS. Le module externe facultatif exporte `chargerSource()`.
Cette fonction rend `{ lecture, choixSupplementaires }`. `lecture` est une
`LectureDesVariables`. `choixSupplementaires` est un tableau d'`EtatDuChoix`.
Les modules qui chargent un fichier confidentiel restent hors des fichiers suivis.

Chaque mesure sépare son premier passage des suivants, dont elle rend la
médiane, le minimum et le maximum : cinq sous Node et QuickJS, trois dans Figma
(`PASSAGES_DANS_FIGMA`). Le bilan `_local/p48/banc-local.json` garde
les comptes, les durées, les longueurs et les égalités. Une erreur garde un code
ou un compteur. Les messages d'erreur et les sorties du fichier restent en mémoire.

Le build ajoute le menu « Banc de vitesse (P48) » dans Figma. Il mesure aussi
les lectures de l'hôte, le transfert et la signature du composant sélectionné.
L'écran rend le bilan dans une zone de texte, avec « Copier » et `banc-p48.json`.
Le premier passage est le premier passage mesuré après les préparations du banc.
Les tranches synchrones comptent les calculs instrumentés. Les attentes natives
des API et le travail interne de Figma ne sont pas des tranches JavaScript mesurées.

QuickJS 0.15 précède `Array.prototype.at`. Le banc local installe cette méthode
dans sa machine virtuelle avant les calculs. Le plugin Figma ne charge pas cette adaptation.
