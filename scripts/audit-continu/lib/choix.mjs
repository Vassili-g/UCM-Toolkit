// Choix de la tâche suivante d'un moteur : sa réservation expirée, puis un défaut critique à juger, puis en alternance une passe critique et un autre lot à juger.
import { convientA, lentillesDe, LENTILLES_CROISEES, LENTILLES_APPROFONDIES, NIVEAU_CRITIQUE, EXPIRATION_RESERVATION_MS, ECHECS_MAX, LOT_DE_JUGEMENTS } from './chemins.mjs';
import { etatUnite } from './registre.mjs';
// Un niveau revient plus souvent que le suivant : une passe compte 1/4 en N1, 1/2 en N2, 1 en N3.
// Toute unité jamais lue passe avant une seconde passe, dans l'ordre des niveaux.
const POIDS = { 1: 4, 2: 2, 3: 1 };
const JUGEMENTS_MAX = 2;
const rang = (u, e) => Math.max(0, e.passes - (e.etat === 'perimee' ? 1 : 0)) / (POIDS[u.niveau] ?? 1);
const modele = (moteur, niveau, jugement = false) => moteur === 'codex' ? 'gpt-6.1-sol' : jugement && niveau === 1 ? 'opus' : 'sonnet';
const aJuger = c => ['a-juger', 'a-valider'].includes(c.statut);
// Codex ne suit pas le débit de Claude : Claude juge donc une fois ses propres constats, par une session Opus neuve.
const sonPropre = (c, moteur) => moteur === 'claude' && c.trouve.moteur === 'claude' && !c.jugements?.length;
// Un bloquant que Claude a trouvé et confirmé seul reçoit l'avis de l'autre moteur.
const secondAvis = (c, moteur) => moteur === 'codex' && c.trouve.moteur === 'claude' && c.statut === 'confirme'
  && c.jugements?.at(-1)?.gravite === 'bloquant' && c.jugements.every(j => j.moteur === 'claude');
