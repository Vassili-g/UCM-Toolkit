# Relevé de la couverture de l’Exporter par le kit (P49, case 1.2)

Le dossier `packages/plugin-socle/src/ui/` contient 30 modules TypeScript. L’Exporter en importe directement 23. Le décompte inclut les utilitaires et le catalogue `textesDeCarte`.

## 1. Les modules, leurs dessins et leurs variantes

| Module du kit | Ce que le module dessine ou fournit | Variantes |
| --- | --- | --- |
| `packages/plugin-socle/src/ui/Alerte.ts` | Les cinq types d'alerte du langage visuel : une couleur, une icône et un mot par type, un liseré à gauche, un fond neutre. | bloquant, corriger, verifier, info, tenu ; gravité, alerte, compte et lien externe |
| `packages/plugin-socle/src/ui/Bande.ts` | La bande de section et le sommaire de puces d'une vue qui range ses constats par élément. | repliée ou ouverte ; compacte 22 px ; tenue ; en cours ; puces actives |
| `packages/plugin-socle/src/ui/BandeDeControle.ts` | Une bande tenue ou une bande ouverte sur le constat de son contrôle.. | tenu, bloquant, verifier ; bande ouverte sur le constat |
| `packages/plugin-socle/src/ui/Bascule.ts` | Un groupe de deux boutons dont un seul est pressé : le mode d'affichage d'une vue, un niveau de réglage. | deux choix, un seul aria-pressed |
| `packages/plugin-socle/src/ui/Button.ts` | Fabrique les boutons homogènes de l'interface du plugin. | primary, secondary, danger, texte ; disabled |
| `packages/plugin-socle/src/ui/CarteCochable.ts` | La carte cochable : une case, une tête qui déplie un corps, et l'état écarté d'une carte que le designer a mise de côté. | cochée, vide ou partielle ; dépliable ; écartée ; rangée verrouillée |
| `packages/plugin-socle/src/ui/CarteDeConstat.ts` | La carte de constat : la façon unique de montrer un constat, une correction ou une question. | gravité, gabarit ou état ; lieux, variantes, encart et actions selon les données |
| `packages/plugin-socle/src/ui/CarteResume.ts` | La carte résumé d'un composant ; les chiffres et les textes viennent du plugin.. | chiffres, genre, signe et chemin fournis par le plugin |
| `packages/plugin-socle/src/ui/Changement.ts` | Ce qui change et ce qui vient de changer : les deux colonnes Aujourd'hui et Après l'application, une ligne de diff, la ligne verte d'une écriture réussie et la carte qu'un clic ailleurs vient d'ouvrir. | colonnes avec ou sans case ; ligne cochée, reste ou règle ; résultat ; carte ciblée |
| `packages/plugin-socle/src/ui/Chemin.ts` | Les signaux de chemin : un chemin de token, un segment qui part ou qui arrive, la pastille d'une couleur. | phrase ou ligne ; ancien ou nouveau segment ; pastille de couleur |
| `packages/plugin-socle/src/ui/Chevron.ts` | Le chevron du socle : le signe `chevron` du kit, un SVG de 12 × 12 px qui pointe vers le bas et tourne par CSS. | ouvert, replie, suivant, retour ; orientation par aria-expanded |
| `packages/plugin-socle/src/ui/DetailReplie.ts` | Le détail réservé à la lecture volontaire, replié à l'ouverture.. | replié à l’ouverture ; texte ou nœud de détail |
| `packages/plugin-socle/src/ui/EncartDeCarte.ts` | L'encart de la carte de constat : la zone bordée des valeurs, des réponses, d'une mesure, d'une liste ou d'une rampe. | valeurs, choix, saisie, mesure, liste, rampe ; colonnes ou pile |
| `packages/plugin-socle/src/ui/EnTete.ts` | Ce que l'en-tête d'un plugin partage : le bouton en forme d'engrenage qui ouvre la configuration, le bouton de retour, et la bascule entre la vue de travail et la configuration. | réglages et retour ; travail ou configuration |
| `packages/plugin-socle/src/ui/Etapes.ts` | Les étapes reçues d'une opération ; la dernière est en cours, les précédentes sont faites.. | dernière étape en cours ; précédentes faites |
| `packages/plugin-socle/src/ui/EtatVide.ts` | L'état vide d'une vue : un texte centré, avec le pictogramme `vide` du kit quand `avecPictogramme` est vrai. | avec ou sans pictogramme vide |
| `packages/plugin-socle/src/ui/Feuille.ts` | La feuille modale commune : étapes, focus clavier, entrée et sortie animées.. | étapes ; retour, fermeture et focus clavier |
| `packages/plugin-socle/src/ui/Filtre.ts` | Les signaux de filtre : une puce dans le champ pour un filtre, du texte et une bordure bleue pour une recherche qu'un lien du plugin a posée. | puce retirable ; recherche active |
| `packages/plugin-socle/src/ui/Interrupteur.ts` | Un réglage à effet immédiat, selon le motif WAI-ARIA « switch ». | activé ou désactivé ; aide permanente |
| `packages/plugin-socle/src/ui/Jauge.ts` | La jauge d'avancement : une piste et un remplissage de `--texte-marque` (`langage.css`), sous `role="progressbar"`. | valeur 0 à 1 ou indéterminée |
| `packages/plugin-socle/src/ui/Jeton.ts` | Les jetons d'un renommage : un terme isolé dans une règle, rouge s'il part, vert s'il reste, gris pour une forme d'écriture, rose ou olive pour sa place. | retire, retenu, neutre, groupe, variable ; petit ; flèche et renommage |
| `packages/plugin-socle/src/ui/Mention.ts` | La mention : la façon unique de citer un composant, une variante, une pièce interne, une dépendance, un layer ou un mode dans un texte destiné au designer. | objets, segments et signes du kit ; liste de variantes |
| `packages/plugin-socle/src/ui/Morceaux.ts` | Les morceaux d'une phrase de la carte de constat (`Morceau` du kit) : du texte, un objet cité par `creerMention`, un mot en gras, un texte discret (gris). | texte, emphase, discret, mention ; liste retirée par sansListe |
| `packages/plugin-socle/src/ui/Onglets.ts` | Onglets selon le motif WAI-ARIA « tabs » : la tabulation n'atteint que l'onglet actif, les flèches, Début et Fin déplacent le focus, et le focus active l'onglet. | onglet actif ; clavier flèches, Début et Fin |
| `packages/plugin-socle/src/ui/PoigneeDeSeparation.ts` | La poignée entre deux vues côte à côte : un trait de points sur une bande de 7 px, que le plugin tire à la souris. | poignée de séparation des vues |
| `packages/plugin-socle/src/ui/PressePapiers.ts` | La copie d'un texte dans le presse-papiers, pour tous les plugins. | copie native et repli ; aucun composant visible |
| `packages/plugin-socle/src/ui/ResizeGrip.ts` | La demande de redimensionnement qu'une poignée envoie au sandbox.. | poignée de fenêtre ; demande de taille au sandbox |
| `packages/plugin-socle/src/ui/Signe.ts` | La tuile d'un signe : la sorte d'objet qu'une ligne ou une bande désigne (padding, radius, component, @usage…). | 14, 16 ou 24 px ; neutre ou informé ; valeur claire ou sombre |
| `packages/plugin-socle/src/ui/Terme.ts` | Un terme de Figma cité dans une phrase, comme un scope : le signal `terme-figma` du langage visuel.. | terme Figma dans une phrase |
| `packages/plugin-socle/src/ui/textesDeCarte.ts` | Les mots français de `TextesDeCarte`, écrits une seule fois pour les plugins monolingues (Exporter, Architect). | catalogue français ; aucun composant visible |

