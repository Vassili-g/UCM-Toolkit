/**
 * Les lois qu'un contrat doit tenir, quelle que soit sa provenance.
 *
 * Elles ne vivent pas dans un fichier de test parce qu'elles étaient prévues
 * pour deux lecteurs : chaque contrat que le moteur fabrique pendant
 * `npm test`, et les exports réels du corpus.
 *
 * Les tests d'export, du double et le banc des pièces appellent ces lois sur
 * des montages synthétiques. Le banc leur confie aussi les constats du dessin
 * contre la sortie exportée. Aucun jeu de `packages/kit/fixtures/contrats/`
 * n'est lu par une loi. Ces appels ne prouvent pas la lecture runtime de Figma.
 *
 * La limite est écrite plutôt que corrigée parce que la corriger est une
 * décision, pas un oubli : brancher le corpus figé sur ces lois demande de
 * savoir ce qu'on fait d'un jeu N‑1 que le moteur ne sait plus fabriquer. Un
 * commentaire qui annonce une couverture absente est pire que la couverture
 * absente : il fait renoncer à la chercher.
 *
 * Aucune loi ici ne connaît le nom d'un composant : elles se lisent sur la
 * forme du contrat, jamais sur ce qu'il décrit.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import Ajv from 'ajv';
import { champsInvalidesDuContrat, refusDesPieces, resoudreVueDuVariant, verdictDeVersion } from '@ucm-kit/core/lecteurs';
import { joindreNodeIds } from '@ucm-kit/core/lecteurs/navigateur';
import { serializeJson } from 'ucm-plugin-socle/src/composant/contract/serializeJson';
import { constatsNonCouverts } from './aides/constatsDuDessin';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import type { Ecart } from '../../plugin-socle/tests/generateur/comparateur';
import { egaux } from '../../plugin-socle/tests/generateur/rendu';

/** Chaque entrée des registres désigne un message conservé par l'analyse. */
export function verifierLesRegistresDesConstats(interne: {
  warnings: readonly string[];
  localisations: ReadonlyMap<string, unknown>;
  parties: ReadonlyMap<string, unknown>;
}): void {
  const messages = new Set(interne.warnings);
  for (const registre of [interne.localisations, interne.parties]) {
    for (const message of registre.keys()) assert.ok(messages.has(message), `constat orphelin : ${message}`);
  }
}

/** Les lois qui réclament le dessin, sous la forme que le banc peut réduire. Le kit garde la validation du JSON seul. */
export function ecartsDesConstatsDuDessin(doc: DocumentGenere, contrat: Contrat): Ecart[] {
  const constats: Ecart[] = constatsNonCouverts(doc, contrat).map((c) => ({
    variant: c.chemin, identite: `${c.objet} ${c.calque}`, champ: 'calque', attendu: c.attendu, lu: c.lu, normatif: true,
  }));
  // Les lois des pièces jugent la sortie du banc comme celle des tests : une loi qui lève devient un écart que la réduction sait suivre.
  try {
    verifierLesLoisDesPieces(contrat, 'sortie du banc');
    verifierLaFactorisation(contrat, 'sortie du banc');
  } catch (erreur) {
    if (!(erreur instanceof assert.AssertionError)) throw erreur;
    constats.push({ variant: 'contrat', identite: 'loi des pièces', champ: 'calque', attendu: 'loi tenue', lu: String(erreur.message).split('\n')[0].slice(0, 200), normatif: true });
  }
  return constats;
}

/**
 * Le schéma publié par le kit, atteint par sa carte `exports`.
 *
 * Pas par un chemin de fichier : le kit est un paquet, et lui emprunter un
 * chemin interne rétablirait exactement le couplage que la coupure supprime.
 * Ce que le plugin peut lire du kit est ce que le kit déclare publier.
 */
const CHEMIN_DU_SCHEMA = createRequire(import.meta.url).resolve('@ucm-kit/core/schema');

/** Chaque partie d'une vue, et le catalogue où son renvoi se résout. */
export type Partie =
  | 'structure' | 'typography' | 'composes' | 'icons' | 'paintPlacements' | 'effects';
export const CATALOGUE: Record<Partie, string> = {
  structure: 'viewStructures',
  typography: 'viewTypographies',
  composes: 'viewComposes',
  icons: 'viewIcons',
  paintPlacements: 'viewPaintPlacements',
  effects: 'viewEffects',
};

type Noeud = {
  slot?: string;
  children?: Noeud[];
  position?: string;
  inset?: Record<string, unknown>;
  rotation?: unknown;
};
type Dependance = { component?: string; figmaLayer?: string; visibilityProp?: string };
type Rendu = { kind?: string };
export type Contrat = {
  variants?: {
    view?: string;
    sample?: string;
    tokens?: Record<string, unknown>;
    strokes?: Record<string, unknown>;
  }[];
  rendering?: {
    roles?: Record<string, Rendu>;
    keyRoles?: { fills?: Record<string, string>; strokes?: Record<string, string> };
  };
  variantViews?: Record<string, Partial<Record<Partie, string>>>;
  structure?: { view?: string };
  icons?: Record<string, { slot?: string }>;
  textStyles?: Record<string, unknown>;
  effectStyles?: Record<string, unknown>;
  samples?: Record<string, unknown>;
  composes?: Dependance[];
  viewStructures?: Record<string, Noeud>;
  viewTypographies?: Record<string, {
    slotPath?: string[];
    style?: string;
    lineClamp?: number;
    textOverflow?: string;
  }[]>;
  viewComposes?: Record<string, Dependance[]>;
  viewPaintPlacements?: Record<string, Record<string, Record<string, string[][]>>>;
  viewEffects?: Record<string, { slotPath?: string[]; style?: string }[]>;
} & Record<string, unknown>;

/** `Object.hasOwn` n'existe pas dans la cible du projet ; la forme longue le fait. */
const porte = (objet: unknown, cle: string | undefined) => (
  cle !== undefined && Object.prototype.hasOwnProperty.call(objet ?? {}, cle)
);

const catalogue = (c: Contrat, nom: string) => (c[nom] ?? {}) as Record<string, unknown>;

