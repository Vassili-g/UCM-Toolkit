/**
 * C104 : un calque de texte du composant n'a pas de propriété de texte. Le contrat ne le rend pas modifiable : le code qui reconstruit le
 * composant doit inventer sa propre prop pour changer ce texte (P57, D8). Le designer répond « Ce texte doit être modifiable » (Appliquer
 * crée la propriété de texte et la relie à chaque homologue, `ecriture/textes-modifiables.ts`) ou « Ce texte reste toujours le même »
 * (le geste « Garder tel quel » range la carte parmi les gardés, sans écriture dans Figma).
 *
 * Un constat par texte, jugé par son chemin dans le variant (les noms des ancêtres sous la racine, puis le sien) : le même texte des
 * variants d'un jeu fait une seule carte. La portée est celle de `calquesPropresDuReleve` (l'hôte, puis chaque pièce locale) ; un calque
 * masqué, ou sous un calque masqué, ne compte pas, et un calque lu sous une instance n'est jamais jugé. Un groupe dont un calque est déjà
 * relié à une propriété de texte, ou dont la lecture des références a échoué, ne donne rien : ni l'absence ni la présence n'est établie.
 *
 * La question n'est posée que quand l'écriture serait exacte : relevé lu en entier, un seul calque de ce chemin par variant, même contenu
 * dans chaque variant (relier le texte à une propriété efface le contenu propre à un variant). Sinon le constat reste, sans question, et
 * dit quoi faire dans Figma (`faits.lectureIncomplete`, `faits.homonymes` ou `faits.textesDifferents`).
 *
 * Un texte que le composant écrit dans une instance posée, par une propriété de texte de cette instance, suit une autre voie (P59, F14).
 * L'Exporter en fait une prop de l'hôte seulement si l'instance est exposée ; sinon le contrat ne le donne qu'en exemple. Aucune propriété
 * de l'hôte ne peut s'y relier, et exposer une instance montre toutes ses propriétés : la carte dit le geste, sans question ni correction.
 */
import { sansSuffixeDePropriete } from '@ucm-kit/core/format';
import { TEXTES_DES_CONSTATS, calquesDuReleve, calquesPropresDuReleve, estUnePieceInterne, lectureComplete, lectureManquee } from '@ucm-kit/core/controles';
import type { Constat, Correction, LayerLu, ReleveDeComposant } from '@ucm-kit/core/controles';

/** Les clés des deux réponses de la question : `modifiable` tire une correction, `fixe` range la carte parmi les gardés. */
export const REPONSE_MODIFIABLE = 'modifiable';
export const REPONSE_FIXE = 'fixe';

/** Le chemin dans un identifiant : un « / » écrit dans un nom de calque s'échappe, pour ne pas se confondre avec un ancêtre. */
const cheminDIdentifiant = (chemin: readonly string[]): string => chemin.map((nom) => nom.replace(/[\\/]/g, '\\$&')).join('/');

/** Le calque est visible et aucun de ses ancêtres du variant ne le masque. */
function seVoit(layer: LayerLu, parId: ReadonlyMap<string, LayerLu>): boolean {
  const vus = new Set<string>();
  for (let courant: LayerLu | undefined = layer; courant && !vus.has(courant.id); courant = courant.parent === null ? undefined : parId.get(courant.parent)) {
    if (!courant.visible) return false;
    vus.add(courant.id);
  }
  return true;
}

/** Les noms des ancêtres sous la racine du variant, puis celui du calque. */
function cheminDuCalque(layer: LayerLu, parId: ReadonlyMap<string, LayerLu>): string[] {
  const noms = [layer.nom];
  const vus = new Set([layer.id]);
  for (let parent = layer.parent === null ? undefined : parId.get(layer.parent); parent && parent.parent !== null && !vus.has(parent.id); parent = parent.parent === null ? undefined : parId.get(parent.parent)) {
    noms.unshift(parent.nom);
    vus.add(parent.id);
  }
  return noms;
}

