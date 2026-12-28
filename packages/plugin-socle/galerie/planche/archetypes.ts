/**
 * Les cartes de la galerie de la carte de constat, en données pures : les archétypes A1 à A18 de la maquette v2 de P43, les têtes, les
 * états, les épreuves à 340 px, les cartes enrichies et la carte de composant. Chaque carte est une `CarteDeConstat` du kit, construite avec les fonctions de mention du kit ; la
 * galerie les rend par `creerCarteDeConstat`. Les phrases sont celles de la maquette, provisoires : Codex les réécrit à l'étape 7 de P43.
 *
 * Ce fichier n'a pas de DOM : un test le lit pour vérifier que chaque carte est valide.
 */
import {
  mentionDeChamp, mentionDeCollection, mentionDeLayer, mentionDeMode, mentionDePalette, mentionDeRole, mentionDeScope, mentionDeToken,
  mentionDeValeurEnDur, mentionDeVariable, mentionDeVariantes,
  morceauEmphase, morceauMention, morceauTexte,
  type CarteDeComposant, type CarteDeConstat, type ChampDeFigma, type EncartDeCarte, type EncartDObjets, type JeuDeMention, type MarquesDeChemin, type Mention, type Morceau, type ReponseDeChoix,
} from '@ucm-kit/core/referentiel';
import type { LayerLu, ReleveDeComposant } from '@ucm-kit/core/controles';

type Propriete = ReleveDeComposant['proprietes'][number];

export interface CarteDeGalerie {
  readonly id: string;
  readonly titre: string;
  /** Le code du catalogue d'où vient l'archétype, ou le fichier qui le porte. */
  readonly source: string;
  readonly carte: CarteDeConstat;
}

// ---------- Les jeux de variantes de la maquette ----------

const JEUX: Readonly<Record<string, Readonly<Record<string, readonly string[]>>>> = {
  Pastille: { Severity: ['info', 'success', 'warning', 'error'], Variant: ['standard', 'outlined'], State: ['default', 'hover', 'disabled'] },
  Jauge: { Size: ['Small', 'Medium', 'Large', 'Extra Large'] },
  banniere: { Teinte: ['info', 'alerte', 'succes'] },
  'Champ de saisie': {
    Size: ['Small', 'Medium', 'Extra Large'],
    State: ['default', 'focus visible', 'disabled'],
    Type: ['text', 'password'],
    Icon: ['none', 'leading and trailing'],
  },
  Puce: { Tone: ['neutral', 'brand', 'info', 'success', 'warning', 'error', 'accent', 'muted', 'inverse', 'subtle', 'strong', 'ghost', 'outline'] },
};

type Valeurs = Readonly<Record<string, string>>;

const proprietesDe = (composant: string): Propriete[] =>
  Object.entries(JEUX[composant] ?? {}).map(([nom, valeurs]) => ({ nom, type: 'VARIANT', valeurs: [...valeurs], defaut: valeurs[0]! }));

const produit = (composant: string): Valeurs[] =>
  proprietesDe(composant).reduce<Valeurs[]>((acc, p) => acc.flatMap((v) => (p.valeurs ?? []).map((x) => ({ ...v, [p.nom]: x }))), [{}]);

const jeuDe = (composant: string): JeuDeMention => ({ jeu: { nom: composant }, proprietes: proprietesDe(composant), variants: produit(composant).map((valeurs) => ({ valeurs })) });

/** Une variante, ou toutes les variantes du composant quand aucune valeur n'est donnée. */
function variante(composant: string, valeurs: Valeurs = {}): Mention {
  const jeu = jeuDe(composant);
  if (Object.keys(valeurs).length === 0) return mentionDeVariantes(jeu, jeu.variants);
  return mentionDeVariantes({ ...jeu, variants: [...jeu.variants, { valeurs }] }, [{ valeurs }]);
}

/** `n` variantes, prises sur la première propriété, les autres propriétés à leur première valeur. */
function variantes(composant: string, n: number): Mention {
  const jeu = jeuDe(composant);
  const [premiere, ...autres] = proprietesDe(composant);
  const prises = (premiere!.valeurs ?? []).map((valeur) => ({ valeurs: { [premiere!.nom]: valeur, ...Object.fromEntries(autres.map((p) => [p.nom, p.valeurs![0]!])) } }));
  return mentionDeVariantes({ ...jeu, variants: prises }, prises.slice(0, n));
}

/** Une variante citée sous une ligne Où qui nomme déjà le composant : ses valeurs seules. */
function valeursDe(composant: string, valeurs: Valeurs): Mention {
  const jeu = jeuDe(composant);
  return mentionDeVariantes({ ...jeu, variants: [...jeu.variants, { valeurs }] }, [{ valeurs }], { sansComposant: true });
}

// ---------- Les objets cités ----------

