/** `hotesDeLaPiece` : les composants qui posent une pièce interne, sur un document inventé et un port simulé. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { hotesDeLaPiece, type NoeudHote, type PortDesHotes } from '../src/sandbox/hotesDeLaPiece';

interface Faux extends NoeudHote {
  parent: Faux | null;
  children?: Faux[];
  visible?: boolean;
  principal?: Faux;
  /** Le calque du maître que cette instance copie, quand le test le décide ; sinon une instance du même composant sous le maître. */
  source?: Faux | null;
}

let compteur = 0;
function noeud(type: string, name: string, parent: Faux | null = null, extra: Partial<Faux> = {}): Faux {
  const n: Faux = { id: `${type[0]}${++compteur}`, name, type, parent, ...extra };
  if (parent) (parent.children ??= []).push(n);
  return n;
}
/** Un jeu de variants, ses variantes, et la page qui le porte. */
function jeu(nom: string, variantes: string[], page: Faux): Faux {
  const ensemble = noeud('COMPONENT_SET', nom, page);
  for (const v of variantes) noeud('COMPONENT', v, ensemble);
  return ensemble;
}
/** Pose une instance du composant sous `parent`. */
const poser = (de: Faux, parent: Faux, extra: Partial<Faux> = {}): Faux => noeud('INSTANCE', de.name, parent, { principal: de, ...extra });

interface Reglages { annule?: () => boolean; refuse?: boolean; refuserPrincipal?: boolean; masquees?: boolean; pauses?: number[] }
function port(tous: Faux[], r: Reglages = {}): PortDesHotes {
  const nb = r.pauses ?? [0];
  return {
    async instancesDe(composant) {
      if (r.refuse) throw new Error('lecture refusée');
      return tous.filter((n) => n.type === 'INSTANCE' && n.principal === composant);
    },
    parentDe: (n) => (n as Faux).parent,
    async principalDe(i) { return r.refuserPrincipal ? null : ((i as Faux).principal ?? null); },
    async sourceDe(n, instance) {
      const f = n as Faux;
      if (f.source !== undefined) return f.source;
      const cherche = (parent: Faux | undefined): Faux | null => {
        for (const enfant of parent?.children ?? []) {
          if (enfant.type === 'INSTANCE' && enfant.principal === f.principal) return enfant;
          const dedans = cherche(enfant);
          if (dedans) return dedans;
        }
        return null;
      };
      return cherche((instance as Faux).principal);
    },
    async pause() { nb[0]++; },
    annule: r.annule ?? (() => false),
    instancesMasqueesIgnorees: r.masquees,
  };
}
const tout = (page: Faux): Faux[] => {
  const sortie: Faux[] = [];
  const marche = (n: Faux) => { sortie.push(n); n.children?.forEach(marche); };
  marche(page);
  return sortie;
};

function decor() {
  const page = noeud('PAGE', 'Page');
  const pastille = jeu('.Pastille', ['Size=sm', 'Size=lg'], page);
  return { page, pastille };
}

test('un seul hôte : un composant autonome qui pose la pièce', async () => {
  const { page, pastille } = decor();
  const groupe = noeud('COMPONENT', 'Groupe', page);
  poser(pastille.children![0], groupe);
  poser(pastille.children![1], noeud('FRAME', 'ligne', groupe));
  const r = await hotesDeLaPiece(pastille, port(tout(page)));
  assert.equal(r.statut, 'unique');
  assert.equal(r.hotes[0].id, groupe.id);
  assert.equal(r.hotes[0].nom, 'Groupe');
  assert.deepEqual(r.hotes[0].occurrences.map((o) => o.variante), ['Size=sm', 'Size=lg']);
  assert.deepEqual(r.hotes[0].occurrences[0].chemin, []);
});

test('un variant désigne son jeu, et deux hôtes donnent « plusieurs »', async () => {
  const { page, pastille } = decor();
  const groupe = jeu('Groupe', ['t=1', 't=2'], page);
  const segment = jeu('Segment', ['a'], page);
  poser(pastille.children![0], groupe.children![0]);
  poser(pastille.children![0], groupe.children![1]);
  poser(pastille.children![1], segment.children![0]);
  const r = await hotesDeLaPiece(pastille, port(tout(page)));
  assert.equal(r.statut, 'plusieurs');
  assert.deepEqual(r.hotes.map((h) => h.id).sort(), [groupe.id, segment.id].sort());
  assert.equal(r.hotes.find((h) => h.id === groupe.id)?.occurrences.length, 2);
});