Les tracés de `Signe.ts` viennent de `SIGNES` du référentiel public du kit. Le relevé interroge cet export déjà construit sans le reconstruire. Il contient 133 signes.

| Signe porté par le kit | Forme |
| --- | --- |
| `type-color` | tracé SVG fourni par svgDuSigne |
| `type-number` | tracé SVG fourni par svgDuSigne |
| `type-string` | tracé SVG fourni par svgDuSigne |
| `type-boolean` | tracé SVG fourni par svgDuSigne |
| `usage-fill` | tracé SVG fourni par svgDuSigne |
| `usage-texte` | tracé SVG fourni par svgDuSigne |
| `usage-icone` | tracé SVG fourni par svgDuSigne |
| `usage-stroke` | tracé SVG fourni par svgDuSigne |
| `champ-fill` | tracé SVG fourni par svgDuSigne |
| `champ-stroke` | tracé SVG fourni par svgDuSigne |
| `usage-effet` | tracé SVG fourni par svgDuSigne |
| `usage-inconnue` | tracé SVG fourni par svgDuSigne |
| `padding` | tracé SVG fourni par svgDuSigne |
| `padding-x` | tracé SVG fourni par svgDuSigne |
| `padding-y` | tracé SVG fourni par svgDuSigne |
| `padding-top` | tracé SVG fourni par svgDuSigne |
| `padding-right` | tracé SVG fourni par svgDuSigne |
| `padding-bottom` | tracé SVG fourni par svgDuSigne |
| `padding-left` | tracé SVG fourni par svgDuSigne |
| `gap` | tracé SVG fourni par svgDuSigne |
| `width` | tracé SVG fourni par svgDuSigne |
| `height` | tracé SVG fourni par svgDuSigne |
| `taille-icone` | tracé SVG fourni par svgDuSigne |
| `radius` | tracé SVG fourni par svgDuSigne |
| `stroke-weight` | tracé SVG fourni par svgDuSigne |
| `opacity` | tracé SVG fourni par svgDuSigne |
| `text-style` | tracé SVG fourni par svgDuSigne |
| `font-family` | tracé SVG fourni par svgDuSigne |
| `font-size` | tracé SVG fourni par svgDuSigne |
| `font-weight` | tracé SVG fourni par svgDuSigne |
| `line-height` | tracé SVG fourni par svgDuSigne |
| `letter-spacing` | tracé SVG fourni par svgDuSigne |
| `couche-primitives` | tracé SVG fourni par svgDuSigne |
| `couche-layout` | tracé SVG fourni par svgDuSigne |
| `couche-theme` | tracé SVG fourni par svgDuSigne |
| `couche-components` | tracé SVG fourni par svgDuSigne |
| `variable` | tracé SVG fourni par svgDuSigne |
| `existe` | tracé SVG fourni par svgDuSigne |
| `a-creer` | tracé SVG fourni par svgDuSigne |
| `en-dur` | tracé SVG fourni par svgDuSigne |
| `alias` | tracé SVG fourni par svgDuSigne |
| `library` | tracé SVG fourni par svgDuSigne |
| `local` | tracé SVG fourni par svgDuSigne |
| `rompue` | tracé SVG fourni par svgDuSigne |
| `ecart` | glyphe ≠ |
| `mode` | tracé SVG fourni par svgDuSigne |
| `scope` | tracé SVG fourni par svgDuSigne |
| `nom` | tracé SVG fourni par svgDuSigne |
| `valeurs` | tracé SVG fourni par svgDuSigne |
| `couches` | tracé SVG fourni par svgDuSigne |
| `types` | tracé SVG fourni par svgDuSigne |
| `rangement` | tracé SVG fourni par svgDuSigne |
| `component-set` | tracé SVG fourni par svgDuSigne |
| `component` | tracé SVG fourni par svgDuSigne |
| `variant` | tracé SVG fourni par svgDuSigne |
| `instance` | tracé SVG fourni par svgDuSigne |
| `frame` | tracé SVG fourni par svgDuSigne |
| `group` | tracé SVG fourni par svgDuSigne |
| `section` | tracé SVG fourni par svgDuSigne |
| `text` | tracé SVG fourni par svgDuSigne |
| `rectangle` | tracé SVG fourni par svgDuSigne |
| `ellipse` | tracé SVG fourni par svgDuSigne |
| `line` | tracé SVG fourni par svgDuSigne |
| `polygon` | tracé SVG fourni par svgDuSigne |
| `star` | tracé SVG fourni par svgDuSigne |
| `boolean` | tracé SVG fourni par svgDuSigne |
| `vector` | tracé SVG fourni par svgDuSigne |
| `slot` | tracé SVG fourni par svgDuSigne |
| `selection` | tracé SVG fourni par svgDuSigne |
| `prop-variant` | tracé SVG fourni par svgDuSigne |
| `prop-swap` | tracé SVG fourni par svgDuSigne |
| `regles` | tracé SVG fourni par svgDuSigne |
| `tag-usage` | tracé SVG fourni par svgDuSigne |
| `tag-do` | tracé SVG fourni par svgDuSigne |
| `tag-dont` | tracé SVG fourni par svgDuSigne |
| `tag-pairs` | tracé SVG fourni par svgDuSigne |
| `tag-icons` | tracé SVG fourni par svgDuSigne |
| `tag-default` | tracé SVG fourni par svgDuSigne |
| `modifiable` | tracé SVG fourni par svgDuSigne |
| `strict` | tracé SVG fourni par svgDuSigne |
| `a-completer` | tracé SVG fourni par svgDuSigne |
| `remplace` | tracé SVG fourni par svgDuSigne |
| `sans-regle` | tracé SVG fourni par svgDuSigne |
| `correction` | tracé SVG fourni par svgDuSigne |
| `question` | tracé SVG fourni par svgDuSigne |
| `a-faire` | tracé SVG fourni par svgDuSigne |
| `modele` | tracé SVG fourni par svgDuSigne |
| `ignore` | tracé SVG fourni par svgDuSigne |
| `plus-tard` | tracé SVG fourni par svgDuSigne |
| `applique` | tracé SVG fourni par svgDuSigne |
| `defait` | tracé SVG fourni par svgDuSigne |
| `perime` | tracé SVG fourni par svgDuSigne |
| `information` | tracé SVG fourni par svgDuSigne |
| `contraste` | tracé SVG fourni par svgDuSigne |
| `focus` | tracé SVG fourni par svgDuSigne |
| `cible` | tracé SVG fourni par svgDuSigne |
| `palette` | tracé SVG fourni par svgDuSigne |
| `cran` | tracé SVG fourni par svgDuSigne |
| `contrat` | tracé SVG fourni par svgDuSigne |
| `dtcg` | tracé SVG fourni par svgDuSigne |
| `css` | tracé SVG fourni par svgDuSigne |
| `fusion` | tracé SVG fourni par svgDuSigne |
| `fichier` | tracé SVG fourni par svgDuSigne |
| `version` | tracé SVG fourni par svgDuSigne |
| `butee` | glyphe ⊣ |
| `reference` | glyphe ◆ |
| `confondus` | glyphe ≈ |
| `carte-apercu` | tracé SVG fourni par svgDuSigne |
| `carte-reglage-global` | tracé SVG fourni par svgDuSigne |
| `carte-color-shift` | tracé SVG fourni par svgDuSigne |
| `carte-garanties` | tracé SVG fourni par svgDuSigne |
| `carte-interface-de-test` | tracé SVG fourni par svgDuSigne |
| `carte-fonds` | tracé SVG fourni par svgDuSigne |
| `carte-intensites` | tracé SVG fourni par svgDuSigne |
| `carte-courbes` | tracé SVG fourni par svgDuSigne |
| `carte-minimums` | tracé SVG fourni par svgDuSigne |
| `carte-proches` | tracé SVG fourni par svgDuSigne |
| `carte-contenu` | tracé SVG fourni par svgDuSigne |
| `chevron` | tracé SVG fourni par svgDuSigne |
| `fermer` | glyphe × |
| `lien-externe` | tracé SVG fourni par svgDuSigne |
| `reglages` | tracé SVG fourni par svgDuSigne |
| `poignee` | tracé SVG fourni par svgDuSigne |
| `loupe` | tracé SVG fourni par svgDuSigne |
| `tout-replier` | tracé SVG fourni par svgDuSigne |
| `panneau-lateral` | tracé SVG fourni par svgDuSigne |
| `synchroniser` | tracé SVG fourni par svgDuSigne |
| `menu` | glyphe ⋯ |
| `ajouter` | glyphe + |
| `retirer` | glyphe − |
| `avant-apres` | glyphe → |
| `separateur` | glyphe › |
| `vide` | tracé SVG fourni par svgDuSigne |

