/**
 * Du contrat d'un composant au modèle de ses règles d'usage.
 *
 * Ce module ne touche ni Figma ni le document : il dit quelles règles poser,
 * dans quel ordre, et ce que chacune écrira dans son calque `prop`. Ce que le
 * template ne pose pas est aussi une décision : `@default`, `@do`, `@dont` et
 * `@pairs` demandent un jugement que le contrat ne porte pas, et les propriétés
 * `TEXT`, `INSTANCE_SWAP`, `SLOT` et les icônes runtime n'ont aucun tag qui les
 * documente.
 *
 * Une section se désigne par le tag de son exemple, jamais par son nom : le
 * moteur ignore les noms de section, et le maître range déjà un exemple de
 * chaque tag dans la sienne.
 */
import { estUneValeurDesactivee } from '@ucm-kit/core/format';
import type { Contract, ContractProp, PieceSource } from '@ucm-kit/core/format';
import { CALQUES_DU_KIT_DE_REGLES, nomCompacte } from '@ucm-kit/core/referentiel';
import type { RuleTag } from '@ucm-kit/core/referentiel';
import { porteLeNom } from '../contract/extractRules';
import type { ResultatInterne } from '../analyse/resultat';
import { clesDeclareesParLePorteur } from '../contract/imbriques';
import type { ReleveDeSource } from '../contract/extractRules';
import { cleDeRegle, iconPolicyFromVisibility, ruleTagFromLayerName } from '../contract/rulesModel';

/** Ce que le modèle lit du contrat, et rien d'autre. */
export type ContratLu = Pick<Contract, 'props' | 'stateModel'>;

/**
 * Le contrat réduit à la surface du composant sélectionné : ce qu'il déclare
 * lui-même, et ce qu'une pièce interne lui prête.
 *
 * Une pièce interne du composant sélectionné, que Figma ne publie pas, n'existe que
 * dans ce composant : personne ne l'instanciera seule, elle n'aura donc jamais
 * de règles à elle, et ses propriétés sont celles du parent, à documenter ici.
 * Un composant publié, lui, n'est traversé que faute d'être reconnu comme
 * dépendance, ce qui demande un conteneur de règles : poser ses propriétés, ou
 * celles de sa propre architecture, ferait documenter au designer l'API du
 * voisin, sous le nom du parent, et elles s'en iront du contrat dès que ce
 * voisin aura ses règles.
 *
 * L'appelant fait le tri, seul à voir l'arbre Figma ; cette fonction reçoit la
 * surface déjà tranchée. L'ordre du contrat est gardé, et une propriété remontée
 * retrouve donc la place qu'elle occupe dans la surface publiée.
 *
 * `stateModel` n'est pas filtré : son axe vient des variants du composant
 * sélectionné, jamais d'un wrapper.
 */
export function restreindreAuParent(
  contrat: ContratLu,
  surfaceDuParent: ReadonlySet<string>,
): ContratLu {
  const props = Object.fromEntries(
    Object.entries(contrat.props ?? {}).filter(([cle]) => surfaceDuParent.has(cle)),
  );
  return { props, stateModel: contrat.stateModel };
}

/**
 * Les clés du contrat que les règles du parent peuvent viser : ce que le composant
 * sélectionné déclare, et ce que sa propre architecture lui prête (`auParent` du
 * relevé des imbriqués). Une prop qu'une instance exposée apporte, composant publié
 * ou pièce interne, n'y entre pas : elle reçoit sa règle chez le composant qui la
 * déclare, et le contrat la publie quand même.
 *
 * La taille d'une icône exposée (`taillesDIconesExposees`, marquée par le moteur)
 * est écartée même prêtée au parent : elle suit celle du composant, aucune règle
 * ne la réclame.
 *
 * Source des deux lecteurs : la création de l'Exporter (`creerRegles`) et la lecture
 * d'Architect (`lireLesRegles`) l'appellent. `null` quand les déclarations du
 * composant ne se lisent pas : l'appelant choisit son repli.
 */