/** Descend un chemin de slots dans un arbre publié ; `undefined` si un cran manque. */
function descendre(racine: Noeud | undefined, chemin: readonly string[]): Noeud | undefined {
  let noeud = racine;
  for (const segment of chemin) {
    noeud = noeud?.children?.find((enfant) => enfant.slot === segment);
    if (!noeud) return undefined;
  }
  return noeud;
}

/** Tout renvoi cité par une vue, un variant ou la projection de référence se résout. */
function lesRenvoisSeResolvent(c: Contrat, ou: string): void {
  for (const [vue, renvois] of Object.entries(c.variantViews ?? {})) {
    for (const [partie, cle] of Object.entries(renvois) as [Partie, string][]) {
      assert.ok(
        porte(catalogue(c, CATALOGUE[partie]), cle),
        `${ou} : variantViews.${vue}.${partie} renvoie à « ${cle} », absent de ${CATALOGUE[partie]}`,
      );
    }
  }
  for (const [i, variant] of (c.variants ?? []).entries()) {
    assert.ok(
      porte(c.variantViews, variant.view),
      `${ou} : variants[${i}].view « ${variant.view} » est absent de variantViews`,
    );
    if (variant.sample !== undefined) {
      assert.ok(
        porte(c.samples, variant.sample),
        `${ou} : variants[${i}].sample « ${variant.sample} » est absent de samples`,
      );
    }
  }
  // Le renvoi de la projection de référence est inconditionnel : elle ne se
  // recopie jamais, même quand elle ne correspond à la structure d'aucun variant.
  assert.equal(typeof c.structure?.view, 'string', `${ou} : structure.view manque`);
  assert.ok(
    porte(c.viewStructures, c.structure?.view),
    `${ou} : structure.view « ${c.structure?.view} » est absent de viewStructures`,
  );
}

/** Un catalogue ne porte ni deux entrées identiques, ni une entrée que personne n'atteint. */
function lesCataloguesSontNetsEtAtteints(c: Contrat, ou: string): void {
  for (const [partie, cat] of Object.entries(CATALOGUE) as [Partie, string][]) {
    const atteintes = new Set(
      Object.values(c.variantViews ?? {}).map((r) => r[partie]).filter(Boolean),
    );
    if (partie === 'structure' && c.structure?.view) atteintes.add(c.structure.view);

    const parSignature = new Map<string, string>();
    for (const [cle, contenu] of Object.entries(catalogue(c, cat))) {
      // Un doublon trahirait un partage manqué ; une entrée que personne
      // n'atteint est du poids mort qu'un consommateur transporte.
      const signature = JSON.stringify(contenu);
      assert.ok(
        !parSignature.has(signature),
        `${ou} : ${cat} — « ${cle} » et « ${parSignature.get(signature)} » ont le même contenu`,
      );
      parSignature.set(signature, cle);
      assert.ok(atteintes.has(cle), `${ou} : ${cat}.${cle} n'est référencé par aucune vue`);
    }
  }
}

/** Une adresse publiée désigne un calque de l'arbre qui la porte, jamais d'un autre. */
function lesAdressesDesignentUnCalqueReel(c: Contrat, ou: string): void {
  for (const [vue, renvois] of Object.entries(c.variantViews ?? {})) {
    const arbre = renvois.structure === undefined
      ? undefined
      : c.viewStructures?.[renvois.structure];

    const typographies = renvois.typography === undefined
      ? []
      : c.viewTypographies?.[renvois.typography] ?? [];
    for (const usage of typographies) {
      assert.ok(
        descendre(arbre, usage.slotPath ?? []),
        `${ou} : ${vue} — le slotPath [${usage.slotPath}] de « ${usage.style} » n'est pas dans sa structure`,
      );
      assert.ok(
        porte(c.textStyles, usage.style),
        `${ou} : ${vue} — le style « ${usage.style} » est absent de textStyles`,
      );
    }

    const effets = renvois.effects === undefined
      ? []
      : c.viewEffects?.[renvois.effects] ?? [];
    for (const usage of effets) {
      // `[]` désigne la racine, comme pour une peinture.
      assert.ok(
        Array.isArray(usage.slotPath) && descendre(arbre, usage.slotPath),
        `${ou} : ${vue} — l'effet [${usage.slotPath}] de « ${usage.style} » n'est pas dans sa structure`,
      );
      assert.ok(
        porte(c.effectStyles, usage.style),
        `${ou} : ${vue} — le style « ${usage.style} » est absent de effectStyles`,
      );
    }

    const peintures = renvois.paintPlacements === undefined
      ? {}
      : c.viewPaintPlacements?.[renvois.paintPlacements] ?? {};
    for (const [genre, cibles] of Object.entries(peintures)) {
      for (const [cle, chemins] of Object.entries(cibles)) {
        for (const chemin of chemins) {
          // `[]` est une adresse à part entière : elle désigne la racine.
          assert.ok(
            descendre(arbre, chemin),
            `${ou} : ${vue} — ${genre}.${cle} vise [${chemin}], introuvable dans sa structure`,
          );
        }
      }
    }
  }

  const slotsPublies = new Set<string>();
  for (const arbre of Object.values(c.viewStructures ?? {})) {
    (function relever(noeud: Noeud) {
      for (const enfant of noeud.children ?? []) {
        if (enfant.slot) slotsPublies.add(enfant.slot);
        relever(enfant);
      }
    })(arbre);
  }
  for (const [cle, icone] of Object.entries(c.icons ?? {})) {
    if (icone.slot === undefined) continue;
    assert.ok(
      slotsPublies.has(icone.slot),
      `${ou} : icons.${cle}.slot « ${icone.slot} » n'est un slot d'aucune structure`,
    );
  }
}

