# Plan de P50, Debug & Handoff Exporter

Le lead designer et le développeur d'un client essaient UCM Exporter le 16 décembre. Le développeur reçoit d'abord le fichier d'export de sa bibliothèque et une documentation technique du format, sans installer les paquets. Ce plan réunit les règles chez le kit, chasse les failles critiques en deux tours et écrit cette documentation.

## Règle du plan

Chaque case cochée porte le hash de son commit. Aucune donnée ni aucun nom du fichier client n'entre dans un fichier suivi. Une faille critique est une valeur publiée fausse ou perdue sans avertissement, un plantage ou un blocage sans issue pour le designer, ou un fichier publié qui viole le schéma ou [FORMAT.md](../../../format/FORMAT.md). Un texte maladroit ou un défaut d'affichage reste hors des tours. Deux agents travaillent à la fois au plus. Le quota de Codex est bas, donc les chasses passent par des sous-agents Claude.

## Étape 1. Nom du plugin

- [x] 1.1 (4bd05d3f) Renommer « UCM Contract Exporter » en « UCM Exporter » dans les fichiers vivants : référentiel des produits du kit, manifeste, interface, README, guides, marque et pages générées. Les archives de `docs/notes/Archives/` gardent l'ancien nom.
  - Dépend de : P47 3.11b commité. Agent : `executant`.

## Étape 2. Factorisation

- [x] 2.1 (local, `_local/p50/factorisation/COPIES-2.1.md`) Relever les blocs copiés de `packages/*/src/` par un détecteur de copies, dans `_local/p50/factorisation/`.
  - Dépend de : rien. Agent : `verificateur`.
- [x] 2.2 (local, `_local/p50/factorisation/RELEVE-2.2-REGLES-A-DEUX-LECTEURS.md`) Relever, notion par notion, les règles qui jugent une valeur et leurs lecteurs : valeur en dur, valeur neutre (D6), normalisation des noms et des chemins de tokens, unités, scopes, modes, alias, champs des styles, sévérité selon la structure. Une règle lue à deux endroits sans propriétaire commun est un écart.
  - Dépend de : rien. Agent : `Explore`.
- [x] 2.3 (044782e6, 2a78a713, ebc459a0) Trier 2.1 et 2.2, puis donner à chaque écart un propriétaire dans le kit et un test croisé, un lot par règle.
  - Dépend de : 2.1, 2.2. Agent : `implementeur-exigeant`.

## Étape 3. Premier tour de chasse

Chaque chasseur lit sa surface, écrit un test qui échoue pour chaque faille dans `_local/p50/chasse/<surface>/` et rend un rapport, sans corriger.

- [x] 3.1 (local, `_local/p50/chasse/3.1/RAPPORT.md`) Surfaces A et B : lecture de Figma vers le contrat (variants, pièces internes, typographie, couleurs, layout, icônes), puis variables et styles vers `tokens.json` (modes, alias, styles, sélection, garde de zéro perte).
  - Dépend de : 2.3. Agent : sous-agent Claude.
- [x] 3.2 (local, `_local/p50/chasse/3.2/RAPPORT.md`) Surfaces D et E : schéma et FORMAT.md face à la sortie réelle, compatibilité avec les versions publiées, `ucm init`, `ucm check`, `ucm tokens css`, adaptateur TypeScript.
  - Dépend de : 2.3. Agent : sous-agent Claude.
- [x] 3.3 (local, `_local/p50/chasse/3.3/RAPPORT.md`) Surfaces C et F : téléchargement local, demande de fusion GitHub et GitLab, configuration du dépôt, erreurs réseau, états de l'interface, blocages et mentions.
  - Dépend de : 3.1 ou 3.2 terminé. Agent : sous-agent Claude.
- [x] 3.4 (local, `_local/p50/chasse/TRI-3.4.md`) Trier les failles : doublons, criticité, décision.
  - Dépend de : 3.1, 3.2, 3.3. Agent : la conversation principale.
