/** C49 sépare les paires mesurées en structure libre et explique le fond transparent. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLAccessibilite, phraseDInformation, type CatalogueDeReference, type LayerLu, type ReleveDeComposant } from '../src/controles/index.js';

const couleur = (r: number, g = r, b = r) => ({ r, g, b, a: 1 });
const fond = couleur(0.98);
const inactif = couleur(0.8);
const bleu = couleur(0.4, 0.5, 0.8);
const rouge = couleur(0.8, 0.4, 0.4);
function releve(transparente = false): ReleveDeComposant {
  return {
    version: 1, jeu: { cle: 'pastille', id: 'jeu', nom: 'Pastille' }, espaceDeCouleur: 'srgb',
    proprietes: [{ nom: 'Teinte', type: 'VARIANT', valeurs: ['Bleu', 'Rouge'], defaut: 'Bleu' }, { nom: 'Etat', type: 'VARIANT', valeurs: ['Repos', 'Inactif'], defaut: 'Repos' }],
    lecture: { layersLus: 12, layersNonLus: 0, variantsNonLus: [], manquees: [] },
    variants: ['Repos', 'Inactif'].flatMap((Etat) => ['Bleu', 'Rouge'].map((Teinte) => {
      const nom = `Teinte=${Teinte}, Etat=${Etat}`;
      const calque = (id: string, parent: string | null, nom: string): LayerLu => ({ id, parent, nom, type: 'FRAME', visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 100, hauteur: 40 }, peintures: [], liaisons: [], valeursEnDur: [] });
      const peinture = (c: ReturnType<typeof couleur>) => ({ champ: 'fills' as const, indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: c });
      const racine = calque(`${nom}:r`, null, 'Pastille');
      const surface = calque(`${nom}:f`, racine.id, 'Fond');
      if (!transparente) surface.peintures = [peinture(fond)];
      const texte = calque(`${nom}:t`, surface.id, 'Libelle');
      texte.type = 'TEXT';
      texte.texte = { style: null, plages: [{ debut: 0, fin: 4, fontSize: 14, fontWeight: 400, peintures: [peinture(Etat === 'Inactif' ? inactif : Teinte === 'Bleu' ? bleu : rouge)], liaisons: [] }] };
      return { id: nom, nom, valeurs: { Teinte, Etat }, layers: [racine, surface, texte], modesEffectifs: {} };
    })),
  };
}
const catalogue = (libre: boolean): CatalogueDeReference => ({ version: 1, library: null, collections: [], variables: [], ...(libre ? { architecture: 'libre' } : {}) });
const mesures = (r = releve(), libre = true) => controlerLAccessibilite(r, catalogue(libre), { niveau: 'AA' }).filter((c) => c.code === 'C49' && !c.limite);

test('trois paires donnent trois cartes avec leurs rapports et variantes, aux identifiants stables', () => {
  const cartes = mesures();
  assert.equal(cartes.length, 3);
  for (const carte of cartes) {
    const r = releve();
    r.variants = r.variants.filter((v) => carte.variants.includes(v.nom));
    assert.equal(carte.faits.rapport, mesures(r)[0].faits.rapport);
    assert.match(carte.id, /:[0-9a-f]{6}:[0-9a-f]{6}$/);
  }
  assert.equal(new Set(cartes.map((c) => c.faits.rapport)).size, 3);
  assert.deepEqual(cartes.map((c) => c.variants.length), [1, 1, 2]);
  assert.deepEqual(mesures({ ...releve(), variants: releve().variants.reverse() }).map((c) => c.id).sort(), cartes.map((c) => c.id).sort());
});

test('deux variantes de même paire partagent une carte', () => {
  const r = releve();
  r.variants = r.variants.filter((v) => v.valeurs.Etat === 'Inactif');
  const cartes = mesures(r);
  assert.equal(cartes.length, 1);
  assert.deepEqual(cartes[0].variants, r.variants.map((v) => v.nom));
});

test('la structure UCM garde une carte au pire rapport', () => {
  const cartes = mesures(releve(), false);
  assert.equal(cartes.length, 1);
  assert.equal(cartes[0].variants.length, 4);
  assert.equal(cartes[0].faits.rapport, Math.min(...mesures().map((c) => Number(c.faits.rapport))));
});

test('le fond transparent nomme l’élément mesuré : un anneau de focus n’est pas un texte', () => {
  const contexte = { composant: 'Pastille', variants: [], layers: new Map(), citer: (m: unknown) => JSON.stringify(m) } as unknown as Parameters<typeof phraseDInformation>[1];
  const limite = controlerLAccessibilite(releve(true), catalogue(true), { niveau: 'AA' }).find((c) => c.code === 'C49' && c.faits.raison === 'fond-sans-opacite');
  assert.ok(limite);
  const phrase = (usage: string): string => JSON.stringify(phraseDInformation({ ...limite, faits: { ...limite.faits, usage } }, contexte));
  assert.match(phrase('anneau'), /: l’anneau de focus prend le fond/);
  assert.match(phrase('icone'), /: l’icône prend le fond/);
  assert.match(phrase('stroke'), /: le stroke prend le fond/);
});

test('le fond transparent vient du parent seulement en structure libre', () => {
  const contexte = { composant: 'Pastille', variants: [], layers: new Map(), citer: (m: unknown) => JSON.stringify(m) } as unknown as Parameters<typeof phraseDInformation>[1];
  for (const libre of [true, false]) {
    const limite = controlerLAccessibilite(releve(true), catalogue(libre), { niveau: 'AA' }).find((c) => c.code === 'C49' && c.faits.raison === 'fond-sans-opacite');
    assert.ok(limite);
    const phrase = JSON.stringify(phraseDInformation(limite, contexte));
    assert.match(phrase, libre ? /Le fond de cette variante est transparent/ : /Le plugin n’a pas trouvé de fond opaque/);
    if (libre) assert.match(phrase, /le texte prend le fond de l’endroit où le composant est posé/);
  }
});