const calque = (nom: string, type: string): LayerLu => ({
  id: nom, nom, type, parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 0, hauteur: 0 }, peintures: [], liaisons: [], valeursEnDur: [],
});
const layer = (nom: string, type = 'FRAME'): Mention => mentionDeLayer({ variants: [] }, calque(nom, type));

/** Le mode d'une collection ; `nommees` : les collections que la ligne Où nomme déjà. */
function mode(nom: string, collection = 'Theme', nommees: readonly string[] = []): Mention {
  const mention = mentionDeMode([{ collection, mode: nom, modesDeLaCollection: 2, changeLeResultat: true }], { collectionsNommees: nommees });
  if (mention === null) throw new Error(`mode ${nom} : aucune mention`);
  return mention;
}

const champ = (nom: ChampDeFigma): Mention => mentionDeChamp(nom);
const role = (nom: string, attendu = false): Mention => mentionDeRole(nom, { attendu });
const token = (chemin: string, marques: MarquesDeChemin = {}): Mention => mentionDeToken(chemin, marques);
const variable = (collection: string, chemin: string, sansCollection = false): Mention => mentionDeVariable(collection, chemin, { sansCollection });
const enDur = mentionDeValeurEnDur;
const collection = mentionDeCollection;
const scope = mentionDeScope;

const RAMPES: Readonly<Record<string, readonly string[]>> = {
  primary: ['#eff6ff', '#dbeafe', '#bfdbfe', '#93c5fd', '#60a5fa', '#3b82f6', '#2563eb', '#1d4ed8', '#1e40af', '#1e3a8a', '#172554'],
  ambre: ['#fffbeb', '#fef3c7', '#fde68a', '#fcd34d', '#fbbf24', '#f59e0b', '#d97706', '#b45309', '#92400e', '#78350f', '#451a03'],
  cobalt: ['#eef2ff', '#e0e7ff', '#c7d2fe', '#a5b4fc', '#818cf8', '#6366f1', '#4f46e5', '#4338ca', '#3730a3', '#312e81', '#1e1b4b'],
  granite: ['#f8fafc', '#f1f5f9', '#e2e8f0', '#cbd5e1', '#94a3b8', '#64748b', '#475569', '#334155', '#1e293b', '#0f172a', '#020617'],
  orchidee: ['#fdf4ff', '#fae8ff', '#f5d0fe', '#f0abfc', '#e879f9', '#d946ef', '#c026d3', '#a21caf', '#86198f', '#701a75', '#4a044e'],
  sapin: ['#f0fdf4', '#dcfce7', '#bbf7d0', '#86efac', '#4ade80', '#22c55e', '#16a34a', '#15803d', '#166534', '#14532d', '#052e16'],
  slate: ['#f8fafc', '#f1f5f9', '#e2e8f0', '#cbd5e1', '#94a3b8', '#64748b', '#475569', '#334155', '#1e293b', '#0f172a', '#020617'],
};
const palette = (nom: string): Mention => mentionDePalette(nom, { rampe: RAMPES[nom] ?? RAMPES['granite']! });

// ---------- Les morceaux et les encarts ----------

const t = morceauTexte;
const m = morceauMention;
const em = morceauEmphase;
/** Une phrase : des textes (chaîne) et des objets cités (mention) alternés. */
const phrase = (...parties: (string | Mention)[]): Morceau[] => parties.map((p) => (typeof p === 'string' ? t(p) : m(p)));

const AUJOURDHUI = 'Aujourd’hui';
const APRES_L_APPLICATION = 'Après l’application';

/** La première action est le bouton bordé ; les autres sont des boutons texte. */
const actions = (...libelles: string[]): CarteDeConstat['actions'] => libelles.map((libelle, rang) => ({ id: `a${rang}`, libelle, ...(rang === 0 ? { principale: true } : {}) }));
/** Une question : le bouton bordé, deux boutons texte, puis les actions rares sous « ⋯ ». */
const actionsDeQuestion = (...visibles: string[]): CarteDeConstat['actions'] => [
  ...(actions(...visibles) ?? []),
  { id: 'sans-suite', libelle: 'Ne plus proposer', rare: true },
  { id: 'ignorer', libelle: 'Ignorer', rare: true },
];

const reponse = (id: string, texte: Morceau[], extra: Partial<ReponseDeChoix> = {}): ReponseDeChoix => ({ id, texte, ...extra });

// ---------- Les corps réutilisés ----------

