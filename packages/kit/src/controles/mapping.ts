/** Écarts entre les liaisons lues et les axes, rôles et portées du composant. La plage d'un texte uniforme liée comme le calque entier n'a pas de second C17 (`plageDuCalqueEntier`). */
import { estUneIcone, estUneIconeCertaineParSurcharge, roleQueLeLayerDesigne } from '../referentiel/layers.js';
import { formeDuChemin, formeReconnue } from '../referentiel/reconnaissance.js';
import { variableDuThemeReconnue } from '../referentiel/theme.js';
import { PROFONDEUR_D_ALIAS } from '../emplois/couleur.js';
import { cheminDansLaCollection, collectionParCle, motsDeLaValeur, variableDuCatalogue, type CatalogueDeReference, type VariableDuCatalogue } from './catalogue.js';
import { porteeAttendue, porteeCompatible } from './portees.js';
import type { Constat } from './constat.js';
import { familleDeChampSansEffet, liaisonARetirer } from './liaisonsSansEffet.js';
import { convientALaVariante, estUneProprieteDePiece, laPieceNEstPasLue, proprietesDesValeursLibres, segmentDeValeurLibre, varianteSansTokenLibre, variantDuCalque } from './nommage.js';
import { axesDuReleveParEtapes, constatDuComposant, estDuComposant, estUnePieceInterne, tenueParLaDependance, memeValeurDAxe, roleDuToken, segmentDAxe, tokensDuComposantParEtapes, type AxeDuComposant, type ProprieteDAxe, type TokenDuComposant } from './nommage.js';
import { identiteDuCalque, peintureVisible, type LayerLu, type LiaisonLue, type ReleveDeComposant, type VariantLu } from './releve.js';

export interface LiaisonDuComposant { variant: VariantLu; layer: LayerLu; liaison: LiaisonLue }

export function liaisonsDuReleve(releve: ReleveDeComposant): LiaisonDuComposant[] {
  const liaisons: LiaisonDuComposant[] = [];
  for (const liaison of parcourirLesLiaisons(releve)) if (liaison) liaisons.push(liaison);
  return liaisons;
}

function* parcourirLesLiaisons(releve: ReleveDeComposant): Generator<LiaisonDuComposant | undefined> {
  for (const variant of releve.variants) {
    yield;
    for (const layer of variant.layers) {
      yield;
      for (const liaison of layer.liaisons) yield { variant, layer, liaison };
    }
  }
}

/**
 * Vrai quand la liaison d'une plage couvre tout le texte et lie la variable que le calque entier lie déjà (même surcharge, champ et indice) :
 * le texte est uniforme, la plage est le calque, et le constat du calque la juge. Un texte du layer lu dont la plage ne va pas de 0 à la fin
 * de ses plages, une plage d'une autre variable ou un texte sans liaison du calque entier gardent le leur. Une surcharge ne porte pas
 * la longueur de son texte : la liaison du calque entier dit alors qu'il est uniforme.
 */
function plageDuCalqueEntier(layer: LayerLu, liaison: LiaisonLue): boolean {
  const { plage } = liaison;
  if (!plage) return false;
  const plages = liaison.surcharge ? undefined : layer.texte?.plages;
  if (plages?.length && (plage.debut !== 0 || plage.fin !== Math.max(...plages.map(({ fin }) => fin)))) return false;
  return layer.liaisons.some((autre) => !autre.plage && autre.champ === liaison.champ && autre.indice === liaison.indice
    && autre.surcharge?.id === liaison.surcharge?.id && autre.variable.cle === liaison.variable.cle);
}

/** Le layer que la liaison peint : celui de l'instance qu'une surcharge lie, sinon le layer lu. */
function layerPeint(layer: LayerLu, liaison: LiaisonLue): { nom: string; type: string } {
  return liaison.surcharge ?? layer;
}