/** Une adresse vide vise la racine ; une clé de dictionnaire peut déclarer une donnée vide (FORME-CONTRAT-15, §2). */
function leVidePorteUneInformation(chemin: readonly string[]): boolean {
  const propre = chemin[0] === 'pieces' ? chemin.slice(2) : chemin;
  if (propre.length === 3 && propre[0] === 'stateModel' && propre[1] === 'states') return true;
  if (propre.length === 3 && propre[0] === 'figmaVariantLabels' && propre[1] === 'values') return true;
  if (chemin.length === 3 && chemin[0] === 'meta' && chemin[1] === 'diagnostics' && chemin[2] === 'slotPath') return true;
  const catalogue = chemin[0];
  const partiesSansDonnee = Object.entries(CATALOGUE).filter(([partie]) => partie !== 'structure').map(([, nom]) => nom);
  if (chemin.length === 2 && [...partiesSansDonnee, 'samples'].includes(catalogue)) return true;
  if (catalogue === 'viewEffects' && chemin.length === 3 && chemin[2] === 'slotPath') return true;
  return catalogue === 'viewPaintPlacements' && chemin.length === 4 && ['fills', 'strokes'].includes(chemin[2]);
}

/** Les silences facultatifs sont absents ; les entrées et les adresses dont la forme donne le sens restent. */
function aucuneValeurNeutre(c: Contrat, ou: string): void {
  (function parcourir(valeur: unknown, segments: readonly string[], ou0: string) {
    // FORMAT.md, §1 : une borne de SLOT déclarée sans limite porte null.
    if (valeur === null && segments.at(-2) === 'settings' && ['minChildren', 'maxChildren'].includes(segments.at(-1)!)) return;
    assert.notEqual(valeur, null, `${ou} : null publié à ${ou0}`);
    if (Array.isArray(valeur)) {
      assert.ok(valeur.length > 0 || leVidePorteUneInformation(segments), `${ou} : [] publié à ${ou0}`);
      valeur.forEach((enfant, i) => parcourir(enfant, segments, `${ou0}[${i}]`));
    } else if (valeur && typeof valeur === 'object') {
      const entrees = Object.entries(valeur);
      assert.ok(entrees.length > 0 || leVidePorteUneInformation(segments), `${ou} : {} publié à ${ou0}`);
      for (const [cle, enfant] of entrees) {
        parcourir(enfant, [...segments, cle], `${ou0}.${cle}`);
      }
    }
  })(c, [], '');
}

/**
 * Toute clé de couleur se résout en un rôle de la bonne nature.
 *
 * C'est la loi qui remplace un ancien avertissement, et elle vaut mieux : le
 * moteur n'a plus d'avis sur le nom qu'un design system donne à ses tokens
 * (un `…/foreground` posé en contour peint un contour), mais le contrat doit
 * toujours dire au consommateur, sans ambiguïté et d'un seul geste, comment
 * peindre chaque clé qu'il publie.
 *
 * Les deux côtés sont vérifiés séparément parce que les clés le sont : la même
 * clé courte peut désigner deux tokens différents, l'un en peinture, l'autre en
 * contour. Une table unique en perdrait un en silence, et c'est précisément ce
 * que cette loi rend impossible.
 */
function chaqueCouleurSaitCommentSePeindre(c: Contrat, ou: string): void {
  const roles = c.rendering?.roles ?? {};
  const cote = (
    feuille: Record<string, unknown> | undefined,
    table: Record<string, string> | undefined,
    nom: 'fills' | 'strokes',
    nature: 'paint' | 'stroke',
  ) => {
    for (const cle of Object.keys(feuille ?? {})) {
      const role = table?.[cle] ?? cle;
      assert.ok(
        porte(roles, role),
        `${ou} : la clé de couleur « ${cle} » (${nom}) se résout en « ${role} », absent de rendering.roles`,
      );
      assert.equal(
        roles[role]?.kind,
        nature,
        `${ou} : la clé « ${cle} » vit sous ${nom} mais son rôle « ${role} » n'est pas de nature ${nature}`,
      );
    }
  };
  for (const variant of c.variants ?? []) {
    cote(variant.tokens, c.rendering?.keyRoles?.fills, 'fills', 'paint');
    cote(variant.strokes, c.rendering?.keyRoles?.strokes, 'strokes', 'stroke');
  }
  // Une entrée de `keyRoles` qui ne dit rien de plus que la clé elle-même est du
  // bruit : la règle de résolution y répondrait sans elle.
  for (const table of [c.rendering?.keyRoles?.fills, c.rendering?.keyRoles?.strokes]) {
    for (const [cle, role] of Object.entries(table ?? {})) {
      assert.notEqual(cle, role, `${ou} : rendering.keyRoles.${cle} répète la clé`);
    }
  }
}

/** `inset` ne se publie que là où il a un sens : sur un calque hors du flux. */
function laPlaceNAppartientQuAuxCalquesHorsDuFlux(c: Contrat, ou: string): void {
  for (const [vue, arbre] of Object.entries(c.viewStructures ?? {})) {
    (function relever(noeud: Noeud, chemin: string) {
      for (const enfant of noeud.children ?? []) {
        const place = `${chemin}.${enfant.slot ?? '?'}`;
        if (enfant.inset !== undefined) {
          assert.equal(
            enfant.position,
            'absolute',
            `${ou} : ${vue}${place} publie un inset sans être hors du flux`,
          );
          for (const [bord, valeur] of Object.entries(enfant.inset)) {
            assert.match(
              String(valeur),
              /^-?\d+(\.\d+)?px$/,
              `${ou} : ${vue}${place}.inset.${bord} n'est pas une mesure en pixels`,
            );
          }
        }
        if (enfant.rotation !== undefined) {
          assert.match(
            String(enfant.rotation),
            /^-?\d+(\.\d+)?deg$/,
            `${ou} : ${vue}${place}.rotation n'est pas un angle CSS`,
          );
        }
        relever(enfant, place);
      }
    })(arbre, '');
  }
}

/**
 * Le `composes` global est l'union ordonnée à cardinalité maximale des vues.
 *
 * L'attendu se reconstruit ici, à partir des seules `variants` du contrat, et
 * n'emprunte pas `mergeVariantDependencies` au moteur : une loi qui appelle la
 * fonction qu'elle contrôle constate qu'elle est égale à elle-même. Comparer une
 * somme de cardinalités, comme le faisait cette loi, laissait passer une
 * dépendance remplacée par une autre et un agrégat absent, tous deux refusés par
 * le contrôle du graphe chez le consommateur.
 *
 * L'ordre se lit sur `variants`, jamais sur `variantViews` : deux variants
 * partagent une vue, et c'est la matrice qui décide du rang de chaque
 * dépendance. La visibilité entre dans l'identité comparée, deux occurrences du
 * même composant dans le même calque pouvant dépendre de deux props.
 */