test('aucune instance : « aucun », la recherche étant complète', async () => {
  const { page, pastille } = decor();
  const r = await hotesDeLaPiece(pastille, port(tout(page)));
  assert.equal(r.statut, 'aucun');
  assert.deepEqual(r.hotes, []);
});

test('une instance posée sur une page ne désigne aucun hôte', async () => {
  const { page, pastille } = decor();
  poser(pastille.children![0], noeud('FRAME', 'Cadre', page));
  const r = await hotesDeLaPiece(pastille, port(tout(page)));
  assert.equal(r.statut, 'aucun');
  assert.equal(r.instancesLues, 1);
});

test('une pièce posée dans une autre pièce : l\'hôte final est trouvé et le chemin est gardé', async () => {
  const { page, pastille } = decor();
  const enveloppe = noeud('COMPONENT', '.enveloppePastille', page);
  poser(pastille.children![0], enveloppe);
  const groupe = noeud('COMPONENT', 'Groupe', page);
  poser(enveloppe, groupe);
  const r = await hotesDeLaPiece(pastille, port(tout(page)));
  assert.equal(r.statut, 'unique');
  assert.equal(r.hotes[0].nom, 'Groupe');
  assert.deepEqual(r.hotes[0].occurrences[0].chemin, ['.enveloppePastille']);
});

test('une instance imbriquée dans une instance de pièce se rattache à la pièce, pas à celui qui la pose', async () => {
  const { page, pastille } = decor();
  const enveloppe = noeud('COMPONENT', '.enveloppePastille', page);
  const dedans = poser(pastille.children![0], enveloppe);
  const groupe = noeud('COMPONENT', 'Groupe', page);
  const posee = poser(enveloppe, groupe);
  // Figma liste aussi l'instance imbriquée dans l'instance de l'enveloppe.
  poser(pastille.children![0], posee);
  const r = await hotesDeLaPiece(pastille, port(tout(page)));
  assert.equal(r.statut, 'unique');
  assert.equal(dedans.parent, enveloppe);
  assert.equal(r.hotes[0].occurrences.length, 1);
  assert.equal(r.hotes[0].nom, 'Groupe');
});

test('une occurrence dans un calque masqué est trouvée et marquée', async () => {
  const { page, pastille } = decor();
  const groupe = noeud('COMPONENT', 'Groupe', page);
  poser(pastille.children![0], noeud('FRAME', 'cache', groupe, { visible: false }));
  const r = await hotesDeLaPiece(pastille, port(tout(page)));
  assert.equal(r.statut, 'unique');
  assert.equal(r.hotes[0].occurrences[0].masquee, true);
  assert.equal(r.instancesMasqueesIgnorees, false);
});

test('le port annonce que les instances masquées ne sont pas lues', async () => {
  const { page, pastille } = decor();
  const r = await hotesDeLaPiece(pastille, port(tout(page), { masquees: true }));
  assert.equal(r.instancesMasqueesIgnorees, true);
});

test('un cycle entre deux pièces ne boucle pas', async () => {
  const { page, pastille } = decor();
  const a = noeud('COMPONENT', '.A', page);
  const b = noeud('COMPONENT', '.B', page);
  poser(pastille.children![0], a);
  poser(a, b);
  poser(b, a);
  const groupe = noeud('COMPONENT', 'Groupe', page);
  poser(b, groupe);
  const r = await hotesDeLaPiece(pastille, port(tout(page)));
  assert.equal(r.cycle, true);
  assert.equal(r.statut, 'unique');
  assert.equal(r.hotes[0].nom, 'Groupe');
  assert.deepEqual(r.hotes[0].occurrences[0].chemin, ['.A', '.B']);
});

test('une lecture refusée donne « incomplet », jamais « aucun »', async () => {
  const { page, pastille } = decor();
  const r = await hotesDeLaPiece(pastille, port(tout(page), { refuse: true }));
  assert.equal(r.statut, 'incomplet');
  assert.equal(r.raison, 'lecture');
  assert.match(r.erreur ?? '', /refusée/);
});

test('un maître illisible donne « incomplet »', async () => {
  const { page, pastille } = decor();
  const groupe = noeud('COMPONENT', 'Groupe', page);
  const posee = poser(groupe, page);
  poser(pastille.children![0], posee);
  const r = await hotesDeLaPiece(pastille, port(tout(page), { refuserPrincipal: true }));
  assert.equal(r.statut, 'incomplet');
  assert.equal(r.raison, 'lecture');
});