`Chevron.ts` emploie le signe chevron et le tourne par CSS. `Alerte.ts` lit les cinq types du kit et produit leurs icônes SVG. Leurs replis texte sont bloquant (`✗`, `❌`), corriger (`⚠`, `⚠️`), verifier (`⚠`, `⚠️`), info (`ℹ`, `ℹ️`), tenu (`✓`, `✅`). Les feuilles ne définissent aucun `content:` d’icône dans leur état lu. Les coches de case et la poignée sont des formes CSS ou des composants du socle.

Les rôles de couleur de `packages/plugin-socle/src/ui/langage.css` sont les suivants. Les variables de police et de pourcentage de mélange ne sont pas des rôles de couleur.

| Variable | Valeur | Rôle |
| --- | --- | --- |
| `--ton-bloquant` | `#ff7b72` | sévérité ou état du contrôle |
| `--ton-corriger` | `#f5a35c` | sévérité ou état du contrôle |
| `--ton-verifier` | `#e8cc6a` | sévérité ou état du contrôle |
| `--ton-info` | `#7cb7ff` | sévérité ou état du contrôle |
| `--ton-tenu` | `#7fdc9c` | sévérité ou état du contrôle |
| `--texte-sur-ton` | `#1a1a1a` | texte sur une pastille de sévérité |
| `--fond-groupe` | `rgb(80 36 84)` | segment de groupe |
| `--texte-groupe` | `rgb(244 180 248)` | segment de groupe |
| `--fond-variable` | `rgb(58 62 28)` | segment de variable |
| `--texte-variable` | `rgb(222 228 150)` | segment de variable |
| `--texte-terme-figma` | `#cdd8f5` | terme Figma |
| `--teinte-tailles` | `#6ee7d8` | famille du signe |
| `--teinte-texte` | `#c7d0fe` | famille du signe |
| `--teinte-tokens` | `#f4f4f5` | famille du signe |
| `--teinte-variants` | `#d6b4fe` | famille du signe |
| `--teinte-regles` | `#f2dab0` | famille du signe |
| `--teinte-a11y` | `#f9a8d4` | famille du signe |
| `--teinte-piece` | `#b9b2e8` | famille du signe |
| `--teinte-couleurs` | `conic-gradient(from 200deg, #ff8fb8, #ffd27a, #8be39a, #7cc4ff, #b9a0ff, #ff8fb8)` | famille du signe |
| `--encre-sur-clair` | `#1a1a1a` | encre sur une valeur de token |
| `--encre-sur-sombre` | `#ffffff` | encre sur une valeur de token |
| `--fond-selection` | `color-mix(in srgb, var(--texte-marque) 18%, var(--fond))` | sélection active |
| `--fond-arbre` | `#1c1c1c` | fond de l’arbre |
| `--filet` | `#373737` | séparateur |
| `--surface-carte` | `#2c2c2c` | surface de carte |
| `--fond-encart` | `#232323` | encart de carte |
| `--bordure-encart` | `#474747` | encart de carte |
| `--ton-neutre` | `#6f6f6f` | sévérité ou état du contrôle |
| `--fond-de-mention` | `color-mix(in srgb, var(--teinte-variants) 16%, transparent)` | couleur du langage |
| `--encre-de-mention` | `var(--teinte-variants)` | couleur du langage |
| `--fond-de-mention` | `transparent` | couleur du langage |
| `--encre-de-mention` | `var(--teinte-piece)` | couleur du langage |
| `--fond-de-mention` | `color-mix(in srgb, var(--texte) 10%, transparent)` | couleur du langage |
| `--encre-de-mention` | `var(--texte-second)` | couleur du langage |
| `--fond-de-mention` | `color-mix(in srgb, var(--texte) 10%, transparent)` | couleur du langage |
| `--encre-de-mention` | `var(--texte)` | couleur du langage |
| `--fond-de-mention` | `color-mix(in srgb, var(--texte-terme-figma) 12%, transparent)` | couleur du langage |
| `--encre-de-mention` | `var(--texte-terme-figma)` | couleur du langage |
| `--fond-de-mention` | `transparent` | couleur du langage |
| `--encre-de-mention` | `var(--texte)` | couleur du langage |
| `--fond-de-mention` | `color-mix(in srgb, var(--teinte-tokens) 10%, transparent)` | couleur du langage |
| `--encre-de-mention` | `var(--texte)` | couleur du langage |
| `--encre-de-mention` | `var(--texte-succes)` | couleur du langage |
| `--fond-de-mention` | `color-mix(in srgb, var(--teinte-tokens) 12%, transparent)` | couleur du langage |
| `--encre-de-mention` | `var(--texte-second)` | couleur du langage |
| `--fond-de-mention` | `color-mix(in srgb, var(--texte) 8%, transparent)` | couleur du langage |
| `--encre-de-mention` | `var(--texte-second)` | couleur du langage |
| `--fond-de-mention` | `color-mix(in srgb, var(--teinte-tokens) 14%, transparent)` | couleur du langage |
| `--encre-de-mention` | `var(--teinte-tokens)` | couleur du langage |
| `--fond-de-mention` | `color-mix(in srgb, var(--texte) 8%, transparent)` | couleur du langage |
| `--encre-de-mention` | `var(--texte)` | couleur du langage |
| `--fond-de-mention` | `transparent` | couleur du langage |
| `--encre-de-mention` | `var(--texte-terme-figma)` | couleur du langage |
| `--fond-de-mention` | `transparent` | couleur du langage |
| `--encre-de-mention` | `var(--ton-corriger)` | couleur du langage |
| `--fond-de-mention` | `color-mix(in srgb, var(--texte) 8%, transparent)` | couleur du langage |
| `--encre-de-mention` | `var(--texte)` | couleur du langage |

## 2. Le propriétaire de chaque famille d’éléments

La matrice compte 31 familles fonctionnelles. Elle compte 15 familles rendues par le kit (48,4 %), 6 familles composées localement avec des composants du kit et 10 familles locales. Ce dénominateur compte chaque famille une fois. Il ne mesure ni les nœuds DOM ni les pixels. Les compositions hybrides portent le détail des reprises du kit.

