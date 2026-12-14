/** L'instantané du banc conserve les sorties sans relire les objets de Figma. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { join } from 'node:path';
import ts from 'typescript';
import { compteursDeLaReference, construireLeContenu, verifierLExport } from '../src/tokens/contenuConstruit';
import { compteursDeLaMemoire, construireLesTokens } from '../src/tokens/exportTokens';
import { cocherUneCollection, cocherUnDossier, rapprocherLeChoix } from '../src/tokens/choix';
import { releverLesCollections } from '../src/tokens/collections';
import { fichierDeTaille } from './aides/fichierDeTaille';
import { avecDesCles, lectureDuFichier } from './aides/lectureDuFichier';
import { fichierDeVariables, stylesLocaux } from './fichierDeVariables';
import { tiree } from './aides/equivalenceDeLExport';
import { mulberry32 } from '../../kit/tests/stress/commun/prng';
import type { LectureDesVariables } from '../src/tokens/exportTokens';
import type { EtatDuChoix } from '../src/tokens/choix';

const depot = { etat: 'non-lu', raison: '' } as const;
function fixture() {
  const f = fichierDeTaille({ parCollection: 60 });
  return lectureDuFichier(avecDesCles(f.fichier), f);
}
function choixDe(lecture: LectureDesVariables) {
  const depart = rapprocherLeChoix(releverLesCollections(lecture), null);
  return [depart, cocherUneCollection(depart, depart.collections[0].id, false),
    cocherUnDossier(depart, lecture.variables[0].variableCollectionId, 'color.valeur-0', false)];
}
function comparer(lecture: LectureDesVariables, copie: LectureDesVariables, choix: EtatDuChoix) {
  const avant = construireLeContenu(lecture, choix, depot);
  assert.deepEqual(construireLeContenu(copie, choix, depot), avant);
  assert.deepEqual(verifierLExport(copie, choix, avant.empreinte), verifierLExport(lecture, choix, avant.empreinte));
}

test('les trois choix conservent le contenu et son empreinte sur 300 variables', async () => {
  const { instantaneDeLaLecture } = await import('../src/tokens/instantane');
  const lecture = fixture();
  for (const choix of choixDe(lecture)) {
    assert.deepEqual(construireLeContenu(instantaneDeLaLecture(lecture), choix, depot), construireLeContenu(lecture, choix, depot));
  }
});

test('la vérification rend le même verdict pour les trois choix', async () => {
  const { instantaneDeLaLecture } = await import('../src/tokens/instantane');
  const lecture = fixture();
  for (const choix of choixDe(lecture)) comparer(lecture, instantaneDeLaLecture(lecture), choix);
});

test('le transfert JSON conserve les données et le contenu', async () => {
  const { instantaneDeLaLecture, serialiserLInstantane, rehydraterLInstantane, CHAMPS_ENSEMBLES } = await import('../src/tokens/instantane');
  const lecture = lectureDuFichier({ ...fichierDeVariables(), ...stylesLocaux() });
  const instantane = instantaneDeLaLecture(lecture);
  const texte = JSON.stringify(serialiserLInstantane(instantane));
  const copie = rehydraterLInstantane(JSON.parse(texte));
  assert.equal(JSON.stringify(serialiserLInstantane(copie)), texte);
  assert.equal(copie.stylesDeTexte.length, 1);
  assert.equal(copie.stylesDEffet.length, 1);
  assert.equal(copie.stylesDePeinture.length, 1);
  assert.deepEqual(copie.stylesDeTexte, lecture.stylesDeTexte);
  assert.deepEqual(copie.stylesDEffet, lecture.stylesDEffet);
  assert.deepEqual(copie.stylesDePeinture, lecture.stylesDePeinture);
  assert.deepEqual(copie, instantane);
  const ensembles: string[] = [];
  const visiter = (objet: unknown, chemin = ''): void => {
    if (objet instanceof Set) { ensembles.push(chemin); return; }
    if (objet && typeof objet === 'object') for (const [cle, valeur] of Object.entries(objet)) visiter(valeur, chemin ? `${chemin}.${cle}` : cle);
  };
  visiter(lecture);
  assert.deepEqual(ensembles.sort(), [...CHAMPS_ENSEMBLES].sort());
  for (const choix of choixDe(lecture)) comparer(lecture, copie, choix);
});

test('la liste des ensembles suit le type LectureDesVariables, même pour un champ facultatif absent des fixtures', async () => {
  const { CHAMPS_ENSEMBLES } = await import('../src/tokens/instantane');
  const chemin = join(__dirname, '../src/tokens/exportTokens.ts');
  const programme = ts.createProgram([chemin], { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler, skipLibCheck: true, types: [] });
  const source = programme.getSourceFile(chemin)!;
  const declaration = source.statements.find((s): s is ts.TypeAliasDeclaration => ts.isTypeAliasDeclaration(s) && s.name.text === 'LectureDesVariables')!;
  const controleur = programme.getTypeChecker();
  const ensembles: string[] = [];
  function visiter(type: ts.Type, prefixe: string, vus = new Set<ts.Type>()): void {
    type = controleur.getNonNullableType(type);
    if (['ReadonlySet', 'Set'].includes(type.getSymbol()?.getName() ?? '')) { ensembles.push(prefixe); return; }
    if (!(type.flags & (ts.TypeFlags.Object | ts.TypeFlags.Intersection)) || controleur.isArrayType(type) || controleur.isTupleType(type) || vus.has(type)) return;
    const suite = new Set(vus).add(type);
    for (const propriete of type.getProperties()) {
      visiter(controleur.getTypeOfSymbolAtLocation(propriete, propriete.valueDeclaration ?? declaration),
        prefixe ? `${prefixe}.${propriete.name}` : propriete.name, suite);
    }
  }
  visiter(controleur.getTypeFromTypeNode(declaration.type), '');
  assert.deepEqual(ensembles.sort(), [...CHAMPS_ENSEMBLES].sort());
});

test('les combinaisons semées des fixtures de garde et d’équivalence conservent leurs sorties', async () => {
  const { instantaneDeLaLecture } = await import('../src/tokens/instantane');
  for (const lecture of [fixture(), lectureDuFichier(avecDesCles(fichierDeVariables()))]) {
    const releve = releverLesCollections(lecture);
    const depart = rapprocherLeChoix(releve, null);
    const hasard = mulberry32(20261209);
    const copie = instantaneDeLaLecture(lecture);
    for (let i = 0; i < 200; i++) comparer(lecture, copie, tiree({ releve, depart }, hasard));
  }
});

test('chaque champ de l’hôte est lu une fois et le calcul ne revient jamais à l’hôte', async () => {
  const { instantaneDeLaLecture, CHAMPS_VARIABLE, CHAMPS_COLLECTION, CHAMPS_EXTENSION } = await import('../src/tokens/instantane');
  const lecture = fixture();
  const comptes = new Map<string, number>();
  const espionner = <T extends object>(objets: T[], champs: readonly string[]) => objets.map((objet, rang) => new Proxy(objet, {
    get(cible, propriete) {
      assert.ok(champs.includes(String(propriete)), `champ imprévu ${String(propriete)}`);
      const cle = `${champs === CHAMPS_VARIABLE ? 'v' : 'c'}-${rang}-${String(propriete)}`;
      comptes.set(cle, (comptes.get(cle) ?? 0) + 1);
      return Reflect.get(cible, propriete);
    },
  }));
  const observee = { ...lecture, variables: espionner(lecture.variables, CHAMPS_VARIABLE),
    collections: espionner(lecture.collections, [...CHAMPS_COLLECTION, ...CHAMPS_EXTENSION]) };
  const copie = instantaneDeLaLecture(observee);
  assert.ok([...comptes.values()].every((n) => n === 1));
  const avant = [...comptes];
  for (const choix of choixDe(lecture)) comparer(lecture, copie, choix);
  assert.deepEqual([...comptes], avant);
  // Le chemin hôte du calcul refuse aussi un champ nouveau, même s'il est absent de la fixture.
  for (const choix of choixDe(lecture)) comparer(observee, copie, choix);
  assert.deepEqual(CHAMPS_VARIABLE, ['id', 'key', 'name', 'variableCollectionId', 'resolvedType', 'valuesByMode', 'scopes', 'description', 'remote', 'hiddenFromPublishing', 'codeSyntax']);
  assert.deepEqual(CHAMPS_COLLECTION, ['id', 'key', 'name', 'modes', 'defaultModeId', 'variableIds', 'remote', 'hiddenFromPublishing', 'isExtension']);
  assert.deepEqual(CHAMPS_EXTENSION, ['parentVariableCollectionId', 'rootVariableCollectionId', 'variableOverrides']);
});

test('la référence de la garde se construit une fois par lecture', () => {
  const lecture = fixture();
  const [complet, partiel] = choixDe(lecture);
  const avant = compteursDeLaReference.construites;
  const un = construireLeContenu(lecture, complet, depot);
  const deux = construireLeContenu(lecture, partiel, depot);
  verifierLExport(lecture, complet, un.empreinte);
  verifierLExport(lecture, partiel, deux.empreinte);
  assert.equal(compteursDeLaReference.construites - avant, 1);
  const autre = fixture();
  verifierLExport(autre, complet, construireLeContenu(autre, complet, depot).empreinte);
  assert.equal(compteursDeLaReference.construites - avant, 2);
});

test('un export altéré glissé par construire est refusé, la référence mémorisée ne le masque pas', () => {
  // Moins de 20 variables par collection : aucune collision de nom, donc aucun point bloquant que l'altération ne cause pas.
  const f = fichierDeTaille({ parCollection: 15 });
  const lecture = lectureDuFichier(avecDesCles(f.fichier), f);
  const [, complet] = choixDe(lecture);
  verifierLExport(lecture, complet, construireLeContenu(lecture, complet, depot).empreinte);
  const feuille = (noeud: Record<string, unknown>): Record<string, unknown> | null => {
    if ('$value' in noeud) return noeud;
    for (const enfant of Object.values(noeud)) {
      if (enfant && typeof enfant === 'object') { const trouve = feuille(enfant as Record<string, unknown>); if (trouve) return trouve; }
    }
    return null;
  };
  let appels = 0;
  const altere: typeof construireLesTokens = (l, choix) => {
    const sortie = construireLesTokens(l, choix);
    appels += 1;
    if (appels !== 2) return sortie;
    const arbre = JSON.parse(sortie.content);
    const touchee = feuille((arbre.primitives ?? arbre) as Record<string, unknown>)!;
    touchee.$value = 'altéré';
    // La valeur d'un mode se lit dans l'extension, pas dans `$value`.
    const modes = (touchee.$extensions as Record<string, Record<string, unknown>>)['com.ucm.modes'];
    for (const mode of Object.keys(modes)) modes[mode] = 'altéré';
    return { ...sortie, content: JSON.stringify(arbre) };
  };
  const empreinte = construireLeContenu(lecture, complet, depot).empreinte;
  appels = 0;
  const resultat = verifierLExport(lecture, complet, empreinte, altere);
  assert.equal(resultat.ok, false);
  assert.match(resultat.ok ? '' : resultat.refus, /^La publication du fichier de tokens est bloquée\. .*perd des données/);
});

/** Un choix qui ne diffère des autres que par sa clé : la sortie est la même, la mémoire les distingue. */
const choixNumero = (base: EtatDuChoix, rang: number): EtatDuChoix => ({ ...base, apparues: { collections: [`n${rang}`], libraries: [] } });

