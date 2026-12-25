import assert from 'node:assert/strict';
import test from 'node:test';
import { sansLaCascadeDesVariants } from '@ucm-kit/core/controles';
import { creerLesRequetes } from '../src/sandbox/analyse';

// Deux Analyser de suite sans changement : toutes les entrées des corrections sont égales, mais les familles portent un C84.
test('corrections se reprend quand rien ne change, même avec un C84 qui retire la cascade des variants', async () => {
  const c84: any = { code: 'C84', famille: 'variants', faits: { n: 2, total: 2 }, cle: 'Button' };
  const c32: any = { code: 'C32', famille: 'tokens', faits: { motif: 'sans-variant', token: 'button/color/bg' }, cle: 'button/color/bg' };
  const c7: any = { code: 'C7', famille: 'variants', faits: {}, cle: 'Button/State' };
  const brutOublis = [c84, c32, c7];
  const sorties: any = {
    releve: { jeu: { cle: 'Button' } }, catalogue: { a: 1 }, niveau: 'AA', moteur: { m: 1 }, regles: null, architectureUcm: false,
    hote: undefined, couleursDeLaPiece: undefined, contrasteDeLaPiece: undefined,
  };
  const correctionsRetenues: any[] = [{ code: 'X', faits: {} }];
  const entree: any = {
    sorties,
    requetes: {
      'controle-nommage': { resultat: [] }, 'controle-mapping': { resultat: [] }, 'controle-couches': { resultat: [] },
      'controle-oublis': { resultat: brutOublis }, 'controle-accessibilite': { resultat: [] }, 'controle-typographie': { resultat: [] },
      corrections: { resultat: correctionsRetenues }, projection: { resultat: { visibles: correctionsRetenues, ignores: [] } },
    },
  };
  // Les valeurs actuelles, posées comme `analyser` les pose : `controles` est le rassemblement filtré (ligne 1987, 2611).
  const actuelles = new Map<any, unknown>(Object.entries(sorties));
  const controles = sansLaCascadeDesVariants(brutOublis);
  assert.equal(controles.length, 1, 'le filtre retire C7 et C32 sans-variant');
  actuelles.set('controles', controles);
  const { requete } = creerLesRequetes(entree, actuelles);
  let rejoue = false;
  const resultat = await requete('corrections', async () => { rejoue = true; return []; });
  assert.equal(rejoue, false, 'corrections ne devrait pas se rejouer : ses entrées sont identiques');
  assert.equal(resultat, correctionsRetenues);
});

// Témoin : sans C84, la même situation se reprend.
test('témoin : sans C84, corrections se reprend', async () => {
  const c7: any = { code: 'C7', famille: 'variants', faits: {}, cle: 'Button/State' };
  const sorties: any = { releve: { jeu: { cle: 'Button' } }, catalogue: { a: 1 }, niveau: 'AA', moteur: { m: 1 }, regles: null, architectureUcm: false, hote: undefined, couleursDeLaPiece: undefined, contrasteDeLaPiece: undefined };
  const correctionsRetenues: any[] = [{ code: 'X', faits: {} }];
  const entree: any = { sorties, requetes: { 'controle-oublis': { resultat: [c7] }, corrections: { resultat: correctionsRetenues } } };
  const actuelles = new Map<any, unknown>(Object.entries(sorties));
  actuelles.set('controles', sansLaCascadeDesVariants([c7]));
  const { requete } = creerLesRequetes(entree, actuelles);
  let rejoue = false;
  await requete('corrections', async () => { rejoue = true; return []; });
  assert.equal(rejoue, false);
});
