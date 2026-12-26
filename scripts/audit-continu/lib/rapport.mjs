// Écrit `rapport.html` : constats par catégorie avec filtres, questions au mainteneur, pistes proposées, couverture.
// La page se recharge chaque minute et garde ses filtres.
import { lentillesDe } from './chemins.mjs';
const echapper = valeur => String(valeur ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ancre = id => `constat-${encodeURIComponent(String(id))}`;
const dernier = constat => constat.jugements?.at(-1) ?? {};
const champ = (titre, valeur) => `<dt>${titre}</dt><dd>${echapper(valeur || 'Non renseigné.')}</dd>`;
const statuts = { 'a-juger': 'à juger', 'a-valider': 'à valider', confirme: 'confirmé', 'confirme-sans-test': 'confirmé sans test', 'comportement-voulu': 'comportement voulu', rejete: 'rejeté', question: 'question', corrige: 'corrigé' };
const gravites = { bloquant: 0, majeur: 1, mineur: 2 };
const categories = { 'perte-de-donnees': 'Pertes de données', bug: 'Bugs', 'faux-constat': 'Faux constats', 'regle-dupliquee': 'Règles dupliquées', performance: 'Performance', dette: 'Dette' };
const rangStatut = { confirme: 0, 'confirme-sans-test': 0, question: 1, 'a-valider': 2, 'a-juger': 3 };
const ecartes = ['corrige', 'rejete', 'comportement-voulu'];

export function genererRapport({ carte = { unites: [] }, etats = {}, passes = [], constats = [], pistes = [], genereLe = '' }) {
  const unites = [...carte.unites].sort((a, b) => a.niveau - b.niveau || a.id.localeCompare(b.id, 'fr'));
  const parUnite = new Map(unites.map(u => [u.id, u]));
  const niveau = c => parUnite.get(c.unite)?.niveau ?? 0;
  const confirmes = constats.filter(c => ['confirme', 'confirme-sans-test'].includes(c.statut)).sort((a, b) => (gravites[dernier(a).gravite] ?? 3) - (gravites[dernier(b).gravite] ?? 3) || niveau(a) - niveau(b) || a.id.localeCompare(b.id, 'fr'));
  const questions = constats.filter(c => c.statut === 'question');
  const releves = constats.filter(c => !ecartes.includes(c.statut)).sort((a, b) => (rangStatut[a.statut] ?? 4) - (rangStatut[b.statut] ?? 4) || (gravites[dernier(a).gravite] ?? 3) - (gravites[dernier(b).gravite] ?? 3) || niveau(a) - niveau(b) || a.id.localeCompare(b.id, 'fr'));
  const autres = constats.filter(c => ecartes.includes(c.statut));
  const groupes = [...Object.keys(categories), ...new Set(releves.map(c => c.categorie).filter(c => !(c in categories)))]
    .map(cle => ({ cle, titre: categories[cle] ?? cle, liste: releves.filter(c => c.categorie === cle) })).filter(g => g.liste.length);
  const identite = c => champ('Unité', c.unite) + champ('Lieu', c.lieu);
  const fiche = c => {
    const j = dernier(c);
    const fichier = (type, extension, titre, disponible) => disponible ? `<dt>${titre}</dt><dd><a href="${type}/${echapper(encodeURIComponent(c.id))}.${extension}">${type}/${echapper(c.id)}.${extension}</a></dd>` : champ(titre, 'Aucun fichier fourni.');
    return `<details class="constat" id="${echapper(ancre(c.id))}" data-niveau="${echapper(niveau(c))}" data-categorie="${echapper(c.categorie)}" data-unite="${echapper(c.unite)}" data-moteur="${echapper(c.trouve?.moteur)}" data-statut="${echapper(statuts[c.statut] ?? c.statut)}">
<summary>${j.gravite ? `<span class="gravite">${echapper(j.gravite)}</span>` : ''}<span class="statut">${echapper(statuts[c.statut] ?? c.statut)}</span> ${echapper(c.id)} · ${echapper(c.unite)} · ${echapper(c.lieu)}</summary>
<dl>${champ('Catégorie', c.categorie)}${identite(c)}${champ('Entrée', c.scenario?.entree)}${champ('Observé', c.scenario?.observe)}${champ('Attendu', c.scenario?.attendu)}${champ('Effet', j.effet || c.effet)}${champ('Raison du juge', j.raison)}${champ('Source', j.source)}${fichier('preuves', 'test.ts', 'Preuve', j.preuve)}${fichier('patchs', 'patch', 'Patch', j.patch)}${champ('Trouveur', [c.trouve?.moteur, c.trouve?.modele].filter(Boolean).join(' · '))}${champ('Juge', [j.moteur, j.modele].filter(Boolean).join(' · '))}</dl></details>`;
  };
  const filtre = (cle, titre, valeurs) => `<label>${titre}<select data-filtre="${cle}"><option value="">Tous</option>${[...new Set(valeurs)].sort((a, b) => String(a).localeCompare(String(b), 'fr')).map(v => `<option value="${echapper(v)}">${echapper(v)}</option>`).join('')}</select></label>`;
  const activite = new Map();
  const ligne = (date, moteur) => {
    const jour = String(date || '').slice(0, 10) || 'Date inconnue';
    const nom = moteur || 'Moteur inconnu';
    const cle = JSON.stringify([jour, nom]);
    if (!activite.has(cle)) activite.set(cle, { jour, moteur: nom, complet: 0, partiel: 0, jugements: 0, secondes: 0 });
    return activite.get(cle);
  };
  for (const p of passes) {
    const a = ligne(p.debut, p.moteur);
    if (p.statut === 'complet') a.complet++;
    if (p.statut === 'partiel') a.partiel++;
    const duree = Date.parse(p.fin) - Date.parse(p.debut);
    if (Number.isFinite(duree) && duree > 0) a.secondes += duree / 1000;
  }
  for (const c of constats) for (const j of c.jugements ?? []) ligne(j.date, j.moteur).jugements++;
  const lues = unites.filter(u => (etats[u.id]?.passes ?? 0) > 0).length;
  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Audit continu du dépôt UCM</title>
<style>
:root{color-scheme:light;font-family:system-ui,sans-serif;color:#202b36;background:#f3f5f7}*{box-sizing:border-box}body{margin:0}main{max-width:1180px;margin:auto;padding:36px 24px 64px}h1{font-size:2rem;margin:0 0 12px}h2{font-size:1.5rem;margin:0 0 20px}h3{margin-top:0;font-size:1.1rem}header{margin-bottom:36px}header p{color:#485868}.chiffres{display:grid;grid-template-columns:repeat(5,1fr);gap:12px;margin:24px 0}.chiffres p{background:white;border:1px solid #cbd4df;border-radius:8px;padding:18px;margin:0}.chiffres strong{display:block;color:#154e78;font-size:1.65rem}section{margin-top:32px;background:white;border:1px solid #cbd4df;border-radius:10px;padding:24px}article{padding:20px;border:1px solid #cbd4df;border-radius:8px;margin:16px 0}.question{border-left:4px solid #946315}dl{display:grid;grid-template-columns:150px minmax(0,1fr);gap:10px 18px;margin-bottom:0}dt{font-weight:600}dd{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}a{color:#155a90}summary{cursor:pointer;padding:16px;font-weight:600;overflow-wrap:anywhere}details{border:1px solid #cbd4df;border-radius:6px;margin:12px 0}details dl{padding:0 16px 20px}.statut{display:inline-block;background:#e6f0e8;padding:3px 8px;border-radius:4px;margin-left:6px}.categorie h3{margin:24px 0 4px}.gravite{display:inline-block;background:#edf2f7;padding:3px 8px;border-radius:4px}.filtres{display:flex;flex-wrap:wrap;gap:12px;margin-bottom:20px}label{display:grid;gap:6px;font-weight:600;flex:1;min-width:140px}select{font:inherit;padding:8px;max-width:100%;border:1px solid #738496;border-radius:4px;background:white}.tableau{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:.92rem}th,td{text-align:left;padding:12px;border-bottom:1px solid #d5dce5;vertical-align:top}th{background:#edf2f7}tr.jamais{background:#fff3d4}tr.jamais td:first-child{border-left:4px solid #946315}caption{text-align:left;padding-bottom:12px;color:#485868}.note{color:#485868}[hidden]{display:none!important}:focus-visible{outline:3px solid #1867a3;outline-offset:3px}@media(max-width:700px){main{padding:24px 12px}.chiffres{grid-template-columns:repeat(2,1fr)}section{padding:16px}dl{grid-template-columns:1fr;gap:6px}dd{margin-bottom:10px}h1{font-size:1.6rem}}
</style></head><body><main>
<header><h1>Audit continu du dépôt UCM</h1><p>Rapport généré le <time>${echapper(genereLe)}</time>. La page se recharge toutes les minutes et garde les filtres.</p><div class="chiffres"><p><strong>${lues} / ${unites.length}</strong> unités lues au moins une fois</p><p><strong>${releves.length}</strong> constats relevés</p><p><strong>${confirmes.length}</strong> constats confirmés</p><p><strong>${questions.length}</strong> questions ouvertes</p><p><strong>${passes.filter(p => p.statut === 'complet').length}</strong> passes complètes</p></div></header>
<section aria-labelledby="titre-questions"><h2 id="titre-questions">Questions pour toi</h2>${questions.length ? questions.map(c => {
    const q = dernier(c).question ?? {};
    return `<article class="question" id="question-${echapper(encodeURIComponent(String(c.id)))}"><h3>${echapper(c.id)}</h3><dl>${identite(c)}${champ('Situation', q.situation)}${champ('Exemple', q.exemple)}${champ('Comportement A', q.comportementA)}${champ('Comportement B', q.comportementB)}${champ('Recommandation', q.recommandation)}</dl></article>`;
  }).join('') : '<p>Aucune question ouverte.</p>'}</section>
<section aria-labelledby="titre-pistes"><h2 id="titre-pistes">Pistes proposées</h2>${pistes.length ? pistes.map(p => `<article><h3>${echapper(p.titre)}</h3><dl>${champ('Cause', p.cause)}${champ('Gravité', p.gravite)}${champ('Effet', p.effet)}</dl>${p.constats?.length ? `<ul>${p.constats.map(id => constats.some(c => c.id === id) ? `<li><a href="#${echapper(ancre(id))}">${echapper(id)}</a></li>` : `<li>${echapper(id)} (constat absent de l’état fourni)</li>`).join('')}</ul>` : '<p>Aucun constat cité.</p>'}</article>`).join('') : '<p>Aucune piste proposée.</p>'}</section>
<section aria-labelledby="titre-constats"><h2 id="titre-constats">Constats</h2><p class="note">Tous les constats relevés, par catégorie : confirmés d'abord, puis questions, puis ceux qui attendent leur jugement.</p><div class="filtres">${filtre('statut', 'Statut', releves.map(c => statuts[c.statut] ?? c.statut))}${filtre('niveau', 'Niveau', releves.map(niveau))}${filtre('categorie', 'Catégorie', releves.map(c => c.categorie))}${filtre('unite', 'Unité', releves.map(c => c.unite))}${filtre('moteur', 'Moteur trouveur', releves.map(c => c.trouve?.moteur ?? ''))}</div><div id="constats-releves">${groupes.length ? groupes.map(g => `<div class="categorie" data-groupe="${echapper(g.cle)}"><h3>${echapper(g.titre)} (${g.liste.length})</h3>${g.liste.map(fiche).join('')}</div>`).join('') : '<p>Aucun constat relevé.</p>'}</div><p id="aucun-resultat" hidden>Aucun constat ne correspond aux filtres.</p><details id="autres-constats"><summary>Constats écartés (${autres.length})</summary>${autres.length ? autres.map(fiche).join('') : '<p>Aucun constat rejeté ni déclaré voulu.</p>'}</details></section>
<section aria-labelledby="titre-couverture"><h2 id="titre-couverture">Couverture</h2>${unites.length ? `<div class="tableau"><table><caption>Les lignes jaunes signalent les unités jamais lues.</caption><thead><tr>${['Unité', 'Niveau', 'Promesse', 'État', 'Passes', 'Lentilles', 'Dernière passe'].map(t => `<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${unites.map(u => {
    const e = etats[u.id] ?? { etat: 'jamais', passes: 0, lentillesFaites: [] };
    return `<tr${e.etat === 'jamais' ? ' class="jamais"' : ''}><td>${echapper(u.id)}</td><td>${echapper(u.niveau)}</td><td>${echapper(u.promesse)}</td><td>${echapper(({ jamais: 'jamais lue', perimee: 'périmée', lue: 'lue' })[e.etat] ?? e.etat)}</td><td>${echapper(e.passes ?? 0)}</td><td>${lentillesDe(u.id).filter(l => e.lentillesFaites?.includes(l)).length} / ${lentillesDe(u.id).length}</td><td>${echapper(e.derniere || 'Aucune passe complète.')}</td></tr>`;
  }).join('')}</tbody></table></div>` : '<p>Aucune unité dans la carte.</p>'}</section>
<section aria-labelledby="titre-activite"><h2 id="titre-activite">Activité</h2>${activite.size ? `<p class="note">Les jours suivent les dates enregistrées. La durée additionne les passes. Les jugements ne fournissent pas de durée.</p><div class="tableau"><table><thead><tr>${['Jour', 'Moteur', 'Passes complètes', 'Passes partielles', 'Jugements', 'Durée des passes'].map(t => `<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${[...activite.values()].sort((a, b) => b.jour.localeCompare(a.jour) || a.moteur.localeCompare(b.moteur)).map(a => `<tr><td>${echapper(a.jour)}</td><td>${echapper(a.moteur)}</td><td>${a.complet}</td><td>${a.partiel}</td><td>${a.jugements}</td><td>${Math.round(a.secondes)} s</td></tr>`).join('')}</tbody></table></div>` : '<p>Aucune activité enregistrée.</p>'}</section>
</main><script>
const filtres = [...document.querySelectorAll('[data-filtre]')];
const fiches = [...document.querySelectorAll('#constats-releves .constat')];
const groupes = [...document.querySelectorAll('#constats-releves .categorie')];
function filtrer() {
  for (const fiche of fiches) fiche.hidden = !filtres.every(f => !f.value || fiche.dataset[f.dataset.filtre] === f.value);
  for (const groupe of groupes) groupe.hidden = ![...groupe.querySelectorAll('.constat')].some(f => !f.hidden);
  document.getElementById('aucun-resultat').hidden = !fiches.length || fiches.some(f => !f.hidden);
}
// Le rapport est régénéré après chaque tâche : la page se recharge et retrouve filtres, fiches ouvertes et défilement.
const CLE = 'audit-continu-vue';
if (typeof sessionStorage !== 'undefined') {
  try {
    const vue = JSON.parse(sessionStorage.getItem(CLE) || 'null');
    if (vue) {
      for (const f of filtres) if (vue.filtres?.[f.dataset.filtre] !== undefined) f.value = vue.filtres[f.dataset.filtre];
      for (const id of vue.ouverts ?? []) { const d = document.getElementById(id); if (d) d.open = true; }
      setTimeout(() => window.scrollTo(0, vue.defilement ?? 0), 0);
    }
  } catch {}
  setInterval(() => {
    sessionStorage.setItem(CLE, JSON.stringify({ filtres: Object.fromEntries(filtres.map(f => [f.dataset.filtre, f.value])), ouverts: [...document.querySelectorAll('details[open]')].map(d => d.id).filter(Boolean), defilement: window.scrollY }));
    location.reload();
  }, 60000);
}
for (const filtre of filtres) filtre.addEventListener('change', filtrer);
filtrer();
document.querySelectorAll('a[href^="#constat-"]').forEach(lien => lien.addEventListener('click', () => {
  const cible = document.getElementById(lien.getAttribute('href').slice(1));
  if (!cible) return;
  for (const filtre of filtres) filtre.value = '';
  filtrer();
  for (let parent = cible; parent; parent = parent.parentElement) if (parent.tagName === 'DETAILS') parent.open = true;
}));
</script></body></html>`;
}