Chaque disposition de la section 4 énumère ces mêmes familles dans l’ordre du DOM. Les chemins locaux ci-dessous sont relatifs à `packages/plugin-exporter/src/ui/components/`. Les classes partagées appartiennent à `packages/plugin-socle/src/ui/socle.css` ou `packages/plugin-socle/src/ui/langage.css`.

| Élément | Origine | Fichier local appelant | Classes | Rendu |
| --- | --- | --- | --- | --- |
| Barre du haut | hybride | Barre.ts | .header, .header-topline, .barre-lecture | EnTete, Bascule |
| Bascule des modes | kit | Barre.ts | .bascule, .bascule-choix | Bascule |
| Configuration et retour | kit | Barre.ts | .icon-button, .header-back-button | EnTete |
| Actualiser | local | Barre.ts | .bouton-discret | bouton DOM local |
| Corps de travail | local | ../index.ts | .travail, .vue-composant, .sujet-composant | composition locale |
| État vide | kit | VueComposant.ts | .vc-vide | EtatVide |
| Analyse en cours | hybride | VueComposant.ts | .progression, .progression-ligne | Jauge dans une pile locale |
| Résumé du composant | kit | VueComposant.ts | .carte-composant, .cc-* | CarteResume, Signe |
| Verdict et alerte | kit | VueComposant.ts, CarteTokens.ts | .alerte, .ton-* | Alerte |
| Contrôles du composant | kit | VueComposant.ts | .controles, .bande-element | BandeDeControle, Signe, Alerte |
| Étapes de publication | kit | VueComposant.ts | .etapes | Etapes |
| Carte de diagnostic | kit | CompteRendu.ts | .carte-constat-* | CarteDeConstat |
| Familles du compte rendu | local | CompteRendu.ts | .compte-rendu, .sections, .section-* | groupement local, chevron du kit |
| Réponse de la forge | kit | VueComposant.ts | .brut | DetailReplie |
| Reprise du téléchargement | hybride | VueComposant.ts | .resultat-composant | Alerte et Button, composition locale |
| Liste des collections et libraries | hybride | CarteTokens.ts | .vue-tokens, .tokens-collections, .tokens-alertes, .nature | CarteCochable, Alerte |
| Carte de collection ou de library | kit | CarteTokens.ts | .carte, .tete, .pile, .noms-corps | CarteCochable, Chevron, Alerte |
| Dossiers, modes et extensions | kit | CarteTokens.ts | .rang, .sous, .case, .verrou | CarteCochable |
| Changements de tokens | hybride | BandeDesChangements.ts | .chg-* | Bande, Chemin, Jeton, Alerte, Signe |
| Point de valeur modifiée | local | BandeDesChangements.ts | .chg-signe | glyphe local • |
| Pied de publication | local | PiedDePublication.ts | .pied-publication, .pub-* | composition locale, Button et Alerte à l’intérieur |
| Boutons d’action | kit | PiedDePublication.ts, CarteDepot.ts, VueComposant.ts | .btn, .btn-* | Button |
| Liste des dépôts | local | ListeDesDepots.ts | .page-stack, .depot-repli | liste locale, boutons du kit |
| Carte de dépôt | local | CarteDepot.ts | .carte-depot-* | carte locale, boutons du kit |
| Champs du dépôt | hybride | CarteDepot.ts | .field, .input, .field-help, .field-error, .field-help-droits | DOM local, styles de champs de socle.css |
| Onglets de configuration | kit | ConfigurationPage.ts | .onglets, .onglet | Onglets |
| Réglages immédiats | kit | ConfigurationPage.ts | .reglage, .interrupteur | Interrupteur |
| Informations et trace | local | ConfigurationPage.ts | .infos-* | texte, details et dl locaux, copie par PressePapiers |
| Notes et progression historique | local | CarteCommande.ts | .note, .note-* | DOM local |
| Liens et lignes du compte rendu | local | CompteRendu.ts, VueComposant.ts | .entree-*, .creation-lien | DOM local, chevron ou lien externe du kit selon le lecteur |
| Poignée de fenêtre | kit | ../index.ts | .resize-grip | ResizeGrip |

## 3. Les règles locales mesurées

`packages/plugin-exporter/src/ui/styles.css` contient 767 lignes physiques, dont 579 lignes dans les 114 blocs de règles. Les commentaires et les blancs occupent le reste. Un script de mesure lit chaque bloc de sélecteurs, du premier sélecteur à son accolade fermante.

30 blocs ont exactement le même ensemble de propriétés et valeurs qu’au moins un bloc de `socle.css` ou `langage.css`. La comparaison trie les déclarations, conserve les valeurs et ignore les commentaires. Elle mesure une égalité textuelle normalisée. Elle ne démontre pas une copie historique. Les blocs à une seule propriété, tels que `display: none`, entrent dans ce compte.

36 blocs contiennent 64 déclarations avec une dimension ou une couleur littérale hors `var(...)`. La mesure inclut les pixels, em, rem, dimensions de fenêtre et pourcentages. Elle ne compte pas les zéros sans unité. Une valeur littérale peut répondre à une contrainte de disposition. Le script ne conclut pas qu’une variable du kit possède toujours le même sens. Aucune couleur hexadécimale ou rgb locale n’apparaît dans ces déclarations.

La dernière colonne nomme le dessin local ou le composant adapté. Le tableau conserve chaque groupe de sélecteurs, y compris les groupes répétés.

