# Relevé des écrans de l’Exporter (P49, case 1.1)

Le relevé couvre 125 états de la galerie sombre construite dans `packages/plugin-exporter/dist/galerie/sombre/`. Un script de capture Playwright distingue 69 dispositions visibles, et prend une capture de chacune hors du dépôt.

`packages/plugin-exporter/galerie/etats.cjs` porte les 125 scénarios. `packages/plugin-exporter/galerie/build-galerie.cjs` fixe la fenêtre à 380 × 500 px et délègue sa construction au banc du socle. Les quatre bundles `packages/plugin-exporter/dist/galerie-cible.cjs`, `galerie-config.cjs`, `galerie-connexion.cjs` et `galerie-prevol.cjs` fournissent les cibles, la validation de configuration, les états de connexion et les verdicts de prévol. Ils exportent des fonctions et des constantes, sans liste supplémentaire d’états.

## Méthode de mesure

Chromium ouvre chaque HTML avec une fenêtre de 380 × 500 px et un facteur de pixels de 1. Le script attend `document.documentElement.dataset.galerie === "pret"`, puis les polices. Il bloque les requêtes HTTP externes. Aucun scénario ne produit d’erreur JavaScript.

La signature conserve les balises, les classes de structure et l’ordre des enfants visibles. Elle retire les SVG et les classes qui indiquent seulement une sélection ou une sévérité. Elle déduplique les enfants de même structure. Deux dispositions de lignes de changements restent distinctes quand leurs colonnes ou leurs éléments diffèrent. Les identifiants d’écran désignent donc des dispositions DOM, sans prétendre compter 69 pages de navigation.

Le nombre de mots est le nombre de suites non blanches dans `innerText` de `#app`. Le comptage inclut les textes accessibles par défilement. Il exclut les libellés accessibles sans texte affiché, les valeurs des champs et les textes masqués. Une ponctuation isolée compte comme un mot.

Les captures utilisent `fullPage: true`. Le pied conserve sa position fixe à la fenêtre initiale. Un débordement horizontal ou une zone de défilement interne reste celui de la galerie. La capture `tokens-changements-depliee.png` montre le pied sur le corps qui déborde. La capture `composant-b-pret.png` ne déroule pas la liste interne des contrôles.

## 1. Les états et leurs parcours