const A3_QUOI = phrase('Le ', champ('fill'), ' de cette icône est lié à un token ', role('background'), '. Une icône se lie à un token ', role('icon', true), '.');
const A3_OU = (): Mention[] => [variante('Pastille', { Severity: 'info' }), layer('icon', 'INSTANCE')];
const A3_VALEURS = (cochee?: boolean): EncartDeCarte => ({
  forme: 'valeurs',
  titreAvant: AUJOURDHUI,
  titreApres: APRES_L_APPLICATION,
  cases: true,
  lignes: [{ id: 'a3', avant: [m(token('pastille/color/info/background', { retire: 'background' }))], apres: [m(token('pastille/color/info/icon', { retenu: 'icon' }))], ...(cochee === undefined ? {} : { cochee }) }],
});
const A5_OU = (): Mention[] => [variante('Pastille', { Severity: 'error', Variant: 'outlined' }), layer('container')];
const A5_QUOI = phrase('Le ', champ('fill'), ' n’est lié à aucune variable. Deux tokens ont sa valeur.');
const A5_ENCART: EncartDeCarte = {
  forme: 'choix',
  titre: 'Lier à',
  actuel: { titre: AUJOURDHUI, valeur: [m(enDur('#fdecec'))] },
  reponses: [
    reponse('outlined', [m(token('pastille/color/error/outlined/background'))], { meta: 'même valeur' }),
    reponse('standard', [m(token('pastille/color/error/background'))], { meta: 'même valeur' }),
  ],
  propose: 'outlined',
};

// ---------- Les archétypes ----------

const A2_VARIANTES = variantes('Pastille', 3);
const A4_VARIANTES = variantes('Jauge', 3);
const A4_TAILLE = (taille: string): Mention => valeursDe('Jauge', { Size: taille });