export function surfaceDesReglesDuParent(
  declarees: ReadonlySet<string> | null,
  auParent: readonly string[],
  taillesDIconesExposees: readonly string[] = [],
): ReadonlySet<string> | null {
  if (!declarees) return null;
  const ecartees = new Set(taillesDIconesExposees);
  return new Set([...declarees, ...auParent].filter((cle) => !ecartees.has(cle)));
}

/**
 * Une règle à poser, ou un séparateur. `cible` est le texte du calque `prop` ;
 * son absence dit que la règle n'en écrit aucun, et que le calque garde le
 * texte d'aide du maître. `description` est le texte du calque `content` d'une
 * règle relue dans le document, marqueur compris ; une règle du modèle n'en
 * porte pas.
 */
export type ElementDeModele =
  | { genre: 'regle'; tag: RuleTag; cible?: string; description?: string; icone?: string; choixIcone?: { nature: 'taille' | 'icone'; reponse: 'strict' | 'modifiable' }; visibilites?: Record<string, boolean> }
  | { genre: 'separateur' };

/** Les éléments d'une section, dans l'ordre où le template les pose. */
export type SectionDeModele = { tag: RuleTag; elements: ElementDeModele[] };

/** Le contenu complet d'un conteneur de règles, avant toute écriture. */
export type ModeleDeRegles = { nom: string; sections: SectionDeModele[] };

/**
 * Les cibles `@prop`, un groupe par axe : les axes d'API dans l'ordre de
 * `props`, puis l'axe d'états.
 *
 * La clé lue est celle que le contrat publie, jamais le nom Figma : un axe que
 * la couche sémantique a renommé en `size` ne se retrouve plus sous `Scale`,
 * et la règle posée ne documenterait personne.
 */
function groupesDeCibles(contrat: ContratLu): string[][] {
  const groupes: string[][] = [];
  for (const [cle, prop] of Object.entries(contrat.props ?? {})) {
    if (prop.type !== 'enum' || prop.values.length === 0) continue;
    groupes.push(prop.values.map((valeur) => `${cle}.${valeur}`));
  }
  const etats = contrat.stateModel;
  if (etats) {
    const valeurs = Object.keys(etats.states);
    if (valeurs.length > 0) groupes.push(valeurs.map((etat) => `${etats.axis}.${etat}`));
  }
  return groupes;
}

/**
 * Les règles d'un groupe, séparées du groupe précédent par un `divider`. Une cible
 * qui a un texte repris le porte dans `description`, tel quel.
 */
function reglesDesGroupes(groupes: string[][], repris: ReadonlyMap<string, string>): ElementDeModele[] {
  const elements: ElementDeModele[] = [];
  for (const groupe of groupes) {
    if (elements.length > 0) elements.push({ genre: 'separateur' });
    for (const cible of groupe) {
      const description = repris.get(cible);
      elements.push({ genre: 'regle', tag: 'prop', cible, ...(description === undefined ? {} : { description }) });
    }
  }
  return elements;
}

/**
 * Les clés des boolean properties à documenter.
 *
 * `disabled` fabriquée depuis la valeur Disable de l'axe d'états n'en est pas
 * une : sa documentation appartient à la règle `@prop` de cet état, et deux
 * règles pour un même fait se contrediraient.
 */
function clesBooleennes(contrat: ContratLu): string[] {
  const etats = contrat.stateModel;
  const desactiveVientDeLAxe = etats !== undefined
    && Object.keys(etats.states).some(estUneValeurDesactivee);
  return Object.entries(contrat.props ?? {})
    .filter(([cle, prop]) =>
      prop.type === 'boolean' && !(desactiveVientDeLAxe && estUneValeurDesactivee(cle)))
    .map(([cle]) => cle);
}

/**
 * Le modèle des règles d'un composant, tel que le template le posera.
 *
 * `repris` donne le texte à poser dans une règle `@prop`, par cible `propriété.valeur` :
 * celui qu'une règle de l'hôte a déjà rédigé pour cette propriété. Une cible
 * absente de la table garde le texte d'aide du maître, marqueur compris.
 */
