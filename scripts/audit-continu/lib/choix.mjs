// Choix de la tâche suivante d'un moteur : sa réservation expirée, puis un constat à juger, sinon la passe de l'unité la moins couverte.
import { LENTILLES, EXPIRATION_RESERVATION_MS, ECHECS_MAX } from './chemins.mjs';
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
export function choisirTache({ carte, passes, constats, reservations, echecs, empreintesActuelles, chauds, moteur, maintenant }) {
  const unites = new Map(carte.unites.map(u => [u.id, u]));
  const disponible = id => (echecs[id] ?? 0) < ECHECS_MAX;
  for (const [id, r] of Object.entries(reservations)) {
    if (r.moteur === moteur && disponible(id) && new Date(maintenant) - new Date(r.debut) > EXPIRATION_RESERVATION_MS) {
      const { type, unite, lentille, constat, modele } = r;
      return { id, type, unite, ...(lentille !== undefined ? { lentille } : {}), ...(constat !== undefined ? { constat } : {}), moteur, modele };
    }
  }
  const jugements = constats.filter(c => (secondAvis(c, moteur) || (aJuger(c) && ((c.jugements?.at(-1)?.moteur ?? c.trouve.moteur) !== moteur || sonPropre(c, moteur))))
    && (c.jugements?.length ?? 0) < JUGEMENTS_MAX && unites.has(c.unite) && !reservations[`jugement:${c.id}`] && disponible(`jugement:${c.id}`))
    .sort((a, b) => secondAvis(b, moteur) - secondAvis(a, moteur) || unites.get(a.unite).niveau - unites.get(b.unite).niveau || String(a.trouve.date).localeCompare(String(b.trouve.date)));
  if (jugements.length) {
    const c = jugements[0]; return { id: `jugement:${c.id}`, type: 'jugement', unite: c.unite, constat: c.id, moteur, modele: sonPropre(c, moteur) ? 'opus' : modele(moteur, unites.get(c.unite).niveau, true) };
  }
  const ordre = { jamais: 0, perimee: 1, lue: 2 };
  const candidates = carte.unites.filter(u => !Object.values(reservations).some(r => r.unite === u.id))
    .map(u => ({ u, etat: etatUnite(u, passes, empreintesActuelles) }))
    .sort((a, b) => rang(a.u, a.etat) - rang(b.u, b.etat) || a.u.niveau - b.u.niveau || ordre[a.etat.etat] - ordre[b.etat.etat] || a.etat.passes - b.etat.passes || (chauds[b.u.id] ?? 0) - (chauds[a.u.id] ?? 0));
  for (const { u, etat } of candidates) {
    const lentille = LENTILLES.find(l => !etat.lentillesFaites.includes(l)) ?? [...LENTILLES].sort((a, b) => {
      const derniere = l => passes.filter(p => p.unite === u.id && p.lentille === l && p.statut === 'complet').map(p => p.fin).sort().at(-1);
      return String(derniere(a)).localeCompare(String(derniere(b)));
    })[0];
    const id = `passage:${u.id}:${lentille}`;
    if (disponible(id)) return { id, type: 'passage', unite: u.id, lentille, moteur, modele: modele(moteur, u.niveau) };
  }
  return null;
}
