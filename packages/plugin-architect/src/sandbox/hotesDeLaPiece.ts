/**
 * Les composants hôtes d'une pièce interne : ceux qui la posent. Une pièce (nom préfixé `.` ou `_`) n'est pas publiée, donc toutes
 * ses instances sont dans le fichier. Chaque variante lit ses instances (`getInstancesAsync`), puis chaque instance remonte jusqu'au
 * premier ancêtre `COMPONENT` ou `COMPONENT_SET` ; un `COMPONENT` sous un jeu désigne son jeu. Une instance ancêtre se résout par son
 * maître, car une instance imbriquée appartient au composant qui définit cette instance, non à celui qui la pose. Cette règle ne vaut
 * que si la définition du maître pose elle-même une instance du même jeu à cet endroit. Un échange (la source instancie un autre jeu) ou
 * un slot (aucune source) est une surcharge de l'instance : elle appartient à celui qui définit l'instance, et la recherche continue
 * vers l'ancêtre suivant. Une instance sans
 * ancêtre composant (posée sur une page) ne désigne aucun hôte. Un ancêtre qui est lui-même une pièce relance la recherche depuis
 * elle, en gardant le chemin des pièces traversées. Une pièce déjà parcourue ne se relance pas ; seul le retour sur une pièce du chemin
 * en cours est un cycle.
 *
 * Un résultat `aucun` affirme une recherche complète. Une borne, une annulation ou une lecture refusée donnent `incomplet`, jamais
 * `aucun`. `figma.skipInvisibleInstanceChildren` fait taire les instances sous un calque masqué : le port le signale et le résultat
 * l'annonce. Rien n'est écrit dans le document.
 */
import { estUnePieceInterne } from '@ucm-kit/core/controles';

/** Le nombre d'instances lues avant que la recherche s'arrête, incomplète. */
export const BORNE_DES_INSTANCES = 1000;

/** Le nombre d'instances traitées entre deux pauses. */
export const LOT_D_INSTANCES = 50;

/** Ce que la recherche lit d'un nœud. */
export interface NoeudHote {
  readonly id: string;
  readonly name: string;
  readonly type: string;
  readonly visible?: boolean;
  readonly children?: readonly NoeudHote[];
}

/** Le port : `getInstancesAsync`, le parent, `getMainComponentAsync`, une pause et un signal d'annulation. */
export interface PortDesHotes {
  instancesDe(composant: NoeudHote): Promise<readonly NoeudHote[]>;
  parentDe(noeud: NoeudHote): NoeudHote | null;
  principalDe(instance: NoeudHote): Promise<NoeudHote | null>;
  /**
   * Le calque du maître de `instance` que `noeud`, un descendant de `instance`, copie ; `null` quand il n'en copie aucun (contenu d'un
   * slot, calque ajouté dans l'instance). Dans Figma, l'identifiant d'un calque copié vaut `I<instance>;<identifiant dans le maître>`.
   */
  sourceDe(noeud: NoeudHote, instance: NoeudHote): Promise<NoeudHote | null>;
  /** Rend la main au moteur de Figma. */
  pause(): Promise<void>;
  annule(): boolean;
  /** `figma.skipInvisibleInstanceChildren` : les instances sous un calque masqué ne sont pas lues. */
  readonly instancesMasqueesIgnorees?: boolean;
}

export interface OccurrenceDeLaPiece {
  readonly instance: string;
  /**
   * La variante que l'instance cite : celle de la pièce analysée quand `chemin` est vide, celle de la dernière pièce du chemin sinon. Le
   * jugement des couleurs ne lit pas ce champ : il vient de l'analyse de l'hôte, qui relève les variantes que chaque occurrence atteint
   * (P41, lot 3.2). Un consommateur de la variante d'une occurrence vérifie d'abord que `chemin` est vide.
   */
  readonly variante: string;
  /** Les pièces entre la pièce analysée et l'hôte, la plus proche de la pièce analysée d'abord. */
  readonly chemin: readonly string[];
  /** L'instance ou l'un de ses ancêtres est masqué. */
  readonly masquee: boolean;
}