export function modeleDeRegles(
  nom: string,
  contrat: ContratLu,
  repris: ReadonlyMap<string, string> = new Map(),
): ModeleDeRegles {
  const sections: SectionDeModele[] = [
    { tag: 'usage', elements: [{ genre: 'regle', tag: 'usage' }] },
  ];

  const groupes = groupesDeCibles(contrat);
  if (groupes.length > 0) sections.push({ tag: 'prop', elements: reglesDesGroupes(groupes, repris) });

  const booleennes = clesBooleennes(contrat);
  if (booleennes.length > 0) {
    sections.push({
      tag: 'boolean',
      elements: booleennes.map((cible) => ({ genre: 'regle', tag: 'boolean', cible })),
    });
  }

  // La section des icônes est posée même sans icône : le designer y nomme le
  // calque d'un dessin que l'analyse signale ensuite comme non déclaré.
  sections.push({ tag: 'icons', elements: [{ genre: 'regle', tag: 'icons' }] });
  return { nom, sections };
}

export const nomsDuChoixIcone = (nature: 'taille' | 'icone'): readonly string[] => nature === 'taille'
  ? [CALQUES_DU_KIT_DE_REGLES.tailleModifiable, CALQUES_DU_KIT_DE_REGLES.tailleStricte, CALQUES_DU_KIT_DE_REGLES.tailleOu]
  : [CALQUES_DU_KIT_DE_REGLES.modifiable, CALQUES_DU_KIT_DE_REGLES.strict, CALQUES_DU_KIT_DE_REGLES.ou];

export const nomsDesChoixIcone = (): readonly string[] => [...nomsDuChoixIcone('taille'), ...nomsDuChoixIcone('icone')];

/** La signature distingue une réponse, une absence de réponse et un ancien kit. */
export function etatDuChoixIcone(regle: InstanceNode, nature: 'taille' | 'icone'): string {
  return JSON.stringify(nomsDuChoixIcone(nature).map((nom) => {
    const n = regle.findOne((enfant) => porteLeNom(enfant, nom));
    return n ? n.visible !== false : null;
  }));
}

/** La cible relue avant les deux écritures d'une migration. */
export function regleFixeDuBloc(conteneur: InstanceNode, id: string, cible: string): InstanceNode | null {
  const regle = conteneur.findOne((n) => n.id === id && n.type === 'INSTANCE') as InstanceNode | null;
  if (!regle?.findOne((n) => ruleTagFromLayerName(n.name) === 'fixed')) return null;
  const texte = regle.findOne((n) => n.type === 'TEXT' && porteLeNom(n, CALQUES_DU_KIT_DE_REGLES.cible)) as TextNode | null;
  return texte && cleDeRegle(texte.characters) === cible ? regle : null;
}

/** La même interprétation que le moteur, à partir de la signature retenue par Architect. */
export function politiqueDuChoixIcone(etat: string): 'strict' | 'modifiable' | null {
  const visibilites = JSON.parse(etat || '[]');
  return iconPolicyFromVisibility(visibilites[0] ?? null, visibilites[1] ?? null) ?? null;
}

/** Compacte une cible de règle pour la comparer, comme un nom de composant : sans espaces, tirets, soulignés ni suffixe `#1:2`, en minuscules ; le point reste. */
export function cibleCompacte(cible: string): string {
  return nomCompacte(cible);
}

/** `fixed` possède son espace de cibles : une règle `prop` ou `default` ne peut pas la remplacer. */
export function identiteDeRegle(tag: RuleTag, cible: string): string {
  if (tag === 'icons') return `icons:${cible}`;
  return tag === 'fixed' ? `fixed:${cleDeRegle(cible)}` : cibleCompacte(cible);
}

/** L'axe d'une cible : ce qui précède son dernier point. */
function axeDeLaCible(cible: string): string {
  return cible.slice(0, Math.max(0, cible.lastIndexOf('.')));
}

/**
 * Le modèle réduit aux règles que l'instance ne porte pas encore.
 *
 * `presentes` : les cibles déjà posées, rédigées ou non, compactées par
 * `cibleCompacte` pour `prop` et `boolean`, `identiteDeRegle` pour `fixed`.
 * `usage` et les icônes sans nom ne sont jamais rendues.
 * La section `prop` garde l'ordre du modèle, avec un séparateur seulement entre
 * deux règles manquantes d'axes différents.
 */
