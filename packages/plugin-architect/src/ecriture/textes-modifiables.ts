/**
 * Écrit les corrections de sorte `texte-modifiable` (C104, P57) : créer une propriété de texte sur le composant, puis la relier à chaque
 * calque de texte homologue des variants. C'est la seule écriture d'Architect qui appelle `addComponentProperty`.
 *
 * Sur un jeu de variants, la propriété naît une fois, sur le `COMPONENT_SET` (Figma la refuse sur un variant) ; un composant seul la porte
 * lui-même. Elle prend le nom du calque et pour défaut son texte, le même dans tous les variants : relier un texte à une propriété
 * remplace son contenu par la valeur de la propriété, donc un texte qui diffère d'un variant à l'autre ne s'écrit pas (`fait-faux`). Un nom
 * de propriété déjà pris saute la correction (`propriete-existante`) : le nom ne se suffixe jamais d'ici, le designer le choisit dans Figma.
 *
 * Avant d'écrire, chaque calque est relu : il existe, il est un texte local hors instance, il porte encore son nom et aucune propriété de
 * texte (`objet-change`), tous descendent du même composant et ce composant est local (`maitre-distant`). La relecture suit la dernière
 * attente. Une écriture qui lève après la création de la propriété la supprime (Figma délie alors les calques) ; si la suppression lève
 * aussi, `peutAvoirEcrit` le dit. Ce fichier ne pose aucun point d'annulation : `ecrireLeLot` en pose un pour le lot, et un Ctrl+Z défait la
 * liaison puis la propriété. L'Historique d'Architect ne garde pas cette écriture.
 */
import type { Correction } from '@ucm-kit/core/controles';

import type { LiaisonSautee, MotifDeLiaisonSaute } from './liaisons';
import { lieuInterdit, type CalqueRenommable } from './noms-de-calques';

/** Un calque de texte tel que la liaison le lit et l'écrit. */
export interface CalqueDeTexte extends CalqueRenommable {
  readonly characters?: string;
  componentPropertyReferences?: Record<string, string> | null;
}

/** Le composant qui porte les propriétés : le jeu de variants, ou le composant seul. */
export interface PorteurDePropriete {
  readonly id: string;
  readonly type: string;
  readonly removed?: boolean;
  readonly remote?: boolean;
  readonly parent?: { readonly id: string; readonly type: string } | null;
  readonly componentPropertyDefinitions: Record<string, unknown>;
  addComponentProperty(nom: string, type: 'TEXT', valeurParDefaut: string): string;
  deleteComponentProperty(cle: string): void;
}

export interface ApiDeTextesModifiables {
  getNodeByIdAsync(id: string): Promise<CalqueDeTexte | null>;
}

export interface ResultatDesTextesModifiables {
  readonly ecrites: string[];
  readonly sautees: LiaisonSautee[];
  /** Le nombre de propriétés de texte créées. */
  readonly proprietes: number;
  /** Une propriété a été créée puis n'a pas pu être retirée après un refus de Figma : aucune correction n'est écrite, mais l'analyse affichée ne vaut plus. */
  readonly peutAvoirEcrit?: true;
}

const apiDeFigma = (): ApiDeTextesModifiables => figma as unknown as ApiDeTextesModifiables;

/** Le variant qui contient le calque, ou `null` hors de tout composant. */
function composantDe(calque: CalqueRenommable): (CalqueRenommable & { readonly parent?: PorteurDePropriete | null }) | null {
  for (let courant: CalqueRenommable | null | undefined = calque.parent; courant; courant = courant.parent) {
    if (courant.type === 'COMPONENT') return courant as CalqueRenommable & { readonly parent?: PorteurDePropriete | null };
  }
  return null;
}

const nomDeLaPropriete = (cle: string): string => cle.slice(0, cle.lastIndexOf('#') < 0 ? cle.length : cle.lastIndexOf('#'));

/** Applique les corrections de sorte `texte-modifiable`, une à la fois, sans point d'annulation. Les autres sortes sont ignorées. */
export async function ecrireLesTextesModifiables(corrections: readonly Correction[], api: ApiDeTextesModifiables = apiDeFigma()): Promise<ResultatDesTextesModifiables> {
  const ecrites: string[] = [];
  const sautees: LiaisonSautee[] = [];
  let proprietes = 0;
  let peutAvoirEcrit = false;
  for (const correction of corrections.filter(({ sorte }) => sorte === 'texte-modifiable')) {
    let porteur: PorteurDePropriete | null = null;
    let cle: string | undefined;
    const saute = (motif: MotifDeLiaisonSaute): void => { sautees.push({ id: correction.id, motif }); };
    try {
      const nom = correction.apres.nom;
      const identifiants = [...new Set(correction.cible.layers ?? (correction.cible.layer === undefined ? [] : [correction.cible.layer]))];
      const calques: CalqueDeTexte[] = [];
      for (const identifiant of identifiants) {
        const calque = await api.getNodeByIdAsync(identifiant).catch(() => null);
        if (calque) calques.push(calque);
      }
      if (nom === '' || identifiants.length === 0 || calques.length !== identifiants.length) { saute('objet-change'); continue; }
      // Tout ce qui suit se lit sans attente : rien ne change entre la relecture et l'écriture.
      const lieu = calques.map(lieuInterdit).find((motif) => motif !== null);
      if (lieu) { saute(lieu); continue; }
      const variants = calques.map(composantDe);
      const [premier] = variants;
      const jeu = premier?.parent?.type === 'COMPONENT_SET' ? premier.parent : null;
      const coherent = premier && variants.every((variant) => variant && (jeu ? variant.parent?.id === jeu.id : variant.id === premier.id));
      porteur = coherent ? ((jeu ?? premier) as PorteurDePropriete) : null;
      if (!porteur || porteur.removed || calques.some((calque) => calque.removed || calque.type !== 'TEXT' || calque.name !== nom || calque.componentPropertyReferences?.characters !== undefined || typeof calque.characters !== 'string')) { saute('objet-change'); continue; }
      if (new Set(calques.map((calque) => calque.characters)).size !== 1) { saute('fait-faux'); continue; }
      if (Object.keys(porteur.componentPropertyDefinitions).some((existante) => nomDeLaPropriete(existante) === nom)) { saute('propriete-existante'); continue; }
      cle = porteur.addComponentProperty(nom, 'TEXT', calques[0].characters!);
      for (const calque of calques) {
        calque.componentPropertyReferences = { ...calque.componentPropertyReferences, characters: cle };
        if (calque.componentPropertyReferences?.characters !== cle) throw new Error('Liaison refusée');
      }
      ecrites.push(correction.id);
      proprietes += 1;
    } catch {
      // La propriété créée part avec ses liaisons : Figma délie les calques d'une propriété supprimée.
      if (porteur && cle !== undefined) {
        try {
          porteur.deleteComponentProperty(cle);
        } catch {
          peutAvoirEcrit = true;
        }
      }
      saute('erreur');
    }
  }
  return { ecrites, sautees, proprietes, ...(peutAvoirEcrit ? { peutAvoirEcrit: true as const } : {}) };
}
