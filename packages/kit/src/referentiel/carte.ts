/**
 * La carte de constat en données pures : ce que le panneau d'un plugin dessine pour un constat, une correction ou une question.
 *
 * Ce fichier est l'unique modèle de la carte ; le socle la dessine, aucun plugin ne pose lui-même une tête, une ligne Où, un encart ou
 * une rangée d'actions. Il ne fixe aucun libellé d'écran : titres de colonnes, mots de la tête d'un gabarit, boutons et phrases arrivent du
 * plugin, qui est bilingue (Palettes). Seule la gravité garde sa source, `TYPES_D_ALERTE` de `signaux.ts` (son identifiant et son libellé,
 * `tenu` compris). Les objets cités sont des `Mention` de `mentions.ts`, jamais des chaînes.
 *
 * Sept places, dans cet ordre : tête, ligne Où, quoi et conséquence (sous le titre), objets, encart, geste, actions. Une note précède les
 * actions. Une place absente disparaît. `CarteDeComposant` réunit les défauts d'un composant : un point par carte.
 *
 * Après une modification : relancer `npm test` et changer la version du kit.
 */
import type { Mention, SorteDeMention } from './mentions.js';
import type { TypeDAlerte } from './signaux.js';
import { SIGNES } from './signes.js';

/**
 * Un morceau de phrase : du texte, un objet cité, ou un mot en gras (`medium` et `md` dans « UCM écrit `medium`, pas `md` »). `discret`
 * met un texte en gris, pour ce qui n'est pas un objet mais une absence (« aucun scope »).
 */
export type Morceau = { texte: string; discret?: true } | { mention: Mention } | { emphase: string };

export const morceauTexte = (texte: string): Morceau => ({ texte });
/** Un texte en gris : une absence que la phrase dit sans la citer comme un objet. */
export const morceauDiscret = (texte: string): Morceau => ({ texte, discret: true });
export const morceauMention = (mention: Mention): Morceau => ({ mention });
export const morceauEmphase = (emphase: string): Morceau => ({ emphase });

/** Le texte d'une phrase sans mise en forme, pour un nom accessible : une emphase entre accents graves, une mention par ses segments séparés d'une espace. */
export const aplatirLesMorceaux = (morceaux: readonly Morceau[]): string =>
  morceaux.map((m) => ('texte' in m ? m.texte : 'emphase' in m ? `\`${m.emphase}\`` : m.mention.segments.map((segment) => segment.texte).join(' '))).join('');

/** Une correction, une correction par modèle ou une question : une tête sans gravité, au liseré neutre. */
export type GabaritDeCarte = 'correction' | 'modele' | 'question';

/** La tête porte une gravité du kit (`tenu` pour un succès de Palettes) ou un gabarit, jamais les deux. */
export type TeteDeCarte =
  | { gravite: TypeDAlerte; gabarit?: never }
  | { gabarit: GabaritDeCarte; gravite?: never };

/**
 * L'état d'une carte après un geste du designer ; il change la tête et les actions, pas le squelette. `gardee` : le designer a gardé le
 * constat tel quel, la tête et le liseré sont ceux d'une carte appliquée. `ignoree` garde sa gravité : le problème demeure.
 */
export type EtatDeCarte = 'appliquee' | 'annulee' | 'plus-tard' | 'perimee' | 'ignoree' | 'gardee';

/** `cochee` absente : la ligne est cochée. Sans `cases`, la case n'existe pas et `cochee` ne dit rien. `sansCase` : la ligne n'a pas de case dans un encart à cases (une liaison qui attend la publication de sa variable). */
export interface LigneDeValeurs {
  id: string;
  sansCase?: true;
  /** Ce que la ligne désigne (un layer, une variante), dans la colonne « qui ». */
  qui?: readonly Morceau[];
  avant: readonly Morceau[];
  apres: readonly Morceau[];
  cochee?: boolean;
}

