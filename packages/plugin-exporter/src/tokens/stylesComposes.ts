/** Les copies de styles deviennent des composés DTCG ; la résolution des variables reste dans exportTokens. */
import { chasseDuStyle, estStyleItalique, EXTENSION_STYLE_FIGMA, GROUPE_STYLES_TOKENS, poidsDeGraisse, type DimensionDeToken } from '@ucm-kit/core/format';
import { champsEnDurDuStyle, CHAMPS_DES_STYLES, jugeeCommeUcm } from '@ucm-kit/core/referentiel';
import { joinTokenPath, firstVariableAlias } from 'ucm-plugin-socle/src/composant/variables';
import { noterLesParties, pointDe } from 'ucm-plugin-socle/src/composant/contract/localisation';
import { ecartDeLOmbre, libelleDeFusion } from 'ucm-plugin-socle/src/composant/contract/effectStyles';
import type { LectureDesVariables, DtcgLeaf as Feuille } from './exportTokens';
import type { StyleDeTexteCopie, EffetCopie } from './instantane';

/** `reference`, `type` et `nom` sont ceux de la variable publiée que le champ cite. */
export type ChampDeStyleResolu = { reference?: string; type?: string; nom?: string; valeur: unknown; constante: boolean; conservable: boolean };
type PortDesStyles = {
  resoudre(alias: VariableAlias, convertir?: (valeur: unknown) => unknown): ChampDeStyleResolu;
  couleur(valeur: RGB | RGBA): unknown;
  inserer(chemin: string, feuille: Feuille): boolean;
};

/** Un effet ou une peinture masqués ne se rendent pas : ni leur valeur ni leurs liaisons ne se publient. */
const estVisible = (element: unknown): boolean => (element as { visible?: boolean } | null)?.visible !== false;

/** Les copies contiennent aussi les liaisons des effets et des arrêts, hors des variables locales. */
export function aliasDesStyles(styles: Pick<LectureDesVariables, 'stylesDeTexte' | 'stylesDEffet' | 'stylesDePeinture'>): VariableAlias[] {
  const resultat = new Map<string, VariableAlias>();
  const visiter = (valeur: unknown): void => {
    if (!estVisible(valeur)) return;
    const alias = firstVariableAlias(valeur);
    if (alias) { resultat.set(alias.id, alias); return; }
    if (valeur && typeof valeur === 'object') for (const enfant of Object.values(valeur)) visiter(enfant);
  };
  visiter(styles.stylesDeTexte); visiter(styles.stylesDEffet); visiter(styles.stylesDePeinture);
  return [...resultat.values()];
}

export function aDesStylesAConstruire(lecture: LectureDesVariables): boolean {
  return stylesAConstruire(lecture).some(([, styles]) => styles.length > 0);
}

/** Un style dont tout est masqué ne donne aucun token : il ne compte pas, sinon un fichier vide se livre sans refus. */
export function stylesAConstruire(lecture: LectureDesVariables) {
  return [
    ['typography', (lecture.stylesDeTexte ?? []).filter(style => style.fontName || style.fontSize !== undefined)],
    ['shadow', (lecture.stylesDEffet ?? []).filter(style => style.effects.some(estVisible))],
    ['gradient', (lecture.stylesDePeinture ?? []).filter(style => style.paints.some(p => estVisible(p) && !peintureHorsPerimetre(p.type)))],
  ] as const;
}

const peintureHorsPerimetre = (type: string) => ['SOLID', 'IMAGE', 'VIDEO', 'EMOJI', 'PATTERN'].includes(type);

const px = (value: number): DimensionDeToken => ({ value, unit: 'px' });
const nombre = (valeur: unknown): valeur is number => typeof valeur === 'number' && Number.isFinite(valeur);

/** Le manque d'un champ en dur en structure libre : la carte de sa sorte de styles le compte en une mention. */
export const MANQUE_EN_DUR_A_VERIFIER = 'sa valeur est en dur, à vérifier.';

