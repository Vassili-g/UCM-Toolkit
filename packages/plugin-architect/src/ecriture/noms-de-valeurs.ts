/**
 * Écrit les corrections de sorte `nom-de-valeur` : renommer une valeur d'une
 * propriété de variante (C12) dans le nom de chaque variant du jeu.
 *
 * La correction vise le jeu de variants (`cible.layer`), la propriété
 * (`cible.champ`), l'ancienne valeur (`avant`, redite par `aRelire.avant`) et la
 * nouvelle (`apres.nom`). Le fichier doit toujours déclarer UCM (`non-ucm`), relu après la dernière attente.
 * Avant d'écrire, le jeu est relu : il existe et la propriété et l'ancienne
 * valeur s'y trouvent encore (`objet-change`). Une nouvelle valeur déjà
 * présente dans la propriété, à la casse et aux espaces près, ne s'écrit jamais : le contrat
 * confondrait les deux variants (`normalizePropValue`), c'est une question pour le designer (`fait-faux`). Les noms de
 * tous les variants sont calculés avant le premier renommage ; un renommage que
 * Figma refuse saute la correction (`erreur`), et les variants déjà renommés le
 * restent jusqu'au Ctrl+Z du lot : `peutAvoirEcrit` le dit à l'appelant, qui ferme
 * alors son point d'annulation et périme l'analyse.
 */
import type { Correction } from '@ucm-kit/core/controles';
import { normalizePropValue } from '@ucm-kit/core/format';
import { documentEnUcmComplet } from '@ucm-kit/core/referentiel';

import type { LiaisonSautee, MotifDeLiaisonSaute } from './liaisons';

/** Un variant tel que le renommage le lit et l'écrit. */
export interface VariantRenommable {
  name: string;
}

export interface JeuRenommable {
  readonly type: string;
  readonly removed?: boolean;
  readonly children?: readonly VariantRenommable[];
}

export interface ApiDeNomsDeValeurs {
  readonly root: { getSharedPluginData(espace: string, cle: string): string };
  getNodeByIdAsync(id: string): Promise<JeuRenommable | null>;
}

export interface ResultatDesNomsDeValeurs {
  readonly ecrites: string[];
  readonly sautees: LiaisonSautee[];
  /** Vrai quand un renommage interrompu a laissé des variants déjà renommés. */
  readonly peutAvoirEcrit?: true;
}

const apiDeFigma = (): ApiDeNomsDeValeurs => figma as unknown as ApiDeNomsDeValeurs;

/** `Propriété=Valeur, Autre=Valeur` en paires ordonnées. */
function lireLeNom(nom: string): Array<[string, string]> {
  return nom.split(',').flatMap((morceau) => {
    const coupe = morceau.indexOf('=');
    return coupe < 0 ? [] : [[morceau.slice(0, coupe).trim(), morceau.slice(coupe + 1).trim()] as [string, string]];
  });
}

/** Le nom avec la nouvelle valeur. Les autres morceaux se recopient tels quels : un morceau sans `=` ou sans valeur reste dans le nom. */
function remplacerLaValeur(nom: string, propriete: string, ancienne: string, nouvelle: string): string {
  return nom.split(',').map((morceau) => {
    const [paire] = lireLeNom(morceau);
    if (paire?.[0] !== propriete || paire[1] !== ancienne) return morceau;
    return `${/^\s*/.exec(morceau)![0]}${propriete}=${nouvelle}`;
  }).join(',');
}

/** Les nouveaux noms des variants, ou le motif de l'écart entre la correction et le jeu. */
function renommages(jeu: JeuRenommable | null, correction: Correction): Array<{ variant: VariantRenommable; nom: string }> | MotifDeLiaisonSaute {
  const propriete = correction.cible.champ;
  const ancienne = correction.avant;
  const nouvelle = correction.apres.nom;
  if (!jeu || jeu.removed || jeu.type !== 'COMPONENT_SET' || !propriete || ancienne === null || correction.aRelire.avant !== ancienne) return 'objet-change';
  const lus = (jeu.children ?? []).map((variant) => ({ variant, paires: lireLeNom(variant.name) }));
  const dePropriete = lus.filter(({ paires }) => paires.some(([nom]) => nom === propriete));
  if (!dePropriete.some(({ paires }) => paires.some(([nom, valeur]) => nom === propriete && valeur === ancienne))) return 'objet-change';
  const confondue = (valeur: string): boolean => valeur === nouvelle || (valeur !== ancienne && normalizePropValue(valeur) === normalizePropValue(nouvelle));
  if (nouvelle === '' || dePropriete.some(({ paires }) => paires.some(([nom, valeur]) => nom === propriete && confondue(valeur)))) return 'fait-faux';
  return dePropriete.filter(({ paires }) => paires.some(([nom, valeur]) => nom === propriete && valeur === ancienne)).map(({ variant }) => ({
    variant, nom: remplacerLaValeur(variant.name, propriete, ancienne, nouvelle),
  }));
}

/** Applique les corrections de sorte `nom-de-valeur`, une à la fois, sans point d'annulation. Les autres sortes sont ignorées. */
export async function ecrireLesNomsDeValeurs(corrections: readonly Correction[], api: ApiDeNomsDeValeurs = apiDeFigma()): Promise<ResultatDesNomsDeValeurs> {
  const ecrites: string[] = [];
  const sautees: LiaisonSautee[] = [];
  let peutAvoirEcrit = false;
  const aEcrire = corrections.filter((correction) => correction.sorte === 'nom-de-valeur');
  if (aEcrire.length === 0) return { ecrites, sautees };
  if (!documentEnUcmComplet(api.root)) {
    return { ecrites, sautees: aEcrire.map(({ id }) => ({ id, motif: 'non-ucm' })) };
  }
  for (const correction of aEcrire) {
    let renommes = 0;
    try {
      const identifiant = correction.cible.layer;
      const jeu = identifiant ? await api.getNodeByIdAsync(identifiant).catch(() => null) : null;
      if (!documentEnUcmComplet(api.root)) {
        sautees.push({ id: correction.id, motif: 'non-ucm' }); continue;
      }
      const prevus = renommages(jeu, correction);
      if (typeof prevus === 'string') { sautees.push({ id: correction.id, motif: prevus }); continue; }
      for (const { variant, nom } of prevus) {
        variant.name = nom;
        renommes += 1;
      }
      ecrites.push(correction.id);
    } catch {
      if (renommes > 0) peutAvoirEcrit = true;
      sautees.push({ id: correction.id, motif: 'erreur' });
    }
  }
  return { ecrites, sautees, ...(peutAvoirEcrit ? { peutAvoirEcrit: true as const } : {}) };
}
