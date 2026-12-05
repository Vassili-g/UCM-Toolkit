/**
 * Ce que le relevé dit d'une instance imbriquée : sa sorte, et l'origine de chacune de ses liaisons.
 *
 * La sorte se décide dans le kit (`sorteDeLImbrique`), sans dimensions ni exposition.
 * Les jeux des pièces restent relevés dans le champ interne `wrappers` pour les contrôles de leurs dessins.
 *
 * Une liaison vient du composant principal quand le layer homologue du maître lie le même champ à la même variable. Le
 * layer homologue d'un calque que la surcharge vise se retrouve par son identifiant : `I<instance>;<calque du maître>`
 * dans l'hôte, `<calque du maître>` dans le maître, et `I<calque>;<sous-calque>` sous une instance du maître.
 */
import type { LayerLu, LiaisonLue, ReleveDeComposant } from '@ucm-kit/core/controles';
import { estUneDependance, sorteDeLImbrique } from '@ucm-kit/core/referentiel';
import { compter } from 'ucm-plugin-socle/src/composant/contract/mesure';
import { componentOwner } from 'ucm-plugin-socle/src/composant/contract/composedComponents';
import type { LecteurDeChamp } from 'ucm-plugin-socle/src/composant/analyse/acquisition';
import { AnalyseAnnulee, type ContexteCooperatif } from 'ucm-plugin-socle/src/composant/contract/porteeDAnalyse';

import { liaisonsDuNoeudCooperatives, type NoeudLu } from './consommateurs';

/** Une liaison par son chemin : champ sans indice de tête, indice, plage de texte. */
export function decouper(propriete: string): { champ: string; indice?: number; plage?: { debut: number; fin: number } } {
  let reste = propriete;
  let plage: { debut: number; fin: number } | undefined;
  const dansUnTexte = /^texte\[(\d+)–(\d+)\]\.(.*)$/.exec(reste);
  if (dansUnTexte) {
    plage = { debut: Number(dansUnTexte[1]), fin: Number(dansUnTexte[2]) };
    reste = dansUnTexte[3];
  }
  const indexe = /^([A-Za-z]+)\[(\d+)\](.*)$/.exec(reste);
  if (indexe) return { champ: `${indexe[1]}${indexe[3]}`, indice: Number(indexe[2]), ...(plage ? { plage } : {}) };
  return { champ: reste, ...(plage ? { plage } : {}) };
}

const cleDeLiaison = ({ champ, indice, plage }: { champ: string; indice?: number; plage?: { debut: number; fin: number } }): string =>
  JSON.stringify([champ, indice ?? null, plage?.debut ?? null, plage?.fin ?? null]);

/** L'identifiant, dans le maître, du calque que la surcharge vise ; `null` quand l'identifiant n'a pas la forme de l'hôte. */
function identifiantDansLeMaitre(idDeLInstance: string, cible: string): string | null {
  const prefixe = `I${idDeLInstance};`;
  if (!cible.startsWith(prefixe)) return null;
  const reste = cible.slice(prefixe.length);
  return reste.includes(';') ? `I${reste}` : reste;
}

/**
 * Les liaisons des maîtres, lues une fois par maître et par calque homologue pour toute la demande. Un maître n'est parcouru
 * que si une surcharge vise un de ses calques.
 */
export class LiaisonsDesMaitres {
  private readonly calques = new Map<string, Promise<ReadonlyMap<string, NoeudLu>>>();
  private readonly liaisons = new Map<string, Promise<ReadonlyMap<string, string>>>();

  constructor(
    private readonly cooperation: ContexteCooperatif,
    private readonly lire: LecteurDeChamp,
  ) {}

  private calquesDe(maitre: NoeudLu): Promise<ReadonlyMap<string, NoeudLu>> {
    let lu = this.calques.get(maitre.id);
    if (!lu) {
      lu = this.parcourir(maitre);
      this.calques.set(maitre.id, lu);
    }
    return lu;
  }

  private async parcourir(maitre: NoeudLu): Promise<ReadonlyMap<string, NoeudLu>> {
    const parId = new Map<string, NoeudLu>();
    const aVisiter: NoeudLu[] = [maitre];
    while (aVisiter.length > 0) {
      await this.cooperation.cederSiBesoin();
      const noeud = aVisiter.pop() as NoeudLu;
      parId.set(noeud.id, noeud);
      compter('proprietesDuReleve');
      for (const enfant of this.lire<readonly NoeudLu[] | undefined>(noeud, 'children') ?? []) aVisiter.push(enfant);
    }
    return parId;
  }

  private liaisonsDe(maitre: NoeudLu, homologue: NoeudLu): Promise<ReadonlyMap<string, string>> {
    const cle = `${maitre.id}\u0000${homologue.id}`;
    let lu = this.liaisons.get(cle);
    if (!lu) {
      lu = liaisonsDuNoeudCooperatives(homologue, this.cooperation, undefined, undefined, this.lire).then((brutes) => new Map(brutes.map(({ propriete, variable }) => [cleDeLiaison(decouper(propriete)), variable])));
      this.liaisons.set(cle, lu);
    }
    return lu;
  }