function composesEstLUnionMaximale(c: Contrat, ou: string): void {
  const signature = (d: Dependance) => JSON.stringify([
    d.component,
    d.figmaLayer,
    d.visibilityProp ?? null,
  ]);
  const attendu: Dependance[] = [];
  const maximum = new Map<string, number>();
  for (const variant of c.variants ?? []) {
    const renvois = c.variantViews?.[variant.view ?? ''] ?? {};
    const liste = renvois.composes === undefined ? [] : c.viewComposes?.[renvois.composes] ?? [];
    const occurrences = new Map<string, number>();
    for (const dependance of liste) {
      const cle = signature(dependance);
      const occurrence = (occurrences.get(cle) ?? 0) + 1;
      occurrences.set(cle, occurrence);
      if (occurrence > (maximum.get(cle) ?? 0)) {
        maximum.set(cle, occurrence);
        attendu.push(dependance);
      }
    }
  }
  // Aucune vue ne place de dépendance : le champ ne s'écrit pas, à la règle
  // commune de l'élision.
  if (attendu.length === 0) {
    assert.equal(
      c.composes,
      undefined,
      `${ou} : composes est publié alors qu'aucune vue ne place de dépendance`,
    );
    return;
  }
  assert.deepEqual(
    (c.composes ?? []).map(signature),
    attendu.map(signature),
    `${ou} : le composes global n'est pas l'union ordonnée des dépendances des variants`,
  );
}

/**
 * Deux enfants d'un même parent ne portent jamais le même slot.
 *
 * Un slot est une adresse, et `descendre` retient le premier enfant qui la
 * porte : deux homonymes sous un même parent rendraient l'adresse d'une
 * typographie, d'une peinture ou d'une icône silencieusement ambiguë, et la loi
 * des adresses continuerait de passer en désignant le mauvais calque. L'unicité
 * ne vaut qu'entre enfants d'un même parent, un chemin distinguant deux slots
 * homonymes vivant sous deux parents distincts.
 */
function lesSlotsDUnMemeParentSontUniques(c: Contrat, ou: string): void {
  for (const [vue, arbre] of Object.entries(c.viewStructures ?? {})) {
    (function relever(noeud: Noeud, chemin: string) {
      const vus = new Set<string>();
      for (const enfant of noeud.children ?? []) {
        const place = `${chemin}.${enfant.slot ?? '?'}`;
        if (enfant.slot !== undefined) {
          assert.ok(
            !vus.has(enfant.slot),
            `${ou} : ${vue}${chemin} porte deux enfants au slot « ${enfant.slot} »`,
          );
          vus.add(enfant.slot);
        }
        relever(enfant, place);
      }
    })(arbre, '');
  }
}

/**
 * Toutes les lois de forme, sur un contrat déjà analysé.
 *
 * `ou` situe l'échec pour qui lit la sortie du test : un nom de fichier pour un
 * export réel, le scénario pour une sortie du moteur.
 */
/**
 * Aucun diagnostic ne publie de donnée d'extraction Figma, hors le nom de la propriété de l'API (`figma.property`), que la forme
 * 15.0 écrit sur une perte regroupée ou sur une propriété que le contrat ne porte pas (FORME-CONTRAT-15, §2.11).
 *
 * `ContractDiagnostic.figma` existe dans `types.ts` (donc dans le schéma
 * dérivé) et ses champs `nodeId`, `nodeName` et `variantName` ne sont renseignés par personne. Cette dissymétrie est un piège :
 * le jour où un id de calque remonterait jusqu'au `.map()` qui fabrique les
 * diagnostics, l'artefact publierait des identifiants internes et **le schéma
 * validerait vert**, mesuré, pas supposé : la fuite a été simulée, et aucune
 * validation de schéma n'a bronché.
 *
 * Ce qui l'attrapait déjà, et il faut le dire pour ne pas se croire plus démuni
 * qu'on ne l'était : `exportComponent.test.ts` vérifie que les clés d'un
 * diagnostic valent exactement `code,message,severity`. Cette assertion est
 * réelle et elle rougit. Mais elle vit dans un scénario et décrit une forme
 * attendue, là où cette loi porte sur tout contrat qui passe par
 * `verifierLesLois` et dit pourquoi le champ est interdit. La différence n'est
 * pas la couverture d'aujourd'hui, c'est ce qu'un lecteur comprend en la voyant
 * rougir.
 *
 * D'où cette loi, écrite avant le canal qui pourrait la violer. Elle ne
 * défend pas une préférence : elle rend mécanique un hors-périmètre qui n'était
 * gardé que par de la prose. Le jour où quelqu'un décidera d'écrire
 * `figma.nodeId` dans le contrat, il devra retirer cette loi, et le retrait
 * d'une loi se voit en revue, là où l'apparition silencieuse d'un champ ne se
 * voit pas.
 *
 * `meta.figma`, lui, est légitime et n'est pas concerné : il trace le fichier
 * et le composant exporté, ce que le format publie exprès.
 */
function aucunDiagnosticNePorteDeNodeFigma(c: Contrat, ou: string): void {
  const meta = (c.meta ?? {}) as { diagnostics?: Record<string, unknown>[] };
  const fautifs = (meta.diagnostics ?? [])
    .map((diagnostic, rang) => ({ rang, diagnostic }))
    .filter(({ diagnostic }) => ['nodeId', 'nodeName', 'variantName'].some((cle) => porte(diagnostic.figma, cle)))
    .map(({ rang, diagnostic }) => `${rang} (${String(diagnostic.code)})`);
  assert.deepEqual(
    fautifs,
    [],
    `${ou} : ${fautifs.length} diagnostic(s) publient une donnée « figma » autre que son nom de propriété, `
      + `qui ferait entrer une donnée d'extraction dans l'artefact : ${fautifs.join(', ')}`,
  );
}