/**
 * Les rôles admis pour une peinture du layer, ou de l'une de ses plages de texte : le premier est celui qu'une correction pose.
 * Un layer que son nom désigne (`Divider`, `Separator`, `Ring`, `Focus ring`) n'admet que ce rôle, sur son fond comme sur son trait
 * (Q-F3-3) ; un autre rôle reçoit un constat, sauf un token qui vise la variable du thème de ce rôle (`viseLeRoleDuTheme`), et un token `divider`, `ring` ou `icon` posé sur un autre layer en reçoit un aussi.
 * `background`, `foreground`, `text` et `border` ne regardent pas le nom. Une icône prend `icon` ou `foreground`, un texte `foreground`
 * ou `text`, un trait `border` ou `foreground`, sauf le trait d'une icône sans fill visible, qui tient lieu de couleur et prend
 * `icon` ou `foreground` (Q-F6-5). Un texte ne désigne aucun rôle par son nom. Le tracé intérieur d'une instance qui est une icône, posée
 * comme composant d'icône, pilotée par un échange d'instance, faite d'un seul dessin ou montrée par une propriété `Icon…`, reste une icône
 * sous le nom libre que Figma lui donne (E1.3). Une surcharge peint une icône quand le layer lu, le calque peint ou l'une des instances
 * entre les deux en est une (`surcharge.instances`) ; le trait d'un calque qui y est reste un `icon` ou `foreground`.
 *
 * Le remplissage hors icône suit le type du calque peint : un cadre, un composant, une instance ou un groupe (et un type inconnu) prend
 * `background` ; un tracé (`VECTOR`, `BOOLEAN_OPERATION`) prend `icon`, `foreground` ou `background`, car son nom libre ne dit pas s'il
 * dessine une icône ou une forme ; une forme (`RECTANGLE`, `ELLIPSE`, `POLYGON`, `STAR`, `LINE`) prend `background` ou `foreground`.
 * Un indice fort suffit pour ne pas accuser un calque, il en faut un certain pour l'accuser.
 */
export function rolesAdmisDuLayer(layer: LayerLu, champ: string, plage?: unknown, surcharge?: LiaisonLue['surcharge']): readonly string[] | undefined {
  if (champ !== 'fills' && champ !== 'strokes') return undefined;
  const peint = surcharge ?? layer;
  const texte = peint.type === 'TEXT' || peint.type === 'TEXT_PATH' || (champ === 'fills' && !!plage);
  const designe = texte ? undefined : roleQueLeLayerDesigne(peint);
  if (designe === 'divider' || designe === 'ring') return [designe];
  const dansUneIcone = !!surcharge && (estUneIcone(layer) || estUneIcone(surcharge) || !!surcharge.instances?.some(estUneIcone));
  // Le seul critère du dessin est un indice fort, pas certain (une pointe de Tooltip est aussi un composant fait d'un tracé) :
  // il admet `icon` sans retirer le rôle que le type du calque admet (D1).
  const iconeCertaine = estUneIconeCertaineParSurcharge(layer, surcharge);
  if (champ === 'strokes') {
    const traceSansFill = !surcharge && estUneIcone(layer) && !layer.peintures.some((peinture) => peinture.champ === 'fills' && peintureVisible(peinture));
    if (!traceSansFill && !dansUneIcone) return ['border', 'foreground'];
    return iconeCertaine ? ['icon', 'foreground'] : ['icon', 'foreground', 'border'];
  }
  if (texte) return ['foreground', 'text'];
  if (estUneIcone(layer) || dansUneIcone) return iconeCertaine ? ['icon', 'foreground'] : ['icon', 'foreground', 'background'];
  if (peint.type === 'VECTOR' || peint.type === 'BOOLEAN_OPERATION') return ['icon', 'foreground', 'background'];
  if (FORMES_SIMPLES.has(peint.type)) return ['background', 'foreground'];
  return ['background'];
}

/**
 * Vrai quand chaque mode du token mène, par ses alias, à la variable du thème de ce rôle (`page/divider`, `surface/divider`, `ring`) : la
 * couleur est celle du rôle que le layer désigne, même si le dernier segment du token en nomme un autre (`…/Divider/Color/background`).
 */