export const ARCHETYPES: readonly CarteDeGalerie[] = [
  {
    id: 'A1', titre: 'À faire sur un layer', source: 'C17, cas-153',
    carte: {
      id: 'A1', tete: { gravite: 'corriger' },
      ou: [variante('Pastille', { Severity: 'info', Variant: 'standard' }), layer('container')],
      quoi: phrase('Le ', champ('stroke'), ' est lié à un token ', role('background'), '. Ce champ se lie à un token ', role('border', true), '.'),
      encart: { forme: 'valeurs', titreAvant: AUJOURDHUI, titreApres: 'À créer', lignes: [{ id: 'a1', avant: [m(token('pastille/color/info/standard/background', { cause: 'background' }))], apres: [m(token('pastille/color/info/standard/border', { retenu: 'border' }))] }] },
      geste: phrase('Créez ce token, puis liez-le au ', champ('stroke'), '.'),
      actions: actions('Sélectionner', 'Ignorer ce layer'),
    },
  },
  {
    id: 'A2', titre: 'À faire, trois constats regroupés', source: 'C15, cas-41',
    carte: {
      id: 'A2', tete: { gravite: 'corriger' }, meta: '3 variantes',
      ou: [A2_VARIANTES, layer('container')],
      quoi: phrase('Le ', champ('fill'), ' de ces variantes est lié au token d’une autre variante.'),
      encart: {
        forme: 'valeurs', titreAvant: 'Lié aujourd’hui', titreApres: 'À créer', titreQui: 'Variante',
        lignes: [
          { id: 'success', qui: [m(valeursDe('Pastille', { Severity: 'success' }))], avant: [m(token('pastille/color/info/background', { cause: 'info' }))], apres: [m(token('pastille/color/success/background', { retenu: 'success' }))] },
          { id: 'warning', qui: [m(valeursDe('Pastille', { Severity: 'warning' }))], avant: [m(token('pastille/color/info/background', { cause: 'info' }))], apres: [m(token('pastille/color/warning/background', { retenu: 'warning' }))] },
          { id: 'info', qui: [m(valeursDe('Pastille', { Severity: 'info' }))], avant: [m(token('pastille/color/success/foreground', { cause: 'success' }))], apres: [m(token('pastille/color/info/foreground', { retenu: 'info' }))] },
        ],
      },
      geste: phrase('Créez le token de chaque variante, puis liez-le au ', champ('fill'), '.'),
      actions: actions('Sélectionner les 3 layers', 'Ignorer'),
    },
  },
  {
    id: 'A3', titre: 'Correction sur un layer', source: 'C24, cas-152',
    carte: { id: 'A3', tete: { gabarit: 'correction' }, ou: A3_OU(), quoi: A3_QUOI, encart: A3_VALEURS(), actions: actions('Appliquer', 'Sélectionner') },
  },
  {
    id: 'A4', titre: 'Correction par modèle, valeurs en dur', source: 'C24, cas-84',
    carte: {
      id: 'A4', tete: { gabarit: 'modele' }, meta: '3 liaisons',
      ou: [A4_VARIANTES, layer('Cadre')],
      quoi: phrase(A4_TAILLE('Small'), ' lie sa ', champ('height'), ' à ', variable('Layout', 'size/sm'), '. Les trois autres tailles ont une valeur en dur.'),
      encart: {
        forme: 'valeurs', titreAvant: AUJOURDHUI, titreApres: APRES_L_APPLICATION, titreQui: 'Variante', cases: true,
        lignes: [
          { id: 'medium', qui: [m(A4_TAILLE('Medium'))], avant: [m(enDur('40 px'))], apres: [m(variable('Layout', 'size/md'))] },
          { id: 'large', qui: [m(A4_TAILLE('Large'))], avant: [m(enDur('48 px'))], apres: [m(variable('Layout', 'size/lg'))] },
          { id: 'extra-large', qui: [m(A4_TAILLE('Extra Large'))], avant: [m(enDur('56 px'))], apres: [m(variable('Layout', 'size/xl'))], cochee: false },
        ],
      },
      actions: actions('Appliquer 2 liaisons', 'Sélectionner'),
    },
  },
  {
    id: 'A5', titre: 'Question sur un layer', source: 'C24, cas-162',
    carte: { id: 'A5', tete: { gabarit: 'question' }, ou: A5_OU(), quoi: A5_QUOI, encart: A5_ENCART, actions: actionsDeQuestion('Lier', 'Sélectionner', 'Plus tard') },
  },
  {
    id: 'A6', titre: 'Question de taille sans token exact', source: 'C29, cas-229',
    carte: {
      id: 'A6', tete: { gabarit: 'question' },
      ou: [variante('Pastille'), layer('racine')],
      quoi: phrase('Aucun token radius ne vaut la valeur du ', champ('radius'), '.'),
      consequence: [t('Lier change le rendu de ce layer.')],
      encart: { forme: 'choix', titre: 'Lier à', actuel: { titre: AUJOURDHUI, valeur: [m(enDur('13 px'))] }, reponses: [reponse('radius', [m(token('pastille/size/radius'))], { meta: '14 px, +1 px' })], propose: 'radius' },
      actions: actionsDeQuestion('Lier', 'Sélectionner', 'Plus tard'),
    },
  },
  {
    id: 'A7', titre: 'À faire sur un token du composant', source: 'C10, cas-39',
    carte: {
      id: 'A7', tete: { gravite: 'corriger' },
      ou: [collection('Components')],
      quoi: [t('UCM écrit la taille '), em('medium'), t(', pas '), em('md'), t('.')],
      encart: { forme: 'valeurs', titreAvant: AUJOURDHUI, titreApres: 'Attendu par UCM', lignes: [{ id: 'a7', avant: [m(token('pastille/size/md/padding-x', { retire: 'md' }))], apres: [m(token('pastille/size/medium/padding-x', { retenu: 'medium' }))] }] },
      geste: [t('Renommez ce token dans Figma.')],
      actions: actions('Ignorer'),
    },
  },
  {
    id: 'A8', titre: 'Code partagé avec l’Exporter', source: 'C35, cas-14',
    carte: {
      id: 'A8', tete: { gravite: 'verifier' },
      ou: [variante('Pastille'), layer('Pictogramme', 'INSTANCE')],
      quoi: [t('Ce layer est masqué, et aucune propriété ne l’affiche.')],
      geste: [t('Reliez sa visibilité à une propriété booléenne, ou supprimez-le.')],
      actions: actions('Sélectionner', 'Ignorer ce layer'),
    },
  },
  {
    id: 'A9', titre: 'Information sur un layer', source: 'C49, cas-123',
    carte: { id: 'A9', tete: { gravite: 'info' }, ou: [variante('Pastille'), layer('Pastille', 'ELLIPSE')], quoi: phrase('Le contraste n’est pas mesuré, car le ', champ('fill'), ' a un mode de fusion.') },
  },
  {
    id: 'A10', titre: 'Mesure de contraste dans un mode', source: 'C49, cas-145',
    carte: {
      id: 'A10', tete: { gravite: 'verifier' },
      ou: [variante('Pastille', { State: 'default' }), layer('Libellé', 'TEXT'), mode('Dark')],
      quoi: phrase('Le texte sur ', variable('Theme', 'elevation/page'), ' n’atteint pas le seuil.'),
      consequence: [t('UCM Palettes ne garantit pas ce contraste, car la couleur du texte ne vient pas du thème.')],
      encart: {
        forme: 'mesure', seuil: '4,5:1', titres: { gauche: 'Mode', apercu: 'Aperçu', contraste: 'Contraste', seuil: 'Seuil' },
        lignes: [
          { gauche: mode('Light'), fond: '#ffffff', encre: '#1a1a1a', ratio: '17,40:1', tenu: true },
          { gauche: mode('Dark'), fond: '#000000', encre: '#1a1a1a', ratio: '1,20:1', tenu: false, courante: true },
        ],
      },
      geste: phrase('Liez la ', champ('couleur du texte'), ' à une variable du thème.'),
      actions: actions('Sélectionner', 'Ignorer ce layer'),
    },
  },
  {
    id: 'A11', titre: 'À faire sur une variable du thème', source: 'C82, cas-259',
    carte: {
      id: 'A11', tete: { gravite: 'corriger' },
      ou: [variable('Theme', 'primary/surface/subtle')],
      quoi: phrase('Cette variable vise la nuance 50 de ', palette('primary'), ', qui ne l’a pas.'),
      encart: { forme: 'rampe', couleurs: RAMPES['primary']!, manque: 0, legende: [t('la nuance 50 manque')] },
      geste: [t('Ajoutez la nuance 50 à cette palette dans UCM Palettes.')],
    },
  },
  {
    id: 'A12', titre: 'Question sur une variable du thème, choix visuel', source: 'C82, cas-263',
    carte: {
      id: 'A12', tete: { gabarit: 'question' },
      ou: [variable('Theme', 'primary/solid/foreground'), mode('Light')],
      quoi: [t('Quel texte sur les boutons primary ?')],
      encart: {
        forme: 'choix', titre: 'Réponses',
        reponses: [
          reponse('noir', [t('Garder le texte noir')], { meta: '5,70:1', apercu: { forme: 'exemple', fond: '#3b82f6', encre: '#000000' } }),
          reponse('blanc', [t('Passer au texte blanc')], { meta: '3,67:1', apercu: { forme: 'exemple', fond: '#3b82f6', encre: '#ffffff' } }),
        ],
        propose: 'noir',
      },
      actions: actions('Choisir', 'Ouvrir la fiche'),
    },
  },
  {
    id: 'A13', titre: 'Correction de scopes', source: 'C82, cas-248',
    carte: {
      id: 'A13', tete: { gabarit: 'correction' }, meta: '2 variables',
      ou: [collection('Brands')],
      quoi: phrase('Une variable de cette collection ne se pose pas sur un layer. Les layers utilisent ', variable('Theme', 'primary/solid/default'), '.'),
      consequence: [t('Ces variables ne seront plus proposées dans la liste d’un layer.')],
      encart: {
        forme: 'valeurs', titreAvant: 'Scopes', titreApres: 'Après', titreQui: 'Variable', cases: true,
        lignes: [
          { id: '700', qui: [m(variable('Brands', 'primary/light/700', true))], avant: [m(scope('Frame fill')), t(' '), m(scope('Shape fill'))], apres: [t('aucun scope')] },
          { id: '600', qui: [m(variable('Brands', 'primary/light/600', true))], avant: [m(scope('Show in all'))], apres: [t('aucun scope')] },
        ],
      },
      actions: actions('Appliquer', 'Sélectionner'),
    },
  },
  {
    id: 'A14', titre: 'Onglet des ignorés', source: 'C24, cas-152',
    carte: {
      id: 'A14', tete: { gravite: 'corriger' }, etat: 'ignoree', meta: 'Ignoré dans ce fichier',
      ou: [variante('Pastille', { Severity: 'info' }), layer('icon', 'INSTANCE')],
      quoi: phrase('Le ', champ('fill'), ' est lié à un token ', role('background'), ' au lieu d’un token ', role('icon', true), '.'),
      actions: actions('Ne plus ignorer'),
    },
  },
  {
    id: 'A15', titre: 'Bloquant en tête du panneau', source: 'C30, cas-11',
    carte: {
      id: 'A15', tete: { gravite: 'bloquant' },
      ou: [variante('Pastille'), layer('Contour', 'VECTOR')],
      quoi: phrase('Le ', champ('stroke'), ' n’est lié à aucune variable.'),
      consequence: [t('Le contrat ne peut pas décrire ce stroke.')],
      geste: phrase('Liez le ', champ('stroke'), ' à un token ', role('border', true), ' du composant.'),
      actions: actions('Sélectionner', 'Ignorer ce layer'),
    },
  },
  {
    id: 'A16', titre: 'Choix d’une palette', source: 'C82, cas-272',
    carte: {
      id: 'A16', tete: { gabarit: 'question' },
      ou: [variable('Brands', 'secondary'), mode('marque-1', 'Brands', ['Brands'])],
      quoi: [t('Aucune palette n’est choisie. Architect crée ses variables après votre choix.')],
      encart: {
        forme: 'choix', titre: 'Réponses',
        reponses: ['ambre', 'cobalt', 'granite', 'orchidee', 'sapin'].map((nom) => reponse(nom, [m(palette(nom))], { apercu: { forme: 'rampe', couleurs: RAMPES[nom]! } })),
        propose: 'ambre',
      },
      actions: actions('Choisir', 'Plus tard'),
    },
  },
  {
    id: 'A17', titre: 'Point de l’Exporter', source: 'moteur de l’Exporter, extractSlotTokens.ts',
    carte: {
      id: 'A17', tete: { gravite: 'verifier' },
      ou: [variante('Pastille'), layer('Contour', 'VECTOR')],
      quoi: phrase('L’alignement du ', champ('stroke'), ' est illisible.'),
      consequence: [t('Le contrat ne dira pas s’il est inside, center ou outside.')],
      geste: [t('Vérifiez ce réglage dans Figma, puis réexportez.')],
      actions: actions('Voir dans Figma'),
    },
  },
  {
    id: 'A18', titre: 'Message de Palettes', source: 'galerie de Palettes, état reprise-partielle',
    carte: {
      id: 'A18', tete: { gravite: 'corriger' },
      ou: [palette('slate')],
      quoi: phrase('Des variables hors de la palette occupent ces noms, comme ', variable('Primitives', 'slate/dark/50'), '.'),
      geste: [t('Renommez ces variables dans Figma, ou changez le groupe de la destination, puis mettez à jour.')],
      actions: actions('Voir les variables'),
    },
  },
];

