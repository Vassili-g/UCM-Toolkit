/* La piste C pose le compte sur les cartes et garde la Configuration. */
(() => {
  const R = window.REFONTE;
  R.pisteC = (s) => {
    const r = R.base('C', s);
    if (s === 'S6') {
      R.marquer(r, '.carte-depot', '1', 'Le bouton du pied ouvre directement Dépôts. Les champs entrent au kit sans changement visible voulu.');
    } else {
      R.marquer(r, '.pub-depot', '1', s === 'S5' ? 'Ajouter un dépôt ouvre directement l’onglet Dépôts.' : 'Le nom du dépôt prend la variante texte de Button et ouvre Dépôts.');
      if (s === 'S3' || s === 'S4') {
        R.marquer(r, '.kn-resume', '2', 'Le résumé compact reprend la pièce de B.');
        if (s === 'S3') R.marquer(r, '.kn-controles:last-child', '3', 'Les contrôles tenus reprennent le repli de B. Le verdict et le bloquant restent visibles.');
      } else {
        R.marquer(r, '[data-collection="theme"]', '2', 'Le compte ouvre la revue sous les dossiers et les modes. Le chevron garde le repli de la carte.');
        R.marquer(r, '.chg-section > .bande-element', '3', 'La tête de la bande reste repliée au-dessus des cartes.');
      }
      R.marquer(r, '.barre-lecture > .btn-texte', '4', 'Actualiser prend la variante texte de Button.');
    }
    return r;
  };
})();