// Ce qui trompe le designer ou le développeur se juge avant la dette, les règles dupliquées et la performance.
const PRIORITAIRES = ['perte-de-donnees', 'bug', 'faux-constat'];
const retard = c => Number(!PRIORITAIRES.includes(c.categorie));
export const constatsDe = r => r.constats ?? (r.constat ? [r.constat] : []);
/** Les réservations sans les constats jugés depuis : une session coupée a pu en rendre une partie. */
export function elaguer(reservations, constats) {
  const parId = new Map(constats.map(c => [c.id, c]));
  return Object.fromEntries(Object.entries(reservations).flatMap(([id, r]) => {
    if (r.type !== 'jugement') return [[id, r]];
    const { constat, ...reste } = r;
    const restants = constatsDe(r).filter(i => parId.has(i) && (aJuger(parId.get(i)) || secondAvis(parId.get(i), r.moteur)));
    return restants.length ? [[id, { ...reste, constats: restants }]] : [];
  }));
}
export function choisirTache({ carte, passes, constats, reservations, echecs, empreintesActuelles, chauds, moteur, maintenant, relireInchange = false }) {
  const unites = new Map(carte.unites.map(u => [u.id, u]));
  const disponible = id => (echecs[id] ?? 0) < ECHECS_MAX;
  for (const [id, r] of Object.entries(reservations)) {
    if (r.moteur === moteur && disponible(id) && new Date(maintenant) - new Date(r.debut) > EXPIRATION_RESERVATION_MS) {
      const { type, unite, lentille, modele, croisee, approfondie } = r;
      return { id, type, unite, ...(lentille !== undefined ? { lentille } : {}), ...(croisee ? { croisee } : {}), ...(approfondie ? { approfondie } : {}), ...(type === 'jugement' ? { constats: constatsDe(r) } : {}), moteur, modele };
    }
  }
  const reserves = new Set(Object.values(reservations).flatMap(constatsDe));
  const jugements = constats.filter(c => (secondAvis(c, moteur) || (aJuger(c) && ((c.jugements?.at(-1)?.moteur ?? c.trouve.moteur) !== moteur || sonPropre(c, moteur))))
    && (c.jugements?.length ?? 0) < JUGEMENTS_MAX && unites.has(c.unite) && !reserves.has(c.id) && disponible(`jugement:${c.id}`))
    .sort((a, b) => secondAvis(b, moteur) - secondAvis(a, moteur) || retard(a) - retard(b) || unites.get(a.unite).niveau - unites.get(b.unite).niveau || String(a.trouve.date).localeCompare(String(b.trouve.date)));
  const passage = garder => choisirPassage({ garder, carte, passes, reservations, empreintesActuelles, chauds, moteur, relireInchange, disponible });
  if (jugements.length) {
    const urgent = secondAvis(jugements[0], moteur) || (!retard(jugements[0]) && critique(unites.get(jugements[0].unite)));
    // Le reste des jugements ne retient pas la recherche dans le code critique : une passe suit chaque lot jugé.
    if (!urgent && dernierJugement(constats, moteur) > dernierePasse(passes, moteur)) {
      const tache = passage(critique);
      if (tache) return tache;
    }
    const { unite } = jugements[0];
    const lot = jugements.filter(c => c.unite === unite).slice(0, LOT_DE_JUGEMENTS);
    return { id: `jugement:${lot[0].id}`, type: 'jugement', unite, constats: lot.map(c => c.id), moteur,
      modele: lot.some(c => sonPropre(c, moteur)) ? 'opus' : modele(moteur, unites.get(unite).niveau, true) };
  }
  return passage() ?? choisirRelecture({ carte, passes, reservations, moteur, disponible });
}
/** Codex relit une unité critique que Claude seul a lue sous cette lentille ; Opus relit chaque unité critique en profondeur. Le niveau 1 et la lentille la plus rentable d'abord. */
function choisirRelecture({ carte, passes, reservations, moteur, disponible }) {
  const lue = (u, l, m) => passes.some(p => p.unite === u.id && p.lentille === l && p.moteur === m && p.statut === 'complet');
  const approfondie = (u, l) => passes.some(p => p.unite === u.id && p.lentille === l && p.approfondie && p.statut === 'complet');
  const libres = carte.unites.filter(u => critique(u) && !Object.values(reservations).some(r => r.unite === u.id)).sort((a, b) => a.niveau - b.niveau);
  if (moteur === 'claude') {
    for (const lentille of LENTILLES_APPROFONDIES) for (const u of libres) {
      const id = `approfondie:${u.id}:${lentille}`;
      if (convientA(lentille, u.id) && !approfondie(u, lentille) && disponible(id)) return { id, type: 'passage', croisee: true, approfondie: true, unite: u.id, lentille, moteur, modele: 'opus' };
    }
    return null;
  }
  for (const lentille of LENTILLES_CROISEES) for (const u of libres) {
    const id = `relecture:${u.id}:${lentille}`;
    if (lue(u, lentille, 'claude') && !lue(u, lentille, 'codex') && disponible(id)) return { id, type: 'passage', croisee: true, unite: u.id, lentille, moteur, modele: modele(moteur, u.niveau) };
  }
  return null;
}
const critique = u => u.niveau <= NIVEAU_CRITIQUE;
const plusTard = dates => dates.map(String).sort().at(-1) ?? '';
const dernierJugement = (constats, moteur) => plusTard(constats.flatMap(c => (c.jugements ?? []).filter(j => j.moteur === moteur && j.date).map(j => j.date)));
const dernierePasse = (passes, moteur) => plusTard(passes.filter(p => p.moteur === moteur && p.fin).map(p => p.fin));
function choisirPassage({ garder = () => true, carte, passes, reservations, empreintesActuelles, chauds, moteur, relireInchange, disponible }) {
  const ordre = { jamais: 0, perimee: 1, lue: 2 };
  const candidates = carte.unites.filter(u => garder(u) && !Object.values(reservations).some(r => r.unite === u.id))
    .map(u => ({ u, etat: etatUnite(u, passes, empreintesActuelles) }))
    .filter(({ u, etat }) => relireInchange || etat.etat !== 'lue' || (critique(u) && lentillesDe(u.id).some(l => !etat.lentillesFaites.includes(l))))
    .sort((a, b) => rang(a.u, a.etat) - rang(b.u, b.etat) || a.u.niveau - b.u.niveau || ordre[a.etat.etat] - ordre[b.etat.etat] || a.etat.passes - b.etat.passes || (chauds[b.u.id] ?? 0) - (chauds[a.u.id] ?? 0));
  for (const { u, etat } of candidates) {
    // Une passe bloquée laisse la place à la lentille suivante : elle ne ferme pas l'unité.
    const possibles = lentillesDe(u.id).filter(l => disponible(`passage:${u.id}:${l}`));
    const neuve = possibles.find(l => !etat.lentillesFaites.includes(l));
    if (!neuve && etat.etat === 'lue' && !relireInchange) continue;
    const lentille = neuve ?? [...possibles].sort((a, b) => {
      const derniere = l => passes.filter(p => p.unite === u.id && p.lentille === l && p.statut === 'complet').map(p => p.fin).sort().at(-1);
      return String(derniere(a)).localeCompare(String(derniere(b)));
    })[0];
    if (lentille) return { id: `passage:${u.id}:${lentille}`, type: 'passage', unite: u.id, lentille, moteur, modele: modele(moteur, u.niveau) };
  }
  return null;
}