// ---------- Les têtes, les états, les épreuves ----------

const OU_DE_LA_TETE = (): Mention[] => [variante('Pastille', { Severity: 'info' }), layer('icon', 'INSTANCE')];

/** Les sept gravités et les trois gabarits, sur une même ligne Où : le contexte tombe toujours au même endroit. */
export const TETES: readonly CarteDeGalerie[] = (
  [['bloquant', { gravite: 'bloquant' }], ['corriger', { gravite: 'corriger' }], ['verifier', { gravite: 'verifier' }], ['info', { gravite: 'info' }], ['tenu', { gravite: 'tenu' }],
    ['correction', { gabarit: 'correction' }], ['modele', { gabarit: 'modele' }], ['question', { gabarit: 'question' }]] as const
).map(([id, tete]) => ({ id, titre: id, source: 'tête', carte: { id: `tete-${id}`, tete, ou: OU_DE_LA_TETE() } }));

const A3_BASE = { ou: A3_OU(), quoi: A3_QUOI };

export const ETATS: readonly CarteDeGalerie[] = [
  { id: 'decochee', titre: 'Correction décochée', source: 'A3', carte: { id: 'decochee', tete: { gabarit: 'correction' }, ou: A3_OU(), encart: A3_VALEURS(false), actions: actions('Appliquer', 'Sélectionner') } },
  {
    id: 'appliquee', titre: 'Appliquée', source: 'A3',
    carte: {
      id: 'appliquee', tete: { gabarit: 'correction' }, etat: 'appliquee', ou: A3_OU(),
      encart: { forme: 'valeurs', titreAvant: 'Avant', titreApres: 'Maintenant', lignes: [{ id: 'a3', avant: [m(token('pastille/color/info/background', { retire: 'background' }))], apres: [m(token('pastille/color/info/icon', { retenu: 'icon' }))] }] },
      actions: actions('Sélectionner'),
    },
  },
  { id: 'annulee', titre: 'Annulée par Ctrl+Z', source: 'A3', carte: { id: 'annulee', tete: { gabarit: 'correction' }, etat: 'annulee', ou: A3_OU(), encart: A3_VALEURS(false), actions: actions('Appliquer de nouveau', 'Sélectionner') } },
  { id: 'plus-tard', titre: 'Question remise à plus tard', source: 'A5', carte: { id: 'plus-tard', tete: { gabarit: 'question' }, etat: 'plus-tard', ou: A5_OU(), quoi: A5_QUOI, actions: actions('Répondre maintenant') } },
  { id: 'perimee', titre: 'Composant changé depuis l’analyse', source: 'A1', carte: { id: 'perimee', tete: { gravite: 'corriger' }, etat: 'perimee', ...A3_BASE, quoi: phrase('Le ', champ('fill'), ' est lié à un token ', role('background'), '.'), actions: actions('Relancer l’analyse') } },
];

