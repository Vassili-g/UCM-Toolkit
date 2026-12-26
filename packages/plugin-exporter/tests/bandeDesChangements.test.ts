/** La bande de revue conserve les sources de comparaison et les mentions du moteur. La galerie rejoue les filtres de la feuille. */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import { comme } from '../../plugin-socle/tests/aides/domDeTest';
import type { ChangementsDuContenu } from '../src/tokens/baseDesChangements';
import type { ChangementDeToken } from '../src/tokens/changements';
import { rapprocherLeChoix } from '../src/tokens/choix';
import type { ReleveDesCollections } from '../src/tokens/collections';
import { nombreDeChangements, rangerLesChangements } from '../src/ui/components/BandeDesChangements';
import { TEXTES } from '../src/ui/textes';
import { monter } from './aides/interfaceMontee';
const racinePaquet = join(__dirname, '..');
const releve: ReleveDesCollections = {
  collections: ['primitives', 'theme', 'components'].map((nom, i) => ({
    id: nom, key: nom, nom, prefixe: nom, nombreDeVariables: (i + 1) * 10,
    modes: [{ modeId: 'base', name: 'Light' }], modeParDefaut: 'base', extensions: [], dossiers: [],
  })), libraries: [], constats: [],
};
const construit = { type: 'contenu-construit', contenu: '{}', empreinte: 'aaaabbbb', verdict: { jumeau: null, refus: null }, depot: 'lu', erreur: null, warnings: [], bloquants: [], aVerifier: [] };
function ouvrir() {
  const t = monter();
  t.recevoir(t.reglages(true));
  t.recevoir({ type: 'collections', releve });
  t.recevoir({ type: 'choix', etat: rapprocherLeChoix(releve, null), source: 'poste', nonLu: false });
  t.recevoir(construit);
  return t;
}
const envoyer = (t: ReturnType<typeof ouvrir>, reste: Partial<ChangementsDuContenu>) => t.recevoir({ type: 'changements', changements: {
  source: 'demande', historiqueNonLu: false, posteTropGrand: false, identique: false, rienAPublier: false, entrees: [], ...reste,
} });
const nouvelle = (p: string): ChangementDeToken => ({ nature: 'nouvelle', apres: { p, t: 'number', v: { '': 'a' }, a: { '': '2' } } });
const bande = (t: ReturnType<typeof ouvrir>) => comme(t.vue('tokens').querySelector('.chg-section .bande-element'));
test('P47 les styles suivent les collections sous leur sorte', () => {
  const entrees = ['styles.gradient.aube', 'styles.shadow.halo', 'theme.a', 'styles.typography.legende'].map(nouvelle);
  assert.deepEqual(rangerLesChangements(entrees, [{ prefixe: 'theme', nom: 'Thème' }]).groupes.map(g => g.nom),
    ['Thème', 'Textes', 'Ombres', 'Dégradés']);
});

test('P47 la feuille nomme la taille et montre ses deux mesures', async () => {
  const { aplatirLesTokens, comparerLesTokens } = await import('../src/tokens/changements');
  const doc = (value: number) => ({ styles: { typography: { legende: { $type: 'typography' as const,
    $value: { fontFamily: 'Aurore', fontSize: { value, unit: 'px' as const }, fontWeight: 400, lineHeight: 1.5, letterSpacing: { value: 0, unit: 'px' as const } },
  } } } });
  const t = ouvrir();
  envoyer(t, { entrees: comparerLesTokens(aplatirLesTokens(doc(18)), aplatirLesTokens(doc(20))) });
  bande(t).clic();
  const ligne = comme(document.body.querySelector('.ligne-changement')).textContent;
  assert.match(ligne, /taille/);
  assert.match(ligne, /18 px/);
  assert.match(ligne, /20 px/);
});

