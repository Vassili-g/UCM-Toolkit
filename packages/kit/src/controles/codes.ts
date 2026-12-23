/**
 * Le catalogue des codes de constat : la seule liste des `C7` à `C106` que les contrôles du kit et ceux d'UCM Architect rendent.
 *
 * Chaque code y figure une fois. `Constat.code` ne prend que ces valeurs : un code absent d'ici ne compile pas, et
 * `tests/codesDesConstats.test.ts` relève les codes écrits dans `packages/kit/src/` et `packages/plugin-architect/src/` pour exiger
 * qu'ils soient au catalogue et qu'aucune entrée ne reste sans emploi. Un code déjà publié ne change pas de sens ; un contrôle
 * nouveau prend le numéro suivant.
 *
 * `familles` et `types` listent ce que les contrôles rendent aujourd'hui, pas ce que le type de `Constat` permet. Un code a plusieurs
 * familles quand il juge plusieurs natures de champ (C80 : couleur ou taille). Les codes que le moteur de l'exporteur donne à ses
 * points (C30, C34, C35, C41, C42, C44) prennent aussi `bloquant` quand le point a la sévérité `danger`.
 */
import type { TypeDAlerte } from '../referentiel/signaux.js';
import type { Constat } from './constat.js';

type FamilleDeConstat = Constat['famille'];

interface EntreeDuCatalogue {
  readonly code: `C${number}`;
  readonly familles: readonly FamilleDeConstat[];
  readonly types: readonly TypeDAlerte[];
  /** Ce que le code contrôle, en une phrase. */
  readonly sens: string;
  /** Le constat vaut dans un fichier en structure libre : hors UCM, l'analyse d'UCM Architect ne garde que ceux-là (P46). */
  readonly structureLibre?: true;
}

