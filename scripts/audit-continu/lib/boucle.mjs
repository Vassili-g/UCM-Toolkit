// Orchestrateur d'une journée : entre deux sessions il met le clone et la carte à jour, puis il réserve une tâche par moteur, lance une session neuve,
// intègre sa sortie, puis réécrit le rapport. Tout l'état est dans des fichiers : une journée coupée reprend à la suivante.
import { readdir, readFile, writeFile, mkdir, rm, copyFile } from 'node:fs/promises';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { ETAT, CLONE, HEURE_DERNIER_LANCEMENT, HEURE_ARRET, ECHECS_MAX, RETARD_MAX_MS, RELIRE_INCHANGE } from './chemins.mjs';
import { lireJson, ecrireJsonAtomique, journal, avecVerrou } from './etat.mjs';
import { lirePasses, empreintes, etatUnite, chaudsParUnite } from './registre.mjs';
import { choisirTache, constatsDe, elaguer } from './choix.mjs';
import { integrerPassage, integrerJugement, integrerSynthese } from './sorties.mjs';
import { genererRapport } from './rapport.mjs';
import { actualiserClone, mainAAvance } from './clone.mjs';
import { ecrireCarte } from '../carte-definition.mjs';
import { preparerPrompt, construireSortie, nomDeTache } from './prompts.mjs';

const executer = promisify(execFile);
const MOTEURS = ['codex', 'claude'];
const minutes = hhmm => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
const jourLocal = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const lireTexte = async chemin => { try { return (await readFile(chemin, 'utf8')).trim(); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } };
const existe = async chemin => { try { await readFile(chemin); return true; } catch (e) { if (e.code === 'ENOENT') return false; throw e; } };

export async function chargerEtat(dossier) {
  let noms = [];
  try { noms = (await readdir(join(dossier, 'constats'))).filter(n => n.endsWith('.json')).sort(); }
  catch (e) { if (e.code !== 'ENOENT') throw e; }
  return {
    carte: await lireJson(join(dossier, 'carte.json'), { unites: [] }),
    passes: await lirePasses({ dossier }),
    constats: await Promise.all(noms.map(n => lireJson(join(dossier, 'constats', n)))),
    reservations: await lireJson(join(dossier, 'reservations.json'), {}),
    echecs: await lireJson(join(dossier, 'echecs.json'), {}),
    pistes: await lireJson(join(dossier, 'pistes.json'), []),
  };
}
export async function empreintesDeLaCarte(clone, carte) {
  return empreintes(clone, [...new Set(carte.unites.flatMap(u => u.fichiers))]);
}
export function calculerEtats(carte, passes, empreintesActuelles) {
  return Object.fromEntries(carte.unites.map(u => [u.id, etatUnite(u, passes, empreintesActuelles)]));
}
export async function ecrireRapport(dossier, clone, maintenant = () => new Date()) {
  const etat = await chargerEtat(dossier);
  const etats = calculerEtats(etat.carte, etat.passes, await empreintesDeLaCarte(clone, etat.carte));
  await writeFile(join(dossier, 'rapport.html'), genererRapport({ ...etat, etats, genereLe: new Date(maintenant()).toISOString() }));
}

/** Le clone au niveau de `main` et la carte recalculée sur lui : tout fichier nouveau entre dans une unité. */
const SUIVI = {
  enRetard: ({ clone }) => mainAAvance(clone),
  async suivre({ clone, dossier }) {
    const etat = await actualiserClone({ clone, dossier });
    return { ...etat, ...await ecrireCarte({ depot: clone, dossier }) };
  },
};