test('P47 une base sans styles montre le premier style en nouveau', async () => {
  const { aplatirLesTokens } = await import('../src/tokens/changements');
  const { changementsDuContenu } = await import('../src/tokens/baseDesChangements');
  const { createBandeDesChangements } = await import('../src/ui/components/BandeDesChangements');
  ouvrir();
  const ancien = aplatirLesTokens({ theme: { marge: { $type: 'number', $value: 8 } } });
  const nouveau = aplatirLesTokens({ styles: { gradient: { aube: { $type: 'gradient', $value: [{ color: '{theme.accent}', position: 0 }] } } } });
  const changements = changementsDuContenu(nouveau, { etat: 'non-lu', raison: 'Dépôt non choisi' }, null, { aplati: ancien } as Parameters<typeof changementsDuContenu>[3]);
  assert.equal(changements.entrees.find(l => l.apres?.p === 'styles.gradient.aube')?.nature, 'nouvelle');
  const ui = createBandeDesChangements({ onActualiser() {} });
  document.body.append(ui.element);
  ui.mettre(changements, []);
  comme(ui.element.querySelector('.bande-element')).clic();
  const ligne = comme(document.body.querySelector('.ligne-changement[data-nature="nouvelle"]'));
  assert.match(ligne.textContent, /aube/);
});
test('un style de texte nouveau montre ses valeurs dans la colonne après la publication', async () => {
  const { aplatirLesTokens } = await import('../src/tokens/changements');
  const { changementsDuContenu } = await import('../src/tokens/baseDesChangements');
  const { createBandeDesChangements } = await import('../src/ui/components/BandeDesChangements');
  ouvrir();
  const ancien = aplatirLesTokens({ theme: { marge: { $type: 'number', $value: 8 } } });
  const nouveau = aplatirLesTokens({ styles: { typography: { corps: { $type: 'typography', $value: {
    fontFamily: 'Police inventée', fontWeight: 400, fontSize: { value: 16, unit: 'px' }, lineHeight: 1.5, letterSpacing: { value: 0, unit: 'px' },
  } } } } });
  const changements = changementsDuContenu(nouveau, { etat: 'non-lu', raison: 'Dépôt non choisi' }, null, { aplati: ancien } as Parameters<typeof changementsDuContenu>[3]);
  const ui = createBandeDesChangements({ onActualiser() {} });
  document.body.append(ui.element);
  ui.mettre(changements, []);
  comme(ui.element.querySelector('.bande-element')).clic();
  const ligne = comme(document.body.querySelector('.ligne-changement[data-nature="nouvelle"]'));
  const apres = ligne.textContent;
  assert.match(apres, /Police inventée/);
  assert.match(apres, /Police inventée · 16 px · 400 · 1\.5 · 0 px/);
  assert.match(apres, /400/);
});
for (const source of ['demande', 'base', 'historique', 'poste'] as const) {
  test('la source ' + source + ' garde son nom et son compte sur la bande', () => {
    const t = ouvrir();
    envoyer(t, { source, entrees: [nouvelle('theme.a'), { nature: 'collection-exclue', prefixe: 'brands', nombre: 44 }] });
    assert.equal(comme(bande(t).querySelector('.nombre')).textContent, '45');
    assert.equal(bande(t).title, TEXTES.changements.source[source]);
    assert.equal(t.vue('tokens').querySelectorAll('.puce-element').length, 0);
    bande(t).clic();
    assert.equal(comme(document.body.querySelector('.feuille-pied')).textContent, TEXTES.changements.source[source]);
    assert.doesNotMatch(comme(document.body).textContent, /publié le|il y a/);
  });
  test('sans changement contre ' + source + ', la bande tenue nomme sa source', () => {
    const t = ouvrir();
    envoyer(t, { source, identique: true, rienAPublier: source === 'demande' || source === 'base' });
    assert.equal(comme(bande(t).querySelector('.titre')).textContent, source === 'poste' || source === 'historique' ? TEXTES.changements.identique[source] : TEXTES.changements.aucun);
    assert.ok(bande(t).classes.has('tenue'));
  });
}
test('sans base, aucune bande ; null efface aussi la feuille', () => {
  const t = ouvrir();
  envoyer(t, { source: 'aucune' });
  assert.equal(t.vue('tokens').querySelector('.bande-element'), null);
  envoyer(t, { entrees: [nouvelle('theme.a')] });
  bande(t).clic();
  t.recevoir({ type: 'changements', changements: null });
  assert.equal(t.vue('tokens').querySelector('.bande-element'), null);
  assert.ok((document.body.querySelector('.feuille-voile') as HTMLElement).inert);
});
test('historique illisible et poste trop grand gardent leurs mentions et Actualiser', () => {
  const t = ouvrir();
  envoyer(t, { source: 'historique-non-lu', historiqueNonLu: true, posteTropGrand: true });
  assert.equal(t.vue('tokens').querySelectorAll('.chg-section .alerte').length, 2);
  comme(t.vue('tokens').querySelector('.chg-section button')).clic();
  assert.deepEqual(t.envois.at(-1), { type: 'actualiser' });
});
test('les avertissements restent dans les alertes et disparaissent au contenu suivant', () => {
  const t = ouvrir();
  t.recevoir({ ...construit, warnings: ['Choisissez un profil de couleur dans Figma.'] });
  assert.equal(t.vue('tokens').querySelectorAll('.tokens-alertes .alerte.ton-verifier').length, 1);
  t.recevoir(construit);
  assert.equal(t.vue('tokens').querySelectorAll('.tokens-alertes .alerte.ton-verifier').length, 0);
});
test('le rangement reste pur, suit les cartes puis les chemins et compte les retraits', () => {
  const entrees = [nouvelle('autre.z'), nouvelle('theme.z'), nouvelle('theme.a'), { nature: 'collection-exclue' as const, prefixe: 'brands', nombre: 44 }];
  const sortie = rangerLesChangements(entrees, [{ prefixe: 'theme', nom: 'Thème' }]);
  assert.deepEqual(sortie.groupes.map(g => [g.nom, g.lignes.map(l => l.apres?.p)]), [['Thème', ['theme.a', 'theme.z']], ['autre', ['autre.z']]]);
  assert.equal(nombreDeChangements(entrees), 47);
  assert.equal(nombreDeChangements(entrees, 'retiree'), 44);
});
test('la feuille montre toutes les lignes et garde un filtre devenu vide au nouveau relevé', () => {
  const t = ouvrir();
  envoyer(t, { entrees: Array.from({ length: 8 }, (_, rang) => nouvelle('theme.v' + rang)) });
  bande(t).clic();
  assert.equal(document.body.querySelectorAll('.ligne-changement').length, 8);
  assert.equal(document.body.querySelectorAll('.btn-texte').length, 0);
  comme(comme(document.body).querySelectorAll('.puce-element').find(p => p.textContent.startsWith('Nouvelles'))).clic();
  envoyer(t, { entrees: [] });
  assert.equal(comme(comme(document.body).querySelectorAll('.puce-element').find(p => p.textContent.startsWith('Nouvelles'))).getAttribute('aria-pressed'), 'true');
  assert.ok(document.body.querySelector('.vc-vide'));
});