| État de galerie | Parcours | Écran | Mots |
| --- | --- | --- | --- |
| `bascule-de-mode` | mode Composant | E1 | 11 |
| `selection-absente` | mode Composant, erreurs et cas vides | E1 | 11 |
| `regle-usage-absente` | mode Composant, erreurs et cas vides | E2 | 31 |
| `creation-offerte` | mode Composant | E3 | 39 |
| `creation-internes` | mode Composant | E4 | 20 |
| `creation-conteneur-vierge` | mode Composant | E3 | 39 |
| `creation-sans-source` | mode Composant, erreurs et cas vides | E5 | 54 |
| `creation-recherche-avance` | mode Composant | E5 | 58 |
| `creation-en-cours` | mode Composant | E3 | 39 |
| `creation-faite` | mode Composant | E2 | 34 |
| `creation-echec-conteneur-retire` | mode Composant, publication (compte rendu), erreurs et cas vides | E3 | 39 |
| `creation-echec-conteneur-reste` | mode Composant, publication (compte rendu), erreurs et cas vides | E3 | 39 |
| `creation-aides-sans-marqueur` | mode Composant, erreurs et cas vides | E3 | 39 |
| `analyse-en-cours` | mode Composant | E6 | 13 |
| `analyse-par-phase` | mode Composant | E6 | 14 |
| `analyse-boucle-des-variants` | mode Composant | E6 | 16 |
| `mesure-de-l-analyse` | configuration et connexion du dépôt | E7 | 100 |
| `resultat-propre` | mode Composant, publication (compte rendu) | E8 | 13 |
| `resultat-transformations-normales` | mode Composant, publication (compte rendu) | E8 | 11 |
| `composant-modifie-depuis-analyse` | mode Composant, erreurs et cas vides | E9 | 27 |
| `export-impossible` | mode Composant, publication, erreurs et cas vides | E9 | 33 |
| `refus-du-depot` | mode Composant, publication (compte rendu), erreurs et cas vides | E9 | 44 |
| `consigne-des-tokens` | mode Composant, publication (compte rendu) | E10 | 53 |
| `resultat-identique` | mode Composant, publication (compte rendu) | E8 | 16 |
| `doublon-pull-request` | mode Composant, publication (demande de fusion et compte rendu), erreurs et cas vides | E11 | 22 |
| `publication-en-cours` | mode Composant, publication (attente de publication) | E6 | 13 |
| `echec-github-repli-local` | mode Composant, publication (téléchargement local, compte rendu), erreurs et cas vides | E12 | 61 |
| `depot-non-configure` | mode Composant | E13 | 17 |
| `export-sans-depot` | mode Composant, publication (téléchargement local), erreurs et cas vides | E14 | 20 |
| `fichier-sans-tokens` | mode Tokens, erreurs et cas vides | E15 | 10 |
| `ecran-sans-tokens` | mode Composant, erreurs et cas vides | E16 | 8 |
| `connexion-en-cours` | mode Composant | E17 | 11 |
| `config-depot-illisible` | mode Composant, erreurs et cas vides | E9 | 34 |
| `export-tokens-reussi` | mode Tokens, publication | E18 | 29 |
| `tokens-points-a-corriger` | mode Tokens, publication (compte rendu), erreurs et cas vides | E18 | 29 |
| `export-annule` | mode Composant, publication, erreurs et cas vides | E9 | 18 |
| `erreur-ui` | mode Tokens, erreurs et cas vides | E19 | 30 |
| `configuration-onglet-general` | configuration et connexion du dépôt | E20 | 54 |
| `general-format-tokens` | configuration et connexion du dépôt | E21 | 54 |
| `connexion-jeton-refuse` | mode Composant, publication (compte rendu), erreurs et cas vides | E17 | 12 |
| `gitlab-connecte` | mode Composant | E17 | 10 |
| `depots-aucun` | configuration et connexion du dépôt, erreurs et cas vides | E22 | 31 |
| `depots-illisibles` | configuration et connexion du dépôt, erreurs et cas vides | E23 | 58 |
| `depots-trois-deux-forges` | configuration et connexion du dépôt | E24 | 32 |
| `depots-nouveau-erreurs` | configuration et connexion du dépôt, erreurs et cas vides | E25 | 78 |
| `depots-doublon` | configuration et connexion du dépôt, erreurs et cas vides | E26 | 70 |
| `depots-actif-deplie` | configuration et connexion du dépôt | E27 | 74 |
| `depots-actif-jeton-refuse` | configuration et connexion du dépôt, publication (compte rendu), erreurs et cas vides | E28 | 74 |
| `gitlab-depots-actif-introuvable` | configuration et connexion du dépôt | E28 | 134 |
| `depots-suppression-confirmation` | configuration et connexion du dépôt | E27 | 76 |
| `depots-aucun-actif` | configuration et connexion du dépôt, erreurs et cas vides | E29 | 30 |
| `general-export-local-active` | configuration et connexion du dépôt, publication (téléchargement local) | E20 | 54 |
| `depots-export-local` | configuration et connexion du dépôt, publication (téléchargement local) | E30 | 46 |
| `travail-export-local` | mode Composant, publication (téléchargement local) | E17 | 8 |
| `export-local-termine` | mode Composant, publication (téléchargement local) | E31 | 21 |
| `destination-changee` | mode Composant, erreurs et cas vides | E32 | 26 |
| `gitlab-pret-a-publier` | mode Composant, publication | E8 | 13 |
| `gitlab-composant-avant-les-tokens` | mode Composant | E10 | 53 |
| `gitlab-composant-sans-consigne-tokens` | mode Composant, publication (compte rendu), erreurs et cas vides | E33 | 11 |
| `pastille-nom-long` | mode Composant | E17 | 10 |
| `gitlab-merge-request-creee` | mode Composant, publication (demande de fusion et compte rendu) | E34 | 23 |
| `gitlab-echec-publication` | mode Composant, publication (compte rendu), erreurs et cas vides | E12 | 67 |
| `pied-pret` | mode Composant, publication (vérification avant envoi) | E8 | 13 |
| `pied-sans-sceau` | mode Composant, publication (vérification avant envoi), erreurs et cas vides | E8 | 11 |
| `pied-sceau-valide` | mode Composant, publication (vérification avant envoi) | E8 | 13 |
| `pied-declaration-illisible` | mode Composant, publication (vérification avant envoi), erreurs et cas vides | E8 | 25 |
| `pied-fichier-libre` | mode Composant, publication (vérification avant envoi) | E8 | 13 |
| `pied-en-cours` | mode Composant, publication (vérification avant envoi, attente de publication) | E17 | 13 |
| `pied-rien-a-publier` | mode Composant, publication (vérification avant envoi) | E8 | 16 |
| `pied-resultat` | mode Composant, publication (vérification avant envoi, demande de fusion et compte rendu, compte rendu) | E35 | 18 |
| `pied-repli-sans-depot` | mode Composant, publication (vérification avant envoi, téléchargement local), erreurs et cas vides | E14 | 20 |
| `pied-alerte-choix` | mode Tokens, publication (vérification avant envoi) | E36 | 87 |
| `pied-aucune-collection` | mode Tokens, publication (vérification avant envoi), erreurs et cas vides | E37 | 36 |
| `pied-choix-non-lu` | mode Tokens, publication (vérification avant envoi), erreurs et cas vides | E38 | 50 |
| `composant-b-pret` | mode Composant, publication (vérification avant envoi) | E39 | 51 |
| `composant-b-local` | mode Composant, publication (téléchargement local) | E40 | 42 |
| `composant-c-refus` | mode Composant, publication (compte rendu), erreurs et cas vides | E39 | 91 |
| `composant-c-consigne` | mode Composant, publication (compte rendu) | E39 | 74 |
| `composant-s1` | mode Composant, publication (demande de fusion et compte rendu) | E41 | 49 |
| `composant-s-echec` | mode Composant, publication (compte rendu), erreurs et cas vides | E39 | 62 |
| `composant-s-cours` | mode Composant, publication (attente de publication) | E42 | 26 |
| `composant-s-identique` | mode Composant, publication (compte rendu) | E39 | 53 |
| `composant-calque-apres-analyse` | mode Composant | E39 | 51 |
| `tokens-collection-depliee` | mode Tokens | E43 | 49 |
| `tokens-dossier-cite` | mode Tokens | E44 | 59 |
| `tokens-axe-declare` | mode Tokens | E45 | 51 |
| `tokens-collections` | mode Tokens | E37 | 38 |
| `tokens-collection-ecartee` | mode Tokens | E37 | 38 |
| `tokens-dossier-ecarte` | mode Tokens | E37 | 40 |
| `tokens-constat-collection` | mode Tokens, erreurs et cas vides | E46 | 39 |
| `tokens-collections-apparues` | mode Tokens | E47 | 65 |
| `tokens-library-decochee` | mode Tokens | E48 | 47 |
| `tokens-library-cochee` | mode Tokens | E48 | 47 |
| `tokens-library-conflit-prefixe` | mode Tokens, erreurs et cas vides | E49 | 112 |
| `tokens-contenu-construit` | mode Tokens, publication (vérification avant envoi) | E48 | 47 |
| `tokens-lecture-worker` | mode Tokens, publication (vérification avant envoi) | E37 | 36 |
| `tokens-changements-demande` | mode Tokens | E50 | 53 |
| `tokens-changements-contrats-cites` | mode Tokens | E51 | 65 |
| `tokens-changements-contrats-plafond` | mode Tokens | E52 | 122 |
| `tokens-changements-contrats-forge` | mode Tokens | E52 | 119 |
| `tokens-changements-depliee` | mode Tokens | E53 | 107 |
| `tokens-changements-modifiees` | mode Tokens | E54 | 88 |
| `tokens-changements-renommees` | mode Tokens | E55 | 70 |
| `tokens-changements-nouvelles` | mode Tokens | E56 | 75 |
| `tokens-changements-retirees` | mode Tokens | E57 | 75 |
| `tokens-changements-replie` | mode Tokens, publication (téléchargement local) | E58 | 95 |
| `tokens-changements-replie-deplie` | mode Tokens, publication (téléchargement local) | E58 | 109 |
| `tokens-changements-rien-a-publier` | mode Tokens, publication | E59 | 53 |
| `tokens-changements-historique` | mode Tokens | E59 | 53 |
| `tokens-changements-historique-liste` | mode Tokens | E60 | 113 |
| `tokens-changements-poste` | mode Tokens | E60 | 114 |
| `tokens-changements-poste-identique` | mode Tokens | E59 | 54 |
| `tokens-changements-historique-non-lu-poste` | mode Tokens, erreurs et cas vides | E61 | 125 |
| `tokens-changements-historique-non-lu` | mode Tokens, erreurs et cas vides | E62 | 58 |
| `tokens-changements-poste-trop-grand` | mode Tokens | E63 | 69 |
| `tokens-changements-aucune` | mode Tokens, erreurs et cas vides | E48 | 47 |
| `tokens-avertissements` | mode Tokens | E64 | 95 |
| `tokens-points-bloquants` | mode Tokens, publication (compte rendu), erreurs et cas vides | E65 | 90 |
| `tokens-ouverture-depot` | mode Tokens | E66 | 45 |
| `tokens-publication-faite` | mode Tokens, publication (demande de fusion et compte rendu) | E67 | 38 |
| `tokens-telechargement-fait` | mode Tokens, publication (téléchargement local) | E67 | 37 |
| `tokens-library-illisible` | mode Tokens, erreurs et cas vides | E68 | 103 |
| `tokens-choix-different` | mode Tokens | E47 | 51 |
| `pied-depot-non-lu` | mode Tokens, publication (vérification avant envoi), erreurs et cas vides | E38 | 46 |
| `pied-cible-illisible` | mode Tokens, publication (vérification avant envoi), erreurs et cas vides | E69 | 37 |

## 2. Les dispositions

La barre reste au sommet du plugin. Elle porte la bascule des modes, puis Actualiser quand il est visible, puis Configuration. Le titre Configuration et Retour remplacent ces commandes dans la configuration. Le pied reste hors du corps de travail.

### E1. bascule-de-mode

Le parcours couvre mode Composant.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Configuration et retour, Corps de travail, État vide, Familles du compte rendu, Poignée de fenêtre.

L’action principale est Aucune action principale matérialisée par un bouton primaire. Les autres commandes et champs visibles sont Tokens, Composant, Configuration.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 11 mots. Les variantes vont de 11 à 11 mots.

Les états regroupés sont `bascule-de-mode`, `selection-absente`.

### E2. regle-usage-absente

Le parcours couvre mode Composant, erreurs et cas vides.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Configuration et retour, Corps de travail, Résumé du composant, Familles du compte rendu, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Publier (grisé). Les autres commandes et champs visibles sont Tokens, Composant, Configuration, design-system-v3 connecté.

Les formes de sévérité utilisent aucune classe de ton visible. Un avertissement de cible porte un filet local. Le représentant contient 31 mots. Les variantes vont de 31 à 34 mots.

Les états regroupés sont `regle-usage-absente`, `creation-faite`.

### E3. creation-offerte

Le parcours couvre mode Composant.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Configuration et retour, Corps de travail, Résumé du composant, Boutons d’action, Familles du compte rendu, Pied de publication, Poignée de fenêtre.

L’action principale est Publier (grisé). Les autres commandes et champs visibles sont Tokens, Composant, Configuration, Créer les règles d’usage, design-system-v3 connecté.

