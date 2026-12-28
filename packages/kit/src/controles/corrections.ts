/** Propositions fondées sur une règle écrite et des faits relus. */
import { REGISTRE_PROPRIETES_COMPOSANT, type Collection } from '../referentiel/architecture.js';
import { hexaDeFigma } from '../emplois/couleur.js';
import { estLAxeDEtats, formeReconnue } from '../referentiel/reconnaissance.js';
import { modeDuThemeReconnu } from '../referentiel/theme.js';
import { collectionParCle, variableDuCatalogue, variableRetireeDeLibrary, type CatalogueDeReference, type VariableDuCatalogue } from './catalogue.js';
import { candidatDeLongueur, candidatDeLongueurParEtapes, classerLesCandidatsParEtapes, EGALITE_EN_PIXELS, type CandidatDeLongueur } from './candidatsDeLongueur.js';
import { liaisonsDePeintureDUneLibraryAbsente, longueurDuLayer, verdictDeLaValeur } from './ancienneLibrary.js';
import type { Constat, Correction } from './constat.js';
import { axesDuReleve, axesDuReleveParEtapes, candidatsLibresParEtapes, estLaFamilleCouleur, estUnePieceInterne, etatReconnu, memeValeurDAxe, rangDuSegmentDAxe, roleDuToken, segmentDAxe, segmentEcritPourLaValeur, tokenVautPourLeLayer, tokensDuComposant, tokensDuComposantParEtapes, type AxeDuComposant, type TokenDuComposant } from './nommage.js';
import { scopeAdmetLeChamp } from './portees.js';
import { convientALaVariante, estUneProprieteDePiece, nomLibrePourLaVariante, proprieteDuTokenLibre, proprietesDesValeursLibres, segmentDeValeurLibre, varianteSansTokenLibre, variantDuCalque } from './nommage.js';
import { liaisonsDuReleve, rolesAdmisDuLayer } from './mapping.js';
import { combinaisonDesModesParDefaut, combinaisonDuLayer, couleurDeLiaison, type NiveauWcag } from './accessibilite.js';
import { gardeLeDessin, memeCouleur } from './gardeDuDessin.js';
import { contexteEtabli, type ContexteDHote } from './contexteDHote.js';
import type { CouleurDePieceJugee } from './couleursDesPieces.js';
import { champSansEffet, epaisseurSeVoit, familleDeChampSansEffet, lecturesDesPeintures } from './liaisonsSansEffet.js';
import { couleurARelire, lectureManquee, peintureVisible, variantsDuReleve, type LayerLu, type LiaisonLue, type PeintureLue, type ReleveDeComposant, type VariantLu } from './releve.js';

/**
 * Enrichit les constats avec une correction exacte ou une question non tranchée. C15 et C17 cèdent la place à C22 et C24, qui
 * portent les mêmes faits et la proposition : un même écart ne se compte qu'une fois. Une liaison qui se trompe sur plusieurs segments
 * (palette et état, palette et rôle) reçoit une seule carte, qui vise le token corrigeant tous les segments (Q-F3-12) ; un C21 ou un C59 sur la
 * même liaison se taisent quand cette carte propose le token (Q-F3-16).
 */