| Sélecteurs | Lignes source | Nombre de lignes | Même bloc dans le kit | Valeurs en dur | Dessin |
| --- | --- | --- | --- | --- | --- |
| `.field-help-droits` | 7 à 10 | 4 | `packages/plugin-socle/src/ui/socle.css:170` `.subtitle, .field-help` | aucune | carte et formulaire de dépôt locaux |
| `.field-help-droits` | 16 à 19 | 4 | aucun | aucune | carte et formulaire de dépôt locaux |
| `.barre-lecture` | 22 à 26 | 5 | `packages/plugin-socle/src/ui/langage.css:810` `.carte-constat-actuel` | aucune | barre locale |
| `.carte-commande` | 28 à 35 | 8 | aucun | `border: 1px solid var(--bordure)`, `border-radius: 8px` | composition locale ou adaptation d’une primitive du kit |
| `.carte-sujet` | 37 à 40 | 4 | `packages/plugin-socle/src/ui/socle.css:151` `.header`, `packages/plugin-socle/src/ui/socle.css:311` `.field`, `packages/plugin-socle/src/ui/socle.css:615` `.reglage`, `packages/plugin-socle/src/ui/langage.css:856` `.controles` | aucune | composition locale ou adaptation d’une primitive du kit |
| `.travail` | 47 à 52 | 6 | aucun | aucune | composition locale ou adaptation d’une primitive du kit |
| `.vue-composant` | 54 à 59 | 6 | aucun | aucune | composition locale ou adaptation d’une primitive du kit |
| `.vue-composant > .vc-vide` | 61 à 64 | 4 | aucun | aucune | composition locale ou adaptation d’une primitive du kit |
| `.sujet-composant` | 66 à 69 | 4 | `packages/plugin-socle/src/ui/socle.css:151` `.header`, `packages/plugin-socle/src/ui/socle.css:311` `.field`, `packages/plugin-socle/src/ui/socle.css:615` `.reglage`, `packages/plugin-socle/src/ui/langage.css:856` `.controles` | aucune | composition locale ou adaptation d’une primitive du kit |
| `.progression` | 72 à 75 | 4 | aucun | aucune | disposition locale autour de Jauge |
| `.progression-ligne` | 77 à 80 | 4 | aucun | aucune | disposition locale autour de Jauge |
| `.carte-tokens .tokens-resume` | 82 à 85 | 4 | aucun | aucune | composition locale de CarteCochable et Alerte |
| `.vue-tokens` | 87 à 90 | 4 | aucun | aucune | composition locale de CarteCochable et Alerte |
| `.tokens-alertes, .tokens-collections, .tokens-resultat` | 92 à 97 | 6 | aucun | aucune | composition locale de CarteCochable et Alerte |
| `.tokens-explication` | 99 à 102 | 4 | aucun | aucune | composition locale de CarteCochable et Alerte |
| `.tete-bouton .nature` | 104 à 108 | 5 | aucun | `margin-left: 6px` | composition locale de CarteCochable et Alerte |
| `.tokens-alertes:empty, .tokens-resultat:empty` | 110 à 113 | 4 | `packages/plugin-socle/src/ui/langage.css:136` `.diff .fleche-ligne`, `packages/plugin-socle/src/ui/langage.css:150` `.colonnes-tete`, `packages/plugin-socle/src/ui/langage.css:352` `.mention-liste[hidden]`, `packages/plugin-socle/src/ui/langage.css:760` `.carte-constat-menu[hidden]`, `packages/plugin-socle/src/ui/langage.css:881` `details.brut summary::-webkit-details-marker` | aucune | composition locale de CarteCochable et Alerte |
| `.chg-section` | 120 à 123 | 4 | aucun | aucune | liste compacte de changements locale, primitives du kit |
| `.chg-section:empty` | 125 à 127 | 3 | `packages/plugin-socle/src/ui/langage.css:136` `.diff .fleche-ligne`, `packages/plugin-socle/src/ui/langage.css:150` `.colonnes-tete`, `packages/plugin-socle/src/ui/langage.css:352` `.mention-liste[hidden]`, `packages/plugin-socle/src/ui/langage.css:760` `.carte-constat-menu[hidden]`, `packages/plugin-socle/src/ui/langage.css:881` `details.brut summary::-webkit-details-marker` | aucune | liste compacte de changements locale, primitives du kit |
| `.chg-source` | 129 à 134 | 6 | aucun | `padding: 0 2px`, `font-size: 11px` | liste compacte de changements locale, primitives du kit |
| `.chg-liste` | 136 à 139 | 4 | aucun | `padding: 4px 2px 0` | liste compacte de changements locale, primitives du kit |
| `.chg-liste .sommaire-elements` | 141 à 145 | 5 | aucun | `gap: 3px`, `margin: 0 0 6px` | liste compacte de changements locale, primitives du kit |
| `.chg-liste .puce-element` | 147 à 153 | 7 | aucun | `gap: 4px`, `height: 22px`, `padding: 0 6px`, `font-size: 11px` | liste compacte de changements locale, primitives du kit |
| `.chg-liste .puce-element .nombre` | 155 à 157 | 3 | aucun | `font-size: 11px` | liste compacte de changements locale, primitives du kit |
| `.chg-liste .btn-texte` | 159 à 161 | 3 | aucun | aucune | liste compacte de changements locale, primitives du kit |
| `.chg-collection` | 163 à 170 | 8 | aucun | `margin: 8px 0 2px`, `font-size: 10px`, `letter-spacing: .04em` | liste compacte de changements locale, primitives du kit |
| `.chg-rang` | 172 à 178 | 7 | aucun | `grid-template-columns: 10px minmax(0, 1fr) auto auto`, `gap: 6px`, `height: 22px` | liste compacte de changements locale, primitives du kit |
| `.chg-rang:hover` | 180 à 182 | 3 | `packages/plugin-socle/src/ui/socle.css:225` `.icon-button:hover, .header-back-button:hover`, `packages/plugin-socle/src/ui/socle.css:268` `.btn-secondary:hover:not(:disabled)`, `packages/plugin-socle/src/ui/socle.css:481` `.feuille-retour:hover`, `packages/plugin-socle/src/ui/langage.css:762` `.carte-constat-menu button:hover, .carte-constat-menu button:focus-visible` | aucune | liste compacte de changements locale, primitives du kit |
| `.chg-signe` | 184 à 190 | 7 | aucun | `font-size: 11px` | liste compacte de changements locale, primitives du kit |
| `.chg-nouveau .chg-signe` | 192 à 194 | 3 | `packages/plugin-socle/src/ui/langage.css:314` `.mention-partie-retenu` | aucune | liste compacte de changements locale, primitives du kit |
| `.chg-retire .chg-signe` | 196 à 198 | 3 | `packages/plugin-socle/src/ui/socle.css:375` `.field-error`, `packages/plugin-socle/src/ui/langage.css:315` `.mention-partie-cause` | aucune | liste compacte de changements locale, primitives du kit |
| `.chg-rang .ch` | 200 à 204 | 5 | `packages/plugin-socle/src/ui/langage.css:852` `.cc-chemin span` | aucune | liste compacte de changements locale, primitives du kit |
| `.chg-mode` | 206 à 215 | 10 | aucun | `padding: 0 4px`, `border-radius: 3px`, `font-size: 9px`, `line-height: 14px` | liste compacte de changements locale, primitives du kit |
| `.chg-val` | 217 à 225 | 9 | aucun | `gap: 4px`, `font-size: 10px` | liste compacte de changements locale, primitives du kit |
| `.chg-val .fleche` | 227 à 229 | 3 | `packages/plugin-socle/src/ui/langage.css:81` `.ch-groupe`, `packages/plugin-socle/src/ui/langage.css:99` `.fleche`, `packages/plugin-socle/src/ui/langage.css:141` `.diff.reste .chemin`, `packages/plugin-socle/src/ui/langage.css:195` `.alerte-meta`, `packages/plugin-socle/src/ui/langage.css:203` `.puce-type`, `packages/plugin-socle/src/ui/langage.css:311` `.mention-partie`, `packages/plugin-socle/src/ui/langage.css:332` `.mention-layer .mention-porteur-dependance`, `packages/plugin-socle/src/ui/langage.css:398` `.carte.ecartee .pile`, `packages/plugin-socle/src/ui/langage.css:433` `.tete-bouton .meta`, `packages/plugin-socle/src/ui/langage.css:732` `.carte-constat-discret` | aucune | liste compacte de changements locale, primitives du kit |
| `.chg-val .avant` | 231 à 233 | 3 | aucun | aucune | liste compacte de changements locale, primitives du kit |
| `.chg-val .puce-couleur` | 235 à 239 | 5 | aucun | `width: 12px`, `height: 12px`, `box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--texte) 35%, transparent)` | liste compacte de changements locale, primitives du kit |
| `.chg-val .jeton` | 241 à 252 | 12 | aucun | `gap: 4px`, `padding: 0 5px`, `border: 1px solid var(--bordure)`, `border-radius: 5px`, `font-size: 10px`, `line-height: 16px` | liste compacte de changements locale, primitives du kit |
| `.chg-val .jeton .puce-couleur` | 254 à 257 | 4 | aucun | `width: 10px`, `height: 10px` | liste compacte de changements locale, primitives du kit |
| `.chg-resume` | 259 à 262 | 4 | aucun | `font-size: 11px` | liste compacte de changements locale, primitives du kit |
| `.chg-liste > .chg-retire:last-child` | 264 à 266 | 3 | aucun | `margin-top: 8px` | liste compacte de changements locale, primitives du kit |
| `.chg-section .bande-element.tenue` | 269 à 272 | 4 | `packages/plugin-socle/src/ui/langage.css:616` `.bande-element.en-cours` | `grid-template-columns: 24px minmax(0, 1fr)` | liste compacte de changements locale, primitives du kit |
| `.chg-section .bande-element.tenue .titre` | 274 à 276 | 3 | `packages/plugin-socle/src/ui/langage.css:314` `.mention-partie-retenu` | aucune | liste compacte de changements locale, primitives du kit |
| `.cible-avertissement` | 280 à 286 | 7 | aucun | `border-left: 2px solid var(--texte-avertissement)` | composition locale ou adaptation d’une primitive du kit |
| `.destination-info, .destination-avertissement` | 293 à 297 | 5 | aucun | aucune | composition locale ou adaptation d’une primitive du kit |
| `.destination-info` | 299 à 301 | 3 | `packages/plugin-socle/src/ui/langage.css:81` `.ch-groupe`, `packages/plugin-socle/src/ui/langage.css:99` `.fleche`, `packages/plugin-socle/src/ui/langage.css:141` `.diff.reste .chemin`, `packages/plugin-socle/src/ui/langage.css:195` `.alerte-meta`, `packages/plugin-socle/src/ui/langage.css:203` `.puce-type`, `packages/plugin-socle/src/ui/langage.css:311` `.mention-partie`, `packages/plugin-socle/src/ui/langage.css:332` `.mention-layer .mention-porteur-dependance`, `packages/plugin-socle/src/ui/langage.css:398` `.carte.ecartee .pile`, `packages/plugin-socle/src/ui/langage.css:433` `.tete-bouton .meta`, `packages/plugin-socle/src/ui/langage.css:732` `.carte-constat-discret` | aucune | composition locale ou adaptation d’une primitive du kit |
| `.destination-avertissement` | 303 à 309 | 7 | aucun | `border-left: 2px solid var(--texte-avertissement)` | composition locale ou adaptation d’une primitive du kit |
| `.pied-publication` | 314 à 326 | 13 | aucun | `border-top: 1px solid var(--bordure)` | pied de publication local |
| `.pied-publication > .alerte, .pied-publication > .pub-repli` | 328 à 331 | 4 | aucun | aucune | pied de publication local |
| `.pied-publication > .alerte` | 333 à 335 | 3 | aucun | aucune | pied de publication local |
| `.pub-quoi` | 337 à 340 | 4 | aucun | aucune | pied de publication local |
| `.pub-depot` | 342 à 352 | 11 | aucun | aucune | pied de publication local |
| `.pub-depot:hover` | 354 à 357 | 4 | aucun | aucune | pied de publication local |
| `.pub-depot:focus-visible` | 359 à 362 | 4 | `packages/plugin-socle/src/ui/socle.css:300` `.btn:focus-visible, .icon-button:focus-visible, .header-back-button:focus-visible`, `packages/plugin-socle/src/ui/socle.css:419` `.onglet:focus-visible, .interrupteur:focus-visible`, `packages/plugin-socle/src/ui/socle.css:495` `.feuille-retour:focus-visible, .feuille-fermer:focus-visible`, `packages/plugin-socle/src/ui/langage.css:427` `.tete-bouton:focus-visible`, `packages/plugin-socle/src/ui/langage.css:539` `.puce-element:focus-visible`, `packages/plugin-socle/src/ui/langage.css:740` `.btn-texte:focus-visible` | `outline: 2px solid var(--bordure-marque)`, `outline-offset: 2px` | pied de publication local |
| `.pub-repli` | 364 à 367 | 4 | aucun | aucune | pied de publication local |
| `.pied-publication > .btn` | 369 à 374 | 6 | aucun | `min-width: 104px` | pied de publication local |
| `.pied-publication[data-etat='alerte'] > .btn` | 376 à 378 | 3 | aucun | aucune | pied de publication local |
| `.depot-repli` | 380 à 383 | 4 | aucun | aucune | composition locale ou adaptation d’une primitive du kit |
| `.creation-lien:focus-visible, .entree-lien:focus-visible` | 385 à 389 | 5 | `packages/plugin-socle/src/ui/socle.css:300` `.btn:focus-visible, .icon-button:focus-visible, .header-back-button:focus-visible`, `packages/plugin-socle/src/ui/socle.css:419` `.onglet:focus-visible, .interrupteur:focus-visible`, `packages/plugin-socle/src/ui/socle.css:495` `.feuille-retour:focus-visible, .feuille-fermer:focus-visible`, `packages/plugin-socle/src/ui/langage.css:427` `.tete-bouton:focus-visible`, `packages/plugin-socle/src/ui/langage.css:539` `.puce-element:focus-visible`, `packages/plugin-socle/src/ui/langage.css:740` `.btn-texte:focus-visible` | `outline: 2px solid var(--bordure-marque)`, `outline-offset: 2px` | groupement local du compte rendu |
| `.carte-depot` | 396 à 404 | 9 | aucun | `border: 1px solid var(--bordure)`, `border-radius: 8px` | carte et formulaire de dépôt locaux |
| `.carte-depot:hover` | 406 à 409 | 4 | aucun | `box-shadow: 0 0 0 1px var(--bordure-visee)` | carte et formulaire de dépôt locaux |
| `.carte-depot-entete` | 411 à 418 | 8 | aucun | aucune | carte et formulaire de dépôt locaux |
| `.carte-depot-entete:focus-visible` | 420 à 423 | 4 | aucun | `outline: 1px solid var(--bordure-visee)`, `outline-offset: 2px` | carte et formulaire de dépôt locaux |
| `.carte-depot-nom` | 426 à 438 | 13 | aucun | aucune | carte et formulaire de dépôt locaux |
| `.carte-depot .btn:hover:not(:disabled)` | 440 à 444 | 5 | aucun | aucune | carte et formulaire de dépôt locaux |
| `.carte-depot-entete .btn` | 446 à 452 | 7 | aucun | aucune | carte et formulaire de dépôt locaux |
| `.carte-depot-statut` | 454 à 457 | 4 | aucun | aucune | carte et formulaire de dépôt locaux |
| `.carte-depot-statut[data-state='connected']` | 459 à 461 | 3 | `packages/plugin-socle/src/ui/langage.css:314` `.mention-partie-retenu` | aucune | carte et formulaire de dépôt locaux |
| `.carte-depot-statut[data-state='checking']` | 463 à 465 | 3 | `packages/plugin-socle/src/ui/langage.css:81` `.ch-groupe`, `packages/plugin-socle/src/ui/langage.css:99` `.fleche`, `packages/plugin-socle/src/ui/langage.css:141` `.diff.reste .chemin`, `packages/plugin-socle/src/ui/langage.css:195` `.alerte-meta`, `packages/plugin-socle/src/ui/langage.css:203` `.puce-type`, `packages/plugin-socle/src/ui/langage.css:311` `.mention-partie`, `packages/plugin-socle/src/ui/langage.css:332` `.mention-layer .mention-porteur-dependance`, `packages/plugin-socle/src/ui/langage.css:398` `.carte.ecartee .pile`, `packages/plugin-socle/src/ui/langage.css:433` `.tete-bouton .meta`, `packages/plugin-socle/src/ui/langage.css:732` `.carte-constat-discret` | aucune | carte et formulaire de dépôt locaux |
| `.carte-depot-corps` | 467 à 470 | 4 | `packages/plugin-socle/src/ui/socle.css:140` `.page-stack` | aucune | carte et formulaire de dépôt locaux |
| `.carte-depot-geste` | 473 à 477 | 5 | aucun | `border-left: 2px solid var(--texte-danger)` | carte et formulaire de dépôt locaux |
| `.carte-depot-actions` | 479 à 482 | 4 | aucun | aucune | carte et formulaire de dépôt locaux |
| `.carte-depot-actions .btn` | 484 à 486 | 3 | aucun | aucune | carte et formulaire de dépôt locaux |
| `.creation-sans-source` | 495 à 499 | 5 | aucun | aucune | composition locale ou adaptation d’une primitive du kit |
| `.creation-lien` | 501 à 503 | 3 | aucun | aucune | composition locale ou adaptation d’une primitive du kit |
| `.note` | 511 à 521 | 11 | aucun | `max-height: 180px` | note locale de commande |
| `.note[data-state='loading']` | 523 à 525 | 3 | aucun | aucune | note locale de commande |
| `.note-compte` | 532 à 536 | 5 | aucun | aucune | note locale de commande |
| `.note-barre` | 538 à 544 | 7 | aucun | `height: 3px`, `border-radius: 2px` | note locale de commande |
| `.note-barre-remplie` | 546 à 551 | 6 | aucun | aucune | note locale de commande |
| `.note-reste` | 553 à 557 | 5 | aucun | aucune | note locale de commande |
| `.note[data-state='success']` | 559 à 561 | 3 | `packages/plugin-socle/src/ui/langage.css:314` `.mention-partie-retenu` | aucune | note locale de commande |
| `.note[data-state='warning']` | 563 à 566 | 4 | aucun | aucune | note locale de commande |
| `.note[data-state='error']` | 568 à 570 | 3 | `packages/plugin-socle/src/ui/socle.css:375` `.field-error`, `packages/plugin-socle/src/ui/langage.css:315` `.mention-partie-cause` | aucune | note locale de commande |
| `.infos-plugin` | 577 à 581 | 5 | aucun | aucune | informations et trace locales |
| `.infos-version, .infos-format` | 583 à 587 | 5 | aucun | aucune | informations et trace locales |
| `.infos-mesure > summary` | 590 à 592 | 3 | `packages/plugin-socle/src/ui/langage.css:423` `button.tete-bouton` | aucune | informations et trace locales |
| `.infos-mesure[open] > summary` | 594 à 596 | 3 | `packages/plugin-socle/src/ui/langage.css:82` `.ch-variable`, `packages/plugin-socle/src/ui/langage.css:312` `.mention-partie-fin`, `packages/plugin-socle/src/ui/langage.css:355` `.mention-autres:hover`, `packages/plugin-socle/src/ui/langage.css:722` `.carte-constat-mot-neutre`, `packages/plugin-socle/src/ui/langage.css:738` `.btn-texte:hover:not(:disabled)`, `packages/plugin-socle/src/ui/langage.css:875` `.etapes li.faite` | aucune | informations et trace locales |
| `.infos-etapes` | 598 à 604 | 7 | aucun | aucune | informations et trace locales |
| `.infos-etapes dd` | 606 à 609 | 4 | aucun | aucune | informations et trace locales |
| `.infos-copie` | 611 à 618 | 8 | aucun | aucune | informations et trace locales |
| `.compte-rendu` | 628 à 631 | 4 | aucun | aucune | groupement local du compte rendu |
| `.carte-surtitre` | 633 à 636 | 4 | `packages/plugin-socle/src/ui/langage.css:734` `.carte-constat-geste-fleche` | aucune | composition locale ou adaptation d’une primitive du kit |
| `.groupe-liste` | 638 à 641 | 4 | aucun | aucune | groupement local du compte rendu |
| `.entree` | 643 à 645 | 3 | aucun | aucune | groupement local du compte rendu |
| `.entree-publication, .entree-info` | 647 à 650 | 4 | `packages/plugin-socle/src/ui/langage.css:81` `.ch-groupe`, `packages/plugin-socle/src/ui/langage.css:99` `.fleche`, `packages/plugin-socle/src/ui/langage.css:141` `.diff.reste .chemin`, `packages/plugin-socle/src/ui/langage.css:195` `.alerte-meta`, `packages/plugin-socle/src/ui/langage.css:203` `.puce-type`, `packages/plugin-socle/src/ui/langage.css:311` `.mention-partie`, `packages/plugin-socle/src/ui/langage.css:332` `.mention-layer .mention-porteur-dependance`, `packages/plugin-socle/src/ui/langage.css:398` `.carte.ecartee .pile`, `packages/plugin-socle/src/ui/langage.css:433` `.tete-bouton .meta`, `packages/plugin-socle/src/ui/langage.css:732` `.carte-constat-discret` | aucune | groupement local du compte rendu |
| `.entree-error` | 652 à 654 | 3 | `packages/plugin-socle/src/ui/socle.css:375` `.field-error`, `packages/plugin-socle/src/ui/langage.css:315` `.mention-partie-cause` | aucune | groupement local du compte rendu |
| `.entree-success` | 656 à 658 | 3 | `packages/plugin-socle/src/ui/langage.css:314` `.mention-partie-retenu` | aucune | groupement local du compte rendu |
| `.entree-lien` | 660 à 662 | 3 | aucun | aucune | groupement local du compte rendu |
| `.barre-du-total` | 669 à 675 | 7 | aucun | aucune | composition locale ou adaptation d’une primitive du kit |
| `.bouton-discret` | 677 à 688 | 12 | aucun | `text-underline-offset: 2px` | barre locale |
| `.bouton-discret:focus-visible, .section-bascule:focus-visible` | 690 à 694 | 5 | `packages/plugin-socle/src/ui/socle.css:300` `.btn:focus-visible, .icon-button:focus-visible, .header-back-button:focus-visible`, `packages/plugin-socle/src/ui/socle.css:419` `.onglet:focus-visible, .interrupteur:focus-visible`, `packages/plugin-socle/src/ui/socle.css:495` `.feuille-retour:focus-visible, .feuille-fermer:focus-visible`, `packages/plugin-socle/src/ui/langage.css:427` `.tete-bouton:focus-visible`, `packages/plugin-socle/src/ui/langage.css:539` `.puce-element:focus-visible`, `packages/plugin-socle/src/ui/langage.css:740` `.btn-texte:focus-visible` | `outline: 2px solid var(--bordure-marque)`, `outline-offset: 2px` | groupement local du compte rendu |
| `.sections` | 696 à 699 | 4 | aucun | aucune | groupement local du compte rendu |
| `.section` | 701 à 707 | 7 | aucun | `border-top: 1px solid var(--bordure)` | groupement local du compte rendu |
| `.section:last-child` | 709 à 711 | 3 | aucun | aucune | groupement local du compte rendu |
| `.section-tete` | 713 à 719 | 7 | aucun | `min-height: 24px` | groupement local du compte rendu |
| `.section-titre` | 721 à 725 | 5 | aucun | aucune | groupement local du compte rendu |
| `.section-bascule` | 727 à 739 | 13 | aucun | aucune | groupement local du compte rendu |
| `.section-compte` | 741 à 748 | 8 | aucun | `padding: 1px 6px` | groupement local du compte rendu |
| `.section-resume` | 750 à 757 | 8 | aucun | aucune | groupement local du compte rendu |
| `.section-corps` | 759 à 763 | 5 | aucun | aucune | groupement local du compte rendu |
| `.resultat-composant` | 765 à 765 | 1 | `packages/plugin-socle/src/ui/langage.css:784` `.carte-constat-valeurs:not(.carte-constat-empile) .carte-constat-ligne`, `packages/plugin-socle/src/ui/langage.css:787` `.carte-constat-paire` | aucune | composition locale ou adaptation d’une primitive du kit |
| `.pub-quoi.tenu` | 766 à 766 | 1 | aucun | `gap: 6px` | pied de publication local |
| `.pub-quoi.tenu .ico` | 767 à 767 | 1 | `packages/plugin-socle/src/ui/socle.css:118` `h1, p`, `packages/plugin-socle/src/ui/langage.css:193` `.alerte-corps p`, `packages/plugin-socle/src/ui/langage.css:789` `.carte-constat-titres .case, .carte-constat-case .case`, `packages/plugin-socle/src/ui/langage.css:815` `.carte-constat-reponse input` | aucune | pied de publication local |