/** Chaque état de galerie de la bande se rejoue sur l'interface réelle, et dessine ce que son titre annonce. */
{
  type Etape = { message?: Record<string, unknown> & { type: string }; clic?: string };
  const { ETATS } = createRequire(import.meta.url)('../galerie/etats.cjs') as { ETATS: { id: string; atteinte?: Etape[] }[] };
  const attendus: Record<string, { lignes?: number; bande?: 'repliee' | 'depliee' | 'tenue' | 'aucune'; alertes?: number; liens?: number }> = {
    'tokens-changements-demande': { bande: 'repliee', lignes: 0 },
    'tokens-changements-contrats-cites': { bande: 'depliee', lignes: 2 },
    'tokens-changements-contrats-plafond': { bande: 'depliee', lignes: 9, alertes: 1 },
    'tokens-changements-contrats-forge': { bande: 'depliee', lignes: 9, alertes: 1 },
    'tokens-changements-depliee': { bande: 'depliee', lignes: 5 + 3 + 1 },
    'tokens-changements-modifiees': { bande: 'depliee', lignes: 4 },
    'tokens-changements-renommees': { bande: 'depliee', lignes: 1 },
    'tokens-changements-nouvelles': { bande: 'depliee', lignes: 2 },
    'tokens-changements-retirees': { bande: 'depliee', lignes: 2 },
    'tokens-changements-replie': { bande: 'depliee', lignes: 8, liens: 0 },
    'tokens-changements-replie-deplie': { bande: 'depliee', lignes: 8, liens: 0 },
    'tokens-changements-rien-a-publier': { bande: 'tenue' },
    'tokens-changements-historique': { bande: 'tenue' },
    'tokens-changements-poste-identique': { bande: 'tenue' },
    'tokens-changements-historique-liste': { bande: 'depliee', lignes: 9 },
    'tokens-changements-poste': { bande: 'depliee', lignes: 9 },
    'tokens-changements-historique-non-lu-poste': { bande: 'depliee', lignes: 9, alertes: 1 },
    'tokens-changements-historique-non-lu': { bande: 'aucune', alertes: 1 },
    'tokens-changements-poste-trop-grand': { bande: 'aucune', alertes: 1 },
    'tokens-changements-aucune': { bande: 'aucune', alertes: 0 },
    'tokens-avertissements': { bande: 'repliee' },
  };
  for (const [id, attendu] of Object.entries(attendus)) {
    test(`l’état de galerie « ${id} » dessine ce qu’il annonce`, () => {
      const etat = ETATS.find((candidat) => candidat.id === id);
      assert.ok(etat?.atteinte, `${id} n'existe pas`);
      const t = monter();
      for (const etape of etat.atteinte) {
        if (etape.message) t.recevoir(etape.message);
        if (etape.clic) {
          // Le DOM de test ne reflète pas `dataset` en attribut : une puce se retrouve par son identifiant.
          const puceVisee = /^\.feuille-corps \.puce-element\[data-element="(\w+)"\]$/.exec(etape.clic)?.[1];
          const cible = puceVisee === undefined ? document.body.querySelector(etape.clic) ?? t.app.querySelector(etape.clic)
            : comme(document.body).querySelectorAll('.feuille-corps .puce-element').find((candidat) => candidat.dataset.element === puceVisee) ?? null;
          comme(cible ?? assert.fail(`${id} : ${etape.clic} introuvable`)).clic();
        }
      }
      const vue = t.vue('tokens');
      const revue = comme(document.body);
      assert.equal(vue.querySelectorAll('.chg-section .alerte').length, attendu.alertes ?? 0, 'alertes de la bande');
      if (id === 'tokens-avertissements') assert.equal(vue.querySelectorAll('.tokens-alertes .alerte.ton-verifier').length, 1);
      if (id === 'tokens-changements-contrats-cites') {
        const icones = revue.querySelectorAll('[data-contrats]');
        assert.equal(icones.length, 2);
        assert.ok(icones.every((icone) => icone.title.includes('composants/Cadran.contract.json')));
        assert.ok(icones.some((icone) => icone.title.includes('theme.bordure.base')));
      }
      if (attendu.bande === 'aucune') assert.equal(vue.querySelectorAll('.chg-section .bande-element').length, 0);
      if (attendu.bande === 'tenue') assert.equal(vue.querySelectorAll('.chg-section .bande-element.tenue').length, 1);
      if (attendu.bande === 'repliee' || attendu.bande === 'depliee') {
        assert.equal(bandeDe(vue).getAttribute('aria-expanded'), null);
        assert.equal(revue.querySelectorAll('.feuille-voile-haut').length, attendu.bande === 'depliee' ? 1 : 0);
      }
      if (attendu.lignes !== undefined) assert.equal(revue.querySelectorAll('[data-nature]').length, attendu.lignes);
      if (attendu.liens !== undefined) assert.equal(revue.querySelectorAll('.liste-changements .btn-texte').length, attendu.liens);
    });
  }
  test('la galerie porte un état par écran de la section 3, et aucun état de changements sans test', () => {
    const ids = ETATS.map(({ id }) => id).filter((id) => id.startsWith('tokens-changements-') || id === 'tokens-avertissements');
    assert.deepEqual(ids.sort(), Object.keys(attendus).sort());
  });
}
const bandeDe = (vue: ReturnType<typeof comme>) => comme(vue.querySelector('.chg-section .bande-element'));


