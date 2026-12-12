/* La planche et les scénarios appellent les mêmes fabriques pour garder une seule forme de chaque pièce. */
(() => {
  const R = window.REFONTE;
  const pistes = [['0', 'Aujourd’hui', R.aujourdhui], ['A', 'Piste A', R.pisteA], ['B', 'Piste B', R.pisteB], ['C', 'Piste C', R.pisteC]];
  const gestes = {
    '0': 'Premier dépôt en 8 gestes (Configuration, Dépôts, Ajouter un dépôt, adresse, jeton, Enregistrer, Retour, Publier). Premier téléchargement en 1 geste.',
    A: 'Premier dépôt en 8 gestes (Configuration, Dépôts, Ajouter un dépôt, adresse, jeton, Enregistrer, Retour, Publier). Premier téléchargement en 1 geste.',
    B: 'Premier dépôt en 5 gestes (Ajouter un dépôt, adresse, jeton, Enregistrer, Publier). Premier téléchargement en 1 geste.',
    C: 'Premier dépôt en 7 gestes (bouton du pied, Ajouter un dépôt, adresse, jeton, Enregistrer, Retour, Publier). Premier téléchargement en 1 geste.',
  };
  for (const [id, titre, phrase] of R.scenarios) {
    const colonnes = R.rang(id, titre, phrase);
    for (const [piste, libelle, construire] of pistes) {
      const notes = [];
      if (id === 'S3') notes.push('La galerie actuelle ne contient plus le compte rendu demandé par famille. Les deux points composés reprennent la règle d’usage absente et la demande de variables à fusionner. Leurs sources sont regle-usage-absente et composant-c-consigne (R12).');
      if (id === 'S5' || id === 'S6') notes.push(gestes[piste]);
      if (id === 'S6') {
        if (piste === 'B') notes.push('Enregistrer lance le test de connexion. Réussi, il rend l’écran de travail avec le nouveau dépôt choisi. Refusé, la carte reste ouverte avec son erreur.');
        else notes.push('Enregistrer lance le test de connexion. Après sa réussite, Retour rend l’écran de travail.');
        if (piste === 'A') notes.push('La piste A garde cet écran à l’identique.');
      }
      R.monter(colonnes, `${id}-${piste}`, libelle, construire(id), R.origines[id], notes);
    }
  }
  const propres = R.rang('B', 'Les écrans propres à la piste B', 'Les panneaux Dépôts et Réglages se ferment par le même bouton Fermer. La bascule reste dans la barre. Aucun de ces écrans n’a d’onglets ni de bouton Retour.', true);
  for (const [id, titre, origine, note] of [
    ['selecteur', 'Sélecteur ouvert', R.origines.S1, 'Télécharger sur ce poste remplace l’interrupteur de l’export local. Les deux noms de forges sont écrits.'],
    ['depots', 'Gérer les dépôts', 'depots-trois-deux-forges', 'Ajouter un dépôt ouvre la saisie dans le même corps.'],
    ['reglages', 'Réglages', 'configuration-onglet-general', 'L’interrupteur de l’export local devient la destination Télécharger sur ce poste.'],
  ]) R.monter(propres, `B-${id}`, titre, R.propresB(id), origine, [note]);

  const exemple = (titre, element) => { const bloc = R.el('div', 'kn-exemple'); bloc.append(R.el('h3', '', titre), element); return bloc; };
  const rangee = (...elements) => { const r = R.el('div', 'kn-rangee'); r.append(...elements); return r; };
  const planche = (id, titre, pistes, extension, exemples) => {
    const doc = R.lire('tokens-collections'); const app = doc.getElementById('app');
    app.classList.add('kn-planche'); app.replaceChildren(...exemples);
    const r = { doc, marques: [] };
    R.monter(document.getElementById('planche'), `kit-${id}`, titre, r, 'pièces clonées des états des scénarios', [`Pistes ${pistes}. Étend ${extension}.`]);
  };
  planche('signes', 'Signes neufs', 'A, B, C', 'Signe et les glyphes de Changement', ['telecharger', 'depot', 'modifie'].map(nom => exemple(`${nom}, 14, 16 et 24 px`, rangee(...[14, 16, 24].map(t => R.knSigne(nom, t))))).concat(exemple('Glyphes existants, ajouter et retirer', rangee(R.knSigne('ajouter'), R.knSigne('retirer')))));
  planche('icones', 'Bouton à icône', 'B', 'Button', ['repos', 'survol', 'focus', 'desactive'].map(etat => exemple(etat === 'desactive' ? 'Désactivé' : etat, rangee(...[['synchroniser', 'Actualiser'], ['reglages', 'Réglages'], ['fermer', 'Fermer']].map(([signe, nom]) => R.knIcone(signe, nom, etat === 'repos' ? '' : etat))))));
  planche('pied-une', 'Pied à une ligne', 'A, C', 'le pied actuel et Button', ['pret', 'bloque', 'publie'].map(etat => exemple({pret:'Prêt', bloque:'Bloqué', publie:'Publié'}[etat], R.knPied({etat, pisteC:true}))));
  planche('pied-deux', 'Pied à deux lignes', 'B', 'le pied actuel, Button et les sévérités', [exemple('Prêt', R.knPied({deux:true})), exemple('Aucun dépôt', R.knPied({deux:true, aucun:true})), exemple('Bloqué', R.knPied({deux:true, etat:'bloque'})), exemple('Envoi en cours', R.knPied({deux:true, etat:'envoi'}))]);
  planche('destination', 'Sélecteur de destination', 'B', 'Button et le menu du langage', [exemple('Fermé', R.knDestination()), exemple('Ouvert', R.knDestination({ouverte:true})), exemple('Nom long', R.knDestination({long:true})), exemple('Grisé', R.knDestination({desactive:true}))]);
  planche('champ', 'Champ', 'A, B, C', 'field et input du socle', [exemple('Vide avec aide', R.knChamp('repoUrl', '', {aide:'Collez l’adresse fournie par votre développeur.'})), exemple('Rempli', R.knChamp('baseBranch', 'main')), exemple('En erreur', R.knChamp('repoUrl', 'exemple', {erreur:'Collez une adresse GitHub ou GitLab complète.'})), exemple('Désactivé', R.knChamp('baseBranch', 'main', {desactive:true}))]);
  planche('resume', 'Résumé compact', 'B, C', 'CarteResume', [R.knResume()]);
  planche('collections', 'Ligne de collection', 'A, B', 'CarteCochable et Changement', [exemple('Cochée repliée', R.knCollection('primitives')), exemple('Dépliée', R.knCollection('theme', {ouverte:true})), exemple('Décochée avec retraits', R.knCollection('brands')), exemple('Bloquante', R.knCollection('primitives', {ouverte:true, bloquante:true}))]);
  planche('compte', 'Compte sur la carte actuelle', 'C', 'CarteCochable et le compte du kit', [R.knCollection('theme', {ouverte:true, pisteC:true})]);
  planche('controles', 'Contrôles tenus repliés', 'B, C', 'Bande', [R.knControles()]);

  const questions = [
    ['Q1. Quelle piste retenir ?', 'A. B en deux temps. C.', 'B en deux temps, sous réserve des essais de la section 9.7 de la recherche.'],
    ['Q2. La bascule Tokens / Composant devient-elle des onglets ?', 'Garder la bascule. Employer les onglets du kit.', 'Garder la bascule partagée avec Architect.'],
    ['Q3. Les contrôles tenus se replient-ils en une ligne ?', 'Une ligne repliée. Une bande par contrôle.', 'Une ligne repliée garde les points à vérifier devant les contrôles tenus.'],
    ['Q4. Dans B, l’export local devient-il une destination ?', 'Une destination. Un interrupteur dans Réglages.', 'Une destination. Garder le dernier dépôt mémorisé et le choix propre à chaque destination.'],
    ['Q5. Palettes adopte-t-il le pied et le sélecteur du kit ?', 'Dans P49. Dans une piste à part. Jamais.', 'Dans une piste à part après P49, si ses écrans en confirment le besoin.'],
    ['Q6. Les maquettes de la piste choisie montrent-elles les styles de P47 ?', 'Oui. Après la refonte.', 'Oui. Les styles sans dossier, les blocages et le compte par style rejoindront la piste choisie. Cette comparaison garde les seuls scénarios demandés.'],
    ['Q7. Dans B, le pied publié garde-t-il Publier grisé ?', 'Garder le bouton grisé. Retirer le bouton.', 'Retirer le bouton après publication. Le résultat et son lien restent dans le corps.'],
    ['Q8. Dans C, comment distinguer les deux replis de la carte ?', 'Chevron et compte séparés. Une commande commune.', 'Garder le chevron pour les dossiers et les modes. Donner au compte un nom accessible qui annonce la revue.'],
    ['Q9. Comment annoncer les retraits d’une collection décochée ?', 'Le compte seul. Le compte et la destination. Le détail des variables.', 'Afficher 44 retirées du dépôt. Garder le détail fermé tant que son coût de calcul n’est pas mesuré.'],
    ['Q10. Où placer Ajouter un dépôt sans dépôt dans B ?', 'Première ligne à droite. À côté de Télécharger. Dans le corps.', 'Première ligne à droite de Aucun dépôt. La seconde ligne garde Télécharger comme action principale.'],
    ['Q12. Quel état fournit les deux points À vérifier de S3 ?', 'Restaurer un état par famille. Composer des constats actuels.', 'R12 valide les constats de composant-c-consigne et regle-usage-absente. Aucun état de galerie actuel ne porte leur réunion.'],
    ['Q13. L’ouverture du sélecteur recouvre-t-elle le corps ?', 'Recouvrir le bas du corps. Repousser le contenu.', 'Recouvrir le bas du corps dans le plugin. La page de revue grandit pour montrer toute la liste.'],
    ['Q14. Une carte de dépôt repliée doit-elle montrer sa branche et sa forge ?', 'Le nom seul. Le nom, la branche et la forge.', 'Afficher la branche et la forge sous la carte dans B pour distinguer les deux destinations.'],
  ];
  const corps = document.getElementById('table-questions');
  for (const question of questions) { const tr = R.el('tr'); question.forEach(t => tr.append(R.el('td', '', t))); corps.append(tr); }
  window.addEventListener('load', () => { document.documentElement.dataset.maquette = 'prete'; });
})();
