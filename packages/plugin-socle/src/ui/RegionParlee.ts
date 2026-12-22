/** Une région que seuls les lecteurs d'écran lisent : changer son `textContent` dit le nouveau texte. */
export function creerRegionParlee(): HTMLDivElement {
  const region = document.createElement('div');
  region.className = 'visuellement-masque';
  region.setAttribute('role', 'status');
  region.setAttribute('aria-live', 'polite');
  return region;
}
