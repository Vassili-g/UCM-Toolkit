/**
 * Le JSON Schema publié suit-il `types.ts` ?
 *
 * C'est la seule question qui se tranche sans contrat sous la main : le fichier
 * commité est-il celui que le générateur produit aujourd'hui, et refuse-t-il ce
 * qu'un schéma doit refuser.
 *
 * Le schéma servi est celui de la 15.0 : il accepte les fabriques du banc et
 * refuse `structure.sizes`. Chaque sortie du moteur est aussi validée dans
 * `exportComponent.test.ts`, via `verifierLeSchema`.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import Ajv from 'ajv';
import { CONTRACT_VERSION } from '../src/format/version';
import { CHEMIN_DU_SCHEMA, construireLeSchema } from '../scripts/build-schema';
// @ts-expect-error Les fabriques du banc sont du JavaScript sans déclaration.
import { BASES_15 } from './banc/contrats-15.mjs';
// @ts-expect-error Les cas du banc sont du JavaScript sans déclaration.
import { CAS_CONFORMES } from './banc/cas-conformes.mjs';

const schemaCommite = JSON.parse(readFileSync(CHEMIN_DU_SCHEMA, 'utf8')) as Record<string, unknown>;

/** Ajv en draft-07, tolérant aux mots-clés `x-` que le schéma porte. */
function valideur(schema: Record<string, unknown>) {
  return new Ajv({ allErrors: true, strict: false }).compile(schema);
}

test('le schéma commité est celui que produit types.ts aujourd\'hui', () => {
  // La comparaison porte sur le JSON analysé, pas sur les octets. `.gitattributes`
  // fige bien ce fichier en LF, mais une copie de travail issue d'un autre outil
  // peut le rendre en CRLF : comparer le texte serait rouge sans aucune dérive.
  assert.deepEqual(
    schemaCommite,
    construireLeSchema(),
    'schema/ucm-contract.schema.json est périmé. Lancez « npm run schema ».',
  );
});

test('le schéma publie la version de contrat que le moteur écrit', () => {
  assert.equal(schemaCommite['x-ucm-contract-version'], CONTRACT_VERSION);
});

test('le schéma refuse un contrat vidé de sa substance', () => {
  const valider = valideur(schemaCommite);
  assert.equal(valider({}), false);
});

test('le schéma accepte chaque base et chaque cas accepté du banc 15.0', () => {
  const valider = valideur(schemaCommite);
  const cas = [
    ...Object.entries(BASES_15).map(([id, contrat]) => ({ id, contrat })),
    ...CAS_CONFORMES.filter((cas: { attendu: string }) => cas.attendu === 'accepte'),
  ];
  const refuses = cas.flatMap(({ id, contrat }) => valider((contrat as () => unknown)())
    ? [] : [{ id, erreurs: valider.errors }]);
  assert.deepEqual(refuses, []);
});

test('le schéma interdit sizes à la racine et dans chaque pièce', () => {
  const valider = valideur(schemaCommite);
  for (const proprietaire of ['hote', 'Volet', 'Perle']) {
    const contrat = BASES_15.imbrique();
    const structure = proprietaire === 'hote' ? contrat.structure : contrat.pieces[proprietaire].structure;
    structure.sizes = { small: { gap: '{layout.gap.small}' } };
    assert.equal(valider(contrat), false, proprietaire);
    assert.ok(valider.errors?.some(erreur => erreur.keyword === 'additionalProperties'
      && erreur.params.additionalProperty === 'sizes'), JSON.stringify(valider.errors));
  }
});

test('le schéma refuse une déclaration 14.0', () => {
  const valider = valideur(schemaCommite);
  const contrat = BASES_15.riche();
  assert.equal(valider(contrat), true, JSON.stringify(valider.errors));
  contrat.meta.contractVersion = '14.0';
  assert.equal(valider(contrat), false);
  assert.ok(valider.errors?.some(erreur => erreur.keyword === 'const'
    && erreur.instancePath === '/meta/contractVersion'));
});