Les formes de sévérité utilisent aucune classe de ton visible. Un avertissement de cible porte un filet local. Le représentant contient 39 mots. Les variantes vont de 39 à 39 mots.

Les états regroupés sont `creation-offerte`, `creation-conteneur-vierge`, `creation-en-cours`, `creation-echec-conteneur-retire`, `creation-echec-conteneur-reste`, `creation-aides-sans-marqueur`.

### E4. creation-internes

Le parcours couvre mode Composant.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Configuration et retour, Corps de travail, Résumé du composant, Boutons d’action, Familles du compte rendu, Pied de publication, Poignée de fenêtre.

L’action principale est Publier (grisé). Les autres commandes et champs visibles sont Tokens, Composant, Configuration, Créer les règles des composants internes, design-system-v3 connecté.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 20 mots. Les variantes vont de 20 à 20 mots.

Les états regroupés sont `creation-internes`.

### E5. creation-sans-source

Le parcours couvre mode Composant, erreurs et cas vides.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Configuration et retour, Corps de travail, Résumé du composant, Boutons d’action, Liens et lignes du compte rendu, Familles du compte rendu, Pied de publication, Poignée de fenêtre.

L’action principale est Publier (grisé). Les autres commandes et champs visibles sont Tokens, Composant, Configuration, Créer les règles d’usage (grisé), Ouvrir le kit de règles, design-system-v3 connecté.

Les formes de sévérité utilisent aucune classe de ton visible. Un avertissement de cible porte un filet local. Le représentant contient 54 mots. Les variantes vont de 54 à 58 mots.

Les états regroupés sont `creation-sans-source`, `creation-recherche-avance`.

### E6. analyse-en-cours

Le parcours couvre mode Composant.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Configuration et retour, Corps de travail, Résumé du composant, Analyse en cours, Familles du compte rendu, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Publier (grisé). Les autres commandes et champs visibles sont Tokens, Composant, Configuration, design-system-v3 connecté.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 13 mots. Les variantes vont de 13 à 16 mots.

Les états regroupés sont `analyse-en-cours`, `analyse-par-phase`, `analyse-boucle-des-variants`, `publication-en-cours`.

### E7. mesure-de-l-analyse

Le parcours couvre configuration et connexion du dépôt.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Configuration et retour, Onglets de configuration, Réglages immédiats, Informations et trace, Poignée de fenêtre.

L’action principale est Aucune action principale matérialisée par un bouton primaire. Les autres commandes et champs visibles sont Retour, Général, Dépôts, button, Analyse en 4,2 s, Copier la trace.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 100 mots. Les variantes vont de 100 à 100 mots.

Les états regroupés sont `mesure-de-l-analyse`.

### E8. resultat-propre

Le parcours couvre mode Composant, publication (compte rendu).

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Résumé du composant, Familles du compte rendu, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Publier le composant. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, design-system-v3 connecté.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 13 mots. Les variantes vont de 11 à 25 mots.

Les états regroupés sont `resultat-propre`, `resultat-transformations-normales`, `resultat-identique`, `gitlab-pret-a-publier`, `pied-pret`, `pied-sans-sceau`, `pied-sceau-valide`, `pied-declaration-illisible`, `pied-fichier-libre`, `pied-rien-a-publier`.

### E9. composant-modifie-depuis-analyse

Le parcours couvre mode Composant, erreurs et cas vides.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Résumé du composant, Verdict et alerte, Familles du compte rendu, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Publier le composant. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, design-system-v3 connecté.

Les formes de sévérité utilisent `ton-bloquant`. Le représentant contient 27 mots. Les variantes vont de 18 à 44 mots.

Les états regroupés sont `composant-modifie-depuis-analyse`, `export-impossible`, `refus-du-depot`, `config-depot-illisible`, `export-annule`.

### E10. consigne-des-tokens

Le parcours couvre mode Composant, publication (compte rendu).

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Résumé du composant, Carte de diagnostic, Familles du compte rendu, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Publier le composant. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, design-system-v3 connecté.

Les formes de sévérité utilisent `ton-verifier`. Le représentant contient 53 mots. Les variantes vont de 53 à 53 mots.

Les états regroupés sont `consigne-des-tokens`, `gitlab-composant-avant-les-tokens`.

### E11. doublon-pull-request

Le parcours couvre mode Composant, publication (demande de fusion et compte rendu), erreurs et cas vides.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Résumé du composant, Familles du compte rendu, Liens et lignes du compte rendu, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Publier (grisé). Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Ouvrir la pull request de src/components/Button/Button.contract.json, design-system-v3 connecté.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 22 mots. Les variantes vont de 22 à 22 mots.

Les états regroupés sont `doublon-pull-request`.

### E12. echec-github-repli-local

Le parcours couvre mode Composant, publication (téléchargement local, compte rendu), erreurs et cas vides.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Résumé du composant, Verdict et alerte, Familles du compte rendu, Liens et lignes du compte rendu, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Réessayer la publication. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, design-system-v3 connecté.

Les formes de sévérité utilisent `ton-bloquant`. Le représentant contient 61 mots. Les variantes vont de 61 à 67 mots.

Les états regroupés sont `echec-github-repli-local`, `gitlab-echec-publication`.

### E13. depot-non-configure

Le parcours couvre mode Composant.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Configuration et retour, Corps de travail, Résumé du composant, Familles du compte rendu, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Télécharger (grisé). Les autres commandes et champs visibles sont Tokens, Composant, Configuration, button.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 17 mots. Les variantes vont de 17 à 17 mots.

Les états regroupés sont `depot-non-configure`.

### E14. export-sans-depot

Le parcours couvre mode Composant, publication (téléchargement local), erreurs et cas vides.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Résumé du composant, Familles du compte rendu, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Télécharger le contrat. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, button.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 20 mots. Les variantes vont de 20 à 20 mots.

Les états regroupés sont `export-sans-depot`, `pied-repli-sans-depot`.

### E15. fichier-sans-tokens

Le parcours couvre mode Tokens, erreurs et cas vides.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Publier (grisé). Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, design-system-v3 connecté.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 10 mots. Les variantes vont de 10 à 10 mots.

Les états regroupés sont `fichier-sans-tokens`.

### E16. ecran-sans-tokens

Le parcours couvre mode Composant, erreurs et cas vides.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Configuration et retour, Corps de travail, Résumé du composant, Familles du compte rendu, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Publier (grisé). Les autres commandes et champs visibles sont Configuration, design-system-v3 connecté.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 8 mots. Les variantes vont de 8 à 8 mots.

Les états regroupés sont `ecran-sans-tokens`.

### E17. connexion-en-cours

Le parcours couvre mode Composant.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Configuration et retour, Corps de travail, Résumé du composant, Familles du compte rendu, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Publier (grisé). Les autres commandes et champs visibles sont Tokens, Composant, Configuration, design-system-v3 : Connexion….

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 11 mots. Les variantes vont de 8 à 13 mots.

Les états regroupés sont `connexion-en-cours`, `connexion-jeton-refuse`, `gitlab-connecte`, `travail-export-local`, `pastille-nom-long`, `pied-en-cours`.

### E18. export-tokens-reussi

Le parcours couvre mode Tokens, publication.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Configuration et retour, Corps de travail, Liste des collections et libraries, Carte de collection ou de library, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Publication… (grisé). Les autres commandes et champs visibles sont Tokens, Composant, Configuration, Exporter la collection brands (grisé), brands 43 variables · Clair, Sombre, Exporter la collection primitives (grisé), primitives 43 variables · Clair, Sombre, Exporter la collection theme (grisé), theme 42 variables · Clair, Sombre, design-system-v3 connecté.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 29 mots. Les variantes vont de 29 à 29 mots.

Les états regroupés sont `export-tokens-reussi`, `tokens-points-a-corriger`.

### E19. erreur-ui