function viseLeRoleDuTheme(catalogue: CatalogueDeReference, variable: VariableDuCatalogue, role: string): boolean {
  const resultats = new Map<string, boolean>();
  function tousLesModesVisentLeRole(courante: VariableDuCatalogue, profondeur: number): boolean {
    // `profondeur` compte les renvois déjà suivis ; l'appel en examine un de plus, donc `>=` suit autant de renvois que les `>` des autres gardes.
    if (profondeur >= PROFONDEUR_D_ALIAS) return false;
    const cle = `${courante.cle}:${profondeur}`;
    const connu = resultats.get(cle);
    if (connu !== undefined) return connu;
    const valeurs = Object.values(courante.valeurs ?? {});
    const conforme = valeurs.length > 0 && valeurs.every((valeur) => {
      if (!('alias' in valeur)) return false;
      const cible = variableDuCatalogue(catalogue, valeur.alias);
      if (cible === 'absente') return false;
      if (collectionParCle(catalogue, cible.collection)?.role === 'theme') return variableDuThemeReconnue(cible.nom)?.split('/').at(-1) === role;
      return tousLesModesVisentLeRole(cible, profondeur + 1);
    });
    resultats.set(cle, conforme);
    return conforme;
  }
  return tousLesModesVisentLeRole(variable, 0);
}

/** Les formes que Figma dessine sans chemin libre : leur remplissage est une couleur d'aplat, ou d'ornement, jamais seulement un fond. */
export const FORMES_SIMPLES: ReadonlySet<string> = new Set(['RECTANGLE', 'ELLIPSE', 'POLYGON', 'STAR', 'LINE']);

/**
 * Le chemin du calque qu'un constat de liaison désigne : celui de l'identité du layer lu dans son variant (D16), noms écrits dans Figma,
 * racine exclue ; quand la liaison a une surcharge, il se poursuit par les noms des instances qui séparent le layer du calque peint, puis
 * par celui du calque. Les niveaux sont joints par ` › ` : `Constat['faits']` ne porte ni tableau ni objet.
 */
function cheminDuCalque(variant: VariantLu, layer: LayerLu, surcharge: LiaisonLue['surcharge']): string {
  const identite = identiteDuCalque(variant, layer).noms;
  return [...identite, ...(surcharge ? [...(surcharge.instances ?? []).map((instance) => instance.nom), surcharge.nom] : [])].join(' › ');
}

function signatureDeCible(retenue: VariableDuCatalogue, catalogue: CatalogueDeReference): string {
  const collection = collectionParCle(catalogue, retenue.collection);
  const segments = retenue.nom.split('/');
  if (collection?.role === 'theme' && segments.length > 1) return `${collection.role}:${formeDuChemin(segments.slice(1))}`;
  return `${collection?.role ?? retenue.collection}:${formeDuChemin(segments)}`;
}

/** Réunit la cible de chaque mode, triée : l'écart d'un seul mode change la signature, l'ordre des modes ne la change pas. */
function* signature(variable: VariableDuCatalogue, catalogue: CatalogueDeReference): Generator<void, string> {
  if (catalogue.architecture === 'libre') return variable.cle;
  const modes = Object.values(variable.valeurs ?? {});
  const cibles: string[] = [];
  for (const valeur of modes.length ? modes : [{ valeur: null }]) {
    yield;
    const cible = 'alias' in valeur ? variableDuCatalogue(catalogue, valeur.alias) : 'absente';
    cibles.push(signatureDeCible(cible === 'absente' ? variable : cible, catalogue));
  }
  return [...new Set(cibles)].sort().join(' | ');
}

/**
 * Une liaison dont le token porte, sur chaque axe qu'il nomme, la valeur de son variant est juste : elle reste dans le groupe
 * et dans le compte de la majorité, mais C21 ne la vise pas. Un token sans segment d'axe n'est jamais juste.
 */
function* porteLesValeursDeSonVariant(
  releve: ReleveDeComposant, variant: VariantLu, layer: LayerLu, variable: VariableDuCatalogue,
  axes: Partial<Record<AxeDuComposant, ProprieteDAxe>>, tokens: Map<string, TokenDuComposant>,
): Generator<void, boolean> {
  const token = tokens.get(variable.cle);
  if (!token) return false;
  // Un token lu librement porte les valeurs de son variant quand chacune de ses valeurs est celle du variant, ou de l'instance de la pièce qu'il nomme (D2).
  if (token.valeursLibres !== undefined) {
    const vue = variantDuCalque(releve, variant, layer);
    // Une instance qui ne donne pas la valeur de sa pièce ne se juge pas : la liaison reste juste.
    if (laPieceNEstPasLue(releve, token, vue)) return true;
    return token.valeursLibres.length > 0 && convientALaVariante(token, vue);
  }
  let lus = 0;
  for (const [axe, propriete] of Object.entries(axes) as [AxeDuComposant, NonNullable<typeof axes[AxeDuComposant]>][]) {
    yield;
    const dansLeToken = segmentDAxe(token, axe, axes);
    const dansLeVariant = variant.valeurs[propriete.nom];
    if (!dansLeToken || !dansLeVariant) continue;
    if (!memeValeurDAxe(axe, dansLeToken, dansLeVariant)) return false;
    lus += 1;
  }
  return lus > 0;
}

