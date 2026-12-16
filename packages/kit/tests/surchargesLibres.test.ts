/** Les champs surchargés appartiennent à l'hôte, les autres au maître. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { proposerLesCorrections } from '../src/controles/corrections.js';
import { FORMES_LIBRES, structureLibre } from './aides/structuresLibres.js';

for (const forme of FORMES_LIBRES) {
  function instance() {
    const jeu = structureLibre(forme);
    jeu.layer.type = 'INSTANCE';
    return jeu;
  }
  const juger = (jeu: ReturnType<typeof instance>) => proposerLesCorrections(jeu.releve, jeu.catalogue, [])
    .filter((c) => c.variants.includes(jeu.variant.id));
  for (const cas of ['exact', 'ambigu', 'zero', 'sans-contour', 'rayon-sans-effet', 'ucm', 'absent']) {
    test(`${forme} taille interne : ${cas}`, () => {
      const jeu = instance();
      jeu.taille('marge', 8).scopes = ['ALL_SCOPES'];
      if (cas === 'ambigu') jeu.taille('autre', 8).scopes = ['GAP'];
      const champ = cas === 'sans-contour' ? 'strokeWeight' : cas === 'rayon-sans-effet' ? 'cornerRadius' : 'paddingLeft';
      Object.assign(jeu.layer, { taillesDInstance: cas === 'absent' ? undefined : [{
        calque: { id: 'interne', nom: 'Pli', type: 'FRAME', peintures: [], effetVisible: false, decoupe: false },
        champ, valeur: cas === 'zero' ? 0 : 8,
      }] });
      if (cas === 'ucm') delete jeu.catalogue.architecture;
      const cs = juger(jeu).filter((c) => c.code === 'C29');
      if (!['exact', 'ambigu'].includes(cas)) return assert.deepEqual(cs, []);
      assert.equal(cs.length, 1);
      assert.deepEqual(cs[0].layers, ['interne']);
      assert.equal(cs[0].faits.champ, 'paddingLeft');
      if (cas === 'ambigu') return assert.equal(cs[0].question?.candidats.length, 2);
      assert.equal(cs[0].correction?.apres.cle, 'marge');
      assert.equal(cs[0].correction?.aRelire.occurrence, jeu.layer.id);
      assert.equal(cs[0].correction?.aRelire.proprietaire, jeu.variant.id);
    });
  }
  test(`${forme} surcharge libre : fills et paddingLeft sont corrigés, itemSpacing hérité reste hors jugement`, () => {
    const jeu = instance();
    Object.assign(jeu.layer, { champsSurcharges: ['fills', 'paddingLeft'] });
    jeu.layer.valeursEnDur = [{ champ: 'paddingLeft', valeur: 8 }, { champ: 'itemSpacing', valeur: 8 }];
    jeu.couleur('couleur').scopes = ['FRAME_FILL'];
    jeu.taille('taille', 8).scopes = ['GAP'];
    const constats = juger(jeu);
    assert.deepEqual(constats.map((c) => [c.code, c.faits.champ, c.correction?.apres.cle]), [
      ['C25', 'fills', 'couleur'], ['C29', 'paddingLeft', 'taille'],
    ]);
    assert.equal(constats[0].correction?.aRelire.occurrence, undefined);
  });
  for (const champsSurcharges of [undefined, []]) {
    test(`${forme} surcharge libre : liste ${champsSurcharges ? 'vide' : 'absente'} sans constat`, () => {
      const jeu = instance();
      Object.assign(jeu.layer, { champsSurcharges });
      jeu.layer.valeursEnDur = [{ champ: 'paddingLeft', valeur: 8 }];
      jeu.couleur('couleur'); jeu.taille('taille', 8);
      assert.deepEqual(juger(jeu), []);
    });
  }
  for (const type of ['VECTOR', 'TEXT']) {
    test(`${forme} surcharge libre : ${type} interne corrigé avec les gardes de son emplacement et le mode de l'instance`, () => {
      const jeu = instance();
      const token = jeu.couleur('interne');
      token.scopes = [type === 'TEXT' ? 'TEXT_FILL' : 'SHAPE_FILL'];
      token.valeurs!.clair = { valeur: { r: 1, g: 1, b: 1, a: 1 } };
      jeu.layer.modesExplicites = { [token.collection]: 'sombre' };
      jeu.couleur('cadre').scopes = ['FRAME_FILL'];
      jeu.layer.peinturesDInstance = [{ calque: { id: 'trace', nom: 'Trait', type }, champ: 'fills', indice: 0,
        posee: { peinture: jeu.layer.peintures[0], liaison: null }, attendue: null }];
      const c = juger(jeu).find((c) => c.layers.includes('trace'));
      assert.ok(c?.correction);
      assert.equal(c.correction.apres.cle, 'interne');
      assert.equal(c.correction.aRelire.occurrence, jeu.layer.id);
      assert.equal(c.correction.aRelire.proprietaire, jeu.variant.id);
    });
  }
  for (const cas of ['inchangee', 'sans-couleur', 'liee', 'ucm', 'ambigu']) {
    test(`${forme} surcharge interne : ${cas}`, () => {
      const jeu = instance();
      jeu.couleur('a').scopes = ['SHAPE_FILL'];
      const peinture = { ...jeu.layer.peintures[0] };
      if (cas === 'sans-couleur') delete peinture.couleur;
      jeu.layer.peinturesDInstance = [{ calque: { id: 'trace', nom: 'Trait', type: 'VECTOR' }, champ: 'fills', indice: 0,
        posee: { peinture, liaison: cas === 'liee' ? { porteur: 'trace', champ: 'fills', indice: 0, variable: { id: 'v', cle: 'a', nom: 'a', collection: 'Couleurs', distante: false } } : null },
        attendue: null, ...(cas === 'inchangee' ? { inchangee: true } : {}) }];
      if (cas === 'ucm') { delete jeu.catalogue.architecture; Object.assign(jeu.layer, { champsSurcharges: ['fills'] }); }
      if (cas === 'ambigu') jeu.couleur('b').scopes = ['SHAPE_FILL'];
      const cs = juger(jeu);
      if (cas !== 'ambigu') assert.deepEqual(cs, []);
      else { assert.equal(cs[0]?.correction, undefined); assert.equal(cs[0]?.question?.candidats.length, 2); }
    });
  }
  test(`${forme} surcharge libre : plage interne au second remplissage`, () => {
    const jeu = instance();
    jeu.couleur('texte').scopes = ['TEXT_FILL'];
    jeu.layer.peinturesDInstance = [{ calque: { id: 'texte', nom: 'Libellé', type: 'TEXT' }, champ: 'fills', indice: 1,
      plage: { debut: 2, fin: 5 }, posee: { peinture: { ...jeu.layer.peintures[0], indice: 1 }, liaison: null }, attendue: null }];
    const c = juger(jeu).find((c) => c.layers.includes('texte'));
    assert.equal(c?.correction?.apres.cle, 'texte');
    assert.ok(c?.correction);
    assert.equal(c.correction.cible.indice, 1);
    assert.deepEqual(c.correction.cible.plage, { debut: 2, fin: 5 });
  });
}