Le parcours couvre mode Tokens, erreurs et cas vides.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Carte de collection ou de library, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Publier (grisé). Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Exporter la collection brands, brands 43 variables · Clair, Sombre, Exporter la collection primitives, primitives 43 variables · Clair, Sombre, Exporter la collection theme, theme 42 variables · Clair, Sombre, design-system-v3 connecté.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 30 mots. Les variantes vont de 30 à 30 mots.

Les états regroupés sont `erreur-ui`.

### E20. configuration-onglet-general

Le parcours couvre configuration et connexion du dépôt.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Configuration et retour, Onglets de configuration, Réglages immédiats, Informations et trace, Poignée de fenêtre.

L’action principale est Aucune action principale matérialisée par un bouton primaire. Les autres commandes et champs visibles sont Retour, Général, Dépôts, button.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 54 mots. Les variantes vont de 54 à 54 mots.

Les états regroupés sont `configuration-onglet-general`, `general-export-local-active`.

### E21. general-format-tokens

Le parcours couvre configuration et connexion du dépôt.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Configuration et retour, Onglets de configuration, Réglages immédiats, Informations et trace, Poignée de fenêtre.

L’action principale est Aucune action principale matérialisée par un bouton primaire. Les autres commandes et champs visibles sont Retour, Général, Dépôts, button.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 54 mots. Les variantes vont de 54 à 54 mots.

Les états regroupés sont `general-format-tokens`.

### E22. depots-aucun

Le parcours couvre configuration et connexion du dépôt, erreurs et cas vides.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Configuration et retour, Onglets de configuration, Boutons d’action, Poignée de fenêtre.

L’action principale est Ajouter un dépôt. Les autres commandes et champs visibles sont Retour, Général, Dépôts, Ajouter un dépôt.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 31 mots. Les variantes vont de 31 à 31 mots.

Les états regroupés sont `depots-aucun`.

### E23. depots-illisibles

Le parcours couvre configuration et connexion du dépôt, erreurs et cas vides.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Configuration et retour, Onglets de configuration, Boutons d’action, Poignée de fenêtre.

L’action principale est Réinitialiser la liste. Les autres commandes et champs visibles sont Retour, Général, Dépôts, Réinitialiser la liste.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 58 mots. Les variantes vont de 58 à 58 mots.

Les états regroupés sont `depots-illisibles`.

### E24. depots-trois-deux-forges

Le parcours couvre configuration et connexion du dépôt.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Configuration et retour, Onglets de configuration, Boutons d’action, Liste des dépôts, Carte de dépôt, Poignée de fenêtre.

L’action principale est Ajouter un dépôt. Les autres commandes et champs visibles sont Retour, Général, Dépôts, Ajouter un dépôt, design-system-v3, design-system, Se connecter, recette-web.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 32 mots. Les variantes vont de 32 à 32 mots.

Les états regroupés sont `depots-trois-deux-forges`.

### E25. depots-nouveau-erreurs

Le parcours couvre configuration et connexion du dépôt, erreurs et cas vides.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Configuration et retour, Onglets de configuration, Boutons d’action, Liste des dépôts, Carte de dépôt, Champs du dépôt, Poignée de fenêtre.

L’action principale est Enregistrer. Les autres commandes et champs visibles sont Retour, Général, Dépôts, Ajouter un dépôt, Nouveau dépôt, https://github.com/mon-org/design-system-v3, main, password, Supprimer.

Les formes de sévérité utilisent aucune classe de ton visible. Les erreurs de champ sont affichées sous les champs. Le représentant contient 78 mots. Les variantes vont de 78 à 78 mots.

Les états regroupés sont `depots-nouveau-erreurs`.

### E26. depots-doublon

Le parcours couvre configuration et connexion du dépôt, erreurs et cas vides.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Configuration et retour, Onglets de configuration, Boutons d’action, Liste des dépôts, Carte de dépôt, Champs du dépôt, Poignée de fenêtre.

L’action principale est Enregistrer. Les autres commandes et champs visibles sont Retour, Général, Dépôts, Ajouter un dépôt, design-system-v3, Nouveau dépôt, https://github.com/mon-org/design-system-v3, main, password, Supprimer.

Les formes de sévérité utilisent aucune classe de ton visible. Les erreurs de champ sont affichées sous les champs. Le représentant contient 70 mots. Les variantes vont de 70 à 70 mots.

Les états regroupés sont `depots-doublon`.

### E27. depots-actif-deplie

Le parcours couvre configuration et connexion du dépôt.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Configuration et retour, Onglets de configuration, Boutons d’action, Liste des dépôts, Carte de dépôt, Champs du dépôt, Poignée de fenêtre.

L’action principale est Enregistrer. Les autres commandes et champs visibles sont Retour, Général, Dépôts, Ajouter un dépôt, design-system-v3, https://github.com/mon-org/design-system-v3, main, Token enregistré. Laissez ce champ vide pour le conserver., Supprimer.

Les formes de sévérité utilisent aucune classe de ton visible. Les erreurs de champ sont affichées sous les champs. Le représentant contient 74 mots. Les variantes vont de 74 à 76 mots.

Les états regroupés sont `depots-actif-deplie`, `depots-suppression-confirmation`.

### E28. depots-actif-jeton-refuse

Le parcours couvre configuration et connexion du dépôt, publication (compte rendu), erreurs et cas vides.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Configuration et retour, Onglets de configuration, Boutons d’action, Liste des dépôts, Carte de dépôt, Champs du dépôt, Poignée de fenêtre.

L’action principale est Enregistrer. Les autres commandes et champs visibles sont Retour, Général, Dépôts, Ajouter un dépôt, design-system-v3, https://github.com/mon-org/design-system-v3, main, Token enregistré. Laissez ce champ vide pour le conserver., Supprimer.

Les formes de sévérité utilisent aucune classe de ton visible. Les erreurs de champ sont affichées sous les champs. Le représentant contient 74 mots. Les variantes vont de 74 à 134 mots.

Les états regroupés sont `depots-actif-jeton-refuse`, `gitlab-depots-actif-introuvable`.

### E29. depots-aucun-actif

Le parcours couvre configuration et connexion du dépôt, erreurs et cas vides.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Configuration et retour, Onglets de configuration, Boutons d’action, Liste des dépôts, Carte de dépôt, Poignée de fenêtre.

L’action principale est Ajouter un dépôt. Les autres commandes et champs visibles sont Retour, Général, Dépôts, Ajouter un dépôt, design-system-v3, Se connecter, recette-web.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 30 mots. Les variantes vont de 30 à 30 mots.

Les états regroupés sont `depots-aucun-actif`.

### E30. depots-export-local

Le parcours couvre configuration et connexion du dépôt, publication (téléchargement local).

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Configuration et retour, Onglets de configuration, Boutons d’action, Liste des dépôts, Carte de dépôt, Poignée de fenêtre.

L’action principale est Ajouter un dépôt. Les autres commandes et champs visibles sont Retour, Général, Dépôts, Ajouter un dépôt, design-system-v3, Se connecter, design-system, recette-web.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 46 mots. Les variantes vont de 46 à 46 mots.

Les états regroupés sont `depots-export-local`.

### E31. export-local-termine

Le parcours couvre mode Composant, publication (téléchargement local).

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Résumé du composant, Familles du compte rendu, Liens et lignes du compte rendu, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Télécharger (grisé). Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, button.

Les formes de sévérité utilisent `ton-tenu`. Le représentant contient 21 mots. Les variantes vont de 21 à 21 mots.

Les états regroupés sont `export-local-termine`.

### E32. destination-changee

Le parcours couvre mode Composant, erreurs et cas vides.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Configuration et retour, Corps de travail, Résumé du composant, Verdict et alerte, Familles du compte rendu, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Publier (grisé). Les autres commandes et champs visibles sont Tokens, Composant, Configuration, design-system connecté.

Les formes de sévérité utilisent `ton-bloquant`. Le représentant contient 26 mots. Les variantes vont de 26 à 26 mots.

Les états regroupés sont `destination-changee`.