/**
 * Un `textOverflow` publié accompagne toujours son `lineClamp`.
 *
 * `text-overflow: ellipsis` seul ne coupe qu'une ligne. Publié sans nombre de
 * lignes, il annoncerait une troncature que le consommateur ne rend pas.
 */
function laTroncatureCiteSonNombreDeLignes(c: Contrat, ou: string): void {
  for (const [id, usages] of Object.entries(c.viewTypographies ?? {})) {
    usages.forEach((usage, rang) => {
      assert.ok(
        usage.textOverflow === undefined || usage.lineClamp !== undefined,
        `${ou} : viewTypographies.${id}[${rang}] publie textOverflow sans lineClamp`,
      );
    });
  }
}

/* ---- Les lois des pièces internes (FORMAT.md, pièces internes 15.0 ; §2.13) ---- */

/* eslint-disable @typescript-eslint/no-explicit-any -- le contrat 15.0 précède ses types dans ces lois : elles le lisent comme un JSON. */
type Json = any;

/** Les seules clés d'un renvoi : tout autre champ recopierait la description de sa variante. */
export const CLES_D_UN_RENVOI = new Set(['slotPath', 'nodeId', 'variant', 'values', 'view', 'tokens', 'strokes', 'pieces']);

/**
 * Les champs de boîte qu'un slot de pièce fait autorité sur, y compris par leur absence. Même liste que `CHAMPS_DE_BOITE`, que le kit
 * exporte (`@ucm-kit/core/lecteurs/navigateur`) : le test de `piecesInternes.test.ts` compare les deux listes, la loi ne l'emprunte pas.
 */
const CHAMPS_DE_LA_BOITE = [
  'sizing', 'size', 'structuralSize', 'flexGrow', 'alignSelf', 'bounds', 'rotation', 'opacity', 'position', 'constraints', 'inset',
  'columnStart', 'columnSpan', 'rowStart', 'rowSpan', 'gridColumn', 'gridRow',
];

const structureDeLaVue = (c: Contrat, vue: string | undefined): Noeud | undefined => (
  c.viewStructures?.[c.variantViews?.[vue ?? '']?.structure ?? '']
);

/** Les slots `piece` d'une structure, avec leur adresse, dans l'ordre de l'arbre. */
function slotsDePiece(enfants: readonly Json[] = [], parent: string[] = []): Array<{ chemin: string[]; slot: Json }> {
  return enfants.flatMap((slot) => {
    const chemin = [...parent, slot.slot];
    return [...(slot.piece === undefined ? [] : [{ chemin, slot }]), ...slotsDePiece(slot.children, chemin)];
  });
}

type Porteur = { chemin: string; vue: string | undefined; renvois: Json[]; nodeId?: string };

/** Chaque porteur de renvois : variant de l'hôte, variant de pièce, et chaque occurrence, imbriquées comprises. */
function lesPorteursDeRenvois(c: Contrat): Porteur[] {
  const porteurs: Porteur[] = [];
  const parcourir = (renvois: Json[] | undefined, chemin: string, vue: string | undefined, nodeId?: string) => {
    porteurs.push({ chemin, vue, renvois: renvois ?? [], nodeId });
    for (const [rang, renvoi] of (renvois ?? []).entries()) parcourir(renvoi.pieces, `${chemin}.pieces[${rang}]`, renvoi.view, renvoi.nodeId);
  };
  for (const [rang, variant] of ((c.variants ?? []) as Json[]).entries()) parcourir(variant.pieces, `variants[${rang}]`, variant.view);
  for (const [cle, entree] of Object.entries((c.pieces ?? {}) as Record<string, Json>)) {
    for (const [rang, variant] of (entree.variants ?? []).entries()) parcourir(variant.pieces, `pieces.${cle}.variants[${rang}]`, variant.view);
  }
  return porteurs;
}

/** Cardinalité : un renvoi par slot `piece` de la vue de son porteur, même masqué par une propriété, dans l'ordre de l'arbre. */
function lesRenvoisCouvrentLesSlotsDePiece(c: Contrat, ou: string): void {
  for (const porteur of lesPorteursDeRenvois(c)) {
    const attendus = slotsDePiece(structureDeLaVue(c, porteur.vue)?.children as Json[]).map(({ chemin }) => chemin);
    assert.deepEqual(porteur.renvois.map((r) => r.slotPath), attendus, `${ou} : ${porteur.chemin} n'a pas un renvoi par slot piece, dans l'ordre`);
    for (const { chemin, slot } of slotsDePiece(structureDeLaVue(c, porteur.vue)?.children as Json[])) {
      assert.ok(porte(c.pieces, slot.piece), `${ou} : ${porteur.chemin} ${chemin.join('/')} nomme « ${slot.piece} », absent de pieces`);
      assert.equal(slot.children, undefined, `${ou} : ${porteur.chemin} ${chemin.join('/')} : un slot piece n'a pas d'enfant`);
      assert.equal(slot.composes, undefined, `${ou} : ${porteur.chemin} ${chemin.join('/')} : un slot piece ne porte pas composes`);
    }
  }
}

/** Un renvoi cite une variante de l'entrée que son slot nomme et ne recopie rien d'elle ; ses feuilles et ses valeurs vides sortent. */
function chaqueRenvoiCiteSansRecopier(c: Contrat, ou: string): void {
  for (const porteur of lesPorteursDeRenvois(c)) {
    const slots = slotsDePiece(structureDeLaVue(c, porteur.vue)?.children as Json[]);
    for (const renvoi of porteur.renvois) {
      const ici = `${ou} : ${porteur.chemin} ${(renvoi.slotPath ?? []).join('/')}`;
      for (const cle of Object.keys(renvoi)) assert.ok(CLES_D_UN_RENVOI.has(cle), `${ici} recopie « ${cle} »`);
      const slot = slots.find(({ chemin }) => JSON.stringify(chemin) === JSON.stringify(renvoi.slotPath))?.slot;
      const entree = (c.pieces as Record<string, Json> | undefined)?.[slot?.piece];
      assert.ok(entree?.variants?.some((v: Json) => v.nodeId === renvoi.variant), `${ici} cite « ${renvoi.variant} », absent de l'entrée « ${slot?.piece} »`);
      assert.ok(porte(c.variantViews, renvoi.view), `${ici} : la vue « ${renvoi.view} » n'existe pas`);
      for (const cle of ['values', 'tokens', 'strokes'] as const) {
        if (renvoi[cle] !== undefined) assert.notEqual(Object.keys(renvoi[cle]).length, 0, `${ici} publie ${cle} vide`);
      }
      if (renvoi.pieces !== undefined) assert.notEqual(renvoi.pieces.length, 0, `${ici} publie pieces vide`);
    }
  }
}