interface TexteDInstance {
  readonly proprietaire: string;
  readonly identifiant: string;
  readonly chemin: string[];
  readonly propriete: string;
  readonly entrees: { readonly variant: string; readonly layer: LayerLu; readonly valeur: string }[];
}

/**
 * Un constat par propriété de texte d'une instance non exposée. Une instance du même composant exposée au même chemin dans un variant au moins ne donne rien : sa propriété est déjà publiée.
 * Une exposition d'un autre composant à ce chemin ne publie pas la propriété (`Label#9:0` de Button reste absente quand seule Icon est exposée).
 */
function textesDesInstances(proprietaires: ReturnType<typeof calquesPropresDuReleve>): Constat[] {
  const constats: Constat[] = [];
  for (const { proprietaire, identifiant, variants } of proprietaires) {
    const groupes = new Map<string, TexteDInstance>();
    const exposees = new Set<string>();
    const inconnues = new Set<string>();
    for (const variant of variants) {
      const parId = new Map(variant.tous.map((layer) => [layer.id, layer]));
      for (const layer of variant.layers) {
        if (layer.type !== 'INSTANCE') continue;
        const chemin = cheminDuCalque(layer, parId);
        if (layer.instanceDe?.exposee === undefined) inconnues.add(chemin.join('\u0000'));
        else if (layer.instanceDe.exposee) exposees.add([...chemin, layer.instanceDe.cle].join('\u0000'));
        if (!layer.instanceDe?.textesPoses || !seVoit(layer, parId)) continue;
        for (const { propriete, valeur } of layer.instanceDe.textesPoses) {
          const cle = [...chemin, propriete].join('\u0000');
          const groupe = groupes.get(cle) ?? { proprietaire, identifiant, chemin, propriete, entrees: [] };
          groupe.entrees.push({ variant: variant.id, layer, valeur });
          groupes.set(cle, groupe);
        }
      }
    }
    for (const { chemin, propriete, entrees } of groupes.values()) {
      if (inconnues.has(chemin.join('\u0000')) || entrees.some(({ layer }) => exposees.has([...chemin, layer.instanceDe?.cle ?? ''].join('\u0000')))) continue;
      constats.push({
        id: `C104:${identifiant}:${cheminDIdentifiant(chemin)}:${propriete}`, code: 'C104', type: 'verifier', famille: 'typographie',
        variants: [...new Set(entrees.map(({ variant }) => variant))], layers: entrees.map(({ layer }) => layer.id),
        faits: { proprietaire, calque: chemin[chemin.length - 1], chemin: chemin.join('/'), texte: entrees[0].valeur, proprieteDInstance: sansSuffixeDePropriete(propriete) },
        gardable: true,
      });
    }
  }
  return constats;
}

interface Groupe {
  readonly proprietaire: string;
  readonly identifiant: string;
  readonly chemin: string[];
  readonly entrees: { readonly variant: string; readonly layer: LayerLu }[];
  inconnu: boolean;
  relie: boolean;
}