  /**
   * `composant-principal` si l'homologue lie la même variable, `instance` si sa liaison diffère.
   * `calque` désigne le porteur sous l'instance quand la liaison ne vient pas d'une surcharge relevée.
   */
  async provenance(maitre: NoeudLu, idDeLInstance: string, liaison: LiaisonLue, calque: string | undefined = liaison.surcharge?.id): Promise<NonNullable<LiaisonLue['provenance']>> {
    let homologue: NoeudLu | undefined = maitre;
    if (calque !== undefined) {
      const id = identifiantDansLeMaitre(idDeLInstance, calque);
      homologue = id === null ? undefined : (await this.calquesDe(maitre)).get(id);
    }
    if (!homologue) return 'homologue-introuvable';
    return (await this.liaisonsDe(maitre, homologue)).get(cleDeLiaison(liaison)) === liaison.variable.id ? 'composant-principal' : 'instance';
  }
}

/** Ce que le marquage lit du relevé en cours. */
export interface LecteurDesImbriques {
  readonly cooperation: ContexteCooperatif;
  readonly lire: LecteurDeChamp;
  readonly maitres: LiaisonsDesMaitres;
  /** Les jeux de variants des pièces internes rencontrées, un par identifiant, dans l'ordre de première rencontre. */
  readonly jeuxDeWrappers: Map<string, NoeudLu>;
  /** Les maîtres de pièce dont le parent est déjà lu : une pièce posée dans 90 variants se lit une fois. */
  readonly maitresDeWrappersLus: Set<string>;
  /** Vrai quand un conteneur de règles nomme le composant de ce maître sur sa page. */
  readonly reglesTrouvees: (maitre: NoeudLu) => boolean;
}

/** La pièce se relève une fois depuis son propriétaire, component set ou composant seul. */
function noterLeJeuDuWrapper(layer: LayerLu, maitre: NoeudLu, lecteur: LecteurDesImbriques, manquees: ReleveDeComposant['lecture']['manquees']): void {
  if (lecteur.maitresDeWrappersLus.has(maitre.id)) return;
  lecteur.maitresDeWrappersLus.add(maitre.id);
  try {
    compter('proprietesDuReleve');
    const jeu = componentOwner(maitre as unknown as ComponentNode, lecteur.lire) as unknown as NoeudLu | null;
    if (!jeu) throw new Error('propriétaire de pièce illisible');
    if (!lecteur.jeuxDeWrappers.has(jeu.id)) lecteur.jeuxDeWrappers.set(jeu.id, jeu);
  } catch (erreur) {
    if (erreur instanceof AnalyseAnnulee) throw erreur;
    manquees.push({ layer: layer.id, champ: 'wrapper', motif: erreur instanceof Error ? erreur.message : String(erreur) });
  }
}

/**
 * Vrai quand le composant `nom`, posé par l'instance de maître `maitre`, est une dépendance : la même décision que `marquerLImbrique`
 * (`sorteDeLImbrique`), sans marquer de layer. Lève quand la page du maître ne se lit pas.
 */
export function estUneDependanceDeLImbrique(nom: string, maitre: NoeudLu, lecteur: Pick<LecteurDesImbriques, 'reglesTrouvees'>): boolean {
  return estUneDependance(sorteDeLImbrique({ nom, reglesTrouvees: lecteur.reglesTrouvees(maitre) }));
}

/**
 * Pose la sorte du layer d'une instance imbriquée, puis la provenance de ses liaisons. `nom` est celui de son composant
 * publié (son jeu, sinon son maître). Une dépendance a son propre contrat : son sous-arbre n'est pas compté. Ses liaisons
 * se comparent à son maître comme celles des autres sortes : une liaison du maître reste au maître, une surcharge de l'hôte
 * garde `provenance: 'instance'` et se juge (D20). Une sorte qui ne se décide pas (la page du maître ne se lit pas) reste
 * absente, avec une lecture manquée ; les liaisons se jugent alors comme celles d'un layer de l'hôte.
 */
export async function marquerLImbrique(layer: LayerLu, nom: string, maitre: NoeudLu, lecteur: LecteurDesImbriques, manquees: ReleveDeComposant['lecture']['manquees']): Promise<void> {
  let reglesTrouvees: boolean;
  try {
    reglesTrouvees = lecteur.reglesTrouvees(maitre);
  } catch (erreur) {
    if (erreur instanceof AnalyseAnnulee) throw erreur;
    manquees.push({ layer: layer.id, champ: 'sorte', motif: erreur instanceof Error ? erreur.message : String(erreur) });
    return;
  }
  const sorte = sorteDeLImbrique({ nom, reglesTrouvees });
  layer.sorte = sorte;
  if (sorte === 'piece-interne') noterLeJeuDuWrapper(layer, maitre, lecteur, manquees);
  for (const liaison of layer.liaisons) {
    await lecteur.cooperation.cederSiBesoin();
    liaison.provenance = await lecteur.maitres.provenance(maitre, layer.id, liaison);
  }
}