export function reglesManquantes(
  modele: ModeleDeRegles,
  presentes: ReadonlySet<string>,
): ModeleDeRegles {
  const sections: SectionDeModele[] = [];
  for (const section of modele.sections) {
    if (section.tag !== 'prop' && section.tag !== 'boolean' && section.tag !== 'fixed' && section.tag !== 'icons') continue;
    const elements: ElementDeModele[] = [];
    let axePrecedent: string | null = null;
    for (const element of section.elements) {
      if (element.genre !== 'regle') continue;
      const cible = element.tag === 'icons' ? element.icone : element.cible;
      if (cible === undefined) continue;
      if (presentes.has(identiteDeRegle(element.tag, cible))) continue;
      const axe = axeDeLaCible(cible);
      if (section.tag === 'prop' && axePrecedent !== null && axe !== axePrecedent) {
        elements.push({ genre: 'separateur' });
      }
      elements.push(element);
      axePrecedent = axe;
    }
    if (elements.length > 0) sections.push({ tag: section.tag, elements });
  }
  return { nom: modele.nom, sections };
}

/**
 * Les éléments d'une section déjà posée (`relus`, dans leur ordre), complétés
 * des règles manquantes de `manquantes`.
 *
 * Dans une section `prop`, une valeur d'un axe déjà présent va après la dernière
 * règle de cet axe, sans séparateur ; un axe absent va à la fin, précédé d'un
 * séparateur quand la section en porte déjà un élément, et les axes absents
 * gardent l'ordre du modèle. Les séparateurs de `manquantes` ne sont pas repris.
 * Dans une autre section, les règles manquantes vont à la fin.
 */
export function completerLaSection(
  relus: readonly ElementDeModele[],
  manquantes: SectionDeModele,
): SectionDeModele {
  const elements = [...relus];
  const regles = manquantes.elements.filter((element) => element.genre === 'regle');
  if (manquantes.tag !== 'prop') {
    return { tag: manquantes.tag, elements: [...elements, ...regles] };
  }

  const axeDe = (element: ElementDeModele): string | null =>
    element.genre === 'regle' ? axeDeLaCible(cibleCompacte(element.cible ?? '')) : null;
  const axesPresents = new Set(elements.map(axeDe));
  for (const regle of regles.filter((r) => axesPresents.has(axeDe(r)))) {
    const derniere = elements.map(axeDe).lastIndexOf(axeDe(regle));
    elements.splice(derniere + 1, 0, regle);
  }

  let precedent: string | null = null;
  for (const regle of regles.filter((r) => !axesPresents.has(axeDe(r)))) {
    if (axeDe(regle) !== precedent) {
      precedent = axeDe(regle);
      const dernier = elements[elements.length - 1];
      if (dernier !== undefined && dernier.genre !== 'separateur') {
        elements.push({ genre: 'separateur' });
      }
    }
    elements.push(regle);
  }
  return { tag: manquantes.tag, elements };
}

/** Le nombre de règles du modèle, séparateurs exclus. */
export function nombreDeRegles(modele: ModeleDeRegles): number {
  return modele.sections
    .flatMap((section) => section.elements)
    .filter((element) => element.genre === 'regle').length;
}

/**
 * Ce que la création pose pour une pièce : le composant que son bloc documente,
 * le modèle de ce bloc et le relevé de sa page.
 */
export type PieceAPoser = {
  composant: ComponentNode | ComponentSetNode;
  modele: ModeleDeRegles;
  releve: ReleveDeSource;
};

type Analyses = ReadonlyMap<string, ResultatInterne>;

/**
 * L'identifiant de la pièce que la source d'une prop exposée désigne, vu depuis
 * `proprietaire` : le renvoi posé à ce slot cite une variante, et la pièce est
 * celle dont la matrice la porte. Une source qui nomme une dépendance ne désigne
 * aucune pièce.
 */
function pieceDeLaSource(proprietaire: ResultatInterne, source: PieceSource, pieces: Analyses): string | null {
  if (source.component !== undefined) return null;
  const adresse = JSON.stringify(source.slotPath);
  const renvois = [...proprietaire.pourLaPublication.renvoisDesPieces.values()].flat();
  const renvoi = renvois.find((candidat) => JSON.stringify(candidat.slotPath) === adresse);
  if (!renvoi) return null;
  for (const [id, piece] of pieces) {
    if (piece.pourLaPublication.matrix.variants.some(({ component }) => component.id === renvoi.variant)) return id;
  }
  return null;
}