const E_MOT_DE_PASSE = variante('Champ de saisie', { Size: 'Extra Large', State: 'focus visible', Type: 'password', Icon: 'leading and trailing' });
const E_DOUZE = variantes('Puce', 12);
const E_JAUGE = variantes('Jauge', 2);

const voir = (enfoncee: boolean): CarteDeConstat['actions'] => [
  { id: 'voir', libelle: 'Voir la variable', signe: 'voir-dans-le-tableau', enfoncee, nomAccessible: 'Voir la variable pastille/color/info/background dans le tableau' },
];

/** La bascule de la tête au repos, puis enfoncée sur une carte montrée. */
export const BASCULES: readonly CarteDeGalerie[] = [false, true].map((enfoncee) => {
  const id = enfoncee ? 'bascule-enfoncee' : 'bascule-au-repos';
  return { id, titre: enfoncee ? 'Bascule enfoncée, carte montrée' : 'Bascule au repos', source: 'P60', carte: { id, tete: { gravite: 'corriger' }, ...A3_BASE, actions: voir(enfoncee) } };
});

export const EPREUVES: readonly CarteDeGalerie[] = [
  {
    id: 'e-chemin-profond', titre: 'Variante à quatre propriétés, chemin profond', source: 'épreuve',
    carte: {
      id: 'e-chemin-profond', tete: { gabarit: 'correction' },
      ou: [E_MOT_DE_PASSE, layer('Icône de fin', 'INSTANCE')],
      quoi: phrase('Le ', champ('fill'), ' de cette icône est lié à un token ', role('background'), '.'),
      encart: { forme: 'valeurs', titreAvant: AUJOURDHUI, titreApres: APRES_L_APPLICATION, cases: true, lignes: [{ id: 'e1', avant: [m(token('champ-de-saisie/color/focus-visible/trailing-icon/background', { retire: 'background' }))], apres: [m(token('champ-de-saisie/color/focus-visible/trailing-icon/icon', { retenu: 'icon' }))] }] },
      actions: actions('Appliquer', 'Sélectionner'),
    },
  },
  {
    id: 'e-douze-variantes', titre: 'Douze variantes dépliées', source: 'épreuve',
    carte: {
      id: 'e-douze-variantes', tete: { gravite: 'corriger' }, meta: '12 variantes',
      ou: [E_DOUZE, layer('Libellé', 'TEXT')],
      quoi: phrase('La ', champ('couleur du texte'), ' de ces variantes n’est liée à aucune variable.'),
      geste: [t('Liez-la au token text de chaque variante.')],
      actions: actions('Sélectionner les 12 layers', 'Ignorer'),
    },
  },
  {
    id: 'e-modele', titre: 'Correction par modèle, valeurs longues', source: 'épreuve',
    carte: {
      id: 'e-modele', tete: { gabarit: 'modele' }, meta: '2 liaisons',
      ou: [E_JAUGE, layer('Cadre')],
      encart: {
        forme: 'valeurs', titreAvant: AUJOURDHUI, titreApres: 'Après', titreQui: 'Variante', cases: true,
        lignes: [
          { id: 'medium', qui: [m(A4_TAILLE('Medium'))], avant: [m(enDur('40 px'))], apres: [m(variable('Layout', 'size/md'))] },
          { id: 'extra-large', qui: [m(A4_TAILLE('Extra Large'))], avant: [m(enDur('56 px'))], apres: [m(variable('Layout', 'size/xl'))] },
        ],
      },
      actions: actions('Appliquer 2 liaisons', 'Sélectionner'),
    },
  },
  {
    id: 'e-mesure', titre: 'Mesure, trois modes', source: 'épreuve',
    carte: {
      id: 'e-mesure', tete: { gravite: 'verifier' },
      ou: [variante('Pastille', { State: 'default' }), layer('Libellé', 'TEXT'), mode('Dark'), mode('Intencial', 'Brands')],
      encart: {
        forme: 'mesure', seuil: '4,5:1', titres: { gauche: 'Mode', apercu: 'Aperçu', contraste: 'Contraste', seuil: 'Seuil' },
        lignes: [
          { gauche: mode('Light'), fond: '#ffffff', encre: '#1a1a1a', ratio: '17,40:1', tenu: true },
          { gauche: mode('Dark'), fond: '#000000', encre: '#1a1a1a', ratio: '1,20:1', tenu: false, courante: true },
          { gauche: mode('Apicil', 'Brands'), fond: '#0b3d91', encre: '#ffffff', ratio: '10,04:1', tenu: true },
        ],
      },
      actions: actions('Sélectionner', 'Ignorer ce layer'),
    },
  },
  {
    id: 'e-question', titre: 'Question, actions nombreuses', source: 'épreuve',
    carte: { id: 'e-question', tete: { gabarit: 'question' }, ou: A5_OU(), quoi: A5_QUOI, encart: A5_ENCART, actions: actionsDeQuestion('Lier', 'Sélectionner', 'Plus tard') },
  },
  {
    id: 'e-scopes', titre: 'Scopes, deux variables', source: 'épreuve',
    carte: {
      id: 'e-scopes', tete: { gabarit: 'correction' },
      ou: [collection('Brands')],
      encart: {
        forme: 'valeurs', titreAvant: 'Scopes', titreApres: 'Après', titreQui: 'Variable', cases: true,
        lignes: [{ id: '700', qui: [m(variable('Brands', 'primary/light/700', true))], avant: [m(scope('Frame fill')), t(' '), m(scope('Shape fill'))], apres: [t('aucun scope')] }],
      },
      actions: actions('Appliquer', 'Sélectionner'),
    },
  },
];