### E33. gitlab-composant-sans-consigne-tokens

Le parcours couvre mode Composant, publication (compte rendu), erreurs et cas vides.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Actualiser, Configuration et retour, Corps de travail, Résumé du composant, Familles du compte rendu, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Publier le composant. Les autres commandes et champs visibles sont Actualiser, Configuration, design-system connecté.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 11 mots. Les variantes vont de 11 à 11 mots.

Les états regroupés sont `gitlab-composant-sans-consigne-tokens`.

### E34. gitlab-merge-request-creee

Le parcours couvre mode Composant, publication (demande de fusion et compte rendu).

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Résumé du composant, Familles du compte rendu, Liens et lignes du compte rendu, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Publier (grisé). Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Ouvrir la merge request de guidelines/components/Button/Button.contract.json, design-system connecté.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 23 mots. Les variantes vont de 23 à 23 mots.

Les états regroupés sont `gitlab-merge-request-creee`.

### E35. pied-resultat

Le parcours couvre mode Composant, publication (vérification avant envoi, demande de fusion et compte rendu, compte rendu).

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Résumé du composant, Familles du compte rendu, Liens et lignes du compte rendu, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Publier (grisé). Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Ouvrir la pull request de src/components/Button/Button.contract.json, design-system-v3 connecté.

Les formes de sévérité utilisent `ton-tenu`. Le représentant contient 18 mots. Les variantes vont de 18 à 18 mots.

Les états regroupés sont `pied-resultat`.

### E36. pied-alerte-choix

Le parcours couvre mode Tokens, publication (vérification avant envoi).

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Verdict et alerte, Carte de collection ou de library, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Télécharger. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Exporter la collection brands, brands 43 variables · Clair, Sombre, Exporter la collection primitives, primitives 43 variables · Clair, Sombre, Exporter la collection theme, theme 42 variables · Clair, Sombre, tokens.json.

Les formes de sévérité utilisent `ton-info`, `ton-verifier`. Le représentant contient 87 mots. Les variantes vont de 87 à 87 mots.

Les états regroupés sont `pied-alerte-choix`.

### E37. pied-aucune-collection

Le parcours couvre mode Tokens, publication (vérification avant envoi), erreurs et cas vides.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Carte de collection ou de library, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Télécharger (grisé). Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Exporter la collection brands, brands 43 variables · non publiée, Exporter la collection primitives, primitives 43 variables · non publiée, Exporter la collection theme, theme 42 variables · non publiée, tokens.json.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 36 mots. Les variantes vont de 36 à 40 mots.

Les états regroupés sont `pied-aucune-collection`, `tokens-collections`, `tokens-collection-ecartee`, `tokens-dossier-ecarte`, `tokens-lecture-worker`.

### E38. pied-choix-non-lu

Le parcours couvre mode Tokens, publication (vérification avant envoi), erreurs et cas vides.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Carte de collection ou de library, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Télécharger (grisé). Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Exporter la collection brands (grisé), brands 43 variables · Clair, Sombre, Exporter la collection primitives (grisé), primitives 43 variables · Clair, Sombre, Exporter la collection theme (grisé), theme 42 variables · Clair, Sombre, tokens.json, Télécharger.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 50 mots. Les variantes vont de 46 à 50 mots.

Les états regroupés sont `pied-choix-non-lu`, `pied-depot-non-lu`.

### E39. composant-b-pret

Le parcours couvre mode Composant, publication (vérification avant envoi).

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Résumé du composant, Verdict et alerte, Contrôles du composant, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Publier le composant. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, design-system-v3 connecté.

Les formes de sévérité utilisent `ton-tenu`. Le représentant contient 51 mots. Les variantes vont de 51 à 91 mots.

Les états regroupés sont `composant-b-pret`, `composant-c-refus`, `composant-c-consigne`, `composant-s-echec`, `composant-s-identique`, `composant-calque-apres-analyse`.

### E40. composant-b-local

Le parcours couvre mode Composant, publication (téléchargement local).

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Résumé du composant, Verdict et alerte, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Télécharger le contrat. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Button.contract.json.

Les formes de sévérité utilisent `ton-tenu`. Le représentant contient 42 mots. Les variantes vont de 42 à 42 mots.

Les états regroupés sont `composant-b-local`.

### E41. composant-s1

Le parcours couvre mode Composant, publication (demande de fusion et compte rendu).

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Résumé du composant, Verdict et alerte, Boutons d’action, Pied de publication, Poignée de fenêtre.

L’action principale est Publier (grisé). Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Ouvrir la merge request de src/components/Button/Button.contract.json, design-system connecté.

Les formes de sévérité utilisent `ton-tenu`. Le représentant contient 49 mots. Les variantes vont de 49 à 49 mots.

Les états regroupés sont `composant-s1`.

### E42. composant-s-cours

Le parcours couvre mode Composant, publication (attente de publication).

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Configuration et retour, Corps de travail, Résumé du composant, Analyse en cours, Étapes de publication, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Publication… (grisé). Les autres commandes et champs visibles sont Tokens, Composant, Configuration, design-system-v3 connecté.

Les formes de sévérité utilisent `ton-tenu`. Le représentant contient 26 mots. Les variantes vont de 26 à 26 mots.

Les états regroupés sont `composant-s-cours`.

### E43. tokens-collection-depliee

Le parcours couvre mode Tokens.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Carte de collection ou de library, Dossiers, modes et extensions, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Télécharger. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Exporter la collection brands, brands 43 variables · Clair, Sombre, Exporter la collection primitives, primitives 43 variables · Clair, Sombre, Exporter la collection theme, theme 42 variables · Clair, Sombre, Texte, Fond, Clair (grisé), Sombre, Marque, Filiale, tokens.json.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 49 mots. Les variantes vont de 49 à 49 mots.

Les états regroupés sont `tokens-collection-depliee`.

### E44. tokens-dossier-cite

Le parcours couvre mode Tokens.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Carte de collection ou de library, Dossiers, modes et extensions, Verdict et alerte, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Télécharger. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Exporter la collection brands, brands 43 variables · Clair, Sombre, Exporter la collection primitives, primitives 43 variables · Clair, Sombre, Exporter la collection theme, theme 30 variables sur 42 · Clair, Sombre, Texte, Fond, Clair (grisé), Sombre, Marque, Filiale, tokens.json.

Les formes de sévérité utilisent `ton-info`. Le représentant contient 59 mots. Les variantes vont de 59 à 59 mots.

Les états regroupés sont `tokens-dossier-cite`.

### E45. tokens-axe-declare

Le parcours couvre mode Tokens.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Carte de collection ou de library, Dossiers, modes et extensions, Verdict et alerte, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Publier. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Exporter la collection brands, brands 43 variables · Clair, Sombre, Exporter la collection primitives, primitives 43 variables · Clair, Sombre, Exporter la collection theme (grisé), theme 30 variables sur 42 · Clair, Sombre, Texte, Fond (grisé), Clair (grisé), Sombre (grisé), Marque, Filiale, Aucun dépôt.

Les formes de sévérité utilisent `ton-info`. Le représentant contient 51 mots. Les variantes vont de 51 à 51 mots.

Les états regroupés sont `tokens-axe-declare`.

### E46. tokens-constat-collection

Le parcours couvre mode Tokens, erreurs et cas vides.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Carte de collection ou de library, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Télécharger. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Exporter la collection brands, brands 43 variables · Clair, Sombre, Exporter la collection primitives, primitives 43 variables · Clair, Sombre, Exporter la collection theme, theme 42 variables · Clair, Sombre 1, tokens.json.

Les formes de sévérité utilisent `ton-bloquant`. Le représentant contient 39 mots. Les variantes vont de 39 à 39 mots.

Les états regroupés sont `tokens-constat-collection`.

### E47. tokens-collections-apparues