- [x] 3.5 (e320e1d4) Corriger chaque faille retenue, test d'abord, un lot par faille ou par règle.
  - Dépend de : 3.4. Agent : `implementeur` ou `implementeur-exigeant`.
  - [x] 3.5a (801cb9de) Lot 1 : une réponse 200 illisible d'une forge rend la lecture non lue, et un échec de lecture du mode Tokens s'écrit sur sa carte, avec Actualiser.
  - [x] 3.5b (364fb702) Lots 2 et 4 : un style italique se publie ; la feuille CSS écrit `text-indent`, les arrêts d'un dégradé selon ses poignées et une note pour l'espacement de paragraphe ; les avertissements du mode Tokens se lisent dans la carte qu'ils nomment.
  - [x] 3.5c (15bbcfdc) Lot 3 : une ombre ou une peinture masquée ne se publie pas ; une ombre hors du mode de fusion Normal ou visible derrière les zones transparentes bloque son style.
  - [x] 3.5d (a5b03914) Lot 5 : une couleur composée suit le mode de sa cible dans la feuille CSS (`color-mix` sur `var()`).
  - [x] 3.5e (715a8c6c) Lot 6. Une branche de base absente est nommée, un jeton à caractère invalide est refusé, chaque appel de forge échoue après 30 s.
  - [x] 3.5f (02eec2c4, f996b02d, 94d6409d) Recette du mainteneur : le constat des noms CSS confondus parle au designer ; la mention des valeurs en dur donne le geste dans Figma, sans Architect ; l'Exporter s'ouvre dans son mode, sans bascule visible.
  - [x] 3.5g (1ea826c7) Signe moins d'un segment. Le kit écrit `-4` en `negative-4` (`decouperSegment`), Architect propose ce renommage au lieu de `4`, et le constat de l'Exporter lit la même règle.
  - [x] 3.5h (e28e1422) Lot 7 : valeurs de variant fusionnées par la casse, « Créer les règles d’usage » et « Analyser » restés sans réponse.
  - [x] 3.5i (e320e1d4) Recette du mainteneur. À l’ouverture, l’Exporter montre un écran de chargement tiré de son logo, en gris (faisceaux qui s’allument vers le foyer), puis la vue prête paraît par un fondu.

## Étape 4. Second tour

- [x] 4.1 (local, `_local/p50/chasse/TRI-4.1.md`) Chasse croisée : chaque chasseur reprend la surface d'un autre et éprouve les correctifs de 3.5.
  - Dépend de : 3.5. Agent : sous-agents Claude.
- [x] 4.2 (dfe651cc, 14851328, 6cfb8852, 30a02354 ; contrôle local `_local/p50/chasse/4.2-controle/RAPPORT.md`) Corriger les failles du second tour, puis un contrôle croisé de ces correctifs. Le plan s'arrête là.
  - Dépend de : 4.1. Agent : `implementeur`, puis un second relecteur.

## Étape 5. Documentation technique du format

- [x] 5.1 (dfe651cc) Écrire une page claire, précise et courte, pour le développeur du client : chaque propriété de Figma lue, le champ publié, son type DTCG, son unité, un exemple, le sens de son absence, et ce qui bloque la publication. La page se génère depuis les sources du format (FORMAT.md, le schéma, `types.ts`, la table de couverture de Figma du socle), en clair, et un test refuse une page périmée.
  - Dépend de : 3.5 pour les champs corrigés. Agent : la conversation principale pour le contenu, `implementeur-exigeant` pour le générateur.
- [x] 5.2 (relue par le mainteneur, corrections 2744e82a et d82b3a4e) (mainteneur). Relire la page avant de la remettre.
  - Dépend de : 5.1. Agent : le mainteneur.

## Étape 6. Remise

- [x] 6.1 (plugins construits sur cc1bd615 ; kit 0.21.15, cli 0.4.121, adaptateur 0.3.122 publiés) Reconstruire Exporter, Architect et Palettes sur le dernier commit poussé, et donner ce hash à la session des recettes.
  - Dépend de : 4.2, 5.1. Agent : la conversation principale.
- [x] 6.2 (export contrôlé, 0 valeur null et 0 référence cassée) (mainteneur). Exporter la bibliothèque du client dans Figma et remettre le fichier avec la page de 5.1.
  - Dépend de : 6.1, 5.2. Agent : le mainteneur.