/** Deux colonnes, aujourd'hui et après. `titreQui` nomme la colonne « qui », qui n'existe que si une ligne a un `qui`. */
export interface EncartDeValeurs {
  forme: 'valeurs';
  titreAvant: string;
  titreApres: string;
  titreQui?: string;
  /** Une case ouvre chaque ligne d'une correction. */
  cases?: boolean;
  /** Les cases sont grisées : l'analyse est périmée, ou le geste est déjà fait. */
  casesInactives?: boolean;
  lignes: readonly LigneDeValeurs[];
}

/** L'aperçu d'une réponse : un exemple (fond et encre `#rrggbb`), ou une rampe de couleurs. */
export type ApercuDeReponse = { forme: 'exemple'; fond: string; encre: string } | { forme: 'rampe'; couleurs: readonly string[] };

export interface ReponseDeChoix {
  id: string;
  texte: readonly Morceau[];
  meta?: string;
  toujoursVisible?: boolean;
  apercu?: ApercuDeReponse;
}

/** Une question : la valeur de maintenant, puis les réponses. `propose` est l'`id` de la réponse choisie d'avance. */
export interface EncartDeChoix {
  forme: 'choix';
  titre: string;
  actuel?: { titre: string; valeur: readonly Morceau[] };
  reponses: readonly ReponseDeChoix[];
  propose?: string;
  /** Au-delà de `visibles` réponses, `suite` ouvre les autres sur place ; une réponse choisie reste visible. */
  visibles?: number;
  suite?: string;
  /** Un champ filtre les réponses, qui défilent dans la carte : `valeur` est le texte déjà tapé, `vide` ce que dit une recherche sans réponse. */
  recherche?: { valeur: string; nomAccessible: string; vide: string };
  /** Ce que la réponse tirée écrira : un encart de valeurs, dessiné sous les réponses. Absent tant qu'aucune réponse n'est tirée. */
  effet?: EncartDeValeurs;
}

/**
 * Un texte conservé par le plugin. Entrée déclenche `action` seulement quand le nom n'est pas vide. Avec `effet` (le texte est déjà
 * répondu), `action` peut ne plus être un bouton : la carte porte alors le bouton principal qui écrit l'effet.
 */
export interface EncartDeSaisie {
  forme: 'saisie';
  titre: string;
  nomAccessible: string;
  valeur: string;
  action: string;
  refus?: string;
  inactive?: boolean;
  effet?: EncartDeValeurs;
}

/**
 * `gauche` est la clé de la ligne (mode, intensité) ; `courante` met en avant la ligne que la ligne Où cite. `fond` et `encre` donnent
 * l'aperçu : une ligne dont le relevé n'a pas gardé les couleurs n'a pas d'aperçu.
 */
export interface LigneDeMesure {
  gauche: Mention;
  fond?: string;
  encre?: string;
  ratio: string;
  tenu: boolean;
  courante?: boolean;
}

export interface EncartDeMesure {
  forme: 'mesure';
  seuil: string;
  /** Les titres des colonnes, fournis par le plugin (Palettes est bilingue) : la clé (Mode, Intensité), l’aperçu, le contraste, le seuil. */
  titres: { gauche: string; apercu: string; contraste: string; seuil: string };
  lignes: readonly LigneDeMesure[];
}

export interface EncartDeListe {
  forme: 'liste';
  titre?: string;
  lignes: readonly (readonly Morceau[])[];
}

/** Une rampe de couleurs (`couleurs`, du plus clair au plus foncé) ; `manque` et `cible` sont des rangs de ce tableau. */
export interface EncartDeRampe {
  forme: 'rampe';
  couleurs: readonly string[];
  manque?: number;
  cible?: number;
  legende: readonly Morceau[];
}

/**
 * Un champ d'un style, écrit en dur, et les variables qui valent la même chose (C95). Chaque ligne de `candidates` se lit sans se choisir :
 * ni case ni bouton. `suite` range les candidates au-delà des premières dans un repli ; `vide` est la phrase d'un champ sans candidate.
 */
