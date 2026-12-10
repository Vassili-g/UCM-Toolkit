/** Écrit le manifest distribuable d'UCM Exporter, par le build du socle. */
const path = require('path');
const fs = require('fs');
const { construireManifest } = require('ucm-plugin-socle/build/manifest.cjs');

construireManifest(path.resolve(__dirname, '..'));
const destination = path.resolve(__dirname, '../dist/manifest.json');
const manifeste = JSON.parse(fs.readFileSync(destination, 'utf8'));
manifeste.menu = [
  { name: manifeste.name, command: 'ouvrir' },
  { name: 'Banc de vitesse (P48)', command: 'banc-p48' },
];
fs.writeFileSync(destination, `${JSON.stringify(manifeste, null, 2)}\n`);