/** Le chemin d'un calque peint sous une instance : les noms des instances entre elle et lui, puis son nom, comme `identiteDuCalque` (D16). */
export function cheminDuCalquePeint(instances: readonly { nom: string }[], nom: string): string {
  return JSON.stringify([...instances.map((instance) => formeReconnue(instance.nom)), formeReconnue(nom)]);
}

/**
 * La place du calque peint est son chemin et son rang parmi ses homonymes dans l'instance, comme `identiteDuCalque` (D16).
 * Le rang vient du relevé de l'instance (`surcharge.rang`) : un homonyme sans liaison dans un variant ne décale pas les suivants.
 * Un relevé sans rang (fabriqué, ou une instance que la lecture n'a pas parcourue) compte les homonymes déjà liés du layer ;
 * les identifiants natifs distinguent alors les calques du même maître, et diffèrent entre maîtres homologues.
 */
function placeDeLaSurcharge(layer: LayerLu, liaison: LiaisonLue): string {
  const surcharge = liaison.surcharge;
  if (!surcharge) return '';
  const chemin = (autre: NonNullable<LiaisonLue['surcharge']>): string => cheminDuCalquePeint(autre.instances ?? [], autre.nom);
  const cible = chemin(surcharge);
  if (surcharge.rang !== undefined) return `${cible}#${surcharge.rang}`;
  const homonymes = new Set<string>();
  for (const autre of layer.liaisons) {
    if (!autre.surcharge || chemin(autre.surcharge) !== cible) continue;
    if (autre.surcharge.id === surcharge.id) break;
    homonymes.add(autre.surcharge.id);
  }
  return `${cible}#${homonymes.size}`;
}