export interface ChampDeCarte {
  id: string;
  ligne: readonly Morceau[];
  titre: string;
  candidates: readonly ReponseDeChoix[];
  suite?: { titre: string; candidates: readonly ReponseDeChoix[] };
  vide?: string;
}

export interface EncartDeChamps {
  forme: 'champs';
  champs: readonly ChampDeCarte[];
}

/** Ce qu'une colonne d'une ligne d'encart montre : une couleur `#rrggbb` ou `#rrggbbaa`, un texte court, ou un texte posé sur son fond avec son contraste. */
export type ValeurDeLigne =
  | { couleur: string }
  | { texte: string }
  | { exemple: { encre: string; fond: string; contraste: string } }
  | { paire: { couleurs: readonly string[]; contraste: string } };

/** Une variable d'un défaut. `detail` dit ses modes, en petit. Sans `apres`, la ligne n'a pas de flèche. `cochee` absente : cochée. `sansCase` : la ligne n'a pas de case dans un encart à cases, car aucun geste ne la vise. */
export interface LigneDObjet { id: string; sansCase?: true; nom: readonly Morceau[]; nomAccessible: string; detail?: string; raison?: string; avant?: ValeurDeLigne; apres?: ValeurDeLigne; cochee?: boolean; action?: ActionDeCarte }

/** Les variables d'un défaut. Au-delà de `visibles` lignes, `suite` ouvre les autres sur place. */
export interface EncartDObjets { forme: 'objets'; titreAvant?: string; titreApres?: string; cases?: boolean; casesInactives?: boolean; visibles?: number; suite?: string; lignes: readonly LigneDObjet[] }

export type EncartDeCarte = EncartDeChamps | EncartDeValeurs | EncartDeChoix | EncartDeSaisie | EncartDeMesure | EncartDeListe | EncartDeRampe | EncartDObjets;

/**
 * `principale` : le bouton bordé, au plus un par carte. `rare` : la rangée sous « ⋯ ». `enfoncee`, `true` ou `false`, fait de l’action une
 * bascule : elle se pose à droite de la tête, hors de la rangée d’actions, au plus une par carte ; `true` marque aussi la carte comme montrée.
 */
export interface ActionDeCarte {
  id: string;
  libelle: string;
  principale?: boolean;
  rare?: boolean;
  /** Le bouton est grisé : l'analyse est périmée, ou le geste est déjà fait. */
  inactive?: boolean;
  /** Le nom que lit un lecteur d'écran quand le libellé seul ne dit pas sur quoi l'action porte. */
  nomAccessible?: string;
  /** Un identifiant de `SIGNES`, dessiné devant le libellé d'une bascule. */
  signe?: string;
  enfoncee?: boolean;
}

export interface CarteDeConstat {
  id: string;
  tete: TeteDeCarte;
  etat?: EtatDeCarte;
  /** Ce qui suit le mot de la tête, à droite : le nombre de lignes d'un groupe, l'état en mots. */
  meta?: string;
  /** La ligne Où, du plus large au plus précis. Le panneau d'une mention à plusieurs variantes vient de `mention.liste`. */
  ou: readonly Mention[];
  /** La petite icône du composant, au début de la ligne Où. */
  signeDuLieu?: 'component';
  /** Le constat en une phrase courte, en gras, au-dessus de `quoi`. */
  titre?: readonly Morceau[];
  quoi?: readonly Morceau[];
  consequence?: readonly Morceau[];
  /** Les variables du défaut, avant `encart` : une question les montre avant ses réponses. */
  objets?: EncartDObjets;
  /** Une liste secondaire, après les objets et avant les réponses. */
  complement?: { introduction: string; objets: EncartDObjets };
  encart?: EncartDeCarte;
  geste?: readonly Morceau[];
  /** Un texte gris, juste avant les actions. */
  note?: string;
  actions?: readonly ActionDeCarte[];
}