test('une annulation donne « incomplet »', async () => {
  const { page, pastille } = decor();
  const groupe = noeud('COMPONENT', 'Groupe', page);
  poser(pastille.children![0], groupe);
  const r = await hotesDeLaPiece(pastille, port(tout(page), { annule: () => true }));
  assert.equal(r.statut, 'incomplet');
  assert.equal(r.raison, 'annulation');
});

test('la borne atteinte donne « incomplet », même sans hôte trouvé', async () => {
  const { page, pastille } = decor();
  for (let i = 0; i < 5; i++) poser(pastille.children![0], noeud('FRAME', `c${i}`, page));
  const r = await hotesDeLaPiece(pastille, port(tout(page)), { borne: 3 });
  assert.equal(r.statut, 'incomplet');
  assert.equal(r.raison, 'borne');
  assert.equal(r.instancesLues, 3);
});

test('une instance du même hôte compte une fois, et la pause est cédée par lots', async () => {
  const { page, pastille } = decor();
  const groupe = noeud('COMPONENT', 'Groupe', page);
  for (let i = 0; i < 5; i++) poser(pastille.children![i % 2], noeud('FRAME', `l${i}`, groupe));
  const pauses = [0];
  const r = await hotesDeLaPiece(pastille, port(tout(page), { pauses }), { lot: 2 });
  assert.equal(r.statut, 'unique');
  assert.equal(r.hotes.length, 1);
  assert.equal(r.hotes[0].occurrences.length, 5);
  assert.equal(pauses[0], 2);
});

test('une pièce donnée en composant autonome se lit comme un jeu à une variante', async () => {
  const page = noeud('PAGE', 'Page');
  const seule = noeud('COMPONENT', '.enveloppePastille', page);
  const groupe = noeud('COMPONENT', 'Groupe', page);
  poser(seule, groupe);
  const r = await hotesDeLaPiece(seule, port(tout(page)));
  assert.equal(r.statut, 'unique');
});

test('P41 3.3 : la recherche rend les nœuds et les pages qu’elle a lus', async () => {
  const { page, pastille } = decor();
  const autrePage = noeud('PAGE', 'Autre');
  const enveloppe = noeud('COMPONENT', '.enveloppePastille', autrePage);
  poser(pastille.children![0], enveloppe);
  const groupe = noeud('COMPONENT', 'Groupe', page);
  const hotePose = poser(enveloppe, noeud('FRAME', 'ligne', groupe));
  const r = await hotesDeLaPiece(pastille, port([...tout(page), ...tout(autrePage)]));
  assert.deepEqual([...r.lues.noeuds].sort(), [enveloppe.id, groupe.id, hotePose.id].sort(), 'l’hôte, la pièce intermédiaire et l’instance qui pose l’hôte');
  assert.deepEqual([...r.lues.pages].sort(), [autrePage.id, page.id].sort());
});

test('P41 3.3 : une recherche arrêtée garde ce qu’elle a lu avant l’arrêt, et une page inconnue reste `null`', async () => {
  const hors = noeud('COMPONENT_SET', '.Pastille');
  noeud('COMPONENT', 'Size=sm', hors);
  const groupe = noeud('COMPONENT', 'Groupe');
  poser(hors.children![0], groupe);
  const r = await hotesDeLaPiece(hors, port([hors, ...hors.children!, groupe, ...(groupe.children ?? [])]));
  assert.equal(r.statut, 'unique');
  assert.deepEqual(r.lues.pages, [null]);
  const refusee = await hotesDeLaPiece(hors, port([hors], { refuse: true }));
  assert.equal(refusee.statut, 'incomplet');
  assert.deepEqual(refusee.lues.noeuds, []);
});

// --- Tour 1 de la passe de vérification, paquet F : failles F-1 et F-8 ----------------------------------------------------------------

test('P41 3.2 (F-1) : deux occurrences de la pièce dans une même pièce intermédiaire ne font pas un cycle', async () => {
  const { page, pastille } = decor();
  const enveloppe = noeud('COMPONENT', '.Enveloppe', page);
  poser(pastille.children![0], enveloppe);
  poser(pastille.children![0], enveloppe);
  const groupe = noeud('COMPONENT', 'Groupe', page);
  poser(enveloppe, groupe);
  const r = await hotesDeLaPiece(pastille, port(tout(page)));
  assert.equal(r.statut, 'unique');
  assert.equal(r.cycle, false);
});

