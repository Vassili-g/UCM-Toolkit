/**
 * La lecture du contrat : ce que le kit résout pour un variant (`vueExacteDuVariant`, l'unique résolveur des renvois), écrit dans la
 * langue de `rendu.ts`. Elle ne complète rien : un champ que le contrat ne publie pas reste absent du rendu lu, et c'est le comparateur
 * qui juge s'il manquait.
 *
 * Le contrat désigne un calque par un chemin de slots (`slotPath`) ; ce fichier le traduit en identité par le `figmaLayer` de chaque slot
 * et son rang parmi les frères de même nom de la vue. Une couleur se lit par les placements de la vue et la feuille du variant, un texte
 * dans l'échantillon, un style typographique par `textStyles`, une icône par `icons`, un effet par `effectStyles`.
 *
 * Les occurrences et leur boîte viennent de la résolution du kit, y compris après un changement d'axes ou d'état.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- le contrat se lit ici sans type : c'est le comparateur qui le juge */
import { resoudreVueDuVariant } from '@ucm-kit/core/lecteurs';

import { cheminDe, elaguer, identiteDe, nomAvecRang, surChaqueCote, type Boite, type Contour, type Coin, type Cote, type Flux, type RenduDeCalque, type RenduNormalise, type Typographie } from './rendu';
import type { Occurrence } from './verite';

const COINS = ['topLeft', 'topRight', 'bottomRight', 'bottomLeft'] as const;
const AXES_DE_TAILLE = new Set(['stretch', 'fit-content']);

/** Les `nodeId` des variants que le contrat publie, dans son ordre. */
export function variantsDuContrat(contrat: any): string[] {
  return (contrat.variants ?? []).map((v: any) => v.nodeId);
}

const cleDeChemin = (chemin: readonly string[]) => JSON.stringify(chemin);
const memeChemin = (a: readonly string[], b: readonly string[]) => cleDeChemin(a) === cleDeChemin(b);

/** Ce que la lecture peut rendre autrement : les pièces en feuilles, comme le modèle les rend à la racine d'un variant de l'hôte. */
export interface OptionsDeLecture {
  /** Un slot `piece` reste une feuille nommée par sa pièce : seule une occurrence, interrogée à part, ouvre la pièce. */
  piecesEnFeuilles?: boolean;
  valeurs?: Record<string, string | boolean>;
  echantillon?: boolean;
}

type Ouvertes = Map<string, { rendu: RenduNormalise; nodeId: string }>;

/** Les adresses des occurrences de pièce d'un variant de l'hôte, imbriquées comprises : celles qu'une résolution du kit ouvre. */
export function adressesDesOccurrences(contrat: any, variant: string): string[][] {
  const ouvertes: Ouvertes = new Map();
  renduLuAvecOuvertes(contrat, variant, undefined, {}, ouvertes);
  return [...ouvertes.keys()].map((identite) => cheminDe(identite));
}

/** Le rendu d'un variant ou d'une occurrence à sa pose, sans compléter les feuilles de son renvoi. */
export function renduLu(contrat: any, variant: string, occurrence?: Occurrence, options: OptionsDeLecture = {}): RenduNormalise {
  return renduLuAvecOuvertes(contrat, variant, occurrence, options, new Map());
}

