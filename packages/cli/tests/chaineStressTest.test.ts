/**
 * La chaîne de bout en bout sur les constructions de StressTest : export par le moteur 15.0 sur le double du socle, validation par le
 * kit, types générés par l'adaptateur, puis `ucm check` sur un repository temporaire qui implémente le composant comme le contrat le
 * dit. L'implémentation se déduit du contrat et des types générés : l'interface de l'hôte est celle que l'adaptateur écrit, chaque
 * pièce a son interface `<Pièce>Props` aux unions générées, et chaque dépendance que le kit attend (`dependancesAttendues`) est rendue
 * depuis son propre fichier, avec son contrat. Un écart entre deux étapes fait échouer le cas conforme.
 */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { codeIdentifier } from '@ucm-kit/core/format';
import { champsInvalidesDuContrat, composesDesPieces, dependancesAttendues, refusDesPieces, valideurDeSchema } from '@ucm-kit/core/lecteurs';
import { CAS_STRESS_TEST, construireStressTest } from '../../plugin-socle/tests/generateur/casStressTest';
import { jetonDeVariable } from '../../plugin-socle/tests/generateur/rendu';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import { exporterLeDocument } from '../../plugin-exporter/tests/aides/documentDuBanc';
import { adaptateurTypeScript, typesDuContrat } from '../../adapter-typescript/src/index.mjs';
import { axeSansDefaut } from '../../adapter-typescript/src/types-variants.mjs';
import { check } from '../src/check.mjs';

type Contrat = Record<string, any>;
type Props = Record<string, { type: string }>;

/** `tokens.json` : chaque référence des contrats, au type DTCG de la variable que le dessin lie. */
function tokensDuContrat(contrats: readonly Contrat[], doc: DocumentGenere): Record<string, unknown> {
  const types = new Map(doc.variables.map((v) => {
    const collection = doc.collections.find((c) => c.id === v.variableCollectionId)!;
    return [jetonDeVariable(collection.name, v.name).replace(/^\{|\}$/g, ''), v.resolvedType];
  }));
  const references = new Set<string>();
  JSON.stringify(contrats, (_cle, valeur) => {
    if (typeof valeur === 'string' && /^\{[^{}]+\}$/.test(valeur)) references.add(valeur.slice(1, -1));
    return valeur;
  });
  const tokens: Record<string, any> = {};
  for (const reference of references) {
    const type = types.get(reference);
    assert.ok(type, `${reference} : référence du contrat sans variable dans le dessin`);
    const feuille = type === 'COLOR' ? { $type: 'color', $value: '#112233' }
      : type === 'STRING' ? { $type: 'fontFamily', $value: 'Open Sans' }
        : /weight|opacity/.test(reference) ? { $type: 'number', $value: 1 } : { $type: 'dimension', $value: { value: 4, unit: 'px' } };
    const segments = reference.split('.');
    let noeud = tokens;
    for (const segment of segments.slice(0, -1)) noeud = noeud[segment] ??= {};
    noeud[segments.at(-1)!] = feuille;
  }
  return tokens;
}

const identifiant = (nom: string) => (/^[A-Za-z_$][\w$]*$/.test(nom) ? nom : JSON.stringify(nom));
/** Une fonction qui lit chacune de ses props : `ucm check` refuse une prop déclarée que le composant ne consomme pas. */
function fonction(nom: string, props: Props, interfaceDesProps: string, enfants = ''): string {
  const noms = Object.keys(props);
  const lues = noms.map((n, rang) => `${identifiant(n)}: p${rang}`).join(', ');
  const attributs = noms.map((_n, rang) => `data-p${rang}={String(p${rang})}`).join(' ');
  return `export function ${nom}({ ${lues} }: ${interfaceDesProps}) { return <div ${attributs}>${enfants}</div>; }`;
}

interface Retraits {
  /** Une prop de l'hôte retirée de l'interface générée et de la fonction. */
  propDeLHote?: string;
  /** Une prop de pièce, `Pièce.prop`, retirée de son interface et de sa fonction. */
  propDePiece?: string;
  /** Une pièce dont l'interface et la fonction disparaissent du code. */
  piece?: string;
}

/** Le maître que le dessin nomme comme la dépendance : son jeu, ou le composant seul. */
function maitreDeLaDependance(doc: DocumentGenere, dependance: string): string {
  const candidats = doc.noeuds.filter((n) => (n.type === 'COMPONENT_SET' || (n.type === 'COMPONENT' && doc.noeuds.find((p) => p.id === n.parent)?.type !== 'COMPONENT_SET'))
    && codeIdentifier(n.name) === dependance);
  assert.equal(candidats.length, 1, `un seul maître pour la dépendance ${dependance}`);
  return candidats[0].id;
}

/**
 * Écrit un composant dans le repository : son contrat, les types générés en tête de son fichier, ses pièces, puis chaque dépendance
 * que le kit attend, exportée par le moteur depuis le même dessin et écrite de la même façon. Rend les contrats écrits.
 */