/**
 * Les textes que l'hôte a rédigés pour une propriété qu'il expose, rangés par
 * pièce puis par cible `propriété.valeur` de cette pièce.
 *
 * La clé de l'hôte est celle que `mergePropDescriptions` a déjà rattachée à ses
 * `descriptions` : une règle dont la clé ne vaut pas exactement celle de la prop
 * exposée n'y a rien posé, et rien ne s'en reprend. La `source` de la prop mène à la
 * pièce visée, de pièce en pièce quand la prop traverse plusieurs niveaux ; une
 * prop homonyme d'une autre instance a sa propre source et n'est jamais confondue.
 * Deux props de l'hôte qui visent la même cible avec deux textes se contredisent :
 * la cible n'en reçoit aucun.
 */
function textesDeLHote(hote: ResultatInterne, pieces: Analyses): Map<string, Map<string, string>> {
  const retenus = new Map<string, Map<string, string>>();
  const ambigus = new Set<string>();
  for (const prop of Object.values(hote.props)) {
    if (prop.type !== 'enum' || !prop.descriptions || !prop.source) continue;
    let courant = hote;
    let source: PieceSource | undefined = prop.source;
    let cle = '';
    let id: string | null = null;
    for (let niveau = 0; source && niveau <= pieces.size; niveau += 1) {
      id = pieceDeLaSource(courant, source, pieces);
      const piece: ResultatInterne | undefined = id === null ? undefined : pieces.get(id);
      if (!piece) { id = null; break; }
      cle = source.prop;
      source = (piece.props[cle] as ContractProp | undefined)?.source;
      courant = piece;
    }
    if (id === null || source) continue;
    const cibles = retenus.get(id) ?? new Map<string, string>();
    for (const [valeur, texte] of Object.entries(prop.descriptions)) {
      const cible = `${cle}.${valeur}`;
      const etiquette = `${id}|${cible}`;
      if (cibles.has(cible) && cibles.get(cible) !== texte) ambigus.add(etiquette);
      cibles.set(cible, texte);
    }
    retenus.set(id, cibles);
  }
  for (const etiquette of ambigus) {
    const coupe = etiquette.indexOf('|');
    retenus.get(etiquette.slice(0, coupe))?.delete(etiquette.slice(coupe + 1));
  }
  return retenus;
}

/**
 * Les pièces de l'hôte qui reçoivent un bloc de règles : chacune laisse un choix
 * au designer (critère D5 de `clesDeclareesParLePorteur`, jamais le simple nombre
 * de propriétés), et aucun bloc ne documente déjà son propriétaire.
 *
 * Un seul bloc par propriétaire : `pieces` est indexé par identifiant de
 * propriétaire, et deux poses du même maître n'y comptent qu'une fois. Le modèle
 * ne documente que ce que la pièce déclare elle-même et qui laisse un choix : un
 * axe à une seule valeur n'a pas de règle. Une lecture des définitions qui lève
 * n'admet pas la pièce : ne rien savoir n'est pas savoir qu'elle a un choix.
 */
export function piecesAPoser(hote: ResultatInterne): PieceAPoser[] {
  const pieces = hote.pourLaPublication.pieces;
  const textes = textesDeLHote(hote, pieces);
  const aPoser: PieceAPoser[] = [];
  for (const [id, piece] of pieces) {
    if (piece.rules.sectionFound || piece.rules.releve.conteneurDuComposant) continue;
    const composant = piece.pourLaPublication.componentSet;
    const choix = clesDeclareesParLePorteur(composant, true);
    if (!choix || choix.length === 0) continue;
    const etats = piece.stateModel && Object.keys(piece.stateModel.states).length > 1 ? piece.stateModel : undefined;
    const contrat = restreindreAuParent({ props: piece.props, stateModel: etats }, new Set(choix));
    aPoser.push({
      composant,
      modele: modeleDeRegles(composant.name, contrat, textes.get(id)),
      releve: piece.rules.releve,
    });
  }
  return aPoser;
}
