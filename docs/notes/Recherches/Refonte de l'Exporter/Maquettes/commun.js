/* Les instantanés gardent les formes du plugin. Les fonctions kn portent les seules pièces proposées au kit. */
(() => {
  const galerie = window.GALERIES.exporter;
  const R = window.REFONTE = {};
  const cache = new Map();
  R.donnees = {
    depot: 'design-system-v3', branche: 'main',
    gitlab: 'equipe-web/outils/tokens', brancheGitlab: 'design/refonte-des-couleurs',
    contrat: 'src/components/Button/Button.contract.json',
    filtres: [['tout', 'Tout', 54], ['modifiee', 'Modifiées', 5], ['renommee', 'Renommées', 1], ['nouvelle', 'Nouvelles', 3], ['retiree', 'Retirées', 45]],
  };
  R.lire = (etat) => {
    if (!cache.has(etat)) cache.set(etat, new DOMParser().parseFromString(galerie[etat].corps, 'text/html'));
    return cache.get(etat).cloneNode(true);
  };
  R.clone = (etat, selecteur) => {
    const element = R.lire(etat).querySelector(selecteur);
    if (!element) throw new Error(`${etat} ne contient pas ${selecteur}`);
    return element.cloneNode(true);
  };
  R.el = (balise, classe = '', contenu = '') => {
    const e = document.createElement(balise); e.className = classe; e.textContent = contenu; return e;
  };
  R.texte = (cible, selecteur, valeur) => { const e = cible.querySelector(selecteur); if (e) e.textContent = valeur; };
  R.knBouton = (libelle, variante = 'texte') => {
    const b = R.clone('tokens-collections', '.pied-publication > .btn');
    b.className = `btn btn-${variante}`; b.replaceChildren(R.el('span', '', libelle)); b.disabled = false; return b;
  };
  const traces = {
    telecharger: '<path d="M8 2v8M4.8 6.8 8 10l3.2-3.2M2.5 10v3.5h11V10"/>',
    depot: '<rect x="2.5" y="2" width="11" height="12" rx="1.2"/><path d="M5 2v12M8 5.2 6.5 6.7 8 8.2M10.5 5.2 12 6.7l-1.5 1.5"/>',
    modifie: '<path d="m4 10.5 6.5-6.5 2 2L6 12.5l-3 .5zM9.5 5l2 2"/>',
  };
  const existants = {
    synchroniser: '<path d="M13.5 6.5A5.5 5.5 0 0 0 3.2 5M2.5 2.5v2.7h2.7M2.5 9.5A5.5 5.5 0 0 0 12.8 11M13.5 13.5v-2.7h-2.7"/>',
    ajouter: '<path d="M8 3v10M3 8h10"/>', retirer: '<path d="M3 8h10"/>',
    fermer: '<path d="M4.8 4.8l6.4 6.4M11.2 4.8l-6.4 6.4"/>',
  };
  R.knSigne = (nom, taille = 16) => {
    if (nom === 'reglages') {
      const svg = R.clone('tokens-collections', '.icon-button svg');
      svg.setAttribute('width', taille); svg.setAttribute('height', taille); return svg;
    }
    const svg = R.clone('tokens-collections', '.chevron-svg');
    svg.classList.remove('chevron-svg'); svg.classList.add('kn-signe', `kn-signe-${taille}`);
    svg.setAttribute('width', taille); svg.setAttribute('height', taille);
    const trace = traces[nom] || existants[nom];
    if (!trace) throw new Error(`Signe inconnu ${nom}`);
    svg.innerHTML = trace; svg.dataset.signe = nom; return svg;
  };
  R.knIcone = (nom, libelle, etat = '') => {
    const b = R.knBouton('', 'texte'); b.classList.add('kn-icone');
    if (etat) b.classList.add(`kn-${etat}`);
    b.setAttribute('aria-label', libelle); b.title = libelle;
    b.replaceChildren(R.knSigne(nom)); b.disabled = etat === 'desactive'; return b;
  };
  R.severite = (bloquant = true) => R.clone(bloquant ? 'composant-c-refus' : 'composant-b-pret', bloquant ? '.ico.ton-bloquant' : '.ico.ton-tenu');
  R.chevron = () => R.clone('tokens-collections', '.chevron-svg');
  R.knChamp = (nom, valeur = '', { aide = '', erreur = '', desactive = false, type = 'text', etiquette = '' } = {}) => {
    const source = R.lire('depots-nouveau-erreurs').querySelector(`input[name="${nom}"]`).closest('label').cloneNode(true);
    source.classList.add('kn-champ'); source.querySelectorAll('.field-error,.field-help').forEach(e => e.remove());
    const input = source.querySelector('input'); input.value = valeur; input.setAttribute('value', valeur);
    input.disabled = desactive; input.type = type; input.setAttribute('aria-invalid', String(Boolean(erreur)));
    if (etiquette) R.texte(source, '.field-label', etiquette);
    const id = `champ-${++R.identifiant}`; input.id = id;
    if (aide) { const p = R.el('p', 'field-help', aide); p.id = `${id}-aide`; source.append(p); input.setAttribute('aria-describedby', p.id); }
    if (erreur) { const p = R.el('span', 'field-error', erreur); p.id = `${id}-erreur`; source.append(p); input.setAttribute('aria-describedby', p.id); }
    return source;
  };
  R.identifiant = 0;
  R.knResume = () => {
    const carte = R.clone('composant-c-refus', '.carte-composant'); carte.classList.add('kn-resume');
    carte.querySelector('.cc-chiffres').remove();
    carte.append(R.el('p', 'kn-comptes', '24 variants · 12 tokens · 1 pièce interne'));
    return carte;
  };
  R.knBande = (libelle, nombre, ouverte = false) => {
    const b = R.clone('tokens-changements-depliee', '.bande-element');
    R.texte(b, '.titre', libelle); R.texte(b, '.nombre', nombre);
    b.setAttribute('aria-label', `${libelle}, ${nombre}`); b.removeAttribute('title');
    b.setAttribute('aria-expanded', String(ouverte)); return b;
  };
  R.knControles = () => {
    const bloc = R.el('section', 'kn-controles');
    const b = R.knBande('2 contrôles tenus', '');
    b.setAttribute('aria-label', '2 contrôles tenus'); b.dataset.toggle = '';
    const contenu = R.el('div', 'ouvert'); contenu.hidden = true;
    R.lire('composant-c-refus').querySelectorAll('.controles .tenue').forEach(e => contenu.append(e.cloneNode(true)));
    bloc.append(b, contenu); return bloc;
  };
  R.knFiltres = () => {
    const f = R.clone('tokens-changements-depliee', '.sommaire-elements');
    [...f.children].forEach((b, i) => {
      const [nature, nom, nombre] = R.donnees.filtres[i];
      b.dataset.filtre = nature; b.setAttribute('aria-label', `${nom}, ${nombre}`); R.texte(b, '.nombre', nombre);
    }); return f;
  };
  R.lignes = (collection, nouveau = true) => {
    const source = R.lire('tokens-changements-depliee');
    const rangees = [...source.querySelectorAll('.chg-rang')];
    const lignes = collection === 'primitives' ? rangees.slice(0, 3) : rangees.slice(3, 8);
    lignes.forEach(e => e.querySelectorAll('.chg-mode').forEach(m => m.remove()));
    if (nouveau) lignes.filter(e => e.dataset.nature === 'modifiee').forEach(e => e.querySelector('.chg-signe').replaceChildren(R.knSigne('modifie', 14)));
    if (collection === 'theme') {
      for (const [chemin, nature] of [['texte/fort', 'modifiee'], ['fond/survol', 'nouvelle']]) {
        const e = (nature === 'nouvelle' ? rangees[5] : rangees[6]).cloneNode(true);
        e.dataset.nature = nature;
        const [groupe, nom] = chemin.split('/');
        e.querySelector('.ch').replaceChildren(R.el('span', 'ch-groupe', `${groupe}/`), R.el('span', 'ch-variable', nom));
        e.querySelector('.chg-val').replaceChildren(R.el('span', '', nature === 'nouvelle' ? 'gris/100' : 'gris/950 → ardoise/950'));
        if (nouveau && nature === 'modifiee') e.querySelector('.chg-signe').replaceChildren(R.knSigne('modifie', 14));
        lignes.push(e);
      }
    }
    return lignes;
  };
  R.knRevue = (collection) => {
    const bloc = R.el('div', 'kn-revue'); const lignes = R.lignes(collection);
    bloc.append(...lignes.slice(0, 5));
    if (lignes.length > 5) {
      const b = R.knBouton(`Voir les ${lignes.length - 5} autres`); b.dataset.autres = '';
      const autres = R.el('div', 'kn-revue'); autres.hidden = true; autres.append(...lignes.slice(5));
      b.setAttribute('aria-expanded', 'false'); bloc.append(b, autres);
    }
    return bloc;
  };
  R.carteOrigine = (nom, ouverte = false) => {
    const doc = R.lire(ouverte && nom === 'theme' ? 'tokens-collection-depliee' : 'tokens-library-decochee');
    const c = [...doc.querySelectorAll('.tokens-collections .carte')].find(e => e.querySelector('.nom')?.firstChild.textContent.trim() === nom);
    if (!c) throw new Error(`Collection absente ${nom}`);
    c.dataset.collection = nom;
    if (nom === 'brands') {
      c.classList.add('ecartee'); c.querySelector('input').checked = false; c.querySelector('input').removeAttribute('checked');
      R.texte(c, '.meta', '44 variables · Clair, Sombre');
    }
    if (ouverte && nom === 'theme') {
      const corps = c.querySelector('.noms-corps');
      [...corps.children].slice(6).forEach(e => e.remove());
    }
    return c;
  };
  R.knCompte = (nombre, retraits = false, bouton = false) => {
    const e = bouton ? R.knBouton('') : R.el('span');
    e.classList.add('kn-compte'); if (bouton) e.classList.add('kn-revue-bouton');
    if (retraits) e.classList.add('kn-retraits');
    const modele = R.clone('tokens-changements-depliee', '.puce-element .nombre'); modele.textContent = nombre;
    e.replaceChildren(modele, document.createTextNode(retraits ? ' retirées du dépôt' : ' changements'));
    return e;
  };
  R.knCollection = (nom, { ouverte = false, bloquante = false, pisteC = false } = {}) => {
    const carte = R.carteOrigine(nom, ouverte); carte.classList.add('kn-collection');
    const nombre = nom === 'primitives' ? 3 : nom === 'theme' ? 7 : 44;
    const pile = carte.querySelector('.pile');
    const nomEl = carte.querySelector('.nom'); const titre = R.el('span', 'kn-nom-compte');
    nomEl.replaceWith(titre); titre.append(nomEl);
    const compte = R.knCompte(nombre, nom === 'brands', pisteC);
    if (pisteC) {
      carte.querySelector('.tete-bouton').after(compte);
      compte.setAttribute('aria-label', `Revoir les ${nombre} changements de ${nom}`);
      compte.setAttribute('aria-expanded', String(ouverte)); compte.dataset.revueCollection = nom;
    } else titre.append(compte);
    if (nom === 'brands' && !pisteC) R.texte(carte, '.meta', '44 variables · décochée');
    if (bloquante) {
      const badge = R.clone('tokens-constat-collection', '.pastille-compte'); badge.textContent = '1';
      badge.title = '1 point bloquant'; carte.querySelector('.droite').prepend(badge);
    }
    if (nom !== 'brands') {
      let corps = carte.querySelector('.noms-corps');
      if (!corps) { corps = R.el('div', 'noms-corps'); carte.append(corps); }
      if (bloquante && !pisteC) corps.append(R.clone('tokens-points-bloquants', '.carte-constat'));
      const revue = R.knRevue(nom); revue.dataset.revueDe = nom;
      revue.hidden = !ouverte; corps.append(revue);
      corps.hidden = !ouverte;
      carte.querySelector('.tete-bouton').setAttribute('aria-expanded', String(ouverte));
    }
    return carte;
  };
  R.knDestination = ({ ouverte = false, desactive = false, long = false, aucun = false } = {}) => {
    const bloc = R.el('div', 'kn-destination');
    const menu = R.el('div', 'kn-menu'); menu.hidden = !ouverte; menu.setAttribute('role', 'menu'); menu.setAttribute('aria-label', 'Destination');
    const option = (nom, signe, sous, actif = false) => {
      const b = R.knBouton('', 'texte'); b.classList.add('kn-option');
      const texte = R.el('span', 'kn-option-texte'); texte.append(R.el('span', '', nom));
      if (sous) texte.append(R.el('small', '', sous));
      b.replaceChildren(R.knSigne(signe), texte); b.title = nom;
      b.setAttribute('role', sous ? 'menuitemradio' : 'menuitem');
      if (sous) { b.setAttribute('aria-checked', String(actif)); if (actif) b.append(R.severite(false)); }
      b.dataset.destination = nom; return b;
    };
    menu.append(option(R.donnees.depot, 'depot', 'main · GitHub', !long), option(R.donnees.gitlab, 'depot', `${R.donnees.brancheGitlab} · GitLab`, long), R.el('hr'), option('Télécharger sur ce poste', 'telecharger'), R.el('hr'), option('Ajouter un dépôt', 'ajouter'), option('Gérer les dépôts', 'depot'));
    const b = R.knBouton('', 'secondary'); b.classList.add('kn-selecteur'); b.disabled = desactive;
    const nom = aucun ? 'Aucun dépôt' : long ? R.donnees.gitlab : R.donnees.depot;
    const branche = long ? R.donnees.brancheGitlab : R.donnees.branche;
    b.replaceChildren(R.knSigne('depot'), R.el('span', 'kn-destination-nom', nom));
    if (!aucun) b.append(R.el('span', 'kn-branche', branche));
    b.append(R.chevron()); b.title = `${nom}${aucun ? '' : ` · ${branche}`}`;
    b.setAttribute('aria-label', `Destination, ${b.title}`); b.setAttribute('aria-haspopup', 'menu'); b.setAttribute('aria-expanded', String(ouverte)); b.dataset.selecteur = '';
    bloc.append(menu, b); return bloc;
  };
  R.knPied = ({ deux = false, etat = 'pret', aucun = false, pisteC = false, ouverte = false, panneau = false, long = false } = {}) => {
    if (!deux) {
      const p = R.clone(etat === 'bloque' ? 'tokens-points-bloquants' : etat === 'publie' ? 'composant-s1' : 'tokens-collections', '.pied-publication');
      p.classList.add('kn-pied-une'); p.querySelector('.pub-repli')?.remove();
      R.texte(p, '.pub-quoi', etat === 'bloque' ? '1 point à corriger' : etat === 'publie' ? 'Publié' : '85 variables · 2 collections');
      const depot = p.querySelector('.pub-depot'); depot.removeAttribute('data-fichier');
      depot.textContent = aucun ? 'Aucun dépôt enregistré' : 'design-system-v3 connecté';
      if (pisteC) { depot.className = 'pub-depot btn btn-texte'; depot.textContent = aucun ? 'Ajouter un dépôt' : R.donnees.depot; depot.dataset.ouvrirDepots = ''; depot.title = 'Ouvrir l’onglet Dépôts'; }
      else depot.title = 'Ouvrir la configuration';
      R.texte(p, '.btn-primary span', aucun ? 'Télécharger' : 'Publier');
      p.querySelector('.btn-primary').disabled = etat !== 'pret';
      return p;
    }
    const p = R.el('section', 'kn-pied');
    const ligne = R.el('div', 'kn-pied-ligne');
    if (aucun && !panneau) {
      ligne.append(R.el('span', 'kn-sans-depot', 'Aucun dépôt'));
      const ajouter = R.knBouton('Ajouter un dépôt'); ajouter.prepend(R.knSigne('ajouter', 14)); ajouter.dataset.panneau = 'nouveau'; ligne.append(ajouter);
    } else ligne.append(R.knDestination({ ouverte, desactive: panneau || etat === 'envoi', aucun, long }));
    const action = R.el('div', 'kn-pied-ligne');
    const statut = R.el('span', 'kn-pied-etat');
    if (etat === 'bloque' || etat === 'publie') statut.append(R.severite(etat === 'bloque'));
    statut.append(document.createTextNode(panneau && aucun ? 'Le dépôt n’est pas encore enregistré.' : etat === 'bloque' ? '1 point à corriger' : etat === 'publie' ? 'Publié' : etat === 'envoi' ? 'Publication en cours…' : '85 variables · 2 collections'));
    action.append(statut);
    if (etat !== 'publie') { const b = R.knBouton(aucun && !panneau ? 'Télécharger' : 'Publier', 'primary'); b.disabled = panneau || etat !== 'pret'; action.append(b); }
    p.append(ligne, action); return p;
  };
  R.barre = (doc, piste, composant = false) => {
    const barre = R.clone('tokens-collections', '.header');
    [...barre.querySelectorAll('.bascule-choix')].forEach((b, i) => b.setAttribute('aria-pressed', String(composant ? i === 1 : i === 0)));
    if (piste === 'B') {
      const actualiser = R.knIcone('synchroniser', 'Actualiser');
      const reglages = R.knIcone('reglages', 'Réglages'); reglages.dataset.panneau = 'reglages';
      barre.querySelector('.barre-lecture').replaceChildren(actualiser, reglages);
    } else if (piste !== '0') {
      barre.querySelector('.bouton-discret').replaceWith(R.knBouton('Actualiser'));
    }
    doc.querySelector('.header').replaceWith(barre); return barre;
  };
  R.bandeActuelle = () => {
    const bloc = R.clone('tokens-changements-depliee', '.chg-section');
    const bande = bloc.querySelector('.bande-element');
    R.texte(bande, '.nombre', '54'); bande.setAttribute('aria-label', 'Changements depuis la dernière publication, 54');
    bande.setAttribute('title', 'Comparé à la dernière publication'); bande.setAttribute('aria-expanded', 'false'); bande.dataset.toggle = '';
    const liste = bloc.querySelector('.chg-liste'); liste.hidden = true; liste.replaceChildren(R.knFiltres());
    for (const nom of ['primitives', 'theme']) liste.append(R.el('div', 'chg-collection', `${nom} · ${nom === 'theme' ? 7 : 3}`), ...R.lignes(nom, false));
    const retraits = R.clone('tokens-changements-depliee', '.chg-retire:last-child'); liste.append(retraits);
    return bloc;
  };
  R.tokens = (piste, scenario) => {
    const doc = R.lire('tokens-library-decochee'); R.barre(doc, piste);
    const vue = doc.querySelector('.vue-tokens'); vue.replaceChildren();
    const bloque = scenario === 'S2';
    if (bloque && (piste === '0' || piste === 'C')) { const alertes = R.el('div', 'tokens-alertes'); alertes.append(R.clone('tokens-points-bloquants', '.carte-constat')); vue.append(alertes); }
    const liste = R.el('div', 'tokens-collections');
    if (piste === 'A' || piste === 'B') {
      const tete = R.el('div', 'kn-selection'); tete.append(R.el('p', 'kn-base', 'Comparé à la dernière publication'), R.knFiltres()); vue.append(tete);
    } else vue.append(R.bandeActuelle());
    liste.append(R.clone('tokens-collections', '.intertitre'));
    for (const nom of ['primitives', 'theme', 'brands']) {
      const ouverte = nom === 'theme' || (bloque && nom === 'primitives' && (piste === 'A' || piste === 'B'));
      let c;
      if (piste === '0' || (piste === 'C' && nom === 'brands')) c = R.carteOrigine(nom, ouverte);
      else c = R.knCollection(nom, { ouverte, bloquante: bloque && nom === 'primitives', pisteC: piste === 'C' });
      liste.append(c);
    }
    const intertitre = R.clone('tokens-collections', '.intertitre'); R.texte(intertitre, 'h2', 'Libraries');
    liste.append(intertitre, R.carteOrigine('Fondations inventées'));
    vue.append(liste);
    doc.querySelector('.pied-publication').replaceWith(R.knPied({ deux: piste === 'B', etat: bloque ? 'bloque' : 'pret', aucun: scenario === 'S5', pisteC: piste === 'C' }));
    return doc;
  };
  R.avertissements = () => {
    const bloc = R.el('section', 'kn-controles'); const b = R.knBande('À vérifier', '2', true); b.dataset.toggle = '';
    const contenu = R.el('div', 'ouvert');
    const source = R.clone('composant-c-consigne', '.alerte.ton-verifier');
    const usage = source.cloneNode(true); R.texte(usage, '.alerte-titre', 'Button / Primary n’a pas de règle d’usage.');
    R.texte(usage, '.alerte-corps > p:last-child', 'Ajoutez sa règle d’usage dans Figma, puis actualisez dans le plugin.');
    const fusion = source.cloneNode(true); R.texte(fusion, '.alerte-titre', 'Les variables ne sont pas encore fusionnées dans le dépôt.');
    R.texte(fusion, '.alerte-corps > p:last-child', 'Demandez à un développeur de fusionner la demande des variables avant celle du composant.');
    contenu.append(usage, fusion); bloc.append(b, contenu); return bloc;
  };
  R.composant = (piste, scenario) => {
    const publie = scenario === 'S4'; const doc = R.lire(publie ? 'composant-s1' : 'composant-c-refus'); R.barre(doc, piste, true);
    const resultat = doc.querySelector('.resultat-composant');
    if (piste === 'B' || piste === 'C') resultat.querySelector('.carte-composant').replaceWith(R.knResume());
    if (!publie) {
      const controles = resultat.querySelector('.controles');
      const bloquant = controles.querySelector('.alerte.ton-bloquant').cloneNode(true);
      R.texte(bloquant, '.alerte-titre', 'Le composant utilise 2 variables absentes du dépôt.');
      R.texte(bloquant, '.alerte-corps > p:last-of-type', 'Publiez les nouvelles variables dans le mode Tokens. Remplacez les autres dans Figma par les variables actuelles.');
      if (piste === 'B') { resultat.querySelector(':scope > .alerte').remove(); controles.replaceWith(bloquant, R.avertissements(), R.knControles()); }
      else if (piste === 'C') controles.replaceWith(bloquant, R.avertissements(), R.knControles());
      else {
        controles.querySelector('.alerte.ton-bloquant').replaceWith(bloquant); resultat.append(R.avertissements());
      }
    } else {
      const alerte = resultat.querySelector('.alerte');
      R.texte(alerte, '.alerte-titre', 'Pull request ouverte.');
      const original = alerte.querySelector('.alerte-actions .btn');
      if (original) {
        const lien = R.el('a', original.className); lien.href = 'https://github.com/exemple/design-system-v3/pull/42';
        lien.target = '_blank'; lien.rel = 'noopener noreferrer';
        lien.append(R.el('span', '', 'Ouvrir la pull request'), original.querySelector('svg').cloneNode(true)); original.replaceWith(lien);
      }
    }
    doc.querySelector('.compte-rendu')?.remove();
    doc.querySelector('.pied-publication').replaceWith(R.knPied({ deux: piste === 'B', etat: publie ? 'publie' : 'bloque', pisteC: piste === 'C' }));
    return doc;
  };
  R.formulaire = (neuf = false) => {
    const carte = R.clone('depots-nouveau-erreurs', '.carte-depot');
    carte.querySelectorAll('.field-error').forEach(e => e.remove());
    const valeurs = { repoUrl: 'https://github.com/exemple/design-system-v3', baseBranch: 'main', jeton: 'exemple-fictif' };
    for (const [nom, valeur] of Object.entries(valeurs)) {
      const input = carte.querySelector(`[name="${nom}"]`);
      if (neuf) input.closest('label').replaceWith(R.knChamp(nom, valeur, {
        type: nom === 'jeton' ? 'password' : 'text',
        etiquette: nom === 'repoUrl' && neuf !== 'migration' ? 'Adresse du dépôt' : '',
        aide: nom === 'jeton' ? 'Collez le jeton fourni par votre développeur.' : '',
      }));
      else { input.value = valeur; input.setAttribute('value', valeur); }
    }
    R.texte(carte, '.field-help', 'Collez le jeton fourni par votre développeur.');
    const actions = carte.querySelector('.carte-depot-actions');
    if (neuf && neuf !== 'migration') { const annuler = R.knBouton('Annuler', 'secondary'); annuler.dataset.fermerPanneau = ''; actions.replaceChildren(annuler, R.knBouton('Enregistrer', 'primary')); }
    return carte;
  };
  R.configuration = (piste) => {
    if (piste === 'B') return R.panneauB('nouveau');
    const doc = R.lire('depots-nouveau-erreurs');
    doc.querySelector('.carte-depot').replaceWith(R.formulaire(piste === 'C' || piste === 'A' ? 'migration' : false));
    R.texte(doc, '.subtitle', 'Ajoutez le dépôt fourni par votre développeur.');
    return doc;
  };
  R.configurationVue = (onglet = 'depots', aucun = false) => {
    const doc = R.lire(onglet === 'general' ? 'configuration-onglet-general' : aucun ? 'depots-aucun' : 'depots-trois-deux-forges');
    doc.getElementById('app').dataset.configAucun = String(aucun);
    if (onglet === 'depots') {
      R.texte(doc, '.subtitle', 'Gérez les dépôts fournis par votre développeur.');
      const cartes = [...doc.querySelectorAll('.carte-depot')];
      cartes.slice(2).forEach(c => c.remove());
      cartes.slice(0, 2).forEach((c, i) => { R.texte(c, '.carte-depot-nom', i ? R.donnees.gitlab : R.donnees.depot); });
      const ajouter = doc.querySelector('#panneau-depots > .btn'); if (ajouter) ajouter.dataset.ajouterConfiguration = '';
    } else R.texte(doc, '#gerer-tokens-aide', 'Affiche le mode Tokens.');
    return doc;
  };
  R.panneauB = (genre) => {
    const doc = R.tokens('B', 'S1');
    const travail = doc.querySelector('.travail'); const panneau = R.el('section', 'kn-panneau');
    const titre = R.clone('tokens-collections', '.intertitre');
    R.texte(titre, 'h2', genre === 'reglages' ? 'Réglages' : genre === 'nouveau' ? 'Nouveau dépôt' : 'Dépôts');
    if (genre !== 'nouveau') { const fermer = R.knIcone('fermer', 'Fermer'); fermer.dataset.fermerPanneau = ''; titre.append(fermer); }
    panneau.append(titre);
    if (genre === 'nouveau') { const f = R.formulaire(true); f.querySelector('.carte-depot-entete').remove(); panneau.append(f); }
    else if (genre === 'reglages') {
      const reglages = R.clone('configuration-onglet-general', '#panneau-general');
      reglages.removeAttribute('role'); reglages.removeAttribute('aria-labelledby'); reglages.removeAttribute('tabindex');
      reglages.querySelector('#export-local').closest('.reglage').remove();
      R.texte(reglages, '.field-label', 'Gérer les tokens');
      R.texte(reglages, '.field-help', 'Affiche le mode Tokens.'); panneau.append(reglages);
    } else {
      const cartes = [...R.lire('depots-trois-deux-forges').querySelectorAll('.carte-depot')].slice(0, 2);
      cartes.forEach((carte, i) => {
        const nom = i ? R.donnees.gitlab : R.donnees.depot;
        R.texte(carte, '.carte-depot-nom', nom); carte.querySelector('.carte-depot-nom').title = nom;
        carte.append(R.el('p', 'kn-panneau-meta', `${i ? R.donnees.brancheGitlab : 'main'} · ${i ? 'GitLab' : 'GitHub'}`));
        panneau.append(carte);
      });
      const ajouter = R.knBouton('Ajouter un dépôt', 'secondary'); ajouter.prepend(R.knSigne('ajouter', 14)); ajouter.dataset.panneau = 'nouveau'; panneau.append(ajouter);
    }
    travail.replaceChildren(panneau);
    doc.querySelector('.kn-pied').replaceWith(R.knPied({ deux: true, panneau: true, aucun: genre === 'nouveau' }));
    return doc;
  };
  R.marquer = (resultat, cible, numero, legende) => {
    const element = typeof cible === 'string' ? resultat.doc.querySelector(cible) : cible;
    if (!element) throw new Error(`Marque ${numero} sans cible ${cible}`);
    element.classList.add('revue-marque'); element.dataset.marque = numero;
    if (!resultat.marques.some(([n]) => n === numero)) resultat.marques.push([numero, legende]);
  };
  R.base = (piste, scenario) => ({ doc: scenario === 'S6' ? R.configuration(piste) : scenario === 'S3' || scenario === 'S4' ? R.composant(piste, scenario) : R.tokens(piste, scenario), marques: [] });
  R.origines = {
    S1: 'tokens-library-decochee, tokens-collection-depliee et tokens-changements-depliee',
    S2: 'tokens-points-bloquants, tokens-constat-collection et les formes de S1',
    S3: 'composant-c-refus, composant-c-consigne et regle-usage-absente',
    S4: 'composant-s1', S5: 'export-sans-depot et les formes de S1', S6: 'depots-nouveau-erreurs',
  };
  R.scenarios = [
    ['S1', 'Publier des tokens modifiés', 'Comparez la place du choix et de ses conséquences (G3) et la hiérarchie du mode Tokens.'],
    ['S2', 'Une collection bloque', 'Comparez la place du bloquant et le nombre de ses rappels (G4).'],
    ['S3', 'Analyser un composant qui bloque', 'Comparez ce qui précède le verdict (G5) et la place des contrôles tenus.'],
    ['S4', 'Le composant est publié', 'Comptez les endroits qui disent le résultat (G4).'],
    ['S5', 'Premier usage, aucun dépôt', 'Comparez le chemin vers le premier dépôt (G2).'],
    ['S6', 'Ajouter le premier dépôt', 'Comparez la place de la saisie et le retour à la publication.'],
  ];
  R.rang = (id, titre, phrase, propre = false) => {
    const section = R.el('section', 'scenario'); section.id = id;
    section.append(R.el('h2', '', `${id}. ${titre}`), R.el('p', '', phrase));
    const colonnes = R.el('div', `colonnes${propre ? ' propres-b' : ''}`); section.append(colonnes);
    document.getElementById('scenarios').append(section); return colonnes;
  };
  R.monter = (parent, id, titre, resultat, origine, notes = []) => {
    const figure = R.el('figure'); figure.append(R.el('h3', '', titre));
    const cadre = R.el('iframe'); cadre.id = id; cadre.title = titre; figure.append(cadre);
    const legende = R.el('figcaption'); const liste = R.el('ul');
    for (const [numero, texte] of resultat.marques) { const li = R.el('li', '', `${numero}. ${texte}`); li.dataset.legende = numero; liste.append(li); }
    legende.append(liste, R.el('p', 'origine', `Galerie d’origine. ${origine}.`));
    for (const note of notes) legende.append(R.el('p', '', note));
    figure.append(legende); parent.append(figure);
    const ressources = ['galerie/refonte-exporter.css', 'kit-neuf.css', 'maquette-pistes.css'].map(p => `<link rel="stylesheet" href="${new URL(p, location.href).href}">`).join('');
    cadre.addEventListener('load', () => {
      const d = cadre.contentDocument;
      const historique = [];
      const afficher = (nouveau, garder = true) => {
        if (garder) historique.push(d.getElementById('app').cloneNode(true));
        d.getElementById('app').replaceWith(d.importNode(nouveau.getElementById('app'), true));
      };
      const resize = () => { const app = d.getElementById('app') || d.body; cadre.style.height = `${Math.ceil(app.getBoundingClientRect().height + 4)}px`; };
      d.addEventListener('click', e => {
        const t = e.target;
        const b = t.closest('[data-toggle]');
        if (b) { const corps = b.nextElementSibling; corps.hidden = !corps.hidden; b.setAttribute('aria-expanded', String(!corps.hidden)); }
        const autres = t.closest('[data-autres]');
        if (autres) { const corps = autres.nextElementSibling; corps.hidden = !corps.hidden; autres.setAttribute('aria-expanded', String(!corps.hidden)); autres.querySelector('span').textContent = corps.hidden ? 'Voir les 2 autres' : 'Replier les changements'; }
        const tete = t.closest('.tete-bouton');
        if (tete) { const corps = tete.closest('.carte').querySelector('.noms-corps'); if (corps) { corps.hidden = !corps.hidden; tete.setAttribute('aria-expanded', String(!corps.hidden)); corps.querySelectorAll('[data-revue-de]').forEach(r => { r.hidden = corps.hidden; }); } }
        const revue = t.closest('[data-revue-collection]');
        if (revue) { const carte = revue.closest('.carte'); const corps = carte.querySelector('.noms-corps'); const contenu = carte.querySelector('[data-revue-de]'); if (contenu) { const ouvrir = corps.hidden || contenu.hidden; corps.hidden = false; contenu.hidden = !ouvrir; revue.setAttribute('aria-expanded', String(ouvrir)); } }
        const selecteur = t.closest('[data-selecteur]');
        if (selecteur) { const menu = selecteur.previousElementSibling; menu.hidden = !menu.hidden; selecteur.setAttribute('aria-expanded', String(!menu.hidden)); }
        const filtre = t.closest('[data-filtre]');
        if (filtre) {
          const nature = filtre.dataset.filtre;
          filtre.parentElement.querySelectorAll('button').forEach(b => { b.classList.toggle('actif', b === filtre); b.setAttribute('aria-pressed', String(b === filtre)); });
          d.querySelectorAll('.chg-rang[data-nature]').forEach(r => r.hidden = nature !== 'tout' && r.dataset.nature !== nature);
        }
        const panneau = t.closest('[data-panneau]'); const destination = t.closest('[data-destination]');
        const ferme = t.closest('[data-fermer-panneau]');
        const depot = t.closest('[data-ouvrir-depots]');
        const configuration = t.closest('.header .icon-button');
        const retour = t.closest('.header-back-button');
        const onglet = t.closest('[role="tab"]');
        const ajouterConfiguration = t.closest('[data-ajouter-configuration]');
        const genre = panneau?.dataset.panneau || (destination?.dataset.destination === 'Ajouter un dépôt' ? 'nouveau' : destination?.dataset.destination === 'Gérer les dépôts' ? 'depots' : null);
        if (depot || configuration) afficher(R.configurationVue(depot ? 'depots' : 'general', Boolean(depot?.textContent.includes('Ajouter'))));
        else if (onglet) afficher(R.configurationVue(onglet.id === 'onglet-general' ? 'general' : 'depots', d.getElementById('app').dataset.configAucun === 'true'), false);
        else if (ajouterConfiguration) afficher(R.configuration(cadre.id.endsWith('-C') ? 'C' : cadre.id.endsWith('-A') ? 'A' : '0'));
        else if (retour || ferme) {
          const precedent = historique.pop();
          if (precedent) d.getElementById('app').replaceWith(precedent);
          else afficher(R.tokens(cadre.id.endsWith('-C') ? 'C' : 'B', 'S1'), false);
        } else if (genre) {
          afficher(R.panneauB(genre));
        } else if (destination) {
          const nom = destination.dataset.destination; const menu = destination.closest('.kn-menu');
          const bouton = menu.nextElementSibling;
          const branche = nom === R.donnees.gitlab ? R.donnees.brancheGitlab : nom === R.donnees.depot ? 'main' : '';
          R.texte(bouton, '.kn-destination-nom', nom); bouton.title = `${nom}${branche ? ` · ${branche}` : ''}`;
          bouton.setAttribute('aria-label', `Destination, ${bouton.title}`);
          R.texte(bouton, '.kn-branche', branche);
          menu.querySelectorAll('[role="menuitemradio"]').forEach(b => {
            const actif = b.dataset.destination === nom;
            b.setAttribute('aria-checked', String(actif)); b.querySelector('.ico')?.remove(); if (actif) b.append(R.severite(false));
          });
          const action = bouton.closest('.kn-pied')?.querySelector('.kn-pied-ligne:last-child > .btn-primary');
          if (action) R.texte(action, 'span', nom === 'Télécharger sur ce poste' ? 'Télécharger' : 'Publier');
          menu.hidden = true; bouton.setAttribute('aria-expanded', 'false'); bouton.focus();
        }
        if (t.closest('input[type="checkbox"],.pied-publication > .btn-primary,.kn-pied-ligne > .btn-primary,.carte-depot-actions > .btn-primary')) e.preventDefault();
        resize();
      });
      d.addEventListener('keydown', e => { if (e.key === 'Escape') { d.querySelectorAll('.kn-menu').forEach(m => { m.hidden = true; m.nextElementSibling.setAttribute('aria-expanded', 'false'); m.nextElementSibling.focus(); }); resize(); } });
      new ResizeObserver(resize).observe(d.getElementById('app') || d.body);
      requestAnimationFrame(resize); cadre.dataset.pret = 'oui';
    });
    cadre.srcdoc = `<!doctype html><html lang="fr" class="${galerie['tokens-collections'].classe} instantane"><head><meta charset="utf-8">${ressources}</head><body>${resultat.doc.body.innerHTML}</body></html>`;
    return cadre;
  };
})();