function* ecartsDeFratrie(releve: ReleveDeComposant, catalogue: CatalogueDeReference): Generator<void, Constat[]> {
  const libre = catalogue.architecture === 'libre';
  const axes = libre ? {} : yield* axesDuReleveParEtapes(releve, catalogue);
  const tokens = new Map((libre ? [] : yield* tokensDuComposantParEtapes(releve, catalogue)).map((token) => [token.variable.cle, token]));
  const groupes = new Map<string, { variant: VariantLu; layer: LayerLu; liaison: LiaisonLue; signe: string }[]>();
  for (const lue of parcourirLesLiaisons(releve)) {
    yield;
    if (!lue) continue;
    const { variant, layer, liaison } = lue;
    const variable = variableDuCatalogue(catalogue, liaison.variable.cle);
    if (variable === 'absente') continue;
    // La place du layer dans son variant (D16), puis la place du calque intérieur qu'une liaison d'instance peint.
    const cle = `${identiteDuCalque(variant, layer).cle}:${placeDeLaSurcharge(layer, liaison)}:${liaison.champ}:${liaison.indice ?? ''}:${liaison.plage?.debut ?? ''}`;
    const groupe = groupes.get(cle) ?? [];
    const signe = yield* signature(variable, catalogue);
    groupe.push({ variant, layer, liaison, signe });
    groupes.set(cle, groupe);
  }
  const constats: Constat[] = [];
  for (const groupe of groupes.values()) {
    yield;
    // Une majorité se compte en variants distincts : deux liaisons d'un même variant ne font pas deux voix.
    const variantsParSigne = new Map<string, Set<string>>();
    const variantsDuGroupe = new Set<string>();
    for (const entree of groupe) {
      yield;
      variantsDuGroupe.add(entree.variant.id);
      const variants = variantsParSigne.get(entree.signe) ?? new Set<string>();
      variants.add(entree.variant.id);
      variantsParSigne.set(entree.signe, variants);
    }
    const majoritaires: [string, number][] = [];
    for (const [signe, variants] of variantsParSigne) {
      yield;
      if (variants.size >= 2) majoritaires.push([signe, variants.size]);
    }
    majoritaires.sort((a, b) => b[1] - a[1]);
    if (!majoritaires.length || majoritaires[0][1] <= variantsDuGroupe.size / 2) continue;
    let exemple = '';
    for (const entree of groupe) {
      yield;
      if (entree.signe !== majoritaires[0][0]) continue;
      exemple = entree.liaison.variable.nom;
      break;
    }
    // Structure libre : une signature qui couvre exactement une ou plusieurs valeurs d'une propriété du groupe est le dessin voulu (P46 5.8).
    const dessinVoulu = new Map<string, boolean>();
    const suitUnePropriete = (signe: string, variantsDuToken: ReadonlySet<string>): boolean => {
      const connu = dessinVoulu.get(signe);
      if (connu !== undefined) return connu;
      const suit = releve.proprietes.some(({ nom }) => {
        const valeurs = new Set(groupe.filter(({ variant }) => variantsDuToken.has(variant.id)).map(({ variant }) => variant.valeurs[nom]));
        return groupe.every(({ variant }) => variant.valeurs[nom] !== undefined && variantsDuToken.has(variant.id) === valeurs.has(variant.valeurs[nom]));
      });
      dessinVoulu.set(signe, suit);
      return suit;
    };
    for (const entree of groupe) {
      yield;
      if (entree.signe === majoritaires[0][0]) continue;
      const variantsDuToken = variantsParSigne.get(entree.signe)!;
      if (libre && suitUnePropriete(entree.signe, variantsDuToken)) continue;
      const variable = variableDuCatalogue(catalogue, entree.liaison.variable.cle);
      if (variable !== 'absente' && (yield* porteLesValeursDeSonVariant(releve, entree.variant, entree.layer, variable, axes, tokens))) continue;
      constats.push(constatDuComposant('C21', 'liaisons', 'verifier', `${entree.variant.id}:${entree.layer.id}:${entree.liaison.surcharge?.id ?? ''}:${entree.liaison.champ}:${entree.liaison.indice ?? ''}:${entree.liaison.plage?.debut ?? ''}`, {
        nom: entree.liaison.variable.nom, majorite: majoritaires[0][0], autres: majoritaires[0][1], exemple, champ: entree.liaison.champ,
        ...(libre ? { structure: 'libre', variantsDuToken: variantsDuToken.size } : {}),
        ...(entree.liaison.surcharge ? { surcharge: entree.liaison.surcharge.id } : {}),
      }, [entree.variant.id], [entree.layer.id]));
    }
  }
  const regroupes = new Map<string, Constat>();
  for (const constat of constats) {
    const famille = familleDeChampSansEffet(String(constat.faits.champ));
    const cle = famille === null ? constat.id : JSON.stringify([constat.variants, constat.layers, constat.faits.surcharge, famille, constat.faits.nom, constat.faits.majorite, constat.faits.autres, constat.faits.variantsDuToken]);
    const premier = regroupes.get(cle);
    if (!premier) regroupes.set(cle, constat);
    else {
      premier.faits = { ...premier.faits, familleDuGroupe: famille!, champsDuGroupe: `${premier.faits.champsDuGroupe ?? premier.faits.champ},${constat.faits.champ}` };
    }
  }
  return [...regroupes.values()];
}

/**
 * Vrai quand le composant a le token frère d'un token lu librement pour cette valeur de variant : le même nom, sauf à chaque rang que la
 * propriété lit, où le segment écrit la valeur (`Boite/Success/Cadre/Size/gap` pour `Boite/Info/Cadre/Size/gap`). Sans lui, les variants
 * partagent le token d'une autre valeur : en structure UCM, C15 ne juge pas ce chemin.
 */
function aLeTokenFrereDeLaValeur(token: TokenDuComposant, propriete: string, valeur: string, tokens: ReadonlyMap<string, TokenDuComposant>): boolean {
  const rangs = new Set((token.valeursLibres ?? []).filter(({ proprietes }) => proprietes.includes(propriete)).map(({ rang }) => rang));
  for (const autre of tokens.values()) {
    if (autre === token || autre.valeursLibres === undefined || autre.segments.length !== token.segments.length) continue;
    if (autre.segments.every((segment, rang) => (rangs.has(rang) ? segmentDeValeurLibre(segment, propriete, valeur, token.motsLibres) : formeReconnue(segment) === formeReconnue(token.segments[rang])))) return true;
  }
  return false;
}