async function implementer(racine: string, contrat: Contrat, doc: DocumentGenere, retraits: Retraits, ecrits: Map<string, Contrat>): Promise<void> {
  const nom = contrat.name as string;
  ecrits.set(nom, contrat);
  const dossier = join(racine, 'components', nom);
  mkdirSync(dossier, { recursive: true });
  writeFileSync(join(dossier, `${nom}.contract.json`), JSON.stringify(contrat, null, 2));

  const genere = typesDuContrat(contrat);
  const lignes = (genere?.contenu ?? '').split('\n');
  const unionDeLaPiece = (piece: string, prop: string) => {
    const rang = lignes.findIndex((ligne) => ligne.includes(`« ${prop} » de la pièce ${piece}.`));
    const union = lignes[rang + 1]?.match(/^export type (\w+)/)?.[1];
    assert.ok(union, `l'adaptateur génère l'union de ${piece}.${prop}`);
    return union;
  };
  const unionDeLHote = (prop: string) => {
    const rang = lignes.findIndex((ligne) => ligne.includes(`« ${prop} » du contrat.`));
    return lignes[rang + 1]?.match(/^export type (\w+)/)?.[1] ?? 'string';
  };
  const typeDe = (definition: { type: string }, union: () => string) => (
    definition.type === 'boolean' ? 'boolean' : definition.type === 'enum' ? union() : 'string'
  );
  const sauf = (props: Props = {}, retiree?: string): Props => Object.fromEntries(Object.entries(props).filter(([n]) => n !== retiree));

  const propsDeLHote = sauf(contrat.props, retraits.propDeLHote);
  let enTete = genere?.contenu ?? '';
  if (retraits.propDeLHote) enTete = lignes.filter((ligne) => ![':', '?:'].some((suffixe) => ligne.startsWith(`  ${identifiant(retraits.propDeLHote!)}${suffixe}`))).join('\n');
  const blocs = [enTete];
  // Sans pièce, l'adaptateur n'écrit pas `<Hôte>Props` : l'interface se déclare sur ses unions, comme le ferait le développeur.
  if (!enTete.includes(`export interface ${nom}Props`)) {
    blocs.push(`export interface ${nom}Props {\n${Object.entries(propsDeLHote).map(([n, d]) => `  ${identifiant(n)}${axeSansDefaut(d) ? '' : '?'}: ${typeDe(d, () => unionDeLHote(n))};`).join('\n')}\n}`);
  }

  const dependances = dependancesAttendues(contrat) as Map<string, number>;
  // Le graphe exige le contrat de chaque dépendance posée, même celle qu'aucune vue par défaut ne rend (un glyphe de survol).
  const posees = new Set([...dependances.keys(), ...composesDesPieces(contrat).map(({ component }) => String(component))]);
  for (const dependance of posees) {
    blocs.unshift(`import { ${dependance} } from '../${dependance}/${dependance}';`);
    if (ecrits.has(dependance)) continue;
    const { contrat: contratDeLaDependance } = await exporterLeDocument({ ...doc, selection: [maitreDeLaDependance(doc, dependance)] });
    await implementer(racine, contratDeLaDependance, doc, {}, ecrits);
  }

  const pieces = Object.entries<any>(contrat.pieces ?? {}).filter(([cle]) => cle !== retraits.piece);
  for (const [cle, entree] of pieces) {
    const [pieceRetiree, propRetiree] = retraits.propDePiece?.split('.') ?? [];
    const props = sauf(entree.props, pieceRetiree === cle ? propRetiree : undefined);
    blocs.push(`export interface ${cle}Props {\n${Object.entries(props).map(([n, d]) => `  ${identifiant(n)}${axeSansDefaut(d) ? '' : '?'}: ${typeDe(d, () => unionDeLaPiece(cle, n))};`).join('\n')}\n}`);
    blocs.push(fonction(cle, props, `${cle}Props`));
  }
  const enfants = [...pieces.map(([cle]) => `<${cle} />`), ...[...dependances].flatMap(([c, n]) => Array.from({ length: n }, () => `<${c} />`))].join('');
  blocs.push(fonction(nom, propsDeLHote, `${nom}Props`, enfants));
  writeFileSync(join(dossier, `${nom}.tsx`), blocs.join('\n\n'));
}

/** Le repository : chaque composant, puis `tokens.json` couvrant toutes les références des contrats écrits. */
async function repository(contrat: Contrat, doc: DocumentGenere, retraits: Retraits = {}): Promise<string> {
  const racine = mkdtempSync(join(tmpdir(), 'ucm-chaine-'));
  writeFileSync(join(racine, 'tsconfig.json'), JSON.stringify({ compilerOptions: { strict: true, jsx: 'react-jsx', module: 'ESNext', moduleResolution: 'bundler' } }));
  const ecrits = new Map<string, Contrat>();
  await implementer(racine, contrat, doc, retraits, ecrits);
  writeFileSync(join(racine, 'tokens.json'), JSON.stringify(tokensDuContrat([...ecrits.values()], doc), null, 2));
  return racine;
}

