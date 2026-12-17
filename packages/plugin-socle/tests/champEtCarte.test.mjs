/** Le champ accessible et les options de carte gardent le DOM et les valeurs de la maquette. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';
import { chromium } from 'playwright';

const racine = fileURLToPath(new URL('..', import.meta.url));
const css = (nom) => readFileSync(new URL(`../src/ui/${nom}.css`, import.meta.url), 'utf8');
const carteAvant = '<div class="carte"><div class="tete"><input type="checkbox" class="case" aria-label="Publier theme"><button class="tete-bouton" type="button" aria-expanded="false"><div class="pile"><span class="nom">theme</span><span class="meta">42 variables</span></div><span class="droite"><svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="chevron-svg"><path d="M4 6 8 10 12 6"></path></svg></span></button></div><div class="noms-corps" hidden=""></div></div>';

test('le champ et la carte étendue dans le DOM', async (t) => {
  const navigateur = await chromium.launch({ headless: true });
  try {
    const page = await navigateur.newPage();
    const source = buildSync({ stdin: { contents: "export * from './src/ui/CarteCochable'; export * from './src/ui/Champ';", resolveDir: racine }, bundle: true, format: 'iife', globalName: 'Socle', write: false }).outputFiles[0].text;
    await page.addScriptTag({ content: source });
    await page.evaluate(() => {
      window.champ = (options = {}) => Socle.creerChamp({ nom: 'depot', valeur: 'atelier', etiquette: 'Dépôt', ...options });
      window.carte = (options = {}) => Socle.creerCarteCochable({ libelleDeLaCase: 'Publier theme', auChangement() {}, depliable: true, pile: Socle.creerPileDeCarte('theme', ['42 variables']), ...options });
    });

    await t.test('1. champ sans aide ni erreur et identifiants uniques', async () => {
      const resultat = await page.evaluate(() => {
        const { element, saisie } = champ();
        document.body.replaceChildren(element);
        return { balise: element.tagName, classe: element.className, enfants: [...element.children].map((e) => `${e.tagName}.${e.className}`), texte: element.firstChild.textContent, nom: saisie.name, valeur: saisie.value, type: saisie.type, invalide: saisie.getAttribute('aria-invalid'), decrit: saisie.getAttribute('aria-describedby'), identifie: !!saisie.id, unique: saisie.id !== champ().saisie.id, etiquette: saisie.labels[0] === element };
      });
      assert.deepEqual(resultat, { balise: 'LABEL', classe: 'field', enfants: ['SPAN.field-label', 'INPUT.input'], texte: 'Dépôt', nom: 'depot', valeur: 'atelier', type: 'text', invalide: 'false', decrit: null, identifie: true, unique: true, etiquette: true });
    });
    await t.test('2. erreur puis aide dans aria-describedby', async () => {
      const resultat = await page.evaluate(() => {
        const { element, saisie } = champ({ aide: 'Adresse du dépôt.', erreur: 'Adresse absente.' });
        const aide = element.querySelector('p.field-help'), erreur = element.querySelector('span.field-error');
        return { textes: [aide?.textContent, erreur?.textContent], lie: saisie.getAttribute('aria-describedby') === `${erreur?.id} ${aide?.id}`, invalide: saisie.getAttribute('aria-invalid') };
      });
      assert.deepEqual(resultat, { textes: ['Adresse du dépôt.', 'Adresse absente.'], lie: true, invalide: 'true' });
    });
    await t.test('3. poser, remplacer et retirer une erreur conserve la saisie et son aide', async () => {
      const resultat = await page.evaluate(() => {
        const { element, saisie, poserErreur } = champ({ aide: 'Adresse du dépôt.' });
        const aide = element.querySelector('.field-help');
        poserErreur('Adresse absente.');
        const erreur = element.querySelector('.field-error');
        const pose = saisie.getAttribute('aria-invalid') === 'true' && saisie.getAttribute('aria-describedby') === `${erreur.id} ${aide.id}`;
        poserErreur('Adresse refusée.');
        const remplace = element.querySelector('.field-error') === erreur && erreur.textContent === 'Adresse refusée.';
        poserErreur();
        const retire = !element.querySelector('.field-error') && saisie.getAttribute('aria-invalid') === 'false' && saisie.getAttribute('aria-describedby') === aide.id;
        const seul = champ({ erreur: 'Absent.' }); seul.poserErreur('');
        return { pose, remplace, retire, conserve: element.querySelector('input') === saisie && element.querySelector('.field-help') === aide, seul: seul.saisie.getAttribute('aria-describedby') };
      });
      assert.deepEqual(resultat, { pose: true, remplace: true, retire: true, conserve: true, seul: null });
    });
    await t.test('4. le jeton prend le type password et la désactivation native', async () => {
      assert.deepEqual(await page.evaluate(() => { const { saisie } = champ({ type: 'password', desactive: true }); return [saisie.type, saisie.disabled]; }), ['password', true]);
    });
    await t.test('4 bis. poserAide ajoute, remplace et retire l’aide, et garde l’erreur devant elle dans aria-describedby', async () => {
      const resultat = await page.evaluate(() => {
        const { element, saisie, poserErreur, poserAide } = champ({});
        const sansAide = saisie.getAttribute('aria-describedby');
        poserAide('Premier texte.');
        const aide = element.querySelector('p.field-help');
        poserErreur('Adresse absente.');
        const erreur = element.querySelector('span.field-error');
        const lie = saisie.getAttribute('aria-describedby') === `${erreur.id} ${aide.id}`;
        poserAide('Second texte.');
        const remplace = element.querySelector('p.field-help') === aide && aide.textContent === 'Second texte.';
        poserAide();
        return { sansAide, lie, remplace, retire: !element.querySelector('.field-help'), reste: saisie.getAttribute('aria-describedby') === erreur.id };
      });
      assert.deepEqual(resultat, { sansAide: null, lie: true, remplace: true, retire: true, reste: true });
    });
    await t.test('5. le signe gris précède la pile dans le bouton', async () => {
      const resultat = await page.evaluate(() => {
        const { bouton, pile } = carte({ signe: 'degrade' });
        return { signe: bouton.firstElementChild.className, suivant: bouton.firstElementChild.nextElementSibling === pile, trace: !!bouton.querySelector('.signe svg') };
      });
      assert.deepEqual(resultat, { signe: 'signe', suivant: true, trace: true });
    });
    await t.test('6. le compte précède le chevron et disparaît à zéro', async () => {
      const resultat = await page.evaluate(() => {
        const { droite } = carte({ compte: { nombre: 7, libelle: 'changements' } });
        const compte = droite.querySelector('.compte-changements');
        return { texte: compte?.textContent, nombre: compte?.querySelector('.nombre')?.textContent, avant: compte?.nextElementSibling?.classList.contains('chevron-svg'), zero: !!carte({ compte: { nombre: 0, libelle: 'changements' } }).droite.querySelector('.compte-changements') };
      });
      assert.deepEqual(resultat, { texte: '7 changements', nombre: '7', avant: true, zero: false });
    });
    await t.test('7. la puce rouge des bloquants, sans nombre, précède le compte et porte son title', async () => {
      const resultat = await page.evaluate(() => {
        const { droite } = carte({ bloquants: 1, titreDesBloquants: '1 point bloquant', compte: { nombre: 7, libelle: 'changements' } });
        const puce = droite.querySelector('.puce-constat.ton-bloquant');
        return { texte: puce?.textContent, ton: puce?.classList.contains('ton-bloquant'), titre: puce?.title, avant: puce?.nextElementSibling?.className, zero: !!carte({ bloquants: 0 }).droite.querySelector('.puce-constat') };
      });
      assert.deepEqual(resultat, { texte: '', ton: true, titre: '1 point bloquant', avant: 'compte-changements', zero: false });
    });
    await t.test('8. le constat ouvre le corps et reste son premier enfant', async () => {
      assert.deepEqual(await page.evaluate(() => { const constat = document.createElement('article'); const c = carte({ constat, deplie: false }); return [c.corps.firstChild === constat, c.corps.hidden, c.bouton.getAttribute('aria-expanded')]; }), [true, false, 'true']);
    });
    await t.test('9. la dépendance est une ligne meta sous le nom', async () => {
      assert.deepEqual(await page.evaluate(() => { const { pile } = carte({ dependance: 'Utilise primitives, theme' }); return [pile.lastElementChild.className, pile.lastElementChild.textContent, pile.firstElementChild.textContent]; }), ['meta', 'Utilise primitives, theme', 'theme']);
    });
    await t.test('10. la mise à jour conserve la carte, le compte et les nœuds de l’appelant', async () => {
      const resultat = await page.evaluate(() => {
        const autre = document.createElement('span'); autre.textContent = 'Autre';
        const c = carte({ droite: [autre], compte: { nombre: 7, libelle: 'changements' } });
        const compte = c.droite.querySelector('.compte-changements'), chevron = c.droite.lastChild;
        c.poserLesComptes({ compte: { nombre: 1, retraits: true, libelle: 'retirée du dépôt' }, bloquants: 2, titreDesBloquants: '2 points bloquants' });
        const change = compte?.textContent === '1 retirée du dépôt' && c.droite.querySelector('.compte-changements') === compte;
        const bloque = c.droite.querySelector('.puce-constat')?.title;
        c.poserLesComptes({ compte: { nombre: 0 }, bloquants: 0 });
        const retire = !c.droite.querySelector('.compte-changements') && !c.droite.querySelector('.puce-constat');
        c.poserLesComptes({ compte: { nombre: 1, libelle: 'changement' }, bloquants: 1, titreDesBloquants: '1 point bloquant' });
        return { change, bloque, retire, ajoute: c.droite.querySelector('.compte-changements')?.textContent, garde: c.droite.firstChild === autre && c.droite.lastChild === chevron };
      });
      assert.deepEqual(resultat, { change: true, bloque: '2 points bloquants', retire: true, ajoute: '1 changement', garde: true });
    });
    await t.test('11. le outerHTML sans option neuve reste identique', async () => {
      assert.equal(await page.evaluate(() => carte().element.outerHTML), carteAvant);
    });
    await t.test('12. un intertitre ne porte aucune case', async () => {
      assert.deepEqual(await page.evaluate(() => { const titre = Socle.creerIntertitre('Variables'); return [titre.querySelector('h2').textContent, titre.querySelector('input')]; }), ['Variables', null]);
    });
    await t.test('13. les feuilles et le rendu reprennent les valeurs de la maquette', async () => {
      const socle = css('socle'), langage = css('langage');
      assert.match(socle, /\.field:has\(:disabled\)\s*\{[^}]*opacity:\s*0\.5\s*;/u);
      assert.match(socle, /\.field \.input\[aria-invalid=["']true["']\]\s*\{[^}]*border-color:\s*var\(--texte-danger\)/u);
      assert.match(langage, /\.tete-bouton > \.signe \+ \.pile\s*\{[^}]*flex:\s*1\s*;/u);
      await page.addStyleTag({ content: socle + langage });
      const resultat = await page.evaluate(() => {
        const c = carte({ signe: 'degrade', compte: { nombre: 7, libelle: 'changements' } });
        const f = champ({ desactive: true }), invalide = champ({ erreur: 'Adresse absente.' });
        document.body.replaceChildren(c.element, f.element, invalide.element);
        invalide.saisie.focus();
        const style = (e) => getComputedStyle(e);
        return { signe: style(c.bouton.firstChild).width, pile: style(c.pile).flexGrow, compte: style(c.droite.querySelector('.compte-changements')).fontSize, nombre: style(c.droite.querySelector('.nombre')).fontWeight, opacite: style(f.element).opacity, bordure: style(invalide.saisie).borderColor === style(invalide.element.querySelector('.field-error')).color };
      });
      assert.deepEqual(resultat, { signe: '16px', pile: '1', compte: '11px', nombre: '600', opacite: '0.5', bordure: true });
    });
    await t.test('14. le compte de retraits devient rouge et redevient gris après mise à jour', async () => {
      const resultat = await page.evaluate(() => {
        const c = carte({ compte: { nombre: 3, retraits: true, libelle: 'retraits' } });
        document.body.replaceChildren(c.element);
        const compte = c.droite.querySelector('.compte-changements');
        const temoin = document.createElement('span');
        temoin.style.color = 'var(--texte-danger)';
        c.element.append(temoin);
        const rouge = getComputedStyle(compte).color === getComputedStyle(temoin).color;
        const marque = compte.classList.contains('compte-retraits');
        c.poserLesComptes({ compte: { nombre: 2, libelle: 'changements' } });
        temoin.style.color = 'var(--texte-second)';
        return { rouge, marque, gris: getComputedStyle(compte).color === getComputedStyle(temoin).color,
          retiree: !compte.classList.contains('compte-retraits'), garde: c.droite.querySelector('.compte-changements') === compte };
      });
      assert.deepEqual(resultat, { rouge: true, marque: true, gris: true, retiree: true, garde: true });
    });
  } finally { await navigateur.close(); }
});
