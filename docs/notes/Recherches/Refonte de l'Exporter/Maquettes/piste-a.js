/* La piste A emploie la revue par collection et garde les autres parcours. */
(() => {
  const R = window.REFONTE;
  R.pisteA = (s) => {
    const r = R.base('A', s);
    if (s === 'S3' || s === 'S4') {
      R.marquer(r, '.barre-lecture > .btn-texte', '1', 'Actualiser prend la variante texte de Button. La piste A garde la disposition du mode Composant.');
    } else if (s !== 'S6') {
      R.marquer(r, '.kn-selection', '1', 'La base comparée et les filtres précèdent les collections.');
      R.marquer(r, '[data-collection="theme"]', '2', 'La collection dépliée réunit les dossiers, les modes et cinq changements. Voir les 2 autres déplie la suite.');
      R.marquer(r, '[data-collection="brands"] .kn-compte', '3', 'La collection décochée annonce ses 44 retraits du dépôt.');
      if (s === 'S2') R.marquer(r, '[data-collection="primitives"]', '4', 'Le bloquant ouvre sa collection. La tête porte son compte bloquant.');
      else R.marquer(r, '.barre-lecture > .btn-texte', '4', 'Actualiser prend la variante texte de Button.');
    }
    return r;
  };
})();
