/** Les scopes départagent les candidats libres ; une taille exige une unicité prouvée dans le catalogue. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { proposerLesCorrections } from '../src/controles/corrections.js';
import { scopeAdmetLeChamp } from '../src/controles/portees.js';
import { FORMES_LIBRES, structureLibre } from './aides/structuresLibres.js';

type Jeu = ReturnType<typeof structureLibre>;
function constat(jeu: Jeu, code = 'C25') {
  const c = proposerLesCorrections(jeu.releve, jeu.catalogue, []).find((c) => c.code === code && c.layers.includes(jeu.layer.id));
  assert.ok(c);
  return c;
}
function mesure(jeu: Jeu, champ = 'paddingLeft') {
  jeu.layer.valeursEnDur = [{ champ, valeur: 4 }];
  return constat(jeu, 'C29');
}
function horsDuComposant(jeu: Jeu, cle: string, scope = 'GAP') {
  const token = jeu.taille(cle, 4);
  token.nom = `Tuile/${cle}`;
  token.collection = 'Autre';
  token.scopes = [scope];
  return token;
}

for (const forme of FORMES_LIBRES) {
  test(`${forme} C25 écarte le scope vide`, () => {
    const jeu = structureLibre(forme);
    jeu.couleur('vide').scopes = [];
    jeu.couleur('cible').scopes = ['ALL_SCOPES'];
    assert.equal(constat(jeu).correction?.apres.cle, 'cible');
  });
  for (const [type, cible] of [['FRAME', 'cadre'], ['TEXT', 'texte'], ['RECTANGLE', undefined]] as const) {
    test(`${forme} C25 filtre le remplissage de ${type}`, () => {
      const jeu = structureLibre(forme);
      jeu.layer.type = type;
      jeu.couleur('cadre').scopes = ['FRAME_FILL'];
      jeu.couleur('texte').scopes = ['TEXT_FILL'];
      const c = constat(jeu);
      assert.equal(c.correction?.apres.cle, cible);
      assert.equal(c.question, undefined);
    });
  }
  for (const scope of ['ALL_SCOPES', 'ALL_FILLS', 'STROKE_COLOR']) {
    for (const champ of ['fills', 'strokes'] as const) {
      test(`${forme} ${scope} sur ${champ}`, () => {
        const jeu = structureLibre(forme);
        jeu.layer.peintures[0].champ = champ;
        jeu.couleur('cible').scopes = [scope];
        const admis = scope === 'ALL_SCOPES' || (champ === 'fills' ? scope === 'ALL_FILLS' : scope === 'STROKE_COLOR');
        const c = constat(jeu);
        assert.equal(c.correction?.apres.cle, admis ? 'cible' : undefined);
        assert.equal(c.question, undefined);
      });
    }
  }
  for (const [champ, cible] of [['paddingLeft', 'marge'], ['topLeftRadius', 'arrondi']] as const) {
    test(`${forme} C29 choisit ${cible} pour ${champ}`, () => {
      const jeu = structureLibre(forme);
      jeu.taille('arrondi', 4).scopes = ['CORNER_RADIUS'];
      jeu.taille('marge', 4, 'petite', 'autre').scopes = ['GAP'];
      assert.equal(mesure(jeu, champ).correction?.apres.cle, cible);
    });
  }
  test(`${forme} C29 écarte tous les scopes incompatibles`, () => {
    const jeu = structureLibre(forme);
    jeu.taille('vide', 4).scopes = [];
    jeu.taille('arrondi', 4).scopes = ['CORNER_RADIUS'];
    const c = mesure(jeu);
    assert.equal(c.correction, undefined);
    assert.equal(c.question, undefined);
  });
  test(`${forme} C29 ne juge pas le scope absent d'une variable non chargée`, () => {
    const jeu = structureLibre(forme);
    const token = jeu.taille('inconnu', 4);
    token.etat = 'non-chargee'; delete token.scopes; delete token.valeurs;
    const c = mesure(jeu);
    assert.equal(c.correction, undefined);
    assert.equal(c.faits.recherche, 'incomplete');
  });
  test(`${forme} C29 place les tokens du composant avant les autres dans l'ordre du catalogue`, () => {
    const jeu = structureLibre(forme);
    horsDuComposant(jeu, 'tiers1');
    jeu.taille('propre1', 4).scopes = ['GAP'];
    horsDuComposant(jeu, 'tiers2');
    jeu.taille('propre2', 4).scopes = ['GAP'];
    const c = mesure(jeu);
    assert.equal(c.correction, undefined);
    assert.deepEqual(c.question?.candidats.map((v) => v.cle), ['propre1', 'propre2', 'tiers1', 'tiers2']);
  });
  test(`${forme} C29 ignore un tiers d'un autre scope`, () => {
    const jeu = structureLibre(forme);
    jeu.taille('propre', 4).scopes = ['GAP'];
    horsDuComposant(jeu, 'tiers', 'CORNER_RADIUS');
    assert.equal(mesure(jeu).correction?.apres.cle, 'propre');
  });
  test(`${forme} C29 pose une question pour un token propre et un tiers exacts`, () => {
    const jeu = structureLibre(forme);
    horsDuComposant(jeu, 'tiers');
    jeu.taille('propre', 4).scopes = ['GAP'];
    const c = mesure(jeu);
    assert.equal(c.correction, undefined);
    assert.deepEqual(c.question?.candidats.map((v) => v.cle), ['propre', 'tiers']);
  });
  test(`${forme} C29 lit aussi le mode forcé du token propre et suit son alias`, () => {
    const jeu = structureLibre(forme);
    const propre = jeu.taille('propre', 4);
    propre.scopes = ['GAP'];
    propre.valeurs = { clair: { valeur: 9 }, sombre: { alias: 'source' } };
    const source = horsDuComposant(jeu, 'source', 'CORNER_RADIUS');
    source.valeurs = { clair: { valeur: 9 }, sombre: { valeur: 4 } };
    jeu.layer.modesExplicites = { [propre.collection]: 'sombre' };
    assert.equal(mesure(jeu).correction?.apres.cle, 'propre');
  });
  for (const [champ, scope] of [['width', 'WIDTH_HEIGHT'], ['strokeWeight', 'STROKE_FLOAT'], ['inconnu', '']] as const) {
    test(`${forme} C29 filtre ${champ} par son scope connu seulement`, () => {
      const jeu = structureLibre(forme);
      jeu.layer.peintures.push({ ...jeu.layer.peintures[0], champ: 'strokes' });
      jeu.taille('propre', 4).scopes = scope ? [scope] : [];
      if (champ === 'strokeWeight') assert.equal(mesure(jeu, champ).correction?.apres.cle, 'propre');
      else assert.equal(scopeAdmetLeChamp(jeu.catalogue.variables[0], jeu.layer, { champ }), true);
    });
  }
  test(`${forme} C29 lit le tiers dans le mode du calque`, () => {
    const jeu = structureLibre(forme);
    jeu.taille('propre', 4).scopes = ['GAP'];
    const tiers = horsDuComposant(jeu, 'tiers');
    tiers.valeurs!.sombre = { valeur: 8 };
    jeu.layer.modesExplicites = { Autre: 'sombre' };
    assert.equal(mesure(jeu).correction?.apres.cle, 'propre');
  });
  test(`${forme} C29 pose une question à un candidat quand la library garde des FLOAT non chargés`, () => {
    const jeu = structureLibre(forme);
    jeu.catalogue.library = { nom: 'Atelier', cle: 'atelier' };
    jeu.taille('propre', 4).scopes = ['GAP'];
    const tiers = horsDuComposant(jeu, 'tiers');
    tiers.etat = 'non-chargee'; delete tiers.valeurs; delete tiers.scopes;
    const c = mesure(jeu);
    assert.equal(c.correction, undefined);
    assert.deepEqual(c.question?.candidats.map((v) => v.cle), ['propre']);
    assert.equal(c.faits.recherche, undefined);
  });
  test(`${forme} C29 ne cherche pas hors du composant sans candidat propre`, () => {
    const jeu = structureLibre(forme);
    horsDuComposant(jeu, 'tiers');
    const c = mesure(jeu);
    assert.equal(c.correction, undefined);
    assert.equal(c.question, undefined);
  });
  test(`${forme} C25 ne compte pas les couleurs hors du composant`, () => {
    const jeu = structureLibre(forme);
    jeu.couleur('propre').scopes = ['ALL_FILLS'];
    for (const cle of ['tiers1', 'tiers2']) {
      const token = jeu.couleur(cle);
      token.nom = `Tuile/${cle}`; token.collection = 'Autre'; token.scopes = ['ALL_FILLS'];
    }
    assert.equal(constat(jeu).correction?.apres.cle, 'propre');
  });
  test(`${forme} la structure UCM garde son résultat avec les mêmes données`, () => {
    const jeu = structureLibre(forme);
    jeu.couleur('vide').scopes = [];
    jeu.couleur('texte').scopes = ['TEXT_FILL'];
    jeu.taille('propre', 4).scopes = ['GAP'];
    horsDuComposant(jeu, 'tiers');
    delete jeu.catalogue.architecture;
    const avant = proposerLesCorrections(jeu.releve, jeu.catalogue, []);
    for (const token of jeu.catalogue.variables) delete token.scopes;
    assert.deepEqual(proposerLesCorrections(jeu.releve, jeu.catalogue, []), avant);
  });
}

test('en structure UCM, un scope incompatible et un tiers exact ne retirent pas la correction existante', () => {
  const jeu = structureLibre('A');
  delete jeu.catalogue.architecture;
  jeu.releve.jeu.nom = 'Card';
  jeu.releve.proprietes = [{ nom: 'Size', type: 'VARIANT', valeurs: ['Medium'], defaut: 'Medium' }];
  jeu.releve.variants = [jeu.variant]; jeu.variant.valeurs = { Size: 'Medium' };
  jeu.catalogue.collections.push({ cle: 'components', nom: 'components', role: 'components', etat: 'lue', modes: [{ id: 'clair', nom: 'Clair' }] });
  const propre = jeu.taille('propre', 4);
  propre.nom = 'card/size/md/radius'; propre.collection = 'components'; propre.scopes = ['GAP'];
  horsDuComposant(jeu, 'tiers', 'CORNER_RADIUS');
  const c = mesure(jeu, 'cornerRadius');
  assert.equal(c.correction?.apres.cle, 'propre');
  assert.equal(c.question, undefined);
});
