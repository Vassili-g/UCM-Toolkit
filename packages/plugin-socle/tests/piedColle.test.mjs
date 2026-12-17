/** Le pied de publication reste collé au bas de la fenêtre, dans Chromium, quand le contenu au-dessus grandit ou défile. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const css = (nom) => readFileSync(new URL(`../src/ui/${nom}.css`, import.meta.url), 'utf8');

test('le bas du pied reste au bas de la fenêtre quand une carte se déplie au-dessus', async () => {
  const navigateur = await chromium.launch({ headless: true });
  try {
    const page = await navigateur.newPage({ viewport: { width: 360, height: 400 } });
    await page.setContent(`<style>${css('socle')}${css('langage')}</style>
      <div class="container"><div class="travail"><div id="contenu" style="height: 600px"></div></div>
      <section class="pied-de-publication"><div class="pied-de-publication-ligne">Publier</div></section></div>`);
    const basDuPied = () => page.evaluate(() => Math.round(document.querySelector('.pied-de-publication').getBoundingClientRect().bottom));
    assert.equal(await basDuPied(), 400, 'contenu plus long que la fenêtre');
    await page.evaluate(() => { document.querySelector('#contenu').style.height = '1200px'; window.scrollTo(0, 300); });
    assert.equal(await basDuPied(), 400, 'une carte dépliée au-dessus, l’écran défilé');
  } finally {
    await navigateur.close();
  }
});
