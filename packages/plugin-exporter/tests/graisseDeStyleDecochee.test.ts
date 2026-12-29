/** Régression de l'audit exporter-tokens-calcul-027. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { alias, collection, variable, texteInvente } from './fichierDeVariables';
import { lectureDuFichier } from './aides/lectureDuFichier';
import { construireLesTokens } from '../src/tokens/exportTokens';
import { releverLesCollections } from '../src/tokens/collections';
import { cocherUneCollection, rapprocherLeChoix } from '../src/tokens/choix';
import { construireLeContenu, verifierLExport } from '../src/tokens/contenuConstruit';

for (const liaison of ['fontStyle', 'fontWeight'] as const) {
  for (const segment of ['fontweight', 'style'] as const) {
    test(`D2 conserve la graisse STRING ${segment} liée par ${liaison}`, () => {
      const c = collection('typography', 'Typography', ['Value']);
      const v = variable(c, 'graisse', `label/large/${segment}`, 'STRING', ['Semi Bold']);
      const lecture = lectureDuFichier({ collections: [c], variables: [v], textStyles: [texteInvente({
        name: 'Label/Large', fontName: { family: 'Orbe', style: 'Semi Bold' },
        boundVariables: { [liaison]: alias(v.id) },
      })] });
      const complet = rapprocherLeChoix(releverLesCollections(lecture), null);
      const avant = construireLeContenu(lecture, complet, { etat: 'local' });
      assert.equal(verifierLExport(lecture, complet, avant.empreinte).ok, true);
      const documentComplet = JSON.parse(construireLesTokens(lecture, complet).content);
      if (segment === 'fontweight') {
        const f = documentComplet.styles.typography.label.large;
        assert.equal(f.$value.fontWeight, '{typography.label.large.fontweight}');
        assert.equal(f.$extensions, undefined);
      }
      const choix = cocherUneCollection(complet, c.id, false);
      const contenu = construireLeContenu(lecture, choix, { etat: 'local' });
      assert.equal(contenu.bloquants.length, 0);
      const filtre = JSON.parse(construireLesTokens(lecture, choix).content);
      assert.equal(filtre.styles.typography.label.large.$value.fontWeight, 600);
      const verdict = verifierLExport(lecture, choix, contenu.empreinte);
      assert.equal(verdict.ok, true, JSON.stringify(verdict));
    });
  }
}