Le parcours couvre mode Tokens.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Verdict et alerte, Carte de collection ou de library, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Télécharger. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Exporter la collection brands, brands 43 variables · Clair, Sombre, Exporter la collection primitives, primitives 43 variables · Clair, Sombre, Exporter la collection theme, theme 42 variables · Clair, Sombre, tokens.json.

Les formes de sévérité utilisent `ton-info`. Le représentant contient 65 mots. Les variantes vont de 51 à 65 mots.

Les états regroupés sont `tokens-collections-apparues`, `tokens-choix-different`.

### E48. tokens-library-decochee

Le parcours couvre mode Tokens.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Carte de collection ou de library, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Télécharger. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Exporter la collection brands, brands 43 variables · Clair, Sombre, Exporter la collection primitives, primitives 43 variables · Clair, Sombre, Exporter la collection theme, theme 42 variables · Clair, Sombre, Exporter la library Fondations inventées, Fondations inventéeslibrary 62 variables citées · non publiée, tokens.json.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 47 mots. Les variantes vont de 47 à 47 mots.

Les états regroupés sont `tokens-library-decochee`, `tokens-library-cochee`, `tokens-contenu-construit`, `tokens-changements-aucune`.

### E49. tokens-library-conflit-prefixe

Le parcours couvre mode Tokens, erreurs et cas vides.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Carte de collection ou de library, Carte de diagnostic, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Télécharger. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Exporter la collection brands, brands 43 variables · Clair, Sombre 1, Exporter la collection primitives, primitives 43 variables · Clair, Sombre, Exporter la collection theme, theme 42 variables · Clair, Sombre, Exporter la library Fondations inventées, Fondations inventéeslibrary 62 variables citées · 1 mode 1, tokens.json.

Les formes de sévérité utilisent `ton-bloquant`. Le représentant contient 112 mots. Les variantes vont de 112 à 112 mots.

Les états regroupés sont `tokens-library-conflit-prefixe`.

### E50. tokens-changements-demande

Le parcours couvre mode Tokens.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Changements de tokens, Carte de collection ou de library, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Télécharger. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Changements depuis la dernière publication 52, Exporter la collection brands, brands 43 variables · Clair, Sombre, Exporter la collection primitives, primitives 43 variables · Clair, Sombre, Exporter la collection theme, theme 42 variables · Clair, Sombre, Exporter la library Fondations inventées, Fondations inventéeslibrary 62 variables citées · non publiée, tokens.json.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 53 mots. Les variantes vont de 53 à 53 mots.

Les états regroupés sont `tokens-changements-demande`.

### E51. tokens-changements-contrats-cites

Le parcours couvre mode Tokens.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Changements de tokens, Point de valeur modifiée, Carte de collection ou de library, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Publier. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Changements depuis la dernière publication 2, Tout 2, Modifiées 0, Renommées 1, Nouvelles 0, Retirées 1, Exporter la collection brands, brands 43 variables · Clair, Sombre, Exporter la collection primitives, primitives 43 variables · Clair, Sombre, Exporter la collection theme, theme 42 variables · Clair, Sombre, Exporter la library Fondations inventées, Fondations inventéeslibrary 62 variables citées · non publiée, design-system-v3 connecté.

Les formes de sévérité utilisent `ton-verifier`. Le représentant contient 65 mots. Les variantes vont de 65 à 65 mots.

Les états regroupés sont `tokens-changements-contrats-cites`.

### E52. tokens-changements-contrats-plafond

Le parcours couvre mode Tokens.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Changements de tokens, Verdict et alerte, Point de valeur modifiée, Carte de collection ou de library, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Publier. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Changements depuis la dernière publication 52, Tout 52, Modifiées 4, Renommées 1, Nouvelles 2, Retirées 45, Exporter la collection brands, brands 43 variables · Clair, Sombre, Exporter la collection primitives, primitives 43 variables · Clair, Sombre, Exporter la collection theme, theme 42 variables · Clair, Sombre, Exporter la library Fondations inventées, Fondations inventéeslibrary 62 variables citées · non publiée, design-system-v3 connecté.

Les formes de sévérité utilisent `ton-info`. Le représentant contient 122 mots. Les variantes vont de 119 à 122 mots.

Les états regroupés sont `tokens-changements-contrats-plafond`, `tokens-changements-contrats-forge`.

### E53. tokens-changements-depliee

Le parcours couvre mode Tokens.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Changements de tokens, Point de valeur modifiée, Carte de collection ou de library, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Télécharger. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Changements depuis la dernière publication 52, Tout 52, Modifiées 4, Renommées 1, Nouvelles 2, Retirées 45, Exporter la collection brands, brands 43 variables · Clair, Sombre, Exporter la collection primitives, primitives 43 variables · Clair, Sombre, Exporter la collection theme, theme 42 variables · Clair, Sombre, Exporter la library Fondations inventées, Fondations inventéeslibrary 62 variables citées · non publiée, tokens.json.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 107 mots. Les variantes vont de 107 à 107 mots.

Les états regroupés sont `tokens-changements-depliee`.

### E54. tokens-changements-modifiees

Le parcours couvre mode Tokens.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Changements de tokens, Point de valeur modifiée, Carte de collection ou de library, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Télécharger. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Changements depuis la dernière publication 52, Tout 52, Modifiées 4, Renommées 1, Nouvelles 2, Retirées 45, Exporter la collection brands, brands 43 variables · Clair, Sombre, Exporter la collection primitives, primitives 43 variables · Clair, Sombre, Exporter la collection theme, theme 42 variables · Clair, Sombre, Exporter la library Fondations inventées, Fondations inventéeslibrary 62 variables citées · non publiée, tokens.json.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 88 mots. Les variantes vont de 88 à 88 mots.

Les états regroupés sont `tokens-changements-modifiees`.

### E55. tokens-changements-renommees

Le parcours couvre mode Tokens.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Changements de tokens, Point de valeur modifiée, Carte de collection ou de library, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Télécharger. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Changements depuis la dernière publication 52, Tout 52, Modifiées 4, Renommées 1, Nouvelles 2, Retirées 45, Exporter la collection brands, brands 43 variables · Clair, Sombre, Exporter la collection primitives, primitives 43 variables · Clair, Sombre, Exporter la collection theme, theme 42 variables · Clair, Sombre, Exporter la library Fondations inventées, Fondations inventéeslibrary 62 variables citées · non publiée, tokens.json.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 70 mots. Les variantes vont de 70 à 70 mots.

Les états regroupés sont `tokens-changements-renommees`.

### E56. tokens-changements-nouvelles

Le parcours couvre mode Tokens.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Changements de tokens, Point de valeur modifiée, Carte de collection ou de library, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Télécharger. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Changements depuis la dernière publication 52, Tout 52, Modifiées 4, Renommées 1, Nouvelles 2, Retirées 45, Exporter la collection brands, brands 43 variables · Clair, Sombre, Exporter la collection primitives, primitives 43 variables · Clair, Sombre, Exporter la collection theme, theme 42 variables · Clair, Sombre, Exporter la library Fondations inventées, Fondations inventéeslibrary 62 variables citées · non publiée, tokens.json.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 75 mots. Les variantes vont de 75 à 75 mots.

Les états regroupés sont `tokens-changements-nouvelles`.

### E57. tokens-changements-retirees

Le parcours couvre mode Tokens.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Changements de tokens, Point de valeur modifiée, Carte de collection ou de library, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Télécharger. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Changements depuis la dernière publication 52, Tout 52, Modifiées 4, Renommées 1, Nouvelles 2, Retirées 45, Exporter la collection brands, brands 43 variables · Clair, Sombre, Exporter la collection primitives, primitives 43 variables · Clair, Sombre, Exporter la collection theme, theme 42 variables · Clair, Sombre, Exporter la library Fondations inventées, Fondations inventéeslibrary 62 variables citées · non publiée, tokens.json.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 75 mots. Les variantes vont de 75 à 75 mots.

Les états regroupés sont `tokens-changements-retirees`.

### E58. tokens-changements-replie

