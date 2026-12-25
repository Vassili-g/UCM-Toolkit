/**
 * un cran propre réglé dans la table d'essai survit au chargement
 * d'une autre recette qui ne le porte pas ; la garantie G6 disparaît du bilan.
 * La page tourne contre un DOM minimal : le test passe par les vrais gestes
 * (stockage relu au démarrage, clic sur « Démonstration »).
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { construireModele, lireRecette, recetteDeDemonstration } from '../src/modele/modele';

type Ecouteur = (evenement: any) => void;
interface Element {
  innerHTML: string;
  textContent: string;
  ecouteurs: Record<string, Ecouteur[]>;
  addEventListener(type: string, ecouteur: Ecouteur): void;
}

const elements = new Map<string, Element>();
function element(id: string): Element {
  let trouve = elements.get(id);
  if (!trouve) {
    const ecouteurs: Record<string, Ecouteur[]> = {};
    trouve = { innerHTML: '', textContent: '', ecouteurs, addEventListener: (type, ecouteur) => { (ecouteurs[type] ??= []).push(ecouteur); } };
    elements.set(id, trouve);
  }
  return trouve;
}

const minuteurs: (() => void)[] = [];
const stockage = new Map<string, string>();
const vider = () => { while (minuteurs.length) minuteurs.shift()!(); };

/** La démonstration avec un cran propre, 250, entre 200 et 300. */
function recetteA250() {
  const base = recetteDeDemonstration();
  const rang = base.crans.indexOf(300);
  const milieu = (courbe: readonly number[]) => Math.round(((courbe[rang - 1] + courbe[rang]) / 2) * 1000) / 1000;
  const inserer = <T>(liste: readonly T[], valeur: T) => [...liste.slice(0, rang), valeur, ...liste.slice(rang)];
  return {
    ...base,
    crans: inserer(base.crans, 250),
    courbes: { light: inserer(base.courbes.light, milieu(base.courbes.light)), dark: inserer(base.courbes.dark, milieu(base.courbes.dark)) },
  };
}

test('après « Démonstration », les garanties jugées égalent celles du kit, ou l’essai est écarté', async () => {
  const a250 = recetteA250();
  const lue = lireRecette(JSON.stringify(a250));
  assert.ok('recette' in lue, `La recette à 250 doit être valide : ${JSON.stringify(lue)}`);

  // L'utilisateur a réglé page/border Light sur 250 dans la recette à 250 : la page le garde en mémoire.
  stockage.set('ucm-banc-du-moteur', JSON.stringify({
    etat: { essai: { table: { light: { 'page/border': 250 } }, exigences: { fondsSurvoles: true, fondsAppuyes: true } } },
    recette: JSON.stringify(a250),
    chargee: JSON.stringify(a250),
    nom: 'Recette à 250',
  }));
  (globalThis as any).window = {
    localStorage: { getItem: (cle: string) => stockage.get(cle) ?? null, setItem: (cle: string, valeur: string) => stockage.set(cle, valeur) },
    setTimeout: (fn: () => void) => { minuteurs.push(fn); return minuteurs.length; },
    clearTimeout: () => { minuteurs.length = 0; },
  };
  (globalThis as any).document = { getElementById: element, addEventListener: () => {} };

  await import('../src/vues/page');
  vider();
  const avant = /<b>\d+<\/b> garanties manquées sur (\d+)/.exec(element('contenu').innerHTML);
  assert.ok(avant, 'Le bilan doit s’afficher sur la recette à 250.');

  // Clic sur « Démonstration » : une recette sans 250.
  const cible = { closest: () => ({ dataset: { geste: 'demonstration' } }) };
  for (const ecouteur of element('reglages').ecouteurs.click ?? []) ecouteur({ target: cible });
  vider();

  const bilan = /<b>\d+<\/b> garanties manquées sur (\d+)/.exec(element('contenu').innerHTML);
  assert.ok(bilan, 'Le bilan doit s’afficher après la démonstration.');
  const duKit = construireModele(recetteDeDemonstration()).mesures.filter((mesure) => mesure.regle.startsWith('G') && mesure.seuil !== undefined).length;
  const memoire = JSON.parse(stockage.get('ucm-banc-du-moteur')!);
  const essaiEcarte = Object.keys(memoire.etat.essai.table.light ?? {}).length === 0;
  assert.ok(
    essaiEcarte || Number(bilan[1]) === duKit,
    `Garanties jugées : ${bilan[1]} au lieu de ${duKit} ; l'essai garde ${JSON.stringify(memoire.etat.essai.table)} et le bilan ne le dit pas.`,
  );
});
