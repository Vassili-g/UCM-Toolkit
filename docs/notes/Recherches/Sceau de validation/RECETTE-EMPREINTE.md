# Recette de l'empreinte du composant

Cette recette ferme la case 6.7 de [PLAN-P34.md](./PLAN-P34.md). Elle vérifie dans Figma que le sceau couvre le composant lui-même : une retouche faite après la validation refuse l'export, et une exclusion de la liste le laisse passer. La liste des propriétés hachées est dans [la recherche](./RECHERCHE-SCEAU-DE-VALIDATION.md#propriétés-hachées).

## Avant de commencer

- La conversation principale a reconstruit Architect et l'Exporter à la case 6.6. Rechargez les deux plugins dans Figma.
- Prenez un fichier de recette dont vous pouvez modifier les composants, avec un component set validé par Architect. Le texte l'appelle « le composant ». Il doit avoir au moins un padding à 0 sans token, un remplissage lié à une variable, un libellé texte et une pièce interne (calque dont le nom commence par un point).
- Architect reste fermé pendant chaque retouche. L'Exporter est fermé pendant la retouche, sauf à l'étape 5.
- Après chaque retouche qui refuse, annulez-la par Ctrl+Z avant la ligne suivante. L'étape 4 vérifie que l'annulation rend l'export.

Une ligne « refuse » attend ceci : dans l'Exporter, sélectionnez le composant et lancez l'analyse. Le pied affiche « Pas encore validé pour l’export. Ouvrez ce composant dans UCM Architect. » et le bouton Publier est grisé. Une ligne « publie » attend un pied sans cette phrase et un bouton Publier actif.

## 1. Interrupteur du fichier

| Fait | Geste | Attendu |
|---|---|---|
| [ ] | Ouvrez Architect, puis Configuration, onglet Réglages. | La section « Architecture du fichier » montre l'interrupteur « Ce fichier suit l’architecture UCM », allumé. |
| [ ] | S'il est éteint, allumez-le. Fermez Architect. | L'interrupteur reste allumé à la réouverture d'Architect. |

## 2. Première validation

Les sceaux posés avant cette version portent l'ancienne empreinte. Chaque composant se revalide donc une fois.

| Fait | Geste | Attendu |
|---|---|---|
| [ ] | Sans ouvrir Architect, ouvrez l'Exporter et analysez le composant. | Refuse : l'ancien sceau ne vaut plus. |
| [ ] | Fermez l'Exporter. Ouvrez Architect et analysez le composant. Corrigez ou ignorez ses constats jusqu'à zéro constat ouvert. | Le panneau d'analyse affiche « Validé pour l’export le … » avec la date du jour. Le calque témoin à côté du component set dit « Validé pour l’export ». |
| [ ] | Fermez Architect. Ouvrez l'Exporter et analysez le composant. | Publie. |
| [ ] | Notez la durée de l'analyse d'Architect et le nombre de variantes du composant dans la colonne « Fait ». | Une durée, pour le relevé de l'étape 7. |

## 3. Retouches qui refusent

Chaque ligne se fait seule, puis s'annule par Ctrl+Z.

| Fait | Retouche, Architect et l'Exporter fermés | Attendu |
|---|---|---|
| [ ] | Passez un padding de 0 à 15 sans token, dans une variante. | Refuse. |
| [ ] | Déliez le remplissage lié à une variable, et laissez sa couleur hex. | Refuse. |
| [ ] | Remplacez la variable d'un remplissage par une autre variable. | Refuse. |
| [ ] | Changez le rayon d'un coin de la pièce interne, dans son propre composant. | Refuse, pour le composant qui pose la pièce. |
| [ ] | Renommez un calque d'une variante. | Refuse (décision 15). |
| [ ] | Changez le texte d'exemple d'un libellé. | Refuse (décision 15). |
| [ ] | Masquez un calque visible, puis analysez. Annulez. Faites de même avec un calque déjà masqué : changez sa couleur. | Refuse dans les deux cas : un calque masqué compte. |
| [ ] | Changez la taille d'un calque de taille fixe. | Refuse. |
| [ ] | Ajoutez une variante au component set. | Refuse. |
| [ ] | Changez la valeur par défaut d'une propriété de composant. | Refuse. |
| [ ] | Ajoutez une ombre portée à une variante. | Refuse. |

## 4. Exclusions qui publient

| Fait | Retouche, Architect et l'Exporter fermés | Attendu |
|---|---|---|
| [ ] | Déplacez le component set sur la page. | Publie. |
| [ ] | Dans le fichier de la library, changez la valeur de la variable liée au remplissage, sans changer la variable elle-même. Publiez la library, puis acceptez la mise à jour dans le fichier de recette. | Publie : la liaison est la même. |
| [ ] | Modifiez la description du composant, puis ajoutez un lien de documentation. | Publie (décision 15). |
| [ ] | Supprimez le calque témoin posé à côté du component set. | Publie. Le témoin revient à la prochaine analyse d'Architect (décision 13). |
| [ ] | Refaites une retouche de l'étape 3, puis annulez-la par Ctrl+Z. | Publie : l'empreinte est revenue à celle du sceau. |

## 5. Garde au lancement

| Fait | Geste | Attendu |
|---|---|---|
| [ ] | Ouvrez l'Exporter et analysez le composant. Laissez l'Exporter ouvert. Passez un padding de 0 à 15 sans token. Cliquez Publier. | Aucune demande de fusion ne s'ouvre. Le statut dit « Ce composant n’est pas validé pour l’export. Ouvrez-le dans UCM Architect, corrigez ou ignorez ses constats, puis relancez l’export. » |
| [ ] | Même geste avec le dépôt déconnecté, pour le téléchargement local. | Aucun fichier ne se télécharge. Le statut dit la même phrase. |
| [ ] | Annulez le padding. Cliquez Publier. | La demande de fusion s'ouvre. |

## 6. Fichier hors structure UCM

| Fait | Geste | Attendu |
|---|---|---|
| [ ] | Dans Architect, éteignez « Ce fichier suit l’architecture UCM ». Fermez Architect. Passez un padding de 0 à 15. Analysez dans l'Exporter. | Publie, et le pied ne parle pas de validation. |
| [ ] | Rallumez l'interrupteur et fermez Architect. Remettez le padding à 0 à la main : un Ctrl+Z annulerait l'interrupteur. Analysez dans l'Exporter. | Publie. |

## 7. Relevés

La recherche laisse trois inconnues ouvertes. Notez ce que vous voyez, sans rien corriger.

| Fait | Relevé | Ce qui est à noter |
|---|---|---|
| [ ] | Durée de l'analyse d'Architect sur votre plus gros component set. | Nombre de variantes et secondes. |
| [ ] | Après une mise à jour de Figma, analysez un composant validé dans l'Exporter, sans retouche. | Publie ou refuse. Un refus signale une valeur que Figma lit autrement. |
| [ ] | Republiez la library d'une pièce posée dans le composant, sans la modifier, et acceptez la mise à jour. | Publie ou refuse. |
| [ ] | Un libellé à deux styles (une partie en gras) : validez, fermez et rouvrez le fichier, puis analysez dans l'Exporter. | Publie ou refuse. Un refus signale une découpe en segments instable. |
