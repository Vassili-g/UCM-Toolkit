/** Écran réservé au banc. La lecture transférée reste en mémoire et ne rejoint jamais le JSON téléchargeable. */
export const ECRAN_DU_BANC = `<!doctype html><html lang="fr"><meta charset="utf-8">
<style>body{background:#181818;color:#eee;font:14px sans-serif;margin:16px}textarea{box-sizing:border-box;width:100%;height:350px;background:#222;color:#eee}button,a{margin:12px 12px 0 0;color:inherit}button{background:#333;border:1px solid #777;padding:4px 10px;border-radius:3px}button:disabled{color:#999;border-color:#444}</style>
<textarea aria-label="JSON du banc" readonly></textarea><button disabled>Copier</button><a download="banc-p48.json" hidden>banc-p48.json</a>
<script>
const zone = document.querySelector('textarea');
const bouton = document.querySelector('button');
const lien = document.querySelector('a');
let url;
onmessage = ({ data }) => {
  const message = data.pluginMessage;
  if (!message) return;
  if (message.type === 'transfert') {
    parent.postMessage({ pluginMessage: { type: 'retour', numero: message.numero, texte: message.texte } }, '*');
  }
  if (message.type === 'bilan') {
    zone.value = message.texte;
    bouton.disabled = false;
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(new Blob([message.texte], { type: 'application/json' }));
    lien.href = url;
    lien.hidden = false;
  }
};
bouton.onclick = async () => {
  try { await navigator.clipboard.writeText(zone.value); }
  catch { zone.select(); document.execCommand('copy'); }
};
parent.postMessage({ pluginMessage: { type: 'pret' } }, '*');
</script></html>`;