test('revenir à un choix déjà construit ne reconstruit rien et rend le même contenu', () => {
  const lecture = fixture();
  const [complet, partiel] = choixDe(lecture);
  const avant = compteursDeLaMemoire.sortiesConstruites;
  const un = construireLesTokens(lecture, complet).content;
  const deux = construireLesTokens(lecture, partiel).content;
  assert.equal(compteursDeLaMemoire.sortiesConstruites - avant, 2);
  assert.equal(construireLesTokens(lecture, complet).content, un);
  assert.equal(construireLesTokens(lecture, partiel).content, deux);
  assert.equal(compteursDeLaMemoire.sortiesConstruites - avant, 2);
  assert.equal(construireLesTokens(lecture).content, construireLesTokens(lecture).content);
  assert.equal(compteursDeLaMemoire.sortiesConstruites - avant, 3);
});

test('une sortie gardée ne se modifie pas : les appelants la partagent', () => {
  const lecture = fixture();
  const sortie = construireLesTokens(lecture, choixDe(lecture)[0]);
  assert.throws(() => (sortie.warnings as string[]).push('x'), TypeError);
});

test('un second verdict de même choix et de même empreinte ne relance pas la garde, une autre empreinte la relance', () => {
  const lecture = fixture();
  const [complet] = choixDe(lecture);
  const empreinte = construireLeContenu(lecture, complet, depot).empreinte;
  const avant = compteursDeLaReference.verdictsCalcules;
  const premier = verifierLExport(lecture, complet, empreinte);
  assert.deepEqual(verifierLExport(lecture, complet, empreinte), premier);
  assert.equal(compteursDeLaReference.verdictsCalcules - avant, 1);
  const refus = verifierLExport(lecture, complet, 'autre');
  assert.equal(refus.ok, false);
  assert.equal(compteursDeLaReference.verdictsCalcules - avant, 2);
  assert.equal(verifierLExport(lecture, complet, 'autre'), refus);
  assert.equal(compteursDeLaReference.verdictsCalcules - avant, 2);
});