// ---------- Les cartes enrichies et la carte de composant ----------

const exemple = (encre: string, fond: string, contraste: string) => ({ exemple: { encre, fond, contraste } });

/** Les textes posés sur leurs fonds : la question montre ses variables avant ses réponses. */
const TEXTES_SUR_FOND: EncartDObjets = {
  forme: 'objets',
  lignes: [
    { id: 'info', nom: [m(token('banniere/info/texte'))], nomAccessible: 'banniere info texte', detail: 'Light et Dark', avant: exemple('#8ab4f8', '#e8f0fe', '1,83:1') },
    { id: 'alerte', nom: [m(token('banniere/alerte/texte'))], nomAccessible: 'banniere alerte texte', detail: 'Light', avant: exemple('#f4b400', '#fef7e0', '1,72:1') },
  ],
};

const REPONSES_DE_TEXTE: EncartDeCarte = {
  forme: 'choix',
  titre: 'Quel texte écrire ?',
  reponses: [
    reponse('fonce', [t('Le texte foncé')], { meta: '7,20:1' }),
    reponse('garder', [t('Garder les textes')]),
  ],
  propose: 'fonce',
};

const FONDS_EN_DUR: EncartDObjets = {
  forme: 'objets',
  cases: true,
  visibles: 2,
  suite: 'Voir les 2 autres',
  lignes: ['info', 'alerte', 'succes', 'survol'].map((nom, rang) => ({
    id: nom,
    nom: [m(token(`banniere/${nom}/fond`))],
    nomAccessible: `banniere ${nom} fond`,
    detail: 'Light',
    avant: { couleur: ['#e8f0fe', '#fef7e0', '#e6f4ea', '#1a73e833'][rang]! },
    apres: { texte: `Teinte/${nom}/100` },
    cochee: rang !== 1,
  })),
};

