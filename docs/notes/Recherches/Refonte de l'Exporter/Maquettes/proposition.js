/* La revue part des DOM figés du lot E. Elle garde une seule forme par question tranchée ; collections-et-styles.js montre les options écartées. */
(() => {
  const R = window.REFONTE;
  const P = window.PROPOSITION = {};
  P.icon = (nom, libelle) => {
    const b = R.clone('tokens-collections', '.icon-button');
    b.type = 'button'; b.title = libelle; b.setAttribute('aria-label', libelle);
    const svg = R.knSigne(nom, 12); svg.removeAttribute('class');
    if(nom!=='reglages') svg.querySelectorAll('path').forEach(e => e.setAttribute('fill', 'none'));
    b.replaceChildren(svg); return b;
  };
  // Tracés repris de packages/kit/src/referentiel/signes.ts, sauf styles et degrade.
  P.traces = {
    'type-color': '<path d="M8 2s4.6 4.9 4.6 7.9a4.6 4.6 0 0 1-9.2 0C3.4 6.9 8 2 8 2z"/>',
    'type-number': '<path d="M6.2 2.5 5 13.5M11 2.5l-1.2 11M2.8 6h10.7M2.5 10h10.7"/>',
    'type-string': '<path d="M4.5 4.5C3.4 5.3 3 6.5 3 8v3h2.6V8H3M10 4.5C8.9 5.3 8.5 6.5 8.5 8v3h2.6V8H8.5"/>',
    'type-boolean': '<rect x="1.5" y="4.5" width="13" height="7" rx="3.5"/><circle cx="11" cy="8" r="1.8" fill="currentColor"/>',
    'text-style': '<text x="8" y="12" font-size="10.5" text-anchor="middle" font-weight="650">Aa</text>',
    'usage-effet': '<rect x="2.5" y="2.5" width="8.5" height="8.5" rx="1.5"/><path d="M13.5 5.5v7a1 1 0 0 1-1 1h-7"/>',
    variable: '<path d="M8 1.8 13.4 4.9v6.2L8 14.2 2.6 11.1V4.9z"/>',
    library: '<path d="M3 3.5A1.5 1.5 0 0 1 4.5 2h8.5v10H4.5A1.5 1.5 0 0 0 3 13.5zM3 13.5A1.5 1.5 0 0 0 4.5 15H13"/>',
    // styles et degrade sont proposés par la revue : quatre pastilles pour la famille, trois bandes dégradées dans un cadre.
    styles: '<circle cx="5" cy="5" r="2.3"/><circle cx="11" cy="5" r="2.3"/><circle cx="5" cy="11" r="2.3"/><circle cx="11" cy="11" r="2.3"/>',
    degrade: '<rect x="2.5" y="2.5" width="11" height="11" rx="1.5"/><rect x="4.6" y="4.6" width="2.4" height="6.8" fill="currentColor" stroke="none"/><rect x="7.6" y="4.6" width="2" height="6.8" fill="currentColor" stroke="none" opacity=".55"/><rect x="10.2" y="4.6" width="1.4" height="6.8" fill="currentColor" stroke="none" opacity=".25"/>',
  };
  P.libelles = {
    'type-color': 'color', 'type-number': 'number', 'type-string': 'string', 'type-boolean': 'boolean',
    'text-style': 'text style', 'usage-effet': 'effect style', variable: 'collection', library: 'library', styles: 'styles', degrade: 'dégradé',
  };
  P.signeType = id => {
    const e = R.el('span', 'signe');
    const svg = R.chevron(); svg.removeAttribute('class'); svg.innerHTML = P.traces[id];
    e.dataset.signe = id; e.title = P.libelles[id]; e.append(svg); return e;
  };
  P.valeurs = {
    primitives: [
      ['espacement/cran-4', 'number', 'modifiee', '16', '20'],
      ['espacement/cran-9', 'number', 'retiree', '36', '—'],
      ['rayon/moyen', 'number', 'nouvelle', '—', '6'],
    ],
    theme: [
      ['bordure/base', 'color', 'renommee', 'bordure/defaut', 'bordure/base'],
      ['espace/grand', 'number', 'modifiee', '24', '32'],
      ['focus/anneau', 'color', 'nouvelle', '—', 'bleu/500'],
      ['fond/page', 'color', 'modifiee', 'blanc', 'gris/50', 'Sombre'],
      ['texte/discret', 'color', 'modifiee', 'gris/500', 'ardoise/500'],
      ['texte/fort', 'color', 'modifiee', 'gris/900', 'noir'],
      ['fond/survol', 'color', 'nouvelle', '—', 'gris/100'],
    ],
    Textes: [['Corps / Normal', 'text-style', 'modifiee', '16 px', '18 px', '', 'taille']],
    Ombres: [['Menu', 'usage-effet', 'retiree', 'Ombre portée', '—']],
  };
  const modeleArchitect = new DOMParser().parseFromString(window.GALERIES.architect['a-appliquer-depliee'].corps, 'text/html');
  P.valeur = (texte, couleur) => {
    const e = R.el('span', 'pf-valeur');
    const couleurs = {blanc:'white',noir:'black','bleu/500':'royalblue','gris/50':'whitesmoke','gris/100':'gainsboro','gris/500':'gray','gris/900':'#171717','ardoise/500':'slategray'};
    if (couleur && couleurs[texte]) {
      const pastille = R.clone('tokens-changements-depliee', '.puce-couleur');
      pastille.style.background = couleurs[texte]; e.append(pastille);
    }
    e.append(document.createTextNode(texte)); return e;
  };
  P.fleche = () => {
    const fleche = R.el('span', 'fleche', '→'); fleche.setAttribute('aria-hidden', 'true'); return fleche;
  };
  P.filtres = (detail, nature) => {
    detail.querySelectorAll('.pf-variable,[data-retrait-collection]').forEach(ligne => {
      ligne.hidden = nature !== 'tout' && ligne.dataset.nature !== nature;
    });
    detail.querySelectorAll('.pf-groupe').forEach(groupe => {
      groupe.hidden = ![...groupe.querySelectorAll('.pf-variable,[data-retrait-collection]')].some(ligne => !ligne.hidden);
    });
    detail.querySelectorAll('[data-filtre]').forEach(bouton => {
      const actif = bouton.dataset.filtre === nature;
      bouton.classList.toggle('actif', actif); bouton.setAttribute('aria-pressed', String(actif));
    });
  };
  P.chemin = ([chemin,,nature,avant,apres]) => {
    const nom = R.el('span', 'ch');
    if (nature === 'renommee') {
      const anciens = avant.split('/'), nouveaux = apres.split('/');
      nouveaux.forEach((segment, i) => {
        if (i) nom.append(document.createTextNode('/'));
        if (segment === anciens[i]) nom.append(document.createTextNode(segment));
        else nom.append(R.el('span', 'seg-ancien', anciens[i]), document.createTextNode(' '), R.el('span', 'seg-nouveau', segment));
      });
    } else nom.append(R.el('span', nature === 'nouvelle' ? 'seg-nouveau' : nature === 'retiree' ? 'seg-ancien' : '', chemin));
    return nom;
  };
  P.vide = () => R.el('span', 'pf-vide', '—');
  // Une ligne par variable ou style : le nom, puis les deux colonnes du diff de Nomenclature d'Architect.
  P.ligne = (donnee) => {
    const [,type,nature,avant,apres,mode,champ] = donnee;
    const ligne = R.el('div', 'pf-variable pf-tableau'); ligne.dataset.nature = nature;
    const tete = R.el('div', 'pf-variable-tete'); tete.append(P.signeType(P.traces[type] ? type : `type-${type}`), P.chemin(donnee));
    if (mode) tete.append(R.el('span', 'chg-mode', mode));
    if (champ) tete.append(R.el('span', 'pf-champ', champ));
    const diff = modeleArchitect.querySelector('.diff').cloneNode(true); diff.className = 'diff sans-case';
    if (nature === 'renommee') diff.replaceChildren(R.el('span', 'pf-meme', 'Même valeur'));
    else {
      const gauche = R.el('span', 'chemin'), droite = R.el('span', 'chemin-apres');
      const valeur = (texte, marque) => { const v = P.valeur(texte, type === 'color'); v.classList.add(marque); return v; };
      gauche.append(nature === 'nouvelle' ? P.vide() : valeur(avant, 'seg-ancien'));
      droite.append(nature === 'retiree' ? P.vide() : valeur(apres, 'seg-nouveau'));
      diff.replaceChildren(gauche, droite);
    }
    ligne.append(tete, diff); return ligne;
  };
  P.groupe = (nom, lignes = P.valeurs[nom]) => {
    const groupe = R.el('section', 'pf-groupe'); groupe.dataset.groupe = nom;
    const titre = R.clone('tokens-collections', '.intertitre');
    R.texte(titre, 'h2', nom); titre.prepend(P.signeType(P.sortes[nom] || 'variable'));
    titre.append(R.el('span', 'nombre', String(lignes ? lignes.length : 44))); groupe.append(titre);
    if (lignes) groupe.append(...lignes.map(P.ligne));
    return groupe;
  };
  P.colonnes = () => {
    const legende = R.el('div', 'pf-tableau-legende');
    const colonnes = modeleArchitect.querySelector('.colonnes-tete').cloneNode(true);
    colonnes.className = 'colonnes-tete sans-case'; colonnes.replaceChildren(R.el('span','','Publié'), R.el('span','','Après la publication'));
    legende.append(R.el('span', 'meta', 'Nom'), colonnes); return legende;
  };
  P.detail = (filtre = 'tout') => {
    const d = R.el('div', 'pf-detail'); const liste = R.el('div', 'pf-liste');
    const brands = P.groupe('brands', null);
    const retrait = R.el('p', 'kn-base pf-retrait', '44 variables retirées du dépôt'); retrait.dataset.retraitCollection = ''; retrait.dataset.nature = 'retiree';
    brands.append(retrait);
    liste.append(P.groupe('primitives'), P.groupe('theme'), brands, P.groupe('Textes'), P.groupe('Ombres'));
    const filtres = R.knFiltres(); const comptes = {tout:'56',modifiee:'6',nouvelle:'3',renommee:'1',retiree:'46'};
    filtres.querySelectorAll('[data-filtre]').forEach(bouton => { R.texte(bouton, '.nombre', comptes[bouton.dataset.filtre]); bouton.setAttribute('aria-label', bouton.textContent.trim().replace(/\s+/g,' ')); });
    d.append(filtres, P.colonnes(), liste); P.filtres(d, filtre); return d;
  };
  // L'entrée des changements : la bande actuelle du mode Tokens, qui ouvre la feuille au lieu de se déplier.
  P.entree = () => {
    const bloc = R.el('section','pf-changements');
    const bande = R.clone('tokens-changements-replie', '.bande-element');
    R.texte(bande, '.nombre', '56'); bande.removeAttribute('title'); bande.removeAttribute('aria-expanded');
    bande.setAttribute('aria-haspopup', 'dialog'); bande.setAttribute('aria-label', 'Changements depuis la dernière publication, 56');
    bande.querySelector('.chevron-svg').classList.add('suivant'); bande.dataset.detail = '';
    bloc.append(bande); return bloc;
  };
  P.pastille = () => { const badge=R.clone('tokens-constat-collection','.pastille-compte'); badge.textContent='1'; badge.title='1 point bloquant'; return badge; };
  P.constat = ({phrase, consequence, lignes, geste}) => {
    const c = R.clone('tokens-points-bloquants', '.carte-constat');
    R.texte(c, '.carte-constat-phrase', phrase); R.texte(c, '.carte-constat-consequence', consequence);
    const encart = c.querySelector('.carte-constat-encart'), modele = encart.firstElementChild;
    encart.replaceChildren(...lignes.map(texte => { const l = modele.cloneNode(true); l.textContent = texte; return l; }));
    R.texte(c, '.carte-constat-geste > span:last-child', geste); return c;
  };
  // Le signe d'une carte se place avant son nom, dans la tête qui la déplie.
  P.signer = (carte, signe) => { if (signe) carte.querySelector('.tete-bouton').prepend(P.signeType(signe)); return carte; };
  // Un compte nul ne s'affiche pas : la carte n'a rien à annoncer.
  P.compte = (nombre, retraits = false, singulier = false) => {
    if (!nombre) return null; const compte = R.knCompte(nombre, retraits);
    if (singulier && nombre === 1) compte.lastChild.textContent = ' changement'; return compte;
  };
  P.collection = (nom, {bloque=false,ouverte=nom==='theme',constat=false,signe='variable',decochee=nom==='brands'}={}) => {
    const ouvert=ouverte&&!decochee; const carte=R.carteOrigine(nom,ouvert); const droite=carte.querySelector('.droite');
    if(decochee && nom!=='brands') { carte.classList.add('ecartee'); const c=carte.querySelector('input'); c.checked=false; c.removeAttribute('checked'); }
    const compte=P.compte(decochee?(nom==='theme'?42:44):(nom==='primitives'?3:7),decochee); if(compte) droite.prepend(compte);
    if(bloque) droite.prepend(P.pastille());
    let corps=carte.querySelector('.noms-corps');
    if(!corps) {corps=R.el('div','noms-corps'); carte.append(corps);}
    if(constat) corps.prepend(R.clone('tokens-points-bloquants','.carte-constat'));
    corps.hidden=!ouvert; carte.querySelector('.tete-bouton').setAttribute('aria-expanded',String(ouvert));
    return P.signer(carte, signe);
  };
  P.library = (signe = 'library') => P.signer(R.carteOrigine('Fondations inventées'), signe);
  P.sortes = { Textes: 'text-style', Ombres: 'usage-effet', Dégradés: 'degrade' };
  P.dependances = { Textes: 'primitives, theme', Ombres: 'primitives', Dégradés: 'primitives' };
  P.carteStyle = (nom, {signe=P.sortes[nom], theme='', dependances=false}={}) => {
    const donnees = {
      Textes: { nombre:24, changements:1, dossiers:[['Bureau',8],['Tablette',8],['Mobile',8]], styles:['Titre / Grand','Titre / Moyen','Titre / Petit','Corps / Normal','Corps / Fort','Légende / Normal','Bouton / Normal','Note / Normal'] },
      Ombres: { nombre:3, changements:1, dossiers:[['Sans dossier',3]], styles:['Carte','Menu','Dialogue'] },
      Dégradés: { nombre:1, changements:0, dossiers:[['Sans dossier',1]], styles:['Aube'] },
    }[nom];
    const carte = R.carteOrigine('theme', true); carte.removeAttribute('data-collection'); carte.dataset.style = nom;
    R.texte(carte, '.nom', nom); R.texte(carte, '.meta', `${donnees.nombre} ${donnees.nombre === 1 ? 'style' : 'styles'}`);
    const choix = carte.querySelector('.tete > input'); choix.checked = true; choix.setAttribute('checked',''); choix.setAttribute('aria-label',`Publier les styles ${nom}`);
    const compte = P.compte(donnees.changements, false, true); if (compte) carte.querySelector('.droite').prepend(compte);
    const pile = carte.querySelector('.pile');
    if (dependances) pile.append(R.el('span', 'meta', `Utilise ${P.dependances[nom]}`));
    if (theme === 'sans-perte' && nom === 'Textes') pile.append(R.el('span', 'meta', 'Reçoit les valeurs de theme, non publiée'));
    const corps = carte.querySelector('.noms-corps'), modele = corps.querySelector('.rang').cloneNode(true);
    corps.replaceChildren(R.el('p','sous','Dossiers'));
    for (const [dossier, nombre] of donnees.dossiers) {
      const ligne = modele.cloneNode(true), caseDossier = ligne.querySelector('input');
      caseDossier.checked = true; caseDossier.setAttribute('checked',''); caseDossier.setAttribute('aria-label',`${nom}, ${dossier}`);
      ligne.querySelector('span').replaceChildren(document.createTextNode(dossier), R.el('span','compte',String(nombre)));
      ligne.title = nom === 'Textes' ? donnees.styles.map(style => `${dossier} / ${style}`).join('\n') : donnees.styles.join(', ');
      corps.append(ligne);
    }
    const bloque = theme === 'bloque' && nom === 'Textes';
    if (bloque) {
      carte.querySelector('.droite').prepend(P.pastille());
      corps.prepend(P.constat({
        phrase: '2 styles de texte changent entre Clair et Sombre.',
        consequence: 'Sans theme, le fichier publié ne garde qu’une des deux valeurs.',
        lignes: ['Bureau / Titre / Grand', 'Bureau / Corps / Normal'],
        geste: 'Cochez theme, ou décochez ces deux styles.',
      }));
    }
    corps.hidden = !(nom === 'Textes' && (!theme || bloque)); carte.querySelector('.tete-bouton').setAttribute('aria-expanded',String(!corps.hidden));
    return P.signer(carte, signe);
  };
  P.titre = (texte, signe = '') => {
    const t = R.clone('tokens-collections','.intertitre'); R.texte(t,'h2',texte);
    if (signe) t.prepend(P.signeType(signe)); return t;
  };
  /* structure : B deux groupes (retenue), A trois sections sœurs, C deux vues, D dépendances visibles.
     langage : I3 un signe par sorte (retenu), I0 aucun signe, I1 signe de groupe, I2 signe commun par famille, I4 I3 et signe de groupe. */
  P.liste = ({structure='B',langage='I3',theme='',blocage=''}={}) => {
    const surCarte = ['I2','I3','I4'].includes(langage), surTitre = ['I1','I4'].includes(langage), commun = langage === 'I2';
    const collections = ['primitives','theme','brands'].map(nom => P.collection(nom, {
      bloque: blocage==='collection' && nom==='primitives',
      ouverte: (nom==='theme' && !theme) || (nom==='primitives' && blocage==='collection'),
      constat: blocage==='collection' && nom==='primitives',
      decochee: nom==='brands' || (nom==='theme' && !!theme),
      signe: surCarte ? 'variable' : '',
    }));
    const library = P.library(surCarte ? (commun ? 'variable' : 'library') : '');
    const styles = Object.keys(P.sortes).map(nom => P.carteStyle(nom, {signe: surCarte ? (commun ? 'styles' : P.sortes[nom]) : '', theme, dependances: structure==='D'}));
    const titre = (texte, signe) => P.titre(texte, surTitre ? signe : '');
    const bloc = (...enfants) => { const l = R.el('div','tokens-collections'); l.append(...enfants); return l; };
    if (structure === 'A') return [bloc(titre('Collections','variable'), ...collections, titre('Styles','styles'), ...styles, titre('Libraries','library'), library)];
    if (structure === 'C') {
      const onglets = R.clone('configuration-onglet-general', '.onglets'); onglets.setAttribute('aria-label', 'Variables ou styles');
      const vues = [['variables','Variables',bloc(...collections, library)],['styles','Styles',bloc(...styles)]];
      [...onglets.children].forEach((onglet, i) => {
        const [id, libelle, panneau] = vues[i];
        onglet.id = `onglet-${id}`; onglet.textContent = libelle; onglet.setAttribute('aria-controls', `vue-${id}`);
        onglet.setAttribute('aria-selected', String(!i)); onglet.tabIndex = i ? -1 : 0;
        panneau.id = `vue-${id}`; panneau.setAttribute('role','tabpanel'); panneau.setAttribute('aria-labelledby', onglet.id); panneau.hidden = !!i;
      });
      return [onglets, ...vues.map(v => v[2])];
    }
    return [bloc(titre('Variables','variable'), ...collections, library, titre('Styles','styles'), ...styles)];
  };
  P.pied = ({etat='pret',local=false,desactive=false,composant=false,variables=85}={}) => {
    const pied=R.knPied({deux:true,etat,panneau:desactive}); pied.classList.add('pf-pied');
    const destination=pied.querySelector('.kn-selecteur'); destination.removeAttribute('data-selecteur'); destination.dataset.destinationF='';
    destination.setAttribute('aria-haspopup','dialog'); pied.querySelector('.kn-menu').remove();
    if(local) { destination.querySelector('.kn-signe').replaceWith(R.knSigne('telecharger')); R.texte(destination,'.kn-destination-nom','Sur ce poste'); destination.querySelector('.kn-branche').remove(); destination.title='Sur ce poste'; destination.setAttribute('aria-label','Destination, Sur ce poste'); destination.dataset.sansDepot=''; }
    const statut=pied.querySelector('.kn-pied-etat');
    // L'état bloqué et l'état publié reprennent la ligne fixe à fond de sévérité de Palettes.
    if(etat==='bloque') {
      const b=R.el('button','pf-etat-ton'); b.type='button'; b.dataset.ton='danger'; b.dataset.voirBlocage=''; b.title='Montrer le point à corriger';
      b.append(R.severite(true), R.el('span','','1 point à corriger')); statut.replaceWith(b);
    }
    if(etat==='publie') { const e=R.el('span','pf-etat-ton'); e.dataset.ton='tenu'; e.append(R.severite(false), R.el('span','','Publié')); statut.replaceWith(e); }
    if(composant && etat==='pret') R.texte(pied,'.kn-pied-etat','Button / Primary');
    if(!composant && etat==='pret') R.texte(pied,'.kn-pied-etat',`${variables} variables · 28 styles`);
    if(local) R.texte(pied,'.btn-primary span','Télécharger');
    return pied;
  };
  P.tiroir = (genre='liste',vide=false) => {
    const tiroir=R.el('section','pf-tiroir'); tiroir.setAttribute('role','dialog'); tiroir.setAttribute('aria-label',genre==='liste'?'Destination':genre==='formulaire'?'Ajouter un dépôt':'Gérer les dépôts');
    const tete=R.clone('tokens-collections','.intertitre'); R.texte(tete,'h2',tiroir.getAttribute('aria-label'));
    const fermer=P.icon('fermer','Fermer'); fermer.dataset.fermerF=''; tete.append(fermer);
    const corps=R.el('div','pf-tiroir-corps');
    if(genre==='liste') {
      const menu=R.knDestination({ouverte:true}).querySelector('.kn-menu'); menu.removeAttribute('role');
      menu.querySelectorAll('[data-destination]').forEach(option => {
        option.removeAttribute('role');
        if (!['Ajouter un dépôt', 'Gérer les dépôts'].includes(option.dataset.destination)) {
          option.classList.add('pf-option-destination'); option.setAttribute('aria-pressed', String(option.getAttribute('aria-checked') === 'true'));
        }
        option.removeAttribute('aria-checked');
      }); corps.append(menu);
    } else if(genre==='formulaire') {
      const f=R.formulaire(true); f.querySelector('.carte-depot-entete').remove();
      if(vide) f.querySelectorAll('input').forEach(e=>{if(e.name!=='baseBranch'){e.value='';e.setAttribute('value','');}});
      f.querySelector('[data-fermer-panneau]').removeAttribute('data-fermer-panneau');
      f.querySelector('.btn-secondary').dataset.annulerF=''; f.querySelector('.btn-primary').dataset.enregistrerF=''; corps.append(f);
    } else {
      const panneau=R.panneauB('depots').querySelector('.kn-panneau'); panneau.querySelector('.intertitre').remove();
      panneau.querySelectorAll('[data-panneau]').forEach(e=>{e.removeAttribute('data-panneau');e.dataset.ajouterF='';}); corps.append(panneau);
    }
    tiroir.append(tete,corps); return tiroir;
  };
  P.feuille = (filtre = 'tout') => {
    const voile=R.el('div','feuille-voile'); const feuille=R.el('section','feuille');
    feuille.setAttribute('role','dialog'); feuille.setAttribute('aria-modal','true'); feuille.setAttribute('aria-labelledby','titre-feuille');
    const tete=R.el('header','feuille-entete'); const titre=R.el('h2','feuille-titre','Changements depuis la dernière publication'); titre.id='titre-feuille';
    const retour=R.el('button','feuille-retour'); retour.type='button'; retour.setAttribute('aria-label','Retour'); retour.hidden=true;
    const fermer=R.el('button','feuille-fermer','×'); fermer.type='button'; fermer.setAttribute('aria-label','Fermer'); fermer.dataset.fermerFeuille='';
    tete.append(retour,titre,fermer); const corps=R.el('div','feuille-corps'); corps.append(P.detail(filtre));
    const pied=R.el('footer','feuille-pied'); pied.append(R.el('p','',`Comparé à la dernière publication dans ${R.donnees.depot}, branche main.`));
    feuille.append(tete,corps,pied); voile.append(feuille); return voile;
  };
  P.reglages = () => {
    const panneau=R.panneauB('reglages').querySelector('.kn-panneau');
    const fermer=P.icon('fermer','Fermer'); fermer.dataset.fermerReglages=''; panneau.querySelector('.kn-icone').replaceWith(fermer); return panneau;
  };
  P.ecran = ({scenario='S1',detail='',filtre='tout',blocage='',tiroir='',reglages=false,structure='B',langage='I3',theme=''}={}) => {
    const composant=scenario==='S3'; const bloque=scenario==='S2'||composant||theme==='bloque'; const local=scenario==='S5'||scenario==='S6';
    const doc=composant?R.composant('0','S3'):R.tokens('0',scenario); const app=doc.getElementById('app');
    const barre=doc.querySelector('.barre-lecture'); const refresh=P.icon('synchroniser','Actualiser'); refresh.dataset.actualiserF='';
    const settings=P.icon('reglages','Réglages'); settings.dataset.reglagesF=''; barre.replaceChildren(refresh,settings);
    if(!composant) doc.querySelector('.vue-tokens').replaceChildren(P.entree(), ...P.liste({structure,langage,theme,blocage}));
    const pied=P.pied({etat:bloque?'bloque':'pret',local,desactive:reglages,composant,variables:theme?43:85}); doc.querySelector('.pied-publication').replaceWith(pied);
    if(tiroir) {pied.append(P.tiroir(tiroir));pied.querySelector('[data-destination-f]').setAttribute('aria-expanded','true');}
    if(detail==='feuille') {app.append(P.feuille(filtre));app.querySelector('[data-detail]').setAttribute('aria-expanded','true');}
    if(reglages) doc.querySelector('.travail').replaceChildren(P.reglages());
    return {doc,marques:[]};
  };
  P.feuilles = ['galerie/refonte-exporter.css','kit-neuf.css','maquette-pistes.css','proposition-revue.css'];
  P.monter = (parent,id,titre,resultat,notes=[],actuel=false) => {
    const figure=R.el('figure',actuel?'pf-actuel':'pf-propose'); figure.append(R.el('h3','',titre));
    const cadre=R.el('iframe'); cadre.id=id; cadre.title=titre; cadre.style.width=actuel?'380px':'520px'; figure.append(cadre);
    const legende=R.el('figcaption'); const liste=R.el('ul');
    for(const [n,texte] of resultat.marques) {const li=R.el('li','',`${n}. ${texte}`);li.dataset.legende=n;liste.append(li);}
    if(resultat.marques.length) legende.append(liste); notes.forEach(n=>legende.append(R.el('p','',n))); figure.append(legende); parent.append(figure);
    cadre.addEventListener('load',()=>{
      const d=cadre.contentDocument;
      const resize=()=>{cadre.style.height=`${Math.ceil(d.getElementById('app').getBoundingClientRect().height+8)}px`;};
      let ouvreur=null; let travailSauve=null; let actionAvantReglages=false;
      const fermerTiroir=()=>{d.querySelector('.pf-tiroir')?.remove();const b=d.querySelector('[data-destination-f]');b?.setAttribute('aria-expanded','false');ouvreur?.focus();};
      const ouvrirTiroir=(genre,vide=false)=>{
        d.querySelector('.pf-tiroir')?.remove();d.querySelector('.pf-pied').append(d.importNode(P.tiroir(genre,vide),true));
        const destination=d.querySelector('[data-destination-f]');destination.setAttribute('aria-expanded','true');
        if(genre==='liste')d.querySelectorAll('.pf-tiroir [data-destination]').forEach(b=>{
          const nom=b.dataset.destination;if(['Ajouter un dépôt','Gérer les dépôts'].includes(nom))return;
          const actif=(nom==='Télécharger sur ce poste'?'Sur ce poste':nom)===destination.querySelector('.kn-destination-nom').textContent;
          b.setAttribute('aria-pressed',String(actif));b.querySelector('.ico')?.remove();if(actif)b.append(R.severite(false));
        });
        d.querySelector('.pf-tiroir .icon-button').focus();
      };
      const fermerFeuille=()=>{d.querySelector('.feuille-voile')?.remove();d.querySelector('.travail').inert=false;d.querySelector('.pf-pied').inert=false;d.querySelector('.header').inert=false;const bouton=d.querySelector('[data-detail]');bouton?.setAttribute('aria-expanded','false');(ouvreur||bouton)?.focus();};
      const focusFeuille=()=>{d.querySelector('.travail').inert=true;d.querySelector('.pf-pied').inert=true;d.querySelector('.header').inert=true;d.querySelector('.feuille-fermer').focus();};
      if(d.querySelector('.feuille-voile')) focusFeuille();
      d.addEventListener('click',e=>{
        const t=e.target;
        const detail=t.closest('[data-detail]');
        if(detail) {
          ouvreur=detail;
          d.getElementById('app').append(d.importNode(P.feuille(),true));detail.setAttribute('aria-expanded','true');focusFeuille();
        }
        const destination=t.closest('[data-destination-f]');
        if(destination) {ouvreur=destination;if(d.querySelector('.pf-tiroir')) fermerTiroir();else ouvrirTiroir(destination.hasAttribute('data-sans-depot')?'formulaire':'liste',destination.hasAttribute('data-sans-depot'));}
        if(t.closest('[data-voir-blocage]')) {
          // L'étiquette du pied ouvre la carte qui porte le constat et la fait défiler jusqu'à lui.
          const constat=d.querySelector('.travail .carte-constat');const corps=constat?.closest('.noms-corps');
          if(corps){corps.hidden=false;corps.closest('.carte').querySelector('.tete-bouton').setAttribute('aria-expanded','true');}
          constat?.scrollIntoView({block:'nearest'});
        }
        if(t.closest('[data-fermer-f],[data-annuler-f]')) fermerTiroir();
        if(t.closest('[data-fermer-feuille]')) fermerFeuille();
        if(t.closest('[data-ajouter-f]')) ouvrirTiroir('formulaire',true);
        const option=t.closest('[data-destination]');
        if(option) {
          const nom=option.dataset.destination;
          if(nom==='Ajouter un dépôt') ouvrirTiroir('formulaire',true);
          else if(nom==='Gérer les dépôts') ouvrirTiroir('gestion');
          else {
            const local=nom==='Télécharger sur ce poste'; const b=d.querySelector('[data-destination-f]');
            b.replaceChildren(R.knSigne(local?'telecharger':'depot'),R.el('span','kn-destination-nom',local?'Sur ce poste':nom));
            if(!local)b.append(R.el('span','kn-branche',nom===R.donnees.gitlab?R.donnees.brancheGitlab:'main'));
            b.append(R.chevron());b.title=local?'Sur ce poste':nom;b.setAttribute('aria-label',`Destination, ${b.title}`);
            R.texte(d.querySelector('.pf-pied'),'.btn-primary span',local?'Télécharger':'Publier');fermerTiroir();
          }
        }
        if(t.closest('[data-enregistrer-f]')) {
          const f=d.querySelector('.pf-tiroir');const adresse=f.querySelector('[name="repoUrl"]');const jeton=f.querySelector('[name="jeton"]');
          f.querySelectorAll('.field-error').forEach(e=>e.remove());
          if(!adresse.value||!jeton.value) {const input=!adresse.value?adresse:jeton;input.setAttribute('aria-invalid','true');input.closest('label').append(R.el('span','field-error',!adresse.value?'Renseignez l’adresse du dépôt.':'Renseignez le jeton du dépôt.'));input.focus();}
          else {const b=d.querySelector('[data-destination-f]');b.removeAttribute('data-sans-depot');b.replaceChildren(R.knSigne('depot'),R.el('span','kn-destination-nom',R.donnees.depot),R.el('span','kn-branche','main'),R.chevron());b.title=R.donnees.depot;b.setAttribute('aria-label',`Destination, ${R.donnees.depot}`);R.texte(d.querySelector('.pf-pied'),'.btn-primary span','Publier');fermerTiroir();}
        }
        const reglages=t.closest('[data-reglages-f]');
        if(reglages) {ouvreur=reglages;fermerTiroir();const travail=d.querySelector('.travail');travailSauve=travail.cloneNode(true);actionAvantReglages=d.querySelector('.pf-pied .btn-primary').disabled;travail.replaceChildren(d.importNode(P.reglages(),true));d.querySelector('[data-destination-f]').disabled=true;d.querySelector('.pf-pied .btn-primary').disabled=true;}
        if(t.closest('[data-fermer-reglages]')) {if(travailSauve)d.querySelector('.travail').replaceWith(travailSauve);else d.querySelector('.travail').replaceWith(d.importNode(P.ecran().doc.querySelector('.travail'),true));d.querySelector('[data-destination-f]').disabled=false;d.querySelector('.pf-pied .btn-primary').disabled=actionAvantReglages;ouvreur?.focus();}
        const tete=t.closest('.tete-bouton');if(tete){const corps=tete.closest('.carte').querySelector('.noms-corps');if(corps){corps.hidden=!corps.hidden;tete.setAttribute('aria-expanded',String(!corps.hidden));}}
        const filtre=t.closest('[data-filtre]');if(filtre){const conteneur=filtre.closest('.pf-detail');if(conteneur)P.filtres(conteneur,filtre.dataset.filtre);}
        const onglet=t.closest('[role="tab"]');
        if(onglet){onglet.parentElement.querySelectorAll('[role="tab"]').forEach(o=>{const choisi=o===onglet;o.setAttribute('aria-selected',String(choisi));o.tabIndex=choisi?0:-1;d.getElementById(o.getAttribute('aria-controls')).hidden=!choisi;});}
        if(t.closest('.pf-pied .btn-primary'))e.preventDefault();resize();
      });
      d.addEventListener('keydown',e=>{
        if(e.key==='Escape'){if(d.querySelector('.feuille-voile'))fermerFeuille();else fermerTiroir();}
        if(e.key==='Tab'&&d.querySelector('.feuille-voile')){const boutons=[...d.querySelector('.feuille').querySelectorAll('button,input,a[href]')].filter(e=>!e.hidden&&!e.disabled);const i=boutons.indexOf(d.activeElement);if((e.shiftKey&&i===0)||(!e.shiftKey&&i===boutons.length-1)){e.preventDefault();boutons[e.shiftKey?boutons.length-1:0].focus();}}
      });
      new ResizeObserver(resize).observe(d.getElementById('app'));resize();cadre.dataset.pret='oui';
    });
    const css=P.feuilles.map(p=>`<link rel="stylesheet" href="${new URL(p,location.href).href}">`).join('');
    cadre.srcdoc=`<!doctype html><html lang="fr" class="instantane ${actuel?'pf-aujourdhui':'proposition'} ${id.startsWith('kit-')?'pf-planche':''}"><head><meta charset="utf-8">${css}</head><body>${resultat.doc.body.innerHTML}</body></html>`;
    return cadre;
  };
  P.rang=(id,titre,phrase,actuel=true)=>{const colonnes=R.rang(id,titre,phrase);colonnes.classList.add(actuel?'pf-comparaison':'pf-trois');return colonnes;};
  P.marquer=(r,selecteur,n,texte)=>{R.marquer(r,selecteur,n,texte);return r;};
  P.commun=(r)=>{P.marquer(r,'.barre-lecture','1','Actualiser et Réglages prennent le bouton à icône du socle.');P.marquer(r,'.pf-pied','2','Le pied réunit la destination, l’état et l’action.');return r;};
  P.actuel=(s)=>({doc:s==='S6'?R.configuration('0'):s==='S3'?R.composant('0','S3'):R.tokens('0',s),marques:[]});
  let rang=P.rang('S1','Publier des tokens modifiés','Le choix des collections et des styles reste séparé des changements.');
  P.monter(rang,'S1-actuel','Aujourd’hui',P.actuel('S1'),['Les données reprennent celles du lot E.'],true);
  let r=P.commun(P.ecran());
  P.marquer(r,'.pf-changements','3','La bande des changements ouvre la feuille. Son chevron pointe à droite.');
  P.marquer(r,'.tokens-collections > .intertitre','4','Deux groupes, Variables puis Styles, sans case de groupe.');
    P.monter(rang,'S1-proposition','Proposition',r,['La bande garde la forme d’aujourd’hui. À 520 px, son titre tient sur une ligne.','Deux groupes, Variables puis Styles. Chaque carte porte le signe gris de sa sorte. La comparaison suit S1b.']);
  rang=P.rang('S1b','Lire le détail des changements','La feuille garde sa hauteur et sa tête quel que soit le filtre. Les colonnes reprennent Nomenclature d’Architect.',false);
  for (const [filtre, titre] of [['tout','Tout'],['nouvelle','Nouvelles'],['retiree','Retirées']]) {
    r=P.ecran({detail:'feuille',filtre});
    if(filtre==='tout'){P.marquer(r,'.pf-tableau-legende','1','Les colonnes Publié et Après la publication restent fixes sous les filtres.');P.marquer(r,'[data-nature="renommee"]','2','Un renommage colore le segment qui change dans le nom.');}
    P.monter(rang,`S1b-${filtre}`,`Filtre ${titre}`,r,filtre==='tout'?['Rouge barré pour ce qui part, vert pour ce qui arrive. Aucune ligne ne prend de fond.','Le pied de la feuille dit à quoi la liste est comparée.']:[]);
  }
  rang=P.rang('S2','Une collection bloque','Le constat se lit dans la collection concernée.');
  P.monter(rang,'S2-actuel','Aujourd’hui',P.actuel('S2'),['État tokens-points-bloquants.'],true);
  r=P.commun(P.ecran({scenario:'S2',blocage:'collection'}));P.marquer(r,'[data-collection="primitives"]','3','Le constat se lit dans primitives, dépliée.');P.marquer(r,'.pf-etat-ton','4','L’étiquette du pied montre le constat au clic.');
  P.monter(rang,'S2-collection','Proposition',r,['L’étiquette reprend la ligne fixe de Palettes en ton danger, dans la police de l’interface.']);
  rang=P.rang('S3','Le mode Composant','Le corps du mode Composant ne change pas. L’écran publié S4 suit la même règle.');
  P.monter(rang,'S3-actuel','Aujourd’hui',P.actuel('S3'),['Le lot E compose les deux points À vérifier depuis les constats actuels.'],true);
  P.monter(rang,'S3-proposition','Proposition',P.commun(P.ecran({scenario:'S3'})),['Le corps est identique à Aujourd’hui. La barre et le pied changent.']);
  rang=P.rang('S5','Premier usage, aucun dépôt','Le pied reprend la disposition de S1.');
  P.monter(rang,'S5-actuel','Aujourd’hui',P.actuel('S5'),['État export-sans-depot avec les collections communes.'],true);
  P.monter(rang,'S5-proposition','Proposition',P.commun(P.ecran({scenario:'S5'})),['5 gestes jusqu’au premier dépôt. Ouvrez la destination, renseignez l’adresse, collez le jeton, enregistrez, puis publiez.','1 geste pour télécharger.']);
  rang=P.rang('S6','Ajouter le premier dépôt','Le tiroir contient le formulaire. Le corps Tokens garde sa place.');
  P.monter(rang,'S6-actuel','Aujourd’hui',P.actuel('S6'),['Configuration, onglet Dépôts.'],true);
  r=P.commun(P.ecran({scenario:'S6',tiroir:'formulaire'}));P.marquer(r,'.pf-tiroir','3','Le formulaire occupe le tiroir sans second cadre. Annuler ferme le tiroir.');
  P.monter(rang,'S6-proposition','Proposition',r,['Enregistrer simule une connexion réussie avec ces données inventées.']);
  rang=P.rang('S7','Destination et réglages','Les dépôts se gèrent depuis le pied. L’engrenage ouvre les réglages généraux.',false);
  for(const [genre,titre] of [['liste','Choisir la destination'],['gestion','Gérer les dépôts'],['reglages','Réglages']]) {
    r=P.commun(P.ecran(genre==='reglages'?{reglages:true}:{tiroir:genre}));
    P.marquer(r,genre==='reglages'?'.kn-panneau':'.pf-tiroir','3',genre==='reglages'?'Réglages garde Gérer les tokens et la version du schéma, sans onglets.':'Le tiroir garde son titre et sa fermeture quand son contenu change.');
    P.monter(rang,`S7-${genre}`,titre,r,genre==='liste'?['Chaque destination a un contour. La destination active prend le fond de sélection, la bordure bleue et la coche.','Ajouter un dépôt et Gérer les dépôts restent des actions sans contour.']:[]);
  }
})();