export function proposerLesCorrections(releve: ReleveDeComposant, catalogue: CatalogueDeReference, constats: readonly Constat[], pieceSeule?: ContexteDUnePieceSeule, niveau: NiveauWcag = 'AA'): Constat[] {
  const calcul = proposerLesCorrectionsParEtapes(releve, catalogue, constats, pieceSeule, niveau);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

/**
 * Ce que C25 lit d'une pièce interne analysée seule (P41, E-3) : le contexte d'hôte et les verdicts que l'analyse de l'hôte rend pour ses
 * variantes. Sans ce paramètre, C25 juge une pièce comme tout composant ; avec lui, une peinture libre de la pièce est celle que l'hôte
 * affiche : sans hôte établi ou sans verdicts, C25 se tait, et un verdict `apercu` (chaque occurrence repeint la peinture) n'a aucun constat.
 */
export interface ContexteDUnePieceSeule {
  readonly hote?: ContexteDHote;
  readonly couleurs?: readonly CouleurDePieceJugee[];
}

/** La voie coopérative reprend exactement le calcul de la voie synchrone : une étape par entrée d'index et par constat enrichi. */
export function* proposerLesCorrectionsParEtapes(releve: ReleveDeComposant, catalogue: CatalogueDeReference, constats: readonly Constat[], pieceSeule?: ContexteDUnePieceSeule, niveau: NiveauWcag = 'AA'): Generator<void, Constat[]> {
  const index = yield* indexerLeReleve(releve, catalogue, niveau);
  const nouveaux: Constat[] = [];
  for (const constat of constats) {
    if (constat.code === 'C15') nouveaux.push(constatDerive(constat, 'C22'));
    if (constat.code === 'C17') nouveaux.push(constatDerive(constat, 'C24'));
    yield;
  }
  const gardes = constats.filter((constat) => constat.code !== 'C15' && constat.code !== 'C17');
  nouveaux.push(...(yield* constatsManquantsParEtapes(releve, constats, pieceSeule, index.libre)), ...(yield* constatsDeValeursEnDurParEtapes(releve, index.libre)));
  const enrichis: Constat[] = [];
  // C80 et C86 sans remplaçant utilisable : le token du composant remplace la variable liée.
  const horsDuComposant = gardes.filter((constat) => (!index.libre || constat.code !== 'C86') && estUneLiaisonAReprendreParLeComposant(constat));
  const aEnrichir = [...gardes.filter((entree) => entree.code === 'C16'), ...nouveaux, ...horsDuComposant];
  const compagnons = ecartsDeLaMemeLiaison(aEnrichir);
  const fusions = new Map<Constat, Pick<Constat, 'correction' | 'question' | 'faits'>>();
  const absorbes = new Set<Constat>();
  for (const [chef, autres] of compagnons) {
    const ensemble = yield* corrigerEnsemble(chef, autres, releve, index);
    if (!ensemble) continue;
    fusions.set(chef, ensemble);
    for (const autre of autres) absorbes.add(autre);
  }
  for (const constat of aEnrichir) {
    if (absorbes.has(constat)) continue;
    const ensemble = fusions.get(constat);
    if (ensemble) {
      enrichis.push({ ...constat, ...ensemble });
      yield;
      continue;
    }
    const proposition = constat.code === 'C16'
      ? yield* corrigerAxe(constat, releve, catalogue, index)
      : constat.code === 'C22'
        ? yield* corrigerAxe(constat, releve, catalogue, index)
        : constat.code === 'C24'
          ? corrigerRole(constat, releve, catalogue, index)
          : constat.code === 'C25'
            ? yield* corrigerLiaisonManquante(constat, releve, catalogue, index)
            : constat.code === 'C80' || constat.code === 'C86'
              ? yield* corrigerParUnTokenDuComposant(constat, catalogue, index)
              : yield* corrigerValeurEnDur(constat, releve, catalogue, index);
    enrichis.push(proposition ? { ...constat, ...proposition } : constat);
    yield;
  }
  const tailles = yield* constatsDeTailleSelonLeMode(index, catalogue);
  const corriges = new Set(enrichis.filter((constat) => constat.correction && LIAISON_A_SEGMENTS.includes(constat.code)).map(cleSansIndice));
  const regroupes = index.libre ? yield* regrouperLesMotsDeVariantes(releve, enrichis, index) : enrichis;
  return [...gardes.filter((constat) => constat.code !== 'C16' && !horsDuComposant.includes(constat) && !(CONSTATS_QUI_CEDENT.includes(constat.code) && corriges.has(cleSansIndice(constat)))), ...regroupes, ...tailles];
}

/** Une valeur sans token propre peut reprendre un seul mot, seulement si toutes ses liaisons le confirment. */
function* regrouperLesMotsDeVariantes(releve: ReleveDeComposant, constats: readonly Constat[], index: IndexDeCorrection): Generator<void, Constat[]> {
  const tokens = yield* index.tokens();
  const parCle = new Map(tokens.map((token) => [token.variable.cle, token]));
  const proprietes = proprietesDesValeursLibres(releve);
  const groupes = new Map<string, Constat[]>();
  for (const constat of constats) {
    yield;
    if (constat.code !== 'C22' || constat.correction || typeof constat.faits.rangLibre !== 'number') continue;
    const cle = JSON.stringify([constat.faits.axe, constat.faits.valeur]);
    const groupe = groupes.get(cle) ?? [];
    groupe.push(constat); groupes.set(cle, groupe);
  }
  const remplacements = new Map<Constat, Constat>();
  const absorbes = new Set<Constat>();
  const liaisons = liaisonsDuReleve(releve);
  for (const groupe of groupes.values()) {
    const premier = groupe[0];
    const propriete = String(premier.faits.axe);
    const valeur = String(premier.faits.valeur);
    const rang = Number(premier.faits.rangLibre);
    const modele = tokens.find((token) => token.variable.nom === premier.faits.token);
    const mot = modele?.segments[rang];
    if (!modele || !mot || !proprietes.find((p) => p.nom === propriete)?.valeurs.some((v) => v !== valeur && segmentDeValeurLibre(mot, propriete, v, modele.motsLibres))) continue;
    let compatible = true;
    for (const constat of groupe) {
      yield;
      const token = tokens.find((t) => t.variable.nom === constat.faits.token);
      if (constat.faits.rangLibre !== rang || token?.segments[rang] !== mot) compatible = false;
    }
    for (const token of tokens) {
      yield;
      if (token.segments[rang] !== undefined && segmentDeValeurLibre(token.segments[rang], propriete, valeur, modele.motsLibres)) compatible = false;
    }
    for (const { variant, layer, liaison } of liaisons) {
      yield;
      const token = parCle.get(liaison.variable.cle);
      if (index.vue(variant, layer).valeurs[propriete] !== valeur || token?.segments[rang] === undefined) continue;
      if (token.segments[rang] !== mot) compatible = false;
    }
    if (!compatible) continue;
    const id = `C22:mot:${propriete}:${valeur}`;
    remplacements.set(premier, {
      id, code: 'C22', type: 'corriger', famille: premier.famille,
      variants: [...new Set(groupe.flatMap((c) => c.variants))], layers: [...new Set(groupe.flatMap((c) => c.layers))],
      faits: { motif: 'mot-de-variante', axe: propriete, valeur, mot },
      question: { id, candidats: [
        { cle: `${propriete}\u0000${valeur}`, nom: `${propriete} = ${valeur} prend le mot ${mot}`, recommande: true },
        { cle: '', nom: 'Aucun' },
      ] },
    });
    for (const constat of groupe.slice(1)) absorbes.add(constat);
  }
  return constats.filter((constat) => !absorbes.has(constat)).map((constat) => remplacements.get(constat) ?? constat);
}

/** Les constats d'une liaison qui cèdent à la carte d'un segment faux : l'écart à la majorité (C21) et le texte de surface sans fond (C59). */
const CONSTATS_QUI_CEDENT: readonly string[] = ['C21', 'C59'];

/** Les constats qui jugent les segments du nom du token lié, dans l'ordre du nom : axes (C22), état (C16), rôle (C24). */
const LIAISON_A_SEGMENTS: readonly string[] = ['C22', 'C16', 'C24'];

/** La liaison que le constat vise : variant, layer, surcharge, champ, indice ou plage, et nom du token. */
function cleDeLiaison(constat: Constat): string {
  const f = constat.faits;
  return [cleSansIndice(constat), f.indice ?? '', f.plageDebut ?? '', f.plageFin ?? ''].join('|');
}

/** La clé que C21 et C59 partagent avec les autres constats : ils ne portent ni indice ni plage, et nomment le token par `nom` ou `variable` au lieu de `token`. */
function cleSansIndice(constat: Constat): string {
  const f = constat.faits;
  return [constat.variants[0], constat.layers[0], f.surcharge ?? '', f.champ, f.token ?? f.nom ?? f.variable].join('|');
}

/** Le segment du nom du token que le constat juge : le rôle pour C24, sinon l'axe. */
function segmentJuge(constat: Constat): string { return constat.code === 'C24' ? 'role' : String(constat.faits.axe); }

/**
 * Pour le constat de chaque liaison à plusieurs segments faux qui précède les autres dans le nom du token, ces autres constats. Le nom
 * place les axes (C22) avant l'état (C16), et l'état avant le rôle (C24) ; la carte reprend le code du premier.
 */
function ecartsDeLaMemeLiaison(constats: readonly Constat[]): Map<Constat, Constat[]> {
  const groupes = new Map<string, Constat[]>();
  for (const constat of constats) {
    if (!LIAISON_A_SEGMENTS.includes(constat.code)) continue;
    const cle = cleDeLiaison(constat);
    const groupe = groupes.get(cle);
    // Deux constats du même segment (le même axe, ou le rôle) ne corrigent pas deux segments : ils gardent chacun leur carte.
    if (groupe) { if (!groupe.some((autre) => segmentJuge(autre) === segmentJuge(constat))) groupe.push(constat); }
    else groupes.set(cle, [constat]);
  }
  const resultat = new Map<Constat, Constat[]>();
  const rang = (constat: Constat): number => LIAISON_A_SEGMENTS.indexOf(constat.code);
  for (const groupe of groupes.values()) {
    if (groupe.length < 2) continue;
    const ordonne = [...groupe].sort((a, b) => rang(a) - rang(b));
    resultat.set(ordonne[0], ordonne.slice(1));
  }
  return resultat;
}

/**
 * Une seule carte pour une liaison dont plusieurs segments sont faux : le nom visé remplace chaque segment par la valeur du variant ou
 * par le rôle attendu. Un seul token présent donne la correction, sinon une question. `autresEcarts` nomme les segments que les autres
 * constats auraient corrigés. Rend `undefined` quand un des constats ne se relit pas : chacun garde alors sa carte.
 */
function* corrigerEnsemble(constat: Constat, autres: readonly Constat[], releve: ReleveDeComposant, index: IndexDeCorrection): Generator<void, Pick<Constat, 'correction' | 'question' | 'faits'> | undefined> {
  const nomToken = chaine(constat.faits.token);
  const variant = variantDuConstat(constat, index);
  const layer = layerDuConstat(constat, index);
  const liaison = layer && nomToken ? liaisonDuConstat(constat, layer, nomToken) : undefined;
  const tokens = yield* index.tokens();
  const token = tokens.find((entree) => entree.variable.nom === nomToken);
  if (!nomToken || !variant || !layer || !liaison || !token) return undefined;
  const segments = nomToken.split('/');
  const axes = index.axes();
  const noms: string[] = [];
  let versHover = false;
  for (const ecart of [constat, ...autres]) {
    if (ecart.code === 'C24') {
      const role = chaine(ecart.faits.attendu);
      if (!role) return undefined;
      segments[segments.length - 1] = role;
      noms.push(`rôle ${role}`);
      continue;
    }
    const nomAxe = chaine(ecart.faits.axe);
    const axe = Object.entries(axes).find(([, propriete]) => formeReconnue(propriete.nom) === formeReconnue(nomAxe ?? '')) as [AxeDuComposant, NonNullable<ReturnType<typeof axesDuReleve>[AxeDuComposant]>] | undefined;
    const valeur = axe && variant.valeurs[axe[1].nom];
    const segmentActuel = axe && segmentDAxe(token, axe[0], axes);
    const rang = axe ? rangDuSegmentDAxe(token, axe[0], axes) : -1;
    if (!axe || !valeur || !segmentActuel || rang < 0 || rang >= segments.length) return undefined;
    // Un token lu librement prend l'écriture qu'un token frère donne à la valeur (`nomLibrePourLaVariante`), comme sa carte seule.
    if (token.valeursLibres !== undefined && varianteSansTokenLibre(variant, token.motsLibres)) return undefined;
    segments[rang] = token.valeursLibres !== undefined ? nomLibrePourLaVariante(token, variant, tokens, axe[1].nom).split('/')[rang] : segmentEcritPourLaValeur(tokens, rang, axe[0], valeur);
    noms.push(`${axe[1].nom}=${valeur}`);
    if (axe[0] === 'etat' && etatReconnu(valeur) === 'hover' && etatReconnu(segmentActuel) === 'default') versHover = true;
  }
  const candidats = presentesDeLaCollection(index, segments.join('/'), liaison);
  const faits = { ...constat.faits, autresEcarts: noms.slice(1).join(', '), ...(index.libre && constat.code === 'C22' && candidats.length === 0 ? { attendu: segments.join('/') } : {}) };
  if (versHover) return { faits, question: { id: constat.id, candidats: candidats.map(({ cle, nom }) => ({ cle, nom })), indice: indiceHover(releve, index, layer, variant.id) } };
  if (candidats.length !== 1) return { faits, ...question(constat, candidats) };
  return { faits, correction: correctionDeLiaison(constat, layer, liaison, candidats[0], `Le token reprend ${noms.join(' et ')} du variant.`, variant.valeurs) };
}

function constatDerive(source: Constat, code: 'C22' | 'C24'): Constat {
  return { ...source, id: `${code}:${source.id}`, code, correction: undefined, question: undefined };
}

/**
 * Ce que les corrections relisent à chaque constat, construit une fois par appel : les layers et variants par identifiant,
 * les variables du catalogue par nom, et les résultats de `axesDuReleve` et `tokensDuComposant`, qui ne dépendent que du
 * relevé et du catalogue. Le relevé et le catalogue ne changent pas pendant l'appel.
 */
interface IndexDeCorrection {
  readonly libre: boolean;
  /** Le niveau d'accessibilité de l'analyse : une proposition de couleur ne descend jamais sous lui (`gardeLeDessin`). */
  readonly niveau: NiveauWcag;
  readonly layers: ReadonlyMap<string, readonly LayerLu[]>;
  readonly variants: ReadonlyMap<string, { variant: VariantLu; rang: number }>;
  readonly variablesParNom: ReadonlyMap<string, readonly VariableDuCatalogue[]>;
  /** La variable du catalogue que la liaison lie, avec la clé de sa collection : `liaison.variable.collection` porte un nom, jamais une clé (D24). */
  variableLiee(liaison: LiaisonLue): VariableDuCatalogue | undefined;
  /** Les valeurs que le layer donne aux propriétés qu'un nom de token lit : celles du variant, et celles de l'instance de la pièce qu'il pose (`variantDuCalque`). */
  vue(variant: VariantLu, layer: LayerLu): { readonly valeurs: Readonly<Record<string, string>> };
  axes(): ReturnType<typeof axesDuReleve>;
  axesParEtapes(): Generator<void, ReturnType<typeof axesDuReleve>>;
  tokens(): Generator<void, ReturnType<typeof tokensDuComposant>>;
  /** Les candidats de C25 par variant, rôles admis et forme du nom du layer : deux layers qui partagent ces trois valeurs partagent leurs candidats. */
  readonly candidatsDeCouleur: Map<string, VariableDuCatalogue[]>;
  /** Le catalogue permet de conclure qu'aucun token de `components` ne manque à la recherche de C29. */
  tokensDeTailleLus(): boolean;
}

function* indexerLeReleve(releve: ReleveDeComposant, catalogue: CatalogueDeReference, niveau: NiveauWcag): Generator<void, IndexDeCorrection> {
  const libre = catalogue.architecture === 'libre';
  const layers = new Map<string, LayerLu[]>();
  const variants = new Map<string, { variant: VariantLu; rang: number }>();
  for (const [rang, variant] of variantsDuReleve(releve).entries()) {
    if (!variants.has(variant.id)) variants.set(variant.id, { variant, rang });
    for (const layer of variant.layers) {
      const memes = layers.get(layer.id);
      if (memes) memes.push(layer);
      else layers.set(layer.id, [layer]);
      yield;
    }
    yield;
  }
  const variablesParNom = new Map<string, VariableDuCatalogue[]>();
  for (const variable of catalogue.variables) {
    const memes = variablesParNom.get(variable.nom);
    if (memes) memes.push(variable);
    else variablesParNom.set(variable.nom, [variable]);
    yield;
  }
  let axes: ReturnType<typeof axesDuReleve> | undefined;
  let lus: boolean | undefined;
  return {
    libre, niveau, layers, variants, variablesParNom, candidatsDeCouleur: new Map(),
    variableLiee: (liaison) => {
      const variable = variableDuCatalogue(catalogue, liaison.variable.cle);
      return variable === 'absente' ? undefined : variable;
    },
    vue: (variant, layer) => variantDuCalque(releve, variant, layer),
    axes: () => (axes ??= axesDuReleve(releve, catalogue)),
    axesParEtapes: () => axesDuReleveParEtapes(releve, catalogue),
    tokens: function* () {
      const tokens = yield* tokensDuComposantParEtapes(releve, catalogue);
      return tokens.filter(({ variable }) => !variableRetireeDeLibrary(catalogue.librariesActives, variable));
    },
    tokensDeTailleLus: () => (lus ??= libre || collectionDesComposantsLue(catalogue)),
  };
}

/** Les variables de ce nom et du type de la variable que la liaison lie, dans sa collection, présentes ou non chargées, dans l'ordre du catalogue. */
function presentesDeLaCollection(index: IndexDeCorrection, nom: string, liaison: LiaisonLue): VariableDuCatalogue[] {
  const liee = index.variableLiee(liaison);
  if (liee === undefined) return [];
  // Une variable non chargée existe : la correction la relie par sa clé, sans lire ses valeurs (le token de Success qu'aucun layer ne lie encore).
  return (index.variablesParNom.get(nom) ?? []).filter((variable) => variable.collection === liee.collection && variable.type === liee.type && (variable.etat === 'presente' || variable.etat === 'non-chargee'));
}

/**
 * C25 juge toute peinture unie visible d'un layer qu'aucune liaison ne lie, quel que soit son type, y compris sur un layer masqué ou
 * sous un ancêtre masqué (Q-F3-1) : le constat dit alors que le layer est masqué. Il saute le fond d'une instance imbriquée, dont la
 * peinture vient de son composant principal (Q-F3-2), la peinture d'opacité nulle et le champ dont la lecture a échoué (N-12).
 *
 * Une peinture libre qu'un C87 `en-dur` vise déjà (même variante, calque, champ et indice) n'a pas de second constat : C87 dit la
 * couleur que l'hôte laisse voir. La plage d'un texte uniforme, dont la peinture est celle du calque, suit la même règle ; une plage qui
 * diffère du calque garde son C25. Avec `pieceSeule`, voir `ContexteDUnePieceSeule`.
 */
function* constatsManquantsParEtapes(releve: ReleveDeComposant, constats: readonly Constat[], pieceSeule: ContexteDUnePieceSeule | undefined, libre = false): Generator<void, Constat[]> {
  const resultat: Constat[] = [];
  const jugeParLHote = pieceSeule !== undefined && estUnePieceInterne(releve);
  if (jugeParLHote && (!contexteEtabli(pieceSeule?.hote) || pieceSeule?.couleurs === undefined)) return resultat;
  const verdicts = jugeParLHote ? pieceSeule?.couleurs ?? [] : [];
  const dejaDitsParC87 = new Set(constats.filter((constat) => constat.code === 'C87' && constat.faits.origine === 'en-dur').map(({ id }) => id));
  for (const variant of releve.variants) {
    const masques = masquesDuVariant(variant);
    for (const { layer, occurrence, plage: plageInterne } of calquesDeCouleur(variant, libre)) {
      yield;
      const peintures = yield* peinturesSansLiaison(releve, layer);
      for (const { peinture, plage: plagePropre } of peintures) {
        const plage = plageInterne ?? plagePropre;
        if (!occurrence && !champJuge(layer, peinture.champ, libre)) continue;
        // Une plage dont la peinture est celle du calque entier (texte uniforme) est cette peinture : C87 et le verdict de l'hôte la couvrent.
        // Une plage qui diffère du calque (texte mixte) n'a pas de verdict, et garde son C25.
        const couverte = !plage || layer.peintures.some((entiere) => entiere.champ === peinture.champ && entiere.indice === peinture.indice && memePeinture(entiere, peinture));
        if (couverte && dejaDitsParC87.has(`C87:${variant.id}:${layer.id}:${peinture.champ}:${peinture.indice}`)) continue;
        if (couverte && verdicts.some((couleur) => couleur.enDur && couleur.verdict === 'apercu' && couleur.variant === variant.id
          && couleur.champ === peinture.champ && couleur.indice === peinture.indice && couleur.noeuds.includes(layer.id))) continue;
        // La première peinture d'une plage garde un identifiant sans indice, sous lequel les réponses du designer sont déjà rangées.
        const lieu = plage ? `p${plage.debut}-${plage.fin}${peinture.indice > 0 ? `:${peinture.indice}` : ''}` : String(peinture.indice);
        resultat.push({
          id: `C25:${variant.id}:${layer.id}:${peinture.champ}:${lieu}`, code: 'C25', type: 'corriger', famille: 'liaisons',
          variants: [variant.id], layers: [layer.id],
          faits: {
            calque: layer.nom, champ: peinture.champ, ...(occurrence ? { occurrence } : {}), ...(peinture.couleur === undefined ? {} : { valeur: hexaDeFigma(peinture.couleur, { alpha: true }) }),
            ...(plage ? { plageDebut: plage.debut, plageFin: plage.fin, ...(occurrence || peinture.indice > 0 ? { indice: peinture.indice } : {}) } : { indice: peinture.indice }),
            ...faitsDeMasquage(masquageDe(variant, masques, layer, occurrence)),
          },
        });
      }
    }
  }
  return resultat;
}

/** Comment un layer est masqué : par lui-même, ou par l'ancêtre le plus proche qui l'est. Absent : le layer se voit. */
type Masquage = { readonly par: 'layer' } | { readonly par: 'ancetre'; readonly ancetre: string };

/** Sans liste lue, aucun champ d'une instance imbriquée ne se prouve surchargé. */
function champJuge(layer: LayerLu, champ: string, libre: boolean): boolean {
  return layer.type !== 'INSTANCE' || layer.parent === null || (libre && layer.champsSurcharges?.includes(champ) === true);
}

/** Les peintures internes réutilisent les règles du calque hôte avec leur type et le mode de l'instance. */
function* calquesDeCouleur(variant: VariantLu, libre: boolean): Generator<{ layer: LayerLu; occurrence?: string; plage?: { debut: number; fin: number } }> {
  for (const instance of variant.layers) {
    yield { layer: instance };
    if (!libre || instance.type !== 'INSTANCE' || instance.parent === null) continue;
    for (const emplacement of instance.peinturesDInstance ?? []) {
      const { calque, posee, inchangee, plage } = emplacement;
      if (calque.id === instance.id || inchangee || posee.liaison !== null || !posee.peinture.couleur) continue;
      yield { occurrence: instance.id, plage, layer: {
        id: calque.id, nom: calque.nom, type: calque.type, parent: instance.id,
        visible: instance.visible, opacite: instance.opacite, dimensions: instance.dimensions,
        peintures: [posee.peinture], liaisons: [], valeursEnDur: [], modesExplicites: instance.modesExplicites,
      } };
    }
  }
}

/** Les tailles internes gardent le dessin du calque et héritent du mode de l'instance. */
function* calquesDeTaille(variant: VariantLu, libre: boolean): Generator<{ layer: LayerLu; occurrence?: string }> {
  for (const instance of variant.layers) {
    yield { layer: instance };
    if (!libre || instance.type !== 'INSTANCE' || instance.parent === null) continue;
    for (const { calque, champ, valeur } of instance.taillesDInstance ?? []) {
      yield { occurrence: instance.id, layer: {
        ...calque, parent: instance.id, visible: instance.visible, opacite: instance.opacite,
        dimensions: instance.dimensions, modesExplicites: instance.modesExplicites,
        liaisons: [], valeursEnDur: [{ champ, valeur }],
      } };
    }
  }
}

/** Le masquage de chaque layer masqué du variant. Un parent absent du variant ne masque pas ; un cycle de `parent` s'arrête au premier layer revu. */
function masquesDuVariant(variant: VariantLu): Map<string, Masquage> {
  const parId = new Map(variant.layers.map((layer) => [layer.id, layer]));
  const masques = new Map<string, Masquage>();
  for (const layer of variant.layers) {
    if (!layer.visible) { masques.set(layer.id, { par: 'layer' }); continue; }
    const vus = new Set([layer.id]);
    let parent = layer.parent === null ? undefined : parId.get(layer.parent);
    while (parent && !vus.has(parent.id)) {
      if (!parent.visible) { masques.set(layer.id, { par: 'ancetre', ancetre: parent.nom }); break; }
      vus.add(parent.id);
      parent = parent.parent === null ? undefined : parId.get(parent.parent);
    }
  }
  return masques;
}

/** Un calque lu dans une instance suit le masquage de cette instance, qui est alors son ancêtre masqué. */
function masquageDe(variant: VariantLu, masques: ReadonlyMap<string, Masquage>, layer: LayerLu, occurrence: string | undefined): Masquage | undefined {
  if (occurrence === undefined) return masques.get(layer.id);
  const masquage = masques.get(occurrence);
  if (masquage?.par !== 'layer') return masquage;
  return { par: 'ancetre', ancetre: variant.layers.find(({ id }) => id === occurrence)!.nom };
}

/** Les faits qui disent au designer que le layer est masqué (Q-F3-1) : `masque` vaut `layer` ou `ancetre`, et `ancetre` nomme alors le parent masqué. */
function faitsDeMasquage(masquage: Masquage | undefined): Record<string, string> {
  if (!masquage) return {};
  return masquage.par === 'layer' ? { masque: 'layer' } : { masque: 'ancetre', ancetre: masquage.ancetre };
}

/** Deux peintures de même type, opacité et couleur : la plage d'un texte uniforme porte la peinture du calque. */
const memePeinture = (gauche: PeintureLue, droite: PeintureLue): boolean =>
  gauche.type === droite.type && gauche.opacite === droite.opacite
  && gauche.couleur?.r === droite.couleur?.r && gauche.couleur?.g === droite.couleur?.g && gauche.couleur?.b === droite.couleur?.b && gauche.couleur?.a === droite.couleur?.a;

interface PeintureASuivre { peinture: PeintureLue; plage?: { debut: number; fin: number } }

/** Cède toutes les 256 peintures et liaisons parcourues ; une liaison de surcharge ne lie pas la peinture du layer. */
function* peinturesSansLiaison(releve: ReleveDeComposant, layer: LayerLu): Generator<void, PeintureASuivre[]> {
  const trouvees: PeintureASuivre[] = [];
  let parcourues = 0;
  const jugee = (peinture: PeintureLue): boolean => peinture.type === 'SOLID' && peintureVisible(peinture) && !lectureManquee(releve, layer.id, peinture.champ);
  const liee = function* (peinture: PeintureLue, plage?: { debut: number; fin: number }): Generator<void, boolean> {
    for (const liaison of layer.liaisons) {
      parcourues += 1;
      if (parcourues % 256 === 0) yield;
      if (liaison.surcharge || liaison.champ !== peinture.champ) continue;
      if (plage ? liaison.plage?.debut === plage.debut && liaison.plage.fin === plage.fin && (liaison.indice ?? 0) === peinture.indice : liaison.indice === peinture.indice) return true;
    }
    return false;
  };
  for (const peinture of layer.peintures) {
    parcourues += 1;
    if (parcourues % 256 === 0) yield;
    if (jugee(peinture) && !(yield* liee(peinture))) trouvees.push({ peinture });
  }
  for (const plage of layer.texte?.plages ?? []) {
    for (const peinture of plage.peintures) {
      parcourues += 1;
      if (parcourues % 256 === 0) yield;
      const debutFin = { debut: plage.debut, fin: plage.fin };
      if (jugee(peinture) && !(yield* liee(peinture, debutFin))) trouvees.push({ peinture, plage: debutFin });
    }
  }
  return trouvees;
}

/**
 * C29 ne juge que les longueurs que le designer a écrites. La largeur et la hauteur du relevé viennent de la boîte calculée
 * (hug, fill) : rien ne prouve qu'une taille soit fixée, donc aucune n'est jugée. Un zéro n'est pas une taille à lier, et une valeur
 * d'instance non surchargée vient de son maître. Un layer masqué ou sous un ancêtre masqué est jugé comme un autre, et le constat le dit (Q-F3-1).
 * Un champ dont la lecture a échoué n'est pas un constat. Une épaisseur sans contour visible lu et un rayon qui ne dessine rien n'en sont pas non plus (`liaisonsSansEffet.ts`).
 */
function constatsDeValeursEnDur(releve: ReleveDeComposant): Constat[] {
  const calcul = constatsDeValeursEnDurParEtapes(releve);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

function* constatsDeValeursEnDurParEtapes(releve: ReleveDeComposant, libre = false): Generator<void, Constat[]> {
  const resultat: Constat[] = [];
  for (const variant of releve.variants) {
    const masques = masquesDuVariant(variant);
    for (const { layer, occurrence } of calquesDeTaille(variant, libre)) {
      yield;
      for (const valeur of layer.valeursEnDur) {
        yield;
        if ((!occurrence && !champJuge(layer, valeur.champ, libre)) || !familleLayoutCompatible(valeur.champ) || valeur.valeur === 0 || lectureManquee(releve, layer.id, valeur.champ)) continue;
        if (familleDeChampSansEffet(valeur.champ) === 'epaisseur' ? !epaisseurSeVoit(layer) : champSansEffet(layer, valeur.champ, lecturesDesPeintures(releve.lecture.manquees, layer.id))) continue;
        resultat.push({
          id: `C29:${variant.id}:${layer.id}:${valeur.champ}:${valeur.valeur}`, code: 'C29', type: 'corriger', famille: 'tailles',
          variants: [variant.id], layers: [layer.id], faits: { calque: layer.nom, champ: valeur.champ, valeur: valeur.valeur, ...(occurrence ? { occurrence } : {}), ...faitsDeMasquage(masquageDe(variant, masques, layer, occurrence)) },
        });
      }
    }
  }
  return resultat;
}

/**
 * Un token de taille du composant garde la même valeur en Light et en Dark (Q-F3-14). Un token dont les deux valeurs, alias suivis,
 * diffèrent de plus de 1e-6 px est une erreur à signaler : deux réponses sont possibles (garder la valeur de Light ou celle de Dark),
 * donc le constat ne porte ni correction ni question. Un mode qui ne se résout pas en nombre, une variable non chargée ou une
 * collection sans mode Light ou sans mode Dark ne prouvent rien.
 */
function* constatsDeTailleSelonLeMode(index: IndexDeCorrection, catalogue: CatalogueDeReference): Generator<void, Constat[]> {
  const constats: Constat[] = [];
  // Pas de `yield*` dans la source d'un `for…of` : QuickJS compile mal cette forme (nomenclatureSandboxQuickjs.test.ts).
  const tokens = yield* index.tokens();
  for (const token of tokens) {
    yield;
    if (!token.lecture.some((segment) => segment.role === 'famille' && segment.terme === 'size')) continue;
    const { variable } = token;
    if (variable.type !== 'FLOAT' || variable.etat !== 'presente') continue;
    const modes = collectionParCle(catalogue, variable.collection)?.modes ?? [];
    const clair = modes.find((mode) => modeDuThemeReconnu(mode.nom) === 'light');
    const sombre = modes.find((mode) => modeDuThemeReconnu(mode.nom) === 'dark');
    if (!clair || !sombre) continue;
    const { parMode } = yield* candidatDeLongueurParEtapes(catalogue, variable);
    const valeurClair = parMode[clair.id];
    const valeurSombre = parMode[sombre.id];
    if (valeurClair === undefined || valeurSombre === undefined || Math.abs(valeurClair - valeurSombre) <= EGALITE_EN_PIXELS + 1e-9) continue;
    constats.push({
      id: `C63:${variable.cle}:taille-selon-le-mode`, code: 'C63', type: 'corriger', famille: 'tailles', variants: [], layers: [],
      faits: { genre: 'taille-selon-le-mode', variable: variable.nom, cle: variable.cle, modeClair: clair.nom, valeurClair, modeSombre: sombre.nom, valeurSombre },
    });
  }
  return constats;
}

export type FamilleDeLayout = 'sizing' | 'radius' | 'stroke';

function familleLayoutCompatible(champ: string): FamilleDeLayout | undefined {
  if (/^(padding(Left|Right|Top|Bottom)?|gap|itemSpacing|counterAxisSpacing)$/i.test(champ)) return 'sizing';
  if (/^(cornerRadius|radius|(top|bottom)(Left|Right)Radius)$/i.test(champ)) return 'radius';
  if (/^(strokeWeight|borderWidth|stroke(Top|Right|Bottom|Left)Weight)$/i.test(champ)) return 'stroke';
  return undefined;
}

/**
 * Les propriétés de `components` (registre `proprietes-composant`) dont un token peut porter la valeur d'un champ. Un champ
 * sans propriété pour le dire (`counterAxisSpacing` : le registre ne connaît pas le sens du second axe) n'a pas de candidat.
 * `padding`, qui vaut les quatre côtés, n'est pas un candidat d'un seul côté.
 */
const PROPRIETES_PAR_CHAMP: Readonly<Record<string, readonly string[]>> = {
  strokeweight: ['stroke-weight'], borderwidth: ['stroke-weight'],
  stroketopweight: ['stroke-weight'], strokerightweight: ['stroke-weight'], strokebottomweight: ['stroke-weight'], strokeleftweight: ['stroke-weight'],
  cornerradius: ['radius'], radius: ['radius'],
  topleftradius: ['radius'], toprightradius: ['radius'], bottomleftradius: ['radius'], bottomrightradius: ['radius'],
  itemspacing: ['gap'], gap: ['gap'],
  paddingleft: ['padding-left', 'padding-x'], paddingright: ['padding-right', 'padding-x'],
  paddingtop: ['padding-top', 'padding-y'], paddingbottom: ['padding-bottom', 'padding-y'],
};

export function proprietesDeComposantDuChamp(champ: string): readonly string[] {
  return PROPRIETES_PAR_CHAMP[champ.toLowerCase()] ?? [];
}

/**
 * Le premier terme d'une propriété de token (`padding` pour `padding-x`, `stroke` pour `stroke-weight`) vers la famille de `layout` du champ que ce terme nomme.
 * Les formes tolérées du registre (`border-width`, `stroke-width`) y entrent aussi : un token écrit ainsi garde sa famille avant d'être renommé.
 */
const FAMILLE_PAR_PREMIER_TERME: ReadonlyMap<string, FamilleDeLayout> = new Map(Object.entries(PROPRIETES_PAR_CHAMP).flatMap(([champ, proprietes]) => {
  const famille = familleLayoutCompatible(champ);
  return famille ? proprietes.flatMap((propriete) => {
    const terme = REGISTRE_PROPRIETES_COMPOSANT.termes.find(({ id }) => id === propriete);
    return [propriete, ...(terme?.toleres ?? [])].map((forme) => [forme.split('-')[0], famille] as const);
  }) : [];
}));

/** Les tailles d'un token de `components` qui prennent un cran de `sizing` quand leur valeur est sur l'échelle, et gardent sinon leur valeur propre (`TAILLES_LIBRES`). */
export const TAILLES_LIBRES: ReadonlySet<string> = new Set(['width', 'height']);

/**
 * La famille de `layout` que la propriété d'un token de `components` désigne : `gap*`, `padding*`, `width` et `height` pour `sizing`, `radius*` pour
 * `radius`, `stroke*` (et `border*`, forme tolérée) pour `stroke`. Toute autre propriété n'a aucune famille de `layout`.
 */
export function familleDeLaProprieteDeToken(propriete: string): FamilleDeLayout | undefined {
  const terme = propriete.toLowerCase().split('-')[0];
  return TAILLES_LIBRES.has(terme) ? 'sizing' : FAMILLE_PAR_PREMIER_TERME.get(terme);
}

/** La collection `components` existe et se lit : sans elle, l'absence d'un token ne prouve rien. */
function collectionDesComposantsLue(catalogue: CatalogueDeReference): boolean {
  const collections = catalogue.collections.filter((collection) => collection.role === 'components');
  return collections.length > 0 && collections.every((collection) => collection.etat !== 'inaccessible');
}

/**
 * Les tokens de taille du composant qui peuvent lier ce champ de ce layer dans ce variant, sans regarder leur valeur. Un
 * segment d'axe du token doit valoir celui du variant ; un token sans segment pour un axe vaut pour toutes ses valeurs. Un
 * segment d'élément doit nommer le layer. Un token dont le nom ne se lit pas ne se départage pas : il n'est pas retenu. Avec `axeAbsentAdmis`
 * (une liaison à reprendre, C80 et C86), un segment d'axe que le jeu ne porte pas en axe ne retire pas le token.
 */
function* tokensDeTailleDuLayer(index: IndexDeCorrection, layer: LayerLu, variant: VariantLu | undefined, champ: string, axeAbsentAdmis = false): Generator<void, TokenDuComposant[]> {
  const libre = index.libre;
  if (libre) {
    const tokens = yield* index.tokens();
    const possibles = yield* candidatsLibresParEtapes(tokens, 'FLOAT', variant);
    return possibles.filter(({ variable }) => scopeAdmetLeChamp(variable, layer, { champ }));
  }
  const proprietes = proprietesDeComposantDuChamp(champ);
  if (proprietes.length === 0) return [];
  const tokens = yield* index.tokens();
  const retenus: TokenDuComposant[] = [];
  for (const token of tokens) {
    yield;
    if (token.variable.type !== 'FLOAT') continue;
    if (token.lecture.length === 0) {
      // Un token lu librement qui porte une valeur de variant : sa propriété est son dernier segment, ses valeurs sont celles du variant.
      const libre = proprieteDuTokenLibre(token);
      if (libre && proprietes.includes(libre) && token.valeursLibres?.length && variant && convientALaVariante(token, index.vue(variant, layer))) retenus.push(token);
      continue;
    }
    const propriete = token.lecture.find((segment) => segment.role === 'propriete');
    if (!propriete?.terme || !proprietes.includes(propriete.terme)) continue;
    let compatible = true;
    for (const segment of token.lecture) {
      yield;
      if (segment.role === 'element') {
        if (formeReconnue(segment.segment) !== formeReconnue(layer.nom)) { compatible = false; break; }
        continue;
      }
      if (segment.role !== 'palette' && segment.role !== 'style' && segment.role !== 'taille' && segment.role !== 'etat') continue;
      const axes = yield* index.axesParEtapes();
      const axe = axes[segment.role];
      // Une taille que le jeu ne porte pas en axe (elle vient d'une instance imbriquée) ne départage pas les tokens : le designer choisit parmi eux.
      if (!axe && axeAbsentAdmis) continue;
      const valeur = axe && variant?.valeurs[axe.nom];
      if (!valeur || !memeValeurDAxe(segment.role, segment.segment, valeur)) { compatible = false; break; }
    }
    if (compatible) retenus.push(token);
  }
  return retenus;
}

/**
 * Les clés des tokens de `components` du composant que C29, C80 et C86 peuvent proposer pour ce relevé. Une analyse qui lit une library n'en
 * charge les valeurs que pour eux : un token lié nulle part n'est pas chargé autrement. C80 et C86 reprennent un champ déjà lié (à `layout`
 * ou à une ancienne library) : sans la valeur du token du composant, `tokenDeTailleDuComposant` ne propose rien.
 */
export function clesDesTokensDeTailleAttendus(releve: ReleveDeComposant, catalogue: CatalogueDeReference): string[] {
  const libre = catalogue.architecture === 'libre';
  if (libre) return tokensDuComposant(releve, catalogue, { types: ['FLOAT'] }).map(({ variable }) => variable.cle);
  const champs = new Set(constatsDeValeursEnDur(releve).map((constat) => String(constat.faits.champ)));
  for (const variant of variantsDuReleve(releve)) for (const layer of variant.layers) for (const liaison of layer.liaisons) champs.add(liaison.champ);
  const proprietes = new Set([...champs].flatMap((champ) => proprietesDeComposantDuChamp(champ)));
  if (proprietes.size === 0) return [];
  return tokensDuComposant(releve, catalogue, { types: ['FLOAT'] })
    .filter((token) => proprietes.has(token.lecture.find((segment) => segment.role === 'propriete')?.terme ?? (token.valeursLibres?.length ? proprieteDuTokenLibre(token) : undefined) ?? ''))
    .map((token) => token.variable.cle);
}

function* corrigerAxe(constat: Constat, releve: ReleveDeComposant, catalogue: CatalogueDeReference, index: IndexDeCorrection): Generator<void, (Pick<Constat, 'correction' | 'question'> & Partial<Pick<Constat, 'faits'>>) | undefined> {
  const nomToken = chaine(constat.faits.token);
  const nomAxe = chaine(constat.faits.axe);
  const variant = variantDuConstat(constat, index);
  const layer = layerDuConstat(constat, index);
  const liaison = layer && nomToken ? liaisonDuConstat(constat, layer, nomToken) : undefined;
  const axe = Object.entries(index.axes()).find(([, propriete]) => formeReconnue(propriete.nom) === formeReconnue(nomAxe ?? '')) as [AxeDuComposant, NonNullable<ReturnType<typeof axesDuReleve>[AxeDuComposant]>] | undefined;
  const tokens = yield* index.tokens();
  const token = tokens.find((entree) => entree.variable.nom === nomToken);
  if (!nomToken || !variant || !layer || !liaison || !token) return undefined;
  if (token.valeursLibres !== undefined) {
    // Une valeur de pièce se lit sur l'instance que porte le layer (D2) ; sans token frère pour elle, la carte n'a rien à proposer.
    const vue = index.vue(variant, layer);
    if (varianteSansTokenLibre(vue, token.motsLibres)) return undefined;
    const nom = nomLibrePourLaVariante(token, vue, tokens, nomAxe);
    const candidats = presentesDeLaCollection(index, nom, liaison).filter((v) => v.cle !== token.variable.cle);
    if (candidats.length === 0 && nomAxe !== undefined && estUneProprieteDePiece(releve, nomAxe)) return undefined;
    if (candidats.length !== 1) return { ...question(constat, candidats), ...(index.libre && candidats.length === 0 ? { faits: { ...constat.faits, attendu: nom } } : {}) };
    return { correction: correctionDeLiaison(constat, layer, liaison, candidats[0], `Le token reprend la valeur ${nomAxe} du variant.`, variant.valeurs) };
  }
  if (!axe) return undefined;
  const valeur = variant.valeurs[axe[1].nom];
  const segmentActuel = segmentDAxe(token, axe[0], index.axes());
  if (!valeur || !segmentActuel) return undefined;
  const segments = nomToken.split('/');
  const rang = rangDuSegmentDAxe(token, axe[0], index.axes());
  if (rang < 0 || rang >= segments.length) return undefined;
  segments[rang] = segmentEcritPourLaValeur(tokens, rang, axe[0], valeur);
  const nomCible = segments.join('/');
  const candidats = presentesDeLaCollection(index, nomCible, liaison);
  const etatHover = axe[0] === 'etat' && etatReconnu(valeur) === 'hover' && etatReconnu(segmentActuel) === 'default';
  if (constat.code === 'C16' && etatHover) {
    return { question: { id: constat.id, candidats: candidats.map(({ cle, nom }) => ({ cle, nom })), indice: indiceHover(releve, index, layer, variant.id) } };
  }
  if (candidats.length !== 1) return question(constat, candidats);
  const candidate = candidats[0];
  return { correction: correctionDeLiaison(constat, layer, liaison, candidate, `Le token reprend la valeur ${axe[1].nom} du variant.`, variant.valeurs) };
}

function corrigerRole(constat: Constat, releve: ReleveDeComposant, catalogue: CatalogueDeReference, index: IndexDeCorrection): Pick<Constat, 'correction' | 'question'> | undefined {
  const nomToken = chaine(constat.faits.token);
  const role = chaine(constat.faits.attendu);
  const layer = layerDuConstat(constat, index);
  const liaison = layer && nomToken ? liaisonDuConstat(constat, layer, nomToken) : undefined;
  if (!nomToken || !role || !layer || !liaison) return undefined;
  const segments = nomToken.split('/');
  segments[segments.length - 1] = role;
  const candidats = presentesDeLaCollection(index, segments.join('/'), liaison);
  if (candidats.length !== 1) return question(constat, candidats);
  return { correction: correctionDeLiaison(constat, layer, liaison, candidats[0], `Le rôle ${role} est attendu pour ce layer.`, axesDuVariant(constat, index)) };
}

/**
 * Les tokens de couleur du composant que C25 peut proposer pour ce layer : un token de `components` qui se lit, de la famille des
 * couleurs, dont le rôle est l'un de `roles`, dont chaque segment d'axe vaut celui du variant et dont l'élément éventuel nomme le layer.
 * Sans regarder si les valeurs sont chargées : `clesDesTokensDeCouleurAttendus` en charge les valeurs avant le jugement.
 */
export function* candidatsDeCouleur(
  axes: ReturnType<typeof axesDuReleve>, tokens: ReturnType<typeof tokensDuComposant>, variant: Pick<VariantLu, 'valeurs'>, layer: Pick<LayerLu, 'nom'>, roles: readonly string[],
): Generator<void, VariableDuCatalogue[]> {
  const candidats: VariableDuCatalogue[] = [];
  let parcourus = 0;
  for (const token of tokens) {
    parcourus += 1;
    if (parcourus % 256 === 0) yield;
    const { variable } = token;
    if (variable.type !== 'COLOR') continue;
    if (token.lecture.length === 0) {
      // Un token lu librement qui porte une valeur de variant vaut pour les variants que ses valeurs désignent ; son rôle se juge comme celui des autres.
      const role = token.valeursLibres?.length ? roleDuToken(token) : undefined;
      if (role && roles.includes(role) && convientALaVariante(token, variant)) candidats.push(variable);
      continue;
    }
    if (!estLaFamilleCouleur(variable.nom.split('/')[1] ?? '')) continue;
    const role = roleDuToken(token);
    if (!role || !roles.includes(role)) continue;
    if (tokenVautPourLeLayer(token, axes, variant, layer.nom)) candidats.push(variable);
  }
  return candidats;
}

/**
 * Les clés des tokens de couleur de `components` que C25 peut proposer pour ce relevé, chargés ou non. Une analyse qui lit une library
 * en charge les valeurs avec celles des liaisons : sans elles, un token que le relevé ne lie nulle part n'est ni candidat ni gardé
 * (`gardeLeDessin` lit ses alias jusqu'au thème). Ils viennent des constats C25 du relevé et des liaisons de peinture à une library absente du catalogue (C86 sans remplaçant, `liaisonsDePeintureDUneLibraryAbsente`).
 */
export function clesDesTokensDeCouleurAttendus(releve: ReleveDeComposant, catalogue: CatalogueDeReference): string[] {
  const calcul = clesDesTokensDeCouleurParEtapes(releve, catalogue);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

function* clesDesTokensDeCouleurParEtapes(releve: ReleveDeComposant, catalogue: CatalogueDeReference): Generator<void, string[]> {
  const libre = catalogue.architecture === 'libre';
  // Un sur-ensemble des C25 que l'analyse retient : les clés se chargent avant les verdicts de l'hôte, qui n'en retirent que.
  const constats = yield* constatsManquantsParEtapes(releve, [], undefined, libre);
  // C86 sans remplaçant compare la valeur des candidats du composant à celle que le layer rend : ses liaisons de peinture ajoutent leurs cibles.
  const reprises = liaisonsDePeintureDUneLibraryAbsente(releve, catalogue);
  if (constats.length === 0 && reprises.length === 0) return [];
  const variants = new Map(releve.variants.map((variant) => [variant.id, variant] as const));
  const layers = new Map(releve.variants.flatMap((variant) => variant.layers).map((layer) => [layer.id, layer] as const));
  const tokens = tokensDuComposant(releve, catalogue, { types: ['COLOR'] });
  if (libre) {
    const cles = new Set<string>();
    const variantes = new Set(constats.flatMap((constat) => constat.variants));
    for (const id of variantes) {
      const variant = variants.get(id);
      const candidats = yield* candidatsLibresParEtapes(tokens, 'COLOR', variant);
      for (const { variable } of candidats) cles.add(variable.cle);
    }
    return [...cles];
  }
  const axes = axesDuReleve(releve, catalogue);
  const cles = new Set<string>();
  const vus = new Set<string>();
  const cibles: { variant: VariantLu; layer: LayerLu; champ: string; plage?: { debut: number; fin: number } }[] = [];
  for (const constat of constats) {
    const variant = variants.get(constat.variants[0]);
    const layer = layers.get(constat.layers[0]);
    const champ = chaine(constat.faits.champ);
    if (!variant || !layer || !champ) continue;
    cibles.push({ variant, layer, champ, ...(typeof constat.faits.plageDebut === 'number' && typeof constat.faits.plageFin === 'number' ? { plage: { debut: constat.faits.plageDebut, fin: constat.faits.plageFin } } : {}) });
  }
  for (const { variant, layer, liaison } of reprises) cibles.push({ variant, layer, champ: liaison.champ, ...(liaison.plage ? { plage: liaison.plage } : {}) });
  for (const { variant, layer, champ, plage } of cibles) {
    if (champ !== 'fills' && champ !== 'strokes') continue;
    const roles = rolesAdmisDuLayer(layer, champ, plage);
    if (!roles) continue;
    const cleDeCache = cleDesCandidatsDeCouleur(variant, layer, roles);
    if (vus.has(cleDeCache)) continue;
    vus.add(cleDeCache);
    // Pas de `yield*` dans l'itérable d'un `for…of` : QuickJS, qui exécute le sandbox, le refuse.
    const candidats = yield* candidatsDeCouleur(axes, tokens, variantDuCalque(releve, variant, layer), layer, roles);
    for (const candidat of candidats) cles.add(candidat.cle);
  }
  return [...cles];
}

/** Ce dont dépendent les candidats de couleur d'un layer. Deux pièces peuvent donner les mêmes valeurs : la clé porte aussi celle de la pièce, qui qualifie ses propriétés. */
function cleDesCandidatsDeCouleur(variant: VariantLu, layer: LayerLu, roles: readonly string[]): string {
  return JSON.stringify([variant.id, roles, formeReconnue(layer.nom), layer.instanceDe ? [layer.instanceDe.cle, layer.instanceDe.valeurs ?? null] : null]);
}

/** Les tokens de couleur présents du composant qui conviennent aux rôles du layer, retenus par variant, rôles et forme du nom du layer. */
function* candidatsDeCouleurDuLayer(index: IndexDeCorrection, variant: VariantLu, layer: LayerLu, roles: readonly string[]): Generator<void, VariableDuCatalogue[]> {
  const cleDeCache = cleDesCandidatsDeCouleur(variant, layer, roles);
  let candidats = index.candidatsDeCouleur.get(cleDeCache);
  if (!candidats) {
    const axes = yield* index.axesParEtapes();
    const tokens = yield* index.tokens();
    candidats = (yield* candidatsDeCouleur(axes, tokens, index.vue(variant, layer), layer, roles)).filter((variable) => variable.etat === 'presente');
    index.candidatsDeCouleur.set(cleDeCache, candidats);
  }
  return candidats;
}

/**
 * Les rôles que la table de `mapping.ts` admet pour la peinture sont les candidats : un token de `components` qui se lit, dont le rôle
 * est l'un d'eux, dont chaque segment d'axe vaut celui du variant, et dont l'élément éventuel nomme le layer. Un token qui ne se lit
 * pas ne se départage pas. Un seul candidat qui garde le dessin (`gardeLeDessin`, D19) donne une correction, sinon une question sans réponse cochée (N-11, E-25).
 */
function* corrigerLiaisonManquante(constat: Constat, releve: ReleveDeComposant, catalogue: CatalogueDeReference, index: IndexDeCorrection): Generator<void, Pick<Constat, 'correction' | 'question'> | undefined> {
  const libre = catalogue.architecture === 'libre';
  const layer = layerDuConstat(constat, index);
  const variant = variantDuConstat(constat, index);
  const champ = chaine(constat.faits.champ);
  const indice = typeof constat.faits.indice === 'number' ? constat.faits.indice : undefined;
  const debut = typeof constat.faits.plageDebut === 'number' ? constat.faits.plageDebut : undefined;
  const fin = typeof constat.faits.plageFin === 'number' ? constat.faits.plageFin : undefined;
  if (!layer || !variant || (champ !== 'fills' && champ !== 'strokes')) return undefined;
  const plage = debut !== undefined && fin !== undefined ? { debut, fin } : undefined;
  const roles = libre ? [] : rolesAdmisDuLayer(layer, champ, plage);
  if (!roles) return undefined;
  const indiceInterne = constat.faits.occurrence ? layer.peintures[0]?.indice : undefined;
  const candidats = libre
    ? yield* candidatsDeCouleurLibre(index, catalogue, variant, layer, champ, indiceInterne ?? indice ?? 0, constat.faits.occurrence ? undefined : plage)
    : yield* candidatsDeCouleurDuLayer(index, variant, layer, roles);
  if (libre && candidats.length === 0) return undefined;
  if (candidats.length !== 1) {
    const choix: { cle: string; nom: string }[] = [];
    for (const candidat of candidats) {
      if (choix.length % 256 === 255) yield;
      choix.push({ cle: candidat.cle, nom: candidat.nom });
    }
    return { question: { id: constat.id, candidats: choix } };
  }
  // D19 : un token qui change la couleur du calque est une question, jamais une correction.
  if (!libre && gardeLeDessin(catalogue, { variant, layer, champ, ...(plage ? { plage } : {}), indice: indice ?? 0, candidat: candidats[0] }, index.niveau) !== 'garde') {
    return { question: { id: constat.id, candidats: [{ cle: candidats[0].cle, nom: candidats[0].nom }] } };
  }
  return { correction: {
    id: constat.id, sorte: 'liaison',
    cible: { layer: layer.id, champ, ...(plage ? { plage, ...(constat.faits.occurrence ? { indice: indiceInterne } : indice === undefined ? {} : { indice }) } : { indice: indice ?? 0 }) },
    avant: null, apres: { cle: candidats[0].cle, nom: candidats[0].nom },
    aRelire: { ...couleurARelire(layer, champ, indiceInterne ?? indice, constat.faits.occurrence ? undefined : plage), axes: variant.valeurs, ...(typeof constat.faits.occurrence === 'string' ? { occurrence: constat.faits.occurrence, proprietaire: variant.id } : {}), regle: libre ? 'Le token du composant porte la même couleur que la peinture, dans le mode du calque.' : `Une peinture visible reçoit un token components dont le rôle est ${roles[0]}${roles.length > 1 ? ` ou ${roles.slice(1).join(', ')}` : ''}.`, avant: null },
  } };
}

function* candidatsDeCouleurLibre(
  index: IndexDeCorrection, catalogue: CatalogueDeReference, variant: VariantLu, layer: LayerLu,
  champ: 'fills' | 'strokes', indice: number, plage?: { debut: number; fin: number },
): Generator<void, VariableDuCatalogue[]> {
  const peintures = plage ? layer.texte?.plages.find((p) => p.debut === plage.debut && p.fin === plage.fin)?.peintures : layer.peintures;
  const peinture = peintures?.find((p) => p.champ === champ && p.indice === indice);
  if (peinture?.type !== 'SOLID' || !peinture.couleur) return [];
  const vue = vueDuLayerLibre(catalogue, variant, layer);
  const tokens = yield* index.tokens();
  const possibles = yield* candidatsLibresParEtapes(tokens, 'COLOR', variant);
  const candidats: VariableDuCatalogue[] = [];
  for (const { variable } of possibles) {
    yield;
    if (variable.etat !== 'presente' || !scopeAdmetLeChamp(variable, layer, { champ, plage })) continue;
    const couleur = couleurDeLiaison(catalogue, variant, vue, variable.cle);
    if (couleur === 'mode-illisible') continue;
    if (memeCouleur(couleur, peinture.couleur, peinture.opacite)) candidats.push(variable);
  }
  return candidats;
}

/** La règle 3 lit le mode forcé du calque ou de son ancêtre, puis le défaut de la collection. */
function vueDuLayerLibre(catalogue: CatalogueDeReference, variant: VariantLu, layer: LayerLu) {
  return combinaisonDuLayer(variant, layer, combinaisonDesModesParDefaut(catalogue), catalogue);
}

/** Les candidats du composant précèdent les autres ; un FLOAT non lu empêche de prouver l'unicité. */
function* taillesExactesLibres(
  index: IndexDeCorrection, catalogue: CatalogueDeReference, variant: VariantLu, layer: LayerLu, champ: string, valeur: number,
  possibles: readonly TokenDuComposant[],
): Generator<void, { exacts: VariableDuCatalogue[]; complete: boolean }> {
  const vue = vueDuLayerLibre(catalogue, variant, layer);
  let complete = true;
  const exacts: VariableDuCatalogue[] = [];
  const comparer = function* (variables: readonly VariableDuCatalogue[]): Generator<void> {
    for (const variable of variables) {
      yield;
      if (variable.etat !== 'presente') { complete = false; continue; }
      if (!scopeAdmetLeChamp(variable, layer, { champ })) continue;
      const candidat = yield* candidatDeLongueurParEtapes(catalogue, variable);
      const mode = vue.modes.get(variable.collection);
      const lue = mode === undefined ? undefined : candidat.parMode[mode];
      if (lue === undefined) { complete = false; continue; }
      if (Math.abs(lue - valeur) <= EGALITE_EN_PIXELS + 1e-9) exacts.push(variable);
    }
  };
  yield* comparer(possibles.map(({ variable }) => variable));
  if (exacts.length === 0) return { exacts, complete };
  const tokens = yield* index.tokens();
  const propres = new Set(tokens.map(({ variable }) => variable.cle));
  const autres: VariableDuCatalogue[] = [];
  for (const variable of catalogue.variables) {
    yield;
    if (variable.type !== 'FLOAT') continue;
    if (variable.etat !== 'presente') complete = false;
    if (!propres.has(variable.cle)) autres.push(variable);
  }
  yield* comparer(autres);
  return { exacts, complete };
}

function* corrigerValeurEnDur(constat: Constat, releve: ReleveDeComposant, catalogue: CatalogueDeReference, index: IndexDeCorrection): Generator<void, Partial<Pick<Constat, 'correction' | 'question' | 'faits'>> | undefined> {
  const layer = layerDuConstat(constat, index);
  const champ = chaine(constat.faits.champ);
  const valeur = typeof constat.faits.valeur === 'number' ? constat.faits.valeur : undefined;
  const dure = layer?.valeursEnDur.find((entree) => entree.champ === champ && entree.valeur === valeur);
  if (!layer || !champ || valeur === undefined || !dure) return undefined;
  return yield* tokenDeTailleDuComposant(constat, catalogue, index, layer, champ, valeur, undefined);
}

/**
 * Le token de taille du composant qui porte `valeur` pour ce champ, avec `liaison` quand le layer lie déjà une variable (C80, C86), sans elle quand
 * la valeur est en dur (C29). Un seul token exact donne la correction, plusieurs une question ; un token proche change le rendu : seul C29 le propose,
 * et le designer choisit. Sans aucun token, le constat reste seul : la préparation propose de créer le token.
 */
function* tokenDeTailleDuComposant(
  constat: Constat, catalogue: CatalogueDeReference, index: IndexDeCorrection, layer: LayerLu, champ: string, valeur: number, liaison: LiaisonLue | undefined,
): Generator<void, Partial<Pick<Constat, 'correction' | 'question' | 'faits'>> | undefined> {
  const libre = catalogue.architecture === 'libre';
  if (!libre && proprietesDeComposantDuChamp(champ).length === 0) return undefined;
  // Un layer ne se lie qu'aux tokens de son composant : `layout` n'est jamais un candidat, même d'une valeur exacte.
  const possibles = yield* tokensDeTailleDuLayer(index, layer, variantDuConstat(constat, index), champ, liaison !== undefined);
  if (!index.tokensDeTailleLus()) return liaison ? undefined : { faits: { ...constat.faits, recherche: 'incomplete' } };
  for (const { variable } of possibles) {
    yield;
    if (variable.etat !== 'presente') return liaison ? undefined : { faits: { ...constat.faits, recherche: 'incomplete' } };
  }
  const candidats: CandidatDeLongueur[] = [];
  if (!libre || liaison) for (const { variable } of possibles) {
    yield;
    const candidat = yield* candidatDeLongueurParEtapes(catalogue, variable);
    // Un alias vers une variable illisible laisse le token sans valeur : il pourrait porter la même longueur, donc rien ne prouve l'unicité.
    const valeurs = Object.values(candidat.parMode);
    if (valeurs.length === 0 || valeurs.includes(undefined)) return liaison ? undefined : { faits: { ...constat.faits, recherche: 'incomplete' } };
    candidats.push(candidat);
  }
  const libres = libre && !liaison ? yield* taillesExactesLibres(index, catalogue, variantDuConstat(constat, index)!, layer, champ, valeur, possibles) : undefined;
  const { exacts, proches } = libres ? { exacts: libres.exacts, proches: [] } : yield* classerLesCandidatsParEtapes(candidats, valeur);
  if (!libre && exacts.length === 0 && proches.length > 0 && !liaison) {
    // Un token proche change le rendu : le designer choisit, rien n'est proposé comme correction.
    return {
      faits: { ...constat.faits, proche: 1 },
      question: { id: constat.id, candidats: proches.map(({ variable, valeur: cible }) => ({ cle: variable.cle, nom: variable.nom, valeur: cible })) },
    };
  }
  // Sans token exact ni proche, le constat reste seul : la préparation propose de créer le token.
  if (exacts.length === 0) return undefined;
  if (exacts.length > 1 || libres?.complete === false) {
    const choix: { cle: string; nom: string }[] = [];
    for (const variable of exacts) {
      yield;
      choix.push({ cle: variable.cle, nom: variable.nom });
    }
    return { question: { id: constat.id, candidats: choix } };
  }
  const candidate = exacts[0];
  const regle = 'Le token du composant porte la même valeur numérique en pixels que la valeur lue.';
  const apres = { cle: candidate.cle, nom: candidate.nom, collection: collectionParCle(catalogue, candidate.collection)?.nom, valeur };
  if (liaison) {
    const lie = correctionDeLiaison(constat, layer, liaison, candidate, regle, axesDuVariant(constat, index));
    return { correction: { ...lie, apres, aRelire: { ...lie.aRelire, valeur } } };
  }
  return { correction: {
    id: constat.id, sorte: 'liaison', cible: { layer: layer.id, champ }, avant: null, apres,
    aRelire: { axes: axesDuVariant(constat, index), regle, avant: null, valeur,
      ...(typeof constat.faits.occurrence === 'string' ? { occurrence: constat.faits.occurrence, proprietaire: variantDuConstat(constat, index)!.id } : {}) },
  } };
}

/** C80 et C86 retirée, sans candidat dans les libraries actives, ou dont le remplaçant sortirait de `components` : la liaison se corrige vers un token du composant. */
export function estUneLiaisonAReprendreParLeComposant(constat: Constat): boolean {
  return constat.code === 'C80' || (constat.code === 'C86' && (constat.faits.cleCible !== undefined || constat.faits.motif === 'retiree' || constat.faits.motifRemplacement === 'aucun-candidat') && constat.correction === undefined);
}

/**
 * Une couleur ou une taille liée hors de `components` (C80), ou à une variable d'une ancienne library dont le remplaçant sortirait de
 * `components` (C86) : le layer ne se lie qu'aux tokens de son composant. Un seul token du composant qui convient donne la correction, plusieurs
 * une question sans réponse cochée, aucun rien : la préparation crée le token d'une taille, et le designer lie une couleur. Une taille se compare
 * à la valeur de la variable liée (C80) ou à celle que le layer rend (C86) ; une couleur suit les candidats de C25 et son garde du dessin (D19).
 */
function* corrigerParUnTokenDuComposant(constat: Constat, catalogue: CatalogueDeReference, index: IndexDeCorrection): Generator<void, Partial<Pick<Constat, 'correction' | 'question' | 'faits'>> | undefined> {
  const layer = layerDuConstat(constat, index);
  const variant = variantDuConstat(constat, index);
  const champ = chaine(constat.faits.champ);
  const nomLie = chaine(constat.faits.token) ?? chaine(constat.faits.ancienne);
  const liaison = layer && nomLie ? liaisonDuConstat(constat, layer, nomLie) : undefined;
  if (!layer || !variant || !champ || !liaison) return undefined;
  if (champ === 'fills' || champ === 'strokes') {
    const plage = liaison.plage;
    const roles = rolesAdmisDuLayer(layer, champ, plage);
    if (!roles) return undefined;
    const possibles = yield* candidatsDeCouleurDuLayer(index, variant, layer, roles);
    // Sans remplaçant nommé (variable retirée, aucun candidat), seule l'égalité de valeur prouve le token du composant.
    const candidats = constat.faits.motif === 'retiree' || constat.faits.motifRemplacement === 'aucun-candidat'
      ? possibles.filter((candidat) => verdictDeLaValeur(catalogue, variant, layer, liaison, candidat) === 'egale') : possibles;
    if (candidats.length === 0) return undefined;
    if (candidats.length === 1 && gardeLeDessin(catalogue, { variant, layer, champ, ...(plage ? { plage } : { indice: liaison.indice ?? 0 }), liaison, candidat: candidats[0] }, index.niveau) === 'garde') {
      return { correction: correctionDeLiaison(constat, layer, liaison, candidats[0], `Une peinture visible reçoit un token components dont le rôle est ${roles.join(' ou ')}.`, variant.valeurs) };
    }
    // D19 : un token qui change la couleur du calque est une question, jamais une correction.
    return question(constat, candidats);
  }
  const liee = variableDuCatalogue(catalogue, liaison.variable.cle);
  const valeur = liee !== 'absente' ? candidatDeLongueur(catalogue, liee).exacte : longueurDuLayer(layer, liaison);
  if (valeur === undefined) return undefined;
  return yield* tokenDeTailleDuComposant(constat, catalogue, index, layer, champ, valeur, liaison);
}

function correctionDeLiaison(constat: Constat, layer: LayerLu, liaison: LiaisonLue, variable: VariableDuCatalogue, regle: string, axes: Record<string, string>): Correction {
  return {
    id: constat.id, sorte: 'liaison',
    // Une liaison posée par une surcharge s'écrit sur le layer de l'instance qu'elle peint.
    cible: { layer: liaison.surcharge?.id ?? layer.id, champ: liaison.champ, ...(liaison.indice === undefined ? {} : { indice: liaison.indice }), ...(liaison.plage ? { plage: liaison.plage } : {}), variable: liaison.variable.cle },
    // `avant` porte le nom lu : l'écriture d'Architect le compare au nom de la variable encore liée.
    avant: liaison.variable.nom, apres: { cle: variable.cle, nom: variable.nom },
    aRelire: { axes, regle, avant: liaison.variable.nom },
  };
}

function question(constat: Constat, candidats: readonly VariableDuCatalogue[]): Pick<Constat, 'question'> {
  return { question: { id: constat.id, candidats: candidats.map(({ cle, nom }) => ({ cle, nom })) } };
}
function liaisonDuConstat(constat: Constat, layer: LayerLu, nomToken: string): LiaisonLue | undefined {
  const champ = chaine(constat.faits.champ);
  if (!champ) return undefined;
  const indice = typeof constat.faits.indice === 'number' ? constat.faits.indice : undefined;
  const debut = typeof constat.faits.plageDebut === 'number' ? constat.faits.plageDebut : undefined;
  const fin = typeof constat.faits.plageFin === 'number' ? constat.faits.plageFin : undefined;
  const surcharge = chaine(constat.faits.surcharge);
  return layer.liaisons.find((liaison) => liaison.variable.nom === nomToken && liaison.champ === champ
    && liaison.indice === indice && liaison.surcharge?.id === surcharge
    && liaison.plage?.debut === debut && liaison.plage?.fin === fin);
}
/** Un seul layer porte l'identifiant : deux layers de même identifiant ne se départagent pas. */
function layerDuConstat(constat: Constat, index: IndexDeCorrection): LayerLu | undefined {
  const occurrence = chaine(constat.faits.occurrence);
  if (index.libre && occurrence) {
    const variant = variantDuConstat(constat, index);
    if (constat.code === 'C29') return variant && [...calquesDeTaille(variant, true)].find((entree) => entree.occurrence === occurrence
      && constat.layers.includes(entree.layer.id) && entree.layer.valeursEnDur.some(({ champ }) => champ === constat.faits.champ))?.layer;
    return variant && [...calquesDeCouleur(variant, true)].find((entree) => entree.occurrence === occurrence
      && constat.layers.includes(entree.layer.id) && entree.layer.peintures[0]?.champ === constat.faits.champ
      && (constat.faits.indice === undefined || entree.layer.peintures[0]?.indice === constat.faits.indice)
      && entree.plage?.debut === constat.faits.plageDebut && entree.plage?.fin === constat.faits.plageFin)?.layer;
  }
  const layers = [...new Set(constat.layers)].flatMap((id) => index.layers.get(id) ?? []);
  return layers.length === 1 ? layers[0] : undefined;
}
/** Le premier variant du relevé que le constat nomme. */
function variantDuConstat(constat: Constat, index: IndexDeCorrection): VariantLu | undefined {
  let premier: { variant: VariantLu; rang: number } | undefined;
  for (const id of constat.variants) {
    const trouve = index.variants.get(id);
    if (trouve && (!premier || trouve.rang < premier.rang)) premier = trouve;
  }
  return premier?.variant;
}
function axesDuVariant(constat: Constat, index: IndexDeCorrection): Record<string, string> {
  const variant = variantDuConstat(constat, index);
  return variant ? { ...variant.valeurs } : {};
}
function chaine(valeur: unknown): string | undefined { return typeof valeur === 'string' && valeur.length > 0 ? valeur : undefined; }

function indiceHover(releve: ReleveDeComposant, index: IndexDeCorrection, layer: LayerLu, variantId: string): string {
  const state = Object.values(index.axes()).find((propriete) => estLAxeDEtats(propriete.nom));
  if (!state) return 'Aucun autre variant State=hover n’a été lu.';
  let total = 0;
  let avecTokenHover = 0;
  for (const variant of releve.variants) {
    if (variant.id === variantId) continue;
    if (etatReconnu(variant.valeurs[state.nom] ?? '') !== 'hover') continue;
    const homonyme = variant.layers.find((candidate) => formeReconnue(candidate.nom) === formeReconnue(layer.nom));
    if (!homonyme) continue;
    total += 1;
    if (homonyme.liaisons.some((liaison) => liaison.variable.nom.split('/').some((segment) => etatReconnu(segment) === 'hover'))) avecTokenHover += 1;
  }
  return `${avecTokenHover} des ${total} variants State=hover emploient un token hover.`;
}