function controler(racine: string): { code: number; tout: string } {
  const sortie: string[] = [];
  const ecrire = (texte: string) => { sortie.push(texte); };
  const code = check([], { racine, adaptateur: adaptateurTypeScript, ecrire, avertir: ecrire, alerter: ecrire });
  return { code, tout: sortie.join('\n') };
}

/** Exporte la construction et la passe au kit : schéma de sa version, champs, refus des pièces. */
async function exporterEtValider(numero: number) {
  const { document } = construireStressTest(numero);
  const { contrat } = await exporterLeDocument(document);
  assert.equal(valideurDeSchema(contrat.meta.contractVersion)(contrat), true, `construction ${numero} : schéma`);
  assert.deepEqual(champsInvalidesDuContrat(contrat), [], `construction ${numero} : champs`);
  assert.deepEqual(refusDesPieces(contrat), [], `construction ${numero} : pièces`);
  return { document, contrat };
}

for (const cas of CAS_STRESS_TEST.filter((c) => c.attente.type !== 'refus')) {
  test(`construction ${cas.numero} (${cas.nom}) : export, kit, types et ucm check conforme`, async () => {
    const { document, contrat } = await exporterEtValider(cas.numero);
    const racine = await repository(contrat, document);
    try {
      const { code, tout } = controler(racine);
      assert.equal(code, 0, tout);
      assert.doesNotMatch(tout, /non comparée|code en écart/, tout);
    } finally { rmSync(racine, { recursive: true, force: true }); }
  });
}

test('la construction refusée ne produit aucun contrat', async () => {
  const refus = CAS_STRESS_TEST.find((c) => c.attente.type === 'refus')!;
  await assert.rejects(exporterLeDocument(construireStressTest(refus.numero).document));
});

/** Le contrôle nomme la prop manquante sur sa ligne d'écart. */
const nommee = (tout: string, prop: string) => tout.split(/\r?\n/).some((ligne) => ligne.includes('prop du contrat absente du composant') && ligne.trimEnd().endsWith(` ${prop}`));

/** Une propriété sans choix ne réclame aucune déclaration dans le code. */
const propExigee = (props: Record<string, any> = {}): string | undefined => Object.keys(props).find((cle) => props[cle].type !== 'enum' || props[cle].values?.length !== 1);

test('une prop enum à une valeur retirée de l’hôte laisse ucm check conforme', async () => {
  const { document, contrat } = await exporterEtValider(1);
  const propDeLHote = Object.keys(contrat.props).find((cle) => contrat.props[cle].type === 'enum' && contrat.props[cle].values?.length === 1);
  assert.ok(propDeLHote);
  const racine = await repository(contrat, document, { propDeLHote });
  try {
    const { code, tout } = controler(racine);
    assert.equal(code, 0, tout);
    assert.equal(nommee(tout, propDeLHote), false, tout);
  } finally { rmSync(racine, { recursive: true, force: true }); }
});

for (const cas of CAS_STRESS_TEST.filter((c) => c.attente.type !== 'refus')) {
  test(`construction ${cas.numero} (${cas.nom}) : une prop retirée de l'hôte ou d'une pièce fait échouer ucm check en la nommant`, async () => {
    const { document, contrat } = await exporterEtValider(cas.numero);
    const propDeLHote = propExigee(contrat.props);
    if (propDeLHote) {
      const racine = await repository(contrat, document, { propDeLHote });
      try {
        const { code, tout } = controler(racine);
        assert.equal(code, 1, tout);
        assert.ok(nommee(tout, propDeLHote), tout);
      } finally { rmSync(racine, { recursive: true, force: true }); }
    }
    const [piece, entree] = Object.entries<any>(contrat.pieces ?? {}).find(([, e]) => propExigee(e.props) !== undefined) ?? [];
    if (piece) {
      const propDePiece = `${piece}.${propExigee(entree.props)}`;
      const racine = await repository(contrat, document, { propDePiece });
      try {
        const { code, tout } = controler(racine);
        assert.equal(code, 1, tout);
        assert.ok(nommee(tout, propDePiece), tout);
      } finally { rmSync(racine, { recursive: true, force: true }); }
    }
  });
}

test('une pièce retirée du code sans balise restante ne produit aucune limite de comparaison', async () => {
  const { document, contrat } = await exporterEtValider(1);
  const piece = Object.keys(contrat.pieces)[0];
  const racine = await repository(contrat, document, { piece });
  try {
    const { code, tout } = controler(racine);
    assert.equal(code, 0, tout);
    assert.doesNotMatch(tout, /non comparée/);
  } finally { rmSync(racine, { recursive: true, force: true }); }
});