export interface HoteDeLaPiece {
  readonly id: string;
  readonly nom: string;
  readonly occurrences: readonly OccurrenceDeLaPiece[];
}

export type RaisonDIncomplet = 'borne' | 'annulation' | 'lecture';

/**
 * Ce que la recherche a lu : de quoi suivre, dans le journal des changements, ce dont le verdict dépend (P41, lot 3.3). Les nœuds sont les
 * hôtes trouvés, les pièces intermédiaires et les instances qui posent la pièce ; une page est `null` quand la remontée n'atteint aucune page.
 * Une instance créée plus tard ne se voit pas dans ce suivi : la recherche, relancée à chaque demande, la trouve.
 */
export interface LecturesDeLaRecherche {
  readonly noeuds: readonly string[];
  readonly pages: ReadonlyArray<string | null>;
}

export interface HotesDeLaPiece {
  readonly statut: 'unique' | 'plusieurs' | 'aucun' | 'incomplet';
  /** Les hôtes trouvés ; sur `incomplet`, ceux que la recherche a atteints avant de s'arrêter. */
  readonly hotes: readonly HoteDeLaPiece[];
  readonly raison?: RaisonDIncomplet;
  /** Le message de l'erreur du port quand `raison` vaut `lecture`. */
  readonly erreur?: string;
  /** Deux pièces se posent l'une l'autre : la recherche a ignoré le cycle. */
  readonly cycle: boolean;
  /** Le port ignore les instances sous un calque masqué : une occurrence masquée peut manquer. */
  readonly instancesMasqueesIgnorees: boolean;
  readonly instancesLues: number;
  /** Les nœuds et les pages que la recherche a lus, y compris ceux atteints avant un arrêt. */
  readonly lues: LecturesDeLaRecherche;
}

class Arret extends Error {
  constructor(readonly raison: RaisonDIncomplet, message?: string) { super(message ?? raison); }
}

const estUnePiece = (noeud: NoeudHote): boolean => estUnePieceInterne({ jeu: { cle: noeud.id, id: noeud.id, nom: noeud.name } });

/** Le composant que la pièce désigne : le jeu d'un variant, sinon le composant lui-même. */
function variantesDe(piece: NoeudHote): readonly NoeudHote[] {
  if (piece.type === 'COMPONENT_SET') return (piece.children ?? []).filter((enfant) => enfant.type === 'COMPONENT');
  return [piece];
}

export interface OptionsDesHotes {
  readonly borne?: number;
  readonly lot?: number;
}

/**
 * Les hôtes de la pièce, qu'elle soit un `COMPONENT_SET` ou un `COMPONENT`.
 *
 * @example hotesDeLaPiece(jeuDeLaPastille, port) // { statut: 'unique', hotes: [{ nom: 'Groupe', … }], … }
 */