/** Les défauts d'un composant dans une catégorie (deux au moins). Chaque point est une carte sans ligne Où ; `resume` se lit sous son titre, que le point soit fermé ou ouvert. */
export interface PointDeComposant { carte: CarteDeConstat; resume?: string }
export interface CarteDeComposant { id: string; genre: string; nom: string; bascule?: ActionDeCarte; points: readonly PointDeComposant[] }

/** Le champ de Figma et le rôle de token sont des mots, pas des objets qu'on sélectionne : leur répétition ne gêne pas. */
const SORTES_SANS_UNICITE: ReadonlySet<SorteDeMention> = new Set<SorteDeMention>(['champ', 'role']);

const mentionsDesMorceaux = (morceaux: readonly Morceau[] | undefined): Mention[] =>
  (morceaux ?? []).flatMap((m) => ('mention' in m ? [m.mention] : []));

const uneParCle = (mentions: readonly Mention[]): Mention[] => [...new Map(mentions.map((m) => [cleDeMention(m), m] as const)).values()];

/**
 * Les mentions de l'encart. Chaque ligne d'un encart de valeurs est une variante distincte : le même token peut revenir d'une ligne à
 * l'autre dans une colonne, et la colonne le compte une fois. La colonne de gauche d'une mesure est la clé de ses lignes, pas une citation : le mode que la ligne Où
 * nomme y reparaît, pour mettre en avant la ligne courante.
 */
function mentionsDeLEncart(encart: EncartDeCarte | undefined): Mention[] {
  if (encart === undefined) return [];
  switch (encart.forme) {
    case 'valeurs': return (['qui', 'avant', 'apres'] as const).flatMap((colonne) => uneParCle(encart.lignes.flatMap((l) => mentionsDesMorceaux(l[colonne]))));
    case 'choix': return [...mentionsDesMorceaux(encart.actuel?.valeur), ...encart.reponses.flatMap((r) => mentionsDesMorceaux(r.texte)), ...mentionsDeLEncart(encart.effet)];
    case 'liste': return encart.lignes.flatMap(mentionsDesMorceaux);
    case 'champs': return encart.champs.flatMap((champ) => [...mentionsDesMorceaux(champ.ligne), ...[...champ.candidates, ...(champ.suite?.candidates ?? [])].flatMap((r) => mentionsDesMorceaux(r.texte))]);
    case 'rampe': return mentionsDesMorceaux(encart.legende);
    case 'mesure': return [];
    case 'saisie': return mentionsDeLEncart(encart.effet);
    // Chaque ligne est une variable distincte : la colonne des noms compte un nom une fois, comme une colonne de valeurs.
    case 'objets': return uneParCle(encart.lignes.flatMap((l) => mentionsDesMorceaux(l.nom)));
  }
}

const cleDeMention = (mention: Mention): string => `${mention.sorte}\u0000${mention.segments.map((s) => s.texte).join('\u0001')}`;

/**
 * Les objets que la carte cite plus d'une fois, un par objet, dans l'ordre de leur première citation. Deux mentions sont le même objet
 * quand leur sorte et le texte de leurs segments sont égaux. Un champ de Figma ou un rôle de token n'est jamais rendu. Les variantes
 * que la liste d'une mention déplie ne sont pas des citations.
 */
export function objetsRepetes(carte: CarteDeConstat): Mention[] {
  const cites = [
    ...carte.ou,
    ...mentionsDesMorceaux(carte.titre),
    ...mentionsDesMorceaux(carte.quoi),
    ...mentionsDesMorceaux(carte.consequence),
    ...mentionsDeLEncart(carte.objets),
    ...mentionsDeLEncart(carte.encart),
    ...mentionsDesMorceaux(carte.geste),
  ].filter((m) => !SORTES_SANS_UNICITE.has(m.sorte));
  const comptes = new Map<string, { mention: Mention; n: number }>();
  for (const mention of cites) {
    const cle = cleDeMention(mention);
    const vu = comptes.get(cle);
    if (vu) vu.n += 1;
    else comptes.set(cle, { mention, n: 1 });
  }
  return [...comptes.values()].filter((c) => c.n > 1).map((c) => c.mention);
}