/** La sorte de styles qui porte le champ d'une phrase « Style « nom », champ : … » : deux sortes peuvent avoir un style du même nom. `null` quand le champ ne la dit pas. */
export function sorteDuChampDeStyle(champ: string): 'typography' | 'shadow' | 'gradient' | null {
  if (/^effet \d/.test(champ)) return 'shadow';
  if (/^(?:arrêt \d|peinture)/.test(champ)) return 'gradient';
  return CHAMPS_DES_STYLES.texte.some(({ libelle }) => champ.startsWith(libelle)) ? 'typography' : null;
}

/** Le chemin d'un style dans le fichier de tokens. */
export const cheminDuStyle = (sorte: string, nom: string): string => joinTokenPath(`${GROUPE_STYLES_TOKENS}/${sorte}`, nom);

export function construireLesStyles(lecture: LectureDesVariables, port: PortDesStyles, warnings: string[]): void {
  type Style = { name: string; description?: string };
  let style: Style;
  let refuse = false;
  const constater = (champ: string, manque: string, action: string, bloquant = true) => {
    const point = pointDe(`Style « ${style.name} »`, { famille: 'fichier', champ, manque,
      impact: bloquant ? 'La publication de ce style est refusée.' : 'Le développeur recevra une valeur indépendante des variables.', action });
    warnings.push(noterLesParties(warnings, { ...point, ...(bloquant ? { severite: 'danger' as const } : {}) }));
    if (bloquant) refuse = true;
  };
  const enUcm = lecture.structure !== undefined && jugeeCommeUcm(lecture.structure);
  const valeurEnDur = (champ: string) => constater(champ,
    enUcm ? 'sa valeur est en dur.' : MANQUE_EN_DUR_A_VERIFIER,
    'Liez ce champ à une variable dans Figma, puis actualisez dans le plugin.', enUcm);
  const noterLesChampsEnDur = (sorte: keyof typeof CHAMPS_DES_STYLES, valeurs: Record<string, unknown>, liaisons: object, prefixe = '') => {
    for (const champ of champsEnDurDuStyle(sorte, valeurs, Object.keys(liaisons))) valeurEnDur(`${prefixe}${champ.libelle}`);
  };
  const perdre = (champ: string) => constater(champ, 'sa valeur change entre les modes et ne peut pas être conservée.',
    'Liez ce champ à une variable publiée qui conserve ses valeurs dans chaque mode, puis actualisez dans le plugin.');
  const illisible = (champ: string) => constater(champ, 'sa valeur est illisible.',
    'Vérifiez ce champ dans Figma, puis actualisez dans le plugin.');
  const lie = (champ: string, liaison: VariableAlias, convertir?: (valeur: unknown) => unknown) => {
    const resultat = port.resoudre(liaison, convertir);
    if (!resultat.conservable) perdre(champ);
    if (resultat.valeur === undefined || resultat.valeur === null) constater(champ, 'sa variable ne donne aucune valeur lisible.',
      'Liez ce champ à une variable lisible dans Figma, puis actualisez dans le plugin.');
    return resultat;
  };
  /** Une longueur ne cite qu'un token `dimension` : citée, une variable publiée en `number` (opacité, z-index, graisse) donnerait 0.2 au lieu de 20 px. */
  const exigerUneLongueur = (champ: string, resultat: ChampDeStyleResolu | undefined) => {
    // TODO(texte)
    if (resultat?.reference && resultat.type === 'number') constater(champ, `sa variable « ${resultat.nom ?? ''} » donne un nombre sans unité dans le fichier de tokens. Ce champ attend une longueur.`,
      'Liez ce champ à une autre variable ou donnez à cette variable le scope du champ dans la fenêtre Variables de Figma, puis actualisez dans le plugin.');
  };
  const champ = (nom: string, brute: unknown, liaison: VariableAlias | undefined, convertir: (valeur: any) => unknown = (v) => v, longueur = convertir === px) => {
    if (!liaison) {
      if (brute === undefined || brute === null || typeof brute === 'number' && !nombre(brute)) {
        illisible(nom);
        return null;
      }
      return convertir(brute);
    }
    const resultat = lie(nom, liaison);
    if (resultat.valeur === undefined || resultat.valeur === null) return null;
    if (longueur) exigerUneLongueur(nom, resultat);
    return resultat.reference ?? convertir(resultat.valeur);
  };
  const publier = (sorte: string, valeur: unknown, extension: Record<string, unknown> = {}) => {
    if (refuse) return;
    const feuille: Feuille = { $type: sorte, $value: valeur };
    if (style.description) feuille.$description = style.description;
    if (Object.keys(extension).length) feuille.$extensions = { [EXTENSION_STYLE_FIGMA]: extension };
    if (!port.inserer(cheminDuStyle(sorte, style.name), feuille)) constater('nom',
      'son chemin normalisé est déjà occupé par un style ou un dossier.',
      'Renommez ce style ou son dossier dans Figma, puis actualisez dans le plugin.');
  };
  const commencer = (source: Style) => { style = source; refuse = false; };

  for (const texte of lecture.stylesDeTexte) {
    commencer(texte);
    // Une copie qui ne porte que des liaisons ne définit aucun composé.
    if (!texte.fontName && texte.fontSize === undefined) continue;
    const liaisons = texte.boundVariables ?? {};
    noterLesChampsEnDur('texte', { ...texte, fontFamily: texte.fontName?.family, fontStyle: texte.fontName?.style }, liaisons);
    const extension: Record<string, unknown> = {};
    const fontFamily = champ('famille de police', texte.fontName?.family, liaisons.fontFamily);
    const fontSize = champ('taille', texte.fontSize, liaisons.fontSize, px);
    const tailleLiee = liaisons.fontSize ? port.resoudre(liaisons.fontSize) : undefined;
    const taille = tailleLiee?.valeur ?? texte.fontSize;
    const poidsLie = liaisons.fontWeight ?? liaisons.fontStyle;
    let fontWeight: unknown;
    let nomDeGraisse: unknown = texte.fontName?.style;
    let graisseCitee = false;
    if (poidsLie) {
      const resultat = lie('style de police', poidsLie, (v) => nombre(v) ? v : poidsDeGraisse(v) ?? v);
      nomDeGraisse = resultat.valeur;
      if (resultat.type === 'number' && resultat.reference) { fontWeight = resultat.reference; graisseCitee = true; }
      else {
        fontWeight = resultat.valeur;
        if (!resultat.constante) perdre('style de police');
        // Variable écartée (D2) : le nom du style de police reste, comme la référence qu'aurait écrite l'export complet.
        // Une graisse en nombre, publiée en `dimension` sans son scope, n'est pas un style de police : `fontStyle` ne la cite pas.
        const nom = port.resoudre(poidsLie).valeur;
        if (typeof nom === 'string' && (poidsLie === liaisons.fontStyle || !liaisons.fontStyle)) {
          extension.fontStyle = resultat.reference ?? nom;
          // La conversion en graisse ramène Regular et Italic au même poids : le nom du style se compare avec son italique et sa chasse.
          const lu = port.resoudre(poidsLie, (v) => [nombre(v) ? v : poidsDeGraisse(v) ?? v, estStyleItalique(v), chasseDuStyle(v)]);
          if (!lu.conservable && resultat.constante) perdre('style de police');
        }
      }
    } else {
      fontWeight = poidsDeGraisse(texte.fontName?.style);
      if (texte.fontName?.style !== undefined && texte.fontName.style !== 'Regular') extension.fontStyle = texte.fontName.style;
    }
    // Une graisse liée porte le poids seul. L'italique et la chasse se lisent dans le style de police : sa variable quand
    // elle est liée à côté d'une graisse, sinon le nom Figma du style.
    if (extension.fontStyle === undefined && liaisons.fontWeight && liaisons.fontStyle) {
      const style = lie('style de police', liaisons.fontStyle);
      if (style.reference) extension.fontStyle = style.reference;
      else if (estStyleItalique(style.valeur) || chasseDuStyle(style.valeur) !== null) extension.fontStyle = style.valeur;
    }
    const nomDuStyle = texte.fontName?.style;
    if (extension.fontStyle === undefined && (estStyleItalique(nomDuStyle) || chasseDuStyle(nomDuStyle) !== null)) extension.fontStyle = nomDuStyle;
    if (!graisseCitee && !nombre(fontWeight)) constater('style de police', `le nom « ${nomDeGraisse ?? ''} » ne donne aucune graisse connue.`,
      'Choisissez un style de police dont la graisse est reconnue, puis actualisez dans le plugin.');
    let lineHeight: unknown;
    if (texte.lineHeight?.unit === 'AUTO') constater('interligne', 'la valeur « Auto » ne peut pas être publiée.',
      'Choisissez un interligne en pixels ou en pourcentage dans Figma, puis actualisez dans le plugin.');
    else {
      const liaison = liaisons.lineHeight;
      const hauteur = liaison ? lie('interligne', liaison) : undefined;
      const brute = hauteur?.valeur ?? (texte.lineHeight as { value?: number })?.value;
      if (!texte.lineHeight || !nombre(brute)) illisible('interligne');
      if (texte.lineHeight?.unit === 'PIXELS') {
        exigerUneLongueur('interligne', hauteur);
        if (!nombre(brute) || !nombre(taille) || taille <= 0) constater('interligne', 'le rapport entre la hauteur et la taille est illisible.',
          'Vérifiez la taille et l’interligne du style dans Figma, puis actualisez dans le plugin.');
        else lineHeight = brute / taille;
        extension.lineHeight = { unit: 'PIXELS', value: hauteur?.reference ?? brute };
        if (hauteur && !hauteur.constante || brute !== 0 && tailleLiee && !tailleLiee.constante) perdre('interligne');
      } else {
        lineHeight = nombre(brute) ? brute / 100 : null;
        if (hauteur && !hauteur.constante) perdre('interligne');
      }
    }
    const espacement = texte.letterSpacing;
    const espacementLie = liaisons.letterSpacing ? lie('espacement des lettres', liaisons.letterSpacing) : undefined;
    const espace = espacementLie?.valeur ?? espacement?.value;
    if (!espacement || !nombre(espace)) illisible('espacement des lettres');
    let letterSpacing: unknown;
    if (espacement?.unit === 'PIXELS') {
      exigerUneLongueur('espacement des lettres', espacementLie);
      letterSpacing = espacementLie?.reference ?? px(espace as number);
    } else {
      letterSpacing = px((taille as number) * (espace as number) / 100);
      if (espacementLie && !espacementLie.constante || espace !== 0 && tailleLiee && !tailleLiee.constante) perdre('espacement des lettres');
    }
    if (espacement && (espacement.value !== 0 || espacementLie)) extension.letterSpacing = { unit: espacement.unit, value: espacementLie?.reference ?? espace };
    for (const [cle, defaut] of [['textCase', 'ORIGINAL'], ['textDecoration', 'NONE'], ['paragraphSpacing', 0], ['paragraphIndent', 0], ['leadingTrim', 'NONE']] as const) {
      const valeur = texte[cle];
      const liaison = liaisons[cle as keyof typeof liaisons];
      if (liaison) extension[cle] = champ(cle === 'paragraphSpacing' ? 'espacement des paragraphes' : 'retrait des paragraphes', valeur, liaison, undefined, true);
      else if (valeur !== undefined && valeur !== defaut) {
        extension[cle] = valeur;
      }
    }
    publier('typography', { fontFamily, fontSize, fontWeight, lineHeight, letterSpacing }, extension);
  }

  const couleur = (brute: RGB | RGBA | undefined, liaison: VariableAlias | undefined, nom: string) => champ(nom, brute, liaison, (v) => port.couleur(v));
  const construireOmbre = (effet: EffetCopie, rang: number) => {
    const nom = `effet ${rang + 1}`;
    if (effet.type !== 'DROP_SHADOW' && effet.type !== 'INNER_SHADOW') {
      const manque = effet.type === 'LAYER_BLUR' ? 'le flou de calque ne peut pas être publié.'
        : effet.type === 'BACKGROUND_BLUR' ? 'le flou d’arrière-plan ne peut pas être publié.' : `le type « ${effet.type} » ne peut pas être publié.`;
      constater(nom, manque, 'Retirez cet effet ou remplacez-le par une ombre dans Figma, puis actualisez dans le plugin.');
      return null;
    }
    const ecart = ecartDeLOmbre(effet);
    if (ecart) {
      constater(nom, ecart.propriete === 'blendMode' ? `son mode de fusion « ${ecart.fusion} » ne peut pas être publié.` : 'l’ombre visible derrière les zones transparentes ne peut pas être publiée.',
        ecart.propriete === 'blendMode' ? 'Choisissez le mode de fusion Normal pour cette ombre dans Figma, puis actualisez dans le plugin.'
          : 'Décochez « Show behind transparent areas » sur cette ombre dans Figma, puis actualisez dans le plugin.');
      return null;
    }
    const b = effet.boundVariables ?? {};
    noterLesChampsEnDur('ombre', { ...effet, offsetX: effet.offset?.x, offsetY: effet.offset?.y, spread: effet.spread ?? 0 }, b, `${nom}, `);
    return { color: couleur(effet.color, b.color, `${nom}, couleur`),
      offsetX: champ(`${nom}, décalage horizontal`, effet.offset?.x, b.offsetX, px),
      offsetY: champ(`${nom}, décalage vertical`, effet.offset?.y, b.offsetY, px),
      blur: champ(`${nom}, flou`, effet.radius, b.radius, px),
      spread: champ(`${nom}, étalement`, effet.spread ?? 0, b.spread, px), inset: effet.type === 'INNER_SHADOW' };
  };
  for (const effet of lecture.stylesDEffet) {
    commencer(effet);
    // Un effet masqué ne se rend pas : il ne se publie pas et n'avertit pas, comme dans le contrat.
    // Le rang d'un constat reste celui de la liste complète, masqués compris, que le designer voit dans Figma.
    const ombres = effet.effects.map((e, rang) => (estVisible(e) ? construireOmbre(e, rang) : undefined))
      .filter((ombre) => ombre !== undefined);
    if (ombres.length) publier('shadow', ombres);
  }
  for (const peinture of lecture.stylesDePeinture) {
    commencer(peinture);
    const peintures = peinture.paints.filter(estVisible);
    const degrades = peintures.filter((p) => p.type.startsWith('GRADIENT_'));
    for (const p of peintures) if (!peintureHorsPerimetre(p.type) && !['GRADIENT_LINEAR', 'GRADIENT_RADIAL', 'GRADIENT_ANGULAR', 'GRADIENT_DIAMOND'].includes(p.type)) {
      constater('peinture', `le type « ${p.type} » ne peut pas être publié.`, 'Remplacez cette peinture par un dégradé pris en charge dans Figma, puis actualisez dans le plugin.');
    }
    if (!degrades.length) continue;
    if (peintures.length !== 1) {
      constater('peinture', 'plusieurs peintures ne peuvent pas former un seul dégradé.', 'Gardez un seul dégradé dans ce style Figma, puis actualisez dans le plugin.');
      continue;
    }
    const degrade = degrades[0];
    // La copie d'un dégradé que Figma rend incomplet ne garde que son type (`copierUnePeinture`).
    if (!degrade.gradientStops?.length) { illisible('peinture'); continue; }
    if (degrade.blendMode !== undefined && degrade.blendMode !== 'NORMAL') {
      constater('peinture', `son mode de fusion « ${libelleDeFusion(degrade.blendMode)} » ne peut pas être publié.`,
        'Choisissez le mode de fusion Normal pour ce dégradé dans Figma, puis actualisez dans le plugin.');
      continue;
    }
    // Le format n'a pas d'opacité de dégradé : la publier sans elle changerait le rendu.
    if (degrade.opacity !== undefined && degrade.opacity !== 1) constater('peinture', 'l’opacité du dégradé ne peut pas être publiée.',
      'Remplacez l’opacité du dégradé par 100 % et portez la transparence dans les couleurs de ses arrêts, puis actualisez dans le plugin.');
    const arrets = degrade.gradientStops.map((arret, rang) => {
      if (!nombre(arret.position)) illisible(`arrêt ${rang + 1}, position`);
      noterLesChampsEnDur('ombre', { color: arret.color }, arret.boundVariables ?? {}, `arrêt ${rang + 1}, `);
      return { color: couleur(arret.color, arret.boundVariables?.color, `arrêt ${rang + 1}, couleur`), position: arret.position };
    });
    publier('gradient', arrets, { gradientType: degrade.type, gradientTransform: degrade.gradientTransform });
  }
}
