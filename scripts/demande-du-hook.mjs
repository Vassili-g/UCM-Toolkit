/** Le JSON reçu sur l’entrée standard d’un hook, ou null si l’entrée est vide ou illisible. */
export async function lireDemandeDuHook() {
  const morceaux = [];
  for await (const bloc of process.stdin) morceaux.push(bloc);
  const brut = morceaux.join('').trim();
  if (brut === '') return null;
  try {
    return JSON.parse(brut);
  } catch {
    return null;
  }
}