test('aucune donnée de la maquette n’est écrite dans src/ui', () => {
  const dossier = join(racinePaquet, 'src/ui');
  const fichiers = [join(dossier, 'index.ts'), join(dossier, 'textes.ts'), join(dossier, 'styles.css'),
    ...readdirSync(join(dossier, 'components')).map((nom) => join(dossier, 'components', nom))];
  const donnees = ['background/surface', 'background/raised', 'text/muted', 'text/subtle', 'border/subtle', 'border/strong', 'border/default', 'border/base',
    'focus/ring', 'chart/legacy', 'spacing/lg', 'button/radius', 'button/padding-x', 'button/height-sm', 'input/radius', 'input/border', 'card/padding',
    'card/shadow-blur', 'badge/radius', 'badge/padding-x', 'gray/500', 'slate/500', 'radius/md', '#1F2430', '#6B7280', '#3B82F6'];
  for (const fichier of fichiers) {
    const contenu = readFileSync(fichier, 'utf8');
    for (const donnee of donnees) assert.equal(contenu.includes(donnee), false, `${fichier} cite « ${donnee} »`);
  }
});

test('un mode par défaut changé se lit dans sa collection, l’ancien mode puis le nouveau, sous « Modifiées »', () => {
  const t = ouvrir();
  envoyer(t, { source: 'base', entrees: [{ nature: 'mode-par-defaut', prefixe: 'theme', defauts: { avant: 'clair', apres: 'sombre' } }] });
  bande(t).clic();
  const ligne = comme(document.body.querySelector('.ligne-changement[data-nature="modifiee"]'));
  assert.match(ligne.textContent, /Mode par défaut.*clair.*sombre/s);
  assert.equal(document.body.querySelectorAll('.ligne-changement').length, 1);
});