Le parcours couvre mode Tokens, publication (téléchargement local).

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Changements de tokens, Point de valeur modifiée, Boutons d’action, Carte de collection ou de library, Pied de publication, Poignée de fenêtre.

L’action principale est Télécharger. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Changements depuis la dernière publication 8, Tout 8, Modifiées 8, Renommées 0, Nouvelles 0, Retirées 0, Afficher 3 autres changements, Exporter la collection brands, brands 43 variables · Clair, Sombre, Exporter la collection primitives, primitives 43 variables · Clair, Sombre, Exporter la collection theme, theme 42 variables · Clair, Sombre, Exporter la library Fondations inventées, Fondations inventéeslibrary 62 variables citées · non publiée, tokens.json.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 95 mots. Les variantes vont de 95 à 109 mots.

Les états regroupés sont `tokens-changements-replie`, `tokens-changements-replie-deplie`.

### E59. tokens-changements-rien-a-publier

Le parcours couvre mode Tokens, publication.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Changements de tokens, Carte de collection ou de library, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Télécharger. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Exporter la collection brands, brands 43 variables · Clair, Sombre, Exporter la collection primitives, primitives 43 variables · Clair, Sombre, Exporter la collection theme, theme 42 variables · Clair, Sombre, Exporter la library Fondations inventées, Fondations inventéeslibrary 62 variables citées · non publiée, tokens.json.

Les formes de sévérité utilisent `ton-tenu`. Le représentant contient 53 mots. Les variantes vont de 53 à 54 mots.

Les états regroupés sont `tokens-changements-rien-a-publier`, `tokens-changements-historique`, `tokens-changements-poste-identique`.

### E60. tokens-changements-historique-liste

Le parcours couvre mode Tokens.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Changements de tokens, Point de valeur modifiée, Carte de collection ou de library, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Télécharger. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Changements depuis la dernière publication 52, Tout 52, Modifiées 4, Renommées 1, Nouvelles 2, Retirées 45, Exporter la collection brands, brands 43 variables · Clair, Sombre, Exporter la collection primitives, primitives 43 variables · Clair, Sombre, Exporter la collection theme, theme 42 variables · Clair, Sombre, Exporter la library Fondations inventées, Fondations inventéeslibrary 62 variables citées · non publiée, tokens.json.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 113 mots. Les variantes vont de 113 à 114 mots.

Les états regroupés sont `tokens-changements-historique-liste`, `tokens-changements-poste`.

### E61. tokens-changements-historique-non-lu-poste

Le parcours couvre mode Tokens, erreurs et cas vides.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Changements de tokens, Verdict et alerte, Boutons d’action, Point de valeur modifiée, Carte de collection ou de library, Pied de publication, Poignée de fenêtre.

L’action principale est Télécharger. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Changements depuis la dernière publication 52, Tout 52, Modifiées 4, Renommées 1, Nouvelles 2, Retirées 45, Exporter la collection brands, brands 43 variables · Clair, Sombre, Exporter la collection primitives, primitives 43 variables · Clair, Sombre, Exporter la collection theme, theme 42 variables · Clair, Sombre, Exporter la library Fondations inventées, Fondations inventéeslibrary 62 variables citées · non publiée, tokens.json.

Les formes de sévérité utilisent `ton-info`. Le représentant contient 125 mots. Les variantes vont de 125 à 125 mots.

Les états regroupés sont `tokens-changements-historique-non-lu-poste`.

### E62. tokens-changements-historique-non-lu

Le parcours couvre mode Tokens, erreurs et cas vides.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Changements de tokens, Verdict et alerte, Boutons d’action, Carte de collection ou de library, Pied de publication, Poignée de fenêtre.

L’action principale est Télécharger. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Exporter la collection brands, brands 43 variables · Clair, Sombre, Exporter la collection primitives, primitives 43 variables · Clair, Sombre, Exporter la collection theme, theme 42 variables · Clair, Sombre, Exporter la library Fondations inventées, Fondations inventéeslibrary 62 variables citées · non publiée, tokens.json.

Les formes de sévérité utilisent `ton-info`. Le représentant contient 58 mots. Les variantes vont de 58 à 58 mots.

Les états regroupés sont `tokens-changements-historique-non-lu`.

### E63. tokens-changements-poste-trop-grand

Le parcours couvre mode Tokens.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Changements de tokens, Verdict et alerte, Carte de collection ou de library, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Télécharger. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Exporter la collection brands, brands 43 variables · Clair, Sombre, Exporter la collection primitives, primitives 43 variables · Clair, Sombre, Exporter la collection theme, theme 42 variables · Clair, Sombre, Exporter la library Fondations inventées, Fondations inventéeslibrary 62 variables citées · non publiée, tokens.json.

Les formes de sévérité utilisent `ton-info`. Le représentant contient 69 mots. Les variantes vont de 69 à 69 mots.

Les états regroupés sont `tokens-changements-poste-trop-grand`.

### E64. tokens-avertissements

Le parcours couvre mode Tokens.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Verdict et alerte, Changements de tokens, Carte de collection ou de library, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Télécharger. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Changements depuis la dernière publication 52, Exporter la collection brands, brands 43 variables · Clair, Sombre, Exporter la collection primitives, primitives 43 variables · Clair, Sombre, Exporter la collection theme, theme 42 variables · Clair, Sombre, Exporter la library Fondations inventées, Fondations inventéeslibrary 62 variables citées · non publiée, tokens.json.

Les formes de sévérité utilisent `ton-verifier`. Le représentant contient 95 mots. Les variantes vont de 95 à 95 mots.

Les états regroupés sont `tokens-avertissements`.

### E65. tokens-points-bloquants

Le parcours couvre mode Tokens, publication (compte rendu), erreurs et cas vides.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Carte de diagnostic, Changements de tokens, Carte de collection ou de library, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Télécharger (grisé). Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Changements depuis la dernière publication 52, Exporter la collection brands, brands 43 variables · Clair, Sombre, Exporter la collection primitives, primitives 43 variables · Clair, Sombre, Exporter la collection theme, theme 42 variables · Clair, Sombre, Exporter la library Fondations inventées, Fondations inventéeslibrary 62 variables citées · non publiée, tokens.json.

Les formes de sévérité utilisent `ton-bloquant`. Le représentant contient 90 mots. Les variantes vont de 90 à 90 mots.

Les états regroupés sont `tokens-points-bloquants`.

### E66. tokens-ouverture-depot

Le parcours couvre mode Tokens.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Changements de tokens, Carte de collection ou de library, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Publier. Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Changements depuis la dernière publication 52, Exporter la collection brands, brands 43 variables · Clair, Sombre, Exporter la collection primitives, primitives 43 variables · Clair, Sombre, Exporter la collection theme, theme 42 variables · Clair, Sombre, Exporter la library Fondations inventées, Fondations inventéeslibrary 62 variables citées · non publiée, design-system-v3 connecté.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 45 mots. Les variantes vont de 45 à 45 mots.

Les états regroupés sont `tokens-ouverture-depot`.

### E67. tokens-publication-faite

Le parcours couvre mode Tokens, publication (demande de fusion et compte rendu).

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Configuration et retour, Corps de travail, Liste des collections et libraries, Carte de collection ou de library, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Publication… (grisé). Les autres commandes et champs visibles sont Tokens, Composant, Configuration, Exporter la collection brands (grisé), brands 43 variables · Clair, Sombre, Exporter la collection primitives (grisé), primitives 43 variables · Clair, Sombre, Exporter la collection theme (grisé), theme 42 variables · Clair, Sombre, Exporter la library Fondations inventées (grisé), Fondations inventéeslibrary 62 variables citées · non publiée, design-system-v3 connecté.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 38 mots. Les variantes vont de 37 à 38 mots.

Les états regroupés sont `tokens-publication-faite`, `tokens-telechargement-fait`.

### E68. tokens-library-illisible