test('P41 3.2 (F-1) : une pièce que deux chemins atteignent n’est ni relancée ni prise pour un cycle', async () => {
  const { page, pastille } = decor();
  const a = noeud('COMPONENT', '.A', page);
  const b = noeud('COMPONENT', '.B', page);
  const fin = noeud('COMPONENT', '.Fin', page);
  poser(pastille.children![0], a);
  poser(pastille.children![0], b);
  poser(a, fin);
  poser(b, fin);
  const groupe = noeud('COMPONENT', 'Groupe', page);
  poser(fin, groupe);
  const r = await hotesDeLaPiece(pastille, port(tout(page)));
  assert.equal(r.cycle, false);
  assert.equal(r.statut, 'unique');
  assert.equal(r.hotes[0].occurrences.length, 1, 'l’occurrence de l’hôte se compte une fois');
});

test('P41 3.2 (F-8) : une annulation levée pendant la dernière lecture ne rend jamais « aucun »', async () => {
  const page = noeud('PAGE', 'Page');
  const solo = noeud('COMPONENT', '.Solo', page);
  let annule = false;
  const base = port(tout(page), { annule: () => annule });
  const r = await hotesDeLaPiece(solo, { ...base, async instancesDe() { annule = true; return []; } });
  assert.equal(r.statut, 'incomplet');
  assert.equal(r.raison, 'annulation');
});

test('P41 3.2 (F-8) : une annulation levée pendant la lecture du maître d’un ancêtre ne conclut pas la recherche', async () => {
  const page = noeud('PAGE', 'Page');
  const solo = noeud('COMPONENT', '.Solo', page);
  const groupe = noeud('COMPONENT', 'Groupe', page);
  const posee = noeud('INSTANCE', 'Groupe', page, { principal: groupe });
  poser(solo, posee);
  let annule = false;
  const base = port(tout(page), { annule: () => annule });
  const r = await hotesDeLaPiece(solo, { ...base, async principalDe(i) { annule = true; return base.principalDe(i); } });
  assert.equal(r.statut, 'incomplet');
  assert.equal(r.raison, 'annulation');
});

/** `Cadre` pose une `Etoile` dans son emplacement ; la pièce `.Pastille` n'est jamais dans sa définition. */
function decorDEchange() {
  const page = noeud('PAGE', 'Page');
  const pastille = jeu('.Pastille', ['Size=sm'], page);
  const etoile = noeud('COMPONENT', 'Etoile', page);
  const cadre = noeud('COMPONENT', 'Cadre', page);
  const emplacement = poser(etoile, cadre);
  return { page, pastille, cadre, emplacement };
}

test('P41 (F-T2-3) : la pièce échangée dans une instance de Cadre posée sur une page n’a aucun hôte', async () => {
  const { page, pastille, cadre, emplacement } = decorDEchange();
  const exemple = poser(cadre, noeud('FRAME', 'Documentation', page));
  poser(pastille.children![0], exemple, { source: emplacement });
  const r = await hotesDeLaPiece(pastille, port(tout(page)));
  assert.ok(!r.hotes.some(({ id }) => id === cadre.id), 'Cadre ne pose pas la pièce : sa définition pose une Etoile');
  assert.equal(r.statut, 'aucun');
});

test('P41 (F-T2-3) : la pièce échangée dans une instance de Cadre que Groupe pose a pour hôte Groupe', async () => {
  const { page, pastille, cadre, emplacement } = decorDEchange();
  const groupe = noeud('COMPONENT', 'Groupe', page);
  poser(pastille.children![0], poser(cadre, groupe), { source: emplacement });
  const r = await hotesDeLaPiece(pastille, port(tout(page)));
  assert.deepEqual(r.hotes.map(({ nom }) => nom), ['Groupe']);
});

test('P41 (F-T2-3) : le contenu d’un slot, sans calque source, appartient à celui qui pose l’instance', async () => {
  const { page, pastille, cadre } = decorDEchange();
  const groupe = noeud('COMPONENT', 'Groupe', page);
  poser(pastille.children![0], poser(cadre, groupe), { source: null });
  const r = await hotesDeLaPiece(pastille, port(tout(page)));
  assert.deepEqual(r.hotes.map(({ nom }) => nom), ['Groupe']);
});

test('P41 (F-T2-3) : une pièce que la définition du maître pose reste rattachée à ce maître, quel que soit l’ordre de lecture', async () => {
  const { page, pastille } = decor();
  const cadre = noeud('COMPONENT', 'Cadre', page);
  poser(pastille.children![0], cadre);
  const groupe = noeud('COMPONENT', 'Groupe', page);
  const dansGroupe = poser(cadre, groupe);
  poser(pastille.children![0], dansGroupe);
  const r = await hotesDeLaPiece(pastille, port(tout(page)));
  assert.deepEqual(r.hotes.map(({ nom }) => nom), ['Cadre']);
});