test('le neuvième choix différent retire le premier de la mémoire, qui se reconstruit ensuite', () => {
  const lecture = fixture();
  const [depart] = choixDe(lecture);
  const avant = compteursDeLaMemoire.sortiesConstruites;
  for (let rang = 0; rang < 9; rang += 1) construireLesTokens(lecture, choixNumero(depart, rang));
  assert.equal(compteursDeLaMemoire.sortiesConstruites - avant, 9);
  construireLesTokens(lecture, choixNumero(depart, 8));
  assert.equal(compteursDeLaMemoire.sortiesConstruites - avant, 9);
  construireLesTokens(lecture, choixNumero(depart, 0));
  assert.equal(compteursDeLaMemoire.sortiesConstruites - avant, 10);
});

test('construire contourne les deux mémoires, même après un verdict accepté gardé', () => {
  // Moins de 20 variables par collection : aucune collision de nom, donc un verdict accepté.
  const f = fichierDeTaille({ parCollection: 15 });
  const lecture = lectureDuFichier(avecDesCles(f.fichier), f);
  const [complet] = choixDe(lecture);
  const empreinte = construireLeContenu(lecture, complet, depot).empreinte;
  assert.equal(verifierLExport(lecture, complet, empreinte).ok, true);
  const calcules = compteursDeLaReference.verdictsCalcules;
  const altere: typeof construireLesTokens = (l, choix) => ({ ...construireLesTokens(l, choix), content: '{}' });
  assert.equal(verifierLExport(lecture, complet, empreinte, altere).ok, false);
  assert.equal(compteursDeLaReference.verdictsCalcules - calcules, 1);
});

test('une nouvelle lecture reconstruit la sortie et le verdict', () => {
  const lecture = fixture();
  const [complet] = choixDe(lecture);
  const empreinte = construireLeContenu(lecture, complet, depot).empreinte;
  verifierLExport(lecture, complet, empreinte);
  const sorties = compteursDeLaMemoire.sortiesConstruites;
  const verdicts = compteursDeLaReference.verdictsCalcules;
  const neuve = fixture();
  verifierLExport(neuve, complet, empreinte);
  assert.ok(compteursDeLaMemoire.sortiesConstruites > sorties);
  assert.equal(compteursDeLaReference.verdictsCalcules - verdicts, 1);
});