export function controlerMapping(releve: ReleveDeComposant, catalogue: CatalogueDeReference): Constat[] {
  const calcul = controlerMappingParEtapes(releve, catalogue);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

/** Cède dans les axes, les tokens, les liaisons, les modes et la fratrie ; les constats gardent leur ordre. */
export function* controlerMappingParEtapes(releve: ReleveDeComposant, catalogue: CatalogueDeReference): Generator<void, Constat[]> {
  if (estUnePieceInterne(releve)) return [];
  const axes = yield* axesDuReleveParEtapes(releve, catalogue);
  const tokens = new Map((yield* tokensDuComposantParEtapes(releve, catalogue)).map((token) => [token.variable.cle, token]));
  let proprietesLibres: ReturnType<typeof proprietesDesValeursLibres> | undefined;
  const constats: Constat[] = [];
  for (const lue of parcourirLesLiaisons(releve)) {
    yield;
    if (!lue) continue;
    const { variant, layer, liaison } = lue;
    const variable = variableDuCatalogue(catalogue, liaison.variable.cle);
    if (variable === 'absente') continue;
    const lieu = `${variant.id}:${layer.id}${liaison.surcharge ? `>${liaison.surcharge.id}` : ''}:${liaison.champ}:${liaison.indice ?? ''}:${liaison.plage?.debut ?? ''}`;
    const token = tokens.get(variable.cle);
    // Une variable non chargée ou inaccessible, ou dans une collection inaccessible, ne se lit pas : C15, C16 et C17 ne l'accusent pas (N-21).
    const lisible = variable.etat === 'presente' && collectionParCle(catalogue, variable.collection)?.etat !== 'inaccessible';
    // Une liaison que C93 retire ne se relie pas : deux corrections contraires viseraient le même champ.
    if (liaisonARetirer(releve, layer, liaison)) {
      // C18 seul se juge encore : il ne corrige rien.
    } else if (token && lisible) {
      // Un token lu librement (structure libre, ou nom que la grammaire ne lit pas) se juge par ses valeurs ; un token lu par la grammaire, par ses axes.
      if (token.valeursLibres !== undefined) {
        // Une valeur de pièce se lit sur l'instance de la pièce que porte le layer (D2), jamais sur le variant de l'hôte ; sans `instanceDe.valeurs`, elle ne se juge pas.
        const vue = variantDuCalque(releve, variant, layer);
        if (!varianteSansTokenLibre(vue, token.motsLibres)) {
          for (const { rang, proprietes } of token.valeursLibres) for (const nom of proprietes) {
            if (convientALaVariante({ ...token, valeursLibres: [{ rang, proprietes }] }, vue)) continue;
            const valeur = vue.valeurs[nom];
            if (!valeur || segmentDeValeurLibre(token.segments[rang], nom, valeur, token.motsLibres)) continue;
            proprietesLibres ??= proprietesDesValeursLibres(releve);
            const options = proprietesLibres.find((p) => p.nom === nom)?.valeurs ?? [];
            const autres = options.filter((v) => segmentDeValeurLibre(token.segments[rang], nom, v, token.motsLibres));
            if (autres.length !== 1) continue;
            // Les variants d'un composant UCM partagent le token d'une autre valeur quand celle-ci n'a pas de token frère. Une valeur de pièce ne s'y réduit pas :
            // le token que le nom écrit pour une valeur de la pièce vaut pour elle seule, et l'instance qui en porte une autre est fausse (P55, 3.2).
            if (catalogue.architecture !== 'libre' && !estUneProprieteDePiece(releve, nom) && !aLeTokenFrereDeLaValeur(token, nom, valeur, tokens)) continue;
            const mot = motsDeLaValeur(token.motsLibres?.[nom]?.[valeur])[0];
            constats.push(constatDuComposant('C15', 'liaisons', 'corriger', `${lieu}:${nom}`, {
              axe: nom, valeur, token: variable.nom, segment: autres[0], rangLibre: rang, champ: liaison.champ,
              ...(mot === undefined ? {} : { mot }),
              ...(liaison.surcharge ? { surcharge: liaison.surcharge.id } : {}),
              ...(liaison.indice === undefined ? {} : { indice: liaison.indice }),
              ...(liaison.plage ? { plageDebut: liaison.plage.debut, plageFin: liaison.plage.fin } : {}),
            }, [variant.id], [layer.id]));
            yield;
          }
        }
      } else for (const [axe, propriete] of Object.entries(axes) as [AxeDuComposant, NonNullable<typeof axes[AxeDuComposant]>][]) {
        yield;
        const dansLeToken = segmentDAxe(token, axe, axes);
        const dansLeVariant = variant.valeurs[propriete.nom];
        if (!dansLeToken || !dansLeVariant || memeValeurDAxe(axe, dansLeToken, dansLeVariant)) continue;
        let appartientALAxe = false;
        for (const valeur of propriete.valeurs ?? []) {
          yield;
          if (memeValeurDAxe(axe, valeur, dansLeToken)) { appartientALAxe = true; break; }
        }
        if (!appartientALAxe) continue;
        const code = axe === 'etat' ? 'C16' : 'C15';
        constats.push(constatDuComposant(code, 'liaisons', 'corriger', `${lieu}:${axe}`, {
          axe: propriete.nom, valeur: dansLeVariant, token: variable.nom, segment: dansLeToken,
          champ: liaison.champ,
          ...(liaison.surcharge ? { surcharge: liaison.surcharge.id } : {}),
          ...(liaison.indice === undefined ? {} : { indice: liaison.indice }),
          ...(liaison.plage ? { plageDebut: liaison.plage.debut, plageFin: liaison.plage.fin } : {}),
        }, [variant.id], [layer.id]));
      }
      const role = roleDuToken(token);
      const admis = rolesAdmisDuLayer(layer, liaison.champ, liaison.plage, liaison.surcharge);
      // `inverse` qualifie un fond inversé, il ne dit rien du layer qu'il colore (Q-F3-3).
      // Un layer que son nom désigne accepte le token qui vise la variable du thème de ce rôle.
      const tenuParLeTheme = admis?.length === 1 && (admis[0] === 'divider' || admis[0] === 'ring') && viseLeRoleDuTheme(catalogue, variable, admis[0]);
      if (role && role !== 'inverse' && admis && !admis.includes(role) && !tenuParLeTheme && !plageDuCalqueEntier(layer, liaison)) {
        constats.push(constatDuComposant('C17', 'liaisons', 'corriger', lieu, {
          token: variable.nom, role, attendu: admis[0], champ: liaison.champ, chemin: cheminDuCalque(variant, layer, liaison.surcharge),
          ...(liaison.surcharge ? { surcharge: liaison.surcharge.id, calque: liaison.surcharge.nom } : {}),
          ...(liaison.indice === undefined ? {} : { indice: liaison.indice }),
          ...(liaison.plage ? { plageDebut: liaison.plage.debut, plageFin: liaison.plage.fin } : {}),
        }, [variant.id], [layer.id]));
      }
    } else if (!token) {
      const collection = collectionParCle(catalogue, variable.collection);
      // Une liaison que l'instance tient sans changement de son composant principal n'est pas celle de l'hôte (Q-F3-8).
      if (collection?.role === 'components' && liaison.provenance !== 'composant-principal' && liaison.provenance !== 'style'
        && !estDuComposant(cheminDansLaCollection(variable, catalogue).join('/'), releve.jeu.nom) && !tenueParLaDependance(layer, liaison, variable.nom)) {
        constats.push(constatDuComposant('C19', 'liaisons', 'corriger', lieu, { token: variable.nom, composant: releve.jeu.nom }, [variant.id], [layer.id]));
      }
    }
    const attendue = catalogue.architecture === 'libre' || liaison.champ === 'fills' || liaison.champ === 'strokes' ? porteeAttendue(layer, liaison) : undefined;
    if (attendue && variable.scopes?.length && !porteeCompatible(variable.scopes, attendue)) {
      constats.push(constatDuComposant('C18', 'liaisons', 'verifier', lieu, {
        token: variable.nom, champ: liaison.champ, portee: attendue,
      }, [variant.id], [layer.id]));
    }
  }
  const fratrie = yield* ecartsDeFratrie(releve, catalogue);
  return [...constats, ...fratrie];
}