export function creerBoucle({ moteurs, suivi = SUIVI, maintenant = () => new Date(), dossier = ETAT, clone = CLONE, terminer = () => {}, ecrire = console.log, intervalle = 15 * 60_000, heureDernierLancement = HEURE_DERNIER_LANCEMENT, heureArret = HEURE_ARRET, relireInchange = RELIRE_INCHANGE }) {
  const sessions = new Map();
  let file = Promise.resolve();
  let termine = false;
  let minuterie = null;
  let arret = null;
  let teamclaude = null;
  let dernierSuivi = null;
  let attenteDite = false;
  // Vrai après une préparation ratée : le clone est incomplet jusqu'à la prochaine réussie.
  let cloneIncomplet = false;

  const heure = () => { const d = new Date(maintenant()); return d.getHours() * 60 + d.getMinutes(); };
  const iso = () => new Date(maintenant()).toISOString();
  const log = async (niveau, message) => {
    await journal(niveau, message, { dossier });
    const d = new Date(maintenant());
    ecrire(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} ${niveau} ${message}`);
  };
  // Un seul travail d'état à la fois : un tour, une fin de session, une synthèse.
  const enfiler = travail => {
    const suite = file.then(travail).catch(e => log('ERREUR', `Tour interrompu : ${e.stack ?? e}`).catch(() => {}));
    file = suite;
    return suite;
  };
  const pret = async () => { let courant; do { courant = file; await courant; } while (courant !== file); };

  const modifierReservations = fn => avecVerrou(async () => {
    const chemin = join(dossier, 'reservations.json');
    const r = await lireJson(chemin, {});
    fn(r);
    await ecrireJsonAtomique(chemin, r);
  }, { dossier });
  const compterEchec = id => avecVerrou(async () => {
    const chemin = join(dossier, 'echecs.json');
    const e = await lireJson(chemin, {});
    e[id] = (e[id] ?? 0) + 1;
    await ecrireJsonAtomique(chemin, e);
  }, { dossier });

  async function chauds(carte) {
    const cle = jourLocal(new Date(maintenant()));
    const cache = await lireJson(join(dossier, 'chauds.json'), null);
    if (cache?.jour === cle) return cache.valeurs;
    const valeurs = await chaudsParUnite(clone, carte);
    await ecrireJsonAtomique(join(dossier, 'chauds.json'), { jour: cle, valeurs });
    return valeurs;
  }

  async function quotas() {
    try {
      let q = await moteurs.lireQuotas();
      if (!q.codex?.utilisable && q.codex?.remises > 0 && /semaine|weekly|7 ?d/i.test(q.codex.raison ?? '')) {
        if (await moteurs.utiliserRemiseCodex()) { await log('INFO', 'Remise gratuite de Codex utilisée.'); q = await moteurs.lireQuotas(); }
      }
      return q;
    } catch (e) {
      await log('ERREUR', `Quotas illisibles, moteurs supposés utilisables : ${e.message}`);
      return { claude: { utilisable: true }, codex: { utilisable: true, remises: 0 } };
    }
  }
  async function enPause(moteur) {
    const date = new Date((await lireTexte(join(dossier, `pause-${moteur}.txt`))) ?? '');
    return !Number.isNaN(date.getTime()) && date > new Date(maintenant());
  }

  async function reserver(moteur) {
    return avecVerrou(async () => {
      const etat = await chargerEtat(dossier);
      etat.reservations = elaguer(etat.reservations, etat.constats);
      const tache = choisirTache({ ...etat, relireInchange, empreintesActuelles: await empreintesDeLaCarte(clone, etat.carte), chauds: await chauds(etat.carte), moteur, maintenant: iso() });
      if (!tache) return null;
      etat.reservations[tache.id] = { ...tache, debut: iso(), pid: process.pid };
      await ecrireJsonAtomique(join(dossier, 'reservations.json'), etat.reservations);
      return tache;
    }, { dossier });
  }

  async function lancerSession(tache) {
    const relatif = construireSortie(tache.id);
    const sortie = join(clone, relatif);
    const debut = iso();
    let lance, fournis;
    try {
      await rm(sortie, { recursive: true, force: true });
      await mkdir(sortie, { recursive: true });
      try { await copyFile(join(dossier, 'progression', `${nomDeTache(tache.id)}.json`), join(sortie, 'progression.json')); }
      catch (e) { if (e.code !== 'ENOENT') throw e; }
      const prepare = preparerPrompt(tache, { dossier, clone, maintenant });
      fournis = prepare.fournis;
      teamclaude ??= await moteurs.resoudreTeamClaude().catch(async e => { await log('ERREUR', `TeamClaude introuvable : ${e.message}`); return null; });
      lance = await moteurs.lancer(tache, prepare.prompt, { clone, dossier, sortie, teamclaude });
    } catch (e) {
      await compterEchec(tache.id);
      await modifierReservations(r => { delete r[tache.id]; });
      await log('ERREUR', `Lancement de ${tache.id} impossible : ${e.message}`);
      return;
    }
    const session = { tache, processus: lance.processus, debut, sortie, fournis, arretee: false };
    sessions.set(tache.moteur, session);
    await log('INFO', `Lancé ${tache.id} (${tache.moteur}, ${tache.modele}).`);
    const apres = r => enfiler(() => finDeSession(session, r));
    lance.fin.then(apres, e => apres({ code: -1, sortie: String(e), epuisement: null, depassement: false }));
  }

  async function sauverProgression(session) {
    try { await copyFile(join(session.sortie, 'progression.json'), join(dossier, 'progression', `${nomDeTache(session.tache.id)}.json`)); }
    catch (e) {
      if (e.code !== 'ENOENT') throw e;
      return;
    }
  }
  async function dossierProgression() { await mkdir(join(dossier, 'progression'), { recursive: true }); }

  // Un verdict par constat, chacun dans son fichier : une session coupée rend ceux qu'elle a finis. Rend les constats sans verdict.
  async function integrerLesJugements({ tache, sortie }) {
    const manquants = [];
    for (const constat of constatsDe(tache)) {
      const id = `jugement:${constat}`;
      let json;
      try { json = await lireJson(join(sortie, `${constat}.jugement.json`), undefined); }
      catch (e) { await log('ERREUR', `${id} illisible : ${e.message}`); }
      if (json === undefined) { manquants.push(constat); continue; }
      await integrerJugement({ id, constat }, json, { dossier, moteur: tache.moteur, modele: tache.modele, dossierSortie: sortie, date: iso(),
        eprouver: moteurs.eprouver && (chemin => moteurs.eprouver(clone, chemin)) }).catch(e => log('ERREUR', `${id} rejeté : ${e.message}`));
    }
    return manquants;
  }
  async function garderLesJugementsFinis(session) {
    if (session.tache.type !== 'jugement') return;
    const restants = await integrerLesJugements(session);
    await modifierReservations(r => { if (restants.length) r[session.tache.id] = { ...r[session.tache.id], constats: restants }; else delete r[session.tache.id]; });
  }

  async function integrer(session, resultat) {
    const { tache, sortie } = session;
    if (tache.type === 'jugement') {
      const manquants = await integrerLesJugements(session);
      for (const c of manquants) await compterEchec(`jugement:${c}`);
      if (manquants.length) throw new Error(`sans verdict pour ${manquants.join(', ')} (code ${resultat.code}${resultat.depassement ? ', durée dépassée' : ''})`);
      return;
    }
    const fichier = { passage: 'passage.json', synthese: 'synthese.json' }[tache.type];
    let json;
    try { json = await lireJson(join(sortie, fichier), undefined); }
    catch (e) { await compterEchec(tache.id); throw new Error(`${fichier} illisible : ${e.message}`); }
    if (json === undefined) {
      await compterEchec(tache.id);
      throw new Error(`${fichier} absent (code ${resultat.code}${resultat.depassement ? ', durée dépassée' : ''})`);
    }
    const fin = iso();
    const contexte = { dossier, moteur: tache.moteur, modele: tache.modele };
    if (tache.type === 'passage') {
      const unite = (await lireJson(join(dossier, 'carte.json'), { unites: [] })).unites.find(u => u.id === tache.unite);
      const { stdout } = await executer('git', ['-C', clone, 'rev-parse', 'HEAD']);
      // Un fichier fourni dans le prompt est lu, que la session le redise ou non.
      if (Array.isArray(json?.fichiers_lus)) json.fichiers_lus = [...json.fichiers_lus, ...session.fournis];
      await integrerPassage(tache, json, { ...contexte, commit: stdout.trim(), empreintes: await empreintes(clone, unite?.fichiers ?? []), debut: session.debut, fin });
    } else {
      await integrerSynthese(json, { dossier });
      await writeFile(join(dossier, 'derniere-synthese.txt'), session.debut);
    }
  }

  async function finDeSession(session, resultat) {
    const { tache } = session;
    if (sessions.get(tache.moteur) === session) sessions.delete(tache.moteur);
    await dossierProgression();
    await sauverProgression(session);
    if (session.arretee) { await log('INFO', `Session ${tache.id} arrêtée, tâche gardée pour la reprise.`); return; }
    if (resultat.epuisement) {
      const reprise = new Date(resultat.epuisement).toISOString();
      await garderLesJugementsFinis(session);
      await writeFile(join(dossier, `pause-${tache.moteur}.txt`), `${reprise}\n`);
      await log('INFO', `Quota ${tache.moteur} épuisé : pause jusqu'à ${reprise}, ${tache.id} sera reprise.`);
    } else {
      try {
        await integrer(session, resultat);
        await modifierReservations(r => { delete r[tache.id]; });
        await rm(join(dossier, 'progression', `${nomDeTache(tache.id)}.json`), { force: true });
        await log('INFO', `Terminé ${tache.id}.`);
      } catch (e) {
        await modifierReservations(r => { delete r[tache.id]; });
        await log('ERREUR', `${tache.id} rejetée : ${e.message}`);
      }
    }
    await ecrireRapport(dossier, clone, maintenant).catch(e => log('ERREUR', `Rapport : ${e.message}`));
    await tourInterne();
  }

  async function interrompre(raison) {
    termine = true;
    clearInterval(minuterie);
    clearTimeout(arret);
    await dossierProgression();
    for (const session of sessions.values()) {
      session.arretee = true;
      await moteurs.arreter(session.processus).catch(e => log('ERREUR', `Arrêt de ${session.tache.id} : ${e.message}`));
      await sauverProgression(session);
      await garderLesJugementsFinis(session).catch(e => log('ERREUR', `Verdicts de ${session.tache.id} : ${e.message}`));
    }
    await log('INFO', `Arrêt (${raison}) : ${sessions.size} session(s) interrompue(s).`);
    await ecrireRapport(dossier, clone, maintenant).catch(e => log('ERREUR', `Rapport : ${e.message}`));
    terminer();
  }

  async function tourInterne() {
    if (termine) return;
    const h = heure();
    if (heureArret && h >= minutes(heureArret)) { await interrompre(heureArret); return; }
    if (heureDernierLancement && h >= minutes(heureDernierLancement)) { await log('INFO', `Après ${heureDernierLancement} : aucun lancement.`); return; }
    const libres = MOTEURS.filter(m => !sessions.has(m));
    if (!libres.length) return;
    if (!await suivreMain()) return;
    const q = await quotas();
    let sansTache = 0;
    for (const moteur of libres) {
      if (!q[moteur]?.utilisable) { await log('INFO', `${moteur} inutilisable : ${q[moteur]?.raison ?? 'quota'}.`); continue; }
      if (await enPause(moteur)) { await log('INFO', `${moteur} en pause jusqu'à ${await lireTexte(join(dossier, `pause-${moteur}.txt`))}.`); continue; }
      const tache = await reserver(moteur);
      if (!tache) { sansTache++; await log('INFO', `Aucune tâche pour ${moteur}.`); continue; }
      await lancerSession(tache);
    }
    // Sans heure réglée, la journée s'arrête à la fin des tâches. Un moteur en pause ou sans quota peut encore en recevoir : la boucle l'attend.
    if (!heureArret && !sessions.size && sansTache === MOTEURS.length) await interrompre('fin des tâches');
  }

  async function syntheseSiBesoin() {
    const h = heure();
    if (termine || (heureDernierLancement && h >= minutes(heureDernierLancement)) || sessions.has('claude')) return;
    const derniere = await lireTexte(join(dossier, 'derniere-synthese.txt'));
    // Une synthèse par jour : elle relit tous les constats confirmés.
    if (derniere && jourLocal(new Date(derniere)) === jourLocal(new Date(maintenant()))) return;
    const etat = await chargerEtat(dossier);
    const change = etat.constats.some(c => [c.trouve?.date, ...(c.jugements ?? []).map(j => j.date)].some(d => d && (!derniere || d > derniere)));
    if (!change) return;
    const q = await quotas();
    if (!q.claude?.utilisable || await enPause('claude')) { await log('INFO', 'Synthèse reportée : Claude indisponible.'); return; }
    const id = `synthese:${jourLocal(new Date(maintenant()))}`;
    if ((etat.echecs[id] ?? 0) >= ECHECS_MAX) return;
    const tache = { id, type: 'synthese', moteur: 'claude', modele: 'sonnet' };
    await modifierReservations(r => { r[id] = { ...tache, debut: iso(), pid: process.pid }; });
    await lancerSession(tache);
  }

  // Rend faux quand aucune session ne doit partir : le clone est à refaire, ou l'autre moteur doit finir avant qu'il bouge.
  async function suivreMain() {
    if (sessions.size) {
      if (cloneIncomplet) return false;
      if (dernierSuivi === null || new Date(maintenant()) - dernierSuivi < RETARD_MAX_MS) return true;
      let retard = false;
      try { retard = await suivi.enRetard({ clone, dossier }); } catch (e) { await log('ERREUR', `Avance de main illisible : ${e.message.split('\n')[0]}`); }
      if (!retard) { dernierSuivi = new Date(maintenant()); return true; }
      if (!attenteDite) { attenteDite = true; await log('INFO', 'main a avancé : le clone se met à jour à la fin de la session en cours.'); }
      return false;
    }
    try {
      const { commit, change, carte, rattaches = [], motifsVides = [] } = await suivi.suivre({ clone, dossier });
      dernierSuivi = new Date(maintenant());
      attenteDite = false;
      cloneIncomplet = false;
      if (change) {
        await log('INFO', `Clone sur ${commit.slice(0, 9)}, carte de ${carte.unites.length} unités.`);
        for (const r of rattaches) await log('INFO', `Fichier nouveau ${r.fichier} rattaché à ${r.unite}.`);
        for (const m of motifsVides) await log('INFO', `Motif de la carte sans fichier : ${m}.`);
      }
      return true;
    } catch (e) { cloneIncomplet = true; await log('ERREUR', `Clone ou carte non mis à jour, aucun lancement : ${e.message.split('\n').slice(0, 3).join(' ')}`); return false; }
  }

  async function bilan() {
    const etat = await chargerEtat(dossier);
    const depuis = new Date(new Date(maintenant()).getTime() - 24 * 3600_000).toISOString();
    const recents = etat.constats.flatMap(c => (c.jugements ?? []).filter(j => j.date > depuis).map(j => ({ c, j })));
    const lignes = [
      `Tâches faites depuis 24 h : ${etat.passes.filter(p => p.fin > depuis).length} passage(s), ${recents.length} jugement(s).`,
      `Constats confirmés : ${recents.filter(({ j }) => ['confirme', 'confirme-sans-test'].includes(j.statut)).length} nouveau(x), ${etat.constats.filter(c => ['confirme', 'confirme-sans-test'].includes(c.statut)).length} au total.`,
      `Questions : ${recents.filter(({ j }) => j.statut === 'question').length} nouvelle(s), ${etat.constats.filter(c => c.statut === 'question').length} ouverte(s).`,
    ];
    try {
      const q = await moteurs.lireQuotas();
      lignes.push(`Quotas : Claude ${q.claude.utilisable ? 'utilisable' : `indisponible (${q.claude.raison ?? '?'})`}, Codex ${q.codex.utilisable ? 'utilisable' : `indisponible (${q.codex.raison ?? '?'})`}.`);
    } catch (e) { lignes.push(`Quotas illisibles : ${e.message}`); }
    for (const l of lignes) await log('BILAN', l);
  }

  return {
    sessions,
    pret,
    tour: () => enfiler(tourInterne),
    interrompre: raison => enfiler(() => interrompre(raison)),
    async demarrer() {
      await dossierProgression();
      await enfiler(suivreMain);
      await bilan();
      await enfiler(syntheseSiBesoin);
      await enfiler(tourInterne);
      if (termine) return;
      minuterie = setInterval(() => { enfiler(tourInterne); }, intervalle);
      // L'arrêt ne dépend pas de la minuterie des tours : un tour une minute avant l'heure donnerait le suivant après elle.
      if (heureArret) {
        const d = new Date(maintenant()); const [h, m] = heureArret.split(':').map(Number);
        const delai = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m).getTime() - d.getTime();
        if (delai > 0) { arret = setTimeout(() => { enfiler(() => interrompre(heureArret)); }, delai); arret.unref?.(); }
      }
    },
  };
}