/** Les cartes qui portent un titre, le signe du composant, des objets et une note. */
export const ENRICHIES: readonly CarteDeGalerie[] = [
  {
    id: 'c-question', titre: 'Question qui montre ses variables', source: 'P58, lot 11.7',
    carte: {
      id: 'c-question', tete: { gabarit: 'question' }, signeDuLieu: 'component', ou: [variante('banniere'), collection('Theme')],
      titre: phrase('Deux textes se lisent mal sur leur fond.'),
      quoi: phrase('Le texte ne suit pas la couleur du fond.'),
      objets: TEXTES_SUR_FOND,
      encart: REPONSES_DE_TEXTE,
      note: 'La réponse vaut pour les deux textes.',
      actions: actions('Appliquer', 'Plus tard'),
    },
  },
  {
    id: 'c-cases', titre: 'Correction à cases, avec une suite', source: 'P58, lot 11.7',
    carte: {
      id: 'c-cases', tete: { gabarit: 'correction' }, signeDuLieu: 'component', ou: [variante('banniere')],
      titre: phrase('Quatre fonds ont une couleur écrite à la main.'),
      objets: FONDS_EN_DUR,
      actions: actions('Appliquer', 'Sélectionner'),
    },
  },
];

export const COMPOSANT: CarteDeComposant = {
  id: 'composant:banniere',
  genre: 'Composant dans Theme',
  nom: 'banniere',
  bascule: { id: 'voir', libelle: 'Voir', signe: 'voir-dans-le-tableau', enfoncee: false },
  points: [
    {
      resume: '2 variables',
      carte: {
        id: 'p-question', tete: { gabarit: 'question' }, ou: [],
        titre: phrase('Deux textes se lisent mal sur leur fond.'),
        objets: TEXTES_SUR_FOND,
        encart: REPONSES_DE_TEXTE,
        actions: actions('Appliquer', 'Plus tard'),
      },
    },
    {
      resume: '1 variable',
      carte: {
        id: 'p-corriger', tete: { gravite: 'corriger' }, ou: [],
        titre: phrase('La bordure reprend la couleur du fond.'),
        quoi: phrase('La bordure ne se voit pas.'),
        objets: { forme: 'objets', lignes: [{ id: 'bordure', nom: [m(token('banniere/info/bordure'))], nomAccessible: 'banniere info bordure', avant: { couleur: '#e8f0fe' }, apres: { couleur: '#1a73e8' } }] },
        geste: phrase('Choisissez une bordure plus foncée.'),
        actions: actions('Sélectionner', 'Ignorer'),
      },
    },
    {
      resume: '4 variables',
      carte: {
        id: 'p-cases', tete: { gabarit: 'correction' }, ou: [],
        titre: phrase('Quatre fonds ont une couleur écrite à la main.'),
        objets: FONDS_EN_DUR,
        note: 'Les couleurs ne changent pas à l’écran.',
        actions: actions('Appliquer', 'Sélectionner'),
      },
    },
  ],
};