export async function hotesDeLaPiece(piece: NoeudHote, port: PortDesHotes, options: OptionsDesHotes = {}): Promise<HotesDeLaPiece> {
  const borne = options.borne ?? BORNE_DES_INSTANCES;
  const lot = options.lot ?? LOT_D_INSTANCES;
  const hotes = new Map<string, { id: string; nom: string; occurrences: OccurrenceDeLaPiece[] }>();
  const dejaVues = new Set<string>([piece.id]);
  /** Les identifiants des pièces du chemin qui mène à chaque pièce de la file, elle comprise. */
  const cheminsDesPieces = new Map<string, ReadonlySet<string>>([[piece.id, new Set([piece.id])]]);
  const ancetres = new Map<string, NoeudHote | null>();
  let lues = 0;
  let cycle = false;
  const noeudsLus = new Set<string>();
  const pagesLues = new Set<string | null>();

  const coder = (noeud: NoeudHote): NoeudHote => {
    if (noeud.type !== 'COMPONENT') return noeud;
    const parent = port.parentDe(noeud);
    return parent?.type === 'COMPONENT_SET' ? parent : noeud;
  };

  /**
   * Le premier composant qui contient l'instance, `null` sur une page. Le résultat se range pour l'instance et les calques entre elle et
   * son ancêtre, pas pour l'ancêtre lui-même : sa propre réponse est celle de ses parents.
   */
  async function ancetreDe(instance: NoeudHote): Promise<NoeudHote | null> {
    if (ancetres.has(instance.id)) return ancetres.get(instance.id) ?? null;
    const chemin: NoeudHote[] = [instance];
    let resultat: NoeudHote | null = null;
    let parInstance = false;
    for (let courant = port.parentDe(instance); courant; courant = port.parentDe(courant)) {
      if (courant.type === 'INSTANCE') {
        const principal = await port.principalDe(courant);
        if (!principal) throw new Arret('lecture', `Le composant principal de l'instance ${courant.id} est illisible.`);
        parInstance = true;
        if (await poseeParLeMaitre(instance, courant)) { resultat = coder(principal); break; }
        resultat = await ancetreDe(courant);
        break;
      }
      if (ancetres.has(courant.id)) { resultat = ancetres.get(courant.id) ?? null; break; }
      if (courant.type === 'COMPONENT' || courant.type === 'COMPONENT_SET') { resultat = coder(courant); break; }
      chemin.push(courant);
    }
    // Sous une instance, la réponse dépend du calque source de chaque instance : seul l'instance elle-même se range.
    for (const noeud of parInstance ? [instance] : chemin) ancetres.set(noeud.id, resultat);
    return resultat;
  }

  /** La définition du maître de `hote` pose-t-elle, à la place de `instance`, une instance du même jeu ? */
  async function poseeParLeMaitre(instance: NoeudHote, hote: NoeudHote): Promise<boolean> {
    const source = await port.sourceDe(instance, hote);
    if (!source || source.type !== 'INSTANCE') return false;
    const [cherchee, copiee] = [await port.principalDe(instance), await port.principalDe(source)];
    return cherchee !== null && copiee !== null && coder(cherchee).id === coder(copiee).id;
  }

  /** La page qui contient `noeud`, `null` quand la remontée n'en atteint aucune. */
  const pageDe = (noeud: NoeudHote): string | null => {
    for (let n: NoeudHote | null = noeud, i = 0; n && i < 1000; n = port.parentDe(n), i++) if (n.type === 'PAGE') return n.id;
    return null;
  };
  const lire = (noeud: NoeudHote): void => {
    if (noeudsLus.has(noeud.id)) return;
    noeudsLus.add(noeud.id);
    pagesLues.add(pageDe(noeud));
  };

  const masquee = (instance: NoeudHote): boolean => {
    for (let n: NoeudHote | null = instance; n; n = port.parentDe(n)) if (n.visible === false) return true;
    return false;
  };

  async function chercher(): Promise<void> {
    const file: Array<{ piece: NoeudHote; chemin: readonly string[] }> = [{ piece, chemin: [] }];
    const variantesLues = new Map<string, readonly NoeudHote[]>();
    for (let tete = 0; tete < file.length; tete++) {
      const { piece: courante, chemin } = file[tete];
      const parcourues = cheminsDesPieces.get(courante.id) ?? new Set([courante.id]);
      if (!variantesLues.has(courante.id)) variantesLues.set(courante.id, variantesDe(courante));
      for (const variante of variantesLues.get(courante.id) ?? []) {
        if (port.annule()) throw new Arret('annulation');
        const instances = await port.instancesDe(variante);
        // Une annulation levée pendant cette lecture ne laisse pas la recherche conclure : une liste vide ne dirait pas « aucun hôte ».
        if (port.annule()) throw new Arret('annulation');
        for (const instance of instances) {
          if (port.annule()) throw new Arret('annulation');
          if (lues >= borne) throw new Arret('borne');
          lues++;
          if (lues % lot === 0) await port.pause();
          const ancetre = await ancetreDe(instance);
          if (port.annule()) throw new Arret('annulation');
          if (!ancetre) continue;
          if (estUnePiece(ancetre)) {
            if (parcourues.has(ancetre.id)) { cycle = true; continue; }
            if (dejaVues.has(ancetre.id)) continue;
            dejaVues.add(ancetre.id);
            cheminsDesPieces.set(ancetre.id, new Set([...parcourues, ancetre.id]));
            lire(ancetre);
            file.push({ piece: ancetre, chemin: [...chemin, ancetre.name] });
            continue;
          }
          const hote = hotes.get(ancetre.id) ?? { id: ancetre.id, nom: ancetre.name, occurrences: [] };
          hotes.set(ancetre.id, hote);
          lire(ancetre);
          lire(instance);
          hote.occurrences.push({ instance: instance.id, variante: variante.name, chemin, masquee: masquee(instance) });
        }
      }
    }
  }

  const trouves = (): HoteDeLaPiece[] => [...hotes.values()];
  const base = { cycle, instancesMasqueesIgnorees: port.instancesMasqueesIgnorees === true };
  const lecturesFaites = (): LecturesDeLaRecherche => ({ noeuds: [...noeudsLus], pages: [...pagesLues] });
  try {
    await chercher();
  } catch (erreur) {
    const arret = erreur instanceof Arret ? erreur : new Arret('lecture', erreur instanceof Error ? erreur.message : String(erreur));
    return { ...base, cycle, statut: 'incomplet', hotes: trouves(), raison: arret.raison, ...(arret.raison === 'lecture' ? { erreur: arret.message } : {}), instancesLues: lues, lues: lecturesFaites() };
  }
  const liste = trouves();
  const statut = liste.length === 0 ? 'aucun' : liste.length === 1 ? 'unique' : 'plusieurs';
  return { ...base, cycle, statut, hotes: liste, instancesLues: lues, lues: lecturesFaites() };
}

