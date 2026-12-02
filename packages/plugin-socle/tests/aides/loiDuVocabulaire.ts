/** Vocabulaire des messages au designer, selon CONTRIBUTING.md. Les clés et codes internes exigent une exception justifiée. */
import ts from 'typescript';
/** Le glyphe est refusé comme un mot ; les autres entrées sont des mots de Figma. */
export const GLYPHE = '·';
const MOTS = /(?<![\p{L}])(portées?|calques?|contours?|bibliothèques?|fond de cadre|fond de forme|pièces?)(?![\p{L}])/giu;

export interface Exception { readonly fichier: string; readonly entree: string; readonly mot: string }

const CHAMPS_API = /(?<![\p{L}\w])(strokeWeight|strokeCap|strokeJoin|strokeMiterLimit|explicitVariableModes|INSTANCE_SWAP|SLOT|layoutGrids|componentPropertyDefinitions|componentPropertyDefinition|transform3d|scene3d|vectorPaths|textPathStartData|TEXT_PATH|transformModifiers|layoutMode|itemSpacing|cornerRadius|fontSize|lineHeight|layoutWrap|counterAxisSpacing)(?![\p{L}\w])/gu;

const CLE = /^\s*(?:\{\s*)?(?:'([^']+)'|"([^"]+)"|([A-Za-z_]\w*))\s*:/;

/** Les occurrences d'un terme refusé dans les littéraux d'une source, avec la clé de leur ligne. */
export function occurrences(source: string): Exception[] {
  const lignes = source.split('\n');
  const arbre = ts.createSourceFile('catalogue.ts', source, ts.ScriptTarget.Latest, true);
  const trouvees: Exception[] = [];
  function visiter(noeud: ts.Node): void {
    if (ts.isStringLiteral(noeud) || ts.isNoSubstitutionTemplateLiteral(noeud)
      || ts.isTemplateHead(noeud) || ts.isTemplateMiddle(noeud) || ts.isTemplateTail(noeud)) {
    const rang = arbre.getLineAndCharacterOfPosition(noeud.getStart(arbre)).line;
    const cle = CLE.exec(lignes[rang]);
    const entree = cle ? (cle[1] !== undefined ? `'${cle[1]}'` : cle[2] !== undefined ? `"${cle[2]}"` : cle[3]) : '?';
    const texte = noeud.text;
    for (const mot of texte.matchAll(MOTS)) trouvees.push({ fichier: '', entree, mot: mot[1].toLowerCase() });
    for (const mot of texte.matchAll(CHAMPS_API)) trouvees.push({ fichier: '', entree, mot: mot[1] });
    if (texte.includes(GLYPHE)) trouvees.push({ fichier: '', entree, mot: GLYPHE });
    }
    ts.forEachChild(noeud, visiter);
  }
  visiter(arbre);
  return trouvees;
}

const cle = (exception: Exception): string => `${exception.fichier} ${exception.entree} ${exception.mot}`;

/** Les fautes d'un catalogue : chaque occurrence hors liste, et chaque exception de la liste qui ne correspond à rien. */
export function fautes(fichier: string, source: string, exceptions: readonly Exception[]): string[] {
  const trouvees = occurrences(source).map((occurrence) => cle({ ...occurrence, fichier }));
  const permises = exceptions.filter((exception) => exception.fichier === fichier).map(cle);
  const restantes = [...permises];
  const refusees: string[] = [];
  for (const trouvee of trouvees) {
    const rang = restantes.indexOf(trouvee);
    if (rang === -1) refusees.push(`${trouvee} : terme refusé hors de la liste d'exceptions`);
    else restantes.splice(rang, 1);
  }
  return [...refusees, ...restantes.map((morte) => `${morte} : exception sans occurrence, à retirer de la liste`)];
}