export const CODES_DES_CONSTATS = [
  { code: 'C7', familles: ['variants'], types: ['verifier'], sens: 'Aucun token du composant ne prévoit la valeur d’un axe que des variants portent.' },
  { code: 'C8', familles: ['tokens', 'variants'], types: ['corriger'], sens: 'Un segment de nom, de token ou de variant, s’écrit autrement que la forme que UCM attend.' },
  { code: 'C9', familles: ['tokens'], types: ['verifier'], sens: 'Un token et un variant nomment la même valeur d’axe avec deux écritures.' },
  { code: 'C10', familles: ['tailles'], types: ['corriger'], sens: 'Le segment de taille d’un token, ou la valeur de taille d’un variant, s’écrit autrement que la forme que UCM attend.' },
  { code: 'C12', familles: ['variants'], types: ['verifier'], sens: 'Une valeur de variant n’existe dans les tokens que sous une autre écriture, avec un seul candidat.' },
  { code: 'C13', familles: ['variants'], types: ['verifier'], sens: 'Une valeur de variant n’existe dans les tokens que sous une autre écriture, avec plusieurs candidats.' },
  { code: 'C15', familles: ['liaisons'], types: ['corriger'], sens: 'Un layer est lié au token d’une autre valeur d’axe que celle de son variant, hors axe d’état.' },
  { code: 'C16', familles: ['liaisons'], types: ['corriger'], sens: 'Un layer est lié au token d’un autre état que celui de son variant.' },
  { code: 'C17', familles: ['liaisons'], types: ['corriger'], sens: 'Le rôle du token lié ne convient pas au layer.' },
  { code: 'C18', familles: ['liaisons'], types: ['verifier'], sens: 'Le token lié n’a pas le scope que le champ du layer demande.', structureLibre: true },
  { code: 'C19', familles: ['liaisons'], types: ['corriger'], sens: 'Un layer est lié à un token d’un autre composant.' },
  { code: 'C20', familles: ['liaisons'], types: ['corriger'], sens: 'Un token du composant vise, dans les couches de référence, une couche ou une cible que son rôle n’admet pas.' },
  { code: 'C21', familles: ['liaisons'], types: ['verifier'], sens: 'Un layer est lié à un token que les autres variants ne lient pas.', structureLibre: true },
  { code: 'C22', familles: ['liaisons'], types: ['corriger'], sens: 'Le nom du token lié porte une autre valeur d’axe que celle du variant.', structureLibre: true },
  { code: 'C24', familles: ['liaisons'], types: ['corriger'], sens: 'Un layer lie un token d’un autre rôle que celui qu’il attend, ou ne reprend pas la liaison du variant modèle.', structureLibre: true },
  { code: 'C25', familles: ['liaisons'], types: ['corriger'], sens: 'Une peinture unie visible n’est liée à aucun token.', structureLibre: true },
  { code: 'C29', familles: ['tailles'], types: ['corriger'], sens: 'Une longueur écrite en dur n’est liée à aucune variable.', structureLibre: true },
  { code: 'C30', familles: ['liaisons', 'tailles', 'typographie', 'tokens'], types: ['corriger', 'verifier', 'bloquant'], sens: 'Le moteur de l’exporteur relève une valeur ou une liaison de variable à corriger dans Figma.', structureLibre: true },
  { code: 'C31', familles: ['variants'], types: ['verifier', 'info'], sens: 'Une combinaison de valeurs d’axes n’existe dans aucun variant.', structureLibre: true },
  { code: 'C32', familles: ['tokens'], types: ['verifier'], sens: 'Un token du composant est inutilisé, sans variant, illisible ou écrit avec une forme tolérée à remplacer.' },
  { code: 'C33', familles: ['variants'], types: ['verifier'], sens: 'Un variant n’a aucun token d’une famille que les autres variants ont.' },
  { code: 'C34', familles: ['variants'], types: ['verifier', 'bloquant'], sens: 'Le moteur de l’exporteur relève un variant ou une valeur d’axe que le composant ne définit pas ou n’écrit pas comme UCM.' },
  { code: 'C35', familles: ['visibilite'], types: ['verifier', 'bloquant'], sens: 'Le moteur de l’exporteur relève un layer masqué ou une propriété qui pilote la visibilité d’un layer.', structureLibre: true },
  { code: 'C41', familles: ['liaisons', 'tailles', 'typographie', 'tokens'], types: ['bloquant'], sens: 'Le moteur de l’exporteur ne retrouve pas une variable que le composant lie.', structureLibre: true },
  { code: 'C42', familles: ['export'], types: ['bloquant', 'verifier', 'info'], sens: 'Le moteur de l’exporteur relève un point d’export qu’aucune autre règle ne reconnaît, et l’analyse l’emploie aussi pour une lecture arrêtée.' },
  { code: 'C43', familles: ['regles'], types: ['corriger'], sens: 'Le composant n’a pas d’instance de règles d’usage.' },
  { code: 'C44', familles: ['regles'], types: ['corriger', 'bloquant'], sens: 'Le moteur de l’exporteur relève une règle d’usage invalide.' },
  { code: 'C45', familles: ['regles'], types: ['corriger'], sens: 'Une règle d’usage et les propriétés du composant ne se correspondent pas.' },
  { code: 'C49', familles: ['contraste'], types: ['corriger', 'verifier', 'info'], sens: 'Le texte ou l’icône a un contraste sous le seuil sur son fond, ou un texte mesure moins de 12 px.', structureLibre: true },
  { code: 'C50', familles: ['contraste'], types: ['corriger', 'verifier', 'info'], sens: 'Un contour ou un anneau de focus a un contraste sous le seuil, ou le variant n’a pas d’anneau.', structureLibre: true },
  { code: 'C51', familles: ['contraste'], types: ['verifier'], sens: 'L’anneau de focus est plus fin ou plus proche du layer que la recommandation.' },
  { code: 'C52', familles: ['contraste'], types: ['corriger', 'verifier'], sens: 'La zone cliquable est plus petite que la cible minimale ou la cible tactile recommandée.', structureLibre: true },
  { code: 'C53', familles: ['contraste'], types: ['info'], sens: 'Des variants désactivés sont exclus des mesures d’accessibilité.', structureLibre: true },
  { code: 'C59', familles: ['liaisons'], types: ['corriger'], sens: 'Un texte lié à un foreground de surface n’a aucune surface posée dessous.' },
  { code: 'C60', familles: ['liaisons'], types: ['corriger'], sens: 'Le mode d’une variable de thème est lié à la branche de l’autre mode.' },
  { code: 'C63', familles: ['liaisons', 'tailles', 'variants'], types: ['corriger', 'verifier', 'info'], sens: 'La structure d’une variable ou des axes de style s’écarte de la règle UCM.' },
  { code: 'C64', familles: ['typographie'], types: ['verifier', 'info'], sens: 'Le text style d’un layer diffère de celui des layers de même nom dans les autres variants.' },
  { code: 'C65', familles: ['typographie'], types: ['verifier'], sens: 'Un champ de typographie n’est pas lié à une variable de la collection typography, comme il l’est dans les autres variants.' },
  { code: 'C66', familles: ['typographie'], types: ['verifier'], sens: 'Une icône n’est pas une instance du composant Icon, ou sa couleur diffère de ce que le variant prévoit.' },
  { code: 'C67', familles: ['regles'], types: ['verifier', 'info'], sens: 'La propriété d’échange d’instance qui pilote l’icône manque, le choix de l’icône n’est pas exposé sur l’hôte, ou ses icônes permises ne sont pas lues.' },
  { code: 'C80', familles: ['liaisons', 'tailles'], types: ['corriger'], sens: 'Un layer lie une couleur ou une taille directement à une variable qui n’est pas un token du composant.' },
  { code: 'C81', familles: ['liaisons', 'tailles'], types: ['corriger'], sens: 'Un variant lie des layers que d’autres variants gardent en dur.', structureLibre: true },
  { code: 'C82', familles: ['liaisons'], types: ['corriger', 'verifier', 'info'], sens: 'Le thème UCM, ou le lien de `brands` ou de `utility` vers `primitives`, s’écarte de sa définition : variable, cran, palette, couche, scope ou mode absent ou faux.' },
  { code: 'C83', familles: ['variants'], types: ['verifier'], sens: 'Un composant imbriqué porte un axe que l’hôte n’a pas, et son instance n’est exposée dans aucun variant de l’hôte.', structureLibre: true },
  { code: 'C84', familles: ['variants'], types: ['verifier'], sens: 'Les tokens de couleur du composant et ses variants ne se correspondent pas.' },
  { code: 'C85', familles: ['tokens'], types: ['info'], sens: 'Le composant analysé est une pièce interne : ses tokens se jugent depuis le composant qui l’utilise.' },
  { code: 'C86', familles: ['liaisons'], types: ['corriger'], sens: 'Un layer est lié à une variable distante d’une library désactivée, ou retirée d’une collection activée dont la liste a été lue en entier.', structureLibre: true },
  { code: 'C87', familles: ['liaisons'], types: ['corriger'], sens: 'Une couleur du maître d’une pièce, que chaque occurrence qui la montre ne remplace pas, reste sans token du composant hôte.' },
  { code: 'C88', familles: ['liaisons'], types: ['corriger'], sens: 'Une instance de pièce ou de dépendance porte une couleur que son composant ne lui donne pas : peinte à la main ou liée hors des tokens du composant hôte.', structureLibre: true },
  { code: 'C89', familles: ['export'], types: ['corriger'], sens: 'Un calque propre au composant garde le nom par défaut de Figma, que le contrat publie comme clé.', structureLibre: true },
  { code: 'C90', familles: ['export'], types: ['verifier'], sens: 'Un texte propre au composant, que pilote une propriété, est renommé par Figma d’après son contenu : sa clé dans le contrat change avec le texte.', structureLibre: true },
  { code: 'C91', familles: ['export'], types: ['verifier'], sens: 'Une même propriété pilote, dans chaque variant, un calque propre sous un nom différent : le contrat publie autant de clés que de noms.', structureLibre: true },
  { code: 'C92', familles: ['liaisons'], types: ['corriger'], sens: 'Une icône posée dans un composant garde la couleur de son composant : un token de ce composant, ou la peinture en dur de son maître, au lieu d’un token de l’hôte.', structureLibre: true },
  { code: 'C93', familles: ['liaisons'], types: ['corriger'], sens: 'Une épaisseur de contour ou un rayon lié à une variable ne dessine rien : le layer n’a ni contour, ni remplissage, ni effet visible, ni découpe qui s’en servent.', structureLibre: true },
  { code: 'C94', familles: ['tokens'], types: ['corriger', 'verifier'], sens: 'Un segment de nom de variable n’emploie pas le terme validé du registre de sa position.' },
  { code: 'C95', familles: ['tokens'], types: ['corriger', 'verifier'], sens: 'Un style local de texte ou d’ombre porte un champ écrit en dur, que des variables de même valeur pourraient remplacer. Rien ne se corrige d’ici : la liaison se fait dans Figma.' },
  { code: 'C96', familles: ['tokens'], types: ['corriger'], sens: 'Un champ de style local lie une variable périmée et peut être relié à l’unique variable locale de même collection, de même nom lu et de même type.', structureLibre: true },
  { code: 'C97', familles: ['export'], types: ['verifier'], sens: 'Une sélection de propriétés de pièce ne désigne pas une seule variante.', structureLibre: true },
  { code: 'C98', familles: ['export'], types: ['verifier'], sens: 'Une instance remplit une zone de pièce dont le contenu ne sera pas reproduit.', structureLibre: true },
  { code: 'C99', familles: ['export'], types: ['verifier'], sens: 'Un calque force un mode de variables que le composant publié ne conserve pas.', structureLibre: true },
  { code: 'C100', familles: ['export'], types: ['verifier'], sens: 'Une valeur préférée d’échange désigne une pièce interne sans rendu autonome.', structureLibre: true },
  { code: 'C101', familles: ['export'], types: ['verifier'], sens: 'Une surcharge de pièce traverse des calques frères homonymes.', structureLibre: true },
  { code: 'C102', familles: ['export'], types: ['verifier'], sens: 'Un échange propre à une pièce ne désigne aucun composant nommé.', structureLibre: true },
  { code: 'C103', familles: ['export'], types: ['verifier'], sens: 'Une perte de réglage ou de peinture assemblée sur une pièce ne possède aucun autre constat dédié.', structureLibre: true },
  { code: 'C104', familles: ['typographie'], types: ['corriger', 'verifier'], sens: 'Un calque de texte du composant n’a pas de propriété de texte : le contrat ne le rend pas modifiable, et le designer dit s’il doit l’être ou rester fixe.', structureLibre: true },
  { code: 'C105', familles: ['regles'], types: ['corriger'], sens: 'Une instance exposée remonte une propriété de variante ou d’échange. Le designer dit si cette propriété doit être modifiable ou rester fixe.' },
  { code: 'C106', familles: ['regles'], types: ['corriger'], sens: 'Une règle @fixed fixe la taille ou le glyphe d’une icône. Déplacez cette réponse dans @icons.' },
] as const satisfies readonly EntreeDuCatalogue[];

export type CodeDeConstat = (typeof CODES_DES_CONSTATS)[number]['code'];

/** Les codes qu'une analyse garde dans un fichier en structure libre, dans l'ordre du catalogue. */
export const CONSTATS_DES_REGLES_D_USAGE: readonly CodeDeConstat[] = ['C43', 'C44', 'C45', 'C67', 'C105', 'C106'];

export const CONSTATS_DE_LA_STRUCTURE_LIBRE: readonly CodeDeConstat[] = CODES_DES_CONSTATS.filter((entree) => 'structureLibre' in entree).map((entree) => entree.code);
