/** Les valeurs de `cache` que la liste des demandes ouvertes d'une forge passe à `fetch`. */
export async function cachesDesDemandesOuvertes(forge: { demandesOuvertes(): Promise<unknown> }): Promise<(string | undefined)[]> {
  const caches: (string | undefined)[] = [];
  const precedent = globalThis.fetch;
  globalThis.fetch = async (_input, init) => {
    caches.push(init?.cache);
    return new Response('[]', { status: 200 });
  };
  try {
    await forge.demandesOuvertes();
  } finally {
    globalThis.fetch = precedent;
  }
  return caches;
}