const identifiantsEnDouble = (ids: readonly string[]): string[] => [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];

const COULEUR = /^#(?:[0-9a-f]{6}|[0-9a-f]{8})$/i;

function erreursDesObjets(encart: EncartDObjets): string[] {
  const erreurs: string[] = [];
  for (const id of identifiantsEnDouble(encart.lignes.map((l) => l.id))) erreurs.push(`encart objets : l’identifiant « ${id} » est employé deux fois`);
  for (const valeur of encart.lignes.flatMap((l) => [l.avant, l.apres])) {
    if (valeur === undefined || 'texte' in valeur) continue;
    const couleurs = 'couleur' in valeur ? [valeur.couleur] : 'paire' in valeur ? valeur.paire.couleurs : [valeur.exemple.encre, valeur.exemple.fond];
    for (const couleur of couleurs) if (!COULEUR.test(couleur)) erreurs.push(`encart objets : « ${couleur} » n’est pas une couleur #rrggbb ou #rrggbbaa`);
  }
  const { visibles, suite, lignes } = encart;
  if (visibles !== undefined && !(Number.isInteger(visibles) && visibles > 0)) erreurs.push(`encart objets : « visibles » vaut ${visibles}, un entier positif est attendu`);
  else if (visibles !== undefined && lignes.length > visibles && suite === undefined) erreurs.push('encart objets : « suite » manque pour ouvrir les autres lignes');
  return erreurs;
}

/**
 * Les écarts d'une carte aux règles que le type ne dit pas : un seul bouton principal, jamais principal et rare, une seule bascule, ni
 * principale ni rare, un signe qui existe, des identifiants distincts, une réponse proposée qui existe, une seule ligne courante, des rangs
 * de rampe dans la rampe, des couleurs d'objets lisibles, et une seule liste à cases : les gestes d'une case ne disent pas la liste.
 * Vide : la carte est valide.
 */