/** Ce que la recherche lit d'un nœud de Figma : les champs de `NoeudHote`, ses parents et ses deux lectures asynchrones. */
interface NoeudDeFigma extends NoeudHote {
  readonly parent?: NoeudDeFigma | null;
  getInstancesAsync?(): Promise<readonly NoeudDeFigma[]>;
  getMainComponentAsync?(): Promise<NoeudDeFigma | null>;
}

/** L'identifiant, dans le maître de `instance`, du calque que `noeud` copie, ou `null` : `I<instance>;<identifiant>` devient `<identifiant>`. */
export function identifiantDeLaSource(noeud: string, instance: string): string | null {
  const prefixe = `${instance.startsWith('I') ? instance : `I${instance}`};`;
  if (!noeud.startsWith(prefixe) || noeud.length === prefixe.length) return null;
  const reste = noeud.slice(prefixe.length);
  return reste.includes(';') ? `I${reste}` : reste;
}

/**
 * Le port de `figma` : `getInstancesAsync` du composant, `parent` du nœud, `getMainComponentAsync` de l'instance, une pause qui rend la
 * main au moteur de Figma et le jeton de l'analyse. Un nœud sans l'une des lectures lève : la recherche rend alors `incomplet`.
 */
export function portDesHotesDeFigma(figma: Pick<PluginAPI, 'skipInvisibleInstanceChildren'> & Partial<Pick<PluginAPI, 'getNodeByIdAsync'>>, jeton: { readonly leve: boolean }): PortDesHotes {
  return {
    async instancesDe(composant) {
      const lire = (composant as NoeudDeFigma).getInstancesAsync;
      if (typeof lire !== 'function') throw new Error(`Les instances du composant ${composant.id} ne se lisent pas.`);
      return lire.call(composant);
    },
    parentDe: (noeud) => (noeud as NoeudDeFigma).parent ?? null,
    async principalDe(instance) {
      const lire = (instance as NoeudDeFigma).getMainComponentAsync;
      return typeof lire === 'function' ? lire.call(instance) : null;
    },
    async sourceDe(noeud, instance) {
      const identifiant = identifiantDeLaSource(noeud.id, instance.id);
      if (identifiant === null) return null;
      if (typeof figma.getNodeByIdAsync !== 'function') throw new Error(`Le calque source ${identifiant} ne se lit pas.`);
      return (await figma.getNodeByIdAsync(identifiant)) as NoeudHote | null;
    },
    pause: () => new Promise((resolve) => setTimeout(resolve, 0)),
    annule: () => jeton.leve,
    instancesMasqueesIgnorees: figma.skipInvisibleInstanceChildren === true,
  };
}
