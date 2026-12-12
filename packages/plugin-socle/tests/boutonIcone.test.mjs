/** Le bouton à icône conserve le HTML de l'engrenage et porte les signes du kit. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';
import { chromium } from 'playwright';

const engrenagesAvant = [
  "<button type=\"button\" class=\"icon-button\" title=\"Configuration\" aria-label=\"Ouvrir la configuration\"><svg viewBox=\"0 0 512 512\" width=\"12\" height=\"12\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M495.9 166.6c3.2 8.7.5 18.4-6.4 24.6l-43.3 39.4c1.1 8.3 1.7 16.8 1.7 25.4s-.6 17.1-1.7 25.4l43.3 39.4c6.9 6.2 9.6 15.9 6.4 24.6c-4.4 11.9-9.7 23.3-15.8 34.3l-4.7 8.1c-6.6 11-14 21.4-22.1 31.2c-5.9 7.2-15.7 9.6-24.5 6.8l-55.7-17.7c-13.4 10.3-28.2 18.9-44 25.4l-12.5 57.1c-2 9.1-9 16.3-18.2 17.8c-13.8 2.3-28 3.5-42.5 3.5s-28.7-1.2-42.5-3.5c-9.2-1.5-16.2-8.7-18.2-17.8l-12.5-57.1c-15.8-6.5-30.6-15.1-44-25.4L83.1 425.9c-8.8 2.8-18.6.3-24.5-6.8c-8.1-9.8-15.5-20.2-22.1-31.2l-4.7-8.1c-6.1-11-11.4-22.4-15.8-34.3c-3.2-8.7-.5-18.4 6.4-24.6l43.3-39.4C64.6 273.1 64 264.6 64 256s.6-17.1 1.7-25.4L22.4 191.2c-6.9-6.2-9.6-15.9-6.4-24.6c4.4-11.9 9.7-23.3 15.8-34.3l4.7-8.1c6.6-11 14-21.4 22.1-31.2c5.9-7.2 15.7-9.6 24.5-6.8l55.7 17.7c13.4-10.3 28.2-18.9 44-25.4l12.5-57.1c2-9.1 9-16.3 18.2-17.8C227.3 1.2 241.5 0 256 0s28.7 1.2 42.5 3.5c9.2 1.5 16.2 8.7 18.2 17.8l12.5 57.1c15.8 6.5 30.6 15.1 44 25.4l55.7-17.7c8.8-2.8 18.6-.3 24.5 6.8c8.1 9.8 15.5 20.2 22.1 31.2l4.7 8.1c6.1 11 11.4 22.4 15.8 34.3zM256 336a80 80 0 1 0 0-160 80 80 0 1 0 0 160z\" fill=\"currentColor\" stroke=\"none\"></path></svg></button>",
  "<button type=\"button\" class=\"icon-button avec-libelle\" title=\"Configuration\"><svg viewBox=\"0 0 512 512\" width=\"12\" height=\"12\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M495.9 166.6c3.2 8.7.5 18.4-6.4 24.6l-43.3 39.4c1.1 8.3 1.7 16.8 1.7 25.4s-.6 17.1-1.7 25.4l43.3 39.4c6.9 6.2 9.6 15.9 6.4 24.6c-4.4 11.9-9.7 23.3-15.8 34.3l-4.7 8.1c-6.6 11-14 21.4-22.1 31.2c-5.9 7.2-15.7 9.6-24.5 6.8l-55.7-17.7c-13.4 10.3-28.2 18.9-44 25.4l-12.5 57.1c-2 9.1-9 16.3-18.2 17.8c-13.8 2.3-28 3.5-42.5 3.5s-28.7-1.2-42.5-3.5c-9.2-1.5-16.2-8.7-18.2-17.8l-12.5-57.1c-15.8-6.5-30.6-15.1-44-25.4L83.1 425.9c-8.8 2.8-18.6.3-24.5-6.8c-8.1-9.8-15.5-20.2-22.1-31.2l-4.7-8.1c-6.1-11-11.4-22.4-15.8-34.3c-3.2-8.7-.5-18.4 6.4-24.6l43.3-39.4C64.6 273.1 64 264.6 64 256s.6-17.1 1.7-25.4L22.4 191.2c-6.9-6.2-9.6-15.9-6.4-24.6c4.4-11.9 9.7-23.3 15.8-34.3l4.7-8.1c6.6-11 14-21.4 22.1-31.2c5.9-7.2 15.7-9.6 24.5-6.8l55.7 17.7c13.4-10.3 28.2-18.9 44-25.4l12.5-57.1c2-9.1 9-16.3 18.2-17.8C227.3 1.2 241.5 0 256 0s28.7 1.2 42.5 3.5c9.2 1.5 16.2 8.7 18.2 17.8l12.5 57.1c15.8 6.5 30.6 15.1 44 25.4l55.7-17.7c8.8-2.8 18.6-.3 24.5 6.8c8.1 9.8 15.5 20.2 22.1 31.2l4.7 8.1c6.1 11 11.4 22.4 15.8 34.3zM256 336a80 80 0 1 0 0-160 80 80 0 1 0 0 160z\" fill=\"currentColor\" stroke=\"none\"></path></svg><span>Réglages</span></button>"
];

test('P49 : les boutons à icône et le tracé modifie dans le DOM', async (t) => {
  const navigateur = await chromium.launch({ headless: true });
  try {
    const page = await navigateur.newPage();
    const source = buildSync({ stdin: { contents: "export * from './src/ui/EnTete'; export { creerSvgDuSigne } from './src/ui/Signe';", resolveDir: fileURLToPath(new URL('..', import.meta.url)) }, bundle: true, format: 'iife', globalName: 'Socle', write: false }).outputFiles[0].text;
    await page.addScriptTag({ content: source });
    await t.test('modifie rend le tracé en 14 px', async () => {
      const svg = await page.evaluate(() => Socle.creerSvgDuSigne('modifie', 14).outerHTML);
      assert.match(svg, /width="14" height="14"/);
      assert.ok(svg.includes('d="m4 10.5 6.5-6.5 2 2L6 12.5l-3 .5zM9.5 5l2 2"'));
    });
    await t.test('sans texte, le bouton porte son nom et appelle le clic une fois', async () => {
      const resultat = await page.evaluate(() => {
        let clics = 0;
        const bouton = Socle.creerBoutonIcone('synchroniser', { etiquette: 'Actualiser', infobulle: 'Relire Figma' }, () => clics++);
        bouton.click();
        return { conforme: bouton.matches('button.icon-button[type="button"][aria-label="Actualiser"][title="Relire Figma"]'), taille: bouton.querySelector('svg').getAttribute('width'), focusable: bouton.querySelector('svg').getAttribute('focusable'), clics };
      });
      assert.deepEqual(resultat, { conforme: true, taille: '12', focusable: 'false', clics: 1 });
    });
    await t.test('avec texte, le span porte le nom accessible', async () => {
      const resultat = await page.evaluate(() => {
        const bouton = Socle.creerBoutonIcone('synchroniser', { etiquette: 'Actualiser', infobulle: 'Relire Figma', texte: 'Relire' }, () => {});
        return { classe: bouton.className, texte: bouton.querySelector('span').textContent, etiquette: bouton.getAttribute('aria-label') };
      });
      assert.deepEqual(resultat, { classe: 'icon-button avec-libelle', texte: 'Relire', etiquette: null });
    });
    await t.test('les deux engrenages gardent leur outerHTML à l’octet', async () => {
      const html = await page.evaluate(() => [Socle.createSettingsButton(() => {}).outerHTML, Socle.createSettingsButton(() => {}, { etiquette: 'Réglages', infobulle: 'Configuration', texte: 'Réglages' }).outerHTML]);
      assert.deepEqual(html, engrenagesAvant);
    });
  } finally {
    await navigateur.close();
  }
});
