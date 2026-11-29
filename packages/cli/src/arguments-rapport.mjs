/** Lit les options communes aux commandes de rapport GitHub et GitLab. */
export function lireArgumentsRapport(arguments_, options, apiParDefaut) {
  const valeurs = { api: apiParDefaut };
  for (let i = 0; i < arguments_.length; i += 1) {
    const cle = options[arguments_[i]];
    if (!cle) return { erreur: `Argument inconnu : ${arguments_[i]}` };
    const valeur = arguments_[i + 1];
    if (valeur === undefined || valeur.startsWith("--") || valeur === "") {
      return { erreur: `${arguments_[i]} attend une valeur.` };
    }
    valeurs[cle] = valeur;
    i += 1;
  }
  for (const [option, cle] of Object.entries(options)) {
    if (valeurs[cle] === undefined) return { erreur: `${option} est obligatoire.` };
  }
  return { valeurs };
}