export function erreursDeCarte(carte: CarteDeConstat): string[] {
  const erreurs: string[] = [];
  const actions = carte.actions ?? [];
  const principales = actions.filter((a) => a.principale === true).length;
  if (principales > 1) erreurs.push(`actions : au plus une action principale, ${principales} trouvées`);
  for (const id of identifiantsEnDouble(actions.map((a) => a.id))) erreurs.push(`actions : l’identifiant « ${id} » est employé deux fois`);
  for (const a of actions) if (a.principale === true && a.rare === true) erreurs.push(`actions : « ${a.id} » est principale et rare`);
  const bascules = actions.filter((a) => a.enfoncee !== undefined);
  if (bascules.length > 1) erreurs.push(`actions : au plus une bascule, ${bascules.length} trouvées`);
  for (const a of bascules) if (a.principale === true || a.rare === true) erreurs.push(`actions : « ${a.id} » est une bascule, ni principale ni rare`);
  for (const a of actions) if (a.signe !== undefined && !SIGNES.some((signe) => signe.id === a.signe)) erreurs.push(`actions : le signe « ${a.signe} » n’existe pas`);

  const encart = carte.encart;
  const valeurs = encart?.forme === 'valeurs' ? encart : encart?.forme === 'choix' || encart?.forme === 'saisie' ? encart.effet : undefined;
  for (const id of identifiantsEnDouble(valeurs?.lignes.map((l) => l.id) ?? [])) erreurs.push(`encart valeurs : l’identifiant « ${id} » est employé deux fois`);
  const objets = [carte.objets, encart?.forme === 'objets' ? encart : undefined].filter((liste) => liste !== undefined);
  for (const liste of objets) erreurs.push(...erreursDesObjets(liste));
  const aCases = [...objets, valeurs].filter((liste) => liste?.cases === true).length;
  if (aCases > 1) erreurs.push(`cases : une seule liste à cases par carte, ${aCases} trouvées`);
  if (encart?.forme === 'choix') {
    for (const id of identifiantsEnDouble(encart.reponses.map((r) => r.id))) erreurs.push(`encart choix : l’identifiant « ${id} » est employé deux fois`);
    if (encart.propose !== undefined && !encart.reponses.some((r) => r.id === encart.propose)) {
      erreurs.push(`encart choix : la réponse proposée « ${encart.propose} » n’existe pas`);
    }
    if (encart.recherche !== undefined && encart.suite !== undefined) erreurs.push('encart choix : une liste à recherche défile, sans « suite »');
  } else if (encart?.forme === 'saisie') {
    if (encart.effet === undefined && !actions.some((action) => action.id === encart.action && action.principale === true)) erreurs.push(`encart saisie : l’action « ${encart.action} » doit être principale`);
  } else if (encart?.forme === 'mesure') {
    const courantes = encart.lignes.filter((l) => l.courante === true).length;
    if (courantes > 1) erreurs.push(`encart mesure : une seule ligne peut être la courante, ${courantes} trouvées`);
  } else if (encart?.forme === 'champs') {
    for (const id of identifiantsEnDouble(encart.champs.map((c) => c.id))) erreurs.push(`encart champs : l’identifiant « ${id} » est employé deux fois`);
    for (const champ of encart.champs) {
      for (const id of identifiantsEnDouble([...champ.candidates, ...(champ.suite?.candidates ?? [])].map((r) => r.id))) erreurs.push(`encart champs : l’identifiant « ${id} » est employé deux fois dans « ${champ.id} »`);
    }
  } else if (encart?.forme === 'rampe') {
    const dehors = (rang: number | undefined): boolean => rang !== undefined && !(Number.isInteger(rang) && rang >= 0 && rang < encart.couleurs.length);
    if (dehors(encart.manque)) erreurs.push(`encart rampe : le rang manquant ${encart.manque} sort de la rampe`);
    if (dehors(encart.cible)) erreurs.push(`encart rampe : le rang cible ${encart.cible} sort de la rampe`);
  }
  return erreurs;
}

/**
 * Les écarts d'une carte de composant : deux points au moins, aux identifiants distincts, chacun avec un titre, sans ligne Où ni bascule
 * (le corps d'un point n'a pas de tête où la poser), une bascule d'en-tête qui a `enfoncee`, puis les écarts de chaque point.
 */
export function erreursDeCarteDeComposant(carte: CarteDeComposant): string[] {
  const erreurs: string[] = [];
  if (carte.points.length < 2) erreurs.push(`points : au moins deux, ${carte.points.length} trouvé`);
  for (const id of identifiantsEnDouble(carte.points.map((p) => p.carte.id))) erreurs.push(`points : l’identifiant « ${id} » est employé deux fois`);
  if (carte.bascule !== undefined && carte.bascule.enfoncee === undefined) erreurs.push(`bascule : « ${carte.bascule.id} » n’a pas « enfoncee »`);
  for (const { carte: point } of carte.points) {
    const ecarts = [
      ...(point.titre === undefined || point.titre.length === 0 ? ['le titre manque'] : []),
      ...(point.ou.length > 0 ? ['un point n’a pas de ligne Où'] : []),
      ...(point.actions?.some((a) => a.enfoncee !== undefined) ? ['un point n’a pas de bascule'] : []),
      ...erreursDeCarte(point),
    ];
    erreurs.push(...ecarts.map((ecart) => `point « ${point.id} » : ${ecart}`));
  }
  return erreurs;
}