function renduLuAvecOuvertes(contrat: any, variant: string, occurrence: Occurrence | undefined, options: OptionsDeLecture, occurrences: Ouvertes): RenduNormalise {
  const donnee = (contrat.variants ?? []).find((v: any) => v.nodeId === variant);
  if (!donnee) throw new Error(`variant absent du contrat : ${variant}`);
  const lire = (resolution: any, echantillon: any, cheminDuContrat: string, adresse: string[]): RenduNormalise => {
    if (resolution.nonResolu) return { variant, calques: {}, cheminDuContrat, nonResolu: resolution.nonResolu };
    const { contrat: proprietaire, donnee, vue } = resolution;
    if (!vue?.structure) throw new Error(`le kit ne résout aucune vue pour ${variant}`);

    const parChemin = <T extends { slotPath: string[] }>(liste: T[] | undefined, chemin: string[]) => (liste ?? []).filter((x) => memeChemin(x.slotPath, chemin));
    const placees = (champ: 'fills' | 'strokes', chemin: string[]): string[] =>
      Object.entries(vue.paintPlacements?.[champ] ?? {}).filter(([, chemins]) => (chemins as string[][]).some((c) => memeChemin(c, chemin))).map(([cle]) => cle);

    const couleursDe = (chemin: string[]): string[] => [...new Set(placees('fills', chemin).map((cle) => donnee.tokens?.[cle]).filter((t): t is string => typeof t === 'string'))].sort();
    const contoursDe = (chemin: string[]): Contour[] =>
      placees('strokes', chemin).map((cle) => donnee.strokes?.[cle]).filter(Boolean).map((s: any) => ({
        couleur: s.color,
        largeur: typeof s.width === 'string' ? s.width : s.width ? elaguer(s.width) : undefined,
        alignement: s.align,
        dansLaMiseEnPage: s.inLayout,
      }));
    const typographieDe = (chemin: string[]): Typographie | undefined => {
      const emploi = parChemin<any>(vue.typography, chemin)[0];
      const style = emploi && proprietaire.textStyles?.[emploi.style];
      return style ? { style: style.figmaName, jetons: style.tokens } : undefined;
    };
    const effetsDe = (chemin: string[]): string[] => parChemin<any>(vue.effects, chemin).map((e) => proprietaire.effectStyles?.[e.style]?.figmaName).filter((x): x is string => typeof x === 'string');
    const iconeDe = (chemin: string[]): string | undefined => Object.values<any>(vue.icons ?? {}).find((i) => memeChemin(i.slotPath, chemin))?.figmaName;
    // L'échantillon d'une occurrence ne dit que ses écarts : le texte qu'elle ne change pas se lit dans l'échantillon de la variante citée.
    const citee = resolution.variante ?? donnee;
    const echantillonDeLaVariante = typeof citee.sample === 'string' ? contrat.samples?.[citee.sample] : citee.sample;
    // Le texte d'une propriété TEXT voyage dans `args`, sous la clé de la prop : la liaison `characters` de la vue désigne le calque qu'elle
    // écrit par son `figmaPath` (noms sans rang). Deux props sur le même chemin, ou une clé absente de l'échantillon, ne disent rien.
    const texteParLaProp = (chemin: string[]): string | undefined => {
      const noms = JSON.stringify(chemin.map((nom) => nom.replace(/#\d+$/, '')));
      const cles = new Set((resolution.bindings ?? [])
        .map((liaison: any) => proprietaire.propertyBindingDefinitions?.[liaison.definition])
        .filter((definition: any) => definition?.target === 'characters' && JSON.stringify(definition.figmaPath) === noms)
        .map((definition: any) => definition.prop));
      if (cles.size !== 1) return undefined;
      const [cle] = [...cles] as string[];
      const valeur = resolution.values?.[cle] ?? echantillon?.args?.[cle] ?? echantillonDeLaVariante?.args?.[cle];
      return typeof valeur === 'string' ? valeur : undefined;
    };
    const texteDe = (chemin: string[], cheminDesNoms: string[]): string | undefined =>
      (parChemin<any>(echantillon?.text, chemin)[0] ?? parChemin<any>(echantillonDeLaVariante?.text, chemin)[0])?.value ?? texteParLaProp(cheminDesNoms);

    const taille = (taille: unknown): Pick<Boite, 'largeur' | 'hauteur'> => {
      if (typeof taille === 'string') return { largeur: taille, hauteur: taille };
      const { width, height } = (taille ?? {}) as { width?: string; height?: string };
      return { largeur: width, hauteur: height };
    };
    const boiteDe = (slot: any, estRacine: boolean): Boite => {
      // La racine dit sa taille dans `sizing` : un mot de dimensionnement n'est pas un jeton.
      const racine = estRacine ? Object.fromEntries(Object.entries({ largeur: slot.sizing?.width, hauteur: slot.sizing?.height }).filter(([, v]) => typeof v === 'string' && !AXES_DE_TAILLE.has(v))) : {};
      return {
        ...(estRacine ? racine : taille(slot.size)),
        bornes: slot.bounds,
        rotation: typeof slot.rotation === 'string' ? Math.round(Number.parseFloat(slot.rotation) * 100) / 100 : undefined,
        opacite: slot.opacity,
      };
    };
    const fluxDe = (slot: any, chemin: string[]): Flux => ({
      // Le modèle ne dit la disposition que d'un conteneur qui range des enfants : un cadre sans enfant n'a pas d'axe à lire.
      disposition: (slot.children?.length ?? 0) > 0 ? slot.layout : undefined,
      gap: slot.gap,
      padding: { ...surChaqueCote<Cote>(slot.padding?.y, ['top', 'bottom']), ...surChaqueCote<Cote>(slot.padding?.x, ['left', 'right']) },
      retrait: slot.layout ? Object.fromEntries((['top', 'right', 'bottom', 'left'] as const).map(cote => {
        const axe = slot.padding?.[cote === 'top' || cote === 'bottom' ? 'y' : 'x'];
        const padding = typeof axe === 'string' ? axe : axe?.[cote];
        return [cote, [padding, ...contoursDe(chemin).filter(c => c.dansLaMiseEnPage)
          .map(c => typeof c.largeur === 'string' ? c.largeur : c.largeur?.[cote])].filter((v): v is string => v !== undefined)];
      })) : undefined,
      rayon: surChaqueCote<Coin>(slot.radius, COINS),
      justification: slot.justifyContent === 'flex-start' ? undefined : slot.justifyContent,
      alignement: slot.alignItems === 'flex-start' ? undefined : slot.alignItems,
    });

    const calques: Record<string, RenduDeCalque> = {};
    const adresses: Record<string, string[]> = {};
    const visiter = (slot: any, slotPath: string[], chemin: string[], estRacine: boolean, collecteSeule = false) => {
      adresses[identiteDe(chemin)] = slotPath;
      const liee = resolution.visibilites?.find((x: any) => memeChemin(x.slotPath, slotPath));
      const pilote = liee !== undefined || typeof slot.visibilityProp === 'string';
      const valeur = liee?.valeur ?? resolution.values?.[slot.visibilityProp];
      const masque = !estRacine && pilote && valeur === false;
      if (masque && !collecteSeule) {
        calques[identiteDe(chemin)] = { visible: false };
      }
      if (typeof slot.piece === 'string') {
        const rang = (donnee.pieces ?? []).findIndex((r: any) => memeChemin(r.slotPath, slotPath));
        if (rang < 0) throw new Error(`renvoi absent pour ${JSON.stringify(slotPath)}`);
        const ouverteParLeKit = resolution.pieces.find((r: any) => memeChemin(r.slotPath, slotPath));
        if (!ouverteParLeKit) throw new Error(`occurrence non résolue par le kit : ${JSON.stringify(slotPath)}`);
        const sample = (echantillon?.pieces ?? []).find((s: any) => memeChemin(s.slotPath, slotPath));
        const ouverte = lire(ouverteParLeKit.resolution, sample, `${cheminDuContrat}.pieces[${rang}]`, [...adresse, ...chemin]);
        occurrences.set(identiteDe([...adresse, ...chemin]), { rendu: ouverte, nodeId: ouverteParLeKit.nodeId });
        if (masque || collecteSeule) return;
        if (options.piecesEnFeuilles && adresse.length === 0) {
          calques[identiteDe(chemin)] = elaguer<RenduDeCalque>({ visible: true, compose: contrat.pieces?.[slot.piece]?.name, boite: boiteDe(slot, false) }) as RenduDeCalque;
          return;
        }
        for (const [id, rendu] of Object.entries(ouverte.calques)) {
          const relatif = cheminDe(id);
          const identite = identiteDe([...chemin, ...relatif]);
          calques[identite] = rendu;
          adresses[identite] = [...slotPath, ...(ouverte.adresses?.[id] ?? [])];
        }
        return;
      }
      const compose = typeof slot.composes === 'string' ? slot.composes : undefined;
      if (!masque && !collecteSeule) calques[identiteDe(chemin)] = elaguer<RenduDeCalque>({
        visible: true,
        couleurs: couleursDe(slotPath),
        contours: contoursDe(slotPath),
        cellule: { colonne: slot.columnStart, ligne: slot.rowStart, colonnes: slot.columnSpan, lignes: slot.rowSpan },
        texte: texteDe(slotPath, chemin),
        compose,
        icone: iconeDe(slotPath),
        boite: boiteDe(slot, estRacine && slot.sizing !== undefined),
        flux: compose ? undefined : fluxDe(slot, slotPath),
        typographie: typographieDe(slotPath),
        effets: effetsDe(slotPath),
        enfants: (slot.children ?? []).map((enfant: any, rang: number, freres: any[]) => `${enfant.figmaLayer ?? enfant.slot}#${freres.slice(0, rang).filter(f => (f.figmaLayer ?? f.slot) === (enfant.figmaLayer ?? enfant.slot)).length}`),
      }) as RenduDeCalque;
      const vus = new Map<string, number>();
      for (const enfant of slot.children ?? []) visiter(enfant, [...slotPath, enfant.slot], [...chemin, nomAvecRang(enfant.figmaLayer ?? enfant.slot, vus)], false, collecteSeule || masque);
    };
    visiter(vue.structure, [], [], true);
    return { variant, calques, cheminDuContrat, adresses };
  };
  const echantillon = typeof donnee.sample === 'string' ? contrat.samples?.[donnee.sample] : donnee.sample;
  const valeurs = options.echantillon ? { ...echantillon?.args, ...options.valeurs } : options.valeurs;
  const racine = `variants[${contrat.variants.indexOf(donnee)}]`;
  const rendu = lire(resoudreVueDuVariant(contrat, donnee, { valeurs }), echantillon, racine, []);
  if (!occurrence) return rendu;
  const trouve = occurrences.get(identiteDe(occurrence.adresse));
  if (!trouve) throw new Error(`occurrence absente du contrat : ${identiteDe(occurrence.adresse)}`);
  if (occurrence.etat === undefined && !Object.keys(occurrence.coordonnees ?? {}).length) return trouve.rendu;
  occurrences.clear();
  lire(resoudreVueDuVariant(contrat, donnee, { valeurs, occurrences: { [trouve.nodeId]: { coordonnees: occurrence.coordonnees, etat: occurrence.etat } } }), echantillon, racine, []);
  return occurrences.get(identiteDe(occurrence.adresse))!.rendu;
}