Le parcours couvre mode Tokens, erreurs et cas vides.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Actualiser, Configuration et retour, Corps de travail, Liste des collections et libraries, Carte de diagnostic, Carte de collection ou de library, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Télécharger (grisé). Les autres commandes et champs visibles sont Tokens, Composant, Actualiser, Configuration, Exporter la collection brands, brands 43 variables · Clair, Sombre, Exporter la collection primitives, primitives 43 variables · Clair, Sombre, Exporter la collection theme, theme 42 variables · Clair, Sombre, Exporter la library Fondations inventées, Fondations inventéeslibrary 62 variables citées · non publiée, tokens.json.

Les formes de sévérité utilisent `ton-bloquant`. Le représentant contient 103 mots. Les variantes vont de 103 à 103 mots.

Les états regroupés sont `tokens-library-illisible`.

### E69. pied-cible-illisible

Le parcours couvre mode Tokens, publication (vérification avant envoi), erreurs et cas vides.

Les zones suivent cet ordre, du haut vers le bas. Barre du haut, Bascule des modes, Configuration et retour, Corps de travail, Liste des collections et libraries, Carte de collection ou de library, Pied de publication, Boutons d’action, Poignée de fenêtre.

L’action principale est Publication… (grisé). Les autres commandes et champs visibles sont Tokens, Composant, Configuration, Exporter la collection brands (grisé), brands 43 variables · Clair, Sombre, Exporter la collection primitives (grisé), primitives 43 variables · Clair, Sombre, Exporter la collection theme (grisé), theme 42 variables · Clair, Sombre, tokens.json.

Les formes de sévérité utilisent aucune classe de ton visible. Le représentant contient 37 mots. Les variantes vont de 37 à 37 mots.

Les états regroupés sont `pied-cible-illisible`.

## 3. Les gestes jusqu’à la publication

Un clic, une saisie complète et un choix comptent chacun pour un geste. L’ouverture du plugin sert de point de départ. Le compte ne comprend pas l’attente, l’ouverture automatique de la demande dans le navigateur, ni les gestes de dessin effectués avant l’ouverture. Une branche déjà remplie avec `main` ne demande pas de saisie.

| Mode et cas | Compte minimal dans le plugin | Écrans traversés |
| --- | --- | --- |
| Composant, premier dépôt | 8 gestes | Composant analysé → Configuration / Général → Dépôts vides → carte Nouveau dépôt → dépôt enregistré → Composant analysé → publication → résultat |
| Tokens, premier dépôt | 8 gestes | Collections → Configuration / Général → Dépôts vides → carte Nouveau dépôt → dépôt enregistré → Collections et contenu vérifié → publication → résultat attendu par le code |
| Composant, dépôt configuré | 1 geste | Composant analysé → publication → résultat |
| Tokens, dépôt configuré | 1 geste | Collections et contenu vérifié → publication → résultat attendu par le code |

Le premier usage compte Configuration (1), Dépôts (1), Ajouter un dépôt (1), saisir l’URL (1), saisir le jeton (1), Enregistrer (1), Retour (1), Publier (1). `packages/plugin-exporter/src/ui/components/CarteDepot.ts` remplit la branche avec `main` à la ligne 185. Son gestionnaire Enregistrer valide puis envoie les champs aux lignes 249 à 267. `packages/plugin-exporter/src/ui/components/ListeDesDepots.ts` ajoute la carte et place le focus dans son premier champ aux lignes 123 à 134. Le premier dépôt devient actif hors export local selon `packages/plugin-exporter/SPEC.md`, partie 3.

Ces minima supposent une connexion réussie, un contenu modifié, le mode voulu à l’ouverture et aucun refus. Le composant est sélectionné avant l’ouverture et possède déjà un sceau valide si le fichier le demande. Le choix initial de tokens convient au designer. `packages/plugin-exporter/SPEC.md`, lignes 62 à 75, décrit le mode initial et l’analyse automatique. `packages/plugin-exporter/src/ui/index.ts`, lignes 315 à 325, déclenche la publication en un appel.

Sélectionner un composant après l’ouverture ajoute un geste Figma. Changer de mode ajoute un clic. Modifier la branche ajoute une saisie. Chaque case modifiée ajoute un geste. Déplier une collection ajoute un clic avant ses choix. La création du jeton sur la forge, la validation préalable dans Architect et la correction des refus ont un nombre de gestes non établi par cette galerie.

Les témoins de configuration sont `depots-aucun`, `depots-nouveau-erreurs` et `depots-actif-deplie`. Les témoins de départ sont `composant-b-pret` et `tokens-ouverture-depot`. `composant-s-cours` montre la publication du composant. `composant-s1` montre son résultat. La galerie ne joue pas un premier usage complet avec une forge réelle. Les 8 gestes sont un minimum déduit des gestionnaires et du SPEC, sans validation réseau.

## 4. Les attentes et les blocages

| Situation | Ce que le designer voit | Source |
| --- | --- | --- |
| Analyse du composant | Carte résumé, jauge, ligne de phase, pied grisé. Les états par phase changent le texte et les comptes. | analyse-en-cours, analyse-par-phase, analyse-boucle-des-variants ; VueComposant.ts |
| Recherche ou création des règles | Texte de recherche, progression ou note. Créer reste grisé quand la source manque ou pendant le travail. | creation-recherche-avance, creation-en-cours, creation-sans-source ; VueComposant.ts, lignes 251 et suivantes |
| Worker avant le contenu du choix | Vérification en cours dans le pied, action Publier ou Télécharger grisée. Les cases restent dans la liste. | tokens-lecture-worker ; index.ts, lignes 194 à 209 ; SPEC.md, lignes 1064 à 1088 |
| Vérification au départ de Publier | Le bouton occupé conserve Publication… pendant le contrôle. Le sandbox attend le verdict du Worker. | index.ts, lignes 315 à 325 ; SPEC.md, lignes 1074 à 1088 |
| Choix ou dépôt non lu | Raison dans le pied. Un téléchargement secondaire reste proposé quand ce refus le permet. | pied-choix-non-lu, pied-depot-non-lu ; index.ts, lignes 197 à 209 |
| Sceau absent, périmé ou déclaration illisible | Raison dans le pied. La bande de contrôle en échec ouvre son alerte quand le résumé la porte. | pied-sans-sceau, pied-declaration-illisible, composant-c-refus ; index.ts, lignes 183 à 188 |
| Aucune collection ou library illisible | Action grisée. La cible illisible ou les points bloquants refusent aussi le téléchargement. | pied-aucune-collection, tokens-library-illisible, tokens-points-bloquants ; index.ts, lignes 198 à 208 |
| Aucun changement | Rien à publier ou information de contenu identique. Le pied est grisé si le verdict est un jumeau. | resultat-identique, tokens-changements-rien-a-publier ; index.ts, lignes 188 et 207 |
| Garde refusée | Carte de constat ou alerte bloquante. Les diagnostics de tokens peuvent arriver au départ du téléchargement ou de Publier. | tokens-points-a-corriger, tokens-points-bloquants ; CompteRendu.ts ; SPEC.md, lignes 75 et 1074 à 1088 |
| Échec de forge | Cause et action attendue, bouton Configuration, réponse de forge repliée, téléchargement de secours et Réessayer. | composant-s-echec, echec-github-repli-local, gitlab-echec-publication ; VueComposant.ts |

## 5. Les limites du relevé

Les états `tokens-publication-faite`, `tokens-telechargement-fait` et `export-tokens-reussi` affichent Publication… grisé après le marqueur de fin. Leur scénario annonce pourtant un succès. Le résultat Tokens réussi reste non établi visuellement par ces témoins. Le relevé conserve le DOM observé. Une session à part établit si l’écart vient du scénario de galerie ou de l’interface.

La durée réelle de l’analyse et du Worker reste non établie par les messages fabriqués de la galerie. Le respect du seuil de 500 ms reste non établi dans ce lot. La galerie ne valide ni une interaction Figma ni une publication réseau.