/** Effacements : une feuille de renvoi ne porte que des clés que sa vue place, et un côté que l'occurrence efface n'a pas de feuille. */
function laFeuilleDUnRenvoiSuitSaVue(c: Contrat, ou: string): void {
  for (const porteur of lesPorteursDeRenvois(c)) {
    for (const renvoi of porteur.renvois) {
      const placements = c.viewPaintPlacements?.[c.variantViews?.[renvoi.view]?.paintPlacements ?? ''] as Json;
      for (const [champ, cote] of [['tokens', 'fills'], ['strokes', 'strokes']] as const) {
        const placees = Object.keys(placements?.[cote] ?? {});
        for (const cle of Object.keys(renvoi[champ] ?? {})) {
          assert.ok(placees.includes(cle), `${ou} : ${porteur.chemin} ${(renvoi.slotPath ?? []).join('/')} publie ${champ}.${cle}, que sa vue ne place pas`);
        }
        if (placees.length === 0) assert.equal(renvoi[champ], undefined, `${ou} : ${porteur.chemin} publie ${champ} sans peinture placée`);
      }
    }
  }
}

/** Chaînes d'identifiants : chaque identifiant imbriqué prolonge celui de son parent, et un variant n'en répète aucun. */
function lesIdentifiantsDesRenvoisSEnchainent(c: Contrat, ou: string): void {
  const verifier = (renvois: Json[] | undefined, parent: string | undefined, vus: Set<string>, ici: string) => {
    for (const renvoi of renvois ?? []) {
      assert.equal(typeof renvoi.nodeId, 'string', `${ici} : nodeId absent`);
      assert.ok(!vus.has(renvoi.nodeId), `${ici} : ${renvoi.nodeId} répété dans le variant`);
      vus.add(renvoi.nodeId);
      if (parent !== undefined) {
        const debut = joindreNodeIds(parent, '');
        assert.ok(
          renvoi.nodeId.length > debut.length && renvoi.nodeId.startsWith(debut)
          && renvoi.nodeId === joindreNodeIds(parent, renvoi.nodeId.slice(debut.length)),
          `${ici} : ${renvoi.nodeId} ne prolonge pas ${parent}`,
        );
      }
      verifier(renvoi.pieces, renvoi.nodeId, vus, ici);
    }
  };
  for (const [rang, variant] of ((c.variants ?? []) as Json[]).entries()) verifier(variant.pieces, undefined, new Set(), `${ou} : variants[${rang}]`);
  for (const [cle, entree] of Object.entries((c.pieces ?? {}) as Record<string, Json>)) {
    for (const [rang, variant] of (entree.variants ?? []).entries()) verifier(variant.pieces, undefined, new Set(), `${ou} : pieces.${cle}.variants[${rang}]`);
  }
}

/** Boîte prioritaire : le lecteur rend, à la racine d'une occurrence, la boîte de son slot et rien d'autre, absences comprises. */
function laBoiteDuSlotFaitAutorite(c: Contrat, ou: string): void {
  const juger = (resolution: Json, ici: string) => {
    const arbre = resolution?.vue?.structure;
    for (const occurrence of resolution?.pieces ?? []) {
      const slot = descendre(arbre, occurrence.slotPath);
      const racine = occurrence.resolution?.vue?.structure;
      assert.ok(slot && racine, `${ici} ${occurrence.slotPath.join('/')} : slot ou racine d'occurrence non résolu`);
      for (const champ of CHAMPS_DE_LA_BOITE) {
        assert.deepEqual(racine[champ], (slot as Json)[champ], `${ici} ${occurrence.slotPath.join('/')} : « ${champ} » de la racine n'est pas celui du slot`);
      }
      juger(occurrence.resolution, `${ici} ${occurrence.slotPath.join('/')}`);
    }
  };
  // Le lecteur écrase la racine par le slot : la loi juge aussi la racine publiée, avant toute résolution par le kit.
  const jugerLaPublication = (renvois: Json[] | undefined, parent: Noeud | undefined, ici: string) => {
    for (const renvoi of renvois ?? []) {
      const slot = descendre(parent, renvoi.slotPath);
      const racine = structureDeLaVue(c, renvoi.view);
      const lieu = `${ici} ${renvoi.slotPath.join('/')}`;
      assert.ok(slot && racine, `${lieu} : slot ou racine publiée non résolu`);
      // FORMAT.md : la racine publiée ne réintroduit aucune borne, rotation ou opacité que le slot n'a pas. Ses autres champs de boîte
      // (`sizing`, `size`…) restent à elle : le lecteur les écarte au profit de ceux du slot.
      for (const champ of ['bounds', 'rotation', 'opacity']) {
        if ((racine as Json)[champ] === undefined) continue;
        assert.deepEqual((racine as Json)[champ], (slot as Json)[champ], `${lieu} : « ${champ} » de la racine publiée n'est pas celui du slot`);
      }
      jugerLaPublication(renvoi.pieces, racine, lieu);
    }
  };
  for (const [rang, variant] of ((c.variants ?? []) as Json[]).entries()) {
    if (!variant.pieces?.length) continue;
    juger(resoudreVueDuVariant(c, variant), `${ou} : variants[${rang}]`);
    jugerLaPublication(variant.pieces, structureDeLaVue(c, variant.view), `${ou} : variants[${rang}] (publié)`);
  }
}