## 4. Les icônes de l’Exporter

La recherche dans les modules de `packages/plugin-exporter/src/ui/` ne trouve aucun tracé SVG défini localement. `VueComposant.ts` et `PiedDePublication.ts` extraient le SVG du lien externe du kit pour leurs boutons. Le seul glyphe d’icône écrit comme littéral local est le point de valeur modifiée.

| Icône ou forme | Fichier appelant | Présence dans le kit |
| --- | --- | --- |
| Engrenage Configuration et chevron Retour | packages/plugin-exporter/src/ui/components/Barre.ts | EnTete, signes reglages et chevron |
| Poignée de fenêtre | packages/plugin-exporter/src/ui/index.ts | ResizeGrip, dessin du socle |
| Chevron des collections et rangées verrouillées | packages/plugin-exporter/src/ui/components/CarteTokens.ts | CarteCochable, Chevron, forme de verrou du kit |
| Compte de constats ou de conflits | packages/plugin-exporter/src/ui/components/CarteTokens.ts | Alerte.creerPastilleDeCompte |
| Signe du composant et du fichier | packages/plugin-exporter/src/ui/components/VueComposant.ts | CarteResume et Signe, selon le genre du résumé |
| Contrôles component, variable, alias | packages/plugin-exporter/src/ui/components/VueComposant.ts, lignes 231 à 245 | Signe |
| Bloquant, à vérifier, information, tenu | packages/plugin-exporter/src/ui/components/VueComposant.ts, CompteRendu.ts, CarteTokens.ts, BandeDesChangements.ts, PiedDePublication.ts | Alerte et CarteDeConstat |
| Lien externe | packages/plugin-exporter/src/ui/components/VueComposant.ts, ligne 215 ; PiedDePublication.ts, ligne 109 | Alerte.creerLienExterne, signe lien-externe |
| Chevron du compte rendu | packages/plugin-exporter/src/ui/components/CompteRendu.ts, ligne 182 | Chevron |
| • valeur modifiée | packages/plugin-exporter/src/ui/components/BandeDesChangements.ts, ligne 166 | absent des glyphes SIGNES |
| + nouvelle, − retirée, → renommée | packages/plugin-exporter/src/ui/components/BandeDesChangements.ts, ligne 166 | glypheDe ajouter, retirer, avant-apres |
| → titre de la bande des changements | packages/plugin-exporter/src/ui/components/BandeDesChangements.ts, lignes 253 et 315 | Signe avant-apres, remplacé par Alerte tenu si identique |
| Pastille de couleur et flèche entre valeurs | packages/plugin-exporter/src/ui/components/BandeDesChangements.ts | Chemin.creerPastilleDeCouleur et Jeton.creerFleche |
| Menu ⋯ et icônes de carte de constat | packages/plugin-exporter/src/ui/components/CompteRendu.ts | CarteDeConstat, Signe et Mention par composition |

