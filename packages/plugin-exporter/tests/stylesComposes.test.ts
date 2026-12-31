/** Les styles inventés éprouvent les conversions du format 4 sur le calcul partagé. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { etatDuFormatDeTokens, EXTENSION_STYLE_FIGMA, poidsDeGraisse, resoudreReferencesDtcg, referencesDtcgDansValeur } from '@ucm-kit/core/format';
import { construireLesTokens, type LectureDesVariables } from '../src/tokens/exportTokens';
import { instantaneDeLaLecture, serialiserLInstantane, rehydraterLInstantane, copierLesStylesDEffet, copierLesStylesDePeinture } from '../src/tokens/instantane';
import { cocherUneCollection, cocherUneLibrary, rapprocherLeChoix } from '../src/tokens/choix';
import { releverLesCollections } from '../src/tokens/collections';
import { alias, collection, collectionDistante, extension, variable, variableDistante, rgba, texteInvente as texte } from './fichierDeVariables';
import { referencesAbsentes, indexerTokensDtcg, valeurDansLeContexte } from '@ucm-kit/core/lecteurs/navigateur';
import { lectureDuFichier } from './aides/lectureDuFichier';
import { garderLExportFiltre } from '../src/tokens/garde';
import { CHAMPS_DES_STYLES } from '@ucm-kit/core/referentiel';
import { styleADesChampsEnDur, type StyleLocalLu } from '@ucm-kit/core/controles';

const px = (value: number) => ({ value, unit: 'px' });
const ombre = (champs: Partial<DropShadowEffect | InnerShadowEffect> = {}) => ({
  type: 'DROP_SHADOW', color: rgba(0, 0, 0, 0.3), offset: { x: 1, y: 4 }, radius: 8, spread: 2,
  visible: true, blendMode: 'NORMAL', ...champs,
} as DropShadowEffect);
function lecture(style = texte()) {
  const c = collection('mesures', 'Mesures', ['Clair', 'Sombre']);
  const variables = [variable(c, 'taille', 'taille', 'FLOAT', [20, 24])];
  return lectureDuFichier({ collections: [c], variables, textStyles: [style] });
}
function sortie(l: LectureDesVariables, choix?: Parameters<typeof construireLesTokens>[1]) {
  const exporte = construireLesTokens(l, choix);
  return { ...exporte, document: JSON.parse(exporte.content), points: [...exporte.parties.values()] };
}
const feuille = (l: LectureDesVariables) => sortie(l).document.styles.typography['écrans'].corps;

const valeursDesChamps = {
  fontFamily: 'Orbe', fontStyle: 'Regular', fontWeight: 400, fontSize: 20,
  lineHeight: 150, letterSpacing: 10, paragraphSpacing: 8, paragraphIndent: 4,
  color: rgba(0, 0, 0, 0.3), offsetX: 1, offsetY: 4, radius: 8, spread: 2,
};
function comparerLesLecteurs(sorte: 'texte' | 'ombre', sansLiaison?: readonly string[], options: {
  paragraphesNuls?: boolean; liaisonDeGraisse?: string; texte?: Partial<TextStyle>; ombre?: Partial<DropShadowEffect>; structure?: 'ucm' | 'libre';
} = {}) {
  const { paragraphesNuls = false, liaisonDeGraisse = 'fontStyle', texte: champsDeTexte = {}, ombre: champsDOmbre = {}, structure = 'libre' } = options;
  const c = collection('mesures', 'Mesures', ['Clair']);
  const champs = CHAMPS_DES_STYLES[sorte].flatMap(champ => [...champ.liaisons]);
  const liaisons = Object.fromEntries(champs.filter(champ =>
    !sansLiaison?.includes(champ) && (!['fontStyle', 'fontWeight'].includes(champ) || champ === liaisonDeGraisse),
  ).map(champ => [champ, alias(champ)]));
  const variables = champs.map(champ => {
    const valeur = valeursDesChamps[champ as keyof typeof valeursDesChamps];
    return variable(c, champ, champ, typeof valeur === 'string' ? 'STRING' : typeof valeur === 'number' ? 'FLOAT' : 'COLOR', [valeur]);
  });
  const source = texte({ boundVariables: liaisons, letterSpacing: { unit: 'PERCENT', value: 10 }, paragraphSpacing: paragraphesNuls ? 0 : 8, paragraphIndent: paragraphesNuls ? 0 : 4, ...champsDeTexte });
  const effet = ombre({ boundVariables: liaisons, ...champsDOmbre });
  const l = lectureDuFichier({ collections: [c], variables, textStyles: sorte === 'texte' ? [source] : [] });
  l.structure = structure;
  if (sorte === 'ombre') l.stylesDEffet = [{ id: 'ombre', key: 'ombre', name: 'Reliefs/Carte', description: '', boundVariables: {}, effects: [effet] }];
  const lu: StyleLocalLu = sorte === 'texte' ? {
    sorte, id: source.id, nom: source.name, famille: source.fontName.family, graisse: source.fontName.style,
    taille: source.fontSize,
    interligne: source.lineHeight && { unite: source.lineHeight.unit, valeur: 'value' in source.lineHeight ? source.lineHeight.value : undefined },
    espacement: source.letterSpacing && { unite: source.letterSpacing.unit, valeur: source.letterSpacing.value },
    espacementDesParagraphes: source.paragraphSpacing, retraitDesParagraphes: source.paragraphIndent, liees: Object.keys(liaisons),
  } : {
    sorte, id: 'ombre', nom: 'Reliefs/Carte', effets: [{ type: effet.type, couleur: effet.color, x: effet.offset.x, y: effet.offset.y,
      flou: effet.radius, etalement: effet.spread, liees: Object.keys(liaisons) }],
  };
  const resultat = sortie(l);
  return { kit: styleADesChampsEnDur(lu), mentions: resultat.points.filter(point => point.titre.includes('sa valeur est en dur')), resultat };
}

test('chaque champ du référentiel est en dur pour les deux lecteurs', async t => {
  assert.ok(CHAMPS_DES_STYLES, 'le kit publie la liste commune');
  for (const sorte of ['texte', 'ombre'] as const) for (const champ of CHAMPS_DES_STYLES[sorte]) {
    await t.test(`${sorte}, ${champ.champ}`, () => {
      const { kit, mentions, resultat } = comparerLesLecteurs(sorte, champ.liaisons);
      assert.equal(kit, true);
      assert.equal(mentions.length, 1);
      assert.notEqual(mentions[0].severite, 'danger');
      assert.ok(resultat.document.styles);
    });
  }
});
test('un style entièrement lié ne donne aucune mention dans les deux lecteurs', () => {
  for (const sorte of ['texte', 'ombre'] as const) for (const liaison of ['fontStyle', 'fontWeight']) {
    const { kit, mentions } = comparerLesLecteurs(sorte, undefined, { liaisonDeGraisse: liaison });
    assert.equal(kit, false);
    assert.deepEqual(mentions, []);
  }
});
test('les paragraphes à zéro ne sont en dur pour aucun lecteur', () => {
  const { kit, mentions } = comparerLesLecteurs('texte', ['paragraphSpacing', 'paragraphIndent'], { paragraphesNuls: true });
  assert.equal(kit, false);
  assert.deepEqual(mentions, []);
});
for (const unit of ['PIXELS', 'PERCENT'] as const) test(`l’espacement des lettres à zéro ${unit} n’est en dur pour aucun lecteur`, () => {
  for (const structure of ['libre', 'ucm'] as const) {
    const { kit, mentions, resultat } = comparerLesLecteurs('texte', ['letterSpacing'], { structure, texte: { letterSpacing: { unit, value: 0 } } });
    assert.equal(kit, false);
    assert.deepEqual(mentions, []);
    assert.ok(resultat.points.every(point => point.severite !== 'danger'));
    assert.deepEqual(resultat.document.styles.typography['écrans'].corps.$value.letterSpacing, px(0));
  }
});
for (const champ of ['offsetX', 'offsetY', 'radius', 'spread'] as const) test(`une ombre avec ${champ} à zéro n’est en dur pour aucun lecteur`, () => {
  const valeur = champ === 'offsetX' ? { offset: { x: 0, y: 4 } } : champ === 'offsetY' ? { offset: { x: 1, y: 0 } } : { [champ]: 0 };
  for (const structure of ['libre', 'ucm'] as const) {
    const { kit, mentions, resultat } = comparerLesLecteurs('ombre', [champ], { structure, ombre: valeur });
    assert.equal(kit, false);
    assert.deepEqual(mentions, []);
    assert.ok(resultat.points.every(point => point.severite !== 'danger'));
    const cle = champ === 'radius' ? 'blur' : champ;
    assert.deepEqual(resultat.document.styles.shadow.reliefs.carte.$value[0][cle], px(0));
  }
});
for (const texte of [{ fontSize: 0 }, { lineHeight: { unit: 'PIXELS' as const, value: 0 } }, { lineHeight: { unit: 'PERCENT' as const, value: 0 } }]) {
  test(`la mesure de texte à zéro ${JSON.stringify(texte)} n’est en dur pour aucun lecteur`, () => {
    for (const structure of ['libre', 'ucm'] as const) {
      const { kit, mentions, resultat } = comparerLesLecteurs('texte', Object.keys(texte), { texte, structure });
      assert.equal(kit, false);
      assert.deepEqual(mentions, []);
      assert.ok(resultat.points.every(point => point.severite !== 'danger'));
      const valeur = resultat.document.styles.typography['écrans'].corps.$value;
      if (texte.fontSize === 0) assert.deepEqual(valeur.fontSize, px(0));
      else assert.equal(valeur.lineHeight, 0);
    }
  });
}
for (const [champ, libelle] of [['lineHeight', 'interligne'], ['letterSpacing', 'espacement des lettres']] as const) {
  for (const valeur of [undefined, { unit: 'PERCENT' as const, value: Number.NaN }]) {
    test(`${champ} ${valeur ? 'non fini' : 'absent'} reste illisible sans être en dur`, () => {
      const { kit, mentions, resultat } = comparerLesLecteurs('texte', [champ], { texte: { [champ]: valeur } });
      assert.equal(kit, false);
      assert.deepEqual(mentions, []);
      assert.ok(resultat.points.some(point => point.severite === 'danger' && point.titre.includes(libelle) && point.titre.includes('illisible')));
    });
  }
}
test('un interligne Auto bloque dans l’Exporter sans être en dur pour aucun lecteur', () => {
  const { kit, mentions, resultat } = comparerLesLecteurs('texte', ['lineHeight'], { texte: { lineHeight: { unit: 'AUTO' } } });
  assert.equal(kit, false);
  assert.deepEqual(mentions, []);
  assert.ok(resultat.points.some(point => point.severite === 'danger' && point.titre.includes('Auto')));
});
for (const valeur of [undefined, Number.NaN]) for (const sorte of ['texte', 'ombre'] as const) {
  test(`la dimension requise ${sorte} ${valeur === undefined ? 'absente' : 'non finie'} reste illisible sans être en dur`, () => {
    const champ = sorte === 'texte' ? 'fontSize' : 'radius';
    const options = sorte === 'texte' ? { texte: { fontSize: valeur } } : { ombre: { radius: valeur } };
    const { kit, mentions, resultat } = comparerLesLecteurs(sorte, [champ], options);
    assert.equal(kit, false);
    assert.deepEqual(mentions, []);
    assert.ok(resultat.points.some(point => point.severite === 'danger' && point.titre.includes('illisible')));
  });
}
function bloquant(l: LectureDesVariables, champ: string, nom = 'Écrans/Corps') {
  const point = sortie(l).points.find((p) => p.severite === 'danger' && p.titre.includes(nom) && p.titre.includes(champ));
  assert.ok(point, `constat bloquant de ${nom}, ${champ}`);
  assert.match(point.action, /^(Choisissez|Décochez|Liez|Remplacez|Retirez|Vérifiez|Relancez)/);
  return;
}

test('taille en px, chemin normalisé et description', () => {
  const f = feuille(lecture());
  assert.equal(f.$type, 'typography');
  assert.deepEqual(f.$value.fontSize, px(20));
  assert.equal(f.$description, 'Texte inventé');
});
test('taille liée à une variable publiée', () => {
  assert.equal(feuille(lecture(texte({ boundVariables: { fontSize: alias('taille') } }))).$value.fontSize, '{mesures.taille}');
});
test('une longueur liée à une variable publiée sans unité bloque le style (audit exporter-tokens-calcul-021)', () => {
  const c = collection('mesures', 'Mesures', ['Clair']);
  const avec = (style: ReturnType<typeof texte>, scopes?: VariableScope[]) => {
    const taille = { ...variable(c, 'taille', 'opacity/taille', 'FLOAT', [20]), ...(scopes ? { scopes } : {}) } as Variable;
    return lectureDuFichier({ collections: [c], variables: [taille], textStyles: [style] });
  };
  const styles = {
    taille: texte({ boundVariables: { fontSize: alias('taille') } }),
    'espacement des lettres': texte({ letterSpacing: { unit: 'PIXELS', value: 20 }, boundVariables: { letterSpacing: alias('taille') } }),
    interligne: texte({ lineHeight: { unit: 'PIXELS', value: 20 }, boundVariables: { lineHeight: alias('taille') } }),
  };
  for (const [champ, style] of Object.entries(styles)) {
    bloquant(avec(style), champ);
    assert.match(JSON.stringify(sortie(avec(style)).points), /opacity\/taille/, 'le constat nomme la variable');
  }
  assert.equal(feuille(avec(styles.taille, ['FONT_SIZE'])).$value.fontSize, '{mesures.opacity.taille}', 'un scope de longueur publie la variable en dimension');
});
test('interligne en px, rapport et mesure Figma', () => {
  const f = feuille(lecture(texte({ lineHeight: { unit: 'PIXELS', value: 30 } })));
  assert.equal(f.$value.lineHeight, 1.5);
  assert.deepEqual(f.$extensions[EXTENSION_STYLE_FIGMA].lineHeight, { unit: 'PIXELS', value: 30 });
});
test('interligne en pourcentage', () => assert.equal(feuille(lecture()).$value.lineHeight, 1.5));
test('interligne Auto bloque avec son geste', () => bloquant(lecture(texte({ lineHeight: { unit: 'AUTO' } })), 'interligne'));
test('espacement des lettres en pourcentage', () => {
  const f = feuille(lecture(texte({ letterSpacing: { unit: 'PERCENT', value: -2 } })));
  assert.deepEqual(f.$value.letterSpacing, px(-0.4));
  assert.deepEqual(f.$extensions[EXTENSION_STYLE_FIGMA].letterSpacing, { unit: 'PERCENT', value: -2 });
});
test('espacement des lettres en pixels', () => assert.deepEqual(feuille(lecture(texte({ letterSpacing: { unit: 'PIXELS', value: 2 } }))).$value.letterSpacing, px(2)));
for (const style of ['Bold', 'Bold ']) test(`graisse ${JSON.stringify(style)} donne 700`, () => {
  assert.equal(feuille(lecture(texte({ fontName: { family: 'Orbe', style } }))).$value.fontWeight, 700);
});
const stylesItaliques: [string, number][] = [['Bold Italic', 700], ['Italic', 400], ['Regular Italic', 400], ['SemiBoldItalic', 600], ['Oblique', 400]];
for (const [style, poids] of stylesItaliques) test(`style de police « ${style} » publie ${poids} et son italique`, () => {
  const s = sortie(lecture(texte({ fontName: { family: 'Orbe', style } })));
  assert.deepEqual(s.points.filter((p) => p.severite === 'danger').map((p) => p.titre), []);
  const f = s.document.styles.typography['écrans'].corps;
  assert.equal(f.$value.fontWeight, poids);
  assert.equal(f.$extensions[EXTENSION_STYLE_FIGMA].fontStyle, style);
});
test('un nom italique inconnu garde son constat', () => bloquant(lecture(texte({ fontName: { family: 'Orbe', style: 'Lunaire Italic' } })), 'style de police'));
test('la graisse publiée d\u2019un style italique est celle que lit le kit', () => {
  for (const style of ['Bold Italic', 'Light Italic', 'Italic']) {
    assert.equal(feuille(lecture(texte({ fontName: { family: 'Orbe', style } }))).$value.fontWeight, poidsDeGraisse(style), style);
  }
});
test('style de police inconnu bloque', () => bloquant(lecture(texte({ fontName: { family: 'Orbe', style: 'Lunaire' } })), 'style de police'));
test('une graisse texte liée inconnue nomme sa valeur sans la dire illisible', () => {
  const l = lecture(texte({ boundVariables: { fontStyle: alias('graisse') } }));
  l.variables.push(variable(l.collections[0], 'graisse', 'style/corps', 'STRING', ['Lunaire', 'Lunaire']));
  const points = sortie(l).points.filter((p) => p.severite === 'danger' && p.titre.includes('style de police'));
  assert.ok(points.some((p) => p.titre.includes('Lunaire')));
  assert.equal(points.some((p) => p.titre.includes('aucune valeur lisible')), false);
});
for (const [nom, reference] of [['font-weight/corps', true], ['style/corps', false]] as const) test(`graisse liée à ${nom}`, () => {
  const l = lecture(texte({ boundVariables: { fontStyle: alias('graisse') } }));
  l.variables.push(variable(l.collections[0], 'graisse', nom, 'STRING', ['Bold', 'Bold ']));
  const f = feuille(l);
  assert.equal(f.$value.fontWeight, reference ? '{mesures.font-weight.corps}' : 700);
  if (!reference) assert.equal(f.$extensions[EXTENSION_STYLE_FIGMA].fontStyle, '{mesures.style.corps}');
});
test('une graisse liée dont un nom est italique reste une chaîne : le poids perdrait l\u2019italique', () => {
  const l = lecture(texte({ boundVariables: { fontStyle: alias('graisse') } }));
  l.variables.push(variable(l.collections[0], 'graisse', 'font-weight/corps', 'STRING', ['Bold Italic', 'Bold Italic']));
  const s = sortie(l);
  assert.deepEqual(s.points.filter((p) => p.severite === 'danger').map((p) => p.titre), []);
  assert.equal(s.document.mesures['font-weight'].corps.$value, 'Bold Italic');
  assert.equal(s.document.styles.typography['écrans'].corps.$value.fontWeight, 700);
});
test('graisse FLOAT publiée en number reste une référence', () => {
  const l = lecture(texte({ boundVariables: { fontWeight: alias('graisse') } }));
  l.variables.push(variable(l.collections[0], 'graisse', 'font-weight/corps', 'FLOAT', [400, 700], ['FONT_WEIGHT']));
  assert.equal(feuille(l).$value.fontWeight, '{mesures.font-weight.corps}');
});
test('une graisse FLOAT citée garde l’italique du style dans son extension', () => {
  const l = lecture(texte({ fontName: { family: 'Orbe', style: 'Bold Italic' }, boundVariables: { fontWeight: alias('graisse') } }));
  l.variables.push(variable(l.collections[0], 'graisse', 'font-weight/corps', 'FLOAT', [700, 700], ['FONT_WEIGHT']));
  const f = feuille(l);
  assert.equal(f.$value.fontWeight, '{mesures.font-weight.corps}');
  assert.equal(f.$extensions[EXTENSION_STYLE_FIGMA].fontStyle, 'Bold Italic');
});
for (const [lien, type, valeur, scope] of [['fontWeight', 'FLOAT', 700, 'FONT_WEIGHT'], ['fontStyle', 'STRING', 'Bold Italic', 'FONT_STYLE']] as const) {
  test(`une graisse liée par ${lien} à une collection décochée garde l’italique du style`, () => {
    const l = lecture(texte({ fontName: { family: 'Orbe', style: 'Bold Italic' }, boundVariables: { [lien]: alias('graisse') } }));
    const cachee = collection('cachee', 'Cachée', ['Mode 1']);
    l.collections.push(cachee);
    l.variables.push(variable(cachee, 'graisse', 'police/lien', type, [valeur as never], [scope]));
    const s = sortie(l, cocherUneCollection(rapprocherLeChoix(releverLesCollections(l), null), 'cachee', false));
    const f = s.document.styles.typography['écrans'].corps;
    assert.equal(f.$value.fontWeight, 700);
    assert.equal(f.$extensions[EXTENSION_STYLE_FIGMA].fontStyle, 'Bold Italic');
  });
}
test('un style de police lié à une variable texte décochée garde sa valeur finale, sans perte pour la garde', () => {
  const l = lecture(texte({ fontName: { family: 'Orbe', style: 'Regular' }, boundVariables: { fontStyle: alias('graisse') } }));
  const cachee = collection('cachee', 'Cachée', ['Mode 1']);
  l.collections.push(cachee);
  l.variables.push(variable(cachee, 'graisse', 'police/style', 'STRING', ['Regular'], ['FONT_STYLE']));
  const complet = sortie(l).document;
  assert.equal(complet.styles.typography['écrans'].corps.$extensions[EXTENSION_STYLE_FIGMA].fontStyle, '{cachée.police.style}');
  const filtre = sortie(l, cocherUneCollection(rapprocherLeChoix(releverLesCollections(l), null), 'cachee', false)).document;
  const f = filtre.styles.typography['écrans'].corps;
  assert.equal(f.$value.fontWeight, 400);
  assert.equal(f.$extensions[EXTENSION_STYLE_FIGMA].fontStyle, 'Regular');
  assert.deepEqual(garderLExportFiltre(filtre, complet).filter((ecart) => ecart.chemin.startsWith('styles.')), []);
});
test('une graisse FLOAT et un style de police liés gardent la référence du style', () => {
  const l = lecture(texte({ fontName: { family: 'Orbe', style: 'Italic' }, boundVariables: { fontWeight: alias('graisse'), fontStyle: alias('style') } }));
  l.variables.push(variable(l.collections[0], 'graisse', 'font-weight/corps', 'FLOAT', [400, 400], ['FONT_WEIGHT']));
  l.variables.push(variable(l.collections[0], 'style', 'style/corps', 'STRING', ['Italic', 'Regular'], ['FONT_STYLE']));
  const f = feuille(l);
  assert.equal(f.$value.fontWeight, '{mesures.font-weight.corps}');
  assert.equal(f.$extensions[EXTENSION_STYLE_FIGMA].fontStyle, '{mesures.style.corps}');
});
test('une graisse publiée en dimension ne prend pas la place du style de police', () => {
  const graisse = { fontWeight: alias('graisse') };
  const avec = (boundVariables: object) => {
    const l = lecture(texte({ fontName: { family: 'Orbe', style: 'Bold Italic' }, boundVariables }));
    // Sans le scope FONT_WEIGHT, un nombre se publie en longueur.
    l.variables.push(variable(l.collections[0], 'graisse', 'poids/corps', 'FLOAT', [700, 700]));
    l.variables.push(variable(l.collections[0], 'style', 'style/corps', 'STRING', ['Italic', 'Regular'], ['FONT_STYLE']));
    return sortie(l).document;
  };
  const document = avec({ ...graisse, fontStyle: alias('style') });
  assert.equal(document.mesures.poids.corps.$type, 'dimension');
  const deux = document.styles.typography['écrans'].corps;
  assert.equal(deux.$value.fontWeight, 700);
  assert.equal(deux.$extensions[EXTENSION_STYLE_FIGMA].fontStyle, '{mesures.style.corps}');
  // Sans style de police lié, l'italique vient du nom Figma.
  assert.equal(avec(graisse).styles.typography['écrans'].corps.$extensions[EXTENSION_STYLE_FIGMA].fontStyle, 'Bold Italic');
});
test('une variable de graisse dont un nom porte une chasse reste une chaîne', () => {
  const l = lecture();
  l.variables.push(variable(l.collections[0], 'graisse', 'font-weight/titre', 'STRING', ['Bold', 'Condensed Bold']));
  assert.equal(sortie(l).document.mesures['font-weight'].titre.$type, 'string');
});
test('un style de police avec une chasse garde son nom dans fontStyle', () => {
  const f = feuille(lecture(texte({ fontName: { family: 'Orbe', style: 'Condensed Bold' } })));
  assert.equal(f.$value.fontWeight, 700);
  assert.equal(f.$extensions[EXTENSION_STYLE_FIGMA].fontStyle, 'Condensed Bold');
});
test('les défauts Figma ne créent aucune extension', () => assert.equal(feuille(lecture()).$extensions, undefined));
test('les réglages de texte hors défaut restent dans leur extension', () => {
  const f = feuille(lecture(texte({ textCase: 'UPPER', textDecoration: 'UNDERLINE', paragraphSpacing: 8, paragraphIndent: 2, leadingTrim: 'CAP_HEIGHT' })));
  assert.deepEqual(f.$extensions[EXTENSION_STYLE_FIGMA], { textCase: 'UPPER', textDecoration: 'UNDERLINE', paragraphSpacing: 8, paragraphIndent: 2, leadingTrim: 'CAP_HEIGHT' });
});
test('champ en dur en structure libre, à vérifier sans blocage', () => {
  const points = sortie(lecture()).points;
  assert.ok(points.some((p) => p.titre.includes('taille') && /à vérifier/.test(p.titre) && p.severite !== 'danger'));
  assert.equal(points.filter((p) => p.severite === 'danger').length, 0);
});
test('champ en dur en structure UCM bloque', () => {
  const l = { ...lecture(), structure: 'ucm' } as LectureDesVariables;
  bloquant(l, 'taille');
  assert.equal(rehydraterLInstantane(JSON.parse(JSON.stringify(serialiserLInstantane(instantaneDeLaLecture(l))))).structure, 'ucm');
});
for (const structure of ['illisible', 'future'] as const) {
  test(`champ en dur sous une déclaration ${structure}, jugé comme en structure UCM`, () => {
    bloquant({ ...lecture(), structure } as LectureDesVariables, 'taille');
  });
}
for (const structure of ['libre', 'absente'] as const) {
  test(`champ en dur sous une déclaration ${structure}, à vérifier sans blocage`, () => {
    const points = sortie({ ...lecture(), structure } as LectureDesVariables).points;
    assert.ok(points.some((p) => p.titre.includes('taille') && /à vérifier/.test(p.titre)));
    assert.equal(points.filter((p) => p.severite === 'danger').length, 0);
  });
}
test('une valeur finale perdue entre deux modes bloque', () => {
  const l = lecture(texte({ boundVariables: { fontSize: alias('taille') } }));
  const c = collection('socle', 'Socle', ['Base']);
  l.collections.push(c); l.variables.push(variable(c, 'autre', 'espace', 'FLOAT', [4]));
  const choix = cocherUneCollection(rapprocherLeChoix(releverLesCollections(l), null), 'mesures', false);
  const point = sortie(l, choix).points.find((p) => p.severite === 'danger' && p.titre.includes('Écrans/Corps') && p.titre.includes('taille'));
  assert.ok(point); assert.match(point.action, /^(Liez|Cochez)/);
});
test('D2 cite la première variable publiée de la chaîne exclue', () => {
  const l = lecture(texte({ boundVariables: { fontSize: alias('intermediaire') } }));
  const c = collection('cache', 'Cache', ['Clair', 'Sombre']);
  l.collections.push(c); l.variables.push(variable(c, 'intermediaire', 'taille', 'FLOAT', [alias('taille'), alias('taille')]));
  const choix = cocherUneCollection(rapprocherLeChoix(releverLesCollections(l), null), 'cache', false);
  assert.equal(sortie(l, choix).document.styles.typography['écrans'].corps.$value.fontSize, '{mesures.taille}');
});
test('D2 écrit la valeur constante sans référence exclue', () => {
  const l = lecture(texte({ boundVariables: { fontSize: alias('fixe') } }));
  const c = collection('cache', 'Cache', ['Clair', 'Sombre']);
  l.collections.push(c); l.variables.push(variable(c, 'fixe', 'taille', 'FLOAT', [18, 18]));
  const choix = cocherUneCollection(rapprocherLeChoix(releverLesCollections(l), null), 'cache', false);
  assert.deepEqual(sortie(l, choix).document.styles.typography['écrans'].corps.$value.fontSize, px(18));
});
function avecEffets(effects: unknown[]) {
  const l = lecture(); l.stylesDeTexte = [];
  l.stylesDEffet = [{ id: 'ombre', key: 'ombre', name: 'Reliefs/Carte', description: '', boundVariables: {}, effects }] as LectureDesVariables['stylesDEffet'];
  return l;
}
test('ombre portée et ombre interne gardent leur ordre', () => {
  const valeurs = sortie(avecEffets([ombre(), ombre({ type: 'INNER_SHADOW', offset: { x: -1, y: 2 } })])).document.styles.shadow.reliefs.carte.$value;
  assert.equal(valeurs.length, 2);
  assert.deepEqual(valeurs.map((v: any) => v.inset), [false, true]);
  assert.deepEqual(valeurs[0], { color: { colorSpace: 'srgb', components: [0, 0, 0], alpha: 0.3 }, offsetX: px(1), offsetY: px(4), blur: px(8), spread: px(2), inset: false });
});
test('les champs liés des ombres restent des références', () => {
  const l = avecEffets([ombre({ boundVariables: { radius: alias('taille') } })]);
  assert.equal(sortie(l).document.styles.shadow.reliefs.carte.$value[0].blur, '{mesures.taille}');
});
for (const type of ['LAYER_BLUR', 'BACKGROUND_BLUR', 'EFFET_INCONNU']) test(`${type} bloque avec son geste`, () => bloquant(avecEffets([{ type, radius: 4 }]), 'effet', 'Reliefs/Carte'));
test('une ombre masquée ne se publie pas et n’avertit pas', () => {
  const s = sortie(avecEffets([ombre(), ombre({ visible: false, offset: { x: 0, y: 40 }, radius: 80 })]));
  assert.equal(s.document.styles.shadow.reliefs.carte.$value.length, 1);
  assert.deepEqual(s.points, sortie(avecEffets([ombre()])).points);
});
test('un style aux seuls effets masqués ne publie rien', () => {
  const s = sortie(avecEffets([ombre({ visible: false }), { type: 'LAYER_BLUR', radius: 4, visible: false }]));
  assert.equal(s.document.styles, undefined);
  assert.equal(s.points.length, 0);
});
for (const type of ['NOISE', 'TEXTURE', 'GLASS']) test(`un effet ${type} masqué à côté d’une ombre ne bloque pas le style`, () => {
  const effets = copierLesStylesDEffet([{ id: 'o', key: 'o', name: 'Reliefs/Carte', description: '', boundVariables: {},
    effects: [ombre(), { type, visible: false, blendMode: 'NORMAL' }] } as unknown as EffectStyle])[0].effects;
  const s = sortie(avecEffets(effets));
  assert.equal(s.document.styles.shadow.reliefs.carte.$value.length, 1);
  assert.deepEqual(s.points, sortie(avecEffets([ombre()])).points);
});
test('une ombre hors du mode de fusion Normal bloque et nomme le mode', () => {
  bloquant(avecEffets([ombre({ blendMode: 'MULTIPLY' })]), 'effet 1', 'Reliefs/Carte');
  const point = sortie(avecEffets([ombre({ blendMode: 'COLOR_BURN' })])).points.find((p) => p.severite === 'danger');
  assert.match(JSON.stringify(point), /« Color burn »/);
});
test('une ombre visible derrière les zones transparentes bloque', () => bloquant(avecEffets([ombre({ showShadowBehindNode: true })]), 'effet 1', 'Reliefs/Carte'));
test('la copie des styles garde le masque et l’option derrière les zones transparentes', () => {
  const effets = copierLesStylesDEffet([{ id: 'o', key: 'o', name: 'Reliefs/Carte', description: '', boundVariables: {},
    effects: [ombre({ visible: false }), ombre({ showShadowBehindNode: true })] } as unknown as EffectStyle]);
  assert.deepEqual(effets[0].effects.map((e) => [e.visible, e.showShadowBehindNode]), [[false, undefined], [true, true]]);
  const peintures = copierLesStylesDePeinture([{ id: 'p', key: 'p', name: 'Fonds/Aurore', description: '', boundVariables: {},
    paints: [{ type: 'SOLID', visible: false, color: { r: 0, g: 0, b: 0 }, opacity: 1, blendMode: 'NORMAL' }] } as unknown as PaintStyle]);
  assert.equal(peintures[0].paints[0].visible, false);
});
function avecPeinture(type = 'GRADIENT_RADIAL') {
  const l = lecture(); l.stylesDeTexte = [];
  l.stylesDePeinture = [{ id: 'degrade', key: 'degrade', name: 'Fonds/Aurore', description: 'Fond inventé', boundVariables: {}, paints: [{ type, gradientTransform: [[1, 0, 0.2], [0, 1, 0.3]], gradientStops: [{ position: 0, color: rgba(1, 0, 0, 1) }, { position: 1, color: rgba(0, 0, 1, 0.5) }] }] }];
  return l;
}
test('dégradé, arrêts, type et géométrie', () => {
  const f = sortie(avecPeinture()).document.styles.gradient.fonds.aurore;
  assert.equal(f.$type, 'gradient');
  assert.deepEqual(f.$value, [{ color: { colorSpace: 'srgb', components: [1, 0, 0], alpha: 1 }, position: 0 }, { color: { colorSpace: 'srgb', components: [0, 0, 1], alpha: 0.5 }, position: 1 }]);
  assert.deepEqual(f.$extensions[EXTENSION_STYLE_FIGMA], { gradientType: 'GRADIENT_RADIAL', gradientTransform: [[1, 0, 0.2], [0, 1, 0.3]] });
});
for (const type of ['SOLID', 'IMAGE']) test(`${type} sans dégradé reste hors périmètre`, () => {
  const s = sortie(avecPeinture(type)); assert.equal(s.document.styles, undefined); assert.equal(s.points.length, 0);
});
test('une opacité de dégradé bloque au lieu de se perdre', () => {
  const l = avecPeinture(); (l.stylesDePeinture[0].paints[0] as { opacity?: number }).opacity = 0.8;
  bloquant(l, 'peinture', 'Fonds/Aurore');
});
test('un dégradé hors du mode de fusion Normal bloque et nomme le mode', () => {
  const peintures = copierLesStylesDePeinture([{ id: 'p', key: 'p', name: 'Fonds/Aurore', description: '', boundVariables: {},
    paints: [{ ...avecPeinture().stylesDePeinture[0].paints[0], visible: true, opacity: 1, blendMode: 'MULTIPLY' }] } as unknown as PaintStyle]);
  const l = avecPeinture(); l.stylesDePeinture = peintures;
  bloquant(l, 'peinture', 'Fonds/Aurore');
  assert.match(JSON.stringify(sortie(l).points.find((p) => p.severite === 'danger')), /« Multiply »/);
});
test('un dégradé masqué ne se publie pas', () => {
  const l = avecPeinture(); (l.stylesDePeinture[0].paints[0] as { visible?: boolean }).visible = false;
  const s = sortie(l); assert.equal(s.document.styles, undefined); assert.equal(s.points.length, 0);
});
test('une peinture masquée sous un dégradé ne compte pas comme une seconde peinture', () => {
  const l = avecPeinture(); (l.stylesDePeinture[0].paints as unknown[]).push({ type: 'SOLID', visible: false });
  const s = sortie(l); assert.ok(s.document.styles.gradient.fonds.aurore); assert.deepEqual(s.points, sortie(avecPeinture()).points);
});
test('peinture inconnue bloque', () => bloquant(avecPeinture('PEINTURE_INCONNUE'), 'peinture', 'Fonds/Aurore'));
for (const champ of ['stylesDEffetIllisibles', 'stylesDePeintureIllisibles'] as const) test(`${champ} suit le constat des styles de texte`, () => {
  const l = lecture(); l.stylesDeTexte = []; l[champ] = true;
  const p = sortie(l).points.find((p) => /n’ont pas pu être lus/.test(p.titre));
  assert.ok(p); assert.match(p.action, /Relancez l’analyse/); assert.equal(p.severite, undefined);
});
test('le document de styles se lit en version 4', () => {
  const document = sortie(lecture()).document;
  assert.equal(document.$extensions['com.ucm.formatVersion'], 4);
  assert.equal(etatDuFormatDeTokens(document).etat, 'courante');
  assert.ok(document.styles.typography);
});
test('une collection qui commence par styles bloque', () => {
  const l = lecture(); Object.assign(l.collections[0], { name: 'Styles/Police' });
  assert.ok(sortie(l).points.some((p) => p.severite === 'danger' && /styles/i.test(p.titre)));
});

test('une library atteinte seulement par un style se publie quand elle est cochée', () => {
  const l = lecture(texte({ boundVariables: { fontSize: alias('distante') } }));
  const c = collectionDistante('library', 'Briques', ['Clair', 'Sombre'], 'cle-library');
  l.collectionsDistantes.push(c); l.variablesDistantes.push(variableDistante(c, 'distante', 'taille', 'FLOAT', [18, 22], 'cle-distante'));
  const choix = cocherUneLibrary(rapprocherLeChoix(releverLesCollections(l), null), c.key, true);
  const s = sortie(l, choix);
  assert.equal(s.document.styles.typography['écrans'].corps.$value.fontSize, '{briques.taille}');
  assert.ok(s.document.briques.taille);
  assert.deepEqual(referencesAbsentes(referencesDtcgDansValeur(s.document), indexerTokensDtcg(s.document)), []);
});
test('une surcharge exclue qui change une valeur finale bloque le style', () => {
  const l = lecture(texte({ boundVariables: { fontSize: alias('fixe') } }));
  const c = collection('cache', 'Cache', ['Clair']);
  l.collections.push(c); l.variables.push(variable(c, 'fixe', 'taille', 'FLOAT', [18]));
  l.collections.push(extension('etendue', 'Cache distant', c, c, { fixe: { 0: 22 } }));
  const choix = cocherUneCollection(rapprocherLeChoix(releverLesCollections(l), null), c.id, false);
  assert.ok(sortie(l, choix).points.some((p) => p.severite === 'danger' && p.titre.includes('Écrans/Corps') && p.titre.includes('taille')));
});
test('un fichier de styles en dur sans variable se construit en structure libre', () => {
  const l = lecture(); l.variables = []; l.collections = [];
  assert.equal(feuille(l).$value.fontFamily, 'Orbe');
});
test('deux noms de styles normalisés identiques bloquent sans écrasement', () => {
  const l = lecture(); l.stylesDeTexte.push(texte({ id: 'autre-style', name: 'Écrans/Corps ' }));
  const s = sortie(l);
  assert.ok(s.points.some((p) => p.severite === 'danger' && p.titre.includes('Écrans/Corps ')));
  assert.equal(s.document.styles.typography['écrans'].corps.$description, 'Texte inventé');
});
test('les couleurs composées des variables liées restent des références dans une ombre', () => {
  const l = avecEffets([ombre({ boundVariables: { color: alias('teinte') } })]);
  const c = l.collections[0];
  l.variables.push(variable(c, 'base', 'base', 'COLOR', [rgba(1, 0, 0, 0.8), rgba(0, 0, 1, 0.6)]));
  l.variables.push(variable(c, 'teinte', 'teinte', 'COLOR', [
    { color: alias('base'), opacity: 50 } as unknown as VariableValue,
    { color: alias('base'), opacity: 50 } as unknown as VariableValue,
  ]));
  const s = sortie(l);
  assert.equal(s.document.styles.shadow.reliefs.carte.$value[0].color, '{mesures.teinte}');
  const valeurs = ['clair', 'sombre'].map((mode) => {
    const contexte = { mesures: mode };
    const resultat = resoudreReferencesDtcg(valeurDansLeContexte(s.document, 'styles.shadow.reliefs.carte', contexte), (chemin) => valeurDansLeContexte(s.document, chemin, contexte));
    assert.ok(resultat.resolue); return resultat.valeur as any[];
  });
  assert.deepEqual(valeurs.map((v) => v[0].color.alpha), [0.4, 0.3]);
});

// exporter-tokens-calcul-030
test('un style de police lié dont le nom change entre les modes bloque le style quand la publication le perd', () => {
  const cache = collection('cache', 'Cache', ['Clair', 'Sombre']);
  const nom = variable(cache, 'police-style', 'police/style', 'STRING', ['Regular', 'Italic'], ['FONT_STYLE']);
  const socle = collection('socle', 'Socle', ['Valeur']);
  const lect = lectureDuFichier({ collections: [cache, socle], variables: [nom, variable(socle, 'espace', 'espace', 'FLOAT', [4])],
    textStyles: [texte({ boundVariables: { fontStyle: alias(nom.id) } })] });
  const choix = cocherUneCollection(rapprocherLeChoix(releverLesCollections(lect), null), cache.id, false);
  const point = sortie(lect, choix).points.find((p) => p.severite === 'danger' && p.titre.includes('style de police'));
  assert.ok(point, 'constat bloquant du style de police');
  // Le même nom constant ne bloque pas : seule la perte d'Italic le fait.
  const constant = variable(cache, 'police-style', 'police/style', 'STRING', ['Regular', 'Regular'], ['FONT_STYLE']);
  const lectConstante = lectureDuFichier({ collections: [cache, socle], variables: [constant, variable(socle, 'espace', 'espace', 'FLOAT', [4])],
    textStyles: [texte({ boundVariables: { fontStyle: alias(constant.id) } })] });
  const choixConstant = cocherUneCollection(rapprocherLeChoix(releverLesCollections(lectConstante), null), cache.id, false);
  assert.equal(sortie(lectConstante, choixConstant).points.filter((p) => p.severite === 'danger').length, 0);
});

test('exporter-tokens-calcul-032 : un interligne PIXELS de 0 se publie quand la taille liée varie entre les modes', () => {
  const c = collection('mesures', 'Mesures', ['Clair', 'Sombre']);
  const variables = [variable(c, 'taille', 'taille', 'FLOAT', [20, 24], ['FONT_SIZE'])];
  const style = texte({
    lineHeight: { unit: 'PIXELS', value: 0 },
    letterSpacing: { unit: 'PERCENT', value: 0 },
    boundVariables: { fontSize: alias('taille') },
  });
  const exporte = construireLesTokens(lectureDuFichier({ collections: [c], variables, textStyles: [style] }));
  assert.deepEqual([...exporte.parties.values()].filter((p) => p.severite === 'danger'), []);
  const f = JSON.parse(exporte.content).styles.typography['écrans'].corps;
  assert.equal(f.$value.lineHeight, 0);
  assert.equal(f.$value.fontSize, '{mesures.taille}');
  assert.deepEqual(f.$extensions[EXTENSION_STYLE_FIGMA].lineHeight, { unit: 'PIXELS', value: 0 });
});