/** Un chemin de perte vers une pièce ou un renvoi désigne un objet qui existe, et une telle perte rend la couverture partielle (les notices, sans chemin de pièce, la laissent complète). */
function lesPertesDesPiecesDesignentUnObjetReel(c: Contrat, ou: string): void {
  const diagnostics = ((c.meta as Json)?.diagnostics ?? []) as Json[];
  for (const diagnostic of diagnostics) {
    const m = /^(?:pieces\.([^.[\]]+)\.)?variants(?:\[(\d+)\]((?:\.pieces\[\d+\])*))?(?:\.|$)/.exec(diagnostic.contractPath ?? '');
    if (!m) continue;
    assert.equal((c.meta as Json).coverage?.portable, 'partial', `${ou} : une perte laisse la couverture complète`);
    const proprietaire = m[1] === undefined ? c : (c.pieces as Record<string, Json> | undefined)?.[m[1]];
    assert.ok(proprietaire, `${ou} : la perte vise pieces.${m[1]}, absente`);
    if (m[2] === undefined) continue;
    let cible: Json = proprietaire.variants?.[Number(m[2])];
    assert.ok(cible, `${ou} : ${diagnostic.contractPath} : ce variant n'existe pas`);
    for (const [, rang] of (m[3] ?? '').matchAll(/\.pieces\[(\d+)\]/g)) {
      cible = cible.pieces?.[Number(rang)];
      assert.ok(cible, `${ou} : ${diagnostic.contractPath} : ce renvoi n'existe pas`);
    }
  }
}

/** Les lois que seules les pièces internes ajoutent ; sans pièce, aucune ne s'applique. */
export function verifierLesLoisDesPieces(contrat: Contrat, ou: string): void {
  if (!/^15\./.test(String((contrat.meta as Json)?.contractVersion ?? ''))) return;
  lesRenvoisCouvrentLesSlotsDePiece(contrat, ou);
  chaqueRenvoiCiteSansRecopier(contrat, ou);
  laFeuilleDUnRenvoiSuitSaVue(contrat, ou);
  lesIdentifiantsDesRenvoisSEnchainent(contrat, ou);
  laBoiteDuSlotFaitAutorite(contrat, ou);
  lesPertesDesPiecesDesignentUnObjetReel(contrat, ou);
  assert.deepEqual(refusDesPieces(contrat), [], `${ou} : le kit refuse ce contrat 15.0`);
}