export function controlerLesTextesSansPropriete(releve: ReleveDeComposant): Constat[] {
  // Une pièce interne analysée seule ne rend rien : ses textes se jugent dans l'hôte qui la pose.
  if (estUnePieceInterne(releve)) return [];
  const complete = lectureComplete(releve);
  const constats: Constat[] = [];
  const proprietaires = calquesPropresDuReleve(releve);
  for (const proprietaire of proprietaires) {
    const groupes = new Map<string, Groupe>();
    for (const variant of proprietaire.variants) {
      const parId = new Map(variant.tous.map((layer) => [layer.id, layer]));
      for (const layer of variant.layers) {
        if (layer.type !== 'TEXT' || !seVoit(layer, parId)) continue;
        const chemin = cheminDuCalque(layer, parId);
        const cle = chemin.join('\u0000');
        const groupe = groupes.get(cle) ?? { proprietaire: proprietaire.proprietaire, identifiant: proprietaire.identifiant, chemin, entrees: [], inconnu: false, relie: false };
        groupe.entrees.push({ variant: variant.id, layer });
        if (layer.references?.characters !== undefined) groupe.relie = true;
        if (lectureManquee(releve, layer.id, 'componentPropertyReferences')) groupe.inconnu = true;
        groupes.set(cle, groupe);
      }
    }
    for (const groupe of groupes.values()) {
      if (groupe.relie || groupe.inconnu) continue;
      const variants = [...new Set(groupe.entrees.map(({ variant }) => variant))];
      const contenus = groupe.entrees.map(({ layer }) => layer.texte?.contenu);
      const homonymes = variants.length !== groupe.entrees.length;
      const textesDifferents = contenus.some((contenu) => contenu === undefined) || new Set(contenus).size > 1;
      const calque = groupe.chemin[groupe.chemin.length - 1];
      const faits: Constat['faits'] = {
        proprietaire: groupe.proprietaire, calque, chemin: groupe.chemin.join('/'), texte: (contenus[0] ?? '').slice(0, 200),
        ...(complete ? {} : { lectureIncomplete: 1 }), ...(homonymes ? { homonymes: 1 } : {}), ...(textesDifferents ? { textesDifferents: 1 } : {}),
      };
      const id = `C104:${groupe.identifiant}:${cheminDIdentifiant(groupe.chemin)}`;
      const interrogeable = complete && !homonymes && !textesDifferents;
      const reponses = TEXTES_DES_CONSTATS.aFaireDuComposant.texteSansProprieteReponses;
      constats.push({
        id, code: 'C104', type: interrogeable ? 'corriger' : 'verifier', famille: 'typographie', variants, layers: groupe.entrees.map(({ layer }) => layer.id), faits,
        // Le texte gardé tel quel s'écrit dans le code : le geste « Garder » existant le range, il faut donc `gardable`.
        gardable: true,
        ...(interrogeable ? { question: { id, candidats: [{ cle: REPONSE_MODIFIABLE, nom: reponses.modifiable }, { cle: REPONSE_FIXE, nom: reponses.fixe }] } } : {}),
      });
    }
  }
  // Un « : » d'un nom de calque n'est pas échappé (les identifiants déjà rangés restent valables) : seul un texte d'instance qui prendrait l'identifiant d'un calque texte reçoit un suffixe.
  // Le suffixe se répète tant que l'identifiant est pris, y compris par un calque texte nommé « …:instance » ou par une autre instance.
  const pris = new Set(constats.map(({ id }) => id));
  const instances = textesDesInstances(proprietaires).map((constat) => {
    let id = constat.id;
    while (pris.has(id)) id = `${id}:instance`;
    pris.add(id);
    return id === constat.id ? constat : { ...constat, id };
  });
  return [...constats, ...instances];
}

/**
 * La correction que la réponse « Ce texte doit être modifiable » tire : créer la propriété de texte et relier les calques du constat.
 * `null` quand le relevé ne porte plus ce que le constat vise (un calque absent, relié depuis, ou un relevé borné).
 */
export function correctionDuTexteModifiable(constat: Constat, releve: ReleveDeComposant | null): Correction | null {
  const calque = typeof constat.faits.calque === 'string' ? constat.faits.calque : '';
  if (constat.code !== 'C104' || constat.question === undefined || calque === '' || constat.layers.length === 0 || releve === null || !lectureComplete(releve)) return null;
  const lus = new Map([...calquesDuReleve(releve)].map((layer) => [layer.id, layer]));
  const calques = constat.layers.map((id) => lus.get(id));
  if (calques.some((layer) => layer === undefined || layer.type !== 'TEXT' || layer.nom !== calque || layer.references?.characters !== undefined)) return null;
  return {
    id: constat.question.id, sorte: 'texte-modifiable', cible: { layer: constat.layers[0], layers: constat.layers }, avant: null, apres: { nom: calque },
    aRelire: { avant: null, regle: TEXTES_DES_CONSTATS.aFaireDuComposant.texteSansProprieteRegle },
  };
}