Les signes ✓ que la galerie peut recevoir dans une phrase de succès appartiennent au texte du message fabriqué. Ils ne constituent pas un SVG local.

## 5. La comparaison des imports

| Comparaison | Modules |
| --- | --- |
| Architect emploie, Exporter n’importe pas | Feuille, Filtre, Mention, Morceaux, PoigneeDeSeparation |
| Palettes emploie, Exporter n’importe pas | Mention |
| Exporter emploie, Architect n’importe pas | BandeDeControle, CarteResume, DetailReplie, Etapes, Jeton |
| Exporter emploie, Palettes n’importe pas | Bande, BandeDeControle, Bascule, CarteCochable, CarteResume, Changement, Chemin, DetailReplie, Etapes, EtatVide, Jauge, Jeton, textesDeCarte |

La comparaison porte sur les imports directs dans chaque `packages/plugin-*/src/`. Un module importé peut composer Mention ou EncartDeCarte sans import direct du plugin. Le relevé ne confond pas cette composition indirecte avec une absence visuelle.

## 6. Les éléments sans composant complet dans le kit

| Élément dessiné localement | Fichiers | Élément voisin dans les autres plugins |
| --- | --- | --- |
| Pied combinant artefact, destination, refus, action et reprise | packages/plugin-exporter/src/ui/components/PiedDePublication.ts ; styles.css, lignes 314 à 378 | Palettes et Architect utilisent Button et Alerte. Aucun import de pied de publication dans leur relevé. |
| Carte de dépôt avec connexion, formulaire et suppression confirmée | packages/plugin-exporter/src/ui/components/CarteDepot.ts ; ListeDesDepots.ts ; styles.css, lignes 396 à 486 | Architect possède des cartes cochables. Aucun composant de connexion de dépôt dans le kit ou dans les imports des deux autres plugins. |
| Liste compacte de changements de tokens par collection, modes et valeurs | packages/plugin-exporter/src/ui/components/BandeDesChangements.ts ; styles.css, lignes 120 à 276 | Architect emploie Changement, Bande, Chemin et Signe. Le kit couvre les primitives, sans liste complète de ce format. |
| Point de valeur modifiée • | packages/plugin-exporter/src/ui/components/BandeDesChangements.ts, ligne 166 | Les autres plugins importent Signe. Leur emploi d’un point de valeur modifiée reste non établi par la comparaison des imports. |
| Trace d’analyse avec tableau et copie | packages/plugin-exporter/src/ui/components/ConfigurationPage.ts ; styles.css, lignes 577 à 618 | Les trois plugins importent PressePapiers. Une trace de même disposition dans les autres plugins reste non établie par ces imports. |
| Sections par famille du compte rendu, avec résumé et compte | packages/plugin-exporter/src/ui/components/CompteRendu.ts ; styles.css, lignes 696 à 763 | Architect emploie Bande et CarteDeConstat. Palettes emploie CarteDeConstat. Aucun composant complet de ce groupement dans le kit. |
| Note de commande avec progression et reste | packages/plugin-exporter/src/ui/components/CarteCommande.ts ; styles.css, lignes 511 à 570 | Architect importe Jauge. La correspondance avec une note complète reste non établie. |
| Bouton Actualiser sous forme de lien | packages/plugin-exporter/src/ui/components/Barre.ts ; styles.css, lignes 677 à 694 | Les deux autres plugins importent Button. Le kit porte une variante texte, sans la composition locale de la barre. |

Les variantes de cartes, alertes, jauges, boutons et champs existantes sont réutilisées dans ces compositions. Le relevé ne propose aucun ajout. Les copies textuelles gardées dans la feuille locale sont décrites par leur égalité mesurée. Leur raison historique reste non établie quand le commentaire source ne la donne pas. Le commentaire des changements aux lignes 115 à 119 cite la maquette de la liste compacte. Le commentaire du corps de travail aux lignes 42 à 46 donne la contrainte de hauteur de l’état vide.

Les voisins des autres plugins sont établis par leurs imports. Une identité de disposition dans leur rendu reste non établie dans ce lot. Les rapports ne contiennent aucune donnée issue d’un document client.