/** Tous les catalogues partagent par égalité stricte, ordre des clés ignoré, sur l'hôte et les pièces ensemble. */
export function verifierLaFactorisation(c: Contrat, ou: string): void {
  const contrat = c as Json;
  const noms = ['variantViews', ...Object.values(CATALOGUE), 'propertyBindingDefinitions', 'samples', 'textStyles', 'effectStyles'];
  const atteintes = new Map(noms.map(nom => [nom, new Set<string>()]));
  const atteindre = (nom: string, cle: unknown) => {
    if (cle === undefined) return;
    assert.equal(typeof cle, 'string', `${ou} : ${nom} attend une clé`);
    assert.ok(porte(contrat[nom], cle as string), `${ou} : ${nom}.${cle} ne se résout pas`);
    atteintes.get(nom)!.add(cle as string);
  };
  const porteur = (v: Json) => {
    atteindre('variantViews', v.view);
    atteindre('samples', v.sample);
    for (const b of v.bindings ?? []) atteindre('propertyBindingDefinitions', b.definition);
    for (const r of v.pieces ?? []) porteur(r);
  };
  for (const p of [contrat, ...Object.values<Json>(contrat.pieces ?? {})]) {
    atteindre('viewStructures', p.structure?.view);
    for (const v of p.variants ?? []) porteur(v);
  }
  for (const cle of atteintes.get('variantViews')!) {
    const vue = contrat.variantViews[cle];
    for (const [partie, catalogue] of Object.entries(CATALOGUE)) atteindre(catalogue, vue[partie]);
  }
  for (const [catalogue, styles] of [['viewTypographies', 'textStyles'], ['viewEffects', 'effectStyles']]) {
    for (const cle of atteintes.get(catalogue)!) for (const usage of contrat[catalogue][cle]) atteindre(styles, usage.style);
  }
  for (const nom of noms) {
    const precedents: [string, unknown][] = [];
    for (const [cle, valeur] of Object.entries(contrat[nom] ?? {})) {
      assert.ok(atteintes.get(nom)!.has(cle), `${ou} : ${nom}.${cle} inutilisé`);
      const doublon = precedents.find(([, v]) => egaux(v, valeur));
      assert.ok(!doublon, `${ou} : ${nom}.${cle} identique à ${doublon?.[0]}`);
      precedents.push([cle, valeur]);
    }
  }
  aucuneValeurNeutre(c, ou);
  for (const [cle, arbre] of Object.entries<Json>(contrat.viewStructures ?? {})) {
    const visiter = (slot: Json) => {
      for (const [champ, defaut] of [['columnSpan', 1], ['rowSpan', 1], ['rotation', '0deg'], ['wrap', false], ['optional', false], ['flexGrow', 0]] as const) {
        assert.notEqual(slot[champ], defaut, `${ou} : viewStructures.${cle}.${champ} répète son défaut`);
      }
      for (const enfant of slot.children ?? []) visiter(enfant);
    };
    visiter(arbre);
  }
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export function verifierLesLois(contrat: Contrat, ou: string): void {
  laTroncatureCiteSonNombreDeLignes(contrat, ou);
  lesRenvoisSeResolvent(contrat, ou);
  lesCataloguesSontNetsEtAtteints(contrat, ou);
  lesSlotsDUnMemeParentSontUniques(contrat, ou);
  lesAdressesDesignentUnCalqueReel(contrat, ou);
  aucuneValeurNeutre(contrat, ou);
  chaqueCouleurSaitCommentSePeindre(contrat, ou);
  laPlaceNAppartientQuAuxCalquesHorsDuFlux(contrat, ou);
  composesEstLUnionMaximale(contrat, ou);
  aucunDiagnosticNePorteDeNodeFigma(contrat, ou);
  verifierLesLoisDesPieces(contrat, ou);
}

/**
 * L'artefact change de forme, jamais de contenu.
 *
 * Deux clauses. Une entrée par ligne sur deux niveaux, sans seuil : la forme du
 * fichier ne doit jamais dépendre du nombre de variants, sans quoi un variant
 * ajouté reformaterait tout le reste. Et le texte se relit : une virgule
 * oubliée produirait un fichier que personne ne relit avant qu'un consommateur
 * ne s'y casse les dents.
 */
export function verifierLaSerialisation(texte: string, ou: string): void {
  const profondeurs = texte.split('\n').map((ligne) => (ligne.match(/^ +/)?.[0].length ?? 0) / 2);
  assert.ok(
    Math.max(...profondeurs) <= 2,
    `${ou} : une ligne est indentée au-delà du second niveau`,
  );
  // Réécrire ce qu'on vient de relire doit rendre le même texte : c'est
  // l'aller-retour complet, sur une valeur que le moteur a vraiment produite.
  assert.equal(
    serializeJson(JSON.parse(texte)),
    texte,
    `${ou} : l'écriture n'est pas un aller-retour`,
  );
}

/** Le schéma commité, compilé une fois pour tous les appels. */
const validerLeSchema = new Ajv({ allErrors: true, strict: false }).compile(
  JSON.parse(readFileSync(CHEMIN_DU_SCHEMA, 'utf8')) as Record<string, unknown>,
);

/**
 * Le schéma publié accepte-t-il ce que le moteur vient d'écrire ?
 *
 * La question ne se pose qu'ici. Le schéma est dérivé de `types.ts`, donc il
 * suit la forme déclarée ; rien ne garantit que le moteur écrive ce que ses
 * types annoncent : un champ requis qu'une élision retire passe le compilateur
 * et casse le consommateur.
 */
export function verifierLeSchema(contrat: Contrat, ou: string): void {
  assert.ok(
    validerLeSchema(contrat),
    `${ou} : le contrat ne valide pas le schéma publié — ${JSON.stringify(validerLeSchema.errors?.slice(0, 3))}`,
  );
  // Ce qui suit demande un contrat valide : sur un objet déjà invalide pour une
  // autre raison, un refus ne prouverait rien. D'où leur place ici, et non dans
  // `schema.test.ts` qui n'a aucun contrat sous la main.

  // Les objets à forme fixe sont fermés. La garantie ne vaut que là : `props`,
  // `icons` ou `variantViews` sont des dictionnaires dont les clés sont
  // inventées par le composant, et restent libres.
  assert.equal(
    validerLeSchema({ ...contrat, champInvente: true }),
    false,
    `${ou} : le schéma accepte un champ de premier niveau qu'il ne déclare pas`,
  );
  assert.equal(
    validerLeSchema({ ...contrat, meta: { ...(contrat.meta as object), champInvente: true } }),
    false,
    `${ou} : le schéma accepte un champ de meta qu'il ne déclare pas`,
  );

  // Sans le `const` posé par build-schema.ts, `contractVersion` serait une
  // chaîne libre : le schéma accepterait une version antérieure dont la forme
  // colle encore.
  assert.equal(
    validerLeSchema({
      ...contrat,
      meta: { ...(contrat.meta as object), contractVersion: '0.1' },
    }),
    false,
    `${ou} : le schéma accepte un contrat qui se déclare dans une autre version`,
  );
}

/**
 * Le lecteur du kit accepte-t-il ce que le moteur vient d'écrire ?
 *
 * Question différente de celle du schéma, et c'est pourquoi les deux se posent.
 * Le schéma est dérivé de `types.ts` : il décrit une forme, et ne sait rien des
 * renvois internes ni de la cohérence entre deux champs. `champsInvalidesDuContrat`
 * est l'autre autorité : celle que le consommateur exécute vraiment avant de
 * rendre un composant. Un contrat qui valide le schéma et que ce lecteur refuse
 * est un contrat que le moteur publie et que personne ne peut lire.
 *
 * Ce que cette vérification ne fait pas : le graphe. `validerGrapheDesContrats`
 * répond sur un ensemble de contrats co-localisés : « cette dépendance a-t-elle
 * un contrat voisin ? » :, et le moteur en fabrique un seul par scénario. Le
 * lancer ici accuserait chaque contrat composé de dépendances manquantes, ce qui
 * ne dit rien du moteur. Cette question-là se pose chez le consommateur, sur un
 * dossier réel.
 *
 * ⚠ Garde-fou, écrit ici parce que c'est ici qu'il se joue. Quand le moteur
 * produit une forme que ce lecteur refuse, la correction la plus rapide est
 * d'assouplir le lecteur, et c'est presque toujours la mauvaise. Un
 * assouplissement qui accompagne un changement de moteur exige un test de refus
 * sur l'ancienne forme, sans quoi le contrôle disparaît sans que rien ne rougisse.
 *
 * *Portée réelle, mesurée et non supposée.* Ce lecteur contrôle la forme des
 * références de token (`variants[].tokens`, les strokes, les bornes de taille)
 * ce que le schéma ne peut pas : il les type `Record<string, string>`. Mais un
 * seul des scénarios de `exportComponent.test.ts` fabrique un variant portant un
 * token ; les autres n'ont aucune référence à contrôler. Le filet est posé au
 * bon endroit, pas encore alimenté : un scénario qui lie des variables profite
 * du contrôle sans rien ajouter, et c'est la raison pour laquelle la
 * vérification vit sur le chemin d'appel plutôt que dans un test à part.
 */
export function verifierLeLecteur(contrat: Contrat, ou: string): void {
  const version = (contrat.meta as { contractVersion?: unknown } | undefined)?.contractVersion;
  assert.equal(
    verdictDeVersion(version),
    'ok',
    `${ou} : le kit ne lit pas la version « ${String(version)} » que le moteur écrit`,
  );
  assert.deepEqual(
    champsInvalidesDuContrat(contrat),
    [],
    `${ou} : le lecteur du kit refuse des champs de ce contrat`,
  );
}
