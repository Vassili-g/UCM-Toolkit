/* La comparaison des structures et des langages visuels du mode Tokens. La structure B et le langage I3 sont retenus dans toute la proposition. */
(() => {
  const P = window.PROPOSITION;
  let precedent = document.getElementById('S1b');
  const rang = (id, titre, phrase) => {
    const colonnes = P.rang(id, titre, phrase, false); const section = colonnes.parentElement;
    precedent.after(section); precedent = section; return colonnes;
  };
  const monter = (colonnes, id, titre, resultat, gain, perte, raison) => P.monter(colonnes, id, titre, resultat, [`Gain. ${gain}`, `Perte. ${perte}`, raison]);
  let colonnes = rang('CS1', 'Collections et styles, la structure', 'Dans Figma, variables et styles sont deux systèmes. Le fichier publié range les styles à côté des variables, et chaque style cite des variables.');
  monter(colonnes, 'CS1-B', 'B · Deux groupes, retenue', P.ecran({structure:'B'}),
    'Variables puis Styles, comme les deux systèmes de Figma. La library rejoint les collections, car elle fournit aussi des variables. Le pied compte les deux groupes.',
    'Le mot Collections disparaît des intertitres. Le signe de chaque carte le remplace.',
    'Retenue. Deux intertitres suffisent, et l’ordre suit la dépendance : les variables, puis les styles qui les citent.');
  monter(colonnes, 'CS1-A', 'A · Trois sections sœurs, écartée', P.ecran({structure:'A'}),
    'L’ordre de P47 garde trois titres connus.',
    'Styles sépare deux sources de variables. La library paraît une troisième sorte d’objet.',
    'Écartée. Le designer lit trois sortes là où Figma en montre deux.');
  monter(colonnes, 'CS1-C', 'C · Deux vues, écartée', P.ecran({structure:'C'}),
    'Chaque vue est courte.',
    'Un onglet cache les styles derrière un geste. Le pied compte pourtant les deux. Une collection décochée change des styles qu’on ne voit pas.',
    'Écartée. Le choix d’une collection et ses effets sur les styles doivent se lire sur un même écran.');
  monter(colonnes, 'CS1-D', 'D · Dépendances visibles, écartée', P.ecran({structure:'D'}),
    'Chaque carte de style dit les collections qu’elle utilise.',
    'La ligne se répète sur chaque carte. Elle ne compte que si une collection est décochée.',
    'Écartée. La rangée suivante montre la dépendance seulement quand elle change quelque chose.');
  colonnes = rang('CS2', 'Collections et styles, une collection décochée', 'theme est décochée. La carte Textes dit ce que deviennent ses styles, seulement quand ils en dépendent.');
  monter(colonnes, 'CS2-sans-perte', 'Sans perte, retenue', P.ecran({theme:'sans-perte'}),
    'Une ligne grise dans la tête de Textes dit que les styles reçoivent les valeurs de theme.',
    'La ligne reste discrète. Le designer peut la manquer.',
    'Retenue. Rien n’est perdu, donc rien ne demande un geste.');
  monter(colonnes, 'CS2-bloque', 'Deux styles bloquent, retenue', P.ecran({theme:'bloque'}),
    'La forme bloquante d’une collection. La pastille est dans la tête, le constat dans la carte, l’étiquette dans le pied.',
    'La carte Textes s’ouvre et allonge la liste.',
    'Retenue. Le bloquant vit là où le designer le corrige, comme pour une collection.');
  monter(colonnes, 'CS2-dependances', 'D · Sans perte, écartée', P.ecran({structure:'D',theme:'sans-perte'}),
    'Toutes les dépendances restent lisibles.',
    'La ligne qui compte se noie parmi les lignes Utilise.',
    'Écartée. Une information permanente cache le seul cas qui demande l’attention.');
  colonnes = rang('CS3', 'Collections et styles, le langage visuel', 'Les signes restent gris, sur la tuile de 16 px du kit. Ils nomment une sorte. Ils ne portent aucune sévérité.');
  const langages = [
    ['I3', 'I3 · Un signe par sorte, retenu', 'Textes, Ombres et Dégradés se distinguent d’un coup d’œil. La library se distingue des collections. La feuille reprend ces signes.', 'Les trois collections portent le même signe.', 'Retenu. Chaque signe dit la sorte de la carte, et les mêmes signes guident la lecture de la feuille.'],
    ['I0', 'I0 · Aucun signe, écarté', 'L’écran reste le plus calme.', 'Textes et primitives ont la même forme. Seul l’intertitre sépare les deux systèmes.', 'Écarté. Une carte de styles ne se reconnaît pas sans lire son groupe.'],
    ['I1', 'I1 · Un signe par groupe, écarté', 'Deux signes seulement sur l’écran.', 'Le signe double le mot de l’intertitre. Les cartes restent indistinctes.', 'Écarté. Le signe ne dit rien que le mot ne dise.'],
    ['I2', 'I2 · Un signe par famille, écarté', 'Variables et styles se séparent sur chaque carte.', 'Textes, Ombres et Dégradés gardent le même signe. La library ressemble à une collection.', 'Écarté. Le signe commun ne distingue pas les sortes que le designer choisit.'],
    ['I4', 'I4 · Par sorte et par groupe, écarté', 'Le groupe et la carte portent chacun leur signe.', 'Le signe de groupe s’ajoute sans rien dire de plus que I3.', 'Écarté. Un signe de plus pour la même information.'],
  ];
  for (const [langage, titre, gain, perte, raison] of langages) monter(colonnes, `CS3-${langage}`, titre, P.ecran({langage}), gain, perte, raison);
})();
