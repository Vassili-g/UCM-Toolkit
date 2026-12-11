/**
 * Écran réservé au banc. La lecture transférée reste en mémoire et ne rejoint jamais le JSON téléchargeable.
 * Le bilan partiel s'affiche à chaque étape, pour qu'une erreur du sandbox laisse les chiffres déjà pris.
 */
declare const __SOURCE_ECRAN_BANC__: string | undefined;
const ECRAN_COMMUN = `<!doctype html><html lang="fr"><meta charset="utf-8">
<style>body{background:#181818;color:#eee;font:14px sans-serif;margin:16px}p{margin:0 0 8px}textarea{box-sizing:border-box;width:100%;height:330px;background:#222;color:#eee}button,a{margin:12px 12px 0 0;color:inherit}button{background:#333;border:1px solid #777;padding:4px 10px;border-radius:3px}button:disabled{color:#999;border-color:#444}</style>
<p role="status">Démarrage du banc. Figma peut se figer plusieurs minutes.</p>
<textarea aria-label="JSON du banc" readonly></textarea><button disabled>Copier</button><a download="banc-p48.json" hidden>banc-p48.json</a>
<script>
const etat = document.querySelector('p');
const zone = document.querySelector('textarea');
const bouton = document.querySelector('button');
const lien = document.querySelector('a');
let url;
function afficher(texte) {
  zone.value = texte;
  bouton.disabled = false;
  if (url) URL.revokeObjectURL(url);
  url = URL.createObjectURL(new Blob([texte], { type: 'application/json' }));
  lien.href = url;
  lien.hidden = false;
}
onmessage = ({ data }) => {
  const message = data.pluginMessage;
  if (!message) return;
  if (message.type === 'transfert') {
    parent.postMessage({ pluginMessage: { type: 'retour', numero: message.numero, longueur: message.texte.length } }, '*');
  }
  if (message.type === 'etape') {
    etat.textContent = 'En cours depuis ' + message.secondes + ' s : ' + message.etape + '. Le bilan partiel reste téléchargeable.';
    afficher(message.texte);
  }
  if (message.type === 'bilan') {
    etat.textContent = 'Mesure terminée.';
    afficher(message.texte);
  }
};
bouton.onclick = async () => {
  try { await navigator.clipboard.writeText(zone.value); }
  catch { zone.select(); document.execCommand('copy'); }
};
parent.postMessage({ pluginMessage: { type: 'pret' } }, '*');
</script></html>`;

/**
 * Place le script du Worker avant celui de l'écran. Le remplacement passe par une fonction : dans une chaîne de remplacement,
 * `String.replace` interprète `$&` et `` $` ``, que le script minifié contient, et le banc se figeait à l'étape du Worker
 * (même règle que `inlineAssets` de `ucm-plugin-socle/build/inline-ui.cjs`).
 */
export function ecranAvecLeScript(source: string | undefined): string {
  const script = source === undefined ? '' : source.replace(/<\/script/gi, '<\\/script');
  return ECRAN_COMMUN.replace('<script>', () => `<script>${script}\n</script><script>`);
}

export const ECRAN_DU_BANC = ecranAvecLeScript(typeof __SOURCE_ECRAN_BANC__ === 'string' ? __SOURCE_ECRAN_BANC__ : undefined);
