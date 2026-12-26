import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const jugement = (statut, gravite = 'majeur') => ({ moteur: 'claude', modele: 'sonnet', date: '2026-12-20T12:00:00Z', statut, gravite, raison: 'Le lecteur ignore la valeur.', preuve: true, patch: true });
const constat = (id, statut, gravite, unite = 'export') => ({ id, unite, categorie: 'bug', lieu: 'src/export.ts:42', scenario: { entree: '<script>"&\'</script>', observe: 'La valeur manque.', attendu: 'La valeur figure dans le contrat.' }, effet: 'Le développeur perd la valeur.', trouve: { moteur: 'codex', modele: 'gpt', date: '2026-12-19T10:00:00Z' }, statut, jugements: [jugement(statut, gravite)] });
function fixture() {
  const question = constat('question-1', 'question');
  question.jugements.push({ ...jugement('question'), question: { situation: 'Deux valeurs existent.', exemple: 'Le mode compact diffère.', comportementA: 'Conserver les deux valeurs.', comportementB: 'Garder la première valeur.', recommandation: 'Conserver les deux modes.' } });
  return {
    carte: { unites: [{ id: 'interface', niveau: 3, promesse: 'Afficher les modes.' }, { id: 'export', niveau: 1, promesse: 'Publier les valeurs.' }] },
    etats: { export: { etat: 'perimee', passes: 2, lentillesFaites: ['conformite', 'conformite'], derniere: '2026-12-20T11:00:00Z' }, interface: { etat: 'jamais', passes: 0, lentillesFaites: [] } },
    passes: [{ unite: 'export', moteur: 'codex', statut: 'complet', debut: '2026-12-20T10:00:00Z', fin: '2026-12-20T10:02:00Z' }, { unite: 'export', moteur: 'codex', statut: 'partiel', debut: '2026-12-20T11:00:00Z', fin: '2026-12-20T11:01:00Z' }],
    constats: [constat('mineur-1', 'confirme', 'mineur'), constat('majeur-1', 'confirme-sans-test', 'majeur'), constat('bloquant-3', 'confirme', 'bloquant', 'interface'), constat('bloquant-1', 'confirme', 'bloquant'), constat('rejete-1', 'rejete'), question],
    pistes: [{ id: 'piste-1', titre: 'Conserver les valeurs', cause: 'Le lecteur omet un mode.', gravite: 'majeur', effet: 'Le contrat perd un mode.', constats: ['bloquant-1', 'rejete-1', 'question-1'] }],
    genereLe: '2026-12-21T09:00:00Z',
  };
}
async function rendre(data = fixture()) { return (await import('../lib/rapport.mjs')).genererRapport(data); }
test('les cinq sections suivent l’ordre fixé', async () => {
  const html = await rendre();
  const positions = ['Questions pour toi', 'Pistes proposées', 'Constats', 'Couverture', 'Activité'].map(t => html.indexOf(`>${t}</h2>`));
  assert.ok(positions.every((p, i) => p >= 0 && (!i || p > positions[i - 1])));
});
test('le rejet reste dans le bloc replié', async () => {
  const html = await rendre();
  const confirmes = html.split('id="constats-releves"')[1].split('id="autres-constats"')[0];
  assert.doesNotMatch(confirmes, /id="constat-rejete-1"/);
  assert.match(html, /<details id="autres-constats">[\s\S]*id="constat-rejete-1"/);
});
test('le dernier jugement fournit les deux comportements et la recommandation', async () => {
  const html = await rendre();
  for (const texte of Object.values(fixture().constats.at(-1).jugements.at(-1).question)) assert.ok(html.includes(texte));
});
test('une unité jamais lue porte une marque visible', async () => {
  assert.match(await rendre(), /<tr class="jamais">[\s\S]*?jamais lue/);
});
test('le scénario échappe les cinq caractères HTML', async () => {
  const html = await rendre();
  assert.ok(html.includes('&lt;script&gt;&quot;&amp;&#39;&lt;/script&gt;'));
  assert.doesNotMatch(html, /<script>"/);
});
test('le tri porte sur la gravité puis le niveau', async () => {
  const html = await rendre();
  const ids = ['bloquant-1', 'bloquant-3', 'majeur-1', 'mineur-1'].map(id => html.indexOf(`id="constat-${id}"`));
  assert.ok(ids.every((p, i) => p >= 0 && (!i || p > ids[i - 1])));
});
test('les pistes pointent vers des ancres présentes et uniques', async () => {
  const html = await rendre();
  for (const id of fixture().pistes[0].constats) {
    assert.ok(html.includes(`href="#constat-${id}"`));
    assert.equal(html.split(`id="constat-${id}"`).length - 1, 1);
  }
});
test('un état vide rend le document et les phrases d’absence', async () => {
  const html = await rendre({ carte: { unites: [] }, etats: {}, passes: [], constats: [], pistes: [], genereLe: '2026-12-21' });
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  for (const t of ['Aucune question ouverte.', 'Aucune piste proposée.', 'Aucun constat relevé.', 'Aucune unité dans la carte.', 'Aucune activité enregistrée.']) assert.ok(html.includes(t));
  assert.ok(html.endsWith('</html>'));
});
test('l’activité agrège les passes et chaque jugement par jour et moteur', async () => {
  const html = await rendre();
  assert.match(html, /2026-12-20<\/td><td>codex<\/td><td>1<\/td><td>1<\/td><td>0<\/td><td>180 s/);
  assert.match(html, /2026-12-20<\/td><td>claude<\/td><td>0<\/td><td>0<\/td><td>7<\/td><td>0 s/);
});
test('les compteurs et les lentilles distinctes utilisent les états', async () => {
  const html = await rendre();
  for (const t of ['1 / 2', '4</strong> constats confirmés', '1</strong> questions ouvertes', '1</strong> passes complètes', '1 / 6']) assert.ok(html.includes(t), t);
});
test('les chemins de preuve et patch sont locaux et fondés sur l’identifiant', async () => {
  const html = await rendre();
  assert.ok(html.includes('href="preuves/bloquant-1.test.ts"'));
  assert.ok(html.includes('href="patchs/bloquant-1.patch"'));
  assert.doesNotMatch(html, /(?:src|href)="https?:/);
});
test('les filtres masquent les fiches et signalent une liste vide', async () => {
  const html = await rendre();
  const listeners = {};
  const selects = ['statut', 'niveau', 'categorie', 'unite', 'moteur'].map(filtre => ({ dataset: { filtre }, value: '', addEventListener: (_, fn) => { listeners[filtre] = fn; } }));
  const fiches = [{ dataset: { statut: 'confirmé', niveau: '1', categorie: 'bug', unite: 'export', moteur: 'codex' }, hidden: false }, { dataset: { statut: 'à juger', niveau: '3', categorie: 'dette', unite: 'interface', moteur: 'claude' }, hidden: false }];
  const absence = { hidden: true };
  vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], { document: { querySelectorAll: s => s === '[data-filtre]' ? selects : s === '#constats-releves .constat' ? fiches : [], getElementById: () => absence } });
  for (const [i, valeur] of ['confirmé', '1', 'bug', 'export', 'codex'].entries()) { selects[i].value = valeur; listeners[selects[i].dataset.filtre](); assert.equal(fiches[0].hidden, false); assert.equal(fiches[1].hidden, true); }
  selects[1].value = '2'; listeners.niveau(); assert.equal(absence.hidden, false);
});

test('les constats relevés sont groupés par catégorie, avec ceux à juger', async () => {
  const data = fixture();
  data.constats.push({ ...data.constats[0], id: 'dette-1', categorie: 'dette', statut: 'a-juger', jugements: [] });
  const html = await rendre(data);
  const releves = html.split('id="constats-releves"')[1].split('id="autres-constats"')[0];
  assert.match(releves, /<h3>Bugs \(5\)<\/h3>/);
  assert.match(releves, /<h3>Dette \(1\)<\/h3>[\s\S]*id="constat-dette-1"/);
  assert.ok(releves.indexOf('<h3>Bugs') < releves.indexOf('<h3>Dette'));
  assert.match(releves, /data-statut="à juger"/);
});
test('la page se recharge en gardant sa vue', async () => {
  const html = await rendre();
  assert.match(html, /setInterval\([\s\S]*location\.reload\(\)[\s\S]*60000\)/);
  assert.match(html, /sessionStorage\.setItem/);
});
