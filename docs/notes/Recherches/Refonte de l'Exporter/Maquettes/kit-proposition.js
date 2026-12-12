/* La planche F emploie les fabriques de proposition.js. La planche du lot E reste dans kit.js. */
(() => {
  const R=window.REFONTE, P=window.PROPOSITION;
  const planche=document.getElementById('planche');
  const exemple=(titre,...elements)=>{const e=R.el('section','kn-exemple');e.append(R.el('h3','',titre),...elements);return e;};
  const monter=(id,titre,proprietaire,elements,notes=[])=>{
    const doc=R.lire('tokens-collections'); doc.querySelector('.header').remove();doc.querySelector('.pied-publication').remove();
    const travail=doc.querySelector('.travail');travail.classList.add('kn-planche');travail.replaceChildren(...elements);
    const cadre=P.monter(planche,`kit-${id}`,titre,{doc,marques:[]},[`Propriétaire proposé. ${proprietaire}.`,...notes]);
    return cadre;
  };
  const icones=[];
  for(const [etat,libelle] of [['repos','Repos'],['survol','Survol'],['focus','Focus'],['desactive','Désactivé']]) {
    const ligne=R.el('div','pf-kit-icons');
    for(const [signe,nom] of [['synchroniser','Actualiser'],['reglages','Réglages']]) {
      const bouton=P.icon(signe,nom);bouton.disabled=etat==='desactive';bouton.dataset.demo=etat;ligne.append(bouton,R.el('span','',nom));
    }
    icones.push(exemple(libelle,ligne));
  }
  const cadre=monter('icones','Bouton à icône','Généraliser createSettingsButton avec un signe et un nom accessible',icones,['Exporter et Architect emploient Actualiser et Réglages. Palettes conserve son engrenage.']);
  cadre.addEventListener('load',()=>{
    const d=cadre.contentDocument;
    // Ces deux déclarations recopient les états du socle pour les figer côte à côte dans la planche.
    const style=d.createElement('style');
    style.textContent='.icon-button[data-demo="survol"] { background: var(--fond-survol); } .icon-button[data-demo="focus"] { outline: 2px solid var(--bordure-marque); outline-offset: 2px; }';
    d.head.append(style);
  });
  monter('pied','Pied renforcé','Pièce de publication composée de Button, du sélecteur et des sévérités',[
    exemple('Prêt',P.pied()),exemple('Bloqué',P.pied({etat:'bloque'})),exemple('Envoi en cours',P.pied({etat:'envoi'})),exemple('Publié',P.pied({etat:'publie'})),exemple('Sur ce poste',P.pied({local:true})),
  ],['La surface reprend fond-bloc. La bordure et l’ombre reprennent celles de Feuille. La destination est grisée pendant l’envoi.']);
  for(const [genre,titre] of [['liste','Liste'],['formulaire','Formulaire'],['gestion','Gestion']]) {
    const surface=R.el('div','pf-kit-surface');surface.append(R.el('p','kn-base','Le corps reste derrière le tiroir.'));
    const pied=P.pied();pied.append(P.tiroir(genre));surface.append(pied);
    monter(`tiroir-${genre}`,`Tiroir de destination · ${titre}`,'Pièce de destination composée du menu et des cartes de dépôt du lot E',[surface],['Le tiroir recouvre le corps. Sa hauteur est bornée à 460 px et à 62 % de la fenêtre. Son contenu défile.']);
  }
  monter('entree','Entrée des changements','Intertitre actuel et puces de Changement',[P.entree()],['La base comparée reste écrite. Le total est aligné à droite.']);
  monter('detail','Détail par collection','Changement, creerColonnes et creerLigneDeDiff sans case',[P.detail()],['Les quatre natures sont Modifiée, Renommée, Nouvelle et Retirée. Les lignes montrent les types Number et Color de la famille types-figma.','Les colonnes reprennent la carte Renommages dépliée d’Architect, extraite à 1360 px.']);
  monter('compte','Compte sur la carte','CarteCochable et compte du kit',[P.collection('primitives'),P.collection('theme'),P.collection('brands')],['Le compte précède le chevron. La carte décochée garde son compte de retraits.']);
  monter('champ','Champ','Champ du lot E, étiquette, saisie, aide et erreur',[
    exemple('Adresse',R.knChamp('repoUrl','https://github.com/exemple/design-system-v3',{etiquette:'Adresse du dépôt'})),
    exemple('Branche',R.knChamp('baseBranch','main')),
    exemple('Jeton et aide',R.knChamp('jeton','exemple-fictif',{type:'password',aide:'Collez le jeton fourni par votre développeur.'})),
    exemple('Erreur',R.knChamp('repoUrl','',{etiquette:'Adresse du dépôt',erreur:'Renseignez l’adresse du dépôt.'})),
  ]);
  const signes=R.el('div','kn-rangee');for(const nom of ['telecharger','depot','modifie'])signes.append(exemple(nom,R.knSigne(nom)));
  const types=R.el('div','kn-rangee');for(const nom of Object.keys(P.types))types.append(exemple(nom,P.signeType(nom)));
  monter('signes','Signes neufs et signes repris','SIGNES pour les trois signes neufs du lot E. Signe pour les quatre types Figma',[signes,types],['telecharger, depot et modifie restent des propositions de tracé. synchroniser, reglages, fermer et les quatre types existent dans le kit.']);
  const questions=[
    ['Q1. Quelle largeur par défaut et quelle largeur minimale ?', '520 px ou plus. Minimum actuel 400 px ou minimum 520 px.', 'Retenir 520 px par défaut et au minimum pour garder le diff sur deux colonnes. La taille actuelle par défaut est 400 × 600.'],
    ['Q2. Où ouvrir le détail des changements ?', 'En place. Dans la feuille.', 'Retenir la feuille. Elle garde le choix des collections en place. S1b montre les deux options.'],
    ['Q3. Où lire le point qui bloque le mode Tokens ?', 'Dans le tiroir du pied. Dans sa collection dépliée.', 'Retenir le pied et son bouton Voir. Le point reste accessible depuis l’action grisée. S2 montre les deux options.'],
    ['Q4. Comment nommer les colonnes ?', 'Publié et Dans Figma. Avant et Après.', 'Retenir Publié et Dans Figma pour nommer les deux sources comparées. Ces textes restent provisoires.'],
    ['Q5. Actualiser devient-il un bouton à icône dans les autres plugins ?', 'Décidée par le mainteneur (R-Actualiser).', 'Architect adopte le signe synchroniser dans le même bouton que son engrenage. Palettes n’a pas de bouton Actualiser. Son engrenage emploie déjà createSettingsButton.'],
    ['Q6. Sans dépôt, quel contenu ouvrir dans le tiroir ?', 'Le formulaire, 5 gestes. La liste, 6 gestes.', 'Ouvrir directement le formulaire. Le téléchargement reste accessible en 1 geste dans le pied.'],
    ['Q7. Jusqu’où le tiroir recouvre-t-il le corps ?', '460 px et 62 % de la hauteur. Une autre borne.', 'Borner à la plus petite de ces deux valeurs. Garder la barre et une partie du corps visibles. Le contenu du tiroir défile.'],
    ['Q8. L’export local devient-il une destination ?', 'Destination du pied. Interrupteur dans Réglages.', 'Garder la destination du pied. Conserver le dernier dépôt mémorisé et le choix propre à chaque destination dans le produit.'],
    ['Q9. Palettes adopte-t-il le pied et le tiroir ?', 'Dans P49. Dans une piste à part.', 'Étudier ce besoin dans une piste à part après P49. Les scénarios de ce lot portent sur Exporter.'],
    ['Q10. Quand intégrer les styles de P47 ?', 'Avec la piste choisie. Après la refonte.', 'Avec la piste choisie. Cette maquette reprend les seuls scénarios de tokens demandés.'],
    ['Q11. Le pied publié garde-t-il Publier grisé ?', 'Garder le bouton. Retirer le bouton.', 'Retirer le bouton du pied après publication. Le corps publié du mode Composant garde sa forme actuelle.'],
    ['Q12. Comment annoncer une collection décochée ?', 'Le compte. Le compte et la destination. Le détail.', 'Garder 44 variables retirées du dépôt dans le détail. Garder le détail des variables fermé tant que son coût de calcul n’est pas mesuré.'],
    ['Q13. Que montre une carte de dépôt repliée ?', 'Le nom. Le nom, la branche et la forge.', 'Afficher le nom, la branche et la forge pour distinguer les destinations. Le nom entier reste dans l’infobulle. Cette question reste ouverte.'],
  ];
  window.QUESTIONS_F=questions;
  for(const question of questions){const tr=R.el('tr');question.forEach(t=>tr.append(R.el('td','',t)));document.getElementById('table-questions').append(tr);}
  window.addEventListener('load',()=>{document.documentElement.dataset.maquette='prete';});
})();
