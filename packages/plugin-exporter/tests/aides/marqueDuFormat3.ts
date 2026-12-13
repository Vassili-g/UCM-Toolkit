/** Les témoins historiques comparent les octets hors marque de version, remplacée seulement à la racine. */
import assert from 'node:assert/strict';
import { EXTENSION_VERSION_TOKENS } from '@ucm-kit/core/format';

export function avecLaMarqueDuFormat3(contenu: string): string {
  assert.equal(JSON.parse(contenu).$extensions[EXTENSION_VERSION_TOKENS], 4);
  const marque = /^(\{\s*"\$extensions"\s*:\s*\{\s*"com\.ucm\.formatVersion"\s*:\s*)4(?=\s*[,}])/;
  assert.match(contenu, marque);
  return contenu.replace(marque, (_marque, debut: string) => `${debut}3`);
}
