// Valide et intègre ce qu'une session écrit : passage.json, jugement.json ou synthese.json.
import { readdir, copyFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { ETAT, CONSTATS_MAX } from './chemins.mjs';
import { avecVerrou, ecrireJsonAtomique, lireJson, journal } from './etat.mjs';
import { ajouterPasse, lirePasses, dejaLus } from './registre.mjs';
const categories = ['bug', 'perte-de-donnees', 'faux-constat', 'regle-dupliquee', 'dette', 'performance'];
const statuts = ['a-valider', 'confirme', 'confirme-sans-test', 'comportement-voulu', 'rejete', 'question'];
const objet = valeur => valeur !== null && typeof valeur === 'object' && !Array.isArray(valeur);
const texte = valeur => typeof valeur === 'string' && valeur.trim().length > 0;
const identifiant = valeur => typeof valeur === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(valeur);
const questionValide = q => objet(q) && ['situation', 'exemple', 'comportementA', 'comportementB', 'recommandation'].every(c => texte(q[c]));
// `ConvertTo-Json` de PowerShell emballe une liste dans `{ value: [...], Count: n }`, y compris comme
// premier élément d'une liste concaténée (`@($a) + 'x'`) : on la déballe et on l'aplatit.
const enveloppe = v => objet(v) && Array.isArray(v.value) && Object.keys(v).every(c => c === 'value' || c === 'Count');
export function normaliser(valeur) {
  if (Array.isArray(valeur)) return valeur.flatMap(v => (enveloppe(v) ? v.value.map(normaliser) : [normaliser(v)]));
  if (enveloppe(valeur)) return valeur.value.map(normaliser);
  if (!objet(valeur)) return valeur;
  return Object.fromEntries(Object.keys(valeur).map(c => [c, normaliser(valeur[c])]));
}
export function validerPassage(json, unite) {
  const erreurs = [];
  if (!objet(json)) return { ok: false, erreurs: ['Le passage doit être un objet.'] };
  if (!Array.isArray(json.fichiers_lus) || !json.fichiers_lus.every(c => typeof c === 'string')) erreurs.push('fichiers_lus doit être une liste de chemins.');
  if (!Array.isArray(json.constats)) erreurs.push('constats doit être un tableau.');
  else {
    if (json.constats.length > CONSTATS_MAX) erreurs.push(`Le passage dépasse ${CONSTATS_MAX} constats.`);
    json.constats.forEach((c, i) => {
      if (!objet(c)) { erreurs.push(`Constat ${i + 1} invalide.`); return; }
      if (!categories.includes(c.categorie)) erreurs.push(`Catégorie inconnue au constat ${i + 1}.`);
      const lieu = typeof c.lieu === 'string' && /^(.*?):([1-9]\d*)(?:-[1-9]\d*)?$/.exec(c.lieu);
      if (!lieu || !unite.fichiers.includes(lieu[1])) erreurs.push(`Lieu hors unité au constat ${i + 1}.`);
      if (!objet(c.scenario) || !['entree', 'observe', 'attendu'].every(k => texte(c.scenario[k]))) erreurs.push(`Scénario incomplet au constat ${i + 1}.`);
      if (!texte(c.effet)) erreurs.push(`Effet absent au constat ${i + 1}.`);
    });
  }
  return { ok: erreurs.length === 0, erreurs };
}
async function compterEchec(id, dossier) {
  const chemin = join(dossier, 'echecs.json');
  const echecs = await lireJson(chemin, {});
  echecs[id] = (echecs[id] ?? 0) + 1;
  await ecrireJsonAtomique(chemin, echecs);
}
async function rejeter(tache, erreurs, dossier) {
  if (tache?.id) await compterEchec(tache.id, dossier);
  const message = erreurs.join(' ');
  await journal('ERREUR', message, { dossier });
  throw new Error(message);
}
async function nomsConstats(dossier) {
  try { return await readdir(join(dossier, 'constats')); }
  catch (e) { if (e.code === 'ENOENT') return []; throw e; }
}
export async function integrerPassage(tache, brut, { dossier = ETAT, commit, empreintes, debut, fin, moteur, modele } = {}) {
  return avecVerrou(async () => {
    const carte = await lireJson(join(dossier, 'carte.json'), { unites: [] });
    const unite = carte.unites.find(u => u.id === tache.unite);
    if (!unite || !identifiant(unite.id)) return rejeter(tache, ['Unité inconnue ou identifiant invalide.'], dossier);
    const json = normaliser(brut);
    const validation = validerPassage(json, unite);
    if (!validation.ok) return rejeter(tache, validation.erreurs, dossier);
    let numero = 0;
    for (const nom of await nomsConstats(dossier)) {
      const prefixe = `${unite.id}-`;
      if (nom.startsWith(prefixe) && /^\d+\.json$/.test(nom.slice(prefixe.length))) numero = Math.max(numero, Number(nom.slice(prefixe.length, -5)));
    }
    const ids = [];
    for (const brut of json.constats) {
      const id = `${unite.id}-${String(++numero).padStart(3, '0')}`;
      const { categorie, lieu, scenario, effet } = brut;
      await ecrireJsonAtomique(join(dossier, 'constats', `${id}.json`), {
        id, unite: unite.id, lentille: tache.lentille, categorie, lieu, scenario, effet,
        trouve: { moteur, modele, tache: tache.id, date: fin }, statut: 'a-juger', jugements: [],
      });
      ids.push(id);
    }
    const avant = dejaLus(await lirePasses({ dossier }), unite.id, tache.lentille, empreintes ?? {});
    const lus = unite.fichiers.filter(c => avant.includes(c) || json.fichiers_lus.includes(c));
    const passe = { tache: tache.id, unite: unite.id, lentille: tache.lentille, moteur, modele, commit, empreintes, constats: ids, debut, fin,
      lus, statut: lus.length === unite.fichiers.length ? 'complet' : 'partiel' };
    await ajouterPasse(passe, { dossier });
    // Sans ce compte, une passe qui n'avance pas serait relancée sans fin.
    if (passe.statut === 'partiel' && lus.length === avant.length) {
      await compterEchec(tache.id, dossier);
      await journal('ERREUR', `${tache.id} : passe partielle sans fichier nouveau, restent ${unite.fichiers.filter(c => !lus.includes(c)).join(', ')}.`, { dossier });
    }
    return passe;
  }, { dossier });
}
const PROUVES_PAR_UN_TEST = ['bug', 'perte-de-donnees', 'faux-constat'];
/** Pourquoi une confirmation ne tient pas : l'orchestrateur rejoue le test de preuve lui-même, sans modèle. `null` quand elle tient. */
async function reserveSurLaPreuve(tache, brut, { dossier, dossierSortie, eprouver }) {
  if (!eprouver || !dossierSortie || normaliser(brut)?.statut !== 'confirme' || !identifiant(tache.constat)) return null;
  const constat = await lireJson(join(dossier, 'constats', `${tache.constat}.json`));
  if (!PROUVES_PAR_UN_TEST.includes(constat?.categorie)) return null;
  const resultat = await eprouver(join(dossierSortie, `${tache.constat}.test.ts`));
  return { absent: 'Confirmé sans test de preuve.', passe: 'Le test de preuve rejoué passe.', illisible: 'Le test de preuve rejoué ne se charge pas.' }[resultat] ?? null;
}
export async function integrerJugement(tache, brut, { dossier = ETAT, dossierSortie, eprouver, moteur, modele, date = new Date().toISOString() } = {}) {
  const reserve = await reserveSurLaPreuve(tache, brut, { dossier, dossierSortie, eprouver });
  return avecVerrou(async () => {
    const json = normaliser(brut);
    if (!identifiant(tache.constat)) return rejeter(tache, ['Identifiant de constat invalide.'], dossier);
    if (!objet(json) || !statuts.includes(json.statut) || !texte(json.raison)
      || (json.gravite !== undefined && !['bloquant', 'majeur', 'mineur'].includes(json.gravite))
      || (json.statut === 'question' && !questionValide(json.question))) return rejeter(tache, ['Jugement mal formé.'], dossier);
    const chemin = join(dossier, 'constats', `${tache.constat}.json`);
    const constat = await lireJson(chemin);
    if (!constat) return rejeter(tache, ['Constat inconnu.'], dossier);
    const jugement = { moteur, modele, date, statut: json.statut, raison: json.raison };
    if (reserve) { jugement.statut = 'a-valider'; jugement.raison = `${reserve} ${json.raison}`; }
    for (const champ of ['gravite', 'effet', 'source', 'question']) if (json[champ] !== undefined) jugement[champ] = json[champ];
    if (dossierSortie) {
      for (const [source, repertoire, extension, champ] of [[`${constat.id}.test.ts`, 'preuves', '.test.ts', 'preuve'], [`${constat.id}.patch`, 'patchs', '.patch', 'patch']]) {
        const destination = `${repertoire}/${constat.id}${extension}`;
        await mkdir(join(dossier, repertoire), { recursive: true });
        try { await copyFile(join(dossierSortie, source), join(dossier, destination)); jugement[champ] = destination; }
        catch (e) { if (e.code !== 'ENOENT') throw e; }
      }
    }
    constat.jugements.push(jugement);
    constat.statut = jugement.statut;
    if (jugement.question) constat.question = jugement.question;
    await ecrireJsonAtomique(chemin, constat);
    return constat;
  }, { dossier });
}
export async function integrerSynthese(brut, { dossier = ETAT } = {}) {
  return avecVerrou(async () => {
    const json = normaliser(brut);
    if (!objet(json) || !Array.isArray(json.pistes) || !Array.isArray(json.doublons) || !objet(json.questions)) return rejeter(null, ['Synthèse mal formée.'], dossier);
    if (json.pistes.some(p => !objet(p) || !identifiant(p.id)
      || !['titre', 'cause', 'effet'].every(c => texte(p[c]))
      || !['bloquant', 'majeur', 'mineur'].includes(p.gravite)
      || !Array.isArray(p.constats) || !p.constats.every(identifiant))) return rejeter(null, ['Piste mal formée.'], dossier);
    const modifications = new Map();
    const charger = async id => {
      if (!identifiant(id)) return rejeter(null, ['Identifiant de constat invalide.'], dossier);
      if (!modifications.has(id)) {
        const c = await lireJson(join(dossier, 'constats', `${id}.json`));
        if (!c) return rejeter(null, [`Constat inconnu ${id}.`], dossier);
        modifications.set(id, c);
      }
      return modifications.get(id);
    };
    for (const piste of json.pistes) for (const id of piste.constats) await charger(id);
    for (const paire of json.doublons) {
      if (!Array.isArray(paire) || paire.length !== 2 || paire[0] === paire[1]) return rejeter(null, ['Doublon mal formé.'], dossier);
      const [garde, fusionne] = paire;
      await charger(garde);
      const c = await charger(fusionne); c.statut = 'rejete'; c.raison = `doublon de ${garde}`;
    }
    for (const [id, question] of Object.entries(json.questions)) {
      if (!questionValide(question)) return rejeter(null, ['Question mal formée.'], dossier);
      const c = await charger(id); c.question = question;
      const jugement = c.jugements.findLast(j => j.question);
      if (jugement) jugement.question = question;
    }
    for (const [id, c] of modifications) await ecrireJsonAtomique(join(dossier, 'constats', `${id}.json`), c);
    await ecrireJsonAtomique(join(dossier, 'pistes.json'), json.pistes);
  }, { dossier });
}
